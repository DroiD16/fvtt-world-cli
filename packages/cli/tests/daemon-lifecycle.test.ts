import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { ERROR_CODES, MESSAGE_TYPES, PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocketServer } from "ws";

import { createBridgeDaemon } from "../src/bridge/daemon.js";
import { createCliConfigStore, createEmptyConfig } from "../src/config.js";
import { requestControl } from "../src/client/control.js";
import { createDeadline } from "../src/lifecycle/deadline.js";
import { assessRecovery, ensureDaemon } from "../src/lifecycle/ensure.js";
import { readDaemonInfo, requestDaemonShutdown } from "../src/lifecycle/http-client.js";
import { acquireDaemonLock, daemonLockPath } from "../src/lifecycle/lock.js";
import { probeDaemon } from "../src/lifecycle/probe.js";
import { writeDaemonShutdownFact } from "../src/lifecycle/shutdown-fact.js";
import { inspectDaemon } from "../src/lifecycle/status.js";
import { stopDaemon, waitForDaemonToLeave } from "../src/lifecycle/stop.js";
import { createDetachedDaemonSpawner, type DaemonSpawnContext } from "../src/lifecycle/spawn.js";
import { freePort, sleep, waitFor, withPairing } from "./helpers/daemon-harness.js";

const FIXTURE = fileURLToPath(new URL("./fixtures/daemon-fixture.mjs", import.meta.url));

const daemons: Array<ReturnType<typeof createBridgeDaemon>> = [];
const children: ChildProcess[] = [];
const closers: Array<() => Promise<void> | void> = [];
const directories: string[] = [];

function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "fvtt-lifecycle-"));
  directories.push(dir);
  return dir;
}

async function startDaemon(options: Partial<Parameters<typeof createBridgeDaemon>[0]> = {}) {
  const daemon = createBridgeDaemon({
    daemonUrl: `ws://127.0.0.1:${await freePort()}`,
    config: createEmptyConfig(),
    stateDir: tempDir(),
    ...options
  });
  await daemon.start();
  daemons.push(daemon);
  return daemon;
}

async function startFixture(port: number, credential: string, flags: string[] = []) {
  const child = spawn(process.execPath, [FIXTURE, `--port=${port}`, `--credential=${credential}`, ...flags], {
    stdio: ["ignore", "pipe", "inherit"]
  });
  children.push(child);
  const instanceId = await new Promise<string>((resolve, reject) => {
    child.stdout?.once("data", (chunk: Buffer) => resolve(chunk.toString().trim().split(" ")[1]));
    child.once("exit", (code) => reject(new Error(`fixture exited early with ${code}`)));
  });
  const exited = new Promise<number | null>((resolve) => child.once("exit", (code) => resolve(code)));
  return { child, instanceId, exited, url: `ws://127.0.0.1:${port}` };
}

function isAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function inProcessSpawner(
  started: Array<ReturnType<typeof createBridgeDaemon>>,
  extra: Partial<Parameters<typeof createBridgeDaemon>[0]> = {}
) {
  return async (context: DaemonSpawnContext) => {
    const store = createCliConfigStore(context.configPath);
    const daemon = createBridgeDaemon({
      daemonUrl: context.daemonUrl,
      configStore: store,
      config: store.readConfig() ?? undefined,
      managed: true,
      stateDir: context.stateDir,
      ...extra
    });
    await daemon.start();
    started.push(daemon);
    daemons.push(daemon);
  };
}

