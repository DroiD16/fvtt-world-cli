import type { SpawnOptions } from "node:child_process";
import { EventEmitter } from "node:events";

import { describe, expect, it, vi } from "vitest";

import { OPENER_LATE_FAILURE_WINDOW_MS, createSystemBrowserOpener } from "../src/bridge/browser-opener.js";

const URL_UNDER_TEST = "http://127.0.0.1:47833/pair/secret-token";

function fakeSpawn(behave: (child: EventEmitter) => void) {
  const calls: Array<{ command: string; args: string[]; options: SpawnOptions }> = [];
  const spawn = vi.fn((command: string, args: string[], options: SpawnOptions) => {
    calls.push({ command, args, options });
    const child = Object.assign(new EventEmitter(), { unref: vi.fn() });
    queueMicrotask(() => behave(child));
    return child as never;
  });
  return { spawn, calls };
}

describe("system browser opener", () => {
  it.each([
    ["linux", "xdg-open", [URL_UNDER_TEST], false],
    ["darwin", "open", [URL_UNDER_TEST], false],
    ["win32", "cmd", ["/c", "start", '""', URL_UNDER_TEST], true]
  ] as const)(
    "hands the page to the %s opener with detached, silent stdio",
    async (platform, command, args, verbatim) => {
      const { spawn, calls } = fakeSpawn((child) => child.emit("exit", 0, null));
      const open = createSystemBrowserOpener({ platform, spawn });

      expect(await open(URL_UNDER_TEST, () => {})).toEqual({ opened: true });
      expect(calls).toEqual([
        {
          command,
          args,
          options: { stdio: "ignore", detached: true, windowsHide: true, windowsVerbatimArguments: verbatim }
        }
      ]);
    }
  );

  it("reports a failing or missing opener without the page address", async () => {
    const exited = createSystemBrowserOpener({
      platform: "linux",
      spawn: fakeSpawn((child) => child.emit("exit", 3, null)).spawn
    });
    const missing = createSystemBrowserOpener({
      platform: "linux",
      spawn: fakeSpawn((child) =>
        child.emit("error", Object.assign(new Error(`spawn xdg-open ${URL_UNDER_TEST}`), { code: "ENOENT" }))
      ).spawn
    });

    const outcomes = [await exited(URL_UNDER_TEST, () => {}), await missing(URL_UNDER_TEST, () => {})];
    expect(outcomes).toEqual([
      { opened: false, reason: "opener_failed", cause: 3 },
      { opened: false, reason: "opener_unavailable", cause: "ENOENT" }
    ]);
    expect(JSON.stringify(outcomes)).not.toContain("secret-token");
  });

  it("accepts an opener still running after the grace period and reports a failing exit inside the late window", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const children: EventEmitter[] = [];
      const open = createSystemBrowserOpener({
        platform: "linux",
        acceptGraceMs: 10,
        spawn: fakeSpawn((child) => children.push(child)).spawn
      });
      const onLateFailure = vi.fn();
      const accept = async () => {
        const opening = open(URL_UNDER_TEST, onLateFailure);
        await vi.advanceTimersByTimeAsync(10);
        return await opening;
      };

      for (let index = 0; index < 4; index += 1) expect(await accept()).toEqual({ opened: true });
      children[0].emit("exit", 0, null);
      children[1].emit("exit", null, "SIGTERM");
      children[2].emit("exit", 3, null);
      expect(onLateFailure).toHaveBeenCalledExactlyOnceWith({
        opened: false,
        reason: "opener_failed",
        cause: 3
      });

      await vi.advanceTimersByTimeAsync(OPENER_LATE_FAILURE_WINDOW_MS);
      expect(children[3].listenerCount("exit")).toBe(0);
      children[3].emit("exit", 3, null);
      expect(onLateFailure).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
