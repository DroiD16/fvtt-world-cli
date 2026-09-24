import {
  APPROVAL_AWAIT_COMMAND,
  APPROVAL_CANCEL_COMMAND,
  DAEMON_STOP_CLOSE_CODE,
  ERROR_CODES,
  MESSAGE_TYPES,
  PROTOCOL_COMPONENTS,
  PROTOCOL_HANDSHAKES,
  PROTOCOL_VERSION,
  getProtocolVersionError,
  parseBridgeMessage,
  parseDaemonStopCloseReason,
  validateTransportMessage
} from "@fvtt-world-cli/protocol";
import type WebSocket from "ws";
import type { RawData } from "ws";

export { APPROVAL_AWAIT_COMMAND, APPROVAL_CANCEL_COMMAND };

export interface ProtocolErrorShape {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface CommandResponseEnvelope {
  protocolVersion: string;
  type: string;
  id: string;
  ok: boolean;
  result?: unknown;
  error?: ProtocolErrorShape;
}

const APPROVAL_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
const MAX_EPOCH_MS = 8_640_000_000_000_000;

export function readApprovalId(value: unknown): string | null {
  return typeof value === "string" && APPROVAL_ID_PATTERN.test(value) ? value : null;
}

export function readPendingApprovalDetails(
  envelope: CommandResponseEnvelope
): { approvalId: string; expiresAt: number } | null {
  if (envelope.ok || envelope.error?.code !== ERROR_CODES.APPROVAL_PENDING) {
    return null;
  }

  const details = envelope.error.details ?? {};
  const approvalId = readApprovalId(details.approvalId);
  const expiresAt = details.expiresAt;
  if (approvalId === null || typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) {
    return null;
  }
  // A deadline outside the Date range still compares as an ordinary number, so a waiter would accept
  // it and only then throw while formatting the deadline it just accepted.
  if (Math.abs(expiresAt) > MAX_EPOCH_MS) {
    return null;
  }

  return { approvalId, expiresAt };
}

export class DaemonTransportError extends Error {
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(code: string, message: string, details?: Record<string, unknown>, options?: ErrorOptions) {
    super(message, options);
    this.name = "DaemonTransportError";
    this.code = code;
    this.details = details;
  }
}

export function abortedError(what: string) {
  return new DaemonTransportError(ERROR_CODES.DAEMON_UNAVAILABLE, `Stopped ${what} on request`, {
    reason: "closed"
  });
}

export function throwIfAborted(signal: AbortSignal | undefined, what: string) {
  if (signal?.aborted) throw abortedError(what);
}

export interface DaemonStopNotice {
  instanceId: string;
  reason: string;
}

export interface DaemonCloseInfo {
  code: number;
  reason: string;
  stop: DaemonStopNotice | null;
}

export function readDaemonCloseInfo(code: number, reason: Buffer | string): DaemonCloseInfo {
  const text = typeof reason === "string" ? reason : reason.toString("utf8");
  return {
    code,
    reason: text,
    stop: code === DAEMON_STOP_CLOSE_CODE ? parseDaemonStopCloseReason(text) : null
  };
}

export function daemonClosedError(closeInfo: DaemonCloseInfo): DaemonTransportError {
  const cause = closeInfo.stop
    ? `the daemon stopped (${closeInfo.stop.reason})`
    : closeInfo.reason || "no reason";
  return new DaemonTransportError(
    ERROR_CODES.DAEMON_UNAVAILABLE,
    `Daemon connection closed (${closeInfo.code}): ${cause}`,
    {
      reason: "closed",
      closeCode: closeInfo.code,
      ...(closeInfo.stop ? { daemonStop: closeInfo.stop } : {})
    }
  );
}

export function normalizeIncomingData(data: RawData) {
  if (typeof data === "string") {
    return data;
  }

  if (data instanceof ArrayBuffer) {
    return new TextDecoder().decode(data);
  }

  if (Array.isArray(data)) {
    return Buffer.concat(data).toString("utf8");
  }

  return data.toString("utf8");
}

export function isCommandResponseEnvelope(
  message: unknown,
  acceptedTypes: readonly string[]
): message is CommandResponseEnvelope {
  return (
    typeof message === "object" &&
    message !== null &&
    acceptedTypes.includes((message as CommandResponseEnvelope).type) &&
    typeof (message as CommandResponseEnvelope).id === "string" &&
    typeof (message as CommandResponseEnvelope).ok === "boolean"
  );
}

export function protocolVersionSkewError(message: unknown): DaemonTransportError | null {
  if (typeof message !== "object" || message === null) {
    return null;
  }

  const frame = message as { type?: unknown; protocolVersion?: unknown };
  if (
    frame.type !== MESSAGE_TYPES.CLIENT_HELLO_ACK ||
    typeof frame.protocolVersion !== "string" ||
    frame.protocolVersion === PROTOCOL_VERSION
  ) {
    return null;
  }

  const error = getProtocolVersionError(frame.protocolVersion, {
    peer: PROTOCOL_COMPONENTS.CLI_DAEMON,
    reporter: PROTOCOL_COMPONENTS.CLI_DAEMON,
    handshake: PROTOCOL_HANDSHAKES.CLI_DAEMON
  });

  return new DaemonTransportError(error.code, error.message, error.details);
}

export function decodeTransportFrame(
  data: RawData
): { ok: true; value: unknown } | { ok: false; error: DaemonTransportError } {
  const parsed = parseBridgeMessage(normalizeIncomingData(data));
  if (!parsed.ok) {
    return {
      ok: false,
      error: new DaemonTransportError(
        ERROR_CODES.INVALID_MESSAGE,
        parsed.error?.message ?? "Daemon returned invalid JSON",
        { reason: "invalid_json" }
      )
    };
  }

  const skew = protocolVersionSkewError(parsed.value);
  if (skew) {
    return { ok: false, error: skew };
  }

  const validation = validateTransportMessage(parsed.value);
  if (!validation.ok) {
    return {
      ok: false,
      error: new DaemonTransportError(
        ERROR_CODES.INVALID_MESSAGE,
        "Daemon returned an invalid transport message",
        { reason: "invalid_message", errors: validation.errors }
      )
    };
  }

  return { ok: true, value: parsed.value };
}

export function sendJson(socket: WebSocket, payload: unknown) {
  if (socket.readyState !== socket.OPEN) {
    return;
  }

  socket.send(JSON.stringify(payload));
}
