import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import {
  createEmptyConfig,
  DaemonTransportError,
  ensureDaemon,
  readDaemonInfo,
  stopDaemon,
  type PersistentDaemonClient
} from "fvtt-world-cli/lib";
import { resolveEffectiveLimits } from "@fvtt-world-cli/protocol";
import { createMcpConnection } from "../src/connection.js";
import { guidanceForFailure, USER_GUIDANCE } from "../src/guidance.js";
import { createMcpServer } from "../src/server.js";

function readyDaemon() {
  return {
    daemonUrl: "ws://127.0.0.1:47833/",
    deviceCredential: "c".repeat(43),
    spawned: false,
    replaced: null
  };
}

vi.mock("fvtt-world-cli/lib", async (original) => ({
  ...(await original<typeof import("fvtt-world-cli/lib")>()),
  ensureDaemon: vi.fn(async () => readyDaemon()),
  stopDaemon: vi.fn(async () => ({ stopped: true })),
  readDaemonInfo: vi.fn(async () => {
    throw new DaemonTransportError("DAEMON_UNAVAILABLE", "HTTP control connection reset", {
      reason: "closed"
    });
  })
}));

async function stalledDaemon() {
  const requests: IncomingMessage[] = [];
  const closed: IncomingMessage[] = [];
  const server = createServer((request) => {
    requests.push(request);
    request.socket.once("close", () => closed.push(request));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const actual = await vi.importActual<typeof import("fvtt-world-cli/lib")>("fvtt-world-cli/lib");
  vi.mocked(readDaemonInfo).mockImplementationOnce(actual.readDaemonInfo);
  const connection = createMcpConnection({
    spawn: vi.fn(),
    env: {},
    daemonUrl: `ws://127.0.0.1:${port}/`,
    configStore: {
      getConfigPath: () => "config.json",
      readConfig: () => ({ ...createEmptyConfig(), deviceCredential: "c".repeat(43) }),
      update: () => createEmptyConfig()
    },
    clientFactory: vi.fn()
  });
  return {
    connection,
    requests,
    closed,
    async close() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
  };
}

describe("MCP connection daemon info read", () => {
  it("gives up on a daemon that never answers at the call deadline and closes the request", async () => {
    const daemon = await stalledDaemon();
    const started = Date.now();
    await expect(daemon.connection.info({ deadlineAt: started + 200 })).rejects.toMatchObject({
      code: "DAEMON_UNAVAILABLE",
      details: { reason: "timeout" }
    });
    expect(Date.now() - started).toBeLessThan(2000);
    await vi.waitFor(() => expect(daemon.closed).toHaveLength(1));
    await daemon.close();
  });

  it("stops the guidance read of a failed command when the MCP call is cancelled", async () => {
    const daemon = await stalledDaemon();
    const controller = new AbortController();
    const started = Date.now();
    const guidance = guidanceForFailure(daemon.connection, "BRIDGE_NOT_READY", {}, controller.signal);
    await vi.waitFor(() => expect(daemon.requests).toHaveLength(1));
    controller.abort();
    expect(await guidance).toBe(USER_GUIDANCE.noWorld);
    expect(Date.now() - started).toBeLessThan(1500);
    await vi.waitFor(() => expect(daemon.closed).toHaveLength(1));
    await daemon.close();
  });
});

describe("MCP connection ownership", () => {
  it("keeps the original control address when the first handshake fails and config changes", async () => {
    const config = createEmptyConfig();
    const daemonUrl = "ws://127.0.0.1:47834/";
    config.daemonUrl = daemonUrl;
    vi.mocked(ensureDaemon).mockRejectedValueOnce(
      new DaemonTransportError("DAEMON_VERSION_MISMATCH", "Version mismatch")
    );
    const connection = createMcpConnection({
      spawn: vi.fn(),
      env: {},
      configStore: {
        getConfigPath: () => "config.json",
        readConfig: () => config,
        update: () => config
      }
    });
    connection.start();
    await expect(connection.client()).rejects.toMatchObject({ code: "DAEMON_VERSION_MISMATCH" });
    config.daemonUrl = "ws://127.0.0.1:47835/";
    await connection.stop({ deadlineAt: Date.now() + 1000 });
    expect(stopDaemon).toHaveBeenLastCalledWith(expect.objectContaining({ daemonUrl }));
    await connection.close();
  });

  it("closes an authenticated client when the following HTTP probe fails", async () => {
    const close = vi.fn(async () => {});
    const clientFactory = vi.fn(async () => ({ close }) as unknown as PersistentDaemonClient);
    const connection = createMcpConnection({
      spawn: vi.fn(),
      env: {},
      configStore: {
        getConfigPath: () => "config.json",
        readConfig: () => createEmptyConfig(),
        update: () => createEmptyConfig()
      },
      clientFactory
    });
    connection.start();
    await expect(connection.client()).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE" });
    expect(clientFactory).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    await connection.close();
    expect(close).toHaveBeenCalledOnce();
  });

  it("sizes the daemon socket for the persisted upload limit, as the CLI does", async () => {
    const uploadLimitBytes = 300 * 1024 * 1024;
    const close = vi.fn(async () => {});
    const clientFactory = vi.fn(
      async (_options: { maxPayloadBytes?: number }) => ({ close }) as unknown as PersistentDaemonClient
    );
    const connection = createMcpConnection({
      spawn: vi.fn(),
      env: {},
      configStore: {
        getConfigPath: () => "config.json",
        readConfig: () => ({ ...createEmptyConfig(), uploadLimitBytes }),
        update: () => createEmptyConfig()
      },
      clientFactory
    });
    connection.start();
    await expect(connection.client()).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE" });
    expect(clientFactory.mock.calls[0][0].maxPayloadBytes).toBe(
      resolveEffectiveLimits(uploadLimitBytes).wsMaxPayloadBytes
    );
    await connection.close();
  });

  it("rejects a call cancelled while the daemon connection is still being established", async () => {
    let finish!: () => void;
    vi.mocked(ensureDaemon).mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve(readyDaemon())))
    );
    const clientFactory = vi.fn();
    const connection = createMcpConnection({
      spawn: vi.fn(),
      env: {},
      configStore: {
        getConfigPath: () => "config.json",
        readConfig: () => createEmptyConfig(),
        update: () => createEmptyConfig()
      },
      clientFactory
    });
    connection.start();
    const controller = new AbortController();
    const call = connection.client({ deadlineAt: Date.now() + 10000, signal: controller.signal });
    controller.abort();
    await expect(call).rejects.toMatchObject({
      code: "DAEMON_UNAVAILABLE",
      details: { delivery: "not_sent" }
    });
    expect(clientFactory).not.toHaveBeenCalled();
    finish();
    await connection.close();
  });

  it("answers info and stop only after the daemon start in flight finishes, and as starting at the deadline", async () => {
    let finish!: () => void;
    vi.mocked(ensureDaemon).mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve(readyDaemon())))
    );
    vi.mocked(readDaemonInfo).mockClear();
    vi.mocked(stopDaemon).mockClear();
    const connection = createMcpConnection({
      spawn: vi.fn(),
      env: {},
      configStore: {
        getConfigPath: () => "config.json",
        readConfig: () => createEmptyConfig(),
        update: () => createEmptyConfig()
      },
      clientFactory: vi.fn(async () => ({ close: async () => {} }) as unknown as PersistentDaemonClient)
    });
    connection.start();
    const starting = { code: "DAEMON_UNAVAILABLE", details: { starting: true, delivery: "not_sent" } };
    await expect(connection.info({ deadlineAt: Date.now() + 20 })).rejects.toMatchObject(starting);
    await expect(connection.stop({ deadlineAt: Date.now() + 20 })).rejects.toMatchObject(starting);
    const controller = new AbortController();
    const cancelled = connection.stop({ deadlineAt: Date.now() + 10000, signal: controller.signal });
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ details: { delivery: "not_sent" } });
    expect(readDaemonInfo).not.toHaveBeenCalled();
    expect(stopDaemon).not.toHaveBeenCalled();
    const stop = connection.stop({ deadlineAt: Date.now() + 10000 });
    finish();
    expect(await stop).toEqual({ stopped: true });
    expect(stopDaemon).toHaveBeenCalledOnce();
    expect(vi.mocked(readDaemonInfo).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(stopDaemon).mock.invocationCallOrder[0]
    );
    await connection.close();
  });

  it("answers every daemon-backed tool with the same starting error while the start outlasts the call", async () => {
    let finish!: () => void;
    vi.mocked(ensureDaemon).mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve(readyDaemon())))
    );
    vi.mocked(readDaemonInfo).mockClear();
    vi.mocked(stopDaemon).mockClear();
    const clientFactory = vi.fn();
    const server = await createMcpServer({
      approvalInlineWaitMs: 50,
      inlineResultBytes: 1024 * 1024,
      allowedDirectories: [tmpdir()],
      connectionOptions: {
        spawn: vi.fn(),
        env: {},
        configStore: {
          getConfigPath: () => "config.json",
          readConfig: () => createEmptyConfig(),
          update: () => createEmptyConfig()
        },
        clientFactory
      }
    });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const handle = serveStdio(() => server, { transport: serverTransport });
    const client = new Client({ name: "test", version: "0" });
    await client.connect(clientTransport);
    const data = async (name: string, args: Record<string, unknown> = {}) =>
      ((await client.callTool({ name, arguments: args })).structuredContent as { data: any }).data;
    const starting = {
      error: { code: "DAEMON_UNAVAILABLE", details: { starting: true, delivery: "not_sent" } },
      userGuidance: USER_GUIDANCE.starting
    };
    const [status, list, describe, read, write, upload, download, pairing, stop, cancel] = await Promise.all([
      data("bridge_status"),
      data("command_list", { family: "actor" }),
      data("command_describe", { name: "actor.update" }),
      data("command_read", { name: "system.info", params: {} }),
      data("command_write", { name: "actor.update", params: { id: "a", data: {} } }),
      data("file_upload", { sourcePath: "missing.png", path: "worlds/w/missing.png" }),
      data("file_download", {
        path: "worlds/w/missing.png",
        destinationPath: join(tmpdir(), "fvtt-world-cli-missing-download.png")
      }),
      data("pairing_open"),
      data("bridge_stop"),
      data("approval_cancel", { approvalId: "B".repeat(22) })
    ]);
    expect(status).toMatchObject({
      daemon: { available: false, starting: true },
      userGuidance: USER_GUIDANCE.starting
    });
    expect(list.policy).toEqual({ applied: false, reason: "starting" });
    expect(describe.policy).toEqual({ applied: false, reason: "starting" });
    for (const result of [read, write, upload, download, pairing, stop, cancel])
      expect(result).toMatchObject(starting);
    expect(clientFactory).not.toHaveBeenCalled();
    expect(readDaemonInfo).not.toHaveBeenCalled();
    expect(stopDaemon).not.toHaveBeenCalled();
    finish();
    await client.close();
    await handle.close();
  });
});
