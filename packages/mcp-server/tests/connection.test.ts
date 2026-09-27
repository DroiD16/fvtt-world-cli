import { describe, expect, it, vi } from "vitest";
import {
  createEmptyConfig,
  DaemonTransportError,
  ensureDaemon,
  readDaemonInfo,
  stopDaemon,
  type PersistentDaemonClient
} from "fvtt-world-cli/lib";
import { createMcpConnection } from "../src/connection.js";

vi.mock("fvtt-world-cli/lib", async (original) => ({
  ...(await original<typeof import("fvtt-world-cli/lib")>()),
  ensureDaemon: vi.fn(async () => {}),
  stopDaemon: vi.fn(async () => ({ stopped: true })),
  readDaemonInfo: vi.fn(async () => {
    throw new DaemonTransportError("DAEMON_UNAVAILABLE", "HTTP control connection reset", {
      reason: "closed"
    });
  })
}));

describe("MCP connection ownership", () => {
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

  it("rejects a call cancelled while the daemon connection is still being established", async () => {
    let finish!: () => void;
    vi.mocked(ensureDaemon).mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve(undefined as never)))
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
    const call = connection.client(controller.signal);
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
      () => new Promise((resolve) => (finish = () => resolve(undefined as never)))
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
});
