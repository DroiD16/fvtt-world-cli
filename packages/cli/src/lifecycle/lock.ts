import { randomUUID } from "node:crypto";
import {
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync
} from "node:fs";
import { join } from "node:path";

import { ERROR_CODES } from "@fvtt-world-cli/protocol";

import { DaemonTransportError } from "../transport-util.js";
import { abortableSleep } from "./deadline.js";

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
  signal?: AbortSignal;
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

function isMissing(error: unknown) {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}

function tryUnlink(path: string) {
  try {
    unlinkSync(path);
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
}

// link(2) publishes the record atomically, so a crash never leaves an empty lock behind.
function tryPublishLock(path: string, content: LockContent): boolean {
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  writeFileSync(temporary, JSON.stringify(content), { encoding: "utf8", mode: 0o600 });
  try {
    linkSync(temporary, path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  } finally {
    tryUnlink(temporary);
  }
}

// The guard directory serializes reclaimers: the record is unlinked only while holding it and
// only if it is still the stale record that was inspected, so a lock published in between survives.
function reclaimGuardPath(path: string) {
  return `${path}.reclaim`;
}

function tryReclaimStaleLock(path: string, stale: LockContent): boolean {
  const guard = reclaimGuardPath(path);
  try {
    mkdirSync(guard);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  }
  try {
    const current = readLockContent(path);
    if (current === null || current.pid !== stale.pid || current.token !== stale.token) return false;
    tryUnlink(path);
    return true;
  } finally {
    rmdirSync(guard);
  }
}

export async function acquireDaemonLock({
  stateDir,
  waitMs = DAEMON_LOCK_WAIT_MS,
  staleMs = DAEMON_LOCK_STALE_MS,
  pollMs = LOCK_POLL_MS,
  signal,
  now = () => Date.now(),
  sleep = (ms: number) => abortableSleep(ms, signal),
  isProcessAlive = defaultIsProcessAlive
}: DaemonLockOptions): Promise<DaemonLockHandle> {
  function checkAborted() {
    if (signal?.aborted) {
      throw new DaemonTransportError(
        ERROR_CODES.DAEMON_UNAVAILABLE,
        "Stopped waiting for the daemon start lock on request",
        { reason: "closed" }
      );
    }
  }

  checkAborted();
  mkdirSync(stateDir, { recursive: true, mode: STATE_DIRECTORY_MODE });
  const path = daemonLockPath(stateDir);
  const token = randomUUID();
  const deadline = now() + waitMs;
  let lastHolder: LockContent | null = null;
  let lastAgeMs: number | null = null;
  let lastReadable = true;

  for (;;) {
    checkAborted();
    if (tryPublishLock(path, { pid: process.pid, token, createdAt: new Date(now()).toISOString() })) {
      return {
        path,
        release() {
          const current = readLockContent(path);
          if (current !== null && current.token === token) tryUnlink(path);
        }
      };
    }

    const ageMs = lockAgeMs(path, now());
    const holder = readLockContent(path);
    lastHolder = holder;
    lastAgeMs = ageMs;
    lastReadable = holder !== null;
    if (
      holder !== null &&
      ageMs !== null &&
      ageMs > staleMs &&
      !isProcessAlive(holder.pid) &&
      tryReclaimStaleLock(path, holder)
    ) {
      continue;
    }

    if (now() >= deadline) {
      const holderText = lastReadable ? `process ${lastHolder?.pid}` : "an unreadable record";
      const guardPresent = existsSync(reclaimGuardPath(path));
      throw new DaemonTransportError(
        ERROR_CODES.DAEMON_START_FAILED,
        `The daemon start lock ${path} has been held by ${holderText} for longer than ${waitMs}ms; the lock is only reclaimed when its recorded process is gone, so remove the file by hand if no daemon start is in progress and that process is not fvtt-world-cli${guardPresent ? `. The reclaim guard ${reclaimGuardPath(path)} was left behind by an interrupted reclaim and also has to be removed by hand` : ""}`,
        {
          reason: "lock_timeout",
          lockPath: path,
          holderPid: lastHolder?.pid ?? null,
          lockAgeMs: lastAgeMs === null ? null : Math.round(lastAgeMs),
          holderAlive: lastHolder ? isProcessAlive(lastHolder.pid) : null,
          readable: lastReadable,
          reclaimGuardPresent: guardPresent
        }
      );
    }
    await sleep(Math.min(pollMs, Math.max(1, deadline - now())));
  }
}
