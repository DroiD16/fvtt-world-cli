import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  DAEMON_HTTP_BODY_MAX_BYTES,
  DAEMON_STOP_CLOSE_CODE,
  ERROR_CODES,
  MESSAGE_TYPES,
  PROTOCOL_VERSION,
  createClientHello,
  createCommandResponse,
  createErrorResponse,
  createProtocolError,
  parseDaemonStopCloseReason,
  validateDaemonInfo
} from "@fvtt-world-cli/protocol";
import pino from "pino";
import { afterEach, describe, expect, it } from "vitest";
import type WebSocket from "ws";

import { createBridgeDaemon } from "../src/bridge/daemon.js";
import { connectDaemonClient } from "../src/client/send-command.js";
import { createEmptyConfig } from "../src/config.js";
import { readDaemonShutdownFact } from "../src/lifecycle/shutdown-fact.js";
import {
  closeEvent,
  connectHarnessBridge,
  connectHarnessCli,
  controlRequest,
  freePort,
  nextMessage,
  openSocket,
  rawControlRequest,
  sleep,
  waitFor,
  withPairing
} from "./helpers/daemon-harness.js";

const PAIRING_ID = "pairing-1";
const BRIDGE_CREDENTIAL = "b".repeat(43);

const daemons: Array<ReturnType<typeof createBridgeDaemon>> = [];
const sockets: WebSocket[] = [];
const directories: string[] = [];

function stateDir() {
  const dir = mkdtempSync(join(tmpdir(), "fvtt-daemon-state-"));
  directories.push(dir);
  return dir;
}

const INDETERMINATE_STOP_MESSAGE =
  "Stopping with pending GM decisions or in-flight requests whose outcome is indeterminate";

async function startDaemon(options: Partial<Parameters<typeof createBridgeDaemon>[0]> = {}) {
  const config = withPairing(createEmptyConfig(), { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL });
  const warnings: string[] = [];
  const daemon = createBridgeDaemon({
    daemonUrl: `ws://127.0.0.1:${await freePort()}`,
    config,
    stateDir: stateDir(),
    logger: pino({ level: "warn" }, { write: (line: string) => warnings.push(line) }),
    ...options
  });
  await daemon.start();
  daemons.push(daemon);
  const stopOutcome = () => {
    const entry = warnings
      .map((line) => JSON.parse(line))
      .find((logged) => logged.msg === INDETERMINATE_STOP_MESSAGE);
    return {
      unconfirmedApprovals: (entry?.unconfirmedApprovals ?? []) as string[],
      abandonedRequests: (entry?.abandonedRequests ?? 0) as number
    };
  };
  return { daemon, config, stopOutcome };
}

