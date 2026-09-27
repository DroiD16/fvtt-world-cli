import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

import {
  COMMAND_NAMES,
  DISCOVERABLE_COMMAND_NAMES,
  ERROR_CODES,
  MODULE_ID,
  defaultProfile,
  getCommandDefinition
} from "../packages/protocol/src/index.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cliPath = resolve(repoRoot, "packages/cli/bin/fvtt-world-cli.js");
const configHome =
  process.env.FVTT_WORLD_CLI_TEST_XDG_CONFIG_HOME || resolve(repoRoot, ".local/testing/xdg-config");
const serverEnvironment = Object.fromEntries(
  Object.entries({ ...process.env, FVTT_WORLD_CLI_FORCE_SRC: "1", XDG_CONFIG_HOME: configHome }).filter(
    (entry) => entry[1] !== undefined
  )
);
const DECLARED_TOOLS = JSON.parse(
  readFileSync(resolve(repoRoot, "packages/mcp-server/mcpb/manifest.template.json"), "utf8")
).tools.map((tool) => tool.name);
const FILE_TOOLS = ["local_file_list", "file_upload", "file_download"];

const CALL_TIMEOUT_MS = 90_000;
const GM_CONTROL_TIMEOUT_MS = 30_000;
const GM_CLIENT_READY_WAIT_MS = 240_000;
const GM_CLIENT_STOP_WAIT_MS = 10_000;
const DAEMON_WAIT_MS = 30_000;
const BRIDGE_WAIT_MS = 180_000;
const APPROVAL_WINDOW_WAIT_MS = 30_000;
const POLL_INTERVAL_MS = 500;
const WATCHDOG_DEFAULT_MINUTES = 30;
const POLICY_SETTING_KEY = "commandPolicy";
const APPROVE_COMMANDS = ["journal.update", "file.read"];
const DENY_COMMAND = "chat.flush";

class WatchdogError extends Error {}

const startedAt = Date.now();
const watchdog = { deadlineMs: Infinity, cleanupPhase: false };
let gmClient = null;

function parseArgs(argv) {
  const options = {
    json: false,
    actorId: process.env.FVTT_WORLD_CLI_TEST_ACTOR_ID || null,
    gmControlUrl: process.env.FVTT_WORLD_CLI_TEST_GM_CONTROL || null,
    gmClientCommand: process.env.FVTT_WORLD_CLI_TEST_GM_CLIENT_CMD || null,
    maxMinutes: Number(process.env.FVTT_WORLD_CLI_TEST_MAX_MINUTES) || WATCHDOG_DEFAULT_MINUTES
  };
  const valued = {
    "--actor-id": "actorId",
    "--gm-control": "gmControlUrl",
    "--gm-client-cmd": "gmClientCommand"
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--max-minutes") options.maxMinutes = Number(argv[++index]) || options.maxMinutes;
    else if (valued[arg]) options[valued[arg]] = argv[++index] || options[valued[arg]];
    else if (arg === "--help" || arg === "-h") {
      process.stdout.write(
        [
          "Usage: npm run smoke:mcp -- --actor-id <id> (--gm-client-cmd <shell command> | --gm-control <url>)",
          "                          [--max-minutes <n>] [--json]",
          "",
          "Drives the MCP server (`mcp serve` from source) with the SDK client over stdio against the",
          "live test world, using the isolated config under .local/testing/xdg-config. The GM control",
          "endpoint sets a scratch command policy for the run, answers the approval window, and",
          "restores the stored policy afterwards; --gm-client-cmd starts a GM client that owns one.",
          `--max-minutes aborts a longer run (default ${WATCHDOG_DEFAULT_MINUTES}); cleanup still executes.`,
          ""
        ].join("\n")
      );
      process.exit(0);
    }
  }
  return options;
}

