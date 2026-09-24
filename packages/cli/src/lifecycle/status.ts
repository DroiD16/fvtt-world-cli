import { ERROR_CODES, PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";

import { DaemonTransportError } from "../transport-util.js";
import { readDaemonInfo, type DaemonControlOptions, type DaemonInfo } from "./http-client.js";
import { DAEMON_PROBE_TIMEOUT_MS, probeDaemon } from "./probe.js";

export interface DaemonInspection {
  daemon: DaemonInfo;
  compatible: boolean;
  clientProtocolVersion: string;
}

export async function inspectDaemon(options: DaemonControlOptions): Promise<DaemonInspection> {
  try {
    const daemon = await readDaemonInfo(options);
    return {
      daemon,
      compatible: daemon.protocolVersion === PROTOCOL_VERSION,
      clientProtocolVersion: PROTOCOL_VERSION
    };
  } catch (error) {
    if (
      !(error instanceof DaemonTransportError) ||
      error.code !== ERROR_CODES.INVALID_MESSAGE ||
      error.details?.reason !== "unknown_contract"
    ) {
      throw error;
    }
    const probe = await probeDaemon({
      daemonUrl: options.daemonUrl,
      deviceCredential: options.deviceCredential,
      timeoutMs: Math.min(options.timeoutMs ?? DAEMON_PROBE_TIMEOUT_MS, DAEMON_PROBE_TIMEOUT_MS)
    });
    if (probe.status === "mismatch") {
      throw new DaemonTransportError(
        ERROR_CODES.DAEMON_VERSION_MISMATCH,
        `${probe.message}; that release has no control routes, so it only stops from its own terminal`,
        { actualVersion: probe.actualVersion, expectedVersion: PROTOCOL_VERSION, replacement: "unavailable" }
      );
    }
    if (probe.status === "occupied") {
      throw new DaemonTransportError(probe.code, probe.message, { daemonUrl: options.daemonUrl });
    }
    throw error;
  }
}
