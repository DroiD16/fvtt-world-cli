import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { ERROR_CODES, MESSAGE_TYPES, PROTOCOL_VERSION, createBridgeHello } from "@fvtt-world-cli/protocol";
import { afterEach, expect, it } from "vitest";

import { createCliConfigStore, createEmptyConfig } from "../src/config.js";
import { ensureDaemon } from "../src/lifecycle/ensure.js";
import { readDaemonInfo } from "../src/lifecycle/http-client.js";
import { probeDaemon } from "../src/lifecycle/probe.js";
import { readDaemonShutdownFact, writeDaemonShutdownFact } from "../src/lifecycle/shutdown-fact.js";
import { createDetachedDaemonSpawner } from "../src/lifecycle/spawn.js";
import { stopDaemon } from "../src/lifecycle/stop.js";
import {
  HARNESS_CLIENT_ID,
  bridgeSession,
  closeEvent,
  freePort,
  nextMessage,
  openSocket,
  sleep,
  waitFor,
  withPairing
} from "./helpers/daemon-harness.js";

const CHILD = fileURLToPath(new URL("./fixtures/ensure-daemon-child.mjs", import.meta.url));
const CLIENT = fileURLToPath(new URL("./fixtures/daemon-client-child.mjs", import.meta.url));
const FIXTURE = fileURLToPath(new URL("./fixtures/daemon-fixture.mjs", import.meta.url));
const BIN = fileURLToPath(new URL("../bin/fvtt-world-cli.js", import.meta.url));
const IDLE_GRACE_MS = 1_500;
const PAIRING_ID = "process-pairing";
const BRIDGE_CREDENTIAL = "b".repeat(43);

interface ReadyEvent {
  event: "ready";
  spawned: boolean;
  daemonUrl: string;
  deviceCredential: string;
  pid: number;
  instanceId: string;
}

interface StatusEvent {
  event: "status";
  ok: boolean;
  code: string | null;
}

interface ClosedEvent {
  event: "closed";
  stop: { instanceId: string; reason: string } | null;
}

type ClientEvent = ReadyEvent | StatusEvent | ClosedEvent;

let configHome: string | null = null;
let daemonPid: number | null = null;
const clients: ChildProcess[] = [];

function isAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function childEnv(daemonUrl: string) {
  return { ...process.env, XDG_CONFIG_HOME: configHome ?? undefined, FVTT_WORLD_CLI_DAEMON_URL: daemonUrl };
}

function runChild(configPath: string, daemonUrl: string) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve) => {
    const child = spawn(process.execPath, ["--import", "tsx/esm", CHILD, configPath], {
      env: childEnv(daemonUrl),
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("exit", (code) => resolve({ code, stdout, stderr }));
  });
}

function startClient(configPath: string, daemonUrl: string) {
  const child = spawn(process.execPath, ["--import", "tsx/esm", CLIENT, configPath], {
    env: childEnv(daemonUrl),
    stdio: ["pipe", "pipe", "pipe"]
  });
  clients.push(child);
  const events: ClientEvent[] = [];
  let stderr = "";
  let buffered = "";
  child.stdout.on("data", (chunk) => {
    buffered += chunk;
    const lines = buffered.split("\n");
    buffered = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) events.push(JSON.parse(line) as ClientEvent);
  });
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  const exited = new Promise<number | null>((resolve) => child.on("exit", (code) => resolve(code)));

  async function next<T extends ClientEvent["event"]>(event: T, from = 0) {
    await waitFor(
      () => events.slice(from).some((entry) => entry.event === event) || child.exitCode !== null,
      {
        timeoutMs: 40_000
      }
    );
    const found = events.slice(from).find((entry) => entry.event === event);
    if (!found) throw new Error(`client exited with ${child.exitCode} before "${event}": ${stderr}`);
    return found as Extract<ClientEvent, { event: T }>;
  }

  return {
    child,
    events,
    exited,
    ready: () => next("ready"),
    async status() {
      const from = events.length;
      child.stdin.write("status\n");
      return await next("status", from);
    },
    leave() {
      child.stdin.end();
      return exited;
    },
    async kill() {
      child.kill("SIGKILL");
      return await exited;
    }
  };
}

