import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ERROR_CODES, createBridgeHello } from "@fvtt-world-cli/protocol";
import { CommanderError } from "commander";
import { afterEach, describe, expect, it } from "vitest";

import { createBridgeDaemon } from "../src/bridge/daemon.js";
import { renderDaemonStatus } from "../src/commands/bridge.js";
import type { DaemonInfo } from "../src/lifecycle/http-client.js";
import { createEmptyConfig } from "../src/config.js";
import { createInMemoryConfigStore, runCommandWithBaseArgs } from "./helpers/cli-harness.js";
import { DEFAULT_CLIENT_ID, addPairing, freePort, next, open, session } from "./helpers/daemon-harness.js";

const daemons: Array<ReturnType<typeof createBridgeDaemon>> = [];
const directories: string[] = [];

async function startDaemon(options: Partial<Parameters<typeof createBridgeDaemon>[0]> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "fvtt-bridge-cmd-"));
  directories.push(dir);
  const config = createEmptyConfig();
  const daemon = createBridgeDaemon({
    daemonUrl: `ws://127.0.0.1:${await freePort()}`,
    config,
    stateDir: dir,
    ...options
  });
  await daemon.start();
  daemons.push(daemon);
  return { daemon, config };
}

function refusalLine(versionRefusal: NonNullable<DaemonInfo["bridge"]["versionRefusal"]>) {
  const text = renderDaemonStatus({
    productVersion: "1.5.1",
    protocolVersion: "1.5.1",
    managed: true,
    instanceId: "11111111-1111-1111-1111-111111111111",
    pid: 1,
    startedAt: "2026-12-04T16:19:00.000Z",
    uptimeMs: 1,
    daemonUrl: "ws://127.0.0.1:47843/",
    state: "running",
    clients: { authorized: 0 },
    bridge: { connected: false, worldId: null, worldTitle: null, versionRefusal },
    requests: { pending: 0 },
    approvals: { pending: 0 },
    protectedResults: { count: 0, latestExpiresAt: null },
    idle: { graceMs: null, exitAt: null }
  });
  return text.split("\n").find((line) => line.startsWith("Refused module:"));
}

