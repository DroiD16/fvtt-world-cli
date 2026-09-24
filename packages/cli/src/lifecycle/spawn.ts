import { spawn as nodeSpawn } from "node:child_process";
import { closeSync, mkdirSync, openSync, renameSync, statSync } from "node:fs";
import { dirname } from "node:path";

import { STATE_DIRECTORY_MODE } from "../config.js";

export const DAEMON_LOG_MAX_BYTES = 5 * 1024 * 1024;

export interface DaemonSpawnContext {
  daemonUrl: string;
  configPath: string;
  stateDir: string;
  logPath: string;
}

export type DaemonSpawner = (context: DaemonSpawnContext) => Promise<void> | void;

export interface DetachedDaemonSpawnerOptions {
  command: string;
  args: string[] | ((context: DaemonSpawnContext) => string[]);
  env?: NodeJS.ProcessEnv;
  cwd?: string;
  maxLogBytes?: number;
  spawnImpl?: typeof nodeSpawn;
}

export function rotateLogIfNeeded(logPath: string, maxBytes: number) {
  try {
    if (statSync(logPath).size > maxBytes) renameSync(logPath, `${logPath}.1`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

export function createDetachedDaemonSpawner({
  command,
  args,
  env = process.env,
  cwd,
  maxLogBytes = DAEMON_LOG_MAX_BYTES,
  spawnImpl = nodeSpawn
}: DetachedDaemonSpawnerOptions): DaemonSpawner {
  return (context) => {
    mkdirSync(dirname(context.logPath), { recursive: true, mode: STATE_DIRECTORY_MODE });
    rotateLogIfNeeded(context.logPath, maxLogBytes);
    const fd = openSync(context.logPath, "a", 0o600);
    try {
      const child = spawnImpl(command, typeof args === "function" ? args(context) : args, {
        detached: true,
        stdio: ["ignore", fd, fd],
        windowsHide: true,
        env,
        ...(cwd ? { cwd } : {})
      });
      child.on("error", () => {});
      child.unref();
    } finally {
      closeSync(fd);
    }
  };
}
