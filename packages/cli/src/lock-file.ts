import { randomUUID } from "node:crypto";
import { linkSync, mkdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";

export interface LockContent {
  pid: number;
  token: string;
}

export function defaultIsProcessAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

export function readLockText(path: string): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

export function parseLockContent(text: string | null): LockContent | null {
  if (text === null) return null;
  try {
    const parsed = JSON.parse(text) as Partial<LockContent>;
    if (typeof parsed.pid === "number" && typeof parsed.token === "string") {
      return { pid: parsed.pid, token: parsed.token };
    }
  } catch {
    return null;
  }
  return null;
}

export function readLockContent(path: string) {
  return parseLockContent(readLockText(path));
}

function isMissing(error: unknown) {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}

export function tryUnlink(path: string) {
  try {
    unlinkSync(path);
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
}

// link(2) publishes the record atomically, so a crash never leaves an empty lock behind.
export function tryPublishLock(path: string, content: LockContent): boolean {
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  writeFileSync(temporary, JSON.stringify({ ...content, createdAt: new Date().toISOString() }), {
    encoding: "utf8",
    mode: 0o600
  });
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

export function reclaimGuardPath(path: string) {
  return `${path}.reclaim`;
}

// The guard directory serializes reclaimers: the record is unlinked only while holding it and
// only if it is still the stale record that was inspected, so a lock published in between survives.
export function tryReclaimLock(path: string, staleText: string): boolean {
  const guard = reclaimGuardPath(path);
  try {
    mkdirSync(guard);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  }
  try {
    if (readLockText(path) !== staleText) return false;
    tryUnlink(path);
    return true;
  } finally {
    rmdirSync(guard);
  }
}
