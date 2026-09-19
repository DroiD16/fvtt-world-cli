export interface DeadlineOptions {
  now?: () => number;
}

export interface Deadline {
  readonly at: number;
  remainingMs(): number;
  expired(): boolean;
  clamp(ms: number): number;
}

export function createDeadline(totalMs: number, { now = () => Date.now() }: DeadlineOptions = {}): Deadline {
  const at = now() + totalMs;
  return {
    at,
    remainingMs: () => Math.max(0, at - now()),
    expired: () => now() >= at,
    clamp: (ms: number) => Math.max(1, Math.min(ms, Math.max(0, at - now())))
  };
}

export function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      resolve();
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
