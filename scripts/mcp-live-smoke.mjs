import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

import {
  DENIED_BY_DEFAULT_COMMANDS,
  DISCOVERABLE_COMMAND_NAMES,
  ERROR_CODES,
  getCommandDefinition
} from "../packages/protocol/src/index.js";

import {
  APPROVAL_REQUEST_SCRIPT,
  POLICY_SETTING_KEY,
  SMOKE_JOURNAL_PREFIX,
  approvalClickScript,
  approvalRequestMatches,
  delayMs,
  evaluateInGmPage,
  gmClientOutput,
  killGmClientGroup,
  launchGmClient,
  moduleSettingReadScript,
  moduleSettingWriteScript,
  overlayPolicy,
  policyBehavior,
  refusedBeforeExecution,
  removeRunJournals,
  removeSmokeRunFiles,
  resolveSmokeRunPaths,
  sourceRevision,
  stopGmClient
} from "./smoke-helpers.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cliPath = resolve(repoRoot, "packages/cli/bin/fvtt-world-cli.js");
const configHome =
  process.env.FVTT_WORLD_CLI_TEST_XDG_CONFIG_HOME || resolve(repoRoot, ".local/testing/xdg-config");
const DECLARED_TOOLS = [
  "bridge_status",
  "pairing_open",
  "command_list",
  "command_describe",
  "command_read",
  "command_write",
  "approval_await",
  "approval_cancel",
  "result_fetch",
  "workflow_guide",
  "local_file_list",
  "file_upload",
  "file_download",
  "bridge_stop"
];
const FILE_TOOLS = ["local_file_list", "file_upload", "file_download"];

const CALL_TIMEOUT_MS = 90_000;
const BRIDGE_WAIT_MS = 180_000;
const APPROVAL_WINDOW_WAIT_MS = 30_000;
const POLL_INTERVAL_MS = 500;
const OWNERSHIP_PROBE_MS = 30_000;
const CREATION_SETTLE_MS = 10_000;
const WATCHDOG_DEFAULT_MINUTES = 30;
const APPROVE_COMMANDS = ["journal.update", "file.read"];
const DENY_COMMAND = "chat.flush";
const SMOKE_COMMANDS = [
  "actor.get",
  "actor.update",
  "chat.flush",
  "journal.create",
  "journal.get",
  "journal.list",
  "journal.update",
  "journal.update-many",
  "journal.delete",
  "journal.delete-many",
  "file.list",
  "file.mkdir",
  "file.upload",
  "file.read",
  "file.delete"
];
const TOOL_COMMANDS = { file_upload: "file.upload", file_download: "file.read" };

class WatchdogError extends Error {}
class InterruptError extends Error {}

const startedAt = Date.now();
const watchdog = { deadlineMs: Infinity, cleanupPhase: false };
const interruption = new AbortController();
const requestedCommands = new Set();

function parseArgs(argv) {
  const options = {
    json: false,
    actorId: process.env.FVTT_WORLD_CLI_TEST_ACTOR_ID || null,
    gmControlUrl: process.env.FVTT_WORLD_CLI_TEST_GM_CONTROL || null,
    gmClientCommand: process.env.FVTT_WORLD_CLI_TEST_GM_CLIENT_CMD || null,
    foundryDataDir: process.env.FVTT_WORLD_CLI_TEST_FOUNDRY_DATA_DIR || null,
    maxMinutes: Number(process.env.FVTT_WORLD_CLI_TEST_MAX_MINUTES) || WATCHDOG_DEFAULT_MINUTES
  };
  const valued = {
    "--actor-id": "actorId",
    "--gm-control": "gmControlUrl",
    "--gm-client-cmd": "gmClientCommand",
    "--foundry-data-dir": "foundryDataDir"
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--max-minutes") options.maxMinutes = Number(argv[++index]) || options.maxMinutes;
    else if (valued[arg]) options[valued[arg]] = argv[++index] || options[valued[arg]];
    else if (arg === "--help" || arg === "-h") {
      process.stdout.write(
        [
          "Usage: npm run smoke:mcp -- --actor-id <id> --foundry-data-dir <path>",
          "                          (--gm-client-cmd <shell command> | --gm-control <url>) [--max-minutes <n>] [--json]",
          "",
          "Drives the MCP server (`mcp serve` from source) with the SDK client over stdio against the",
          "live test world, using the isolated config under .local/testing/xdg-config. The GM control",
          "endpoint sets the behaviour of the commands the run calls on top of the stored command",
          "policy, answers the approval window for the run's own requests, and restores the stored",
          "policy afterwards; --gm-client-cmd starts a GM client that owns one.",
          "The run deletes its journals and its own smoke/mcp-<stamp> directory, including those whose",
          "creation it never saw answered. It creates the parent worlds/<world>/fvtt-world-cli/smoke",
          "directories when they are missing and leaves them in place, as the CLI smoke shares them.",
          "The supported Foundry versions cannot delete files, so --foundry-data-dir (or",
          "FVTT_WORLD_CLI_TEST_FOUNDRY_DATA_DIR) is required: it names the instance's Data directory,",
          "and the run stops before its first write when that directory holds no directory for the",
          "connected world.",
          "Cleanup it cannot finish fails the run, and the summary lists what remains under leftovers.",
          `--max-minutes aborts a longer run (default ${WATCHDOG_DEFAULT_MINUTES}); cleanup still executes.`,
          ""
        ].join("\n")
      );
      process.exit(0);
    }
  }
  if (!options.foundryDataDir) {
    throw new Error(
      "Foundry Data dir is required; pass --foundry-data-dir <path> or set " +
        "FVTT_WORLD_CLI_TEST_FOUNDRY_DATA_DIR"
    );
  }
  return options;
}

