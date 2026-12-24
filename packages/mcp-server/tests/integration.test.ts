import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  COMMAND_NAMES,
  DAEMON_STOP_CLOSE_CODE,
  MESSAGE_TYPES,
  PROTOCOL_VERSION
} from "@fvtt-world-cli/protocol";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import pino from "pino";
import { afterEach, describe, expect, it, vi } from "vitest";
import type WebSocket from "ws";

import { createBridgeDaemon } from "../../cli/src/bridge/daemon.js";
import { createEmptyConfig } from "../../cli/src/config.js";
import { writeDaemonShutdownFact } from "../../cli/src/lifecycle/shutdown-fact.js";
import {
  addPairing,
  connectBridge,
  connectCli,
  freePort,
  next
} from "../../cli/tests/helpers/daemon-harness.js";
import { createMcpConnection } from "../src/connection.js";
import { createMcpServer, type McpServerOptions } from "../src/server.js";
import { resultByteLength, type ResultEnvelope } from "../src/results.js";

interface BridgeRequest {
  type: string;
  id: string;
  command: string;
  params: Record<string, unknown>;
}

const cleanup: Array<() => Promise<unknown> | void> = [];
const approvalId = "AAAAAAAAAAAAAAAAAAAAAA";

afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});

function response(id: string, result: unknown) {
  return { protocolVersion: PROTOCOL_VERSION, type: MESSAGE_TYPES.COMMAND_RESPONSE, id, ok: true, result };
}

function pending(id: string) {
  return {
    protocolVersion: PROTOCOL_VERSION,
    type: MESSAGE_TYPES.COMMAND_RESPONSE,
    id,
    ok: false,
    error: {
      code: "APPROVAL_PENDING",
      message: "The GM must approve this command.",
      details: { approvalId, expiresAt: Date.now() + 600000, command: "item.create" }
    }
  };
}

async function fixture({
  previousStop = false,
  bridge = true,
  managed = false,
  options = {},
  handler
}: {
  previousStop?: boolean;
  bridge?: boolean;
  managed?: boolean;
  options?: Omit<McpServerOptions, "connection" | "connectionOptions" | "allowedDirectories">;
  handler?: (request: BridgeRequest) => unknown | Promise<unknown>;
} = {}) {
  const scratch = await mkdtemp(join(tmpdir(), "mcp-integration-"));
  cleanup.push(() => rm(scratch, { recursive: true, force: true }));
  const allowed = join(scratch, "allowed");
  await mkdir(allowed);
  if (previousStop)
    writeDaemonShutdownFact(scratch, {
      instanceId: "00000000-0000-4000-8000-000000000000",
      reason: "idle",
      pid: 1,
      at: new Date().toISOString()
    });
  const config = createEmptyConfig();
  config.daemonUrl = `ws://127.0.0.1:${await freePort()}`;
  const credential = "b".repeat(43);
  addPairing(config, { pairingId: "pair-1", credential });
  const daemon = createBridgeDaemon({
    daemonUrl: config.daemonUrl,
    config,
    managed,
    stateDir: scratch,
    logger: pino({ level: "silent" })
  });
  await daemon.start();
  cleanup.push(() => daemon.stop());
  const sockets: WebSocket[] = [];
  cleanup.push(() => {
    for (const socket of sockets) socket.terminate();
  });
  const requests: BridgeRequest[] = [];
  let bridgeSocket: WebSocket | undefined;
  if (bridge) {
    const connected = await connectBridge(
      daemon,
      { pairingId: "pair-1", credential, commands: [...COMMAND_NAMES] },
      sockets
    );
    expect(connected.ack.ok).toBe(true);
    bridgeSocket = connected.socket;
    bridgeSocket.on("message", async (data) => {
      const request = JSON.parse(data.toString()) as BridgeRequest;
      if (request.type !== MESSAGE_TYPES.COMMAND_REQUEST) return;
      requests.push(request);
      const result = handler
        ? await handler(request)
        : response(
            request.id,
            request.command === "system.info"
              ? { limits: { uploadBytes: 1024 } }
              : { actor: { id: "actor-1", name: "Fixture" } }
          );
      if (result !== undefined && bridgeSocket!.readyState === bridgeSocket!.OPEN)
        bridgeSocket!.send(JSON.stringify(result));
    });
  }
  const spawn = vi.fn(async (): Promise<void> => {
    throw new Error("The fixture daemon is already running");
  });
  const connection = createMcpConnection({
    configStore: {
      getConfigPath: () => join(scratch, "config.json"),
      readConfig: () => config,
      update: () => config
    },
    env: {},
    spawn
  });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = serveStdio(
    () => createMcpServer({ connection, allowedDirectories: [allowed], ...options }),
    { transport: serverTransport }
  );
  cleanup.push(() => server.close());
  const client = new Client(
    { name: "integration-client", version: "1" },
    { versionNegotiation: { mode: { pin: "2026-07-28" } } }
  );
  cleanup.push(() => client.close());
  await client.connect(clientTransport);
  await connection.client();
  return { client, daemon, config, sockets, requests, allowed, scratch, bridgeSocket, connection, spawn };
}

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const envelope = result.structuredContent as unknown as ResultEnvelope;
  expect(JSON.parse((result.content[0] as { text: string }).text)).toEqual(envelope);
  return { result, envelope };
}