afterEach(async () => {
  for (const close of closers.splice(0)) await close();
  for (const daemon of daemons.splice(0)) await daemon.stop();
  for (const child of children.splice(0)) {
    if (child.exitCode === null && child.pid) child.kill("SIGKILL");
  }
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("daemon probe", () => {
  it("classifies a free address as absent", async () => {
    const port = await freePort();
    expect(await probeDaemon({ daemonUrl: `ws://127.0.0.1:${port}`, deviceCredential: "x" })).toMatchObject({
      status: "absent"
    });
  });

  it("classifies a compatible daemon as ready and a foreign credential as unauthorized", async () => {
    const daemon = await startDaemon();
    expect(
      await probeDaemon({ daemonUrl: daemon.daemonUrl, deviceCredential: daemon.config.deviceCredential })
    ).toEqual({ status: "ready" });
    expect(
      await probeDaemon({ daemonUrl: daemon.daemonUrl, deviceCredential: "y".repeat(43) })
    ).toMatchObject({
      status: "unauthorized",
      code: ERROR_CODES.UNAUTHORIZED
    });
  });

  it("classifies a daemon of another release as a version mismatch with its version", async () => {
    const port = await freePort();
    const fixture = await startFixture(port, "c".repeat(43), ["--protocol-version=9.9.9", "--managed"]);
    expect(await probeDaemon({ daemonUrl: fixture.url, deviceCredential: "c".repeat(43) })).toMatchObject({
      status: "mismatch",
      code: ERROR_CODES.DAEMON_VERSION_MISMATCH,
      actualVersion: "9.9.9"
    });
  });

  it("classifies a plain HTTP listener and a WebSocket server with a foreign first frame as occupied", async () => {
    const port = await freePort();
    const http = createServer((_request, response) => response.end("hello"));
    await new Promise<void>((resolve) => http.listen(port, "127.0.0.1", resolve));
    closers.push(() => new Promise<void>((resolve) => http.close(() => resolve())));
    expect(await probeDaemon({ daemonUrl: `ws://127.0.0.1:${port}`, deviceCredential: "x" })).toMatchObject({
      status: "occupied",
      code: ERROR_CODES.DAEMON_PORT_OCCUPIED
    });

    const wsPort = await freePort();
    const wss = new WebSocketServer({ host: "127.0.0.1", port: wsPort });
    wss.on("connection", (socket) => socket.send("not json"));
    await new Promise<void>((resolve) => wss.once("listening", resolve));
    closers.push(() => new Promise<void>((resolve) => wss.close(() => resolve())));
    expect(await probeDaemon({ daemonUrl: `ws://127.0.0.1:${wsPort}`, deviceCredential: "x" })).toMatchObject(
      {
        status: "occupied"
      }
    );
  });
});

describe("daemon control client", () => {
  it("reads and validates the info of a running daemon", async () => {
    const daemon = await startDaemon({ managed: true });
    const info = await readDaemonInfo({
      daemonUrl: daemon.daemonUrl,
      deviceCredential: daemon.config.deviceCredential
    });
    expect(info).toMatchObject({ instanceId: daemon.instanceId, managed: true, state: "running" });
  });

  it("reports an old daemon without control routes as an unknown contract instead of a stop target", async () => {
    const port = await freePort();
    const wss = new WebSocketServer({ host: "127.0.0.1", port });
    await new Promise<void>((resolve) => wss.once("listening", resolve));
    closers.push(() => new Promise<void>((resolve) => wss.close(() => resolve())));
    await expect(
      readDaemonInfo({ daemonUrl: `ws://127.0.0.1:${port}`, deviceCredential: "x" })
    ).rejects.toMatchObject({
      code: ERROR_CODES.INVALID_MESSAGE,
      details: { reason: "unknown_contract", httpStatus: 426 }
    });
  });

  it("never follows a redirect with the credential", async () => {
    const port = await freePort();
    const requests: string[] = [];
    const http = createServer((request, response) => {
      requests.push(`${request.method} ${request.url}`);
      response.writeHead(302, { location: `http://127.0.0.1:${port}/elsewhere` });
      response.end();
    });
    await new Promise<void>((resolve) => http.listen(port, "127.0.0.1", resolve));
    closers.push(() => new Promise<void>((resolve) => http.close(() => resolve())));
    await expect(
      readDaemonInfo({ daemonUrl: `ws://127.0.0.1:${port}`, deviceCredential: "x" })
    ).rejects.toMatchObject({
      code: ERROR_CODES.INVALID_MESSAGE,
      details: { reason: "unknown_contract", httpStatus: 302 }
    });
    expect(requests).toEqual(["GET /daemon/info"]);
  });

  it("surfaces a daemon-reported control error with its code", async () => {
    const daemon = await startDaemon();
    await expect(
      stopDaemon({ daemonUrl: daemon.daemonUrl, deviceCredential: daemon.config.deviceCredential })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_NOT_MANAGED,
      details: { httpStatus: 403 }
    });
    expect(daemon.state).toBe("running");
  });

  it("refuses to stop a different daemon now listening at the same address", async () => {
    const daemon = await startDaemon({ managed: true });
    await expect(
      stopDaemon({
        daemonUrl: daemon.daemonUrl,
        deviceCredential: daemon.config.deviceCredential,
        expectedInstanceId: "old"
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_INSTANCE_CHANGED,
      details: { currentInstanceId: daemon.instanceId }
    });
    expect(daemon.state).toBe("running");
  });

  it("stops a managed daemon and reports the released address", async () => {
    const daemon = await startDaemon({ managed: true });
    const result = await stopDaemon({
      daemonUrl: daemon.daemonUrl,
      deviceCredential: daemon.config.deviceCredential
    });
    expect(result).toMatchObject({
      stopped: true,
      instanceId: daemon.instanceId,
      reason: "explicit"
    });
    expect(await probeDaemon({ daemonUrl: daemon.daemonUrl, deviceCredential: "x" })).toMatchObject({
      status: "absent"
    });
  });

  it("times out without killing a daemon that accepts the stop but never leaves", async () => {
    const port = await freePort();
    const fixture = await startFixture(port, "d".repeat(43), ["--managed", "--hang"]);
    await expect(
      stopDaemon({ daemonUrl: fixture.url, deviceCredential: "d".repeat(43), stopTimeoutMs: 400, pollMs: 50 })
    ).rejects.toMatchObject({ code: ERROR_CODES.DAEMON_STOP_TIMEOUT, details: { reason: "stop_timeout" } });
    expect(isAlive(fixture.child.pid as number)).toBe(true);
  });

  it("refines an unknown contract into a version mismatch for status when the handshake reveals the version", async () => {
    const port = await freePort();
    await startFixture(port, "e".repeat(43), ["--protocol-version=8.8.8", "--no-http"]);
    await expect(
      inspectDaemon({ daemonUrl: `ws://127.0.0.1:${port}`, deviceCredential: "e".repeat(43) })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_VERSION_MISMATCH,
      details: { actualVersion: "8.8.8", replacement: "unavailable" }
    });
  });
});

describe("stop reconciliation", () => {
  const INSTANCE_A = "0f3c1c9e-1b2a-4c3d-8e4f-5a6b7c8d9e0f";
  const INSTANCE_B = "1a2b3c4d-1b2a-4c3d-8e4f-5a6b7c8d9e0f";

  function describeInstance(instanceId: string, port: number, state: "running" | "stopping") {
    return {
      productVersion: PROTOCOL_VERSION,
      protocolVersion: PROTOCOL_VERSION,
      managed: true,
      instanceId,
      pid: process.pid,
      startedAt: new Date().toISOString(),
      uptimeMs: 1,
      daemonUrl: `ws://127.0.0.1:${port}/`,
      state,
      ...(state === "stopping" ? { stopReason: "explicit" } : {}),
      clients: { authorized: 0 },
      bridge: { connected: false, worldId: null, worldTitle: null },
      requests: { pending: 0 },
      approvals: { pending: 0 },
      protectedResults: { count: 0, latestExpiresAt: null },
      idle: { graceMs: 600_000, exitAt: null }
    };
  }

  async function changingListener(port: number, { answerShutdown }: { answerShutdown: boolean }) {
    let instanceId = INSTANCE_A;
    let shutdownRequests = 0;
    const http = createServer((request, response) => {
      if (request.method === "GET") {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify(describeInstance(instanceId, port, "running")));
        return;
      }
      shutdownRequests += 1;
      const stopped = instanceId;
      instanceId = INSTANCE_B;
      if (!answerShutdown) {
        request.socket.destroy();
        return;
      }
      response.writeHead(202, { "content-type": "application/json" });
      response.end(JSON.stringify({ status: "stopping", instanceId: stopped }));
    });
    await new Promise<void>((resolve) => http.listen(port, "127.0.0.1", resolve));
    closers.push(() => {
      http.closeAllConnections();
      return new Promise<void>((resolve) => http.close(() => resolve()));
    });
    return { shutdownRequests: () => shutdownRequests };
  }

  it("reports an instance change instead of a stop when another instance takes the address before it is free", async () => {
    const port = await freePort();
    const listener = await changingListener(port, { answerShutdown: true });
    await expect(
      stopDaemon({
        daemonUrl: `ws://127.0.0.1:${port}`,
        deviceCredential: "x",
        stopTimeoutMs: 2_000,
        pollMs: 20
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_INSTANCE_CHANGED,
      details: { reason: "instance_changed", instanceId: INSTANCE_A, currentInstanceId: INSTANCE_B }
    });
    expect(listener.shutdownRequests()).toBe(1);
  });

  it("does not retarget a lost stop request at the instance that answers afterwards", async () => {
    const port = await freePort();
    const listener = await changingListener(port, { answerShutdown: false });
    await expect(
      stopDaemon({
        daemonUrl: `ws://127.0.0.1:${port}`,
        deviceCredential: "x",
        stopTimeoutMs: 2_000,
        pollMs: 20
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_INSTANCE_CHANGED,
      details: { reason: "instance_changed", instanceId: INSTANCE_A, currentInstanceId: INSTANCE_B }
    });
    expect(listener.shutdownRequests()).toBe(1);
  });

  it("completes a stop whose 202 was lost once the same instance is seen stopping and leaves", async () => {
    const port = await freePort();
    const fixture = await startFixture(port, "j".repeat(43), ["--managed", "--drop-shutdown-response"]);
    const result = await stopDaemon({
      daemonUrl: fixture.url,
      deviceCredential: "j".repeat(43),
      stopTimeoutMs: 5_000,
      pollMs: 50
    });
    expect(result).toMatchObject({ stopped: true, instanceId: fixture.instanceId, reason: "replacement" });
    expect(await fixture.exited).toBe(0);
  });

  it("sends a lost stop request only once to an instance that keeps its address", async () => {
    const port = await freePort();
    const fixture = await startFixture(port, "k".repeat(43), [
      "--managed",
      "--drop-shutdown-response",
      "--hang"
    ]);
    await expect(
      stopDaemon({ daemonUrl: fixture.url, deviceCredential: "k".repeat(43), stopTimeoutMs: 600, pollMs: 50 })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_STOP_TIMEOUT,
      details: { instanceId: fixture.instanceId }
    });
    const state = await fetch(`http://127.0.0.1:${port}/fixture/state`, {
      headers: { authorization: `Bearer ${"k".repeat(43)}` }
    }).then((response) => response.json());
    expect(state).toEqual({ shutdownRequests: 1 });
    expect(isAlive(fixture.child.pid as number)).toBe(true);
  });
});

describe("control routes of a later release", () => {
  const INSTANCE = "2b3c4d5e-1b2a-4c3d-8e4f-5a6b7c8d9e0f";

  async function laterReleaseListener(port: number, answer: { status: number; body: unknown }) {
    const http = createServer((request, response) => {
      if (request.method === "GET") {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(
          JSON.stringify({
            productVersion: "99.0.0",
            protocolVersion: "99.0.0",
            managed: true,
            instanceId: INSTANCE,
            pid: process.pid,
            startedAt: new Date().toISOString(),
            uptimeMs: 1,
            daemonUrl: `ws://127.0.0.1:${port}/`,
            state: "running",
            clients: { authorized: 0, browsers: 1 },
            bridge: {
              connected: false,
              worldId: null,
              worldTitle: null,
              versionRefusal: {
                at: new Date().toISOString(),
                expectedVersion: "99.0.0",
                actualVersion: "98.0.0_rc1",
                staleComponent: "mcp-server",
                attempts: 3
              },
              lastSeenAt: null
            },
            requests: { pending: 0 },
            approvals: { pending: 0 },
            protectedResults: { count: 0, latestExpiresAt: null },
            idle: { graceMs: 600_000, exitAt: null },
            laterField: { nested: true }
          })
        );
        return;
      }
      response.writeHead(answer.status, { "content-type": "application/json" });
      response.end(JSON.stringify(answer.body));
    });
    await new Promise<void>((resolve) => http.listen(port, "127.0.0.1", resolve));
    closers.push(() => new Promise<void>((resolve) => http.close(() => resolve())));
    return { daemonUrl: `ws://127.0.0.1:${port}`, deviceCredential: "x" };
  }

  it("accepts info with fields this release does not know and still reads the known ones", async () => {
    const control = await laterReleaseListener(await freePort(), { status: 202, body: {} });

    const info = await readDaemonInfo(control);

    expect(info).toMatchObject({
      protocolVersion: "99.0.0",
      instanceId: INSTANCE,
      bridge: { connected: false, versionRefusal: { staleComponent: "mcp-server" } }
    });
  });

  it("accepts a shutdown answer and a control error that carry unknown fields", async () => {
    const accepted = await laterReleaseListener(await freePort(), {
      status: 202,
      body: { status: "stopping", instanceId: INSTANCE, drainMs: 5000 }
    });
    await expect(
      requestDaemonShutdown({ ...accepted, instanceId: INSTANCE, mode: "ifIdle" })
    ).resolves.toMatchObject({ status: "stopping", instanceId: INSTANCE });

    const refused = await laterReleaseListener(await freePort(), {
      status: 409,
      body: {
        error: { code: ERROR_CODES.DAEMON_BUSY, message: "busy", details: {}, hint: "later" },
        traceId: "t"
      }
    });
    await expect(
      requestDaemonShutdown({ ...refused, instanceId: INSTANCE, mode: "ifIdle" })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_BUSY,
      details: { httpStatus: 409 }
    });
  });

  it("still rejects a known field of the wrong type", async () => {
    const port = await freePort();
    const http = createServer((_request, response) => {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ protocolVersion: PROTOCOL_VERSION, managed: "yes" }));
    });
    await new Promise<void>((resolve) => http.listen(port, "127.0.0.1", resolve));
    closers.push(() => new Promise<void>((resolve) => http.close(() => resolve())));
    await expect(
      readDaemonInfo({ daemonUrl: `ws://127.0.0.1:${port}`, deviceCredential: "x" })
    ).rejects.toMatchObject({ code: ERROR_CODES.INVALID_MESSAGE, details: { reason: "invalid_message" } });
  });
});