function assertWatchdog() {
  if (watchdog.cleanupPhase) return;
  if (interruption.signal.aborted) {
    throw new InterruptError(`${interruption.signal.reason} received; cleanup still executes.`);
  }
  if (Date.now() - startedAt > watchdog.deadlineMs) {
    throw new WatchdogError(`The run exceeded its --max-minutes budget; cleanup still executes.`);
  }
}

function installInterruptCleanup() {
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      if (!interruption.signal.aborted) {
        interruption.abort(signal);
        return;
      }
      killGmClientGroup("SIGKILL");
      process.removeAllListeners(signal);
      process.kill(process.pid, signal);
    });
  }
}

function untilInterrupted(work) {
  return new Promise((resolveWork, rejectWork) => {
    const stop = () => rejectWork(new InterruptError(`${interruption.signal.reason} received`));
    if (interruption.signal.aborted) return stop();
    interruption.signal.addEventListener("abort", stop, { once: true });
    work.then(resolveWork, rejectWork).finally(() => interruption.signal.removeEventListener("abort", stop));
  });
}

function step(summary, name, passed, details = {}) {
  summary.steps.push({ name, passed: Boolean(passed), atMs: Date.now() - startedAt, details });
  if (!passed) summary.ok = false;
  return Boolean(passed);
}

function skip(summary, branch, reason) {
  summary.skipped.push({ branch, reason });
}

async function openMcp(environment, allowedDirectories) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cliPath, "mcp", "serve", ...allowedDirectories.flatMap((directory) => ["--allow-dir", directory])],
    env: environment,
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
  try {
    await client.connect(transport);
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }
  return { client, transportErrors, stderr: () => stderr };
}

async function call(session, name, args = {}, onDispatch = () => {}) {
  assertWatchdog();
  const command = name === "command_read" || name === "command_write" ? args.name : TOOL_COMMANDS[name];
  if (command) requestedCommands.add(command);
  onDispatch();
  try {
    const result = await session.client.callTool(
      { name, arguments: args },
      { timeout: CALL_TIMEOUT_MS, ...(watchdog.cleanupPhase ? {} : { signal: interruption.signal }) }
    );
    const text = result.content?.[0];
    const image = result.content?.[1];
    const content =
      result.structuredContent ??
      (text?.type === "text" && image?.type === "image" ? JSON.parse(text.text) : null);
    return { isError: result.isError === true, content };
  } catch (error) {
    if (!watchdog.cleanupPhase && interruption.signal.aborted) {
      throw new InterruptError(`${interruption.signal.reason} received; cleanup still executes.`);
    }
    return { isError: true, content: null, thrown: error instanceof Error ? error.message : String(error) };
  }
}

const dataOf = (result) => result.content?.data;
const errorOf = (result) => dataOf(result)?.error ?? null;
const errorCodeOf = (result) => errorOf(result)?.code ?? null;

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

