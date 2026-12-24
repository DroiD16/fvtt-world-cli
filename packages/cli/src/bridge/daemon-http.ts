import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import { DAEMON_HTTP_BODY_MAX_BYTES, ERROR_CODES, createProtocolError } from "@fvtt-world-cli/protocol";

export interface HttpErrorShape {
  status: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export function sendJsonResponse(response: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload, "utf8"),
    "cache-control": "no-store",
    connection: "close"
  });
  response.end(payload);
}

export function sendHttpError(response: ServerResponse, error: HttpErrorShape) {
  sendJsonResponse(response, error.status, {
    error: createProtocolError({ code: error.code, message: error.message, details: error.details ?? {} })
  });
}

export function equalSecret(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function readBearerCredential(request: IncomingMessage): string | null {
  const header = request.headers.authorization;
  if (typeof header !== "string") return null;
  const match = /^Bearer\s+(\S+)$/.exec(header.trim());
  return match ? match[1] : null;
}

export async function readJsonBody(
  request: IncomingMessage,
  maxBytes = DAEMON_HTTP_BODY_MAX_BYTES
): Promise<{ ok: true; value: unknown } | { ok: false; error: HttpErrorShape }> {
  const chunks: Buffer[] = [];
  let received = 0;
  for await (const buffer of request as AsyncIterable<Buffer>) {
    received += buffer.length;
    if (received > maxBytes) {
      return {
        ok: false,
        error: {
          status: 413,
          code: ERROR_CODES.PAYLOAD_TOO_LARGE,
          message: `Request body exceeds ${maxBytes} bytes`,
          details: { maxBytes }
        }
      };
    }
    chunks.push(buffer);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  try {
    return { ok: true, value: text.length === 0 ? undefined : JSON.parse(text) };
  } catch (error) {
    return {
      ok: false,
      error: {
        status: 400,
        code: ERROR_CODES.INVALID_PARAMS,
        message: `Request body is not valid JSON: ${error instanceof Error ? error.message : String(error)}`
      }
    };
  }
}
