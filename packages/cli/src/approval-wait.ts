import { APPROVAL_AWAIT_PARK_CAP_MS, ERROR_CODES, MESSAGE_TYPES } from "@fvtt-world-cli/protocol";

import { DEFAULT_CLIENT_TIMEOUT_MS } from "./bridge/session-store.js";
import { abortableSleep } from "./lifecycle/deadline.js";
import { localErrorEnvelope, toTransportErrorEnvelope } from "./envelopes.js";
import { AWAIT_EMPTY_POLL_DELAY_MS, AWAIT_FLOOR_MARGIN_MS } from "./park-polling.js";
import {
  APPROVAL_AWAIT_COMMAND,
  APPROVAL_CANCEL_COMMAND,
  isCommandResponseEnvelope,
  readPendingApprovalDetails,
  type CommandResponseEnvelope
} from "./transport-util.js";

export const APPROVAL_AWAIT_CLIENT_TIMEOUT_FLOOR_MS = APPROVAL_AWAIT_PARK_CAP_MS + AWAIT_FLOOR_MARGIN_MS;
export const APPROVAL_EMPTY_POLL_DELAY_MS = AWAIT_EMPTY_POLL_DELAY_MS;
const APPROVAL_RETRY_BASE_DELAY_MS = 500;
const APPROVAL_RETRY_MAX_DELAY_MS = 5_000;
export const APPROVAL_RETRY_MARGIN_MS = 30_000;

const TRANSIENT_TRANSPORT_CODES: ReadonlySet<string> = new Set([
  ERROR_CODES.DAEMON_UNAVAILABLE,
  ERROR_CODES.BRIDGE_NOT_READY,
  ERROR_CODES.BRIDGE_DISCONNECTED,
  ERROR_CODES.BRIDGE_TIMEOUT
]);