async function allowPendingApproval(gmControlUrl, expected) {
  const deadline = Date.now() + APPROVAL_WINDOW_WAIT_MS;
  let observed = null;
  while (Date.now() < deadline) {
    assertWatchdog();
    const view = await evaluateInGmPage(gmControlUrl, APPROVAL_REQUEST_SCRIPT);
    if (approvalRequestMatches(view, expected)) {
      const clicked = await evaluateInGmPage(gmControlUrl, approvalClickScript("allow", view.approvalId));
      return { clicked: clicked === true, windowApprovalId: view.approvalId, windowParams: view.params };
    }
    if (view) observed = view;
    await delayMs(POLL_INTERVAL_MS);
  }
  return { clicked: false, windowApprovalId: null, expected, observed };
}

function scratchPolicy(storedPolicy) {
  const denied = SMOKE_COMMANDS.filter(
    (command) => command !== DENY_COMMAND && DENIED_BY_DEFAULT_COMMANDS.includes(command)
  );
  if (denied.length > 0) {
    throw new Error(`The MCP smoke must not allow deny-by-default commands: ${denied.join(", ")}`);
  }
  const overrides = Object.fromEntries(SMOKE_COMMANDS.map((command) => [command, "allow"]));
  for (const command of APPROVE_COMMANDS) overrides[command] = "approve";
  overrides[DENY_COMMAND] = "deny";
  return overlayPolicy(storedPolicy, overrides);
}

function daemonOwnership(status) {
  const daemon = status?.daemon;
  return daemon?.available === true && typeof daemon.managed === "boolean" ? daemon.managed : null;
}

