import { ERROR_CODES } from "@fvtt-world-cli/protocol";

import { DaemonTransportError } from "../transport-util.js";
import {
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
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export interface StopDaemonResult {
  stopped: true;
  instanceId: string;
  reason: "explicit" | "replacement" | "idle";
  pid: number;
  managed: boolean;
  waitedMs: number;
  portReleased: boolean;
  replacedBy: string | null;
}

function isTransport(error: unknown, code: string, reasons?: string[]): error is DaemonTransportError {
  if (!(error instanceof DaemonTransportError) || error.code !== code) return false;
  if (!reasons) return true;
  return reasons.includes(String(error.details?.reason));
}

export function isDaemonAbsent(error: unknown) {
  return isTransport(error, ERROR_CODES.DAEMON_UNAVAILABLE, ["connect_error"]);
}

function isConnectionReset(error: unknown) {
  return isTransport(error, ERROR_CODES.DAEMON_UNAVAILABLE, ["closed"]);
}

async function readInfoOrAbsent(options: DaemonControlOptions): Promise<DaemonInfo | null> {
  try {
    return await readDaemonInfo(options);
  } catch (error) {
    if (isDaemonAbsent(error)) return null;
    throw error;
  }
}

export async function waitForDaemonToLeave({
  daemonUrl,
  deviceCredential,
  instanceId,
  deadlineAt,
  pollMs = STOP_POLL_MS,
  timeoutMs,
  now = () => Date.now(),
  sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
}: DaemonControlOptions & {
  instanceId: string;
  deadlineAt: number;
  pollMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}): Promise<{ portReleased: boolean; replacedBy: string | null; lastInfo: DaemonInfo | null }> {
  let lastInfo: DaemonInfo | null = null;
  const startedAt = now();
  for (;;) {
    let info: DaemonInfo | null;
    try {
      info = await readInfoOrAbsent({ daemonUrl, deviceCredential, ...(timeoutMs ? { timeoutMs } : {}) });
    } catch (error) {
      if (
        isConnectionReset(error) ||
        isTransport(error, ERROR_CODES.INVALID_MESSAGE) ||
        isTransport(error, ERROR_CODES.UNAUTHORIZED)
      ) {
        info = lastInfo;
      } else {
        throw error;
      }
    }
    if (info === null) {
      return { portReleased: true, replacedBy: null, lastInfo };
    }
    if (info.instanceId !== instanceId) {
      return { portReleased: false, replacedBy: info.instanceId, lastInfo: info };
    }
    lastInfo = info;
    if (now() >= deadlineAt) {
      throw new DaemonTransportError(
        ERROR_CODES.DAEMON_STOP_TIMEOUT,
        `Daemon instance ${instanceId} (pid ${info.pid}) accepted the stop but was still serving ${info.daemonUrl} after ${Math.round(now() - startedAt)}ms; nothing was killed. If the process is hung, end it with your operating system's tools`,
        { reason: "stop_timeout", instanceId, pid: info.pid, state: info.state }
      );
    }
    await sleep(pollMs);
  }
}

export async function stopDaemon({
  daemonUrl,
  deviceCredential,
  mode = "explicit",
  timeoutMs,
  stopTimeoutMs = DAEMON_STOP_TIMEOUT_MS,
  pollMs = STOP_POLL_MS,
  now = () => Date.now(),
  sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
}: StopDaemonOptions): Promise<StopDaemonResult> {
  const control = { daemonUrl, deviceCredential, ...(timeoutMs ? { timeoutMs } : {}) };
  const startedAt = now();
  const info = await readDaemonInfo(control);
  const deadlineAt = startedAt + stopTimeoutMs;

  let reason: StopDaemonResult["reason"] =
    info.stopReason ?? (mode === "ifIdle" ? "replacement" : "explicit");
  if (info.state !== "stopping") {
    try {
      await requestDaemonShutdown({ ...control, instanceId: info.instanceId, mode });
    } catch (error) {
      if (!isTransport(error, ERROR_CODES.DAEMON_UNAVAILABLE, ["timeout", "closed"])) {
        throw error;
      }
      const current = await readInfoOrAbsent(control);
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
    deadlineAt,
    pollMs,
    now,
    sleep
  });
  return {
    stopped: true,
    instanceId: info.instanceId,
    reason,
    pid: info.pid,
    managed: info.managed,
    waitedMs: Math.max(0, now() - startedAt),
    portReleased: left.portReleased,
    replacedBy: left.replacedBy
  };
}