export interface ApprovalSendRequest {
  command: string;
  params: Record<string, unknown>;
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface ApprovalSignalScope {
  on(signal: "SIGINT", listener: () => void): unknown;
  off(signal: "SIGINT", listener: () => void): unknown;
}

export interface PendingApproval {
  approvalId: string;
  expiresAt: number;
  command: string;
}

export interface ApprovalWaitCoreOptions {
  pendingResponse: CommandResponseEnvelope;
  send: (request: ApprovalSendRequest) => Promise<CommandResponseEnvelope>;
  timeoutMs?: number;
  reconnect?: (signal: AbortSignal) => Promise<void>;
  now?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

export interface ApprovalPollOptions {
  deadlineAt?: number;
  signal?: AbortSignal;
  once?: boolean;
}

export type ApprovalOutcome = "approved" | "denied" | "timeout" | "cancelled";

export type ApprovalPollResult =
  | SettledStep
  | { kind: "pending"; pending: PendingApproval }
  | { kind: "unconfirmed"; envelope: CommandResponseEnvelope };

export interface ApprovalWait {
  pending: PendingApproval;
  poll(options?: ApprovalPollOptions): Promise<ApprovalPollResult>;
  cancel(): Promise<SettledStep>;
}

export interface ApprovalWaitOptions extends ApprovalWaitCoreOptions {
  stderr: { write(chunk: string): void };
  onCancelRequested?: () => void;
  signalScope?: ApprovalSignalScope;
}

type WaitStep =
  | { kind: "settled"; envelope: CommandResponseEnvelope; outcome?: ApprovalOutcome }
  | { kind: "pending" }
  | { kind: "transport"; envelope: CommandResponseEnvelope; connectionLost: boolean };

type SettledStep = Extract<WaitStep, { kind: "settled" }>;

const TERMINAL_OUTCOMES: ReadonlySet<string> = new Set(["denied", "timeout", "cancelled"]);

export function readPendingApproval(response: CommandResponseEnvelope): PendingApproval | null {
  const details = readPendingApprovalDetails(response);
  if (!details) {
    return null;
  }

  const command = response.error?.details?.command;
  return { ...details, command: typeof command === "string" ? command : "unknown" };
}

function describeTransportFailure(envelope: CommandResponseEnvelope): string {
  return `${envelope.error?.code ?? ERROR_CODES.INTERNAL_ERROR}: ${envelope.error?.message ?? "unknown error"}`;
}

function linkAbort(source: AbortSignal | undefined, target: AbortController) {
  if (!source) {
    return () => {};
  }
  if (source.aborted) {
    target.abort();
    return () => {};
  }
  const forward = () => target.abort();
  source.addEventListener("abort", forward, { once: true });
  return () => source.removeEventListener("abort", forward);
}

export function createApprovalWait({
  pendingResponse,
  send,
  timeoutMs,
  reconnect,
  now = () => Date.now(),
  sleep = abortableSleep
}: ApprovalWaitCoreOptions): ApprovalWait | null {
  const pendingApproval = readPendingApproval(pendingResponse);
  if (!pendingApproval) {
    return null;
  }

  const pending: PendingApproval = pendingApproval;
  const { approvalId, expiresAt, command } = pending;
  const responseId = pendingResponse.id;
  const pollTimeoutMs = Math.max(timeoutMs ?? 0, APPROVAL_AWAIT_CLIENT_TIMEOUT_FLOOR_MS);
  const cancelTimeoutMs = timeoutMs ?? DEFAULT_CLIENT_TIMEOUT_MS;

  function terminal(code: string, message: string, details: Record<string, unknown>) {
    return { ...localErrorEnvelope(code, message, details), id: responseId };
  }

  function indeterminate(message: string, details: Record<string, unknown>) {
    return terminal(
      ERROR_CODES.APPROVAL_UNKNOWN,
      `${message} The outcome is indeterminate: command ${command} may never have started, may be running ` +
        "now, or may have completed and changed the world. Read the documents it would have written before " +
        "anything else, report what you found, and if you decide to send it again, send it under a fresh " +
        "idempotency key.",
      { approvalId, command, ...details }
    );
  }

  function lostPoll(failure: CommandResponseEnvelope): ApprovalPollResult {
    return {
      kind: "unconfirmed",
      envelope: indeterminate("The approval result could not be retrieved after the retry window.", {
        pollError: failure.error?.code,
        indeterminate: true
      })
    };
  }

  function outcomeEnvelope(outcome: string): CommandResponseEnvelope {
    if (outcome === "denied") {
      return terminal(
        ERROR_CODES.APPROVAL_DENIED,
        `The GM of this bridge denied command ${command}. It never ran and no world state changed: a denial ` +
          "is decided before execution starts, so nothing was partially applied. The verdict is terminal for " +
          "this invocation and is not a transient failure to retry in a loop. Report the denial to the user; " +
          "sending the same command again only makes sense once that human decision changes.",
        { approvalId, command }
      );
    }

    if (outcome === "timeout") {
      return terminal(
        ERROR_CODES.APPROVAL_TIMEOUT,
        `The approval for command ${command} expired before a GM decided it. It never ran and no world state ` +
          "changed: the expiry is decided before execution starts. The verdict is terminal for this " +
          "invocation. Before sending the command again, check that a GM is present at the Foundry client " +
          "holding this bridge and able to answer its approval window, and tell the user the decision is " +
          "waiting on them.",
        { approvalId, command }
      );
    }

    if (outcome === "cancelled") {
      return terminal(
        ERROR_CODES.APPROVAL_CANCELLED,
        `The approval for command ${command} was cancelled before the GM decided it. The cancellation won the ` +
          "decision, so the command never ran and no world state changed. The verdict is terminal for this " +
          "invocation, and sending the command again is safe: it asks the GM for a new approval.",
        { approvalId, command }
      );
    }

    return indeterminate(
      `The GM client reported an approval outcome this CLI does not understand (${outcome}).`,
      { outcome }
    );
  }

  function readAwaitResult(result: unknown): WaitStep {
    const report = (result ?? {}) as { status?: unknown; outcome?: unknown; response?: unknown };
    if (report.status === "pending") {
      return { kind: "pending" };
    }

    if (report.status !== "resolved") {
      return {
        kind: "settled",
        envelope: indeterminate("The GM client reported an approval status this CLI does not understand.", {
          status: typeof report.status === "string" ? report.status : null
        })
      };
    }

    if (report.outcome !== "approved") {
      const outcome = String(report.outcome);
      return {
        kind: "settled",
        envelope: outcomeEnvelope(outcome),
        ...(TERMINAL_OUTCOMES.has(outcome) ? { outcome: outcome as ApprovalOutcome } : {})
      };
    }

    if (!isCommandResponseEnvelope(report.response, [MESSAGE_TYPES.COMMAND_RESPONSE])) {
      return {
        kind: "settled",
        envelope: indeterminate("The GM allowed the command, but its response was not delivered.", {
          outcome: "approved"
        }),
        outcome: "approved"
      };
    }

    return { kind: "settled", envelope: report.response, outcome: "approved" };
  }

  async function pollOnce(
    signal?: AbortSignal,
    waitMs = APPROVAL_AWAIT_PARK_CAP_MS,
    requestTimeoutMs = pollTimeoutMs
  ): Promise<WaitStep> {
    let response: CommandResponseEnvelope;
    try {
      response = await send({
        command: APPROVAL_AWAIT_COMMAND,
        params: { approvalId, waitMs },
        timeoutMs: requestTimeoutMs,
        ...(signal ? { signal } : {})
      });
    } catch (error) {
      return { kind: "transport", envelope: toTransportErrorEnvelope(error), connectionLost: true };
    }

    if (response.ok) {
      return readAwaitResult(response.result);
    }

    if (TRANSIENT_TRANSPORT_CODES.has(response.error?.code ?? "")) {
      return { kind: "transport", envelope: response, connectionLost: false };
    }

    return { kind: "settled", envelope: response };
  }

  async function cancel(): Promise<SettledStep> {
    let response: CommandResponseEnvelope;
    try {
      response = await send({
        command: APPROVAL_CANCEL_COMMAND,
        params: { approvalId },
        timeoutMs: cancelTimeoutMs
      });
    } catch (error) {
      return {
        kind: "settled",
        envelope: indeterminate(
          `Cancellation of command ${command} could not be confirmed: the GM client could not be reached ` +
            `(${describeTransportFailure(toTransportErrorEnvelope(error))}).`,
          { cancellation: "unconfirmed" }
        )
      };
    }

    if (!response.ok) {
      return {
        kind: "settled",
        envelope: indeterminate(
          `Cancellation of command ${command} could not be confirmed: the cancellation request itself failed ` +
            `(${describeTransportFailure(response)}).`,
          { cancellation: "unconfirmed" }
        )
      };
    }

    const status = (response.result as { status?: unknown } | undefined)?.status;
    if (status === "cancelled") {
      return { kind: "settled", envelope: outcomeEnvelope("cancelled"), outcome: "cancelled" };
    }

    if (status === "resolved") {
      const settled = await pollOnce(undefined, 0);
      if (settled.kind === "settled") {
        return settled;
      }
    }

    return {
      kind: "settled",
      envelope: indeterminate(
        `Cancellation of command ${command} could not be confirmed: the GM client answered ` +
          `"${String(status)}", so the decision had already left the cancellable state.`,
        { cancellation: "unconfirmed", status: typeof status === "string" ? status : null }
      )
    };
  }

  async function poll({
    deadlineAt = Infinity,
    signal,
    once = false
  }: ApprovalPollOptions = {}): Promise<ApprovalPollResult> {
    let pollAbort: AbortController | null = null;
    let unlink = () => {};

    const stillPending: ApprovalPollResult = { kind: "pending", pending };
    const interrupted = () => Boolean(signal?.aborted) || now() >= deadlineAt;

    const remaining = () => deadlineAt - now();

    const untilInterrupted = async <T>(work: Promise<T>): Promise<T | "interrupted"> => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      let onAbort = () => {};
      const interruption = new Promise<"interrupted">((resolve) => {
        const budget = remaining();
        if (Number.isFinite(budget)) {
          timer = setTimeout(() => resolve("interrupted"), Math.max(0, Math.ceil(budget)));
        }
        onAbort = () => resolve("interrupted");
        signal?.addEventListener("abort", onAbort, { once: true });
      });
      try {
        return await Promise.race([work, interruption]);
      } finally {
        if (timer !== null) clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    };

    const interruptible = async (work: (scope: AbortSignal) => Promise<unknown>) => {
      const scope = new AbortController();
      const unlinkScope = linkAbort(signal, scope);
      try {
        return await untilInterrupted(work(scope.signal));
      } finally {
        scope.abort();
        unlinkScope();
      }
    };

    const boundedSleep = async (ms: number) => {
      const budget = Number.isFinite(remaining()) ? Math.min(ms, Math.ceil(remaining())) : ms;
      if (budget <= 0 || signal?.aborted) return;
      await interruptible((scope) => sleep(budget, scope));
    };

    try {
      let retryDelayMs = APPROVAL_RETRY_BASE_DELAY_MS;

      for (;;) {
        if (interrupted()) {
          return stillPending;
        }

        pollAbort = new AbortController();
        unlink = linkAbort(signal, pollAbort);
        const remainingMs = remaining();
        const waitMs = once
          ? 0
          : Math.min(
              APPROVAL_AWAIT_PARK_CAP_MS,
              Math.max(0, Math.floor(remainingMs) - AWAIT_FLOOR_MARGIN_MS)
            );
        const requestTimeoutMs = Number.isFinite(remainingMs)
          ? Math.min(pollTimeoutMs, Math.max(1, Math.ceil(remainingMs)))
          : pollTimeoutMs;
        const step = await pollOnce(pollAbort.signal, waitMs, requestTimeoutMs);
        unlink();
        pollAbort = null;

        if (step.kind === "settled") {
          return step;
        }
        if (step.kind === "transport" && !interrupted() && now() > expiresAt + APPROVAL_RETRY_MARGIN_MS)
          return lostPoll(step.envelope);
        if (once) {
          return stillPending;
        }

        if (step.kind === "pending") {
          retryDelayMs = APPROVAL_RETRY_BASE_DELAY_MS;
          if (interrupted()) {
            return stillPending;
          }
          await boundedSleep(APPROVAL_EMPTY_POLL_DELAY_MS);
          continue;
        }

        if (interrupted()) {
          return stillPending;
        }

        await boundedSleep(retryDelayMs);
        retryDelayMs = Math.min(retryDelayMs * 2, APPROVAL_RETRY_MAX_DELAY_MS);

        if (interrupted()) {
          return stillPending;
        }

        if (reconnect && step.connectionLost) {
          let failure: unknown = null;
          const outcome = await interruptible((scope) =>
            reconnect(scope).catch((error: unknown) => {
              failure = error;
            })
          );
          if (outcome === "interrupted") {
            return stillPending;
          }
          if (failure !== null && now() > expiresAt + APPROVAL_RETRY_MARGIN_MS) {
            return lostPoll(toTransportErrorEnvelope(failure));
          }
        }
      }
    } finally {
      unlink();
      pollAbort?.abort();
    }
  }

  return { pending, poll, cancel };
}

export async function awaitApprovalOutcome({
  pendingResponse,
  send,
  stderr,
  timeoutMs,
  reconnect,
  onCancelRequested,
  signalScope = process,
  now,
  sleep
}: ApprovalWaitOptions): Promise<CommandResponseEnvelope> {
  const createdWait = createApprovalWait({
    pendingResponse,
    send,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
    ...(reconnect ? { reconnect } : {}),
    ...(now ? { now } : {}),
    ...(sleep ? { sleep } : {})
  });
  if (!createdWait) {
    return pendingResponse;
  }
  const wait: ApprovalWait = createdWait;

  const { command, expiresAt } = wait.pending;

  stderr.write(
    `Waiting for GM approval in Foundry (command ${command}, expires ${new Date(expiresAt).toISOString()}). ` +
      "Press Ctrl+C to request cancellation.\n"
  );

  let settleCancellation: (step: SettledStep) => void = () => {};
  const cancellation = new Promise<SettledStep>((resolve) => {
    settleCancellation = resolve;
  });
  let cancelling = false;
  const pollAbort = new AbortController();

  // The listener goes as the first signal arrives: a still-registered one swallows the next Ctrl+C.
  function onSignal() {
    signalScope.off("SIGINT", onSignal);
    if (cancelling) {
      return;
    }
    cancelling = true;
    onCancelRequested?.();
    void wait.cancel().then(settleCancellation);
    pollAbort.abort();
  }

  signalScope.on("SIGINT", onSignal);

  try {
    const outcome = await Promise.race([wait.poll({ signal: pollAbort.signal }), cancellation]);
    if (outcome.kind !== "pending") {
      return outcome.envelope;
    }
    return (await cancellation).envelope;
  } finally {
    pollAbort.abort();
    signalScope.off("SIGINT", onSignal);
  }
}