function assertWatchdog() {
  if (!watchdog.cleanupPhase && Date.now() - startedAt > watchdog.deadlineMs) {
    throw new WatchdogError(`The run exceeded its --max-minutes budget; cleanup still executes.`);
  }
}

function delayMs(ms) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

function step(summary, name, passed, details = {}) {
  summary.steps.push({ name, passed: Boolean(passed), atMs: Date.now() - startedAt, details });
  if (!passed) summary.ok = false;
  return Boolean(passed);
}

function skip(summary, branch, reason) {
  summary.skipped.push({ branch, reason });
}

async function openMcp(allowedDirectories) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cliPath, "mcp", "serve", ...allowedDirectories.flatMap((directory) => ["--allow-dir", directory])],
    env: serverEnvironment,
    cwd: repoRoot,
    stderr: "pipe"
  });
  let stderr = "";
  transport.stderr?.on("data", (chunk) => {
    stderr += chunk;
  });
  const client = new Client({ name: "fvtt-world-cli-mcp-smoke", version: "0" });
  const transportErrors = [];
  client.onerror = (error) => transportErrors.push(error instanceof Error ? error.message : String(error));
  await client.connect(transport);
  return { client, transportErrors, stderr: () => stderr };
}

async function call(session, name, args = {}) {
  assertWatchdog();
  try {
    const result = await session.client.callTool({ name, arguments: args }, { timeout: CALL_TIMEOUT_MS });
    return { isError: result.isError === true, content: result.structuredContent ?? null };
  } catch (error) {
    return { isError: true, content: null, thrown: error instanceof Error ? error.message : String(error) };
  }
}

const dataOf = (result) => result.content?.data;
const errorCodeOf = (result) => dataOf(result)?.error?.code ?? null;

async function readFullResult(session, result) {
  const delivery = result.content?.delivery;
  if (delivery?.mode === "inline") return { value: dataOf(result), pages: 0 };
  if (delivery?.mode !== "cached") return { value: null, pages: 0 };
  let text = delivery.preview;
  let offset = delivery.nextOffset;
  let complete = delivery.complete;
  let pages = 1;
  while (!complete && pages < 1000) {
    const page = await call(session, "result_fetch", { resultId: delivery.resultId, offset });
    const next = page.content?.delivery;
    if (page.isError || next?.mode !== "cached") return { value: null, pages, error: page };
    text += next.preview;
    offset = next.nextOffset;
    complete = next.complete;
    pages += 1;
  }
  return { value: JSON.parse(text), pages, resultId: delivery.resultId, byteLength: delivery.byteLength };
}

async function evaluateInGmPage(gmControlUrl, script) {
  const response = await fetch(gmControlUrl, {
    method: "POST",
    headers: { "content-type": "application/json", connection: "close" },
    body: JSON.stringify({ script }),
    signal: AbortSignal.timeout(GM_CONTROL_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`GM control endpoint answered HTTP ${response.status}`);
  const body = await response.json();
  if (body?.ok !== true)
    throw new Error(`GM control evaluation failed: ${body?.error || "no reason reported"}`);
  return body.value ?? null;
}

const APPROVAL_WINDOW_SCRIPT = `
const root = document.querySelector(".fvtt-world-cli-approval-window");
const button = root ? root.querySelector('button[data-action="allow"]') : null;
if (!button) return null;
const name = root.querySelector(".fvtt-world-cli-approval-command-name");
return { approvalId: button.dataset.approvalId || null, command: name ? name.textContent.trim() : null, executing: button.disabled === true };
`;

function allowClickScript(approvalId) {
  return `
const root = document.querySelector(".fvtt-world-cli-approval-window");
const buttons = root ? Array.from(root.querySelectorAll('button[data-action="allow"]')) : [];
const button = buttons.find((entry) => entry.dataset.approvalId === ${JSON.stringify(approvalId)});
if (!button || button.disabled) return false;
button.click();
return true;
`;
}

async function allowPendingApproval(gmControlUrl, command) {
  const deadline = Date.now() + APPROVAL_WINDOW_WAIT_MS;
  while (Date.now() < deadline) {
    const view = await evaluateInGmPage(gmControlUrl, APPROVAL_WINDOW_SCRIPT);
    if (view?.command === command && !view.executing && view.approvalId) {
      const clicked = await evaluateInGmPage(gmControlUrl, allowClickScript(view.approvalId));
      return { clicked: clicked === true, windowApprovalId: view.approvalId };
    }
    await delayMs(POLL_INTERVAL_MS);
  }
  return { clicked: false, windowApprovalId: null };
}

function scratchPolicy() {
  const overrides = Object.fromEntries(
    COMMAND_NAMES.filter((command) => defaultProfile(command) !== "allow").map((command) => [
      command,
      "allow"
    ])
  );
  for (const command of APPROVE_COMMANDS) overrides[command] = "approve";
  overrides[DENY_COMMAND] = "deny";
  return { version: 1, overrides };
}

function expectedBehavior(policy, command) {
  return policy.overrides[command] ?? defaultProfile(command);
}

function installGmClientTeardown() {
  const kill = () => {
    if (!gmClient) return;
    try {
      process.kill(-gmClient.child.pid, "SIGKILL");
    } catch {
      gmClient = null;
    }
  };
  process.on("exit", kill);
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      kill();
      process.kill(process.pid, signal);
    });
  }
}

