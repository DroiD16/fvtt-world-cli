import { ERROR_CODES } from "@fvtt-world-cli/protocol";

import { DaemonTransportError } from "../transport-util.js";
import { abortableSleep, createDeadline, type Deadline } from "./deadline.js";
import {
  DAEMON_HTTP_TIMEOUT_MS,
  readDaemonInfo,
  requestDaemonShutdown,
  type DaemonControlOptions,
  type DaemonInfo
} from "./http-client.js";

export const DAEMON_STOP_TIMEOUT_MS = 15_000;
const STOP_POLL_MS = 100;

export interface StopDaemonOptions extends DaemonControlOptions {
  mode?: "ifIdle" | "explicit";
  stopTimeoutMs?: number;
  pollMs?: number;
  signal?: AbortSignal;
  now?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

export interface StopDaemonResult {
  stopped: true;
  instanceId: string;
  reason: "explicit" | "replacement" | "idle";
  pid: number;
  managed: boolean;
  waitedMs: number;
}

export type DaemonLeaveOutcome =
  | { left: true; portReleased: true; replacedBy: null; lastInfo: DaemonInfo | null }
  | { left: true; portReleased: false; replacedBy: string; lastInfo: DaemonInfo };

function isTransport(error: unknown, code: string, reasons?: string[]): error is DaemonTransportError {
  if (!(error instanceof DaemonTransportError) || error.code !== code) return false;
  if (!reasons) return true;
  return reasons.includes(String(error.details?.reason));
}

export function isDaemonAbsent(error: unknown) {
  return isTransport(error, ERROR_CODES.DAEMON_UNAVAILABLE, ["connect_error"]);
}

function isInconclusiveInspection(error: unknown) {
  return (
    isTransport(error, ERROR_CODES.DAEMON_UNAVAILABLE, ["closed", "timeout"]) ||
    isTransport(error, ERROR_CODES.INVALID_MESSAGE) ||
    isTransport(error, ERROR_CODES.UNAUTHORIZED)
  );
}

function abortedError(what: string) {
  return new DaemonTransportError(ERROR_CODES.DAEMON_UNAVAILABLE, `Stopped ${what} on request`, {
    reason: "closed"
  });
}

function boundedControl(control: DaemonControlOptions, deadline: Deadline): DaemonControlOptions {
  return { ...control, timeoutMs: deadline.clamp(control.timeoutMs ?? DAEMON_HTTP_TIMEOUT_MS) };
}

// Only a refused connection proves that the address is free; every other failure keeps the wait going.
export async function waitForDaemonToLeave({
  daemonUrl,
  deviceCredential,
  instanceId,
  deadline,
  pollMs = STOP_POLL_MS,
  timeoutMs,
  signal,
  sleep = abortableSleep
}: DaemonControlOptions & {
  instanceId: string;
  deadline: Deadline;
  pollMs?: number;
  signal?: AbortSignal;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}): Promise<DaemonLeaveOutcome> {
  const requestTimeoutMs = timeoutMs ?? DAEMON_HTTP_TIMEOUT_MS;
  const control = { daemonUrl, deviceCredential };
  let lastInfo: DaemonInfo | null = null;
  let lastFailure: DaemonTransportError | null = null;
  for (;;) {
    if (signal?.aborted) throw abortedError("waiting for the daemon to leave");
    const budgetMs = deadline.clamp(requestTimeoutMs);
    try {
      const info = await readDaemonInfo({ ...control, timeoutMs: budgetMs });
      if (info.instanceId !== instanceId) {
        return { left: true, portReleased: false, replacedBy: info.instanceId, lastInfo: info };
      }
      lastInfo = info;
      lastFailure = null;
    } catch (error) {
      if (isDaemonAbsent(error)) {
        return { left: true, portReleased: true, replacedBy: null, lastInfo };
      }
      if (!isInconclusiveInspection(error)) throw error;
      const cutShortByDeadline =
        budgetMs < requestTimeoutMs && isTransport(error, ERROR_CODES.DAEMON_UNAVAILABLE, ["timeout"]);
      if (!cutShortByDeadline) lastFailure = error as DaemonTransportError;
    }
    if (deadline.expired()) {
      throw new DaemonTransportError(
        ERROR_CODES.DAEMON_STOP_TIMEOUT,
        `Daemon instance ${instanceId}${lastInfo ? ` (pid ${lastInfo.pid})` : ""} was still bound to ${daemonUrl} when the wait ran out; nothing was killed. If the process is hung, end it with your operating system's tools`,
        {
          reason: "stop_timeout",
          instanceId,
          pid: lastInfo?.pid ?? null,
          state: lastInfo?.state ?? null,
          lastInspection: lastFailure
            ? { code: lastFailure.code, ...(lastFailure.details ?? {}) }
            : lastInfo
              ? "answered"
              : "none"
        }
      );
    }
    await sleep(deadline.clamp(pollMs), signal);
  }
}

export async function stopDaemon({
  daemonUrl,
  deviceCredential,
  mode = "explicit",
  timeoutMs,
  stopTimeoutMs = DAEMON_STOP_TIMEOUT_MS,
  pollMs = STOP_POLL_MS,
  signal,
  now = () => Date.now(),
  sleep = abortableSleep
}: StopDaemonOptions): Promise<StopDaemonResult> {
  const control = { daemonUrl, deviceCredential, ...(timeoutMs ? { timeoutMs } : {}) };
  const startedAt = now();
  const deadline = createDeadline(stopTimeoutMs, { now });
  const info = await readDaemonInfo(boundedControl(control, deadline));

  let reason: StopDaemonResult["reason"] =
    info.stopReason ?? (mode === "ifIdle" ? "replacement" : "explicit");
  if (info.state !== "stopping") {
    if (signal?.aborted) throw abortedError("the daemon stop");
    try {
      await requestDaemonShutdown({
        ...boundedControl(control, deadline),
        instanceId: info.instanceId,
        mode
      });
    } catch (error) {
      if (!isTransport(error, ERROR_CODES.DAEMON_UNAVAILABLE, ["timeout", "closed"])) {
        throw error;
      }
      let current: DaemonInfo | null;
      try {
        current = await readDaemonInfo(boundedControl(control, deadline));
      } catch (inspection) {
        if (!isDaemonAbsent(inspection)) throw inspection;
        current = null;
      }
      if (current !== null && current.instanceId !== info.instanceId) {
        throw new DaemonTransportError(
          ERROR_CODES.DAEMON_INSTANCE_CHANGED,
          `The stop request to daemon instance ${info.instanceId} was lost and a different instance ${current.instanceId} now answers at ${daemonUrl}; nothing was requested from the new instance`,
          { reason: "instance_changed", instanceId: info.instanceId, currentInstanceId: current.instanceId }
        );
      }
      if (current !== null && current.state !== "stopping") {
        throw new DaemonTransportError(
          ERROR_CODES.DAEMON_STOP_TIMEOUT,
          `The stop request to daemon instance ${info.instanceId} was lost and the instance is still running; retry the stop or end pid ${current.pid} with your operating system's tools if it is hung`,
          { reason: "request_lost", instanceId: info.instanceId, pid: current.pid }
        );
      }
      if (current !== null) reason = current.stopReason ?? reason;
    }
  }

  const left = await waitForDaemonToLeave({
    ...control,
    instanceId: info.instanceId,
    deadline,
    pollMs,
    signal,
    sleep
  });
  if (!left.portReleased) {
    throw new DaemonTransportError(
      ERROR_CODES.DAEMON_INSTANCE_CHANGED,
      `Daemon instance ${info.instanceId} left, but a different instance ${left.replacedBy} now answers at ${daemonUrl}; the address was not released and nothing was requested from the new instance`,
      { reason: "instance_changed", instanceId: info.instanceId, currentInstanceId: left.replacedBy }
    );
  }
  return {
    stopped: true,
    instanceId: info.instanceId,
    reason,
    pid: info.pid,
    managed: info.managed,
    waitedMs: Math.max(0, now() - startedAt)
  };
}
