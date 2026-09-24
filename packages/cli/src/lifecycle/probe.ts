import { ERROR_CODES, PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";

import { connectDaemonClient } from "../client/send-command.js";
import { DaemonTransportError } from "../transport-util.js";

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

function readString(value: unknown) {
  return typeof value === "string" ? value : null;
}

function classifyHandshakeFailure(error: unknown): DaemonProbe {
  if (!(error instanceof DaemonTransportError)) {
    return occupied(error instanceof Error ? error.message : String(error));
  }
  const details = error.details ?? {};
  if (error.code === ERROR_CODES.UNSUPPORTED_PROTOCOL_VERSION) {
    const actualVersion = readString(details.actualVersion);
    return {
      status: "mismatch",
      code: ERROR_CODES.DAEMON_VERSION_MISMATCH,
      actualVersion,
      message: `The running daemon speaks protocol ${actualVersion ?? "unknown"}, this client speaks ${PROTOCOL_VERSION}`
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
  if (error.code === ERROR_CODES.DAEMON_UNAVAILABLE && details.reason === "stopping") {
    return {
      status: "stopping",
      instanceId: readString(details.instanceId),
      stopReason: readString(details.stopReason)
    };
  }
  if (
    error.code === ERROR_CODES.DAEMON_UNAVAILABLE &&
    details.reason === "connect_error" &&
    (error.cause as NodeJS.ErrnoException | undefined)?.code === "ECONNREFUSED"
  ) {
    return { status: "absent", message: error.message };
  }
  return occupied(error.message);
}

export async function probeDaemon({
  daemonUrl,
  deviceCredential,
  timeoutMs = DAEMON_PROBE_TIMEOUT_MS
}: DaemonProbeOptions): Promise<DaemonProbe> {
  try {
    const client = await connectDaemonClient({ daemonUrl, deviceCredential, timeoutMs });
    await client.close();
    return { status: "ready", protocolVersion: PROTOCOL_VERSION };
  } catch (error) {
    return classifyHandshakeFailure(error);
  }
}
