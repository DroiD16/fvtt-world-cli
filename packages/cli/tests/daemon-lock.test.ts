import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { ERROR_CODES } from "@fvtt-world-cli/protocol";
import { afterEach, describe, expect, it } from "vitest";

import { acquireDaemonLock, daemonLockPath } from "../src/lifecycle/lock.js";
import { DaemonTransportError } from "../src/transport-util.js";

const directories: string[] = [];
const LOCK_OWNER = fileURLToPath(new URL("./fixtures/lock-owner-child.mjs", import.meta.url));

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

  it("never publishes a lock without its owner record and keeps an old unreadable one for a human", async () => {
    const dir = stateDir();
    const path = daemonLockPath(dir);
    writeFileSync(path, "");
    ageFile(path, 120_000);
    await expect(acquireDaemonLock({ stateDir: dir, waitMs: 200, pollMs: 20 })).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_START_FAILED,
      details: { reason: "lock_timeout", readable: false, holderPid: null }
    });
    expect(existsSync(path)).toBe(true);
    expect(readdirSync(dir).filter((name) => name !== "daemon.lock")).toEqual([]);
  });

  it("reclaims the lock of a real owner process that died without releasing it", async () => {
    const dir = stateDir();
    const path = daemonLockPath(dir);
    const owner = spawn(process.execPath, ["--import", "tsx/esm", LOCK_OWNER, dir], {
      stdio: ["ignore", "pipe", "inherit"]
    });
    await new Promise<void>((resolve) => owner.stdout.once("data", () => resolve()));
    const held = JSON.parse(readFileSync(path, "utf8"));
    expect(held.pid).toBe(owner.pid);
    owner.kill("SIGKILL");
    await new Promise<void>((resolve) => owner.once("exit", () => resolve()));
    ageFile(path, 120_000);

    const lock = await acquireDaemonLock({ stateDir: dir, waitMs: 2_000, pollMs: 20 });
    expect(JSON.parse(readFileSync(path, "utf8"))).toMatchObject({ pid: process.pid });
    lock.release();
  });

  it("lets exactly one of two competing reclaimers take a stale lock", async () => {
    const dir = stateDir();
    const path = daemonLockPath(dir);
    writeFileSync(path, JSON.stringify({ pid: 999_999, token: "gone", createdAt: "x" }));
    ageFile(path, 120_000);
    const options = {
      stateDir: dir,
      waitMs: 300,
      pollMs: 10,
      isProcessAlive: (pid: number) => pid !== 999_999
    };
    const outcomes = await Promise.allSettled([acquireDaemonLock(options), acquireDaemonLock(options)]);
    const winners = outcomes.filter((outcome) => outcome.status === "fulfilled");
    expect(winners).toHaveLength(1);
    const holder = JSON.parse(readFileSync(path, "utf8"));
    expect(holder.pid).toBe(process.pid);
    expect(holder.token).not.toBe("gone");
    const loser = outcomes.find((outcome) => outcome.status === "rejected") as PromiseRejectedResult;
    expect(loser.reason).toMatchObject({
      code: ERROR_CODES.DAEMON_START_FAILED,
      details: { holderAlive: true }
    });
    (winners[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof acquireDaemonLock>>>).value.release();
    expect(existsSync(path)).toBe(false);
  });

  it("leaves a lock alone that another process published between the inspection and the reclaim", async () => {
    const dir = stateDir();
    const path = daemonLockPath(dir);
    writeFileSync(path, JSON.stringify({ pid: 999_999, token: "gone", createdAt: "x" }));
    ageFile(path, 120_000);
    let replaced = false;
    const error = await acquireDaemonLock({
      stateDir: dir,
      waitMs: 200,
      pollMs: 10,
      isProcessAlive: (pid) => {
        if (pid === 999_999 && !replaced) {
          replaced = true;
          writeFileSync(path, JSON.stringify({ pid: 4243, token: "fresh", createdAt: "y" }));
          return false;
        }
        return pid !== 999_999;
      }
    }).catch((e) => e);
    expect(error).toMatchObject({
      code: ERROR_CODES.DAEMON_START_FAILED,
      details: { reason: "lock_timeout", holderPid: 4243, holderAlive: true }
    });
    expect(JSON.parse(readFileSync(path, "utf8"))).toMatchObject({ pid: 4243, token: "fresh" });
    expect(readdirSync(dir)).toEqual(["daemon.lock"]);
  });

  it("does not reclaim while a leftover reclaim guard exists and names the guard in the diagnosis", async () => {
    const dir = stateDir();
    const path = daemonLockPath(dir);
    writeFileSync(path, JSON.stringify({ pid: 999_999, token: "gone", createdAt: "x" }));
    ageFile(path, 120_000);
    mkdirSync(`${path}.reclaim`);
    await expect(
      acquireDaemonLock({ stateDir: dir, waitMs: 200, pollMs: 20, isProcessAlive: () => false })
    ).rejects.toMatchObject({
      code: ERROR_CODES.DAEMON_START_FAILED,
      details: { reason: "lock_timeout", holderPid: 999_999, holderAlive: false, reclaimGuardPresent: true }
    });
    expect(JSON.parse(readFileSync(path, "utf8"))).toMatchObject({ token: "gone" });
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

  it("releases only its own lock file and leaves an unreadable one alone", async () => {
    const dir = stateDir();
    const lock = await acquireDaemonLock({ stateDir: dir });
    writeFileSync(lock.path, JSON.stringify({ pid: 1, token: "someone-else", createdAt: "x" }));
    lock.release();
    expect(existsSync(lock.path)).toBe(true);
    writeFileSync(lock.path, "garbage");
    lock.release();
    expect(existsSync(lock.path)).toBe(true);
  });
});