async function launchGmClient(commandLine) {
  installGmClientTeardown();
  const child = spawn("bash", ["-c", commandLine], {
    cwd: repoRoot,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  const exited = new Promise((resolveExit) => child.on("exit", resolveExit));
  const state = { child, exited, output: "" };
  gmClient = state;
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  return new Promise((resolveUrl, rejectUrl) => {
    const timer = setTimeout(
      () =>
        rejectUrl(
          new Error(`the GM client announced no control channel; output:\n${state.output.slice(-2000)}`)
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
      rejectUrl(new Error(`the GM client exited with code ${code}; output:\n${state.output.slice(-2000)}`));
    });
  });
}

async function stopGmClient() {
  if (!gmClient) return;
  const { child, exited } = gmClient;
  gmClient = null;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    return;
  }
  await Promise.race([exited, delayMs(GM_CLIENT_STOP_WAIT_MS)]);
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    return;
  }
}

async function pollStatus(session, accept, waitMs) {
  const deadline = Date.now() + waitMs;
  let status = null;
  while (Date.now() < deadline) {
    const result = await call(session, "bridge_status");
    status = (await readFullResult(session, result)).value;
    if (status && accept(status))
      return { status, ready: true, delivery: result.content?.delivery?.mode ?? null };
    await delayMs(POLL_INTERVAL_MS);
  }
  return { status, ready: false, delivery: null };
}

async function runApprovedWrite(summary, session, options, label, tool, args, command) {
  const pending = await call(session, tool, args);
  const pendingData = dataOf(pending);
  if (
    !step(summary, `${label}(approval_pending)`, pendingData?.status === "approval_pending", {
      status: pendingData?.status ?? null,
      approvalId: pendingData?.approvalId ?? null,
      error: pendingData?.error ?? pending.thrown ?? null
    })
  ) {
    return null;
  }
  const decision = await allowPendingApproval(options.gmControlUrl, command);
  step(summary, `${label}(GM allows ${command} in Foundry)`, decision.clicked, decision);
  const settled = await call(session, "approval_await", { approvalId: pendingData.approvalId });
  step(summary, `${label}(approval_await succeeded)`, settled.content?.operation?.status === "succeeded", {
    operation: settled.content?.operation ?? null,
    error: dataOf(settled)?.error ?? settled.thrown ?? null
  });
  return { pendingData, decision, settled };
}