async function fullData(client: Client, initial: ResultEnvelope): Promise<any> {
  if (initial.delivery.mode === "inline") return initial.data;
  expect(initial.delivery.mode).toBe("cached");
  let text = "";
  let offset = 0;
  for (;;) {
    const { envelope } = await call(client, "result_fetch", { resultId: initial.delivery.resultId, offset });
    expect(envelope.operation).toEqual(initial.operation);
    text += envelope.delivery.preview;
    if (envelope.delivery.complete) return JSON.parse(text);
    expect(envelope.delivery.nextOffset).toBeGreaterThan(offset);
    offset = envelope.delivery.nextOffset!;
  }
}

describe("MCP through the authenticated daemon", () => {
  it("keeps status, command identity and stop on the connected daemon after a config edit", async () => {
    const { client, daemon, config } = await fixture({ managed: true });
    const second = createBridgeDaemon({
      daemonUrl: `ws://127.0.0.1:${await freePort()}`,
      config: { ...config },
      managed: true,
      stateDir: await mkdtemp(join(tmpdir(), "mcp-second-")),
      logger: pino({ level: "silent" })
    });
    cleanup.push(() => rm(second.stateDir!, { recursive: true, force: true }));
    await second.start();
    cleanup.push(() => second.stop());
    config.daemonUrl = second.daemonUrl;
    const status = await call(client, "bridge_status");
    expect(status.envelope.data).toMatchObject({ daemon: { instanceId: daemon.instanceId } });
    const read = await call(client, "command_read", { name: "actor.get", params: { actorId: "actor-1" } });
    expect(read.envelope.operation.daemonInstanceId).toBe(daemon.instanceId);
    expect((await call(client, "bridge_stop")).envelope.data).toMatchObject({
      stopped: true,
      instanceId: daemon.instanceId
    });
    expect(second.state).toBe("running");
  });

  it.each([false, true])(
    "reconnects after unexpected daemon loss without replaying a mutation (older stop record: %s)",
    async (previousStop) => {
      const { client, daemon, connection, spawn, config, scratch, sockets, requests } = await fixture({
        managed: true,
        previousStop,
        handler: () => undefined
      });
      let replacement: ReturnType<typeof createBridgeDaemon> | undefined;
      let disappeared: Promise<void> | undefined;
      const recoveredRequests: BridgeRequest[] = [];
      cleanup.push(async () => {
        await connection.close();
        await replacement?.stop();
      });
      spawn.mockImplementation(async () => {
        await disappeared;
        replacement = createBridgeDaemon({
          daemonUrl: config.daemonUrl,
          config,
          managed: true,
          stateDir: scratch,
          logger: pino({ level: "silent" })
        });
        await replacement.start();
        const connected = await connectBridge(
          replacement,
          { pairingId: "pair-1", credential: "b".repeat(43), commands: [...COMMAND_NAMES] },
          sockets
        );
        expect(connected.ack.ok).toBe(true);
        connected.socket.on("message", (data) => {
          const request = JSON.parse(data.toString()) as BridgeRequest;
          if (request.type !== MESSAGE_TYPES.COMMAND_REQUEST) return;
          recoveredRequests.push(request);
          connected.socket.send(
            JSON.stringify(response(request.id, { actor: { id: "actor-1", name: "Recovered" } }))
          );
        });
      });
      const mutation = call(client, "command_write", {
        name: "item.create",
        params: { data: { name: "Sword", type: "weapon" } }
      });
      await vi.waitFor(() =>
        expect(requests.filter((request) => request.command === "item.create")).toHaveLength(1)
      );
      daemon.httpServer!.close();
      disappeared = daemon.stop();
      await disappeared;
      expect((await mutation).result.isError).toBe(true);
      await vi.waitFor(() => expect(spawn, JSON.stringify(connection.error)).toHaveBeenCalledTimes(1));
      await connection.client();
      const read = await call(client, "command_read", { name: "actor.get", params: { actorId: "actor-1" } });
      expect(read.envelope.data).toEqual({ actor: { id: "actor-1", name: "Recovered" } });
      expect(read.envelope.operation.daemonInstanceId).toBe(replacement!.instanceId);
      expect(recoveredRequests.map((request) => request.command)).toEqual(["actor.get"]);
      expect(spawn).toHaveBeenCalledTimes(1);
    }
  );

  it("reconnects to the still-running daemon when an older instance's stop record is on disk", async () => {
    const { client, daemon, connection, spawn, scratch } = await fixture({ managed: true });
    cleanup.push(() => connection.close());
    writeDaemonShutdownFact(scratch, {
      instanceId: "00000000-0000-4000-8000-000000000000",
      reason: "explicit",
      pid: 1,
      at: new Date().toISOString()
    });
    const first = await connection.client();
    daemon.authorizedClientSockets()[0].terminate();
    await vi.waitFor(async () => expect(await connection.client()).not.toBe(first));
    expect(connection.error).toBeNull();
    const read = await call(client, "command_read", { name: "actor.get", params: { actorId: "actor-1" } });
    expect(read.envelope.operation.daemonInstanceId).toBe(daemon.instanceId);
    expect(spawn).not.toHaveBeenCalled();
  });

  it("honors the persisted intentional stop when the WebSocket stop frame is lost", async () => {
    const { client, daemon, connection, spawn } = await fixture({ managed: true });
    const socket = daemon.authorizedClientSockets()[0];
    const lostFrame = vi.spyOn(socket, "close").mockImplementation(() => socket.terminate());
    cleanup.push(() => lostFrame.mockRestore());
    expect((await call(client, "bridge_stop")).envelope.data).toMatchObject({
      stopped: true,
      reason: "explicit"
    });
    await vi.waitFor(() =>
      expect(connection.error).toMatchObject({
        code: "DAEMON_UNAVAILABLE",
        details: { daemonStop: { instanceId: daemon.instanceId, reason: "explicit" } }
      })
    );
    connection.start();
    await expect(connection.client()).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE" });
    expect(spawn).not.toHaveBeenCalled();
  });

  it("honors a later release's stop frame that carries unknown fields", async () => {
    const { daemon, connection, spawn } = await fixture({ managed: true });
    await connection.client();
    daemon
      .authorizedClientSockets()[0]
      .close(
        DAEMON_STOP_CLOSE_CODE,
        JSON.stringify({ instanceId: daemon.instanceId, reason: "explicit", drainMs: 5 })
      );
    await vi.waitFor(() =>
      expect(connection.error).toMatchObject({
        code: "DAEMON_UNAVAILABLE",
        details: { daemonStop: { instanceId: daemon.instanceId, reason: "explicit" } }
      })
    );
    connection.start();
    await expect(connection.client()).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE" });
    expect(spawn).not.toHaveBeenCalled();
  });

  it("honors a later release's shutdown record that carries unknown fields when the stop frame is lost", async () => {
    const { daemon, connection, spawn, scratch } = await fixture({ managed: true });
    await connection.client();
    await writeFile(
      join(scratch, "daemon-shutdown.json"),
      JSON.stringify({
        instanceId: daemon.instanceId,
        reason: "explicit",
        pid: process.pid,
        at: new Date().toISOString(),
        requestedBy: "bridge_stop"
      })
    );
    daemon.authorizedClientSockets()[0].terminate();
    await vi.waitFor(() =>
      expect(connection.error).toMatchObject({
        code: "DAEMON_UNAVAILABLE",
        details: { daemonStop: { instanceId: daemon.instanceId, reason: "explicit" } }
      })
    );
    connection.start();
    await expect(connection.client()).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE" });
    expect(spawn).not.toHaveBeenCalled();
  });

  it("keeps both MCP connections stopped after an explicit shared daemon stop", async () => {
    const { client, connection, spawn, config, scratch } = await fixture({ managed: true });
    const second = createMcpConnection({
      configStore: {
        getConfigPath: () => join(scratch, "config.json"),
        readConfig: () => config,
        update: () => config
      },
      env: {},
      spawn
    });
    cleanup.push(() => second.close());
    second.start();
    await second.client();
    const stopped = await call(client, "bridge_stop");
    expect(stopped.envelope.data).toMatchObject({ stopped: true, reason: "explicit" });
    await vi.waitFor(() => {
      expect(connection.error).toMatchObject({
        code: "DAEMON_UNAVAILABLE",
        details: { daemonStop: { reason: "explicit" } }
      });
      expect(second.error).toMatchObject({
        code: "DAEMON_UNAVAILABLE",
        details: { daemonStop: { reason: "explicit" } }
      });
    });
    await expect(connection.client()).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE" });
    await expect(second.client()).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE" });
    connection.start();
    second.start();
    await expect(connection.client()).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE" });
    await expect(second.client()).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE" });
    expect(spawn).not.toHaveBeenCalled();
  });

  it("reads world content through SDK tools and the real daemon transport", async () => {
    const { client, requests } = await fixture();
    const { result, envelope } = await call(client, "command_read", {
      name: "actor.get",
      params: { actorId: "actor-1" }
    });
    expect(result.isError).not.toBe(true);
    expect(envelope.data).toEqual({ actor: { id: "actor-1", name: "Fixture" } });
    expect(envelope.operation).toMatchObject({
      command: "actor.get",
      worldId: "world-1",
      status: "succeeded"
    });
    expect(envelope.operation.requestId).toBe(requests[0].id);
    expect(requests[0].params).toEqual({ actorId: "actor-1" });
  });

  it("retains daemon errors and actionable guidance when no GM bridge is connected", async () => {
    const { client } = await fixture({ bridge: false });
    const { result, envelope } = await call(client, "command_read", {
      name: "actor.get",
      params: { actorId: "actor-1" }
    });
    expect(result.isError).toBe(true);
    expect(envelope.data).toMatchObject({
      error: { code: "BRIDGE_NOT_READY" },
      userGuidance: expect.stringContaining("Connect")
    });
  });

  it("shows current policy in discovery without treating denied names as unavailable", async () => {
    const { client } = await fixture({
      handler: (request) => response(request.id, { approve: ["actor.update"], deny: ["actor.delete"] })
    });
    const { envelope } = await call(client, "command_list", { family: "actor" });
    const data = await fullData(client, envelope);
    expect(data.policy.applied).toBe(true);
    expect(data.commands).toContainEqual(
      expect.objectContaining({ command: "actor.update", policy: "approve" })
    );
    expect(data.commands).toContainEqual(
      expect.objectContaining({ command: "actor.delete", policy: "deny" })
    );
    expect(data.commands).toContainEqual(expect.objectContaining({ command: "actor.get", policy: "allow" }));
  });

  it("keeps current policy on ranked search rows", async () => {
    const { client } = await fixture({
      handler: (request) => response(request.id, { approve: [], deny: ["actor.item.delete"] })
    });
    const { envelope } = await call(client, "command_list", { family: "actor", query: "item delete" });
    const data = await fullData(client, envelope);
    expect(data.policy.applied).toBe(true);
    expect(data.commands[0]).toMatchObject({ command: "actor.item.delete", policy: "deny", mutation: true });
    expect(data.commands.every((command: { command: string }) => command.command.startsWith("actor."))).toBe(
      true
    );
  });

  it("continues a pending write through approval_await without resending the mutation", async () => {
    let approved = false;
    let originalId = "";
    const payload = { item: { id: "item-1", name: "Sword" }, confirmation: { confirmed: true } };
    const { client, requests } = await fixture({
      options: { approvalInlineWaitMs: 100 },
      handler: (request) => {
        if (request.command === "item.create") {
          originalId = request.id;
          return pending(request.id);
        }
        if (request.command === "approval.await")
          return response(
            request.id,
            approved
              ? { status: "resolved", outcome: "approved", response: response(originalId, payload) }
              : { status: "pending" }
          );
        return response(request.id, { status: "resolved", outcome: "cancelled" });
      }
    });
    const initial = await call(client, "command_write", {
      name: "item.create",
      params: { data: { name: "Sword", type: "weapon" }, idempotencyKey: "mcp-integration-create" }
    });
    expect(initial.envelope.operation).toMatchObject({
      command: "item.create",
      status: "approval_pending",
      approvalId
    });
    expect(initial.result.isError).not.toBe(true);
    approved = true;
    const final = await call(client, "approval_await", { approvalId, waitMs: 0 });
    expect(final.envelope.data).toEqual(payload);
    expect(final.envelope.operation).toMatchObject({
      requestId: originalId,
      command: "item.create",
      worldId: "world-1",
      status: "succeeded",
      confirmation: payload.confirmation
    });
    expect(requests.filter((request) => request.command === "item.create")).toHaveLength(1);
  });

  it("retrieves cached world responses through bounded SDK result_fetch calls", async () => {
    const payload = { actor: { biography: "星💫".repeat(1000) } };
    const { client } = await fixture({
      options: { inlineResultBytes: 2048 },
      handler: (request) => response(request.id, payload)
    });
    const { result, envelope } = await call(client, "command_read", {
      name: "actor.get",
      params: { actorId: "actor-1" }
    });
    expect(envelope.delivery.mode).toBe("cached");
    expect(
      Buffer.byteLength(
        JSON.stringify({ content: result.content, structuredContent: result.structuredContent })
      )
    ).toBeLessThanOrEqual(2048);
    expect(await fullData(client, envelope)).toEqual(payload);
  });

  it("uploads a discovered allowed file and rejects a source outside the local boundary", async () => {
    const { client, requests, allowed, scratch } = await fixture({
      handler: (request) =>
        response(
          request.id,
          request.command === "system.info"
            ? { limits: { uploadBytes: 1024 } }
            : { file: { path: request.params.path } }
        )
    });
    const bytes = Buffer.from([0, 128, 255, 42]);
    await writeFile(join(allowed, "art.png"), bytes);
    await writeFile(join(scratch, "outside.png"), bytes);
    const listed = await call(client, "local_file_list", { directory: allowed });
    const data = listed.envelope.data as { entries: Array<{ path: string }> };
    const uploaded = await call(client, "file_upload", {
      sourcePath: data.entries[0].path,
      path: "worlds/world-1/art.png"
    });
    expect(uploaded.result.isError).not.toBe(true);
    expect(requests.find((request) => request.command === "file.upload")?.params).toEqual({
      path: "worlds/world-1/art.png",
      contentBase64: bytes.toString("base64")
    });
    const denied = await call(client, "file_upload", {
      sourcePath: join(scratch, "outside.png"),
      path: "worlds/world-1/outside.png"
    });
    expect(denied.envelope.data).toMatchObject({ error: { code: "LOCAL_PATH_NOT_ALLOWED" } });
    expect(requests.filter((request) => request.command === "file.upload")).toHaveLength(1);
  });

  it("preserves a saved download when its delivery envelope exceeds the admitted budget", async () => {
    const { client, allowed, requests } = await fixture({
      options: { inlineResultBytes: 1280 },
      handler: (request) => response(request.id, { content: "YWJj" })
    });
    const destinationPath = join(allowed, "a".repeat(180) + ".png");
    const { result, envelope } = await call(client, "file_download", {
      path: "worlds/world-1/art.png",
      destinationPath
    });
    expect(await readFile(destinationPath, "utf8")).toBe("abc");
    expect(result.isError).not.toBe(true);
    expect(resultByteLength(result)).toBeLessThanOrEqual(1280);
    expect(envelope.operation).toMatchObject({
      tool: "file_download",
      command: "file.read",
      requestId: requests[0].id,
      worldId: "world-1",
      status: "succeeded",
      outcome: "complete"
    });
    expect(envelope.delivery).toEqual({
      mode: "unavailable",
      reason: "RESULT_ENVELOPE_TOO_LARGE",
      omittedOperationFields: ["path", "destinationPath"]
    });
    expect(requests.map((request) => request.command)).toEqual(["file.read"]);
  });

  it("saves approved downloads locally when approval_await resumes the adapter", async () => {
    let approved = false;
    let originalId = "";
    const bytes = Buffer.from([0, 255, 42]);
    const { client, allowed, requests } = await fixture({
      options: { approvalInlineWaitMs: 100 },
      handler: (request) => {
        if (request.command === "file.read") {
          originalId = request.id;
          return pending(request.id);
        }
        if (request.command === "approval.await")
          return response(
            request.id,
            approved
              ? {
                  status: "resolved",
                  outcome: "approved",
                  response: response(originalId, { content: bytes.toString("base64") })
                }
              : { status: "pending" }
          );
        return response(request.id, { status: "resolved", outcome: "cancelled" });
      }
    });
    const destinationPath = join(allowed, "download.png");
    const initial = await call(client, "file_download", { path: "worlds/world-1/art.png", destinationPath });
    const adapterId = initial.envelope.operation.approvalId as string;
    expect(adapterId).toMatch(/^mcp-download-/u);
    approved = true;
    const completed = await call(client, "approval_await", { approvalId: adapterId, waitMs: 100 });
    expect(completed.result.isError).not.toBe(true);
    expect(completed.envelope.data).toEqual({ destinationPath, size: bytes.length });
    expect(await readFile(destinationPath)).toEqual(bytes);
    expect((await call(client, "approval_await", { approvalId: adapterId, waitMs: 0 })).envelope).toEqual(
      completed.envelope
    );
    expect(requests.filter((request) => request.command === "file.read")).toHaveLength(1);
  });

  it("marks only the original pending requester as owner across coalescing and cached retries", async () => {
    const { daemon, config, sockets, bridgeSocket } = await fixture({ handler: () => undefined });
    const first = await connectCli(daemon, config.deviceCredential, sockets);
    const second = await connectCli(daemon, config.deviceCredential, sockets);
    const request = {
      protocolVersion: PROTOCOL_VERSION,
      type: MESSAGE_TYPES.COMMAND_REQUEST,
      command: "item.create",
      params: { data: { name: "Sword", type: "weapon" }, idempotencyKey: "ownership-key" }
    };
    const firstResponse = next(first);
    first.send(JSON.stringify({ ...request, id: "original-request" }));
    const secondResponse = next(second);
    second.send(JSON.stringify({ ...request, id: "coalesced-request" }));
    await vi.waitFor(() =>
      expect(daemon.sessionStore.pendingRequests.get("original-request")?.waiters).toHaveLength(2)
    );
    bridgeSocket!.send(JSON.stringify(pending("original-request")));
    expect((await firstResponse).error.details.createdForRequest).toBe(true);
    expect((await secondResponse).error.details.createdForRequest).toBe(false);
    const cachedResponse = next(second);
    second.send(JSON.stringify({ ...request, id: "cached-request" }));
    expect((await cachedResponse).error.details.createdForRequest).toBe(false);
  });
});