async function startOldRelease(port: number, credential: string) {
  const child = spawn(
    process.execPath,
    [FIXTURE, `--port=${port}`, `--credential=${credential}`, "--protocol-version=9.9.9", "--managed"],
    { stdio: ["ignore", "pipe", "inherit"] }
  );
  clients.push(child);
  const instanceId = await new Promise<string>((resolve, reject) => {
    child.stdout.once("data", (chunk: Buffer) => resolve(chunk.toString().trim().split(" ")[1]));
    child.once("exit", (code) => reject(new Error(`fixture exited early with ${code}`)));
  });
  const exited = new Promise<number | null>((resolve) => child.once("exit", (code) => resolve(code)));
  return { child, instanceId, exited };
}

function prepare(config = createEmptyConfig()) {
  configHome = mkdtempSync(join(tmpdir(), "fvtt-process-"));
  const stateDir = join(configHome, "fvtt-world-cli");
  const configPath = join(stateDir, "config.json");
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  createCliConfigStore(configPath).update(() => ({ ...config, daemonIdleGraceMs: IDLE_GRACE_MS }));
  return { stateDir, configPath };
}

async function connectBridge(daemonUrl: string) {
  const socket = await openSocket(daemonUrl, "http://localhost:30000");
  const ack = nextMessage(socket);
  socket.send(
    JSON.stringify(
      createBridgeHello({
        pairingId: PAIRING_ID,
        credential: BRIDGE_CREDENTIAL,
        clientId: HARNESS_CLIENT_ID,
        session: bridgeSession()
      })
    )
  );
  expect(await ack).toMatchObject({ type: MESSAGE_TYPES.BRIDGE_HELLO_ACK, ok: true });
  return socket;
}

afterEach(async () => {
  for (const client of clients.splice(0)) {
    if (client.exitCode === null) client.kill("SIGKILL");
  }
  if (daemonPid !== null && isAlive(daemonPid)) {
    process.kill(daemonPid, "SIGKILL");
  }
  daemonPid = null;
  if (configHome) rmSync(configHome, { recursive: true, force: true });
  configHome = null;
});

it("lets two concurrent starts with an empty configuration share one credential and one real daemon, which an explicit stop ends", async () => {
  configHome = mkdtempSync(join(tmpdir(), "fvtt-process-"));
  const configPath = join(configHome, "fvtt-world-cli", "config.json");
  const daemonUrl = `ws://127.0.0.1:${await freePort()}`;

  const [first, second] = await Promise.all([
    runChild(configPath, daemonUrl),
    runChild(configPath, daemonUrl)
  ]);
  expect(first.code, first.stderr).toBe(0);
  expect(second.code, second.stderr).toBe(0);
  const firstResult = JSON.parse(first.stdout.trim());
  const secondResult = JSON.parse(second.stdout.trim());
  expect(firstResult.authorized).toBe(true);
  expect(secondResult.authorized).toBe(true);
  expect(firstResult.deviceCredential).toBe(secondResult.deviceCredential);
  expect([firstResult.spawned, secondResult.spawned].sort()).toEqual([false, true]);

  const store = createCliConfigStore(configPath);
  const config = store.readConfig();
  expect(config?.deviceCredential).toBe(firstResult.deviceCredential);
  expect(
    readdirSync(join(configHome, "fvtt-world-cli")).filter((name) => name.startsWith(".config-"))
  ).toEqual([]);

  const info = await readDaemonInfo({ daemonUrl, deviceCredential: firstResult.deviceCredential });
  daemonPid = info.pid;
  expect(info.managed).toBe(true);
  expect(isAlive(info.pid)).toBe(true);
  expect(readFileSync(join(configHome, "fvtt-world-cli", "logs", "daemon.log"), "utf8")).toContain(
    "Listening on"
  );

  const stopped = await stopDaemon({
    daemonUrl,
    deviceCredential: firstResult.deviceCredential,
    stopTimeoutMs: 20_000
  });
  expect(stopped).toMatchObject({
    stopped: true,
    instanceId: info.instanceId,
    reason: "explicit"
  });
  await waitFor(() => !isAlive(info.pid), { timeoutMs: 15_000 });
  expect(readDaemonShutdownFact(join(configHome, "fvtt-world-cli"))).toMatchObject({
    status: "present",
    fact: { instanceId: info.instanceId, reason: "explicit", pid: info.pid }
  });
}, 120_000);