async function main(options) {
  watchdog.deadlineMs = options.maxMinutes * 60_000;
  const summary = {
    ok: true,
    environment: { actorId: options.actorId, cliConfigHome: configHome, declaredTools: DECLARED_TOOLS },
    steps: [],
    skipped: [
      {
        branch: "pairing_open",
        reason: "it opens a browser tab on the operator's desktop; the daemon tests cover auth.open"
      },
      {
        branch: "approval_cancel",
        reason: "outside the smoke's step list; the MCP approval tests cover cancellation"
      }
    ],
    notes: [
      "command_list equality with the discoverable registry proves discovery only; it is not live coverage of every command. The CLI live smoke remains the live-coverage record."
    ],
    leftovers: []
  };
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const localDirectory = mkdtempSync(join(tmpdir(), "fvtt-world-cli mcp smoke Ünïcode "));
  const created = { journals: [] };
  let session = null;
  let policy = null;
  let daemonManaged = false;

  try {
    if (!step(summary, "actor.fixture", Boolean(options.actorId), { actorId: options.actorId }))
      return summary;

    const bare = await openMcp([]);
    const bareTools = (await bare.client.listTools()).tools.map((tool) => tool.name).sort();
    await bare.client.close();
    step(
      summary,
      "tools/list(no allowed directories: D2 without file tools)",
      JSON.stringify(bareTools) ===
        JSON.stringify(DECLARED_TOOLS.filter((name) => !FILE_TOOLS.includes(name)).sort()),
      { tools: bareTools }
    );

    session = await openMcp([localDirectory]);
    summary.environment.mcpProtocolVersion = session.client.getNegotiatedProtocolVersion();
    const tools = (await session.client.listTools()).tools.map((tool) => tool.name).sort();
    step(
      summary,
      "tools/list(one allowed directory: D2)",
      JSON.stringify(tools) === JSON.stringify([...DECLARED_TOOLS].sort()),
      {
        tools
      }
    );

    const daemon = await pollStatus(session, (status) => status.daemon?.available === true, DAEMON_WAIT_MS);
    daemonManaged = daemon.status?.daemon?.managed === true;
    summary.environment.daemon = {
      managed: daemonManaged,
      protocolVersion: daemon.status?.daemon?.protocolVersion ?? null,
      pid: daemon.status?.daemon?.pid ?? null
    };
    if (
      !step(
        summary,
        "bridge_status(daemon available and compatible)",
        daemon.ready && daemon.status.daemon.compatible,
        {
          daemon: daemon.status?.daemon ?? null
        }
      )
    ) {
      return summary;
    }

    if (options.gmClientCommand) {
      try {
        const controlUrl = await launchGmClient(options.gmClientCommand);
        options.gmControlUrl ||= controlUrl;
        summary.notes.push(
          `This run started its own GM client and stops its process group at the end (${controlUrl}).`
        );
      } catch (error) {
        step(summary, "gm-client.start", false, { reason: error.message });
        return summary;
      }
    }
    if (
      !step(summary, "gm-control.available", Boolean(options.gmControlUrl), {
        reason: options.gmControlUrl ? null : "pass --gm-client-cmd or --gm-control"
      })
    ) {
      return summary;
    }

    const bridge = await pollStatus(session, (status) => status.world?.known === true, BRIDGE_WAIT_MS);
    const world = bridge.status?.world ?? {};
    Object.assign(summary.environment, {
      worldId: world.world?.id ?? null,
      foundryVersion: world.foundry?.version ?? null,
      foundryGeneration: world.foundry?.generation ?? null,
      system: world.system ? `${world.system.id} ${world.system.version ?? ""}`.trim() : null,
      gmUser: world.user?.name ?? null,
      bridgeStatusDelivery: bridge.delivery
    });
    if (
      !step(summary, "bridge_status(world connected)", bridge.ready, {
        status: bridge.status,
        gmClientOutput: gmClient?.output.slice(-2000) ?? null
      })
    ) {
      return summary;
    }
    step(
      summary,
      "bridge_status(allowed directories are the realpath of the configured folder)",
      JSON.stringify(bridge.status.allowedDirectories) === JSON.stringify([realpathSync(localDirectory)]),
      { allowedDirectories: bridge.status.allowedDirectories }
    );
    const worldId = summary.environment.worldId;

    const storedPolicy = await evaluateInGmPage(
      options.gmControlUrl,
      `return globalThis.game.settings.get(${JSON.stringify(MODULE_ID)}, ${JSON.stringify(POLICY_SETTING_KEY)}) ?? null;`
    );
    const scratch = scratchPolicy();
    const writePolicy = (value) =>
      evaluateInGmPage(
        options.gmControlUrl,
        `await globalThis.game.settings.set(${JSON.stringify(MODULE_ID)}, ${JSON.stringify(POLICY_SETTING_KEY)}, ${JSON.stringify(value)}); return true;`
      );
    await writePolicy(scratch);
    policy = { restore: () => writePolicy(storedPolicy) };
    step(summary, "policy.scratch", true, { approve: APPROVE_COMMANDS, deny: [DENY_COMMAND] });

    const listing = await call(session, "command_list");
    const full = await readFullResult(session, listing);
    const listed = full.value?.commands ?? [];
    step(
      summary,
      "command_list(names equal the discoverable registry)",
      JSON.stringify(listed.map((entry) => entry.command)) === JSON.stringify(DISCOVERABLE_COMMAND_NAMES),
      { count: listed.length, expected: DISCOVERABLE_COMMAND_NAMES.length }
    );
    const policyMismatches = listed
      .filter((entry) => entry.policy !== expectedBehavior(scratch, entry.command))
      .map((entry) => ({ command: entry.command, policy: entry.policy ?? null }));
    step(
      summary,
      "command_list(policy behaviour matches the scratch policy)",
      full.value?.policy?.applied === true && policyMismatches.length === 0,
      { policy: full.value?.policy ?? null, mismatches: policyMismatches.slice(0, 20) }
    );
    if (listing.content?.delivery?.mode === "cached") {
      step(
        summary,
        "result_fetch(pages reassemble the cached command_list)",
        full.value !== null && full.pages > 1,
        {
          byteLength: full.byteLength,
          pages: full.pages
        }
      );
      const pointer = await call(session, "result_fetch", {
        resultId: full.resultId,
        pointer: "/commands/0"
      });
      step(
        summary,
        "result_fetch(JSON Pointer selects one entry)",
        pointer.content?.delivery?.complete === true &&
          JSON.stringify(JSON.parse(pointer.content.delivery.preview)) === JSON.stringify(listed[0]),
        { delivery: pointer.content?.delivery ?? null }
      );
    } else {
      skip(
        summary,
        "large result and result_fetch",
        `command_list was delivered ${listing.content?.delivery?.mode ?? "without a delivery"}`
      );
    }

    const guide = dataOf(await call(session, "workflow_guide", { section: "approval" }));
    step(
      summary,
      "workflow_guide(approval section)",
      guide?.section === "approval" && guide.text?.length > 100,
      {
        length: guide?.text?.length ?? null
      }
    );

    const described = dataOf(await call(session, "command_describe", { name: "actor.update" }));
    step(
      summary,
      "command_describe(actor.update schema equals the registry)",
      JSON.stringify(described?.paramsSchema) ===
        JSON.stringify(getCommandDefinition("actor.update").paramsSchema) &&
        described?.policy?.behavior === "allow",
      {
        mutation: described?.mutation ?? null,
        readOnly: described?.readOnly ?? null,
        policy: described?.policy ?? null
      }
    );

    const actorRead = await call(session, "command_read", {
      name: "actor.get",
      params: { actorId: options.actorId }
    });
    const actor = (await readFullResult(session, actorRead)).value?.actor;
    step(summary, "command_read(actor.get)", !actorRead.isError && actor?.id === options.actorId, {
      name: actor?.name ?? null,
      delivery: actorRead.content?.delivery?.mode ?? null,
      error: dataOf(actorRead)?.error ?? actorRead.thrown ?? null
    });
    const readRejected = await call(session, "command_read", {
      name: "actor.update",
      params: { actorId: options.actorId, patch: { name: "never sent" } }
    });
    step(
      summary,
      "command_read(rejects a mutation before dispatch)",
      errorCodeOf(readRejected) === "COMMAND_NOT_READ_ONLY",
      {
        code: errorCodeOf(readRejected)
      }
    );

    const dryRun = await call(session, "command_write", {
      name: "actor.update",
      params: {
        actorId: options.actorId,
        patch: { name: `${actor?.name} [mcp dry run ${stamp}]` },
        dryRun: true
      }
    });
    const afterDryRun = (
      await readFullResult(
        session,
        await call(session, "command_read", { name: "actor.get", params: { actorId: options.actorId } })
      )
    ).value?.actor;
    step(
      summary,
      "command_write(actor.update dryRun leaves the actor unchanged)",
      dryRun.content?.operation?.status === "succeeded" &&
        typeof actor?.name === "string" &&
        afterDryRun?.name === actor.name,
      {
        operation: dryRun.content?.operation ?? null,
        error: dataOf(dryRun)?.error ?? dryRun.thrown ?? null,
        nameAfter: afterDryRun?.name ?? null
      }
    );

    const denied = await call(session, "command_write", { name: DENY_COMMAND, params: {} });
    step(
      summary,
      `command_write(${DENY_COMMAND} denied by policy)`,
      errorCodeOf(denied) === ERROR_CODES.COMMAND_DENIED,
      {
        code: errorCodeOf(denied)
      }
    );

    const names = [`MCP Smoke Journal A ${stamp}`, `MCP Smoke Journal B ${stamp}`];
    for (const name of names) {
      const createdJournal = await call(session, "command_write", {
        name: "journal.create",
        params: { data: { name } }
      });
      const journalId = dataOf(createdJournal)?.journal?.id ?? null;
      if (journalId) created.journals.push(journalId);
      const stored = journalId
        ? dataOf(await call(session, "command_read", { name: "journal.get", params: { journalId } }))?.journal
        : null;
      step(summary, `journal.create(${name.split(" ")[3]} persisted)`, stored?.name === name, {
        journalId,
        confirmation: createdJournal.content?.operation?.confirmation ?? null,
        error: dataOf(createdJournal)?.error ?? createdJournal.thrown ?? null
      });
    }
    if (created.journals.length !== 2) return summary;
    const [journalA, journalB] = created.journals;

    const approvedName = `MCP Smoke Journal A approved ${stamp}`;
    const approved = await runApprovedWrite(
      summary,
      session,
      options,
      "command_write(journal.update approve policy)",
      "command_write",
      { name: "journal.update", params: { journalId: journalA, patch: { name: approvedName } } },
      "journal.update"
    );
    if (approved) {
      step(
        summary,
        "journal.update(Foundry window shows the approval id returned to MCP)",
        approved.decision.windowApprovalId === approved.pendingData.approvalId,
        { window: approved.decision.windowApprovalId, mcp: approved.pendingData.approvalId }
      );
      const stored = dataOf(
        await call(session, "command_read", { name: "journal.get", params: { journalId: journalA } })
      )?.journal;
      step(summary, "journal.update(approved name persisted)", stored?.name === approvedName, {
        name: stored?.name ?? null
      });
    }

    const bulkName = `MCP Smoke Journal A bulk ${stamp}`;
    const bulk = await call(session, "command_write", {
      name: "journal.update-many",
      params: {
        patches: [
          { id: journalA, patch: { name: bulkName } },
          { id: journalB, patch: { name: names[1] } }
        ]
      }
    });
    const bulkData = dataOf(bulk);
    step(
      summary,
      "journal.update-many(per-element outcomes)",
      bulkData?.complete === true &&
        bulkData?.outcomes?.[0]?.status === "updated" &&
        bulkData?.outcomes?.[1]?.status === "unchanged" &&
        bulk.content?.operation?.outcome === "complete",
      {
        outcomes: bulkData?.outcomes ?? null,
        operation: bulk.content?.operation ?? null,
        error: bulkData?.error ?? null
      }
    );

    const sourceName = "smoke source Ünïcode.txt";
    const sourceBytes = Buffer.from(`MCP smoke ${stamp} Ünïcode ✓\n`.repeat(64), "utf8");
    writeFileSync(join(localDirectory, sourceName), sourceBytes);
    const roots = dataOf(await call(session, "local_file_list"));
    const root = roots?.entries?.[0]?.path ?? null;
    step(summary, "local_file_list(allowed roots)", root === realpathSync(localDirectory), {
      entries: roots?.entries ?? null
    });
    const entries = dataOf(await call(session, "local_file_list", { directory: root ?? localDirectory }));
    const sourceEntry = entries?.entries?.find((entry) => entry.name === sourceName) ?? null;
    step(
      summary,
      "local_file_list(source file listed with size)",
      sourceEntry?.type === "file" && sourceEntry.size === sourceBytes.length,
      {
        entry: sourceEntry
      }
    );

    const smokeDirectory = `worlds/${worldId}/fvtt-world-cli/smoke/mcp-${stamp}`;
    for (const path of [
      `worlds/${worldId}/fvtt-world-cli`,
      `worlds/${worldId}/fvtt-world-cli/smoke`,
      smokeDirectory
    ]) {
      const made = await call(session, "command_write", { name: "file.mkdir", params: { path } });
      step(
        summary,
        `file.mkdir(${path.split("/").slice(2).join("/")})`,
        dataOf(made)?.directory?.path === path,
        {
          error: dataOf(made)?.error ?? made.thrown ?? null
        }
      );
    }
    const remotePath = `${smokeDirectory}/roundtrip.txt`;
    const upload = await call(session, "file_upload", {
      sourcePath: sourceEntry?.path ?? join(localDirectory, sourceName),
      path: remotePath
    });
    const uploaded = !upload.isError && upload.content?.operation?.status === "succeeded";
    if (uploaded) summary.leftovers.push({ kind: "managed file", path: remotePath });
    step(summary, "file_upload(from the listed path)", uploaded, {
      operation: upload.content?.operation ?? null,
      error: dataOf(upload)?.error ?? upload.thrown ?? null
    });

    const destination = join(localDirectory, "downloaded Ünïcode.txt");
    const download = uploaded
      ? await runApprovedWrite(
          summary,
          session,
          options,
          "file_download(file.read approve policy)",
          "file_download",
          { path: remotePath, destinationPath: destination },
          "file.read"
        )
      : null;
    if (download) {
      const saved = dataOf(download.settled);
      const bytes = existsSync(destination) ? readFileSync(destination) : null;
      step(
        summary,
        "file_download(local bytes equal the uploaded source)",
        saved?.size === sourceBytes.length && bytes !== null && bytes.equals(sourceBytes),
        { saved: saved ?? null, localBytes: bytes?.length ?? null }
      );
    } else if (!uploaded) {
      skip(summary, "file_download with deferred approval", "the upload did not succeed");
    }
    rmSync(join(localDirectory, sourceName), { force: true });
    rmSync(destination, { force: true });
    step(
      summary,
      "local files removed",
      !existsSync(join(localDirectory, sourceName)) && !existsSync(destination)
    );
    if (uploaded) {
      const removed = await call(session, "command_write", {
        name: "file.delete",
        params: { path: remotePath }
      });
      if (!removed.isError) summary.leftovers.pop();
      else if (errorCodeOf(removed) === ERROR_CODES.UNSUPPORTED_OPERATION)
        summary.notes.push(
          `file.delete answers UNSUPPORTED_OPERATION on this Foundry version, so the uploaded file stays at ${remotePath}.`
        );
      step(
        summary,
        "file.delete(removes the upload or reports UNSUPPORTED_OPERATION)",
        !removed.isError || errorCodeOf(removed) === ERROR_CODES.UNSUPPORTED_OPERATION,
        { code: errorCodeOf(removed) }
      );
    }

    const bulkDelete = await call(session, "command_write", {
      name: "journal.delete-many",
      params: { ids: created.journals }
    });
    const deleteOutcomes = dataOf(bulkDelete)?.outcomes ?? [];
    const gone = [];
    for (const journalId of created.journals) {
      const read = await call(session, "command_read", { name: "journal.get", params: { journalId } });
      if (errorCodeOf(read) === ERROR_CODES.JOURNAL_NOT_FOUND) gone.push(journalId);
    }
    created.journals = created.journals.filter((journalId) => !gone.includes(journalId));
    step(
      summary,
      "journal.delete-many(per-element outcomes; both journals gone)",
      deleteOutcomes.length === 2 &&
        deleteOutcomes.every((outcome) => outcome.status === "deleted") &&
        created.journals.length === 0,
      { outcomes: deleteOutcomes, error: dataOf(bulkDelete)?.error ?? null }
    );
    return summary;
  } catch (error) {
    step(summary, error instanceof WatchdogError ? "run.watchdog" : "run.aborted", false, {
      reason: error instanceof Error ? error.message : String(error)
    });
    summary.notes.push(
      "The run aborted; every step after the failed one is unverified. Cleanup still executed."
    );
    return summary;
  } finally {
    watchdog.cleanupPhase = true;
    for (const journalId of created.journals) {
      const removed = await call(session, "command_write", { name: "journal.delete", params: { journalId } });
      step(summary, "journal.delete(cleanup)", !removed.isError, { journalId, code: errorCodeOf(removed) });
      if (removed.isError) summary.leftovers.push({ kind: "journal", id: journalId });
    }
    if (policy) {
      try {
        await policy.restore();
        step(summary, "policy.restore", true);
      } catch (error) {
        step(summary, "policy.restore", false, { reason: error.message });
        summary.notes.push(
          "The stored command policy was NOT restored; restore Module Settings → Command permissions by hand."
        );
      }
    }
    if (session && daemonManaged) {
      const stopped = dataOf(await call(session, "bridge_stop"));
      step(summary, "bridge_stop(managed daemon stopped)", stopped?.stopped === true, {
        stopped: stopped ?? null
      });
    } else if (session) {
      skip(
        summary,
        "bridge_stop",
        "the daemon was not started as a managed daemon, so the run leaves it running"
      );
    }
    if (session) {
      step(summary, "mcp.stdout(only JSON-RPC messages)", session.transportErrors.length === 0, {
        transportErrors: session.transportErrors.slice(0, 5)
      });
      await session.client.close().catch(() => {});
      summary.environment.serverStderr = session.stderr().trim().split("\n").filter(Boolean).slice(-10);
    }
    await stopGmClient();
    rmSync(localDirectory, { recursive: true, force: true });
  }
}

const options = parseArgs(process.argv.slice(2));
const summary = await main(options);
summary.durationMs = Date.now() - startedAt;
if (options.json) process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
else {
  for (const entry of summary.steps)
    process.stdout.write(`${entry.passed ? "ok  " : "FAIL"} ${entry.name}\n`);
  for (const entry of summary.skipped) process.stdout.write(`skip ${entry.branch}: ${entry.reason}\n`);
  for (const note of summary.notes) process.stdout.write(`note ${note}\n`);
  process.stdout.write(
    `${summary.ok ? "MCP smoke passed" : "MCP smoke FAILED"} (${summary.steps.length} steps)\n`
  );
}
process.exit(summary.ok ? 0 : 1);