describe("leaving an address", () => {
  it("does not report a released address while a foreign or unauthorized listener still answers", async () => {
    const port = await freePort();
    const http = createServer((_request, response) => {
      response.writeHead(401, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "no", details: {} } }));
    });
    await new Promise<void>((resolve) => http.listen(port, "127.0.0.1", resolve));
    closers.push(() => new Promise<void>((resolve) => http.close(() => resolve())));
    await expect(
      waitForDaemonToLeave({
        daemonUrl: `ws://127.0.0.1:${port}`,
        deviceCredential: "x",
        instanceId: "0f3c1c9e-1b2a-4c3d-8e4f-5a6b7c8d9e0f",
        deadline: createDeadline(400),
        pollMs: 50
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_STOP_TIMEOUT,
      details: { reason: "stop_timeout", lastInspection: { code: ERROR_CODES.UNAUTHORIZED } }
    });
  });

  it("bounds a control request by wall-clock time even when the listener keeps trickling bytes", async () => {
    const port = await freePort();
    const timers: NodeJS.Timeout[] = [];
    const http = createServer((_request, response) => {
      response.writeHead(200, { "content-type": "application/json" });
      timers.push(setInterval(() => response.write(" "), 50));
    });
    await new Promise<void>((resolve) => http.listen(port, "127.0.0.1", resolve));
    closers.push(() => {
      for (const timer of timers) clearInterval(timer);
      http.closeAllConnections();
      return new Promise<void>((resolve) => http.close(() => resolve()));
    });
    const startedAt = Date.now();
    await expect(
      readDaemonInfo({ daemonUrl: `ws://127.0.0.1:${port}`, deviceCredential: "x", timeoutMs: 300 })
    ).rejects.toMatchObject({ code: ERROR_CODES.DAEMON_UNAVAILABLE, details: { reason: "timeout" } });
    expect(Date.now() - startedAt).toBeLessThan(1_500);
  });

  it("caps every request and sleep of a stop by the stop deadline", async () => {
    const port = await freePort();
    const timers: NodeJS.Timeout[] = [];
    const http = createServer((_request, response) => {
      response.writeHead(200, { "content-type": "application/json" });
      timers.push(setInterval(() => response.write(" "), 50));
    });
    await new Promise<void>((resolve) => http.listen(port, "127.0.0.1", resolve));
    closers.push(() => {
      for (const timer of timers) clearInterval(timer);
      http.closeAllConnections();
      return new Promise<void>((resolve) => http.close(() => resolve()));
    });
    const startedAt = Date.now();
    await expect(
      stopDaemon({
        daemonUrl: `ws://127.0.0.1:${port}`,
        deviceCredential: "x",
        stopTimeoutMs: 400,
        timeoutMs: 5_000
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.DAEMON_UNAVAILABLE, details: { reason: "timeout" } });
    expect(Date.now() - startedAt).toBeLessThan(1_500);
  });

  it("stops waiting when the caller aborts", async () => {
    const daemon = await startDaemon({ managed: true });
    const controller = new AbortController();
    const pending = waitForDaemonToLeave({
      daemonUrl: daemon.daemonUrl,
      deviceCredential: daemon.config.deviceCredential,
      instanceId: daemon.instanceId,
      deadline: createDeadline(10_000),
      pollMs: 50,
      signal: controller.signal
    });
    setTimeout(() => controller.abort(), 120);
    await expect(pending).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_UNAVAILABLE,
      details: { reason: "closed" }
    });
  });
});

