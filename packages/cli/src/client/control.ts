import { connectDaemonClient } from "./send-command.js";
import type { CommandResponseEnvelope } from "../transport-util.js";

export interface RequestControlOptions {
  daemonUrl: string;
  deviceCredential: string;
  operation: string;
  params?: Record<string, unknown>;
  timeoutMs?: number;
  maxPayloadBytes?: number;
}

export async function requestControl({
  daemonUrl,
  deviceCredential,
  operation,
  params = {},
  timeoutMs,
  maxPayloadBytes
}: RequestControlOptions): Promise<CommandResponseEnvelope> {
  const client = await connectDaemonClient({
    daemonUrl,
    deviceCredential,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
    ...(maxPayloadBytes === undefined ? {} : { maxPayloadBytes })
  });
  try {
    return await client.requestControl({
      operation,
      params,
      ...(timeoutMs === undefined ? {} : { timeoutMs })
    });
  } finally {
    await client.close();
  }
}
