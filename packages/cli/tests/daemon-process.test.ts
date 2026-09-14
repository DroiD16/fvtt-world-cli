import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, expect, it } from "vitest";

import { createCliConfigStore } from "../src/config.js";
import { readDaemonInfo } from "../src/lifecycle/http-client.js";
import { readDaemonShutdownFact } from "../src/lifecycle/shutdown-fact.js";
import { stopDaemon } from "../src/lifecycle/stop.js";
import { freePort, waitFor } from "./helpers/daemon-harness.js";

const CHILD = fileURLToPath(new URL("./fixtures/ensure-daemon-child.mjs", import.meta.url));

let configHome: string | null = null;
let daemonPid: number | null = null;

function isAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function runChild(configPath: string, daemonUrl: string) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve) => {
    const child = spawn(process.execPath, ["--import", "tsx/esm", CHILD, configPath], {
      env: { ...process.env, XDG_CONFIG_HOME: configHome ?? undefined, FVTT_WORLD_CLI_DAEMON_URL: daemonUrl },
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

afterEach(() => {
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
    reason: "explicit",
    portReleased: true
  });
  await waitFor(() => !isAlive(info.pid), { timeoutMs: 15_000 });
  expect(readDaemonShutdownFact(join(configHome, "fvtt-world-cli"))).toMatchObject({
    status: "present",
    fact: { instanceId: info.instanceId, reason: "explicit", pid: info.pid }
  });
}, 120_000);
