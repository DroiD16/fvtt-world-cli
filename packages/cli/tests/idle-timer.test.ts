import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IdleTimer, holdsAreEmpty, type HoldSummary } from "../src/bridge/idle-timer.js";

const GRACE_MS = 10_000;

function summary(overrides: Partial<HoldSummary> = {}): HoldSummary {
  return {
    clients: 0,
    pendingRequests: 0,
    pendingApprovals: 0,
    protectedResults: 0,
    latestExpiresAt: null,
    ...overrides
  };
}

describe("managed idle timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function createTimer(holds: () => HoldSummary) {
    const onIdle = vi.fn();
    const timer = new IdleTimer({ graceMs: GRACE_MS, holds, onIdle });
    return { timer, onIdle };
  }

  it("fires once the grace has elapsed with no user of any kind", () => {
    const { timer, onIdle } = createTimer(() => summary());
    timer.reevaluate();
    expect(timer.exitAt).toBe(GRACE_MS);

    vi.advanceTimersByTime(GRACE_MS - 1);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("splits a long grace into supported timers without changing the exit deadline", () => {
    const graceMs = 43_200 * 60_000;
    const onIdle = vi.fn();
    const timer = new IdleTimer({ graceMs, holds: () => summary(), onIdle });
    timer.reevaluate();
    expect(timer.exitAt).toBe(graceMs);
    vi.advanceTimersByTime(2_147_483_647);
    expect(onIdle).not.toHaveBeenCalled();
    expect(timer.exitAt).toBe(graceMs);
    vi.advanceTimersByTime(graceMs - 2_147_483_647);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("is held by an authorized client and restarts the grace when the client leaves", () => {
    let current = summary({ clients: 1 });
    const { timer, onIdle } = createTimer(() => current);
    timer.reevaluate();
    expect(timer.exitAt).toBeNull();

    vi.advanceTimersByTime(GRACE_MS * 3);
    expect(onIdle).not.toHaveBeenCalled();

    current = summary();
    timer.reevaluate();
    expect(timer.exitAt).toBe(GRACE_MS * 4);
    vi.advanceTimersByTime(GRACE_MS);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("is held by a pending request even without a client socket", () => {
    let current = summary({ pendingRequests: 1 });
    const { timer, onIdle } = createTimer(() => current);
    timer.reevaluate();
    vi.advanceTimersByTime(GRACE_MS * 2);
    expect(onIdle).not.toHaveBeenCalled();

    current = summary();
    timer.reevaluate();
    vi.advanceTimersByTime(GRACE_MS);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("adds the grace after the latest protected result or pending GM decision expires", () => {
    const expiresAt = 25_000;
    let current = summary({ protectedResults: 1, pendingApprovals: 1, latestExpiresAt: expiresAt });
    const { timer, onIdle } = createTimer(() => current);
    timer.reevaluate();
    expect(timer.exitAt).toBe(expiresAt + GRACE_MS);

    vi.advanceTimersByTime(expiresAt + GRACE_MS - 1);
    expect(onIdle).not.toHaveBeenCalled();
    current = summary();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("re-arms instead of exiting when a hold reappeared by the time it fires", () => {
    let current = summary();
    const { timer, onIdle } = createTimer(() => current);
    timer.reevaluate();

    current = summary({ protectedResults: 1, latestExpiresAt: GRACE_MS + 5_000 });
    vi.advanceTimersByTime(GRACE_MS);
    expect(onIdle).not.toHaveBeenCalled();
    expect(timer.exitAt).toBe(GRACE_MS + 5_000 + GRACE_MS);

    current = summary();
    vi.advanceTimersByTime(5_000 + GRACE_MS);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("keeps the grace after an expired record even when reevaluated between expiry and exit", () => {
    const expiresAt = 25_000;
    let current = summary({ protectedResults: 1, latestExpiresAt: expiresAt });
    const { timer, onIdle } = createTimer(() => current);
    timer.reevaluate();
    expect(timer.exitAt).toBe(expiresAt + GRACE_MS);

    vi.advanceTimersByTime(expiresAt + 1);
    current = summary();
    timer.reevaluate();
    expect(timer.exitAt).toBe(expiresAt + GRACE_MS);
    vi.advanceTimersByTime(GRACE_MS - 2);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("defers the next attempt by the retry delay after a refused idle exit", () => {
    const { timer, onIdle } = createTimer(() => summary());
    timer.reevaluate();
    vi.advanceTimersByTime(GRACE_MS);
    expect(onIdle).toHaveBeenCalledTimes(1);

    timer.retryAfter(3_000);
    expect(timer.exitAt).toBe(GRACE_MS + 3_000);
    timer.reevaluate();
    expect(timer.exitAt).toBe(GRACE_MS + 3_000);
    vi.advanceTimersByTime(2_999);
    expect(onIdle).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledTimes(2);
  });

  it("does not extend the exit time when a non-holding event reevaluates it", () => {
    const { timer } = createTimer(() => summary());
    timer.reevaluate();
    vi.advanceTimersByTime(4_000);
    timer.reevaluate();
    expect(timer.exitAt).toBe(GRACE_MS);
  });

  it("stops scheduling after dispose", () => {
    const { timer, onIdle } = createTimer(() => summary());
    timer.reevaluate();
    timer.dispose();
    vi.advanceTimersByTime(GRACE_MS * 2);
    expect(onIdle).not.toHaveBeenCalled();
    expect(timer.exitAt).toBeNull();
    timer.reevaluate();
    expect(timer.exitAt).toBeNull();
  });

  it("treats only the four user kinds as holds", () => {
    expect(holdsAreEmpty(summary())).toBe(true);
    expect(holdsAreEmpty(summary({ latestExpiresAt: 5 }))).toBe(true);
    for (const key of ["clients", "pendingRequests", "pendingApprovals", "protectedResults"] as const) {
      expect(holdsAreEmpty(summary({ [key]: 1 })), key).toBe(false);
    }
  });
});