describe("requestControl", () => {
  it("runs one control operation over a fresh authenticated connection and closes it", async () => {
    const daemon = await startDaemon();
    const response = await requestControl({
      daemonUrl: daemon.daemonUrl,
      deviceCredential: daemon.config.deviceCredential,
      operation: "auth.status"
    });
    expect(response).toMatchObject({
      type: MESSAGE_TYPES.DAEMON_RESPONSE,
      operation: "auth.status",
      ok: true
    });
    await waitFor(() => daemon.holdSummary().clients === 0);
  });
});

describe("recovery after a lost close frame", () => {
  const KNOWN = "0f3c1c9e-1b2a-4c3d-8e4f-5a6b7c8d9e0f";
  const OTHER = "1a2b3c4d-1b2a-4c3d-8e4f-5a6b7c8d9e0f";

  it("ignores only the unchanged stop record of a previous instance", () => {
    const fact = { instanceId: OTHER, reason: "idle", pid: 1, at: "earlier" };
    const recovery = { lastKnownInstanceId: KNOWN, shutdownAtConnect: { status: "present" as const, fact } };
    expect(assessRecovery({ status: "present", fact: { ...fact } }, recovery).verdict).toBe("recover");
    expect(assessRecovery({ status: "present", fact: { ...fact, at: "later" } }, recovery).verdict).toBe(
      "diagnose"
    );
    expect(
      assessRecovery({ status: "present", fact: { ...fact, instanceId: KNOWN } }, recovery).verdict
    ).toBe("stopped");
  });

  it("classifies the shutdown record against the instance the client knew", () => {
    expect(assessRecovery({ status: "absent" }, { lastKnownInstanceId: KNOWN })).toEqual({
      verdict: "recover"
    });
    expect(
      assessRecovery(
        { status: "present", fact: { instanceId: KNOWN, reason: "explicit", pid: 1, at: "x" } },
        { lastKnownInstanceId: KNOWN }
      )
    ).toMatchObject({
      verdict: "stopped",
      error: { code: ERROR_CODES.DAEMON_UNAVAILABLE, details: { reason: "stopped" } }
    });
    expect(
      assessRecovery(
        { status: "present", fact: { instanceId: OTHER, reason: "replacement", pid: 1, at: "x" } },
        { lastKnownInstanceId: KNOWN }
      )
    ).toMatchObject({ verdict: "diagnose", error: { details: { reason: "ambiguous_shutdown_record" } } });
    expect(
      assessRecovery({ status: "corrupt", path: "/x", message: "bad" }, { lastKnownInstanceId: KNOWN })
    ).toMatchObject({ verdict: "diagnose", error: { details: { reason: "corrupt_shutdown_record" } } });
  });

  it("treats a later release's shutdown record with unknown fields as a deliberate stop and starts nothing", async () => {
    const dir = tempDir();
    const store = createCliConfigStore(join(dir, "config.json"));
    store.update(() => createEmptyConfig());
    writeFileSync(
      join(dir, "daemon-shutdown.json"),
      JSON.stringify({
        instanceId: KNOWN,
        reason: "explicit",
        pid: 1,
        at: new Date().toISOString(),
        requestedBy: "bridge_stop",
        release: "99.0.0"
      })
    );
    let spawned = false;

    await expect(
      ensureDaemon({
        configStore: store,
        env: { FVTT_WORLD_CLI_DAEMON_URL: `ws://127.0.0.1:${await freePort()}` },
        recovery: { lastKnownInstanceId: KNOWN },
        spawn: () => {
          spawned = true;
        }
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_UNAVAILABLE,
      details: { reason: "stopped", daemonStop: { instanceId: KNOWN, reason: "explicit" } }
    });
    expect(spawned).toBe(false);
  });

  it.each(["explicit", "foreign", "corrupt"])(
    "does not replace an incompatible listener during recovery with a %s shutdown record",
    async (record) => {
      const dir = tempDir();
      const store = createCliConfigStore(join(dir, "config.json"));
      const config = createEmptyConfig();
      store.update(() => config);
      const port = await freePort();
      const fixture = await startFixture(port, config.deviceCredential, [
        "--protocol-version=9.9.9",
        "--managed",
        "--hang"
      ]);
      if (record === "corrupt") writeFileSync(join(dir, "daemon-shutdown.json"), "{ not json");
      else
        writeDaemonShutdownFact(dir, {
          instanceId: record === "explicit" ? KNOWN : OTHER,
          reason: "explicit",
          pid: 1,
          at: new Date().toISOString()
        });
      let spawned = false;
      await expect(
        ensureDaemon({
          configStore: store,
          env: { FVTT_WORLD_CLI_DAEMON_URL: fixture.url },
          recovery: { lastKnownInstanceId: KNOWN },
          spawn: () => {
            spawned = true;
          },
          stopTimeoutMs: 200,
          pollMs: 20
        })
      ).rejects.toMatchObject({
        details: {
          reason:
            record === "explicit"
              ? "stopped"
              : record === "foreign"
                ? "ambiguous_shutdown_record"
                : "corrupt_shutdown_record"
        }
      });
      const state = await fetch(`http://127.0.0.1:${port}/fixture/state`, {
        headers: { authorization: `Bearer ${config.deviceCredential}` }
      }).then((response) => response.json());
      expect(state).toEqual({ shutdownRequests: 0 });
      expect(spawned).toBe(false);
      expect(isAlive(fixture.child.pid as number)).toBe(true);
    }
  );

  it.each(["info", "shutdown"])(
    "does not recover over an explicit stop that begins during %s",
    async (stopAt) => {
      const dir = tempDir();
      const store = createCliConfigStore(join(dir, "config.json"));
      const config = createEmptyConfig();
      store.update(() => config);
      const fixture = await startFixture(await freePort(), config.deviceCredential, [
        "--managed",
        `--state-dir=${dir}`,
        `--explicit-stop-at=${stopAt}`
      ]);
      let spawned = false;
      await expect(
        ensureDaemon({
          configStore: store,
          env: { FVTT_WORLD_CLI_DAEMON_URL: fixture.url },
          recovery: { lastKnownInstanceId: KNOWN },
          spawn: () => {
            spawned = true;
          },
          startTimeoutMs: 200,
          pollMs: 10
        })
      ).rejects.toMatchObject({
        code: ERROR_CODES.DAEMON_START_FAILED,
        details: {
          reason: "ambiguous_shutdown_record",
          recordedInstanceId: fixture.instanceId,
          recordedReason: "explicit"
        }
      });
      expect(spawned).toBe(false);
      expect(await fixture.exited).toBe(0);
    }
  );

  it("never spawns during recovery when the record says the known instance was stopped, names another one, or is corrupt", async () => {
    const dir = tempDir();
    const store = createCliConfigStore(join(dir, "config.json"));
    store.update(() => createEmptyConfig());
    const port = await freePort();
    let spawned = 0;
    const attempt = () =>
      ensureDaemon({
        configStore: store,
        env: { FVTT_WORLD_CLI_DAEMON_URL: `ws://127.0.0.1:${port}` },
        recovery: { lastKnownInstanceId: KNOWN },
        spawn: () => {
          spawned += 1;
        },
        startTimeoutMs: 200,
        pollMs: 20
      });

    writeDaemonShutdownFact(dir, {
      instanceId: KNOWN,
      reason: "explicit",
      pid: 1,
      at: new Date().toISOString()
    });
    await expect(attempt()).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_UNAVAILABLE,
      details: { reason: "stopped" }
    });
    writeDaemonShutdownFact(dir, { instanceId: OTHER, reason: "idle", pid: 1, at: new Date().toISOString() });
    await expect(attempt()).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_START_FAILED,
      details: { reason: "ambiguous_shutdown_record" }
    });
    writeFileSync(join(dir, "daemon-shutdown.json"), "{ not json");
    await expect(attempt()).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_START_FAILED,
      details: { reason: "corrupt_shutdown_record" }
    });
    expect(spawned).toBe(0);
    expect(existsSync(daemonLockPath(dir))).toBe(false);
  });

  it("performs the limited recovery of a fresh start when no record exists", async () => {
    const dir = tempDir();
    const store = createCliConfigStore(join(dir, "config.json"));
    store.update(() => createEmptyConfig());
    const port = await freePort();
    const started: Array<ReturnType<typeof createBridgeDaemon>> = [];
    const result = await ensureDaemon({
      configStore: store,
      env: { FVTT_WORLD_CLI_DAEMON_URL: `ws://127.0.0.1:${port}` },
      recovery: { lastKnownInstanceId: KNOWN },
      spawn: inProcessSpawner(started),
      pollMs: 20
    });
    expect(result.spawned).toBe(true);
    expect(started).toHaveLength(1);
  });
});

