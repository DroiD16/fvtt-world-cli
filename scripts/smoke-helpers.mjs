import { execFileSync, spawn } from "node:child_process";
import { existsSync, lstatSync, realpathSync, rmdirSync, statSync, unlinkSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import {
  normalizeStoredPolicy,
  resolveCommandPolicy
} from "../packages/foundry-module/scripts/lib/policy.js";
import { ERROR_CODES, MODULE_ID } from "../packages/protocol/src/index.js";

export const POLICY_SETTING_KEY = "commandPolicy";

const GM_CONTROL_TIMEOUT_MS = 30_000;
const GM_CLIENT_READY_WAIT_MS = 240_000;
const GM_CLIENT_STOP_WAIT_MS = 10_000;

export const APPROVAL_REQUEST_SCRIPT = `
const root = document.querySelector(".fvtt-world-cli-approval-window");
const button = root ? root.querySelector('button[data-action="allow"]') : null;
if (!button) return null;
const name = root.querySelector(".fvtt-world-cli-approval-command-name");
const params = root.querySelector(".fvtt-world-cli-approval-params .fvtt-world-cli-approval-json code");
return {
  approvalId: button.dataset.approvalId || null,
  command: name ? name.textContent.trim() : null,
  executing: button.disabled === true,
  params: params ? params.textContent : null
};
`;

export const APPROVAL_WINDOW_DETAILS_SCRIPT = `
const app = foundry.applications.instances.get("fvtt-world-cli-command-approval");
if (app) await app.render({ force: true });
const summary = document.querySelector(".fvtt-world-cli-approval-window .fvtt-world-cli-approval-summary");
if (!summary) return null;
const body = summary.querySelector("pre.fvtt-world-cli-approval-json code");
const bodyBox = body ? body.parentElement : null;
return {
  rows: Array.from(summary.querySelectorAll("li.fvtt-world-cli-approval-target")).map((row) =>
    Array.from(row.querySelectorAll("span"), (cell) => cell.textContent.trim())
  ),
  body: body ? body.textContent : null,
  bodyBox: bodyBox ? { clientHeight: bodyBox.clientHeight, scrollHeight: bodyBox.scrollHeight } : null
};
`;

export function approvalRequestMatches(view, expected) {
  if (!view?.approvalId || view.executing || view.command !== expected.command) return false;
  if (expected.approvalId !== undefined && view.approvalId !== expected.approvalId) return false;
  if (expected.params === undefined) return true;
  let params;
  try {
    params = JSON.parse(view.params);
  } catch {
    return false;
  }
  return Object.entries(expected.params).every(
    ([key, value]) => JSON.stringify(params?.[key]) === JSON.stringify(value)
  );
}

export function approvalClickScript(action, approvalId) {
  return `
const root = document.querySelector(".fvtt-world-cli-approval-window");
const buttons = root ? Array.from(root.querySelectorAll('button[data-action="${action}"]')) : [];
const button = buttons.find((entry) => entry.dataset.approvalId === ${JSON.stringify(approvalId)});
if (!button || button.disabled) return false;
button.click();
return true;
`;
}

export function moduleSettingReadScript(key) {
  return `return globalThis.game.settings.get(${JSON.stringify(MODULE_ID)}, ${JSON.stringify(key)}) ?? null;`;
}

export function moduleSettingWriteScript(key, value) {
  return `await globalThis.game.settings.set(${JSON.stringify(MODULE_ID)}, ${JSON.stringify(key)}, ${JSON.stringify(value)});
return true;`;
}

export function overlayPolicy(storedPolicy, overrides) {
  const base = normalizeStoredPolicy(storedPolicy);
  return { ...base, overrides: { ...base.overrides, ...overrides } };
}

export function policyBehavior(policy, command) {
  return resolveCommandPolicy(policy, command).baseBehavior;
}

export function relativePathToDiskPath(foundryDataDir, relativePath) {
  return resolve(foundryDataDir, ...relativePath.split("/"));
}

const SMOKE_RUN_DIRECTORY = /^mcp-[0-9A-Za-z-]+$/;

function isInside(parent, child) {
  const path = relative(parent, child);
  return path !== "" && path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

function isMissing(error) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

function lstatOrNull(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

function realpathOfExisting(path) {
  const missing = [];
  let head = path;
  for (;;) {
    try {
      return join(realpathSync(head), ...missing);
    } catch (error) {
      const parent = dirname(head);
      if (!isMissing(error) || parent === head) throw error;
      missing.unshift(basename(head));
      head = parent;
    }
  }
}

function resolveSmokeRun(foundryDataDir, worldId, runDirectory, paths) {
  if (typeof worldId !== "string" || !/^[^/\\]+$/.test(worldId) || worldId === "." || worldId === "..") {
    throw new Error(`refused: world id ${JSON.stringify(worldId)} is not a single path segment`);
  }
  const worldRoot = resolve(foundryDataDir, "worlds", worldId);
  if (!existsSync(worldRoot) || !statSync(worldRoot).isDirectory()) {
    throw new Error(`refused: ${worldRoot} is not a world directory in the given Foundry Data directory`);
  }
  const smokeRoot = resolve(worldRoot, "fvtt-world-cli", "smoke");
  const runPath = relativePathToDiskPath(foundryDataDir, runDirectory);
  if (dirname(runPath) !== smokeRoot || !SMOKE_RUN_DIRECTORY.test(basename(runPath))) {
    throw new Error(`refused: ${runDirectory} is not a run directory directly under ${smokeRoot}`);
  }
  const realSmokeRoot = realpathOfExisting(smokeRoot);
  const realRun = realpathOfExisting(runPath);
  if (relative(realSmokeRoot, realRun) !== basename(runPath)) {
    throw new Error(`refused: ${runPath} resolves to ${realRun}, outside ${realSmokeRoot}`);
  }
  const diskPaths = paths.map((path) => {
    const diskPath = relativePathToDiskPath(foundryDataDir, path);
    if (diskPath !== runPath && !isInside(runPath, diskPath)) {
      throw new Error(`refused: ${path} is outside the run directory ${runDirectory}`);
    }
    if (lstatOrNull(diskPath)?.isSymbolicLink()) {
      throw new Error(`refused: ${diskPath} is a symbolic link`);
    }
    const realPath = realpathOfExisting(diskPath);
    if (realPath !== realRun && !isInside(realRun, realPath)) {
      throw new Error(`refused: ${diskPath} resolves to ${realPath}, outside ${realRun}`);
    }
    return diskPath;
  });
  return { realSmokeRoot, realRun, diskPaths };
}

export function resolveSmokeRunPaths(foundryDataDir, worldId, runDirectory, paths) {
  return resolveSmokeRun(foundryDataDir, worldId, runDirectory, paths).diskPaths;
}

export async function removeSmokeRunFiles({
  foundryDataDir,
  worldId,
  runDirectory,
  artifacts,
  listRun,
  settleMs,
  pollMs
}) {
  /** @type {{ ok: boolean, reason: string | null, listError: string | null, removed: string[], recovered: string[], absent: string[], remaining: string[], leftovers: Array<{ kind: string, path: string, status: string }> }} */
  const outcome = {
    ok: false,
    reason: null,
    listError: null,
    removed: [],
    recovered: [],
    absent: [],
    remaining: [],
    leftovers: []
  };
  const refuse = (items, error) => {
    outcome.reason = error instanceof Error ? error.message : String(error);
    outcome.remaining = items.map((item) => item.path);
    for (const item of items) {
      outcome.leftovers.push({ kind: item.kind, path: item.path, status: `failed: ${outcome.reason}` });
    }
    return outcome;
  };
  let resolved;
  try {
    resolved = resolveSmokeRun(
      foundryDataDir,
      worldId,
      runDirectory,
      artifacts.map((artifact) => artifact.path)
    );
  } catch (error) {
    return refuse(artifacts, error);
  }
  const entries = artifacts
    .map((artifact, index) => ({ ...artifact, diskPath: resolved.diskPaths[index] }))
    .sort((left, right) => right.diskPath.length - left.diskPath.length);
  let unresolved = entries.filter((entry) => !entry.confirmed && !lstatOrNull(entry.diskPath));
  if (unresolved.length > 0) {
    try {
      if (!listRun) throw new Error("no MCP session");
      const deadline = Date.now() + settleMs;
      for (;;) {
        const listed = await listRun();
        for (const entry of unresolved.filter((candidate) => listed.includes(candidate.path))) {
          entry.confirmed = true;
          outcome.recovered.push(entry.path);
        }
        unresolved = unresolved.filter((entry) => !entry.confirmed);
        if (unresolved.length === 0 || Date.now() >= deadline) break;
        await delayMs(pollMs);
      }
    } catch (error) {
      outcome.listError = error instanceof Error ? error.message : String(error);
    }
    for (const entry of unresolved.filter((candidate) => lstatOrNull(candidate.diskPath))) {
      entry.confirmed = true;
      outcome.recovered.push(entry.path);
    }
    unresolved = unresolved.filter((entry) => !entry.confirmed);
    if (outcome.listError === null) outcome.absent = unresolved.map((entry) => entry.path);
    for (const entry of unresolved) {
      outcome.leftovers.push({
        kind: entry.kind,
        path: entry.path,
        status:
          outcome.listError === null
            ? `unconfirmed: not listed within ${settleMs} ms, so its creation may still land`
            : `not reconciled: ${outcome.listError}`
      });
    }
  }
  const deletable = entries.filter((entry) => !unresolved.includes(entry));
  try {
    const current = resolveSmokeRun(
      foundryDataDir,
      worldId,
      runDirectory,
      deletable.map((entry) => entry.path)
    );
    if (current.realSmokeRoot !== resolved.realSmokeRoot || current.realRun !== resolved.realRun) {
      throw new Error(
        `refused: ${runDirectory} resolved to ${resolved.realRun} and now resolves to ${current.realRun}`
      );
    }
  } catch (error) {
    return refuse(deletable, error);
  }
  let missing = null;
  try {
    for (const entry of deletable) {
      const stat = lstatOrNull(entry.diskPath);
      if (!stat) {
        missing = entry;
        throw new Error(
          `${entry.diskPath} was created by the run but is not on disk; --foundry-data-dir may name another Foundry instance`
        );
      }
      if (stat.isDirectory()) rmdirSync(entry.diskPath);
      else unlinkSync(entry.diskPath);
      outcome.removed.push(entry.path);
    }
  } catch (error) {
    outcome.reason = error instanceof Error ? error.message : String(error);
  }
  const onDisk = entries.filter((entry) => lstatOrNull(entry.diskPath));
  outcome.remaining = onDisk.map((entry) => entry.path);
  if (onDisk.length > 0) outcome.reason ??= "files are still on disk after removal";
  const failed = onDisk.filter((entry) => deletable.includes(entry));
  for (const entry of missing ? [missing, ...failed] : failed) {
    outcome.leftovers.push({ kind: entry.kind, path: entry.path, status: `failed: ${outcome.reason}` });
  }
  outcome.ok = outcome.leftovers.length === 0;
  return outcome;
}

const NOT_EXECUTED_CODES = new Set([
  ERROR_CODES.BRIDGE_NOT_READY,
  ERROR_CODES.COMMAND_DENIED,
  ERROR_CODES.APPROVAL_DENIED,
  ERROR_CODES.APPROVAL_TIMEOUT,
  ERROR_CODES.APPROVAL_CANCELLED,
  ERROR_CODES.APPROVAL_QUEUE_FULL,
  ERROR_CODES.APPROVAL_STALE,
  ERROR_CODES.IDEMPOTENCY_STORE_FULL
]);

export function refusedBeforeExecution(error) {
  return error?.details?.delivery === "not_sent" || NOT_EXECUTED_CODES.has(error?.code ?? null);
}

export const SMOKE_JOURNAL_PREFIX = "MCP Smoke Journal ";

export function isRunJournalName(name, stamp) {
  return typeof name === "string" && name.startsWith(SMOKE_JOURNAL_PREFIX) && name.endsWith(` ${stamp}`);
}

export async function removeRunJournals({ read, write, stamp, knownIds, unansweredNames, settleMs, pollMs }) {
  /** @type {{ ok: boolean, listError: string | null, deleted: string[], alreadyGone: string[], recovered: string[], absent: string[], leftovers: Array<{ kind: string, id?: string, name?: string, status: string }> }} */
  const outcome = {
    ok: false,
    listError: null,
    deleted: [],
    alreadyGone: [],
    recovered: [],
    absent: [],
    leftovers: []
  };
  const list = async () => {
    const result = await read("journal.list", { name: stamp });
    const journals = result.data?.journals;
    if (result.error || !Array.isArray(journals) || result.data.hasMore !== false) {
      throw new Error(
        `journal.list failed: ${result.error?.code ?? result.error ?? "no complete journal list"}`
      );
    }
    return journals.filter((journal) => isRunJournalName(journal?.name, stamp));
  };
  /** @type {Array<{ id: string, name: string }>} */
  let found = [];
  const unresolved = () => unansweredNames.filter((name) => !found.some((journal) => journal.name === name));
  try {
    found = await list();
    const deadline = Date.now() + settleMs;
    while (unresolved().length > 0 && Date.now() < deadline) {
      await delayMs(pollMs);
      found = await list();
    }
    outcome.absent = unresolved();
    for (const name of outcome.absent) {
      outcome.leftovers.push({
        kind: "journal",
        name,
        status: `unconfirmed: not listed within ${settleMs} ms, so its creation may still land`
      });
    }
  } catch (error) {
    outcome.listError = error instanceof Error ? error.message : String(error);
    for (const name of unresolved()) {
      outcome.leftovers.push({ kind: "journal", name, status: `not reconciled: ${outcome.listError}` });
    }
  }
  const ids = [...new Set([...knownIds, ...found.map((journal) => journal.id)])];
  outcome.recovered = ids.filter((id) => !knownIds.includes(id));
  for (const journalId of ids) {
    const removed = await write("journal.delete", { journalId });
    const code = removed.error?.code ?? null;
    if (!removed.error) outcome.deleted.push(journalId);
    else if (code === ERROR_CODES.JOURNAL_NOT_FOUND) outcome.alreadyGone.push(journalId);
    else
      outcome.leftovers.push({ kind: "journal", id: journalId, status: `failed: ${code ?? removed.error}` });
  }
  outcome.ok = outcome.leftovers.length === 0;
  return outcome;
}

export function sourceRevision(cwd) {
  const git = (args) => {
    try {
      return execFileSync("git", args, { cwd, encoding: "utf8" }).trimEnd();
    } catch {
      return null;
    }
  };
  return {
    gitRevision: git(["rev-parse", "HEAD"]),
    gitStatus: git(["status", "--porcelain"])?.split("\n").filter(Boolean) ?? null
  };
}

export function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function evaluateInGmPage(gmControlUrl, script) {
  let response;
  try {
    response = await fetch(gmControlUrl, {
      method: "POST",
      headers: { "content-type": "application/json", connection: "close" },
      body: JSON.stringify({ script }),
      signal: AbortSignal.timeout(GM_CONTROL_TIMEOUT_MS)
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : null;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new Error(
        `GM control endpoint did not answer within ${GM_CONTROL_TIMEOUT_MS}ms; the GM page may be busy, reloading, or gone`
      );
    }
    throw error;
  }

  if (!response.ok) {
    throw new Error(`GM control endpoint answered HTTP ${response.status}`);
  }

  const body = await response.json();
  if (body?.ok !== true) {
    throw new Error(`GM control evaluation failed: ${body?.error || "no reason reported"}`);
  }

  return body.value ?? null;
}

/** @type {{child: import("node:child_process").ChildProcess, exited: Promise<unknown>, output: string} | null} */
let gmClient = null;

export function killGmClientGroup(signal) {
  if (!gmClient?.child.pid) {
    return;
  }
  try {
    process.kill(-gmClient.child.pid, signal);
  } catch {
    return;
  }
}

export function installGmClientSignalTeardown() {
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      killGmClientGroup("SIGKILL");
      process.kill(process.pid, signal);
    });
  }
}

export function gmClientOutput() {
  return gmClient?.output.slice(-2000) ?? null;
}

export async function launchGmClient(commandLine, cwd) {
  process.on("exit", () => killGmClientGroup("SIGKILL"));
  const child = spawn("bash", ["-c", commandLine], {
    cwd,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  const exited = new Promise((resolve) => child.on("exit", resolve));
  gmClient = { child, exited, output: "" };
  const state = gmClient;

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  const controlUrl = await new Promise((resolveUrl, rejectUrl) => {
    const timer = setTimeout(
      () =>
        rejectUrl(
          new Error(
            `the GM client announced no "control channel: <url>" line within ${GM_CLIENT_READY_WAIT_MS}ms; its output so far:\n${state.output.slice(-2000)}`
          )
        ),
      GM_CLIENT_READY_WAIT_MS
    );
    const inspect = (chunk) => {
      state.output += chunk;
      const match = state.output.match(/control channel: (\S+)/);
      if (match) {
        clearTimeout(timer);
        resolveUrl(match[1]);
      }
    };
    child.stdout.on("data", inspect);
    child.stderr.on("data", inspect);
    child.on("exit", (code) => {
      clearTimeout(timer);
      rejectUrl(
        new Error(
          `the GM client exited with code ${code} before announcing a control channel; its output:\n${state.output.slice(-2000)}`
        )
      );
    });
  });

  return { controlUrl };
}

export async function stopGmClient() {
  if (!gmClient?.child.pid) {
    return;
  }
  const { exited } = gmClient;
  const pid = gmClient.child.pid;
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    gmClient = null;
    return;
  }
  await Promise.race([exited, delayMs(GM_CLIENT_STOP_WAIT_MS)]);
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    gmClient = null;
    return;
  }
  gmClient = null;
}