function track<T extends WebSocket>(socket: T) {
  sockets.push(socket);
  return socket;
}

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.terminate();
  for (const daemon of daemons.splice(0)) await daemon.stop();
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("daemon control routes", () => {
  it("serves validated instance information to an authorized loopback client", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 60_000 });
    const response = await controlRequest(daemon.daemonUrl, "/daemon/info", {
      credential: config.deviceCredential
    });

    expect(response.status).toBe(200);
    expect(validateDaemonInfo(response.json)).toEqual({ ok: true, errors: [] });
    expect(response.json).toMatchObject({
      protocolVersion: PROTOCOL_VERSION,
      managed: true,
      instanceId: daemon.instanceId,
      pid: process.pid,
      state: "running",
      clients: { authorized: 0 },
      bridge: { connected: false, worldId: null, worldTitle: null },
      idle: { graceMs: 60_000 }
    });
    expect(response.json.idle.exitAt).not.toBeNull();
  });

  it("does not count a status read as a user and does not move the idle exit", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 60_000 });
    const first = await controlRequest(daemon.daemonUrl, "/daemon/info", {
      credential: config.deviceCredential
    });
    await sleep(30);
    const second = await controlRequest(daemon.daemonUrl, "/daemon/info", {
      credential: config.deviceCredential
    });
    expect(second.json.idle.exitAt).toBe(first.json.idle.exitAt);
    expect(second.json.clients.authorized).toBe(0);
  });

  it("rejects missing or wrong bearer credentials without leaking whether the route exists", async () => {
    const { daemon } = await startDaemon();
    const missing = await controlRequest(daemon.daemonUrl, "/daemon/info", {});
    expect(missing.status).toBe(401);
    expect(missing.json.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    const wrong = await controlRequest(daemon.daemonUrl, "/daemon/info", { credential: "x".repeat(43) });
    expect(wrong.status).toBe(401);
    const query = await controlRequest(daemon.daemonUrl, "/daemon/info?credential=abc", {});
    expect(query.status).toBe(401);
  });

  it("rejects a browser Origin and a foreign Host before authentication", async () => {
    const { daemon, config } = await startDaemon();
    const origin = await controlRequest(daemon.daemonUrl, "/daemon/info", {
      credential: config.deviceCredential,
      headers: { origin: "http://localhost:30000" }
    });
    expect(origin.status).toBe(403);
    expect(origin.headers.get("access-control-allow-origin")).toBeNull();
    const host = await rawControlRequest(daemon.daemonUrl, "/daemon/info", {
      credential: config.deviceCredential,
      headers: { host: "example.com" }
    });
    expect(host.status).toBe(400);
    expect(host.json.error.code).toBe(ERROR_CODES.INVALID_MESSAGE);
  });

  it("answers unknown routes and wrong methods without touching daemon state", async () => {
    const { daemon, config } = await startDaemon();
    const unknown = await controlRequest(daemon.daemonUrl, "/daemon/kill", {
      credential: config.deviceCredential
    });
    expect(unknown.status).toBe(404);
    const method = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      credential: config.deviceCredential
    });
    expect(method.status).toBe(405);
    expect(method.headers.get("allow")).toBe("POST");
    expect(daemon.state).toBe("running");
  });

  it("bounds the shutdown body and enforces its closed schema", async () => {
    const { daemon, config } = await startDaemon({ managed: true });
    const oversized = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      method: "POST",
      credential: config.deviceCredential,
      body: JSON.stringify({
        instanceId: daemon.instanceId,
        mode: "explicit",
        pad: "x".repeat(DAEMON_HTTP_BODY_MAX_BYTES)
      })
    });
    expect(oversized.status).toBe(413);
    expect(oversized.json.error.code).toBe(ERROR_CODES.PAYLOAD_TOO_LARGE);

    for (const body of [
      "not json",
      JSON.stringify({ instanceId: daemon.instanceId }),
      JSON.stringify({ instanceId: daemon.instanceId, mode: "now" }),
      JSON.stringify({ instanceId: daemon.instanceId, mode: "explicit", force: true })
    ]) {
      const response = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
        method: "POST",
        credential: config.deviceCredential,
        body
      });
      expect(response.status, body).toBe(400);
      expect(response.json.error.code, body).toBe(ERROR_CODES.INVALID_PARAMS);
    }
    expect(daemon.state).toBe("running");
  });

  it("refuses a shutdown that names another instance", async () => {
    const { daemon, config } = await startDaemon({ managed: true });
    const response = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      method: "POST",
      credential: config.deviceCredential,
      body: JSON.stringify({ instanceId: randomUUID(), mode: "explicit" })
    });
    expect(response.status).toBe(409);
    expect(response.json.error.code).toBe(ERROR_CODES.DAEMON_INSTANCE_CHANGED);
    expect(daemon.state).toBe("running");
  });

  it("refuses to stop a daemon that was not started as managed", async () => {
    const { daemon, config } = await startDaemon();
    const response = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      method: "POST",
      credential: config.deviceCredential,
      body: JSON.stringify({ instanceId: daemon.instanceId, mode: "explicit" })
    });
    expect(response.status).toBe(403);
    expect(response.json.error.code).toBe(ERROR_CODES.DAEMON_NOT_MANAGED);
    expect(daemon.state).toBe("running");
  });

  it("reports DAEMON_BUSY for an ifIdle stop while a client holds the daemon, but not for a lone GM", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 60_000 });
    track(await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL }));
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));

    const busy = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      method: "POST",
      credential: config.deviceCredential,
      body: JSON.stringify({ instanceId: daemon.instanceId, mode: "ifIdle" })
    });
    expect(busy.status).toBe(409);
    expect(busy.json.error.code).toBe(ERROR_CODES.DAEMON_BUSY);
    expect(busy.json.error.details.holds.clients).toBe(1);
    expect(daemon.state).toBe("running");

    cli.close();
    await waitFor(() => daemon.holdSummary().clients === 0);
    const accepted = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      method: "POST",
      credential: config.deviceCredential,
      body: JSON.stringify({ instanceId: daemon.instanceId, mode: "ifIdle" })
    });
    expect(accepted.status).toBe(202);
    expect(accepted.json).toEqual({ status: "stopping", instanceId: daemon.instanceId });
    await daemon.whenStopped();
    expect(daemon.stopReason).toBe("replacement");
  });

  it("stops explicitly, records the shutdown fact and releases the port", async () => {
    const { daemon, config, stopOutcome } = await startDaemon({ managed: true });
    const dir = daemon.stateDir as string;
    const accepted = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      method: "POST",
      credential: config.deviceCredential,
      body: JSON.stringify({ instanceId: daemon.instanceId, mode: "explicit" })
    });
    expect(accepted.status).toBe(202);
    await daemon.whenStopped();
    expect(daemon.stopReason).toBe("explicit");
    expect(stopOutcome()).toEqual({ unconfirmedApprovals: [], abandonedRequests: 0 });
    expect(readDaemonShutdownFact(dir)).toMatchObject({
      status: "present",
      fact: { instanceId: daemon.instanceId, reason: "explicit", pid: process.pid }
    });
    await expect(
      controlRequest(daemon.daemonUrl, "/daemon/info", { credential: config.deviceCredential })
    ).rejects.toThrow();
  });

  it("does not accept a stop it cannot record", async () => {
    const dir = stateDir();
    const blocked = join(dir, "not-a-directory");
    writeFileSync(blocked, "occupied");
    const { daemon, config } = await startDaemon({ managed: true, stateDir: blocked });
    const response = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      method: "POST",
      credential: config.deviceCredential,
      body: JSON.stringify({ instanceId: daemon.instanceId, mode: "explicit" })
    });
    expect(response.status).toBe(500);
    expect(response.json.error.details.reason).toBe("shutdown_record_failed");
    expect(daemon.state).toBe("running");
    const info = await controlRequest(daemon.daemonUrl, "/daemon/info", {
      credential: config.deviceCredential
    });
    expect(info.status).toBe(200);
  });

  it("tells every authorized client why it stopped and leaves the GM socket on the ordinary close", async () => {
    const { daemon, config } = await startDaemon({ managed: true });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const first = track(await connectHarnessCli(daemon, config.deviceCredential));
    const second = track(await connectHarnessCli(daemon, config.deviceCredential));
    const persistent = await connectDaemonClient({
      daemonUrl: daemon.daemonUrl,
      deviceCredential: config.deviceCredential
    });
    const closes = Promise.all([closeEvent(first), closeEvent(second), closeEvent(bridge)]);

    expect(daemon.requestShutdown({ mode: "explicit" })).toMatchObject({ ok: true, reason: "explicit" });
    const [firstClose, secondClose, bridgeClose] = await closes;
    for (const close of [firstClose, secondClose]) {
      expect(close.code).toBe(DAEMON_STOP_CLOSE_CODE);
      expect(parseDaemonStopCloseReason(close.reason)).toEqual({
        instanceId: daemon.instanceId,
        reason: "explicit"
      });
    }
    expect(bridgeClose.code).not.toBe(DAEMON_STOP_CLOSE_CODE);
    await waitFor(() => persistent.closeInfo !== null);
    expect(persistent.closeInfo?.stop).toEqual({ instanceId: daemon.instanceId, reason: "explicit" });
    await expect(persistent.send({ command: "system.ping" })).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_UNAVAILABLE,
      details: { daemonStop: { instanceId: daemon.instanceId, reason: "explicit" } }
    });
    await daemon.whenStopped();
  });

  it("turns away a client that authenticates after the stop was accepted", async () => {
    const { daemon, config, stopOutcome } = await startDaemon({ managed: true, shutdownDrainMs: 300 });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "slow-1",
        command: "system.ping",
        params: {}
      })
    );
    await nextMessage(bridge);
    expect(daemon.requestShutdown({ mode: "explicit" })).toMatchObject({ ok: true });

    const late = track(await openSocket(daemon.daemonUrl));
    const ack = nextMessage(late);
    const closed = closeEvent(late);
    late.send(JSON.stringify(createClientHello({ credential: config.deviceCredential })));
    expect(await ack).toMatchObject({
      type: MESSAGE_TYPES.CLIENT_HELLO_ACK,
      ok: false,
      error: {
        code: ERROR_CODES.DAEMON_UNAVAILABLE,
        details: { reason: "stopping", instanceId: daemon.instanceId }
      }
    });
    expect((await closed).code).toBe(DAEMON_STOP_CLOSE_CODE);

    const pendingOutcome = await nextMessage(cli);
    expect(pendingOutcome).toMatchObject({
      id: "slow-1",
      ok: false,
      error: { code: ERROR_CODES.BRIDGE_DISCONNECTED, details: { reason: "daemon-stopping" } }
    });
    await daemon.whenStopped();
    expect(stopOutcome().abandonedRequests).toBe(1);
  });

  it("cancels pending GM decisions on an explicit stop and reports the ones it could not confirm", async () => {
    const { daemon, config, stopOutcome } = await startDaemon({ managed: true, shutdownDrainMs: 400 });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    const approvalId = "AAAAAAAAAAAAAAAAAAAAAA";
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "keyed-1",
        command: "scene.create",
        params: { data: { name: "Keyed" }, idempotencyKey: "key-1" }
      })
    );
    const forwarded = await nextMessage(bridge);
    bridge.send(
      JSON.stringify(
        createErrorResponse({
          id: forwarded.id,
          error: createProtocolError({
            code: ERROR_CODES.APPROVAL_PENDING,
            message: "waiting",
            details: { approvalId, expiresAt: Date.now() + 600_000, command: "scene.create" }
          })
        })
      )
    );
    await nextMessage(cli);
    await waitFor(() => daemon.holdSummary().pendingApprovals === 1);

    const cancelSeen = nextMessage(bridge);
    expect(daemon.requestShutdown({ mode: "explicit" })).toMatchObject({ ok: true });
    const cancel = await cancelSeen;
    expect(cancel).toMatchObject({
      type: MESSAGE_TYPES.COMMAND_REQUEST,
      command: "approval.cancel",
      params: { approvalId }
    });
    bridge.send(
      JSON.stringify(createCommandResponse({ id: cancel.id, result: { approvalId, status: "cancelled" } }))
    );
    await daemon.whenStopped();
    expect(stopOutcome().unconfirmedApprovals).toEqual([]);
  });

  it("reports a GM decision whose cancellation the bridge never confirmed", async () => {
    const { daemon, config, stopOutcome } = await startDaemon({ managed: true, shutdownDrainMs: 200 });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    const approvalId = "BBBBBBBBBBBBBBBBBBBBBB";
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "keyed-2",
        command: "scene.create",
        params: { data: { name: "Keyed" }, idempotencyKey: "key-2" }
      })
    );
    const forwarded = await nextMessage(bridge);
    bridge.send(
      JSON.stringify(
        createErrorResponse({
          id: forwarded.id,
          error: createProtocolError({
            code: ERROR_CODES.APPROVAL_PENDING,
            message: "waiting",
            details: { approvalId, expiresAt: Date.now() + 600_000, command: "scene.create" }
          })
        })
      )
    );
    await nextMessage(cli);
    await waitFor(() => daemon.holdSummary().pendingApprovals === 1);
    expect(daemon.requestShutdown({ mode: "explicit" })).toMatchObject({ ok: true });
    await daemon.whenStopped();
    expect(stopOutcome().unconfirmedApprovals).toEqual([approvalId]);
  });
});