it("keeps serving a second client after the client that spawned the daemon is killed, then exits idle once that client leaves", async () => {
  const { stateDir, configPath } = prepare();
  const daemonUrl = `ws://127.0.0.1:${await freePort()}`;

  const starter = startClient(configPath, daemonUrl);
  const started = await starter.ready();
  daemonPid = started.pid;
  expect(started.spawned).toBe(true);
  const survivor = startClient(configPath, daemonUrl);
  const joined = await survivor.ready();
  expect(joined.spawned).toBe(false);
  expect(joined.instanceId).toBe(started.instanceId);

  await starter.kill();
  const control = { daemonUrl, deviceCredential: started.deviceCredential };
  await waitFor(async () => (await readDaemonInfo(control)).clients.authorized === 1, { timeoutMs: 10_000 });
  expect(await survivor.status()).toMatchObject({ ok: true });
  const info = await readDaemonInfo(control);
  expect(info).toMatchObject({ instanceId: started.instanceId, state: "running", idle: { exitAt: null } });
  expect(isAlive(started.pid)).toBe(true);

  expect(await survivor.leave()).toBe(0);
  await waitFor(() => !isAlive(started.pid), { timeoutMs: IDLE_GRACE_MS + 10_000 });
  expect(readDaemonShutdownFact(stateDir)).toMatchObject({
    status: "present",
    fact: { instanceId: started.instanceId, reason: "idle" }
  });
}, 60_000);