async function probeDaemonOwnership(session) {
  const deadline = Date.now() + OWNERSHIP_PROBE_MS;
  for (;;) {
    const result = await call(session, "bridge_status");
    const status = (await readFullResult(session, result)).value;
    const managed = daemonOwnership(status);
    if (managed !== null || Date.now() >= deadline) {
      return {
        managed,
        daemon: status?.daemon ?? null,
        error: status ? null : (dataOf(result)?.error ?? result.thrown ?? null)
      };
    }
    await delayMs(POLL_INTERVAL_MS);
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

async function runApprovedWrite(summary, session, options, label, tool, args, request) {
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
  const expected = request(pendingData.approvalId);
  const decision = await allowPendingApproval(options.gmControlUrl, expected);
  step(summary, `${label}(GM allows ${expected.command} in Foundry)`, decision.clicked, decision);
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
    environment: {
      ...sourceRevision(repoRoot),
      actorId: options.actorId,
      cliConfigHome: configHome,
      foundryDataDir: options.foundryDataDir,
      declaredTools: DECLARED_TOOLS
    },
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
  const serverHome = mkdtempSync(join(tmpdir(), "fvtt-world-cli-mcp-smoke-home-"));
  const serverEnvironment = Object.fromEntries(
    Object.entries({
      ...process.env,
      FVTT_WORLD_CLI_FORCE_SRC: "1",
      HOME: serverHome,
      USERPROFILE: serverHome,
      XDG_CONFIG_HOME: configHome
    }).filter((entry) => entry[1] !== undefined)
  );
  const created = { journalCreations: [], journals: [], files: [], run: null };
  const sessions = [];
  let session = null;
  let policy = null;
  let daemonManaged = null;
  installInterruptCleanup();

  try {
    if (!step(summary, "actor.fixture", Boolean(options.actorId), { actorId: options.actorId }))
      return summary;

    const bare = await openMcp(serverEnvironment, []);
    sessions.push(bare);
    const first = (await readFullResult(bare, await call(bare, "bridge_status"))).value;
    daemonManaged = daemonOwnership(first);
    summary.environment.daemon = {
      managed: daemonManaged,
      protocolVersion: first?.daemon?.protocolVersion ?? null,
      pid: first?.daemon?.pid ?? null
    };
    const bareTools = (await bare.client.listTools()).tools.map((tool) => tool.name).sort();
    await bare.client.close();
    step(
      summary,
      "tools/list(no allowed directories: D2 without file tools)",
      JSON.stringify(bareTools) ===
        JSON.stringify(DECLARED_TOOLS.filter((name) => !FILE_TOOLS.includes(name)).sort()),
      { tools: bareTools }
    );

    session = await openMcp(serverEnvironment, [localDirectory]);
    sessions.push(session);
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

    if (
      !step(
        summary,
        "bridge_status(first call after connect: daemon available and compatible)",
        first?.daemon?.available === true && first.daemon.compatible === true,
        { daemon: first?.daemon ?? null, userGuidance: first?.userGuidance ?? null }
      )
    ) {
      return summary;
    }

    if (options.gmClientCommand) {
      try {
        const { controlUrl } = await untilInterrupted(launchGmClient(options.gmClientCommand, repoRoot));
        options.gmControlUrl ||= controlUrl;
        summary.notes.push(
          `This run started its own GM client and stops its process group at the end (${controlUrl}).`
        );
      } catch (error) {
        if (error instanceof InterruptError) throw error;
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
        gmClientOutput: gmClientOutput()
      })
    ) {
      return summary;
    }
    step(summary, "bridge_status(world connected arrives inline)", bridge.delivery === "inline", {
      delivery: bridge.delivery,
      moduleCount: world.moduleCount ?? null,
      hasModules: Object.hasOwn(world, "modules"),
      hasCommands: Object.hasOwn(world, "commands")
    });
    step(
      summary,
      "bridge_status(allowed directories are the realpath of the configured folder)",
      JSON.stringify(bridge.status.allowedDirectories) === JSON.stringify([realpathSync(localDirectory)]),
      { allowedDirectories: bridge.status.allowedDirectories }
    );
    const worldId = summary.environment.worldId;
    const smokeDirectory = `worlds/${worldId}/fvtt-world-cli/smoke/mcp-${stamp}`;
    let destinationError = null;
    try {
      resolveSmokeRunPaths(options.foundryDataDir, worldId, smokeDirectory, []);
    } catch (error) {
      destinationError = error instanceof Error ? error.message : String(error);
    }
    if (
      !step(summary, "--foundry-data-dir holds the connected world", destinationError === null, {
        foundryDataDir: options.foundryDataDir,
        reason: destinationError
      })
    ) {
      return summary;
    }

    const storedPolicy = await evaluateInGmPage(
      options.gmControlUrl,
      moduleSettingReadScript(POLICY_SETTING_KEY)
    );
    const scratch = scratchPolicy(storedPolicy);
    const writePolicy = (value) =>
      evaluateInGmPage(options.gmControlUrl, moduleSettingWriteScript(POLICY_SETTING_KEY, value));
    policy = { restore: () => writePolicy(storedPolicy) };
    await writePolicy(scratch);
    step(summary, "policy.scratch", true, { stored: storedPolicy, overrides: scratch.overrides });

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
      .filter((entry) => entry.policy !== policyBehavior(scratch, entry.command))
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
    step(
      summary,
      "command_read(actor.get reports itemCount without items)",
      !actorRead.isError &&
        actor?.id === options.actorId &&
        Number.isInteger(actor.itemCount) &&
        !Object.hasOwn(actor, "items"),
      {
        name: actor?.name ?? null,
        itemCount: actor?.itemCount ?? null,
        delivery: actorRead.content?.delivery?.mode ?? null,
        error: dataOf(actorRead)?.error ?? actorRead.thrown ?? null
      }
    );
    const actorItemsRead = await call(session, "command_read", {
      name: "actor.get",
      params: { actorId: options.actorId, include: ["items"] }
    });
    const actorWithItems = (await readFullResult(session, actorItemsRead)).value?.actor;
    step(
      summary,
      "command_read(actor.get with include items returns every owned item)",
      !actorItemsRead.isError &&
        Array.isArray(actorWithItems?.items) &&
        actorWithItems.items.length === actor?.itemCount &&
        actorWithItems.itemCount === actor?.itemCount,
      {
        itemCount: actorWithItems?.itemCount ?? null,
        items: Array.isArray(actorWithItems?.items) ? actorWithItems.items.length : null,
        delivery: actorItemsRead.content?.delivery?.mode ?? null,
        error: dataOf(actorItemsRead)?.error ?? actorItemsRead.thrown ?? null
      }
    );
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

    const names = [`${SMOKE_JOURNAL_PREFIX}A ${stamp}`, `${SMOKE_JOURNAL_PREFIX}B ${stamp}`];
    for (const name of names) {
      const creation = { name, id: null, refused: false };
      const createdJournal = await call(
        session,
        "command_write",
        { name: "journal.create", params: { data: { name } } },
        () => created.journalCreations.push(creation)
      );
      const journalId = dataOf(createdJournal)?.journal?.id ?? null;
      creation.id = journalId;
      creation.refused = refusedBeforeExecution(errorOf(createdJournal));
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

    const approvedName = `${SMOKE_JOURNAL_PREFIX}A approved ${stamp}`;
    const approved = await runApprovedWrite(
      summary,
      session,
      options,
      "command_write(journal.update approve policy)",
      "command_write",
      { name: "journal.update", params: { journalId: journalA, patch: { name: approvedName } } },
      (approvalId) => ({ command: "journal.update", approvalId })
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

    const bulkName = `${SMOKE_JOURNAL_PREFIX}A bulk ${stamp}`;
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

    created.run = { worldId, directory: smokeDirectory };
    for (const path of [
      `worlds/${worldId}/fvtt-world-cli`,
      `worlds/${worldId}/fvtt-world-cli/smoke`,
      smokeDirectory
    ]) {
      const artifact = { kind: "managed directory", path, confirmed: false, refused: false };
      const made = await call(session, "command_write", { name: "file.mkdir", params: { path } }, () => {
        if (path === smokeDirectory) created.files.push(artifact);
      });
      artifact.confirmed = step(
        summary,
        `file.mkdir(${path.split("/").slice(2).join("/")})`,
        dataOf(made)?.directory?.path === path,
        {
          error: dataOf(made)?.error ?? made.thrown ?? null
        }
      );
      artifact.refused = refusedBeforeExecution(errorOf(made));
    }
    const remotePath = `${smokeDirectory}/roundtrip.txt`;
    const uploadedFile = { kind: "managed file", path: remotePath, confirmed: false, refused: false };
    const upload = await call(
      session,
      "file_upload",
      { sourcePath: sourceEntry?.path ?? join(localDirectory, sourceName), path: remotePath },
      () => created.files.push(uploadedFile)
    );
    const uploaded = !upload.isError && upload.content?.operation?.status === "succeeded";
    uploadedFile.confirmed = uploaded;
    uploadedFile.refused = refusedBeforeExecution(errorOf(upload));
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
          () => ({ command: "file.read", params: { path: remotePath } })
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
    const outcome =
      error instanceof WatchdogError
        ? "watchdog"
        : error instanceof InterruptError
          ? "interrupted"
          : "aborted";
    step(summary, `run.${outcome}`, false, {
      reason: error instanceof Error ? error.message : String(error)
    });
    summary.notes.push(
      "The run aborted; every step after the failed one is unverified. Cleanup still executed."
    );
    return summary;
  } finally {
    watchdog.cleanupPhase = true;
    let cleanup = interruption.signal.aborted ? null : session;
    if (
      !cleanup &&
      (created.journalCreations.length > 0 || created.files.length > 0 || daemonManaged !== false)
    ) {
      cleanup = await openMcp(serverEnvironment, []).catch(() => null);
      if (cleanup) sessions.push(cleanup);
      summary.notes.push(
        interruption.signal.aborted
          ? "The run was interrupted, so cleanup used a new MCP session: an interrupt from the terminal also stops the first server."
          : "The main MCP session never opened, so cleanup used a new MCP session."
      );
    }
    if (created.journalCreations.length > 0 && !cleanup) {
      const status = "not attempted: no MCP session";
      const leftovers = [
        ...created.journals.map((id) => ({ kind: "journal", id, status })),
        ...created.journalCreations
          .filter((entry) => !entry.id && !entry.refused)
          .map((entry) => ({ kind: "journal", name: entry.name, status }))
      ];
      step(
        summary,
        "journal cleanup(no journal named with the run's stamp remains)",
        leftovers.length === 0,
        {
          reason: "no MCP session could be opened for cleanup",
          leftovers
        }
      );
      summary.leftovers.push(...leftovers);
    } else if (created.journalCreations.length > 0) {
      const command = (tool) => async (name, params) => {
        const result = await call(cleanup, tool, { name, params });
        if (result.isError) return { data: null, error: dataOf(result)?.error ?? result.thrown ?? "failed" };
        return { data: (await readFullResult(cleanup, result)).value, error: null };
      };
      const journals = await removeRunJournals({
        read: command("command_read"),
        write: command("command_write"),
        stamp,
        knownIds: created.journals,
        unansweredNames: created.journalCreations
          .filter((entry) => !entry.id && !entry.refused)
          .map((entry) => entry.name),
        settleMs: CREATION_SETTLE_MS,
        pollMs: POLL_INTERVAL_MS
      });
      step(summary, "journal cleanup(no journal named with the run's stamp remains)", journals.ok, journals);
      summary.leftovers.push(...journals.leftovers);
    }
    const unsupported = [];
    for (const artifact of created.files.filter((entry) => !entry.refused)) {
      if (artifact.kind === "managed directory" || !cleanup) {
        unsupported.push(artifact);
        continue;
      }
      const removed = await call(cleanup, "command_write", {
        name: "file.delete",
        params: { path: artifact.path }
      });
      const code = errorCodeOf(removed);
      if (removed.isError && code === ERROR_CODES.UNSUPPORTED_OPERATION) {
        unsupported.push(artifact);
        continue;
      }
      step(summary, "file.delete(cleanup)", !removed.isError, { path: artifact.path, code });
      if (removed.isError)
        summary.leftovers.push({
          kind: artifact.kind,
          path: artifact.path,
          status: `failed: ${code ?? removed.thrown}`
        });
    }
    if (unsupported.length > 0) {
      const runDirectory = created.run.directory;
      const listed = async (path) => {
        const result = await call(cleanup, "command_read", { name: "file.list", params: { path } });
        const listing = result.isError ? null : (await readFullResult(cleanup, result)).value;
        if (!Array.isArray(listing?.entries) || listing.hasMore !== false) {
          throw new Error(
            `file.list ${path} failed: ${errorCodeOf(result) ?? result.thrown ?? "no complete listing"}`
          );
        }
        return listing.entries.map((entry) => entry.path);
      };
      const removal = await removeSmokeRunFiles({
        foundryDataDir: options.foundryDataDir,
        worldId: created.run.worldId,
        runDirectory,
        artifacts: unsupported,
        listRun: cleanup
          ? async () =>
              (await listed(dirname(runDirectory))).includes(runDirectory)
                ? [runDirectory, ...(await listed(runDirectory))]
                : []
          : null,
        settleMs: CREATION_SETTLE_MS,
        pollMs: POLL_INTERVAL_MS
      });
      step(summary, "Foundry files removed from disk (file.delete is unsupported)", removal.ok, {
        foundryDataDir: options.foundryDataDir,
        ...removal
      });
      summary.leftovers.push(...removal.leftovers);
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
      const unlisted = [...requestedCommands].filter((command) => !SMOKE_COMMANDS.includes(command));
      step(
        summary,
        "policy.scratch(lists every command named by the run's tool calls)",
        unlisted.length === 0,
        {
          unlisted
        }
      );
    }
    if (cleanup && daemonManaged === null) {
      const probe = await probeDaemonOwnership(cleanup);
      daemonManaged = probe.managed;
      step(
        summary,
        "bridge_status(cleanup reads the daemon ownership the run never learned)",
        probe.managed !== null,
        {
          ...probe,
          reason:
            probe.managed === null
              ? "no bridge_status answer named the daemon's ownership, so a managed daemon may still run"
              : null
        }
      );
    }
    if (cleanup && daemonManaged === true) {
      const stopped = dataOf(await call(cleanup, "bridge_stop"));
      step(summary, "bridge_stop(managed daemon stopped)", stopped?.stopped === true, {
        stopped: stopped ?? null
      });
    } else if (!cleanup && daemonManaged !== false) {
      step(summary, "bridge_stop(managed daemon stopped)", false, {
        reason:
          daemonManaged === true
            ? "no MCP session could be opened for cleanup, so the managed daemon may still run"
            : "no MCP session could be opened for cleanup and the run never learned whether the daemon is managed, so a managed daemon may still run"
      });
    } else if (cleanup && daemonManaged === false) {
      skip(
        summary,
        "bridge_stop",
        "the daemon was not started as a managed daemon, so the run leaves it running"
      );
    }
    if (sessions.length > 0) {
      const transportErrors = sessions.flatMap((entry) => entry.transportErrors);
      step(summary, "mcp.stdout(only JSON-RPC messages)", transportErrors.length === 0, {
        transportErrors: transportErrors.slice(0, 5)
      });
      for (const entry of sessions) await entry.client.close().catch(() => {});
      summary.environment.serverStderr = sessions
        .flatMap((entry) => entry.stderr().trim().split("\n"))
        .filter(Boolean)
        .slice(-10);
    }
    step(summary, "cleanup(nothing left behind)", summary.leftovers.length === 0, {
      leftovers: summary.leftovers.length
    });
    await stopGmClient();
    rmSync(localDirectory, { recursive: true, force: true });
    rmSync(serverHome, { recursive: true, force: true });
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
  for (const entry of summary.leftovers)
    process.stdout.write(
      `left ${entry.kind} ${entry.path ?? entry.id ?? entry.name}${entry.status ? ` (${entry.status})` : ""}\n`
    );
  for (const note of summary.notes) process.stdout.write(`note ${note}\n`);
  process.stdout.write(
    `${summary.ok ? "MCP smoke passed" : "MCP smoke FAILED"} (${summary.steps.length} steps)\n`
  );
}
process.exit(summary.ok ? 0 : 1);