describe("daemon control robustness", () => {
  it("answers a malformed request target with 400 and stays alive", async () => {
    const { daemon, config } = await startDaemon({ managed: true });
    const url = new URL(daemon.daemonUrl);
    const first = await new Promise<string>((resolve) => {
      const socket = createConnection({ host: url.hostname, port: Number(url.port) }, () => {
        socket.write(`GET //[/ HTTP/1.1\r\nHost: ${url.host}\r\nConnection: close\r\n\r\n`);
      });
      let text = "";
      socket.on("data", (chunk) => {
        text += chunk;
      });
      socket.on("close", () => resolve(text));
    });
    expect(first.split("\r\n")[0]).toBe("HTTP/1.1 400 Bad Request");
    expect(first).not.toContain("//[/");
    const after = await controlRequest(daemon.daemonUrl, "/daemon/info", {
      credential: config.deviceCredential
    });
    expect(after.status).toBe(200);
    expect(daemon.state).toBe("running");
  });

  it("keeps a forwarded request alive as a hold after its client disconnects, until Foundry answers", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 150 });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "orphan-1",
        command: "system.ping",
        params: {}
      })
    );
    const forwarded = await nextMessage(bridge);
    cli.terminate();
    await waitFor(() => daemon.holdSummary().clients === 0);
    await sleep(300);
    expect(daemon.state).toBe("running");
    expect(daemon.holdSummary().pendingRequests).toBe(1);

    bridge.send(JSON.stringify(createCommandResponse({ id: forwarded.id, result: { pong: true } })));
    await waitFor(() => daemon.holdSummary().pendingRequests === 0);
    await daemon.whenStopped();
    expect(daemon.stopReason).toBe("idle");
  });

  it("re-evaluates the lifecycle when an orphaned request times out", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 100, requestTimeoutMs: 300 });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "orphan-2",
        command: "system.ping",
        params: {}
      })
    );
    await nextMessage(bridge);
    cli.terminate();
    await waitFor(() => daemon.holdSummary().clients === 0);
    await daemon.whenStopped();
    expect(daemon.stopReason).toBe("idle");
    expect(daemon.holdSummary().pendingRequests).toBe(0);
  });

  it("counts an unkeyed pending GM decision as a hold and cancels it on an explicit stop", async () => {
    const { daemon, config, stopOutcome } = await startDaemon({
      managed: true,
      idleGraceMs: 100,
      shutdownDrainMs: 500
    });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    const approvalId = "CCCCCCCCCCCCCCCCCCCCCC";
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "plain-1",
        command: "scene.create",
        params: { data: { name: "Plain" } }
      })
    );
    const forwarded = await nextMessage(bridge);
    bridge.send(
      JSON.stringify(
        createErrorResponse({
          id: forwarded.id,
          error: createProtocolError({
            code: ERROR_CODES.APPROVAL_PENDING,
            message: "waiting",
            details: { approvalId, expiresAt: Date.now() + 600_000, command: "scene.create" }
          })
        })
      )
    );
    await nextMessage(cli);
    cli.close();
    await waitFor(() => daemon.holdSummary().clients === 0);
    await sleep(300);
    expect(daemon.state).toBe("running");
    expect(daemon.holdSummary().pendingApprovals).toBe(1);

    const busy = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      method: "POST",
      credential: config.deviceCredential,
      body: JSON.stringify({ instanceId: daemon.instanceId, mode: "ifIdle" })
    });
    expect(busy.status).toBe(409);
    expect(busy.json.error.code).toBe(ERROR_CODES.DAEMON_BUSY);

    const cancelSeen = nextMessage(bridge);
    expect(daemon.requestShutdown({ mode: "explicit" })).toMatchObject({ ok: true });
    const cancel = await cancelSeen;
    expect(cancel).toMatchObject({ command: "approval.cancel", params: { approvalId } });
    bridge.send(
      JSON.stringify(createCommandResponse({ id: cancel.id, result: { approvalId, status: "cancelled" } }))
    );
    await daemon.whenStopped();
    expect(stopOutcome().unconfirmedApprovals).toEqual([]);
  });

  it("keeps an executing approval after client cancellation and expiry until a heartbeat confirms its outcome", async () => {
    const { daemon, config } = await startDaemon({
      managed: true,
      idleGraceMs: 100,
      requestTimeoutMs: 200,
      approvalLinkOptions: { retentionMs: 100 },
      heartbeatIntervalMs: 1_000
    });
    let bridge = track(
      await connectHarnessBridge(daemon, {
        pairingId: PAIRING_ID,
        credential: BRIDGE_CREDENTIAL,
        commands: ["system.ping", "approval.cancel", "approval.await", "scene.create"]
      })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    const approvalId = "EEEEEEEEEEEEEEEEEEEEEE";
    const expiresAt = Date.now() + 100;
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "late-approve-1",
        command: "scene.create",
        params: { data: { name: "Late approve" } }
      })
    );
    const forwarded = await nextMessage(bridge);
    bridge.send(
      JSON.stringify(
        createErrorResponse({
          id: forwarded.id,
          error: createProtocolError({
            code: ERROR_CODES.APPROVAL_PENDING,
            message: "waiting",
            details: { approvalId, expiresAt, command: "scene.create" }
          })
        })
      )
    );
    await nextMessage(cli);
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "cancel-executing",
        command: "approval.cancel",
        params: { approvalId }
      })
    );
    const cancel = await nextMessage(bridge);
    bridge.send(
      JSON.stringify(createCommandResponse({ id: cancel.id, result: { approvalId, status: "executing" } }))
    );
    await nextMessage(cli);
    expect(daemon.holdSummary().pendingApprovals).toBe(1);
    cli.close();
    await waitFor(() => daemon.holdSummary().clients === 0);
    await sleep(600);
    expect(Date.now()).toBeGreaterThan(expiresAt);
    expect(daemon.state).toBe("running");
    expect(daemon.holdSummary().pendingApprovals).toBe(1);
    const busy = await controlRequest(daemon.daemonUrl, "/daemon/shutdown", {
      method: "POST",
      credential: config.deviceCredential,
      body: JSON.stringify({ instanceId: daemon.instanceId, mode: "ifIdle" })
    });
    expect(busy.status).toBe(409);
    expect(busy.json.error.code).toBe(ERROR_CODES.DAEMON_BUSY);

    bridge.close();
    await waitFor(() => !daemon.sessionStore.hasActiveBridge());
    expect(daemon.holdSummary().pendingApprovals).toBe(1);
    bridge = track(
      await connectHarnessBridge(daemon, {
        pairingId: PAIRING_ID,
        credential: BRIDGE_CREDENTIAL,
        commands: ["system.ping", "approval.cancel", "approval.await", "scene.create"]
      })
    );
    const awaitRequest = await nextMessage(bridge);
    expect(awaitRequest).toMatchObject({ command: "approval.await", params: { approvalId } });
    bridge.send(
      JSON.stringify(
        createCommandResponse({
          id: awaitRequest.id,
          result: {
            approvalId,
            status: "resolved",
            outcome: "approved",
            response: createCommandResponse({ id: forwarded.id, result: { scene: { id: "s-late" } } })
          }
        })
      )
    );
    await waitFor(() => daemon.holdSummary().pendingApprovals === 0);
    await daemon.whenStopped();
    expect(daemon.stopReason).toBe("idle");
  });

  it("retries a refused idle shutdown after a bounded delay instead of spinning", async () => {
    const warnings: string[] = [];
    const blocked = join(stateDir(), "not-a-directory");
    writeFileSync(blocked, "");
    const { daemon } = await startDaemon({
      managed: true,
      idleGraceMs: 100,
      stateDir: blocked,
      logger: pino({ level: "warn" }, { write: (line: string) => warnings.push(line) })
    });
    await sleep(500);
    expect(daemon.state).toBe("running");
    const shutdownWarnings = warnings.filter((line) => line.includes("Idle shutdown was not accepted"));
    expect(shutdownWarnings).toHaveLength(1);
    expect(shutdownWarnings[0]).toContain("shutdown_record_failed");
    const exitAt = daemon.idleTimer?.exitAt ?? null;
    expect(exitAt).not.toBeNull();
    expect((exitAt as number) - Date.now()).toBeGreaterThan(25_000);
  });

  it("cancels a GM decision that appears while the explicit stop is draining", async () => {
    const { daemon, config, stopOutcome } = await startDaemon({ managed: true, shutdownDrainMs: 1_000 });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    const approvalId = "DDDDDDDDDDDDDDDDDDDDDD";
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "late-1",
        command: "scene.create",
        params: { data: { name: "Late" } }
      })
    );
    const forwarded = await nextMessage(bridge);
    expect(daemon.requestShutdown({ mode: "explicit" })).toMatchObject({ ok: true });
    const cancelSeen = nextMessage(bridge);
    bridge.send(
      JSON.stringify(
        createErrorResponse({
          id: forwarded.id,
          error: createProtocolError({
            code: ERROR_CODES.APPROVAL_PENDING,
            message: "waiting",
            details: { approvalId, expiresAt: Date.now() + 600_000, command: "scene.create" }
          })
        })
      )
    );
    const cancel = await cancelSeen;
    expect(cancel).toMatchObject({ command: "approval.cancel", params: { approvalId } });
    await daemon.whenStopped();
    expect(stopOutcome().unconfirmedApprovals).toEqual([approvalId]);
  });

  it("refuses a confirmed stop when it has nowhere to record it, including operator signals", async () => {
    const { daemon } = await startDaemon({ managed: true, stateDir: null });
    expect(daemon.requestShutdown({ mode: "signal" })).toMatchObject({
      ok: false,
      details: { reason: "no_state_dir" }
    });
    expect(daemon.requestShutdown({ mode: "explicit" })).toMatchObject({ ok: false });
    expect(daemon.state).toBe("running");
  });

  it("resolves whenStopped only after the listener is gone, even for a late subscriber", async () => {
    const { daemon, config } = await startDaemon({ managed: true, shutdownDrainMs: 300 });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "slow-2",
        command: "system.ping",
        params: {}
      })
    );
    await nextMessage(bridge);
    expect(daemon.requestShutdown({ mode: "explicit" })).toMatchObject({ ok: true });
    await sleep(100);
    const late = daemon.whenStopped();
    const port = new URL(daemon.daemonUrl).port;
    await late;
    await expect(
      new Promise((resolve, reject) => {
        const socket = createConnection({ host: "127.0.0.1", port: Number(port) });
        socket.once("connect", () => {
          socket.destroy();
          resolve("connected");
        });
        socket.once("error", reject);
      })
    ).rejects.toMatchObject({ code: "ECONNREFUSED" });
  });
});

