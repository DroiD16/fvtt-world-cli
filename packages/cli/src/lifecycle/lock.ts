import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { ERROR_CODES } from "@fvtt-world-cli/protocol";

import { STATE_DIRECTORY_MODE } from "../config.js";
import {
  defaultIsProcessAlive,
  parseLockContent,
  readLockContent,
  readLockText,
  reclaimGuardPath,
  tryPublishLock,
  tryReclaimLock,
  tryUnlink,
  type LockContent
} from "../lock-file.js";
import { DaemonTransportError, throwIfAborted } from "../transport-util.js";
import { abortableSleep } from "./deadline.js";

export const DAEMON_LOCK_FILENAME = "daemon.lock";
export const DAEMON_LOCK_STALE_MS = 60_000;
export const DAEMON_LOCK_WAIT_MS = 15_000;
const LOCK_POLL_MS = 100;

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
  isProcessAlive?: (pid: number) => boolean;
}

export function daemonLockPath(stateDir: string) {
  return join(stateDir, DAEMON_LOCK_FILENAME);
}

function lockAgeMs(path: string): number | null {
  try {
    return Date.now() - statSync(path).mtimeMs;
  } catch {
    return null;
  }
}

export async function acquireDaemonLock({
  stateDir,
  waitMs = DAEMON_LOCK_WAIT_MS,
  staleMs = DAEMON_LOCK_STALE_MS,
  pollMs = LOCK_POLL_MS,
  signal,
  isProcessAlive = defaultIsProcessAlive
}: DaemonLockOptions): Promise<DaemonLockHandle> {
  const what = "waiting for the daemon start lock";
  throwIfAborted(signal, what);
  mkdirSync(stateDir, { recursive: true, mode: STATE_DIRECTORY_MODE });
  const path = daemonLockPath(stateDir);
  const token = randomUUID();
  const deadline = Date.now() + waitMs;
  let lastHolder: LockContent | null = null;
  let lastAgeMs: number | null = null;
  let lastReadable = true;

  for (;;) {
    throwIfAborted(signal, what);
    if (tryPublishLock(path, { pid: process.pid, token })) {
      return {
        path,
        release() {
          const current = readLockContent(path);
          if (current !== null && current.token === token) tryUnlink(path);
        }
      };
    }

    const ageMs = lockAgeMs(path);
    const holderText = readLockText(path);
    const holder = parseLockContent(holderText);
    lastHolder = holder;
    lastAgeMs = ageMs;
    lastReadable = holder !== null;
    if (
      holder !== null &&
      ageMs !== null &&
      ageMs > staleMs &&
      !isProcessAlive(holder.pid) &&
      holderText !== null &&
      tryReclaimLock(path, holderText)
    ) {
      continue;
    }

    if (Date.now() >= deadline) {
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
    await abortableSleep(Math.min(pollMs, Math.max(1, deadline - Date.now())), signal);
  }
}
