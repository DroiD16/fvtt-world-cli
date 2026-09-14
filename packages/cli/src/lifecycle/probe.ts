import {
  ERROR_CODES,
  MESSAGE_TYPES,
  PROTOCOL_VERSION,
  createClientHello,
  parseBridgeMessage
} from "@fvtt-world-cli/protocol";
import WebSocket from "ws";

import { normalizeIncomingData } from "../transport-util.js";

export const DAEMON_PROBE_TIMEOUT_MS = 3_000;

export type DaemonProbe =
  | { status: "ready"; protocolVersion: string }
  | { status: "absent"; message: string }
  | { status: "stopping"; instanceId: string | null; stopReason: string | null }
  | { status: "mismatch"; code: "DAEMON_VERSION_MISMATCH"; actualVersion: string | null; message: string }
  | { status: "unauthorized"; code: "UNAUTHORIZED"; message: string }
  | { status: "occupied"; code: "DAEMON_PORT_OCCUPIED"; message: string };

export interface DaemonProbeOptions {
  daemonUrl: string;
  deviceCredential: string;
  timeoutMs?: number;
}

function occupied(message: string): DaemonProbe {
  return {
    status: "occupied",
    code: ERROR_CODES.DAEMON_PORT_OCCUPIED,
    message: `The daemon address is in use by a program that does not speak the fvtt-world-cli client handshake (${message})`
  };
}

function classifyAck(frame: Record<string, unknown>): DaemonProbe {
  const error = (frame.error ?? {}) as { code?: string; message?: string; details?: Record<string, unknown> };
  const remoteVersion = typeof frame.protocolVersion === "string" ? frame.protocolVersion : null;
  if (frame.ok === true) {
    return remoteVersion === PROTOCOL_VERSION
      ? { status: "ready", protocolVersion: remoteVersion }
      : {
          status: "mismatch",
          code: ERROR_CODES.DAEMON_VERSION_MISMATCH,
          actualVersion: remoteVersion,
          message: `The running daemon speaks protocol ${remoteVersion ?? "unknown"}, this client speaks ${PROTOCOL_VERSION}`
        };
  }
  if (
    error.code === ERROR_CODES.UNSUPPORTED_PROTOCOL_VERSION ||
    (remoteVersion !== null && remoteVersion !== PROTOCOL_VERSION)
  ) {
    return {
      status: "mismatch",
      code: ERROR_CODES.DAEMON_VERSION_MISMATCH,
      actualVersion: remoteVersion,
      message: `The running daemon speaks protocol ${remoteVersion ?? "unknown"}, this client speaks ${PROTOCOL_VERSION}`
    };
  }
  if (error.code === ERROR_CODES.UNAUTHORIZED) {
    return {
      status: "unauthorized",
      code: ERROR_CODES.UNAUTHORIZED,
      message:
        "The running daemon rejected this client's credential; it was started from a different configuration"
    };
  }
  if (error.code === ERROR_CODES.DAEMON_UNAVAILABLE && error.details?.reason === "stopping") {
    return {
      status: "stopping",
      instanceId: typeof error.details.instanceId === "string" ? error.details.instanceId : null,
      stopReason: typeof error.details.stopReason === "string" ? error.details.stopReason : null
    };
  }
  return occupied(`handshake rejected with ${error.code ?? "an unknown error"}`);
}

export function probeDaemon({
  daemonUrl,
  deviceCredential,
  timeoutMs = DAEMON_PROBE_TIMEOUT_MS
}: DaemonProbeOptions): Promise<DaemonProbe> {
  return new Promise<DaemonProbe>((resolve) => {
    const socket = new WebSocket(daemonUrl, { handshakeTimeout: timeoutMs });
    let settled = false;
    let opened = false;
    const settle = (probe: DaemonProbe) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.removeAllListeners();
      socket.on("error", () => {});
      socket.terminate();
      resolve(probe);
    };
    const timer = setTimeout(() => settle(occupied(`no handshake answer within ${timeoutMs}ms`)), timeoutMs);

    socket.once("open", () => {
      opened = true;
      socket.send(JSON.stringify(createClientHello({ credential: deviceCredential })));
    });
    socket.once("message", (data) => {
      const parsed = parseBridgeMessage(normalizeIncomingData(data));
      if (!parsed.ok || typeof parsed.value !== "object" || parsed.value === null) {
        settle(occupied("the first frame was not JSON"));
        return;
      }
      const frame = parsed.value as Record<string, unknown>;
      if (frame.type !== MESSAGE_TYPES.CLIENT_HELLO_ACK) {
        settle(occupied(`the first frame was ${String(frame.type)}`));
        return;
      }
      settle(classifyAck(frame));
    });
    socket.once("error", (error) => {
      const code = (error as NodeJS.ErrnoException).code;
      if (!opened && code === "ECONNREFUSED") {
        settle({ status: "absent", message: error.message });
        return;
      }
      settle(occupied(error.message));
    });
    socket.once("close", (code, reason) => {
      settle(
        occupied(
          `the connection closed (${code}) before a handshake answer: ${reason.toString() || "no reason"}`
        )
      );
    });
  });
}