describe("managed daemon idle exit", () => {
  it("exits after the grace once the last client leaves, even with a GM connected", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 150 });
    track(await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL }));
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    await sleep(250);
    expect(daemon.state).toBe("running");

    cli.close();
    await daemon.whenStopped();
    expect(daemon.stopReason).toBe("idle");
    expect(readDaemonShutdownFact(daemon.stateDir as string)).toMatchObject({
      status: "present",
      fact: { reason: "idle" }
    });
  });

  it("is cancelled by a client that connects before the grace elapses", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 200 });
    await sleep(100);
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    await sleep(250);
    expect(daemon.state).toBe("running");
    cli.close();
    await daemon.whenStopped();
  });

  it("keeps running while a protected result is younger than its TTL, then leaves after TTL plus grace", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 100, idempotencyTtlMs: 500 });
    const bridge = track(
      await connectHarnessBridge(daemon, { pairingId: PAIRING_ID, credential: BRIDGE_CREDENTIAL })
    );
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    cli.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: "keyed-3",
        command: "scene.create",
        params: { data: { name: "Keyed" }, idempotencyKey: "key-3" }
      })
    );
    const forwarded = await nextMessage(bridge);
    bridge.send(
      JSON.stringify(
        createCommandResponse({ id: forwarded.id, result: { scene: { id: "s1", name: "Keyed" } } })
      )
    );
    await nextMessage(cli);
    const startedAt = Date.now();
    cli.close();
    await sleep(300);
    expect(daemon.state).toBe("running");
    expect(daemon.holdSummary().protectedResults).toBe(1);
    await daemon.whenStopped();
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(550);
  });

  it("does not exit without --managed", async () => {
    const { daemon, config } = await startDaemon({ idleGraceMs: 50 });
    const cli = track(await connectHarnessCli(daemon, config.deviceCredential));
    cli.close();
    await sleep(200);
    expect(daemon.state).toBe("running");
    expect(daemon.describe().idle).toEqual({ graceMs: null, exitAt: null });
  });

  it("keeps serving a second client when the first client dies abruptly", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 60_000 });
    const first = track(await connectHarnessCli(daemon, config.deviceCredential));
    const second = track(await connectHarnessCli(daemon, config.deviceCredential));
    first.terminate();
    await waitFor(() => daemon.holdSummary().clients === 1);
    const answer = nextMessage(second);
    second.send(
      JSON.stringify({
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.DAEMON_REQUEST,
        id: "status-1",
        operation: "auth.status",
        params: {}
      })
    );
    expect(await answer).toMatchObject({ id: "status-1", ok: true });
    expect(daemon.state).toBe("running");
  });
});
