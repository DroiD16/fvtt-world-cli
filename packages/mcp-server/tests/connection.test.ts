import { describe, expect, it, vi } from "vitest";
import { createEmptyConfig, DaemonTransportError, type PersistentDaemonClient } from "fvtt-world-cli/lib";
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
        writeConfig: () => {}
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
});