afterEach(async () => {
  for (const daemon of daemons.splice(0)) await daemon.stop();
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("bridge status and bridge stop commands", () => {
  function storeFor(daemon: ReturnType<typeof createBridgeDaemon>, deviceCredential: string) {
    return createInMemoryConfigStore({
      ...createEmptyConfig(),
      daemonUrl: daemon.daemonUrl,
      deviceCredential
    });
  }

  it("prints the daemon status as JSON and as text", async () => {
    const { daemon, config } = await startDaemon({ managed: true, idleGraceMs: 60_000 });
    const json = await runCommandWithBaseArgs(
      ["node", "fvtt-world-cli", "bridge", "status", "--json"],
      undefined,
      {
        configStore: storeFor(daemon, config.deviceCredential)
      }
    );
    expect(json.error).toBeNull();
    const envelope = JSON.parse(json.stdout);
    expect(envelope.ok).toBe(true);
    expect(envelope.result.daemon.instanceId).toBe(daemon.instanceId);
    expect(envelope.result.compatible).toBe(true);

    const text = await runCommandWithBaseArgs(["node", "fvtt-world-cli", "bridge", "status"], undefined, {
      configStore: storeFor(daemon, config.deviceCredential)
    });
    expect(text.error).toBeNull();
    expect(text.stdout).toContain(`Instance: ${daemon.instanceId}`);
    expect(text.stdout).toContain("managed, pid");
  });

  it("reports a paired module refused for its release and which half is older", async () => {
    const paired = createEmptyConfig();
    addPairing(paired, { pairingId: "pair-1", credential: "d".repeat(43) });
    const { daemon } = await startDaemon({ config: paired });
    const browser = await open(daemon.daemonUrl, "http://localhost:30000");
    const ack = next(browser);
    browser.send(
      JSON.stringify({
        ...createBridgeHello({
          pairingId: "pair-1",
          credential: "d".repeat(43),
          clientId: DEFAULT_CLIENT_ID,
          session: session()
        }),
        protocolVersion: "0.9.0"
      })
    );
    await ack;
    browser.terminate();

    const json = await runCommandWithBaseArgs(
      ["node", "fvtt-world-cli", "bridge", "status", "--json"],
      undefined,
      { configStore: storeFor(daemon, paired.deviceCredential) }
    );
    expect(JSON.parse(json.stdout).result.daemon.bridge.versionRefusal).toMatchObject({
      actualVersion: "0.9.0",
      staleComponent: "module"
    });

    const text = await runCommandWithBaseArgs(["node", "fvtt-world-cli", "bridge", "status"], undefined, {
      configStore: storeFor(daemon, paired.deviceCredential)
    });
    expect(text.stdout).toContain("Refused module: release 0.9.0");
  });

  it("prints a refusal from a later daemon without its unknown component or unprintable values", () => {
    const refusal = refusalLine({
      at: "\u001b]0;at\u0007",
      expectedVersion: "1.5.1",
      actualVersion: "1.0.0\u001b[31m",
      staleComponent: "mcp-server"
    });
    expect(refusal).toContain("1.5.1");
    expect(refusal).not.toMatch(/[\u0000-\u001f]/);
  });

  it("tells the user to click Connect after updating an older package, because the refused module stays stopped", () => {
    const refusal = refusalLine({
      at: "2026-12-04T16:19:00.000Z",
      expectedVersion: "1.5.1",
      actualVersion: "1.6.0",
      staleComponent: "cli-daemon"
    });
    expect(refusal).toContain("Connect");
  });

  it("reports a structured availability error when no daemon listens", async () => {
    const port = await freePort();
    const result = await runCommandWithBaseArgs(
      ["node", "fvtt-world-cli", "bridge", "status", "--json"],
      undefined,
      {
        configStore: createInMemoryConfigStore({
          ...createEmptyConfig(),
          daemonUrl: `ws://127.0.0.1:${port}`
        })
      }
    );
    expect(result.error).toBeInstanceOf(CommanderError);
    expect((result.error as CommanderError).exitCode).toBe(3);
    const envelope = JSON.parse(result.stdout);
    expect(envelope).toMatchObject({
      ok: false,
      error: { code: ERROR_CODES.DAEMON_UNAVAILABLE, details: { reason: "connect_error" } }
    });
  });

  it("refuses to stop a daemon that is not managed and explains why", async () => {
    const { daemon, config } = await startDaemon();
    const result = await runCommandWithBaseArgs(["node", "fvtt-world-cli", "bridge", "stop"], undefined, {
      configStore: storeFor(daemon, config.deviceCredential)
    });
    expect((result.error as CommanderError).exitCode).toBe(1);
    expect(result.stderr).toContain(ERROR_CODES.DAEMON_NOT_MANAGED);
    expect(result.stderr).toContain("--managed");
    expect(daemon.state).toBe("running");
  });

  it("stops a managed daemon and waits for its address to be released", async () => {
    const { daemon, config } = await startDaemon({ managed: true });
    const result = await runCommandWithBaseArgs(
      ["node", "fvtt-world-cli", "bridge", "stop", "--json"],
      undefined,
      {
        configStore: storeFor(daemon, config.deviceCredential)
      }
    );
    expect(result.error).toBeNull();
    const envelope = JSON.parse(result.stdout);
    expect(envelope.result).toMatchObject({
      stopped: true,
      instanceId: daemon.instanceId,
      reason: "explicit"
    });
    expect(existsSync(join(daemon.stateDir as string, "daemon-shutdown.json"))).toBe(true);
  });
});

describe("daemon control verbs", () => {
  it("renders a refused control operation and exits with its failure code in both output modes", async () => {
    const { daemon, config } = await startDaemon();
    const configStore = createInMemoryConfigStore({
      ...createEmptyConfig(),
      daemonUrl: daemon.daemonUrl,
      deviceCredential: config.deviceCredential
    });

    const json = await runCommandWithBaseArgs(
      ["node", "fvtt-world-cli", "auth", "deny", "ABCDEFGH", "--json"],
      undefined,
      { configStore }
    );
    expect((json.error as CommanderError).exitCode).toBe(1);
    expect(JSON.parse(json.stdout)).toMatchObject({ ok: false, error: { code: expect.any(String) } });

    const text = await runCommandWithBaseArgs(
      ["node", "fvtt-world-cli", "auth", "deny", "ABCDEFGH"],
      undefined,
      {
        configStore
      }
    );
    expect((text.error as CommanderError).exitCode).toBe(1);
    expect(text.stderr).toContain(JSON.parse(json.stdout).error.code);
  });
});