it("exits after the idle grace with a GM socket still connected, unless a new client arrives before the grace ends", async () => {
  const { stateDir, configPath } = prepare(
    withPairing(createEmptyConfig(), { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
  );
  const daemonUrl = `ws://127.0.0.1:${await freePort()}`;

  const first = startClient(configPath, daemonUrl);
  const started = await first.ready();
  daemonPid = started.pid;
  const control = { daemonUrl, deviceCredential: started.deviceCredential };
  const bridge = await connectBridge(started.daemonUrl);
  const bridgeClosed = closeEvent(bridge);
  expect((await readDaemonInfo(control)).bridge.connected).toBe(true);

  expect(await first.leave()).toBe(0);
  await waitFor(async () => (await readDaemonInfo(control)).idle.exitAt !== null, { timeoutMs: 10_000 });
  const second = startClient(configPath, daemonUrl);
  const rejoined = await second.ready();
  expect(rejoined).toMatchObject({ spawned: false, instanceId: started.instanceId });
  expect((await readDaemonInfo(control)).idle.exitAt).toBeNull();
  await sleep(IDLE_GRACE_MS + 500);
  expect(isAlive(started.pid)).toBe(true);
  expect(await second.status()).toMatchObject({ ok: true });

  expect(await second.leave()).toBe(0);
  await waitFor(() => !isAlive(started.pid), { timeoutMs: IDLE_GRACE_MS + 10_000 });
  expect(await bridgeClosed).toMatchObject({ code: expect.any(Number) });
  expect(readDaemonShutdownFact(stateDir)).toMatchObject({
    status: "present",
    fact: { instanceId: started.instanceId, reason: "idle" }
  });
}, 60_000);

it("treats the daemon's own stop record as stopped after a lost close frame and never spawns on a foreign or corrupt record", async () => {
  const { stateDir, configPath } = prepare();
  const daemonUrl = `ws://127.0.0.1:${await freePort()}`;

  const client = startClient(configPath, daemonUrl);
  const started = await client.ready();
  daemonPid = started.pid;
  const control = { daemonUrl, deviceCredential: started.deviceCredential };
  const stopped = await stopDaemon({ ...control, stopTimeoutMs: 20_000 });
  expect(stopped).toMatchObject({ stopped: true, instanceId: started.instanceId });
  await waitFor(() => client.events.some((entry) => entry.event === "closed"), { timeoutMs: 10_000 });
  expect(client.events).toContainEqual({
    event: "closed",
    stop: { instanceId: started.instanceId, reason: "explicit" }
  });
  expect(await client.leave()).toBe(0);
  await waitFor(() => !isAlive(started.pid), { timeoutMs: 15_000 });

  let spawned = 0;
  const store = createCliConfigStore(configPath);
  const attempt = (lastKnownInstanceId: string) =>
    ensureDaemon({
      configStore: store,
      env: { FVTT_WORLD_CLI_DAEMON_URL: daemonUrl },
      recovery: { lastKnownInstanceId },
      spawn: () => {
        spawned += 1;
      },
      startTimeoutMs: 500,
      pollMs: 20
    });

  await expect(attempt(started.instanceId)).rejects.toMatchObject({
    code: ERROR_CODES.DAEMON_UNAVAILABLE,
    details: { reason: "stopped", daemonStop: { instanceId: started.instanceId, reason: "explicit" } }
  });
  await expect(attempt("1a2b3c4d-1b2a-4c3d-8e4f-5a6b7c8d9e0f")).rejects.toMatchObject({
    code: ERROR_CODES.DAEMON_START_FAILED,
    details: { reason: "ambiguous_shutdown_record", recordedInstanceId: started.instanceId }
  });
  writeDaemonShutdownFact(stateDir, {
    instanceId: "1a2b3c4d-1b2a-4c3d-8e4f-5a6b7c8d9e0f",
    reason: "replacement",
    pid: 1,
    at: new Date().toISOString()
  });
  await expect(attempt(started.instanceId)).rejects.toMatchObject({
    code: ERROR_CODES.DAEMON_START_FAILED,
    details: { reason: "ambiguous_shutdown_record" }
  });
  writeFileSync(join(stateDir, "daemon-shutdown.json"), "{ not json");
  await expect(attempt(started.instanceId)).rejects.toMatchObject({
    code: ERROR_CODES.DAEMON_START_FAILED,
    details: { reason: "corrupt_shutdown_record" }
  });
  expect(spawned).toBe(0);
  expect(await probeDaemon(control)).toMatchObject({ status: "absent" });
  expect(readdirSync(stateDir).filter((name) => name === "daemon.lock")).toEqual([]);
}, 60_000);

it("replaces a real managed daemon of another release with a spawned one and keeps the stored credential and pairing", async () => {
  const credential = "f".repeat(43);
  const { configPath } = prepare(
    withPairing(
      { ...createEmptyConfig(), deviceCredential: credential },
      { pairingId: "keep-me", credential: BRIDGE_CREDENTIAL }
    )
  );
  const port = await freePort();
  const daemonUrl = `ws://127.0.0.1:${port}`;
  const old = await startOldRelease(port, credential);

  const result = await ensureDaemon({
    configStore: createCliConfigStore(configPath),
    env: { FVTT_WORLD_CLI_DAEMON_URL: daemonUrl },
    spawn: createDetachedDaemonSpawner({
      command: process.execPath,
      args: [BIN, "bridge", "serve", "--managed"],
      env: {
        ...process.env,
        XDG_CONFIG_HOME: configHome ?? undefined,
        FVTT_WORLD_CLI_DAEMON_URL: daemonUrl,
        FVTT_WORLD_CLI_FORCE_SRC: "1"
      }
    }),
    startTimeoutMs: 40_000,
    stopTimeoutMs: 10_000,
    pollMs: 50
  });
  expect(result).toMatchObject({
    spawned: true,
    replaced: { instanceId: old.instanceId, productVersion: "9.9.9" }
  });
  expect(await old.exited).toBe(0);
  expect(isAlive(old.child.pid as number)).toBe(false);

  const info = await readDaemonInfo({ daemonUrl, deviceCredential: credential });
  daemonPid = info.pid;
  expect(info.pid).not.toBe(old.child.pid);
  expect(info).toMatchObject({ managed: true, protocolVersion: PROTOCOL_VERSION, state: "running" });
  const persisted = createCliConfigStore(configPath).readConfig();
  expect(persisted?.deviceCredential).toBe(credential);
  expect(persisted?.pairings?.map((entry) => entry.pairingId)).toEqual(["keep-me"]);

  await stopDaemon({ daemonUrl, deviceCredential: credential, stopTimeoutMs: 20_000 });
  await waitFor(() => !isAlive(info.pid), { timeoutMs: 15_000 });
}, 90_000);