describe("ensureDaemon", () => {
  it("aborts while another owner holds the start lock without removing that lock", async () => {
    const dir = tempDir();
    const lock = await acquireDaemonLock({ stateDir: dir });
    const contents = readFileSync(lock.path, "utf8");
    const controller = new AbortController();
    const pending = ensureDaemon({
      configStore: createCliConfigStore(join(dir, "config.json")),
      spawn: () => {
        throw new Error("Unexpected spawn");
      },
      signal: controller.signal,
      lockWaitMs: 15_000
    });
    const assertion = expect(pending).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_UNAVAILABLE,
      details: { reason: "closed" }
    });
    const startedAt = Date.now();
    setTimeout(() => controller.abort(), 10);
    try {
      await assertion;
      expect(Date.now() - startedAt).toBeLessThan(1_000);
      expect(readFileSync(lock.path, "utf8")).toBe(contents);
    } finally {
      lock.release();
    }
  });

  it("rejects starting on an occupied address and can start after the address is freed", async () => {
    const port = await freePort();
    const listener = createServer();
    await new Promise<void>((resolve) => listener.listen(port, "127.0.0.1", resolve));
    const daemon = createBridgeDaemon({ daemonUrl: `ws://127.0.0.1:${port}`, config: createEmptyConfig() });
    daemons.push(daemon);
    try {
      await expect(daemon.start()).rejects.toMatchObject({
        code: ERROR_CODES.DAEMON_PORT_OCCUPIED,
        details: { reason: "listen_error", cause: "EADDRINUSE" }
      });
    } finally {
      await new Promise<void>((resolve) => listener.close(() => resolve()));
    }
    await daemon.start();
    expect(
      (await probeDaemon({ daemonUrl: daemon.daemonUrl, deviceCredential: daemon.config.deviceCredential }))
        .status
    ).toBe("ready");
  });

  it("creates the configuration under the lock and spawns a daemon when the address is free", async () => {
    const dir = tempDir();
    const configPath = join(dir, "config.json");
    const started: Array<ReturnType<typeof createBridgeDaemon>> = [];
    const port = await freePort();
    const result = await ensureDaemon({
      configStore: createCliConfigStore(configPath),
      env: { FVTT_WORLD_CLI_DAEMON_URL: `ws://127.0.0.1:${port}` },
      spawn: inProcessSpawner(started),
      pollMs: 20
    });
    expect(result).toMatchObject({ spawned: true, replaced: null });
    expect(started).toHaveLength(1);
    expect(JSON.parse(readFileSync(configPath, "utf8")).deviceCredential).toBe(result.deviceCredential);
    expect(existsSync(daemonLockPath(dir))).toBe(false);
    expect(result.daemonUrl).toBe(`ws://127.0.0.1:${port}`);
  });

  it("reuses a compatible running daemon without spawning", async () => {
    const dir = tempDir();
    const store = createCliConfigStore(join(dir, "config.json"));
    const daemon = await startDaemon({ configStore: store });
    let spawned = 0;
    const result = await ensureDaemon({
      configStore: store,
      env: { FVTT_WORLD_CLI_DAEMON_URL: daemon.daemonUrl },
      spawn: () => {
        spawned += 1;
      }
    });
    expect(result.spawned).toBe(false);
    expect(spawned).toBe(0);
    expect(result.deviceCredential).toBe(daemon.config.deviceCredential);
  });

  it("lets two concurrent starts on an empty configuration share one credential and one daemon", async () => {
    const dir = tempDir();
    const configPath = join(dir, "config.json");
    const port = await freePort();
    const started: Array<ReturnType<typeof createBridgeDaemon>> = [];
    const options = {
      env: { FVTT_WORLD_CLI_DAEMON_URL: `ws://127.0.0.1:${port}` },
      spawn: inProcessSpawner(started),
      pollMs: 20
    };
    const [first, second] = await Promise.all([
      ensureDaemon({ configStore: createCliConfigStore(configPath), ...options }),
      ensureDaemon({ configStore: createCliConfigStore(configPath), ...options })
    ]);
    expect(started).toHaveLength(1);
    expect(first.deviceCredential).toBe(second.deviceCredential);
    expect([first.spawned, second.spawned].sort()).toEqual([false, true]);
    expect(readFileSync(configPath, "utf8")).toContain(first.deviceCredential);
  });

  it("refuses to start over a daemon that answers with a foreign credential or a foreign protocol", async () => {
    const dir = tempDir();
    const daemon = await startDaemon();
    const store = createCliConfigStore(join(dir, "config.json"));
    let spawned = 0;
    await expect(
      ensureDaemon({
        configStore: store,
        env: { FVTT_WORLD_CLI_DAEMON_URL: daemon.daemonUrl },
        spawn: () => {
          spawned += 1;
        }
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED });

    const port = await freePort();
    const http = createServer((_request, response) => response.end("hello"));
    await new Promise<void>((resolve) => http.listen(port, "127.0.0.1", resolve));
    closers.push(() => new Promise<void>((resolve) => http.close(() => resolve())));
    await expect(
      ensureDaemon({
        configStore: store,
        env: { FVTT_WORLD_CLI_DAEMON_URL: `ws://127.0.0.1:${port}` },
        spawn: () => {
          spawned += 1;
        }
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.DAEMON_PORT_OCCUPIED });
    expect(spawned).toBe(0);
  });

  it("reports a spawn that never starts listening without leaving the lock behind", async () => {
    const dir = tempDir();
    const port = await freePort();
    await expect(
      ensureDaemon({
        configStore: createCliConfigStore(join(dir, "config.json")),
        env: { FVTT_WORLD_CLI_DAEMON_URL: `ws://127.0.0.1:${port}` },
        spawn: () => {},
        startTimeoutMs: 300,
        pollMs: 50
      })
    ).rejects.toMatchObject({ code: ERROR_CODES.DAEMON_START_FAILED, details: { reason: "start_timeout" } });
    expect(existsSync(daemonLockPath(dir))).toBe(false);
  });

  it("replaces an idle managed daemon of another release and keeps the stored pairings", async () => {
    const dir = tempDir();
    const credential = "f".repeat(43);
    const store = createCliConfigStore(join(dir, "config.json"));
    store.update(() =>
      withPairing(
        { ...createEmptyConfig(), deviceCredential: credential },
        { pairingId: "keep-me", credential: "g".repeat(43) }
      )
    );
    const port = await freePort();
    const fixture = await startFixture(port, credential, [
      "--protocol-version=9.9.9",
      "--managed",
      `--state-dir=${dir}`
    ]);
    const started: Array<ReturnType<typeof createBridgeDaemon>> = [];

    const result = await ensureDaemon({
      configStore: store,
      env: { FVTT_WORLD_CLI_DAEMON_URL: fixture.url },
      recovery: { lastKnownInstanceId: "0f3c1c9e-1b2a-4c3d-8e4f-5a6b7c8d9e0f" },
      spawn: inProcessSpawner(started),
      pollMs: 20,
      stopTimeoutMs: 5_000
    });

    expect(result).toMatchObject({
      spawned: true,
      replaced: { instanceId: fixture.instanceId, productVersion: "9.9.9" }
    });
    expect(await fixture.exited).toBe(0);
    expect(started).toHaveLength(1);
    const persisted = store.readConfig();
    expect(persisted?.deviceCredential).toBe(credential);
    expect(persisted?.pairings?.map((entry) => entry.pairingId)).toEqual(["keep-me"]);
  });

  it("leaves a busy managed daemon of another release running and names the explicit stop", async () => {
    const dir = tempDir();
    const credential = "h".repeat(43);
    const store = createCliConfigStore(join(dir, "config.json"));
    store.update(() => ({ ...createEmptyConfig(), deviceCredential: credential }));
    const port = await freePort();
    const fixture = await startFixture(port, credential, ["--protocol-version=9.9.9", "--managed", "--busy"]);
    let spawned = 0;
    await expect(
      ensureDaemon({
        configStore: store,
        env: { FVTT_WORLD_CLI_DAEMON_URL: fixture.url },
        spawn: () => {
          spawned += 1;
        }
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_VERSION_MISMATCH,
      details: { actualVersion: "9.9.9", replacement: "refused", reason: ERROR_CODES.DAEMON_BUSY }
    });
    expect(spawned).toBe(0);
    expect(isAlive(fixture.child.pid as number)).toBe(true);
  });

  it("does not replace a non-managed daemon or one without control routes, and never signals them", async () => {
    const dir = tempDir();
    const credential = "i".repeat(43);
    const store = createCliConfigStore(join(dir, "config.json"));
    store.update(() => ({ ...createEmptyConfig(), deviceCredential: credential }));
    let spawned = 0;
    const spawnCounter = () => {
      spawned += 1;
    };

    const unmanagedPort = await freePort();
    const unmanaged = await startFixture(unmanagedPort, credential, ["--protocol-version=9.9.9"]);
    await expect(
      ensureDaemon({
        configStore: store,
        env: { FVTT_WORLD_CLI_DAEMON_URL: unmanaged.url },
        spawn: spawnCounter
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_VERSION_MISMATCH,
      details: { replacement: "not_managed" }
    });

    const legacyPort = await freePort();
    const legacy = await startFixture(legacyPort, credential, ["--protocol-version=9.9.9", "--no-http"]);
    await expect(
      ensureDaemon({
        configStore: store,
        env: { FVTT_WORLD_CLI_DAEMON_URL: legacy.url },
        spawn: spawnCounter
      })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_VERSION_MISMATCH,
      details: { replacement: "unavailable", cause: { reason: "unknown_contract" } }
    });

    await sleep(100);
    expect(spawned).toBe(0);
    expect(isAlive(unmanaged.child.pid as number)).toBe(true);
    expect(isAlive(legacy.child.pid as number)).toBe(true);
  });
});

describe("detached daemon spawner", () => {
  it("rotates an oversized log and launches the command detached with the log as its output", async () => {
    const dir = tempDir();
    const logPath = join(dir, "logs", "daemon.log");
    const calls: Array<{ command: string; args: string[]; options: Record<string, unknown> }> = [];
    const spawner = createDetachedDaemonSpawner({
      command: "node",
      args: (context) => ["--daemon-url", context.daemonUrl],
      maxLogBytes: 10,
      spawnImpl: ((command: string, args: string[], options: Record<string, unknown>) => {
        calls.push({ command, args, options });
        return { on() {}, unref() {} };
      }) as unknown as typeof spawn
    });
    rmSync(logPath, { force: true });
    await spawner({
      daemonUrl: "ws://127.0.0.1:1",
      configPath: join(dir, "config.json"),
      stateDir: dir,
      logPath
    });
    expect(existsSync(logPath)).toBe(true);
    expect(calls[0]).toMatchObject({
      command: "node",
      args: ["--daemon-url", "ws://127.0.0.1:1"],
      options: { detached: true, windowsHide: true }
    });

    writeFileSync(logPath, "x".repeat(50));
    await spawner({
      daemonUrl: "ws://127.0.0.1:1",
      configPath: join(dir, "config.json"),
      stateDir: dir,
      logPath
    });
    expect(existsSync(`${logPath}.1`)).toBe(true);
    expect(readFileSync(logPath, "utf8")).toBe("");
  });
});
