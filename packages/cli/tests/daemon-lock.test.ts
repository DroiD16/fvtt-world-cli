import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ERROR_CODES } from "@fvtt-world-cli/protocol";
import { afterEach, describe, expect, it } from "vitest";

import { acquireDaemonLock, daemonLockPath } from "../src/lifecycle/lock.js";
import { DaemonTransportError } from "../src/transport-util.js";

const directories: string[] = [];

function stateDir() {
  const dir = mkdtempSync(join(tmpdir(), "fvtt-lock-"));
  directories.push(dir);
  return dir;
}

function ageFile(path: string, ageMs: number) {
  const then = (Date.now() - ageMs) / 1000;
  utimesSync(path, then, then);
}

afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("daemon start lock", () => {
  it("creates the lock exclusively with the owner pid and removes it on release", async () => {
    const dir = stateDir();
    const lock = await acquireDaemonLock({ stateDir: dir });
    expect(lock.path).toBe(daemonLockPath(dir));
    expect(JSON.parse(readFileSync(lock.path, "utf8"))).toMatchObject({ pid: process.pid });
    lock.release();
    expect(existsSync(lock.path)).toBe(false);
  });

  it("makes a second acquirer wait and report the holder when the wait runs out", async () => {
    const dir = stateDir();
    const first = await acquireDaemonLock({ stateDir: dir });
    const start = Date.now();
    await expect(acquireDaemonLock({ stateDir: dir, waitMs: 300, pollMs: 20 })).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_START_FAILED,
      details: { reason: "lock_timeout", holderPid: process.pid, holderAlive: true }
    });
    expect(Date.now() - start).toBeGreaterThanOrEqual(250);
    first.release();
  });

  it("hands the lock to the waiter as soon as the holder releases it", async () => {
    const dir = stateDir();
    const first = await acquireDaemonLock({ stateDir: dir });
    const waiting = acquireDaemonLock({ stateDir: dir, waitMs: 5_000, pollMs: 10 });
    setTimeout(() => first.release(), 60);
    const second = await waiting;
    expect(existsSync(second.path)).toBe(true);
    second.release();
  });

  it("replaces a stale lock whose owner process is gone", async () => {
    const dir = stateDir();
    const path = daemonLockPath(dir);
    writeFileSync(path, JSON.stringify({ pid: 999_999, token: "gone", createdAt: "x" }));
    ageFile(path, 120_000);
    const lock = await acquireDaemonLock({
      stateDir: dir,
      waitMs: 500,
      isProcessAlive: () => false
    });
    expect(JSON.parse(readFileSync(path, "utf8"))).toMatchObject({ pid: process.pid });
    lock.release();
  });

  it("replaces an old lock left empty by a crash between creation and write", async () => {
    const dir = stateDir();
    const path = daemonLockPath(dir);
    writeFileSync(path, "");
    ageFile(path, 120_000);
    const lock = await acquireDaemonLock({ stateDir: dir, waitMs: 500 });
    expect(JSON.parse(readFileSync(path, "utf8"))).toMatchObject({ pid: process.pid });
    lock.release();
  });

  it("keeps waiting on an old lock whose pid is still alive instead of guessing", async () => {
    const dir = stateDir();
    const path = daemonLockPath(dir);
    writeFileSync(path, JSON.stringify({ pid: 4242, token: "alive", createdAt: "x" }));
    ageFile(path, 120_000);
    await expect(
      acquireDaemonLock({ stateDir: dir, waitMs: 200, pollMs: 20, isProcessAlive: () => true })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_START_FAILED,
      details: { reason: "lock_timeout", holderPid: 4242, holderAlive: true }
    });
    expect(existsSync(path)).toBe(true);
  });

  it("keeps a young empty lock while the creator may still be writing it", async () => {
    const dir = stateDir();
    const path = daemonLockPath(dir);
    writeFileSync(path, "");
    const error = await acquireDaemonLock({ stateDir: dir, waitMs: 150, pollMs: 20 }).catch((e) => e);
    expect(error).toBeInstanceOf(DaemonTransportError);
    expect(existsSync(path)).toBe(true);
  });

  it("releases only its own lock file", async () => {
    const dir = stateDir();
    const lock = await acquireDaemonLock({ stateDir: dir });
    writeFileSync(lock.path, JSON.stringify({ pid: 1, token: "someone-else", createdAt: "x" }));
    lock.release();
    expect(existsSync(lock.path)).toBe(true);
  });
});
