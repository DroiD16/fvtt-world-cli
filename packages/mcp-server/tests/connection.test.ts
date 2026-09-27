import { describe, expect, it, vi } from "vitest";
import {
  createEmptyConfig,
  DaemonTransportError,
  ensureDaemon,
  type PersistentDaemonClient
} from "fvtt-world-cli/lib";
import { createMcpConnection } from "../src/connection.js";

vi.mock("fvtt-world-cli/lib", async (original) => ({
  ...(await original<typeof import("fvtt-world-cli/lib")>()),
  ensureDaemon: vi.fn(async () => {}),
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

  it("settles after the daemon start in flight finishes, or reports it unsettled at the deadline", async () => {
    let finish!: () => void;
    vi.mocked(ensureDaemon).mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve(undefined as never)))
    );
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
    expect(await connection.settled(Date.now() + 20)).toBe(false);
    const settled = connection.settled(Date.now() + 10000);
    finish();
    expect(await settled).toBe(true);
    await connection.close();
  });
});
