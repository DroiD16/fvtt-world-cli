import { randomUUID } from "node:crypto";
import { closeSync, mkdirSync, openSync, readFileSync, statSync, unlinkSync, writeSync } from "node:fs";
import { join } from "node:path";

import { ERROR_CODES } from "@fvtt-world-cli/protocol";

import { DaemonTransportError } from "../transport-util.js";

export const DAEMON_LOCK_FILENAME = "daemon.lock";
export const DAEMON_LOCK_STALE_MS = 60_000;
export const DAEMON_LOCK_WAIT_MS = 15_000;
const LOCK_POLL_MS = 100;
const STATE_DIRECTORY_MODE = 0o700;

export interface DaemonLockHandle {
  path: string;
  release(): void;
}

export interface DaemonLockOptions {
  stateDir: string;
  waitMs?: number;
  staleMs?: number;
  pollMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  isProcessAlive?: (pid: number) => boolean;
}

interface LockContent {
  pid: number;
  token: string;
  createdAt: string;
}

export function daemonLockPath(stateDir: string) {
  return join(stateDir, DAEMON_LOCK_FILENAME);
}

export function defaultIsProcessAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function readLockContent(path: string): LockContent | null {
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<LockContent>;
    if (typeof parsed.pid === "number" && typeof parsed.token === "string") {
      return { pid: parsed.pid, token: parsed.token, createdAt: String(parsed.createdAt ?? "") };
    }
  } catch {
    return null;
  }
  return null;
}

function lockAgeMs(path: string, now: number): number | null {
  try {
    return now - statSync(path).mtimeMs;
  } catch {
    return null;
  }
}

function tryUnlink(path: string) {
  try {
    unlinkSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

export async function acquireDaemonLock({
  stateDir,
  waitMs = DAEMON_LOCK_WAIT_MS,
  staleMs = DAEMON_LOCK_STALE_MS,
  pollMs = LOCK_POLL_MS,
  now = () => Date.now(),
  sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  isProcessAlive = defaultIsProcessAlive
}: DaemonLockOptions): Promise<DaemonLockHandle> {
  mkdirSync(stateDir, { recursive: true, mode: STATE_DIRECTORY_MODE });
  const path = daemonLockPath(stateDir);
  const token = randomUUID();
  const deadline = now() + waitMs;
  let lastHolder: LockContent | null = null;
  let lastAgeMs: number | null = null;

  for (;;) {
    let fd: number | null = null;
    try {
      fd = openSync(path, "wx", 0o600);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    if (fd !== null) {
      try {
        writeSync(fd, JSON.stringify({ pid: process.pid, token, createdAt: new Date(now()).toISOString() }));
      } finally {
        closeSync(fd);
      }
      return {
        path,
        release() {
          const current = readLockContent(path);
          if (current === null || current.token === token) tryUnlink(path);
        }
      };
    }

    const ageMs = lockAgeMs(path, now());
    const holder = readLockContent(path);
    lastHolder = holder;
    lastAgeMs = ageMs;
    if (ageMs !== null && ageMs > staleMs) {
      const abandoned = holder === null || !isProcessAlive(holder.pid);
      if (abandoned) {
        tryUnlink(path);
        continue;
      }
    }

    if (now() >= deadline) {
      throw new DaemonTransportError(
        ERROR_CODES.DAEMON_START_FAILED,
        `Another process has held the daemon start lock ${path} for longer than ${waitMs}ms; if no daemon start is in progress and process ${holder?.pid ?? "unknown"} is not fvtt-world-cli, remove the lock file by hand and retry`,
        {
          reason: "lock_timeout",
          lockPath: path,
          holderPid: lastHolder?.pid ?? null,
          lockAgeMs: lastAgeMs === null ? null : Math.round(lastAgeMs),
          holderAlive: lastHolder ? isProcessAlive(lastHolder.pid) : null
        }
      );
    }
    await sleep(pollMs);
  }
}
