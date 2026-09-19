export interface HoldSummary {
  clients: number;
  pendingRequests: number;
  pendingApprovals: number;
  protectedResults: number;
  latestExpiresAt: number | null;
}

export interface IdleTimerOptions {
  graceMs: number;
  holds: () => HoldSummary;
  onIdle: () => void;
  now?: () => number;
  setTimer?: (callback: () => void, delayMs: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export function holdsAreEmpty(summary: HoldSummary) {
  return (
    summary.clients === 0 &&
    summary.pendingRequests === 0 &&
    summary.pendingApprovals === 0 &&
    summary.protectedResults === 0
  );
}

function hasLiveUsers(summary: HoldSummary) {
  return summary.clients > 0 || summary.pendingRequests > 0 || summary.pendingApprovals > 0;
}

export class IdleTimer {
  graceMs: number;
  private readonly holds: () => HoldSummary;
  private readonly onIdle: () => void;
  private readonly now: () => number;
  private readonly setTimer: (callback: () => void, delayMs: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private idleSince: number | null;
  private holdUntil: number | null;
  private notBefore: number | null;
  private handle: unknown;
  private targetAt: number | null;
  private disposed: boolean;

  constructor({
    graceMs,
    holds,
    onIdle,
    now = () => Date.now(),
    setTimer = (callback, delayMs) => setTimeout(callback, delayMs),
    clearTimer = (handle) => clearTimeout(handle as NodeJS.Timeout)
  }: IdleTimerOptions) {
    this.graceMs = graceMs;
    this.holds = holds;
    this.onIdle = onIdle;
    this.now = now;
    this.setTimer = setTimer;
    this.clearTimer = clearTimer;
    this.idleSince = null;
    this.holdUntil = null;
    this.notBefore = null;
    this.handle = null;
    this.targetAt = null;
    this.disposed = false;
  }

  get exitAt(): number | null {
    return this.targetAt;
  }

  reevaluate() {
    if (this.disposed) return;
    const summary = this.holds();
    const now = this.now();

    if (hasLiveUsers(summary)) {
      this.idleSince = null;
      this.holdUntil = null;
      this.notBefore = null;
      this.disarm();
      return;
    }

    if (this.idleSince === null) {
      this.idleSince = now;
    }

    // The release time only moves later, or a reevaluation after the last expiry would exit at once.
    this.holdUntil = Math.max(this.holdUntil ?? this.idleSince, this.idleSince, summary.latestExpiresAt ?? 0);
    const targetAt = Math.max(this.holdUntil + this.graceMs, this.notBefore ?? 0);
    if (this.handle !== null && this.targetAt === targetAt) return;

    this.disarm();
    this.targetAt = targetAt;
    this.handle = this.setTimer(() => this.fire(), Math.min(2_147_483_647, Math.max(0, targetAt - now)));
  }

  retryAfter(delayMs: number) {
    if (this.disposed) return;
    this.notBefore = this.now() + delayMs;
    this.reevaluate();
  }

  dispose() {
    this.disposed = true;
    this.disarm();
  }

  private disarm() {
    if (this.handle !== null) {
      this.clearTimer(this.handle);
      this.handle = null;
    }
    this.targetAt = null;
  }

  private fire() {
    this.handle = null;
    if (this.disposed) return;
    const summary = this.holds();
    if (holdsAreEmpty(summary) && this.targetAt !== null && this.now() >= this.targetAt) {
      this.targetAt = null;
      this.onIdle();
      return;
    }
    this.targetAt = null;
    this.reevaluate();
  }
}
