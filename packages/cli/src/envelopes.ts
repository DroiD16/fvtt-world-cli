import { ERROR_CODES, MESSAGE_TYPES, PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";

import { DaemonTransportError, type CommandResponseEnvelope } from "./transport-util.js";

export function localErrorEnvelope(
  code: string,
  message: string,
  details?: Record<string, unknown>
): CommandResponseEnvelope {
  return {
    protocolVersion: PROTOCOL_VERSION,
    type: MESSAGE_TYPES.COMMAND_RESPONSE,
    id: "",
    ok: false,
    error: { code, message, ...(details ? { details } : {}) }
  };
}

export function localSuccessEnvelope(result: unknown): CommandResponseEnvelope {
  return {
    protocolVersion: PROTOCOL_VERSION,
    type: MESSAGE_TYPES.COMMAND_RESPONSE,
    id: "",
    ok: true,
    result
  };
}

export function toTransportErrorEnvelope(error: unknown): CommandResponseEnvelope {
  if (error instanceof DaemonTransportError) {
    return localErrorEnvelope(error.code, error.message, error.details);
  }

  return localErrorEnvelope(
    ERROR_CODES.INTERNAL_ERROR,
    error instanceof Error ? error.message : String(error)
  );
}
