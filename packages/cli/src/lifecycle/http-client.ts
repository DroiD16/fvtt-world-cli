import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

import {
  DAEMON_HTTP_ROUTES,
  ERROR_CODES,
  validateDaemonHttpError,
  validateDaemonInfo,
  validateDaemonShutdownAccepted
} from "@fvtt-world-cli/protocol";

import { abortedError, DaemonTransportError } from "../transport-util.js";
import type { Deadline } from "./deadline.js";

export const DAEMON_HTTP_TIMEOUT_MS = 5_000;
const RESPONSE_MAX_BYTES = 64 * 1024;

export interface DaemonBridgeVersionRefusal {
  at: string;
  expectedVersion: string;
  actualVersion: string;
  staleComponent: "module" | "cli-daemon" | "unknown";
}

export interface DaemonInfo {
  productVersion: string;
  protocolVersion: string;
  managed: boolean;
  instanceId: string;
  pid: number;
  startedAt: string;
  uptimeMs: number;
  daemonUrl: string;
  state: "running" | "stopping";
  stopReason?: "explicit" | "replacement" | "idle";
  clients: { authorized: number };
  bridge: {
    connected: boolean;
    worldId: string | null;
    worldTitle: string | null;
    versionRefusal?: DaemonBridgeVersionRefusal;
  };
  requests: { pending: number };
  approvals: { pending: number };
  protectedResults: { count: number; latestExpiresAt: string | null };
  idle: { graceMs: number | null; exitAt: string | null };
}

export interface DaemonShutdownAccepted {
  status: "stopping";
  instanceId: string;
}

export interface DaemonControlOptions {
  daemonUrl: string;
  deviceCredential: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export function boundedControl(control: DaemonControlOptions, deadline: Deadline): DaemonControlOptions {
  return { ...control, timeoutMs: deadline.clamp(control.timeoutMs ?? DAEMON_HTTP_TIMEOUT_MS) };
}

export function daemonControlBaseUrl(daemonUrl: string) {
  const url = new URL(daemonUrl);
  const protocol = url.protocol === "wss:" ? "https:" : "http:";
  return `${protocol}//${url.host}`;
}

interface HttpOutcome {
  status: number;
  body: string;
}

function performRequest(
  target: URL,
  {
    method,
    credential,
    body,
    timeoutMs,
    signal
  }: {
    method: string;
    credential: string;
    body?: string;
    timeoutMs: number;
    signal?: AbortSignal | undefined;
  }
): Promise<HttpOutcome> {
  const request = target.protocol === "https:" ? httpsRequest : httpRequest;
  return new Promise<HttpOutcome>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortedError("waiting for the daemon control response"));
      return;
    }
    const payload = body === undefined ? undefined : Buffer.from(body, "utf8");
    const req = request(
      target,
      {
        method,
        headers: {
          authorization: `Bearer ${credential}`,
          accept: "application/json",
          ...(payload ? { "content-type": "application/json", "content-length": payload.length } : {})
        }
      },
      (response) => {
        const chunks: Buffer[] = [];
        let received = 0;
        response.on("data", (chunk: Buffer) => {
          received += chunk.length;
          if (received > RESPONSE_MAX_BYTES) {
            response.destroy();
            reject(
              new DaemonTransportError(ERROR_CODES.INVALID_MESSAGE, "Daemon control response is too large", {
                reason: "unknown_contract",
                httpStatus: response.statusCode ?? 0
              })
            );
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8") });
        });
        response.on("error", (error) => reject(transportFailure(error)));
      }
    );
    const expire = () =>
      req.destroy(
        new DaemonTransportError(
          ERROR_CODES.DAEMON_UNAVAILABLE,
          `Timed out waiting for the daemon control response after ${timeoutMs}ms`,
          { reason: "timeout", timeoutMs }
        )
      );
    // req.setTimeout only watches socket inactivity; the wall-clock timer bounds a trickling listener.
    const wallClock = setTimeout(expire, timeoutMs);
    req.setTimeout(timeoutMs, expire);
    const abort = () => req.destroy(abortedError("waiting for the daemon control response"));
    signal?.addEventListener("abort", abort, { once: true });
    req.on("close", () => {
      clearTimeout(wallClock);
      signal?.removeEventListener("abort", abort);
    });
    req.on("error", (error) => reject(transportFailure(error)));
    if (payload) req.write(payload);
    req.end();
  });
}

function transportFailure(error: unknown): DaemonTransportError {
  if (error instanceof DaemonTransportError) return error;
  const code = (error as NodeJS.ErrnoException)?.code;
  const message = error instanceof Error ? error.message : String(error);
  if (code === "ECONNREFUSED" || code === "ENOENT" || code === "EHOSTUNREACH") {
    return new DaemonTransportError(ERROR_CODES.DAEMON_UNAVAILABLE, message, { reason: "connect_error" });
  }
  return new DaemonTransportError(ERROR_CODES.DAEMON_UNAVAILABLE, message, { reason: "closed" });
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

function unknownContract(status: number, note: string): DaemonTransportError {
  return new DaemonTransportError(
    ERROR_CODES.INVALID_MESSAGE,
    `The listener at the daemon address did not answer with the daemon control contract (${note}); it may be an older fvtt-world-cli daemon without HTTP control routes or an unrelated program`,
    { reason: "unknown_contract", httpStatus: status }
  );
}

function decode<T>(
  outcome: HttpOutcome,
  successStatus: number,
  validate: (value: unknown) => { ok: boolean; errors: string[] }
): T {
  const parsed = parseJson(outcome.body);
  if (outcome.status === successStatus) {
    const validation = validate(parsed);
    if (!validation.ok) {
      throw new DaemonTransportError(
        ERROR_CODES.INVALID_MESSAGE,
        "Daemon control response has an unexpected shape",
        {
          reason: "invalid_message",
          httpStatus: outcome.status,
          errors: validation.errors
        }
      );
    }
    return parsed as T;
  }
  if (parsed !== undefined && validateDaemonHttpError(parsed).ok) {
    const { error } = parsed as {
      error: { code: string; message: string; details?: Record<string, unknown> };
    };
    throw new DaemonTransportError(error.code, error.message, {
      ...(error.details ?? {}),
      httpStatus: outcome.status
    });
  }
  throw unknownContract(outcome.status, `HTTP ${outcome.status}`);
}

export async function readDaemonInfo({
  daemonUrl,
  deviceCredential,
  timeoutMs = DAEMON_HTTP_TIMEOUT_MS,
  signal
}: DaemonControlOptions): Promise<DaemonInfo> {
  const target = new URL(DAEMON_HTTP_ROUTES.INFO, daemonControlBaseUrl(daemonUrl));
  const outcome = await performRequest(target, {
    method: "GET",
    credential: deviceCredential,
    timeoutMs,
    signal
  });
  return decode<DaemonInfo>(outcome, 200, validateDaemonInfo);
}

export async function requestDaemonShutdown({
  daemonUrl,
  deviceCredential,
  instanceId,
  mode,
  timeoutMs = DAEMON_HTTP_TIMEOUT_MS
}: DaemonControlOptions & {
  instanceId: string;
  mode: "ifIdle" | "explicit";
}): Promise<DaemonShutdownAccepted> {
  const target = new URL(DAEMON_HTTP_ROUTES.SHUTDOWN, daemonControlBaseUrl(daemonUrl));
  const outcome = await performRequest(target, {
    method: "POST",
    credential: deviceCredential,
    body: JSON.stringify({ instanceId, mode }),
    timeoutMs
  });
  return decode<DaemonShutdownAccepted>(outcome, 202, validateDaemonShutdownAccepted);
}
