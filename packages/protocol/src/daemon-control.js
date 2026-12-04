import {
  DAEMON_SHUTDOWN_MODES,
  PROTOCOL_COMPONENTS,
  DAEMON_STATES,
  DAEMON_STOP_CLOSE_REASON_MAX_BYTES,
  DAEMON_STOP_REASONS
} from "./constants.js";
import { deepFreeze } from "./schemas/shared.js";
import { validateSchema } from "./validation.js";

const UUID_PATTERN = "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";

const instanceIdSchema = { type: "string", pattern: UUID_PATTERN };

const nullableStringSchema = { type: ["string", "null"] };

const countSchema = { type: "integer", minimum: 0 };

export const REFUSED_VERSION_PATTERN = "^[0-9A-Za-z.+-]{1,64}$";

const refusedVersionSchema = { type: "string", pattern: REFUSED_VERSION_PATTERN };

const protocolErrorSchema = {
  type: "object",
  required: ["code", "message"],
  properties: {
    code: { type: "string", minLength: 1 },
    message: { type: "string", minLength: 1 },
    details: { type: "object", required: [], properties: {}, additionalProperties: true }
  },
  additionalProperties: false
};

export const DAEMON_SHUTDOWN_REQUEST_SCHEMA = deepFreeze({
  type: "object",
  required: ["instanceId", "mode"],
  properties: {
    instanceId: instanceIdSchema,
    mode: { type: "string", enum: [...DAEMON_SHUTDOWN_MODES] }
  },
  additionalProperties: false
});

export const DAEMON_SHUTDOWN_ACCEPTED_SCHEMA = deepFreeze({
  type: "object",
  required: ["status", "instanceId"],
  properties: {
    status: { type: "string", const: "stopping" },
    instanceId: instanceIdSchema
  },
  additionalProperties: false
});

export const DAEMON_INFO_SCHEMA = deepFreeze({
  type: "object",
  required: [
    "productVersion",
    "protocolVersion",
    "managed",
    "instanceId",
    "pid",
    "startedAt",
    "uptimeMs",
    "daemonUrl",
    "state",
    "clients",
    "bridge",
    "requests",
    "approvals",
    "protectedResults",
    "idle"
  ],
  properties: {
    productVersion: { type: "string", minLength: 1 },
    protocolVersion: { type: "string", minLength: 1 },
    managed: { type: "boolean" },
    instanceId: instanceIdSchema,
    pid: { type: "integer", minimum: 1 },
    startedAt: { type: "string", minLength: 1 },
    uptimeMs: countSchema,
    daemonUrl: { type: "string", minLength: 1 },
    state: { type: "string", enum: [...DAEMON_STATES] },
    stopReason: { type: "string", enum: [...DAEMON_STOP_REASONS] },
    clients: {
      type: "object",
      required: ["authorized"],
      properties: { authorized: countSchema },
      additionalProperties: false
    },
    bridge: {
      type: "object",
      required: ["connected", "worldId", "worldTitle"],
      properties: {
        connected: { type: "boolean" },
        worldId: nullableStringSchema,
        worldTitle: nullableStringSchema,
        versionRefusal: {
          type: "object",
          required: ["at", "expectedVersion", "actualVersion", "staleComponent"],
          properties: {
            at: { type: "string", minLength: 1 },
            expectedVersion: refusedVersionSchema,
            actualVersion: refusedVersionSchema,
            staleComponent: { type: "string", enum: Object.values(PROTOCOL_COMPONENTS) }
          },
          additionalProperties: false
        }
      },
      additionalProperties: false
    },
    requests: {
      type: "object",
      required: ["pending"],
      properties: { pending: countSchema },
      additionalProperties: false
    },
    approvals: {
      type: "object",
      required: ["pending"],
      properties: { pending: countSchema },
      additionalProperties: false
    },
    protectedResults: {
      type: "object",
      required: ["count", "latestExpiresAt"],
      properties: { count: countSchema, latestExpiresAt: nullableStringSchema },
      additionalProperties: false
    },
    idle: {
      type: "object",
      required: ["graceMs", "exitAt"],
      properties: { graceMs: { type: ["integer", "null"], minimum: 0 }, exitAt: nullableStringSchema },
      additionalProperties: false
    }
  },
  additionalProperties: false
});

export const DAEMON_HTTP_ERROR_SCHEMA = deepFreeze({
  type: "object",
  required: ["error"],
  properties: { error: protocolErrorSchema },
  additionalProperties: false
});

export const DAEMON_STOP_NOTICE_SCHEMA = deepFreeze({
  type: "object",
  required: ["instanceId", "reason"],
  properties: {
    instanceId: instanceIdSchema,
    reason: { type: "string", enum: [...DAEMON_STOP_REASONS] }
  },
  additionalProperties: false
});

const utf8 = new TextEncoder();

function byteLength(value) {
  return utf8.encode(value).length;
}

function validated(schema, value) {
  const errors = validateSchema(schema, value);
  return { ok: errors.length === 0, errors };
}

export function validateDaemonShutdownRequest(value) {
  return validated(DAEMON_SHUTDOWN_REQUEST_SCHEMA, value);
}

export function validateDaemonShutdownAccepted(value) {
  return validated(DAEMON_SHUTDOWN_ACCEPTED_SCHEMA, value);
}

export function validateDaemonInfo(value) {
  const result = validated(DAEMON_INFO_SCHEMA, value);
  if (result.ok && value.state === "stopping" && !Object.hasOwn(value, "stopReason")) {
    return { ok: false, errors: ["$.stopReason is required when $.state is stopping"] };
  }
  if (result.ok && value.state === "running" && Object.hasOwn(value, "stopReason")) {
    return { ok: false, errors: ["$.stopReason is not allowed when $.state is running"] };
  }
  return result;
}

export function validateDaemonHttpError(value) {
  return validated(DAEMON_HTTP_ERROR_SCHEMA, value);
}

export function validateDaemonStopNotice(value) {
  return validated(DAEMON_STOP_NOTICE_SCHEMA, value);
}

/**
 * @param {{ instanceId: string, reason: string }} notice
 * @returns {string}
 */
export function createDaemonStopCloseReason(notice) {
  const validation = validateDaemonStopNotice(notice);
  if (!validation.ok) {
    throw new Error(`Invalid daemon stop notice: ${validation.errors.join("; ")}`);
  }
  const reason = JSON.stringify({ instanceId: notice.instanceId, reason: notice.reason });
  if (byteLength(reason) > DAEMON_STOP_CLOSE_REASON_MAX_BYTES) {
    throw new Error("Daemon stop close reason exceeds the WebSocket close reason limit");
  }
  return reason;
}

/**
 * @param {unknown} reason
 * @returns {{ instanceId: string, reason: string } | null}
 */
export function parseDaemonStopCloseReason(reason) {
  if (typeof reason !== "string" || byteLength(reason) > DAEMON_STOP_CLOSE_REASON_MAX_BYTES) {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(reason);
  } catch {
    return null;
  }
  return validateDaemonStopNotice(parsed).ok
    ? { instanceId: parsed.instanceId, reason: parsed.reason }
    : null;
}
