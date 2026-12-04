// @ts-nocheck
// Generated from packages/protocol/src by scripts/generate-protocol.mjs. Do not edit.
// The bundler strips the JSDoc that types the canonical source, so this copy is not type-checked.

// packages/protocol/src/constants.js
var PROTOCOL_VERSION = "1.5.1";
var PROTOCOL_COMPONENTS = Object.freeze({
  MODULE: "module",
  CLI_DAEMON: "cli-daemon",
  UNKNOWN: "unknown"
});
var PROTOCOL_HANDSHAKES = Object.freeze({
  CLI_DAEMON: "cli-daemon",
  MODULE_DAEMON: "module-daemon",
  COMMAND_REQUEST: "command-request",
  DAEMON_REQUEST: "daemon-request",
  UNKNOWN: "unknown"
});
var MODULE_ID = "fvtt-world-cli";
var MODULE_TITLE = "World CLI for Foundry VTT";
var DEFAULT_DAEMON_URL = "ws://127.0.0.1:47833";
var RECONNECT_BASE_DELAY_MS = 1e3;
var RECONNECT_MAX_DELAY_MS = 3e4;
var AUTH_FIRST_MESSAGE_TIMEOUT_MS = 5e3;
var PAIRING_REQUEST_TTL_MS = 5 * 60 * 1e3;
var PAIRING_PENDING_MAX = 10;
var AUTH_AWAIT_PARK_CAP_MS = 25e3;
var AUTH_PRUNE_DEFAULT_DAYS = 30;
function pairingPruneCutoffAt(olderThanDays, now = Date.now()) {
  return now - olderThanDays * 24 * 60 * 60 * 1e3;
}
var BRIDGE_LEASE_MS = 3e4;
var BRIDGE_TAKEOVER_CLOSE_CODE = 4001;
var BRIDGE_TAKEOVER_CLOSE_REASON = "Bridge session taken over by the same pairing";
var BRIDGE_RELEASE_CLOSE_CODE = 4002;
var BRIDGE_RELEASE_CLOSE_REASON = "Bridge released";
var DAEMON_STOP_CLOSE_CODE = 4003;
var DAEMON_STOP_CLOSE_REASON_MAX_BYTES = 123;
var DAEMON_STOP_REASONS = Object.freeze(["explicit", "replacement", "idle"]);
var DAEMON_SHUTDOWN_MODES = Object.freeze(["ifIdle", "explicit"]);
var DAEMON_STATES = Object.freeze(["running", "stopping"]);
var DAEMON_HTTP_ROUTES = Object.freeze({
  INFO: "/daemon/info",
  SHUTDOWN: "/daemon/shutdown"
});
var DAEMON_HTTP_BODY_MAX_BYTES = 4096;
var DAEMON_IDLE_GRACE_DEFAULT_MS = 10 * 60 * 1e3;
var APPROVAL_AWAIT_PARK_CAP_MS = 25e3;
var APPROVAL_RESULT_RETENTION_MS = 5 * 60 * 1e3;
var APPROVAL_PENDING_MAX = 20;
var APPROVAL_TIMEOUT_DEFAULT_MINUTES = 60;
var APPROVAL_TIMEOUT_MIN_MINUTES = 1;
var APPROVAL_TIMEOUT_MAX_MINUTES = 35791;
var POLICY_DISCOVERY_TIMEOUT_MS = 1500;
var CLIENT_ID_MIN_LENGTH = 8;
var CLIENT_ID_MAX_LENGTH = 64;
var CLIENT_ID_PATTERN = "^[0-9a-fA-F-]+$";
var CLIENT_LABEL_MAX_LENGTH = 64;
var CLIENT_LABEL_CHARACTER_CLASS = [
  "[^",
  "\\u0000-\\u001f",
  "\\u007f-\\u009f",
  "\\u00ad",
  "\\u061c",
  "\\u180e",
  "\\u200b-\\u200f",
  "\\u2028\\u2029",
  "\\u202a-\\u202e",
  "\\u2060-\\u2064",
  "\\u2066-\\u2069",
  "\\ufeff",
  "\\ufff9-\\ufffb",
  "\\u{e0000}-\\u{e007f}",
  "]"
].join("");
var CLIENT_LABEL_CHARACTER_PATTERN = `^${CLIENT_LABEL_CHARACTER_CLASS}+$`;
var CLIENT_LABEL_PATTERN = `^(?=.*\\S)${CLIENT_LABEL_CHARACTER_CLASS}+$`;
var DEFAULT_UPLOAD_SIZE_LIMIT_BYTES = 100 * 1024 * 1024;
var UPLOAD_SIZE_LIMIT_MAX_BYTES = 512 * 1024 * 1024;
function wsMaxPayloadForUploadLimit(limitBytes) {
  return Math.ceil(limitBytes * 4 / 3) + 1024 * 1024;
}
var DEFAULT_WS_MAX_PAYLOAD_BYTES = wsMaxPayloadForUploadLimit(DEFAULT_UPLOAD_SIZE_LIMIT_BYTES);
function resolveEffectiveLimits(uploadLimitBytes = DEFAULT_UPLOAD_SIZE_LIMIT_BYTES) {
  return {
    uploadBytes: uploadLimitBytes,
    wsMaxPayloadBytes: Math.max(wsMaxPayloadForUploadLimit(uploadLimitBytes), DEFAULT_WS_MAX_PAYLOAD_BYTES)
  };
}
var BROWSER_STRING_MAX_LENGTH = 536870888;
var READ_RESPONSE_ENVELOPE_RESERVE_CHARS = 1024 * 1024;
var READ_ENCODING_CEILING_BYTES = Math.floor((BROWSER_STRING_MAX_LENGTH - READ_RESPONSE_ENVELOPE_RESERVE_CHARS) / 4) * 3;
var BATCH_GET_MAX_IDS = 100;
var BATCH_WRITE_MAX_ITEMS = 100;
var BATCH_WRITE_STATUSES = Object.freeze([
  "created",
  "updated",
  "deleted",
  "unchanged",
  "alreadyDeleted",
  "dropped",
  "unknown",
  "notAttempted"
]);
var BATCH_WRITE_SUCCESS_STATUSES = Object.freeze([
  "created",
  "updated",
  "deleted",
  "unchanged",
  "alreadyDeleted"
]);
var BATCH_WRITE_PERSISTED_STATUSES = Object.freeze(["created", "updated", "deleted"]);
var CARDS_PASS_MAX_IDS = 100;
var AUDIT_FILES_MAX_DIRS = 500;
var REFERENCES_MAX_MATCHES = 1e4;
var SCENE_THUMBNAIL_MIN_DIMENSION = 16;
var SCENE_THUMBNAIL_MAX_DIMENSION = 1024;
var SCENE_THUMBNAIL_MAX_BYTES = 2 * 1024 * 1024;
var SCENE_THUMBNAIL_RESPONSE_MAX_BYTES = 1024 * 1024;
var RENDERED_IMAGE_MIN_DIMENSION = 16;
var RENDERED_IMAGE_MAX_DIMENSION = 2048;
var RENDERED_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
var SCENE_SNAPSHOT_DEFAULT_SIZE = 1024;
var RENDERED_IMAGE_FORMATS = Object.freeze(["webp", "png"]);
var SCENE_SNAPSHOT_LAYERS = Object.freeze([
  "grid",
  "regions",
  "drawings",
  "templates",
  "walls",
  "lights",
  "sounds",
  "notes",
  "tokens"
]);
var FOG_RESET_CONFIRM_TIMEOUT_MS = 5e3;
var FOG_RESET_CONFIRM_POLL_INTERVAL_MS = 250;
var TABLE_DRAW_MAX_COUNT = 100;
var SETTING_VALUE_MAX_DEPTH = 32;
var SETTING_VALUE_MAX_NODES = 2e4;
var SETTING_VALUE_MAX_BYTES = 256 * 1024;
var SERIALIZE_OMISSIONS_MAX = 100;
var PREPARED_VALUE_MAX_DEPTH = 32;
var PREPARED_VALUE_MAX_NODES = 5e4;
var PREPARED_VALUE_MAX_BYTES = 512 * 1024;
var MACRO_EXECUTE_TIMEOUT_DEFAULT_MS = 3e4;
var MACRO_EXECUTE_TIMEOUT_MAX_MS = 3e5;
var SEARCH_MODES = Object.freeze(["name", "full"]);
var SEARCH_SOURCES = Object.freeze(["world", "pack"]);
var SEARCH_SNIPPET_FIELDS = Object.freeze(["text", "systemText", "name"]);
var SEARCH_RESULT_SOURCES = Object.freeze(["world", "compendium"]);
var SEARCH_CORPUS_STATUSES = Object.freeze(["ready", "overflow"]);
var SEARCH_INDEXED_TYPES = Object.freeze([
  "Actor",
  "Item",
  "ActiveEffect",
  "JournalEntry",
  "JournalEntryPage",
  "JournalEntryCategory",
  "Scene",
  "Token",
  "Region",
  "RegionBehavior",
  "Macro",
  "Playlist",
  "PlaylistSound",
  "RollTable",
  "TableResult",
  "Cards",
  "Card",
  "Folder"
]);
var SEARCH_INDEX_BYTES_PER_ENTRY = 160;
var SEARCH_INDEX_BYTES_PER_CHAR = 1.2;
function estimateSearchIndexBytes(entryCount, indexedChars) {
  return SEARCH_INDEX_BYTES_PER_ENTRY * entryCount + SEARCH_INDEX_BYTES_PER_CHAR * indexedChars;
}
var SEARCH_WORLD_INDEX_MAX_BYTES = 32 * 1024 * 1024;
var SEARCH_WORLD_INDEX_MAX_ENTRIES = 1e5;
var SEARCH_COMPENDIUM_INDEX_MAX_BYTES = 48 * 1024 * 1024;
var SEARCH_COMPENDIUM_INDEX_MAX_ENTRIES = 3e5;
var SEARCH_DOC_TEXT_MAX_CHARS = 32768;
var SEARCH_SYSTEM_WALK_MAX_BYTES = 8192;
var SEARCH_SYSTEM_WALK_MAX_NODES = 2e3;
var SEARCH_SYSTEM_WALK_MAX_DEPTH = 8;
var SEARCH_MAX_MATCHES = 2e4;
var SEARCH_SNIPPET_MAX_CHARS = 240;
var SEARCH_SNIPPET_MAX_MATCHES = 5;
var SEARCH_SNIPPET_RADIUS = 60;
var SEARCH_QUERY_MIN_LENGTH = 2;
var SEARCH_QUERY_MAX_LENGTH = 256;
var SEARCH_RESULT_MAX_LIMIT = 100;
var SEARCH_RESULT_DEFAULT_LIMIT = 20;
var SEARCH_RESPONSE_MAX_BYTES = 256 * 1024;
var MESSAGE_TYPES = Object.freeze({
  CLIENT_HELLO: "client.hello",
  CLIENT_HELLO_ACK: "client.hello.ack",
  PAIRING_REQUEST: "pairing.request",
  PAIRING_PENDING: "pairing.pending",
  PAIRING_RESULT: "pairing.result",
  DAEMON_REQUEST: "daemon.request",
  DAEMON_RESPONSE: "daemon.response",
  BRIDGE_HELLO: "bridge.hello",
  BRIDGE_HELLO_ACK: "bridge.hello.ack",
  BRIDGE_GOODBYE: "bridge.goodbye",
  COMMAND_REQUEST: "command.request",
  COMMAND_RESPONSE: "command.response"
});
var ERROR_CODES = Object.freeze({
  ACTOR_NOT_FOUND: "ACTOR_NOT_FOUND",
  DAEMON_UNAVAILABLE: "DAEMON_UNAVAILABLE",
  FILE_NOT_FOUND: "FILE_NOT_FOUND",
  INVALID_MESSAGE: "INVALID_MESSAGE",
  INVALID_PARAMS: "INVALID_PARAMS",
  INTERNAL_ERROR: "INTERNAL_ERROR",
  ITEM_NOT_FOUND: "ITEM_NOT_FOUND",
  JOURNAL_NOT_FOUND: "JOURNAL_NOT_FOUND",
  MACRO_NOT_FOUND: "MACRO_NOT_FOUND",
  PATH_NOT_ALLOWED: "PATH_NOT_ALLOWED",
  PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  PERMISSION_DENIED: "PERMISSION_DENIED",
  SCENE_NOT_FOUND: "SCENE_NOT_FOUND",
  UNAUTHORIZED: "UNAUTHORIZED",
  UNKNOWN_COMMAND: "UNKNOWN_COMMAND",
  UNSUPPORTED_PROTOCOL_VERSION: "UNSUPPORTED_PROTOCOL_VERSION",
  BRIDGE_NOT_READY: "BRIDGE_NOT_READY",
  BRIDGE_TIMEOUT: "BRIDGE_TIMEOUT",
  BRIDGE_DISCONNECTED: "BRIDGE_DISCONNECTED",
  DELETE_FORBIDDEN: "DELETE_FORBIDDEN",
  TOKEN_NOT_FOUND: "TOKEN_NOT_FOUND",
  TILE_NOT_FOUND: "TILE_NOT_FOUND",
  SOUND_NOT_FOUND: "SOUND_NOT_FOUND",
  WALL_NOT_FOUND: "WALL_NOT_FOUND",
  LEVEL_NOT_FOUND: "LEVEL_NOT_FOUND",
  NOTE_NOT_FOUND: "NOTE_NOT_FOUND",
  DRAWING_NOT_FOUND: "DRAWING_NOT_FOUND",
  LIGHT_NOT_FOUND: "LIGHT_NOT_FOUND",
  TEMPLATE_NOT_FOUND: "TEMPLATE_NOT_FOUND",
  REGION_NOT_FOUND: "REGION_NOT_FOUND",
  REGION_BEHAVIOR_NOT_FOUND: "REGION_BEHAVIOR_NOT_FOUND",
  COMPENDIUM_NOT_FOUND: "COMPENDIUM_NOT_FOUND",
  COMPENDIUM_ENTRY_NOT_FOUND: "COMPENDIUM_ENTRY_NOT_FOUND",
  IDEMPOTENCY_KEY_CONFLICT: "IDEMPOTENCY_KEY_CONFLICT",
  IDEMPOTENCY_STORE_FULL: "IDEMPOTENCY_STORE_FULL",
  EFFECT_NOT_FOUND: "EFFECT_NOT_FOUND",
  PLAYLIST_NOT_FOUND: "PLAYLIST_NOT_FOUND",
  PLAYLIST_SOUND_NOT_FOUND: "PLAYLIST_SOUND_NOT_FOUND",
  JOURNAL_CATEGORY_NOT_FOUND: "JOURNAL_CATEGORY_NOT_FOUND",
  JOURNAL_PAGE_NOT_FOUND: "JOURNAL_PAGE_NOT_FOUND",
  CHAT_MESSAGE_NOT_FOUND: "CHAT_MESSAGE_NOT_FOUND",
  TABLE_NOT_FOUND: "TABLE_NOT_FOUND",
  TABLE_RESULT_NOT_FOUND: "TABLE_RESULT_NOT_FOUND",
  COMBAT_NOT_FOUND: "COMBAT_NOT_FOUND",
  COMBAT_SCENE_MISMATCH: "COMBAT_SCENE_MISMATCH",
  COMBAT_NOT_STARTED: "COMBAT_NOT_STARTED",
  COMBAT_STATE_DIVERGED: "COMBAT_STATE_DIVERGED",
  COMBATANT_NOT_FOUND: "COMBATANT_NOT_FOUND",
  COMBATANT_GROUP_NOT_FOUND: "COMBATANT_GROUP_NOT_FOUND",
  CARDS_NOT_FOUND: "CARDS_NOT_FOUND",
  CARD_NOT_FOUND: "CARD_NOT_FOUND",
  INSUFFICIENT_CARDS: "INSUFFICIENT_CARDS",
  FOLDER_NOT_FOUND: "FOLDER_NOT_FOUND",
  SETTING_NOT_FOUND: "SETTING_NOT_FOUND",
  SETTING_READ_FAILED: "SETTING_READ_FAILED",
  SETTING_PROTECTED: "SETTING_PROTECTED",
  SETTING_UNREGISTERED: "SETTING_UNREGISTERED",
  MACRO_TIMEOUT: "MACRO_TIMEOUT",
  USER_NOT_FOUND: "USER_NOT_FOUND",
  USER_SELF_PROTECTED: "USER_SELF_PROTECTED",
  SEARCH_INDEX_OVERFLOW: "SEARCH_INDEX_OVERFLOW",
  QUERY_TOO_BROAD: "QUERY_TOO_BROAD",
  UNSUPPORTED_OPERATION: "UNSUPPORTED_OPERATION",
  FILE_ALREADY_EXISTS: "FILE_ALREADY_EXISTS",
  SCENE_NOT_VIEWED: "SCENE_NOT_VIEWED",
  THUMBNAIL_RENDER_FAILED: "THUMBNAIL_RENDER_FAILED",
  THUMBNAIL_UPLOAD_DENIED: "THUMBNAIL_UPLOAD_DENIED",
  FOG_RESET_UNCONFIRMED: "FOG_RESET_UNCONFIRMED",
  PRECONDITION_FAILED: "PRECONDITION_FAILED",
  PAIRING_REQUIRED: "PAIRING_REQUIRED",
  PAIRING_NOT_FOUND: "PAIRING_NOT_FOUND",
  PAIRING_EXPIRED: "PAIRING_EXPIRED",
  PAIRING_OPEN_FAILED: "PAIRING_OPEN_FAILED",
  RATE_LIMITED: "RATE_LIMITED",
  BRIDGE_BUSY: "BRIDGE_BUSY",
  COMMAND_DENIED: "COMMAND_DENIED",
  APPROVAL_PENDING: "APPROVAL_PENDING",
  APPROVAL_DENIED: "APPROVAL_DENIED",
  APPROVAL_TIMEOUT: "APPROVAL_TIMEOUT",
  APPROVAL_CANCELLED: "APPROVAL_CANCELLED",
  APPROVAL_QUEUE_FULL: "APPROVAL_QUEUE_FULL",
  APPROVAL_UNKNOWN: "APPROVAL_UNKNOWN",
  APPROVAL_STALE: "APPROVAL_STALE",
  DAEMON_VERSION_MISMATCH: "DAEMON_VERSION_MISMATCH",
  DAEMON_PORT_OCCUPIED: "DAEMON_PORT_OCCUPIED",
  DAEMON_NOT_MANAGED: "DAEMON_NOT_MANAGED",
  DAEMON_START_FAILED: "DAEMON_START_FAILED",
  DAEMON_BUSY: "DAEMON_BUSY",
  DAEMON_INSTANCE_CHANGED: "DAEMON_INSTANCE_CHANGED",
  DAEMON_STOP_TIMEOUT: "DAEMON_STOP_TIMEOUT"
});

// packages/protocol/src/schemas/shared.js
function cmd(paramsSchema, { description, mutation = false, discovery = true, sideEffect = false }) {
  if (typeof description !== "string" || description.trim().length === 0) {
    throw new Error("Every command definition needs a description");
  }
  if (mutation && sideEffect) {
    throw new Error(
      "A mutation already implies an effect: sideEffect is only stored on non-mutating commands"
    );
  }
  return {
    description,
    mutation,
    ...sideEffect ? { sideEffect: true } : {},
    ...discovery ? {} : { discovery: false },
    paramsSchema
  };
}
function mergeCommandFamilies(families) {
  const merged = {};
  for (const family of families) {
    for (const [name, definition] of Object.entries(family)) {
      if (Object.hasOwn(merged, name)) throw new Error(`Duplicate command definition: ${name}`);
      merged[name] = definition;
    }
  }
  return merged;
}
var deepFrozen = /* @__PURE__ */ new WeakSet();
function deepFreeze(value) {
  if (value === null || typeof value !== "object" || deepFrozen.has(value)) return value;
  deepFrozen.add(value);
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return Object.freeze(value);
}
var patchFrom = (createSchema, { omit = [], prepend = {} } = {}) => ({
  type: "object",
  required: [],
  properties: {
    ...prepend,
    ...Object.fromEntries(Object.entries(createSchema.properties).filter(([field]) => !omit.includes(field)))
  },
  additionalProperties: false,
  minProperties: 1
});
var emptyObjectSchema = {
  type: "object",
  required: [],
  properties: {},
  additionalProperties: false
};
var paginationProperties = {
  limit: { type: "integer", minimum: 1 },
  offset: { type: "integer", minimum: 0 }
};
var paginatedListSchema = {
  type: "object",
  required: [],
  properties: { ...paginationProperties },
  additionalProperties: false
};
var nameFilterProperty = {
  name: { type: "string", minLength: 1 }
};
var nameFilteredListSchema = {
  type: "object",
  required: [],
  properties: { ...nameFilterProperty, ...paginationProperties },
  additionalProperties: false
};
var folderFilteredListSchema = {
  type: "object",
  required: [],
  properties: { ...nameFilterProperty, folder: { type: "string", minLength: 1 }, ...paginationProperties },
  additionalProperties: false
};
var statusSetProperties = {
  statusId: { type: "string", minLength: 1 },
  active: { type: "boolean" },
  overlay: { type: "boolean" }
};
var dryRunProperty = {
  dryRun: { type: "boolean" }
};
var includeProperty = {
  include: { type: "array", items: { type: "string", enum: ["flags", "effects"] } }
};
var itemGetIncludeProperty = {
  include: { type: "array", items: { type: "string", enum: ["flags", "effects", "prepared"] } }
};
var actorIncludeProperty = {
  include: {
    type: "array",
    items: { type: "string", enum: ["flags", "effects", "items", "items.flags", "items.effects", "prepared"] }
  }
};
var batchIdsProperty = {
  ids: {
    type: "array",
    minItems: 1,
    maxItems: BATCH_GET_MAX_IDS,
    items: { type: "string", minLength: 1 }
  }
};
var tokenIncludeProperty = {
  include: { type: "array", items: { type: "string", enum: ["prepared", "delta"] } }
};
var tokenDeltaIncludeProperty = {
  include: { type: "array", items: { type: "string", enum: ["delta"] } }
};
var compendiumIncludeProperty = {
  include: { type: "array", items: { type: "string", enum: ["effects"] } }
};
var userIdsProperty = {
  userIds: { type: "array", items: { type: "string", minLength: 1 }, minItems: 1 }
};
var idempotencyKeyProperty = {
  idempotencyKey: { type: "string", minLength: 1 }
};
function batchCreateManyProperties(itemSchema) {
  return {
    data: {
      type: "array",
      minItems: 1,
      maxItems: BATCH_WRITE_MAX_ITEMS,
      items: itemSchema
    }
  };
}
function batchUpdateManyProperties(patchSchema) {
  return {
    patches: {
      type: "array",
      minItems: 1,
      maxItems: BATCH_WRITE_MAX_ITEMS,
      items: {
        type: "object",
        required: ["id", "patch"],
        properties: {
          id: { type: "string", minLength: 1 },
          patch: patchSchema
        },
        additionalProperties: false
      }
    }
  };
}
var batchWriteIdsProperty = {
  ids: {
    type: "array",
    minItems: 1,
    maxItems: BATCH_WRITE_MAX_ITEMS,
    items: { type: "string", minLength: 1 }
  }
};
var BATCH_VERB_DESCRIPTIONS = {
  "create-many": (noun) => `Create several ${noun} documents in one request and report each element's outcome.`,
  "update-many": (noun) => `Patch several ${noun} documents in one request and report each element's outcome.`,
  "delete-many": (noun) => `Delete several ${noun} documents in one request and report each element's outcome.`
};
function batchWriteCommands(prefix, {
  noun,
  scopeProperties,
  createSchema,
  patchSchema,
  verbs = ["create-many", "update-many", "delete-many"],
  extraProperties = {}
}) {
  const scopeKeys = Object.keys(scopeProperties);
  const build = (suffix, required, properties) => cmd(
    {
      type: "object",
      required: [...scopeKeys, required],
      properties: {
        ...scopeProperties,
        ...properties,
        ...extraProperties[suffix] ?? {},
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: BATCH_VERB_DESCRIPTIONS[suffix](noun), mutation: true }
  );
  const builders = {
    "create-many": () => {
      if (!createSchema) {
        throw new Error(
          `${prefix}.create-many needs a createSchema: without it every element is unvalidated`
        );
      }
      return build("create-many", "data", batchCreateManyProperties(createSchema));
    },
    "update-many": () => {
      if (!patchSchema) {
        throw new Error(`${prefix}.update-many needs a patchSchema: without it no element patch is accepted`);
      }
      return build("update-many", "patches", batchUpdateManyProperties(patchSchema));
    },
    "delete-many": () => build("delete-many", "ids", batchWriteIdsProperty)
  };
  return Object.fromEntries(verbs.map((suffix) => [`${prefix}.${suffix}`, builders[suffix]()]));
}
var sceneScopeProperties = { sceneId: { type: "string", minLength: 1 } };
var emptyScopeProperties = {};
var actorScopeProperties = { actorId: { type: "string", minLength: 1 } };
var itemScopeProperties = { itemId: { type: "string", minLength: 1 } };
var actorItemScopeProperties = {
  actorId: { type: "string", minLength: 1 },
  itemId: { type: "string", minLength: 1 }
};
var sceneTokenScopeProperties = {
  sceneId: { type: "string", minLength: 1 },
  tokenId: { type: "string", minLength: 1 }
};
var sceneTokenItemScopeProperties = {
  sceneId: { type: "string", minLength: 1 },
  tokenId: { type: "string", minLength: 1 },
  itemId: { type: "string", minLength: 1 }
};
var nullableStringSchema = {
  type: ["string", "null"]
};
var freeformObjectSchema = {
  type: "object",
  required: [],
  properties: {},
  additionalProperties: true
};
function compendiumImportSchema(patchSchema) {
  return {
    type: "object",
    required: ["pack", "entryId"],
    properties: {
      pack: { type: "string", minLength: 1 },
      entryId: { type: "string", minLength: 1 },
      folder: nullableStringSchema,
      patch: patchSchema,
      ...dryRunProperty,
      ...idempotencyKeyProperty
    },
    additionalProperties: false
  };
}

// packages/protocol/src/schemas/effect-data.js
var effectWriteProperties = {
  name: { type: "string", minLength: 1 },
  type: { type: "string", minLength: 1 },
  img: { type: ["string", "null"], minLength: 1 },
  origin: nullableStringSchema,
  disabled: { type: "boolean" },
  transfer: { type: "boolean" },
  duration: freeformObjectSchema,
  changes: { type: "array", items: freeformObjectSchema },
  statuses: { type: "array", items: { type: "string", minLength: 1 } },
  tint: { type: "string", minLength: 1 },
  description: { type: "string" },
  sort: { type: "number" },
  system: freeformObjectSchema,
  flags: freeformObjectSchema
};
var effectCreateSchema = {
  type: "object",
  required: ["name"],
  properties: effectWriteProperties,
  additionalProperties: true
};
var effectPatchSchema = {
  type: "object",
  required: [],
  properties: effectWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

// packages/protocol/src/schemas/item-data.js
var itemDataSchema = {
  type: "object",
  required: ["name", "type"],
  properties: {
    name: { type: "string", minLength: 1 },
    type: { type: "string", minLength: 1 },
    img: { type: ["string", "null"], minLength: 1 },
    folder: nullableStringSchema,
    sort: { type: "number" },
    system: freeformObjectSchema,
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var itemPatchSchema = patchFrom(itemDataSchema, { omit: ["type"] });
var embeddedItemDataSchema = {
  type: "object",
  required: ["name", "type"],
  properties: {
    ...itemDataSchema.properties,
    effects: { type: "array", items: effectCreateSchema }
  },
  additionalProperties: false
};

// packages/protocol/src/schemas/ownership-users.js
var ownershipLevelSchema = { type: "integer", enum: [0, 1, 2, 3] };
var journalOwnershipLevelSchema = { type: "integer", enum: [-1, 0, 1, 2, 3] };
function ownershipUsersSchema(levelSchema) {
  return {
    type: "object",
    required: [],
    properties: {},
    additionalProperties: { type: [levelSchema.type, "null"], enum: [...levelSchema.enum, null] },
    minProperties: 1
  };
}
function ownershipSetSchema(idField, { levelSchema, extraProperties = {} }) {
  return {
    type: "object",
    required: [idField],
    properties: {
      [idField]: { type: "string", minLength: 1 },
      default: levelSchema,
      users: ownershipUsersSchema(levelSchema),
      ...extraProperties,
      ...dryRunProperty
    },
    additionalProperties: false
  };
}
var userIdSchema = {
  type: "object",
  required: ["userId"],
  properties: { userId: { type: "string", minLength: 1 } },
  additionalProperties: false
};
var userRoleSchema = { type: "integer", enum: [1, 2, 3, 4] };
var userDataSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1 },
    role: userRoleSchema,
    color: { type: "string", minLength: 1 },
    pronouns: { type: "string" },
    avatar: nullableStringSchema,
    character: nullableStringSchema,
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var userPatchSchema = patchFrom(userDataSchema, { omit: ["role"] });
var userPermissionsSchema = {
  type: "object",
  required: [],
  properties: {},
  additionalProperties: { type: ["boolean", "null"] },
  minProperties: 1
};
var userCommands = {
  "user.list": cmd(nameFilteredListSchema, { description: "List the users of the world." }),
  "user.get": cmd(userIdSchema, { description: "Read one user by id." }),
  "user.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: userDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a user account without a password.", mutation: true }
  ),
  "user.update": cmd(
    {
      type: "object",
      required: ["userId", "patch"],
      properties: {
        userId: { type: "string", minLength: 1 },
        patch: userPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Edit a user's presentation fields other than the role.", mutation: true }
  ),
  "user.delete": cmd(
    {
      type: "object",
      required: ["userId"],
      properties: {
        userId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a user account other than the bridge's own GM user.", mutation: true }
  ),
  "user.role.set": cmd(
    {
      type: "object",
      required: ["userId", "role"],
      properties: {
        userId: { type: "string", minLength: 1 },
        role: userRoleSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Set the role of a user other than the bridge's own GM user.", mutation: true }
  ),
  "user.permissions.set": cmd(
    {
      type: "object",
      required: ["userId", "permissions"],
      properties: {
        userId: { type: "string", minLength: 1 },
        permissions: userPermissionsSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description: "Grant, revoke, or drop per-user permission overrides on top of the role defaults.",
      mutation: true
    }
  )
};

// packages/protocol/src/schemas/actor.js
var actorDataSchema = {
  type: "object",
  required: ["name", "type"],
  properties: {
    name: { type: "string", minLength: 1 },
    type: { type: "string", minLength: 1 },
    img: { type: ["string", "null"], minLength: 1 },
    folder: nullableStringSchema,
    sort: { type: "number" },
    system: freeformObjectSchema,
    prototypeToken: freeformObjectSchema,
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var actorPatchSchema = patchFrom(actorDataSchema, { omit: ["type"] });
var actorCommands = {
  "actor.list": cmd(
    {
      ...folderFilteredListSchema,
      properties: { ...folderFilteredListSchema.properties, type: { type: "string", minLength: 1 } }
    },
    { description: "List the actors with optional name, folder and type filters and pagination." }
  ),
  "actor.get": cmd(
    {
      type: "object",
      required: ["actorId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        ...actorIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read one actor by id." }
  ),
  "actor.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty, ...actorIncludeProperty },
      additionalProperties: false
    },
    { description: "Read several actors by id in one request." }
  ),
  "actor.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: actorDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Create an actor.", mutation: true }
  ),
  "actor.update": cmd(
    {
      type: "object",
      required: ["actorId", "patch"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        patch: actorPatchSchema,
        ...dryRunProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of an actor.", mutation: true }
  ),
  "actor.delete": cmd(
    {
      type: "object",
      required: ["actorId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        force: { type: "boolean" },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an actor.", mutation: true }
  ),
  "actor.clone": cmd(
    {
      type: "object",
      required: ["actorId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        patch: actorPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an actor, optionally with field overrides.", mutation: true }
  ),
  "actor.status.set": cmd(
    {
      type: "object",
      required: ["actorId", "statusId", "active"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        ...statusSetProperties,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description: "Turn one configured status effect on or off for an actor, as the token HUD does.",
      mutation: true
    }
  ),
  "actor.ownership.set": cmd(ownershipSetSchema("actorId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of an actor.",
    mutation: true
  }),
  "actor.item.list": cmd(
    {
      type: "object",
      required: ["actorId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "List the items owned by an actor." }
  ),
  "actor.item.create": cmd(
    {
      type: "object",
      required: ["actorId", "data"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        data: embeddedItemDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Create an item on an actor.", mutation: true }
  ),
  "actor.item.update": cmd(
    {
      type: "object",
      required: ["actorId", "itemId", "patch"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        patch: itemPatchSchema,
        ...dryRunProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Patch an item owned by an actor.", mutation: true }
  ),
  "actor.item.get": cmd(
    {
      type: "object",
      required: ["actorId", "itemId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        ...itemGetIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read one item owned by an actor." }
  ),
  "actor.item.delete": cmd(
    {
      type: "object",
      required: ["actorId", "itemId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an item owned by an actor.", mutation: true }
  ),
  "actor.item.clone": cmd(
    {
      type: "object",
      required: ["actorId", "itemId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        patch: itemPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an item owned by an actor.", mutation: true }
  ),
  "actor.item.import-from-compendium": cmd(
    {
      type: "object",
      required: ["actorId", "pack", "entryId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        pack: { type: "string", minLength: 1 },
        entryId: { type: "string", minLength: 1 },
        patch: itemPatchSchema,
        ...includeProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Import an item from a compendium pack onto an actor.", mutation: true }
  ),
  ...batchWriteCommands("actor.item", {
    noun: "actor item",
    scopeProperties: actorScopeProperties,
    createSchema: embeddedItemDataSchema,
    patchSchema: itemPatchSchema
  }),
  ...batchWriteCommands("actor", {
    noun: "actor",
    scopeProperties: emptyScopeProperties,
    patchSchema: actorPatchSchema,
    verbs: ["update-many", "delete-many"],
    extraProperties: { "delete-many": { force: { type: "boolean" } } }
  }),
  "actor.effect.list": cmd(
    {
      type: "object",
      required: ["actorId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the active effects stored on an actor." }
  ),
  "actor.effect.applied": cmd(
    {
      type: "object",
      required: ["actorId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the effects currently applied to an actor, including transferred item effects." }
  ),
  "actor.effect.get": cmd(
    {
      type: "object",
      required: ["actorId", "effectId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one active effect of an actor." }
  ),
  "actor.effect.create": cmd(
    {
      type: "object",
      required: ["actorId", "data"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        data: effectCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create an active effect on an actor.", mutation: true }
  ),
  "actor.effect.update": cmd(
    {
      type: "object",
      required: ["actorId", "effectId", "patch"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch an active effect of an actor.", mutation: true }
  ),
  "actor.effect.delete": cmd(
    {
      type: "object",
      required: ["actorId", "effectId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an active effect of an actor.", mutation: true }
  ),
  "actor.effect.clone": cmd(
    {
      type: "object",
      required: ["actorId", "effectId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an active effect of an actor.", mutation: true }
  ),
  ...batchWriteCommands("actor.effect", {
    noun: "actor effect",
    scopeProperties: actorScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  "actor.item.effect.list": cmd(
    {
      type: "object",
      required: ["actorId", "itemId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the active effects of an item owned by an actor." }
  ),
  "actor.item.effect.get": cmd(
    {
      type: "object",
      required: ["actorId", "itemId", "effectId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one active effect of an item owned by an actor." }
  ),
  "actor.item.effect.create": cmd(
    {
      type: "object",
      required: ["actorId", "itemId", "data"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        data: effectCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create an active effect on an item owned by an actor.", mutation: true }
  ),
  "actor.item.effect.update": cmd(
    {
      type: "object",
      required: ["actorId", "itemId", "effectId", "patch"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch an active effect of an item owned by an actor.", mutation: true }
  ),
  "actor.item.effect.delete": cmd(
    {
      type: "object",
      required: ["actorId", "itemId", "effectId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an active effect of an item owned by an actor.", mutation: true }
  ),
  "actor.item.effect.clone": cmd(
    {
      type: "object",
      required: ["actorId", "itemId", "effectId"],
      properties: {
        actorId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an active effect of an item owned by an actor.", mutation: true }
  ),
  ...batchWriteCommands("actor.item.effect", {
    noun: "actor item effect",
    scopeProperties: actorItemScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  })
};
var actorCompendiumImportCommands = {
  "actor.import-from-compendium": cmd(compendiumImportSchema(actorPatchSchema), {
    description: "Import an actor from a compendium pack into the world.",
    mutation: true
  })
};

// packages/protocol/src/schemas/approval.js
var approvalIdProperty = {
  approvalId: { type: "string", minLength: 22, maxLength: 22, pattern: "^[A-Za-z0-9_-]{22}$" }
};
var approvalAwaitSchema = {
  type: "object",
  required: ["approvalId"],
  properties: {
    ...approvalIdProperty,
    waitMs: { type: "integer", minimum: 0, maximum: APPROVAL_AWAIT_PARK_CAP_MS }
  },
  additionalProperties: false
};
var approvalCancelSchema = {
  type: "object",
  required: ["approvalId"],
  properties: { ...approvalIdProperty },
  additionalProperties: false
};
var APPROVAL_AWAIT_COMMAND = "approval.await";
var APPROVAL_CANCEL_COMMAND = "approval.cancel";
var POLICY_SNAPSHOT_COMMAND = "policy.snapshot";
var approvalCommands = {
  [APPROVAL_AWAIT_COMMAND]: cmd(approvalAwaitSchema, {
    description: "Wait for the GM's pending decision on an earlier command and return its outcome.",
    discovery: false
  }),
  [APPROVAL_CANCEL_COMMAND]: cmd(approvalCancelSchema, {
    description: "Withdraw a command that is still waiting for the GM's decision.",
    sideEffect: true,
    discovery: false
  }),
  [POLICY_SNAPSHOT_COMMAND]: cmd(emptyObjectSchema, {
    description: "Return the GM client's current per-command behavior snapshot used by discovery.",
    discovery: false
  })
};

// packages/protocol/src/schemas/canvas.js
var panPositionProperties = {
  x: { type: "number" },
  y: { type: "number" },
  scale: { type: "number" }
};
var panFitProperty = { fit: { type: "boolean", const: true } };
var canvasCommands = {
  "canvas.capture": cmd(
    {
      type: "object",
      required: [],
      properties: {
        size: {
          type: "integer",
          minimum: RENDERED_IMAGE_MIN_DIMENSION,
          maximum: RENDERED_IMAGE_MAX_DIMENSION
        },
        format: { type: "string", enum: RENDERED_IMAGE_FORMATS }
      },
      additionalProperties: false
    },
    {
      description: "Capture the GM client's current view as an image with lighting and vision as the GM sees them."
    }
  ),
  "canvas.pan": cmd(
    {
      type: "object",
      description: "Either fit, or a position of x, y and scale; fit cannot be combined with x, y or scale.",
      required: [],
      properties: { ...panPositionProperties, ...panFitProperty },
      additionalProperties: false,
      minProperties: 1,
      oneOf: [
        { type: "object", required: ["fit"], properties: panFitProperty, additionalProperties: false },
        { type: "object", required: [], properties: panPositionProperties, additionalProperties: false }
      ]
    },
    { description: "Scroll and zoom the GM client's view of its current scene.", sideEffect: true }
  ),
  "canvas.view-scene": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    {
      description: "Switch the scene the GM client views without activating it for players.",
      sideEffect: true
    }
  )
};

// packages/protocol/src/schemas/cards.js
var cardBackSchema = {
  type: "object",
  required: [],
  properties: {
    name: { type: "string" },
    // blank:true, ABSENT when unset — no minLength
    text: { type: "string" },
    img: { type: ["string", "null"], minLength: 1 }
  },
  additionalProperties: false
};
var cardFaceSchema = {
  type: "object",
  required: [],
  properties: {
    name: { type: "string" },
    text: { type: "string" },
    img: { type: ["string", "null"], minLength: 1 }
  },
  additionalProperties: false
};
var cardCreateSchema = {
  type: "object",
  required: ["name"],
  // StringField blank:false with no initial (executed: "" and "   " rejected)
  properties: {
    name: { type: "string", minLength: 1 },
    description: { type: "string" },
    type: { type: "string", minLength: 1 },
    system: freeformObjectSchema,
    suit: { type: "string" },
    // blank IS legal in Foundry — no minLength (over-refusal otherwise)
    value: { type: ["number", "null"] },
    // a NumberField: "K" is rejected by Foundry itself
    back: cardBackSchema,
    faces: { type: "array", items: cardFaceSchema },
    face: { type: ["integer", "null"], minimum: 0 },
    // -1 silently clamps to face 0
    width: { type: ["integer", "null"], minimum: 1 },
    // v14 clamps 0/-2 to 1; v13 throws
    height: { type: ["integer", "null"], minimum: 1 },
    rotation: { type: "number", minimum: 0, exclusiveMaximum: 360 },
    sort: { type: "integer" },
    flags: freeformObjectSchema
    // NO `drawn`, NO `origin` (movement state — the action verbs only), NO `img` (derived getter)
  },
  additionalProperties: false
};
var cardPatchSchema = patchFrom(cardCreateSchema, { omit: ["type"] });
var cardsDataSchema = {
  type: "object",
  required: ["name", "type"],
  // `type` has NO initial — Foundry throws without it
  properties: {
    name: { type: "string", minLength: 1 },
    type: { type: "string", enum: ["deck", "hand", "pile"] },
    // bridge POLICY — see the note above
    description: { type: "string" },
    img: { type: ["string", "null"], minLength: 1 },
    // nullable, NOT blankable (--clear-img → null)
    system: freeformObjectSchema,
    width: { type: ["integer", "null"], minimum: 1 },
    height: { type: ["integer", "null"], minimum: 1 },
    rotation: { type: "number", minimum: 0, exclusiveMaximum: 360 },
    displayCount: { type: "boolean" },
    folder: { type: ["string", "null"], minLength: 1 },
    sort: { type: "integer" },
    flags: freeformObjectSchema,
    cards: { type: "array", items: cardCreateSchema }
  },
  additionalProperties: false
};
var cardsPatchSchema = patchFrom(cardsDataSchema, { omit: ["type", "cards"] });
var CARDS_DELETE_CHAT_STATUSES = deepFreeze(["dispatched", "unknown", "not-requested"]);
var CARDS_RECALL_STATUSES = deepFreeze(["not-executed", "confirmed", "unconfirmed", "not-verified"]);
var CARDS_RECALL_CONSEQUENCE_SCOPES = deepFreeze(["applied", "prospective", "unknown"]);
var CARDS_DRAW_MODES = deepFreeze(["top", "bottom", "random"]);
var CARDS_ACTION_CHAT_STATUSES = deepFreeze([
  "dispatched",
  "not-requested",
  "not-dispatched",
  "unknown"
]);
var CARDS_ACTION_MUTATION_OUTCOMES = deepFreeze(["committed", "partial", "unknown", "not-executed"]);
var CARDS_ACTION_RECONCILIATIONS = deepFreeze(["confirmed", "best-effort", "not-executed"]);
var cardsActionChatProperty = { chat: { type: "boolean" } };
var cardsMoveCountProperty = { count: { type: "integer", minimum: 1 } };
var cardsIdSchema = {
  type: "object",
  required: ["cardsId"],
  properties: { cardsId: { type: "string", minLength: 1 } },
  additionalProperties: false
};
var cardsCommands = {
  "cards.list": cmd(folderFilteredListSchema, {
    description: "List the card stacks with optional name and folder filters and pagination."
  }),
  "cards.get": cmd(cardsIdSchema, { description: "Read one card stack with its cards." }),
  "cards.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty },
      additionalProperties: false
    },
    { description: "Read several card stacks by id in one request." }
  ),
  "cards.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: cardsDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a card stack.", mutation: true }
  ),
  "cards.update": cmd(
    {
      type: "object",
      required: ["cardsId", "patch"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        patch: cardsPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a card stack.", mutation: true }
  ),
  "cards.clone": cmd(
    {
      type: "object",
      required: ["cardsId"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        patch: cardsPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    {
      description: "Duplicate a card stack; the copied cards get new ids and arrive undrawn while keeping their origin.",
      mutation: true
    }
  ),
  "cards.import-from-compendium": cmd(compendiumImportSchema(cardsPatchSchema), {
    description: "Import a card stack from a compendium pack into the world.",
    mutation: true
  }),
  "cards.delete": cmd(
    {
      type: "object",
      required: ["cardsId"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    {
      description: "Delete a card stack after Foundry recalls its cards to their origin stacks.",
      mutation: true
    }
  ),
  "cards.ownership.set": cmd(ownershipSetSchema("cardsId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a card stack.",
    mutation: true
  }),
  "cards.shuffle": cmd(
    {
      type: "object",
      required: ["cardsId"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Shuffle the cards of a stack.", mutation: true }
  ),
  "cards.reset": cmd(
    {
      type: "object",
      required: ["cardsId"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    {
      description: "Recall a stack: a deck pulls its cards back from every other stack, a hand or pile returns its cards to their origin deck.",
      mutation: true
    }
  ),
  "cards.deal": cmd(
    {
      type: "object",
      required: ["cardsId", "to", "idempotencyKey"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        to: {
          type: "array",
          minItems: 1,
          items: { type: "string", minLength: 1 }
        },
        ...cardsMoveCountProperty,
        how: { type: "string", enum: [...CARDS_DRAW_MODES] },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Deal a number of cards from a stack into each destination stack.", mutation: true }
  ),
  "cards.draw": cmd(
    {
      type: "object",
      required: ["cardsId", "from", "idempotencyKey"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        from: { type: "string", minLength: 1 },
        ...cardsMoveCountProperty,
        how: { type: "string", enum: [...CARDS_DRAW_MODES] },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Draw cards from a source stack into the target stack.", mutation: true }
  ),
  "cards.pass": cmd(
    {
      type: "object",
      required: ["cardsId", "to", "cardIds", "idempotencyKey"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        to: { type: "string", minLength: 1 },
        cardIds: {
          type: "array",
          minItems: 1,
          maxItems: CARDS_PASS_MAX_IDS,
          items: { type: "string", minLength: 1 }
        },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    {
      description: "Pass named cards from a stack to a destination stack without an availability check.",
      mutation: true
    }
  ),
  "cards.card.list": cmd(
    {
      type: "object",
      required: [],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the cards of a stack." }
  ),
  "cards.card.get": cmd(
    {
      type: "object",
      required: ["cardsId", "cardId"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        cardId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one card of a stack." }
  ),
  "cards.card.create": cmd(
    {
      type: "object",
      required: ["cardsId", "data"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        data: cardCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a card to a stack.", mutation: true }
  ),
  "cards.card.update": cmd(
    {
      type: "object",
      required: ["cardsId", "cardId", "patch"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        cardId: { type: "string", minLength: 1 },
        patch: cardPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a card.", mutation: true }
  ),
  "cards.card.clone": cmd(
    {
      type: "object",
      required: ["cardsId", "cardId"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        cardId: { type: "string", minLength: 1 },
        patch: cardPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a card inside its stack, keeping its drawn state and origin.", mutation: true }
  ),
  "cards.card.delete": cmd(
    {
      type: "object",
      required: ["cardsId", "cardId"],
      properties: {
        cardsId: { type: "string", minLength: 1 },
        cardId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a card from a stack.", mutation: true }
  )
};

// packages/protocol/src/schemas/chat.js
var CHAT_CAPTURE_STATUSES = deepFreeze([
  "captured",
  "partial",
  "not-created",
  "not-requested",
  "unknown"
]);
var chatMessageCreateSchema = {
  type: "object",
  required: [],
  properties: {
    content: { type: "string" },
    speaker: freeformObjectSchema,
    whisper: { type: "array", items: { type: "string", minLength: 1 } },
    blind: { type: "boolean" },
    style: { type: "number", enum: [0, 1, 2, 3] },
    // CHAT_MESSAGE_STYLES (verified v13)
    flavor: { type: "string" },
    sound: { type: ["string", "null"], minLength: 1 },
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var chatRollSchema = {
  type: "object",
  required: ["formula"],
  properties: {
    formula: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var chatMessageIdSchema = {
  type: "object",
  required: ["messageId"],
  properties: {
    messageId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var chatCommands = {
  "chat.list": cmd(paginatedListSchema, { description: "List chat messages newest first with pagination." }),
  "chat.get": cmd(chatMessageIdSchema, { description: "Read one chat message by id." }),
  "chat.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: chatMessageCreateSchema,
        roll: chatRollSchema,
        // OPTIONAL sibling of data (NOT a document field)
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Post a chat message as the connected GM.", mutation: true }
  ),
  "chat.delete": cmd(
    {
      type: "object",
      required: ["messageId"],
      properties: {
        messageId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a chat message.", mutation: true }
  ),
  "chat.flush": cmd(
    {
      type: "object",
      required: [],
      properties: { ...dryRunProperty },
      additionalProperties: false
    },
    { description: "Delete the entire chat log of the world.", mutation: true }
  )
};

// packages/protocol/src/schemas/combat.js
var combatDataSchema = {
  type: "object",
  required: [],
  // every field has a working Foundry initial — `combat.create {}` is legal
  properties: {
    name: { type: "string" },
    // v14 only (module-gated); blank:true, initial "" → no minLength
    type: { type: "string", minLength: 1 },
    // NOT an enum — `choices` is a runtime function
    system: freeformObjectSchema,
    scene: { type: ["string", "null"], minLength: 1 },
    // bare 16-char id; "" would clean to null
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var combatPatchSchema = patchFrom(combatDataSchema, { omit: ["type"] });
var combatIdSchema = {
  type: "object",
  required: ["combatId"],
  properties: { combatId: { type: "string", minLength: 1 } },
  additionalProperties: false
};
var combatExpectedStateProperties = {
  expectedRound: { type: "integer", minimum: 0 },
  expectedTurn: { type: ["integer", "null"], minimum: 0 }
};
var COMBAT_TRANSITIONS = deepFreeze(["none", "turn", "round"]);
var COMBAT_MUTATION_OUTCOMES = deepFreeze(["committed", "unknown", "not-executed"]);
var COMBAT_ROLL_MODES = deepFreeze(["public", "gm", "blind", "self"]);
var COMBAT_INITIATIVE_SELECTIONS = deepFreeze(["all", "npc"]);
var COMBAT_INITIATIVE_MODES = deepFreeze(["ids", ...COMBAT_INITIATIVE_SELECTIONS]);
function combatAdvanceSchema() {
  return {
    type: "object",
    required: ["combatId", "idempotencyKey"],
    properties: {
      combatId: { type: "string", minLength: 1 },
      ...combatExpectedStateProperties,
      ...dryRunProperty,
      ...idempotencyKeyProperty
    },
    additionalProperties: false
  };
}
function combatActionSchema() {
  return {
    type: "object",
    required: ["combatId"],
    properties: {
      combatId: { type: "string", minLength: 1 },
      ...dryRunProperty,
      ...idempotencyKeyProperty
    },
    additionalProperties: false
  };
}
var combatRollInitiativeSchema = {
  type: "object",
  required: ["combatId", "idempotencyKey"],
  properties: {
    combatId: { type: "string", minLength: 1 },
    combatantIds: { type: "array", minItems: 1, items: { type: "string", minLength: 1 } },
    select: { type: "string", enum: [...COMBAT_INITIATIVE_SELECTIONS] },
    formula: { type: "string", minLength: 1 },
    rollMode: { type: "string", enum: [...COMBAT_ROLL_MODES] },
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  additionalProperties: false
};
var combatSetInitiativeSchema = {
  type: "object",
  required: ["combatId", "combatantId", "initiative"],
  properties: {
    combatId: { type: "string", minLength: 1 },
    combatantId: { type: "string", minLength: 1 },
    initiative: { type: ["number", "null"] },
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  additionalProperties: false
};
var combatantCreateSchema = {
  type: "object",
  required: [],
  // every field has a working Foundry initial — an EMPTY combatant is legal (executed)
  properties: {
    type: { type: "string", minLength: 1 },
    // NOT an enum — `choices` is a runtime function
    system: freeformObjectSchema,
    actorId: { type: ["string", "null"], minLength: 1 },
    tokenId: { type: ["string", "null"], minLength: 1 },
    sceneId: { type: ["string", "null"], minLength: 1 },
    name: { type: "string" },
    // faithful + blank-meaningful → deliberately NO minLength
    img: { type: ["string", "null"], minLength: 1 },
    // "" silently clears → minLength is the guard
    initiative: { type: ["number", "null"] },
    hidden: { type: "boolean" },
    defeated: { type: "boolean" },
    group: { type: ["string", "null"], minLength: 1 },
    // module checks it names a group of THIS combat
    roundJoined: { type: "integer", minimum: 1 },
    // v14 only (module-gated); 0/-3/null are clamped
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var combatantPatchSchema = patchFrom(combatantCreateSchema, { omit: ["type", "initiative"] });
var combatantGroupCreateSchema = {
  type: "object",
  required: [],
  // every field has a working initial — an unnamed empty group is legal (executed)
  properties: {
    type: { type: "string", minLength: 1 },
    system: freeformObjectSchema,
    name: { type: "string" },
    // faithful + blank-meaningful → no minLength
    img: { type: ["string", "null"], minLength: 1 },
    // same silent blank→null coercion as Combatant
    initiative: { type: ["number", "null"] },
    flags: freeformObjectSchema
    // `ownership` rejected by omission — read-only on combat.group.get, no setter.
  },
  additionalProperties: false
};
var combatantGroupPatchSchema = patchFrom(combatantGroupCreateSchema, { omit: ["type"] });
var combatantIdSchema = {
  type: "object",
  required: ["combatId", "combatantId"],
  properties: {
    combatId: { type: "string", minLength: 1 },
    combatantId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var combatantGroupIdSchema = {
  type: "object",
  required: ["combatId", "groupId"],
  properties: {
    combatId: { type: "string", minLength: 1 },
    groupId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var combatCommands = {
  "combat.list": cmd(paginatedListSchema, { description: "List the combat encounters of the world." }),
  "combat.get": cmd(combatIdSchema, { description: "Read one combat encounter with its combatants." }),
  "combat.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: combatDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a combat encounter.", mutation: true }
  ),
  "combat.update": cmd(
    {
      type: "object",
      required: ["combatId", "patch"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        patch: combatPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a combat encounter.", mutation: true }
  ),
  "combat.delete": cmd(
    {
      type: "object",
      required: ["combatId"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a combat encounter.", mutation: true }
  ),
  "combat.start": cmd(combatActionSchema(), {
    description: "Begin an encounter at round 1, turn 0.",
    mutation: true
  }),
  "combat.activate": cmd(combatActionSchema(), {
    description: "Make an encounter the world's active one, deactivating every other active encounter.",
    mutation: true
  }),
  "combat.next-turn": cmd(combatAdvanceSchema(), {
    description: "Advance a combat encounter to the next turn, rolling into the next round at the end of the order.",
    mutation: true
  }),
  "combat.previous-turn": cmd(combatAdvanceSchema(), {
    description: "Rewind a combat encounter to the previous turn, which at turn 0 rewinds the round and at round 1 unstarts the encounter.",
    mutation: true
  }),
  "combat.next-round": cmd(combatAdvanceSchema(), {
    description: "Advance a combat encounter to the next round.",
    mutation: true
  }),
  "combat.previous-round": cmd(combatAdvanceSchema(), {
    description: "Rewind a combat encounter to the previous round, which at round 1 unstarts the encounter.",
    mutation: true
  }),
  "combat.reset-initiative": cmd(combatActionSchema(), {
    description: "Clear the initiative of every combatant in an encounter.",
    mutation: true
  }),
  "combat.roll-initiative": cmd(combatRollInitiativeSchema, {
    description: "Roll initiative for all, NPC-only, or selected combatants through Foundry's own rolls.",
    mutation: true
  }),
  "combat.set-initiative": cmd(combatSetInitiativeSchema, {
    description: "Assign an initiative value to one combatant without rolling or chat.",
    mutation: true
  }),
  "combat.combatant.list": cmd(
    {
      type: "object",
      required: ["combatId"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the combatants of an encounter." }
  ),
  "combat.combatant.get": cmd(combatantIdSchema, { description: "Read one combatant of an encounter." }),
  "combat.combatant.create": cmd(
    {
      type: "object",
      required: ["combatId", "data"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        data: combatantCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a combatant to an encounter.", mutation: true }
  ),
  "combat.combatant.update": cmd(
    {
      type: "object",
      required: ["combatId", "combatantId", "patch"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        combatantId: { type: "string", minLength: 1 },
        patch: combatantPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a combatant.", mutation: true }
  ),
  "combat.combatant.delete": cmd(
    {
      type: "object",
      required: ["combatId", "combatantId"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        combatantId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a combatant from an encounter.", mutation: true }
  ),
  "combat.group.list": cmd(
    {
      type: "object",
      required: ["combatId"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the combatant groups of an encounter." }
  ),
  "combat.group.get": cmd(combatantGroupIdSchema, {
    description: "Read one combatant group of an encounter."
  }),
  "combat.group.create": cmd(
    {
      type: "object",
      required: ["combatId", "data"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        data: combatantGroupCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a combatant group in an encounter.", mutation: true }
  ),
  "combat.group.update": cmd(
    {
      type: "object",
      required: ["combatId", "groupId", "patch"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        groupId: { type: "string", minLength: 1 },
        patch: combatantGroupPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a combatant group.", mutation: true }
  ),
  "combat.group.delete": cmd(
    {
      type: "object",
      required: ["combatId", "groupId"],
      properties: {
        combatId: { type: "string", minLength: 1 },
        groupId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a combatant group of an encounter.", mutation: true }
  )
};

// packages/protocol/src/schemas/compendium.js
var compendiumCommands = {
  "compendium.list": cmd(paginatedListSchema, {
    description: "List the compendium packs available to the world."
  }),
  "compendium.index": cmd(
    {
      type: "object",
      required: ["pack"],
      properties: {
        pack: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        exact: { type: "boolean" },
        fields: { type: "array", items: { type: "string" } },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "Read the index of a compendium pack with optional filters." }
  ),
  "compendium.get": cmd(
    {
      type: "object",
      required: ["pack", "entryId"],
      properties: {
        pack: { type: "string", minLength: 1 },
        entryId: { type: "string", minLength: 1 },
        ...compendiumIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read one document from a compendium pack." }
  ),
  "compendium.get-many": cmd(
    {
      type: "object",
      required: ["pack", "ids"],
      properties: {
        pack: { type: "string", minLength: 1 },
        ...batchIdsProperty,
        ...compendiumIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read several documents of one compendium pack in one request." }
  )
};

// packages/protocol/src/schemas/document.js
var documentCommands = {
  "document.resolve": cmd(
    {
      type: "object",
      required: ["uuid"],
      properties: {
        uuid: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    {
      description: "Map a document UUID to its canonical form and the get command and parameters that read it."
    }
  )
};

// packages/protocol/src/schemas/file.js
var dataPathSchema = {
  type: "string",
  minLength: 0
};
var nonEmptyDataPathSchema = {
  type: "string",
  minLength: 1
};
var fileEncodingSchema = {
  type: "string",
  enum: ["text", "base64"]
};
var AUDIT_FILE_SCOPES = deepFreeze([
  "scene",
  "actor",
  "item",
  "journal",
  "playlist",
  "macro",
  "table",
  "combat",
  "cards"
]);
var auditFilesSchema = {
  type: "object",
  required: [],
  properties: {
    scope: {
      type: "array",
      minItems: 1,
      items: { type: "string", enum: [...AUDIT_FILE_SCOPES] }
    },
    ...paginationProperties
  },
  additionalProperties: false
};
var REFERENCE_SCOPES = deepFreeze([...AUDIT_FILE_SCOPES, "folder", "setting", "chat"]);
var REFERENCE_DEFAULT_SCOPES = deepFreeze(REFERENCE_SCOPES.filter((scope) => scope !== "chat"));
var worldReferencesSchema = {
  type: "object",
  required: ["uuid"],
  properties: {
    uuid: { type: "string", minLength: 1 },
    scope: {
      type: "array",
      minItems: 1,
      items: { type: "string", enum: [...REFERENCE_SCOPES] }
    },
    ...paginationProperties
  },
  additionalProperties: false
};
var fileCommands = {
  "file.list": cmd(
    {
      type: "object",
      description: "List a data-source directory. Default: the single named directory (paginated via limit/offset). With recursive:true it walks subdirectories depth-first (pre-order) bounded by maxDepth (dirs at the boundary are listed but not descended) and maxEntries (a hard cap on returned entries; hitting it sets truncated:true + truncatedAt). In recursive mode limit/offset are ignored \u2014 maxEntries is the cap.",
      required: ["path"],
      properties: {
        path: dataPathSchema,
        recursive: { type: "boolean" },
        maxDepth: { type: "integer", minimum: 1, maximum: 10 },
        maxEntries: { type: "integer", minimum: 1, maximum: 2e3 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List a directory of Foundry's managed data source, optionally recursively." }
  ),
  "file.stat": cmd(
    {
      type: "object",
      required: ["path"],
      properties: {
        path: dataPathSchema
      },
      additionalProperties: false
    },
    { description: "Read the size and kind of a managed data path." }
  ),
  "file.size": cmd(
    {
      type: "object",
      required: ["path"],
      properties: {
        path: nonEmptyDataPathSchema
      },
      additionalProperties: false
    },
    { description: "Report the size in bytes the server reports for a managed data file." }
  ),
  "file.read": cmd(
    {
      type: "object",
      required: ["path", "encoding"],
      properties: {
        path: nonEmptyDataPathSchema,
        encoding: fileEncodingSchema
      },
      additionalProperties: false
    },
    { description: "Read the content of a managed data file as text or base64." }
  ),
  "file.mkdir": cmd(
    {
      type: "object",
      required: ["path"],
      properties: {
        path: nonEmptyDataPathSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Create a directory inside the active world's managed data tree.", mutation: true }
  ),
  "file.upload": cmd(
    {
      type: "object",
      description: "Upload a file to the Foundry data source. Size-capped: default 100 MiB raw (before base64), configurable up to 512 MiB via the daemon's uploadLimitBytes config key. An over-limit payload returns PAYLOAD_TOO_LARGE. Read the effective limit before a large upload via system.info result.limits.uploadBytes.",
      required: ["path", "contentBase64"],
      properties: {
        path: nonEmptyDataPathSchema,
        contentBase64: { type: "string", minLength: 1 },
        mimeType: { type: "string", minLength: 1 },
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Upload a file into the active world's managed data tree.", mutation: true }
  ),
  "file.delete": cmd(
    {
      type: "object",
      required: ["path"],
      properties: {
        path: nonEmptyDataPathSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a file inside the active world's managed data tree.", mutation: true }
  ),
  "file.move": cmd(
    {
      type: "object",
      required: ["from", "to"],
      properties: {
        from: nonEmptyDataPathSchema,
        to: nonEmptyDataPathSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    {
      description: "Move or rename a file inside the active world's managed data tree where Foundry supports it.",
      mutation: true
    }
  )
};
var worldAuditCommands = {
  "world.audit-files": cmd(auditFilesSchema, {
    description: "Report document references that point at files missing from the data source."
  }),
  "world.references": cmd(worldReferencesSchema, {
    description: "Report where stored world data references a document, by its UUID."
  })
};

// packages/protocol/src/schemas/folder.js
var folderListSchema = {
  type: "object",
  required: [],
  properties: {
    type: { type: "string", minLength: 1 },
    ...nameFilterProperty,
    ...paginationProperties
  },
  additionalProperties: false
};
var folderSortingSchema = { type: "string", enum: ["a", "m"] };
var folderColorSchema = { type: ["string", "null"], minLength: 1 };
var folderMutableFields = {
  name: { type: "string", minLength: 1 },
  description: { type: "string" },
  color: folderColorSchema,
  sorting: folderSortingSchema,
  sort: { type: "number" },
  folder: nullableStringSchema,
  flags: freeformObjectSchema
};
var folderCreateSchema = {
  type: "object",
  required: ["data"],
  properties: {
    data: {
      type: "object",
      required: ["name", "type"],
      properties: {
        ...folderMutableFields,
        type: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  additionalProperties: false
};
var folderUpdateSchema = {
  type: "object",
  required: ["folderId", "patch"],
  properties: {
    folderId: { type: "string", minLength: 1 },
    patch: {
      type: "object",
      required: [],
      properties: { ...folderMutableFields },
      additionalProperties: false,
      minProperties: 1
    },
    ...dryRunProperty
  },
  additionalProperties: false
};
var folderDeleteSchema = {
  type: "object",
  required: ["folderId"],
  properties: {
    folderId: { type: "string", minLength: 1 },
    deleteSubfolders: { type: "boolean" },
    deleteContents: { type: "boolean" },
    force: { type: "boolean" },
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  additionalProperties: false
};
var folderIdSchema = {
  type: "object",
  required: ["folderId"],
  properties: {
    folderId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var folderCommands = {
  "folder.list": cmd(folderListSchema, {
    description: "List the folders of the world, optionally by document type."
  }),
  "folder.get": cmd(folderIdSchema, { description: "Read one folder by id." }),
  "folder.create": cmd(folderCreateSchema, {
    description: "Create a folder for a document type.",
    mutation: true
  }),
  "folder.update": cmd(folderUpdateSchema, {
    description: "Patch the stored fields of a folder.",
    mutation: true
  }),
  "folder.delete": cmd(folderDeleteSchema, {
    description: "Delete a folder, keeping or removing its contents as requested.",
    mutation: true
  })
};

// packages/protocol/src/schemas/game.js
var gameCommands = {
  "game.pause": cmd(
    {
      type: "object",
      required: ["paused"],
      properties: {
        paused: { type: "boolean" },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Pause or unpause the game for every connected client.", mutation: true }
  )
};

// packages/protocol/src/schemas/image.js
var imageCommands = {
  "image.show": cmd(
    {
      type: "object",
      required: ["src"],
      properties: {
        src: { type: "string", minLength: 1 },
        title: { type: "string", minLength: 1 },
        ...userIdsProperty
      },
      additionalProperties: false
    },
    { description: "Open an image popout in the browsers of connected users.", sideEffect: true }
  )
};

// packages/protocol/src/schemas/item.js
var itemCommands = {
  "item.list": cmd(folderFilteredListSchema, {
    description: "List the world items with optional name and folder filters and pagination."
  }),
  "item.get": cmd(
    {
      type: "object",
      required: ["itemId"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        ...itemGetIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read one world item by id." }
  ),
  "item.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty, ...itemGetIncludeProperty },
      additionalProperties: false
    },
    { description: "Read several world items by id in one request." }
  ),
  "item.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: itemDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Create a world item.", mutation: true }
  ),
  "item.update": cmd(
    {
      type: "object",
      required: ["itemId", "patch"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        patch: itemPatchSchema,
        ...dryRunProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a world item.", mutation: true }
  ),
  "item.delete": cmd(
    {
      type: "object",
      required: ["itemId"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a world item.", mutation: true }
  ),
  "item.clone": cmd(
    {
      type: "object",
      required: ["itemId"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        patch: itemPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a world item, optionally with field overrides.", mutation: true }
  ),
  "item.import-from-compendium": cmd(compendiumImportSchema(itemPatchSchema), {
    description: "Import an item from a compendium pack into the world.",
    mutation: true
  }),
  "item.ownership.set": cmd(ownershipSetSchema("itemId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a world item.",
    mutation: true
  }),
  ...batchWriteCommands("item", {
    noun: "item",
    scopeProperties: emptyScopeProperties,
    patchSchema: itemPatchSchema,
    verbs: ["update-many", "delete-many"]
  }),
  "item.effect.list": cmd(
    {
      type: "object",
      required: ["itemId"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the active effects of a world item." }
  ),
  "item.effect.get": cmd(
    {
      type: "object",
      required: ["itemId", "effectId"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one active effect of a world item." }
  ),
  "item.effect.create": cmd(
    {
      type: "object",
      required: ["itemId", "data"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        data: effectCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create an active effect on a world item.", mutation: true }
  ),
  "item.effect.update": cmd(
    {
      type: "object",
      required: ["itemId", "effectId", "patch"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch an active effect of a world item.", mutation: true }
  ),
  "item.effect.delete": cmd(
    {
      type: "object",
      required: ["itemId", "effectId"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an active effect of a world item.", mutation: true }
  ),
  "item.effect.clone": cmd(
    {
      type: "object",
      required: ["itemId", "effectId"],
      properties: {
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an active effect of a world item.", mutation: true }
  ),
  ...batchWriteCommands("item.effect", {
    noun: "item effect",
    scopeProperties: itemScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  })
};

// packages/protocol/src/schemas/journal.js
var journalIdSchema = {
  type: "object",
  required: ["journalId"],
  properties: {
    journalId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var journalPageTextSchema = {
  type: "object",
  required: [],
  properties: {
    content: { type: "string" },
    markdown: { type: "string" },
    format: { type: "number", enum: [1, 2] }
  },
  additionalProperties: false,
  minProperties: 1
};
var journalPageTitleSchema = {
  type: "object",
  required: [],
  properties: {
    show: { type: "boolean" },
    level: { type: "integer", minimum: 1, maximum: 6 }
  },
  additionalProperties: false,
  minProperties: 1
};
var journalPageImageSchema = {
  type: "object",
  required: [],
  properties: {
    caption: { type: "string" }
  },
  additionalProperties: false,
  minProperties: 1
};
var journalPageVideoSchema = {
  type: "object",
  required: [],
  properties: {
    controls: { type: "boolean" },
    loop: { type: "boolean" },
    autoplay: { type: "boolean" },
    volume: { type: "number", minimum: 0, maximum: 1 },
    timestamp: { type: ["number", "null"], minimum: 0 },
    width: { type: ["integer", "null"], exclusiveMinimum: 0 },
    height: { type: ["integer", "null"], exclusiveMinimum: 0 }
  },
  additionalProperties: false,
  minProperties: 1
};
var journalPageCreateSchema = {
  type: "object",
  required: ["name", "type"],
  properties: {
    name: { type: "string", minLength: 1 },
    type: { type: "string", minLength: 1 },
    sort: { type: "number" },
    text: journalPageTextSchema,
    title: journalPageTitleSchema,
    image: journalPageImageSchema,
    video: journalPageVideoSchema,
    src: { type: ["string", "null"], minLength: 1 },
    category: nullableStringSchema,
    system: freeformObjectSchema,
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var journalPagePatchSchema = patchFrom(journalPageCreateSchema, {
  prepend: { id: { type: "string", minLength: 1 } }
});
var journalPageOwnPatchSchema = patchFrom(journalPageCreateSchema);
var journalPageIdSchema = {
  type: "object",
  required: ["journalId", "pageId"],
  properties: {
    journalId: { type: "string", minLength: 1 },
    pageId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var journalDataSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1 },
    folder: nullableStringSchema,
    sort: { type: "number" },
    pages: {
      type: "array",
      items: journalPageCreateSchema
    },
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var journalPatchSchema = {
  type: "object",
  required: [],
  properties: {
    name: { type: "string", minLength: 1 },
    folder: nullableStringSchema,
    sort: { type: "number" },
    pages: {
      type: "array",
      items: journalPagePatchSchema,
      minItems: 1
    },
    deletePageIds: {
      type: "array",
      items: { type: "string", minLength: 1 },
      minItems: 1
    },
    flags: freeformObjectSchema
  },
  additionalProperties: false,
  minProperties: 1
};
var journalCategoryCreateSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string" },
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var journalCategoryPatchSchema = patchFrom(journalCategoryCreateSchema);
var journalCategoryIdSchema = {
  type: "object",
  required: ["journalId", "categoryId"],
  properties: {
    journalId: { type: "string", minLength: 1 },
    categoryId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var journalDocumentPatchSchema = {
  type: "object",
  required: [],
  properties: {
    name: { type: "string", minLength: 1 },
    folder: nullableStringSchema,
    sort: { type: "number" },
    flags: freeformObjectSchema
    // NO `pages` / `deletePageIds` — see the note above.
  },
  additionalProperties: false,
  minProperties: 1
};
var journalClonePatchSchema = {
  type: "object",
  required: [],
  properties: {
    name: { type: "string", minLength: 1 },
    folder: nullableStringSchema,
    sort: { type: "number" }
  },
  additionalProperties: false,
  minProperties: 1
};
var journalCommands = {
  "journal.list": cmd(folderFilteredListSchema, {
    description: "List the journal entries with optional name and folder filters and pagination."
  }),
  "journal.get": cmd(journalIdSchema, { description: "Read one journal entry with its pages." }),
  "journal.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty },
      additionalProperties: false
    },
    { description: "Read several journal entries by id in one request." }
  ),
  "journal.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: journalDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a journal entry with its pages.", mutation: true }
  ),
  "journal.update": cmd(
    {
      type: "object",
      required: ["journalId", "patch"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        patch: journalPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch a journal entry and its pages.", mutation: true }
  ),
  "journal.delete": cmd(
    {
      type: "object",
      required: ["journalId"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a journal entry.", mutation: true }
  ),
  "journal.clone": cmd(
    {
      type: "object",
      required: ["journalId"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        patch: journalClonePatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a journal entry, optionally with field overrides.", mutation: true }
  ),
  "journal.import-from-compendium": cmd(compendiumImportSchema(journalDocumentPatchSchema), {
    description: "Import a journal entry from a compendium pack into the world.",
    mutation: true
  }),
  "journal.show": cmd(
    {
      type: "object",
      required: ["journalId"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        force: { type: "boolean" },
        ...userIdsProperty
      },
      additionalProperties: false
    },
    {
      description: "Open a journal entry or one of its pages in the browsers of connected users.",
      sideEffect: true
    }
  ),
  "journal.ownership.set": cmd(
    ownershipSetSchema("journalId", {
      levelSchema: journalOwnershipLevelSchema,
      extraProperties: { pageId: { type: "string", minLength: 1 } }
    }),
    { description: "Set the ownership levels of a journal entry or one of its pages.", mutation: true }
  ),
  ...batchWriteCommands("journal", {
    noun: "journal entry",
    scopeProperties: emptyScopeProperties,
    patchSchema: journalDocumentPatchSchema,
    verbs: ["update-many", "delete-many"]
  }),
  "journal.page.list": cmd(
    {
      type: "object",
      required: ["journalId"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the pages of a journal entry with optional name filter and pagination." }
  ),
  "journal.page.get": cmd(journalPageIdSchema, { description: "Read one page of a journal entry." }),
  "journal.page.create": cmd(
    {
      type: "object",
      required: ["journalId", "data"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        data: journalPageCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a page in a journal entry.", mutation: true }
  ),
  "journal.page.update": cmd(
    {
      type: "object",
      required: ["journalId", "pageId", "patch"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        pageId: { type: "string", minLength: 1 },
        patch: journalPageOwnPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch one page of a journal entry.", mutation: true }
  ),
  "journal.page.delete": cmd(
    {
      type: "object",
      required: ["journalId", "pageId"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        pageId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete one page of a journal entry.", mutation: true }
  ),
  "journal.category.list": cmd(
    {
      type: "object",
      required: ["journalId"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the page categories of a journal entry." }
  ),
  "journal.category.get": cmd(journalCategoryIdSchema, {
    description: "Read one page category of a journal entry."
  }),
  "journal.category.create": cmd(
    {
      type: "object",
      required: ["journalId", "data"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        data: journalCategoryCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a page category in a journal entry.", mutation: true }
  ),
  "journal.category.update": cmd(
    {
      type: "object",
      required: ["journalId", "categoryId", "patch"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        categoryId: { type: "string", minLength: 1 },
        patch: journalCategoryPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch a page category of a journal entry.", mutation: true }
  ),
  "journal.category.delete": cmd(
    {
      type: "object",
      required: ["journalId", "categoryId"],
      properties: {
        journalId: { type: "string", minLength: 1 },
        categoryId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a page category of a journal entry.", mutation: true }
  )
};

// packages/protocol/src/schemas/macro.js
var macroTypeSchema = { type: "string", enum: ["script", "chat"] };
var macroScopeSchema = { type: "string", enum: ["global", "actors", "actor"] };
var macroDataSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1 },
    type: macroTypeSchema,
    command: { type: "string" },
    img: { type: ["string", "null"], minLength: 1 },
    folder: nullableStringSchema,
    scope: macroScopeSchema,
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var macroPatchSchema = patchFrom(macroDataSchema);
var macroExecuteArgsSchema = {
  ...freeformObjectSchema,
  propertyNames: { pattern: "^[A-Za-z_$][A-Za-z0-9_$]*$" }
};
var macroExecuteScopeSchema = {
  type: "object",
  required: [],
  properties: {
    actorId: { type: "string", minLength: 1 },
    sceneId: { type: "string", minLength: 1 },
    tokenId: { type: "string", minLength: 1 },
    args: macroExecuteArgsSchema
  },
  additionalProperties: false,
  minProperties: 1
};
var macroIdSchema = {
  type: "object",
  required: ["macroId"],
  properties: {
    macroId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var macroCommands = {
  "macro.list": cmd(folderFilteredListSchema, {
    description: "List the macros with optional name and folder filters and pagination."
  }),
  "macro.get": cmd(macroIdSchema, { description: "Read one macro including its command body." }),
  "macro.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty },
      additionalProperties: false
    },
    { description: "Read several macros by id in one request." }
  ),
  "macro.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: macroDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a chat or script macro.", mutation: true }
  ),
  "macro.update": cmd(
    {
      type: "object",
      required: ["macroId", "patch"],
      properties: {
        macroId: { type: "string", minLength: 1 },
        patch: macroPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a macro.", mutation: true }
  ),
  "macro.delete": cmd(
    {
      type: "object",
      required: ["macroId"],
      properties: {
        macroId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a macro.", mutation: true }
  ),
  "macro.clone": cmd(
    {
      type: "object",
      required: ["macroId"],
      properties: {
        macroId: { type: "string", minLength: 1 },
        patch: macroPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a macro, optionally with field overrides.", mutation: true }
  ),
  "macro.execute": cmd(
    {
      type: "object",
      required: ["macroId"],
      properties: {
        macroId: { type: "string", minLength: 1 },
        scope: macroExecuteScopeSchema,
        timeoutMs: { type: "integer", minimum: 1, maximum: MACRO_EXECUTE_TIMEOUT_MAX_MS },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Run a macro in the GM client and wait for it to finish.", mutation: true }
  ),
  "macro.approve": cmd(
    {
      type: "object",
      required: ["macroId"],
      properties: {
        macroId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description: "Set the GM as the approver of a script macro so users other than its author can run it.",
      mutation: true
    }
  ),
  "macro.approve-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: {
        ...batchWriteIdsProperty,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description: "Set the GM as the approver of several script macros in one request and report each outcome.",
      mutation: true
    }
  ),
  "macro.import-from-compendium": cmd(compendiumImportSchema(macroPatchSchema), {
    description: "Import a macro from a compendium pack into the world.",
    mutation: true
  }),
  "macro.ownership.set": cmd(ownershipSetSchema("macroId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a macro.",
    mutation: true
  })
};

// packages/protocol/src/schemas/playlist.js
var playlistSoundCreateSchema = {
  type: "object",
  required: ["path"],
  // name optional — Foundry derives it from path
  properties: {
    name: { type: "string", minLength: 1 },
    description: { type: "string" },
    path: { type: ["string", "null"], minLength: 1 },
    channel: { type: ["string", "null"], enum: ["music", "environment", "interface", null] },
    playing: { type: "boolean" },
    pausedTime: { type: ["number", "null"] },
    repeat: { type: "boolean" },
    volume: { type: "number" },
    // linear 0–1; scaling verified live
    fade: { type: ["number", "null"] },
    sort: { type: "number" },
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var playlistSoundPatchSchema = patchFrom(playlistSoundCreateSchema);
var playlistSoundIdSchema = {
  type: "object",
  required: ["playlistId", "soundId"],
  properties: {
    playlistId: { type: "string", minLength: 1 },
    soundId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var playlistDataSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1 },
    description: { type: "string" },
    mode: { type: "number", enum: [-1, 0, 1, 2] },
    // PLAYLIST_MODES (verified v13)
    playing: { type: "boolean" },
    fade: { type: ["number", "null"] },
    channel: { type: "string", enum: ["music", "environment", "interface"] },
    // AUDIO_CHANNELS keys (verified v13)
    sorting: { type: "string", enum: ["a", "m"] },
    // PLAYLIST_SORT_MODES (verified v13)
    seed: { type: ["number", "null"] },
    folder: nullableStringSchema,
    sort: { type: "number" },
    flags: freeformObjectSchema,
    sounds: { type: "array", items: playlistSoundCreateSchema }
  },
  additionalProperties: false
};
var playlistPatchSchema = patchFrom(playlistDataSchema, { omit: ["sounds"] });
var playlistIdSchema = {
  type: "object",
  required: ["playlistId"],
  properties: { playlistId: { type: "string", minLength: 1 } },
  additionalProperties: false
};
var playlistCommands = {
  "playlist.list": cmd(folderFilteredListSchema, {
    description: "List the playlists with optional name and folder filters and pagination."
  }),
  "playlist.get": cmd(playlistIdSchema, { description: "Read one playlist with its sounds." }),
  "playlist.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty },
      additionalProperties: false
    },
    { description: "Read several playlists by id in one request." }
  ),
  "playlist.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: playlistDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a playlist.", mutation: true }
  ),
  "playlist.update": cmd(
    {
      type: "object",
      required: ["playlistId", "patch"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        patch: playlistPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a playlist.", mutation: true }
  ),
  "playlist.delete": cmd(
    {
      type: "object",
      required: ["playlistId"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a playlist.", mutation: true }
  ),
  "playlist.clone": cmd(
    {
      type: "object",
      required: ["playlistId"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        patch: playlistPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a playlist, optionally with field overrides.", mutation: true }
  ),
  "playlist.import-from-compendium": cmd(compendiumImportSchema(playlistPatchSchema), {
    description: "Import a playlist from a compendium pack into the world.",
    mutation: true
  }),
  "playlist.ownership.set": cmd(ownershipSetSchema("playlistId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a playlist.",
    mutation: true
  }),
  "playlist.sound.list": cmd(
    {
      type: "object",
      required: [],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        path: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the sounds of a playlist." }
  ),
  "playlist.sound.get": cmd(playlistSoundIdSchema, { description: "Read one sound of a playlist." }),
  "playlist.sound.create": cmd(
    {
      type: "object",
      required: ["playlistId", "data"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        data: playlistSoundCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a sound to a playlist.", mutation: true }
  ),
  "playlist.sound.update": cmd(
    {
      type: "object",
      required: ["playlistId", "soundId", "patch"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        patch: playlistSoundPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a playlist sound.", mutation: true }
  ),
  "playlist.sound.delete": cmd(
    {
      type: "object",
      required: ["playlistId", "soundId"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a sound from a playlist.", mutation: true }
  ),
  "playlist.sound.clone": cmd(
    {
      type: "object",
      required: ["playlistId", "soundId"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        patch: playlistSoundPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a sound within its playlist.", mutation: true }
  ),
  "playlist.play": cmd(
    {
      type: "object",
      required: ["playlistId"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Start playback of a playlist.", mutation: true }
  ),
  "playlist.stop": cmd(
    {
      type: "object",
      required: ["playlistId"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Stop playback of a playlist.", mutation: true }
  ),
  "playlist.playNext": cmd(
    {
      type: "object",
      required: ["playlistId"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        direction: { enum: [1, -1] },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Advance a playing playlist to the next or previous sound.", mutation: true }
  ),
  "playlist.sound.play": cmd(
    {
      type: "object",
      required: ["playlistId", "soundId"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Start playback of one sound in a playlist.", mutation: true }
  ),
  "playlist.sound.stop": cmd(
    {
      type: "object",
      required: ["playlistId", "soundId"],
      properties: {
        playlistId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Stop playback of one sound in a playlist.", mutation: true }
  )
};

// packages/protocol/src/schemas/scene-embedded.js
var tokenWriteProperties = {
  actorId: { type: ["string", "null"], minLength: 1 },
  actorLink: { type: "boolean" },
  name: { type: "string", minLength: 1 },
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  rotation: { type: "number" },
  width: { type: "number" },
  height: { type: "number" },
  hidden: { type: "boolean" },
  disposition: { type: "number" },
  texture: freeformObjectSchema,
  light: freeformObjectSchema,
  sight: freeformObjectSchema,
  bar1: freeformObjectSchema,
  bar2: freeformObjectSchema,
  flags: freeformObjectSchema
};
var tokenCreateSchema = {
  type: "object",
  required: [],
  properties: tokenWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var tokenPlacementProperty = {
  placement: {
    type: "object",
    required: [],
    properties: { center: { type: "boolean" }, snap: { type: "boolean" } },
    additionalProperties: false
  }
};
var tokenPatchSchema = {
  type: "object",
  required: [],
  properties: tokenWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var tileWriteProperties = {
  texture: freeformObjectSchema,
  x: { type: "number" },
  y: { type: "number" },
  width: { type: "number" },
  height: { type: "number" },
  rotation: { type: "number" },
  elevation: { type: "number" },
  sort: { type: "number" },
  hidden: { type: "boolean" },
  locked: { type: "boolean" },
  alpha: { type: "number" },
  occlusion: freeformObjectSchema,
  restrictions: freeformObjectSchema,
  flags: freeformObjectSchema
};
var tileCreateSchema = {
  type: "object",
  required: [],
  properties: tileWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var tilePatchSchema = {
  type: "object",
  required: [],
  properties: tileWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var soundWriteProperties = {
  path: { type: ["string", "null"], minLength: 1 },
  x: { type: "number" },
  y: { type: "number" },
  radius: { type: "number" },
  elevation: { type: "number" },
  volume: { type: "number" },
  walls: { type: "boolean" },
  easing: { type: "boolean" },
  repeat: { type: "boolean" },
  hidden: { type: "boolean" },
  darkness: freeformObjectSchema,
  effects: freeformObjectSchema,
  flags: freeformObjectSchema
};
var soundCreateSchema = {
  type: "object",
  required: [],
  properties: soundWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var soundPatchSchema = {
  type: "object",
  required: [],
  properties: soundWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var wallWriteProperties = {
  c: { type: "array", items: { type: "number" } },
  light: { type: "number" },
  sight: { type: "number" },
  sound: { type: "number" },
  move: { type: "number" },
  dir: { type: "number" },
  door: { type: "number" },
  ds: { type: "number" },
  doorSound: { type: "string" },
  threshold: freeformObjectSchema,
  flags: freeformObjectSchema
};
var wallCreateSchema = {
  type: "object",
  required: [],
  properties: wallWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var wallPatchSchema = {
  type: "object",
  required: [],
  properties: wallWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var noteWriteProperties = {
  entryId: nullableStringSchema,
  pageId: nullableStringSchema,
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  sort: { type: "number" },
  texture: freeformObjectSchema,
  iconSize: { type: "number" },
  text: { type: "string" },
  fontFamily: { type: "string" },
  fontSize: { type: "number" },
  textAnchor: { type: "number" },
  textColor: { type: "string" },
  global: { type: "boolean" },
  flags: freeformObjectSchema
};
var noteCreateSchema = {
  type: "object",
  required: [],
  properties: noteWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var notePatchSchema = {
  type: "object",
  required: [],
  properties: noteWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var drawingWriteProperties = {
  shape: freeformObjectSchema,
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  sort: { type: "number" },
  rotation: { type: "number" },
  bezierFactor: { type: "number" },
  fillType: { type: "number" },
  fillColor: { type: "string" },
  fillAlpha: { type: "number" },
  strokeWidth: { type: "number" },
  strokeColor: { type: "string" },
  strokeAlpha: { type: "number" },
  texture: nullableStringSchema,
  text: { type: "string" },
  fontFamily: { type: "string" },
  fontSize: { type: "number" },
  textColor: { type: "string" },
  textAlpha: { type: "number" },
  hidden: { type: "boolean" },
  locked: { type: "boolean" },
  interface: { type: "boolean" },
  flags: freeformObjectSchema
};
var drawingCreateSchema = {
  type: "object",
  required: [],
  properties: drawingWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var drawingPatchSchema = {
  type: "object",
  required: [],
  properties: drawingWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var lightWriteProperties = {
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  rotation: { type: "number" },
  walls: { type: "boolean" },
  vision: { type: "boolean" },
  config: freeformObjectSchema,
  hidden: { type: "boolean" },
  flags: freeformObjectSchema
};
var lightCreateSchema = {
  type: "object",
  required: [],
  properties: lightWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var lightPatchSchema = {
  type: "object",
  required: [],
  properties: lightWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var templateWriteProperties = {
  t: { type: "string" },
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  sort: { type: "number" },
  distance: { type: "number" },
  direction: { type: "number" },
  angle: { type: "number" },
  width: { type: "number" },
  borderColor: { type: "string" },
  fillColor: { type: "string" },
  texture: nullableStringSchema,
  hidden: { type: "boolean" },
  flags: freeformObjectSchema
};
var templateCreateSchema = {
  type: "object",
  required: [],
  properties: templateWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var templatePatchSchema = {
  type: "object",
  required: [],
  properties: templateWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var regionWriteProperties = {
  name: { type: "string" },
  color: { type: "string" },
  shapes: { type: "array", items: freeformObjectSchema },
  elevation: freeformObjectSchema,
  behaviors: { type: "array", items: freeformObjectSchema },
  visibility: { type: "number" },
  locked: { type: "boolean" },
  flags: freeformObjectSchema
};
var regionCreateSchema = {
  type: "object",
  required: [],
  properties: regionWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var regionPatchSchema = {
  type: "object",
  required: [],
  properties: regionWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var regionBehaviorWriteProperties = {
  name: { type: "string" },
  disabled: { type: "boolean" },
  system: freeformObjectSchema,
  flags: freeformObjectSchema
};
var regionBehaviorCreateSchema = {
  type: "object",
  required: ["type"],
  properties: {
    type: { type: "string", minLength: 1 },
    ...regionBehaviorWriteProperties
  },
  additionalProperties: true
};
var regionBehaviorPatchSchema = {
  type: "object",
  required: [],
  properties: regionBehaviorWriteProperties,
  additionalProperties: true,
  minProperties: 1
};
var executableBehaviorTypeSchema = { type: "string", enum: ["executeMacro"] };
var executableBehaviorCreateSchema = {
  type: "object",
  required: ["type"],
  properties: {
    type: executableBehaviorTypeSchema,
    ...regionBehaviorWriteProperties
  },
  additionalProperties: true
};
var executableBehaviorPatchSchema = {
  type: "object",
  required: [],
  properties: {
    type: executableBehaviorTypeSchema,
    ...regionBehaviorWriteProperties
  },
  additionalProperties: true,
  minProperties: 1
};
var nullableNumberSchema = { type: ["number", "null"] };
var levelImageProperties = {
  src: nullableStringSchema,
  tint: { type: "string", minLength: 1 },
  alphaThreshold: { type: "number" }
};
var levelCreateSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1 },
    elevation: {
      type: "object",
      required: [],
      properties: { bottom: nullableNumberSchema, top: nullableNumberSchema },
      additionalProperties: false
    },
    background: {
      type: "object",
      required: [],
      properties: { color: { type: "string", minLength: 1 }, ...levelImageProperties },
      additionalProperties: false
    },
    foreground: {
      type: "object",
      required: [],
      properties: levelImageProperties,
      additionalProperties: false
    },
    fog: {
      type: "object",
      required: [],
      properties: { src: nullableStringSchema },
      additionalProperties: false
    },
    textures: {
      type: "object",
      required: [],
      properties: {
        anchorX: { type: "number" },
        anchorY: { type: "number" },
        offsetX: { type: "integer" },
        offsetY: { type: "integer" },
        fit: { type: "string", minLength: 1 },
        scaleX: { type: "number" },
        scaleY: { type: "number" },
        rotation: { type: "number" }
      },
      additionalProperties: false
    },
    visibility: {
      type: "object",
      required: [],
      properties: { levels: { type: "array", items: { type: "string", minLength: 1 } } },
      additionalProperties: false
    },
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var levelPatchSchema = patchFrom(levelCreateSchema);
var sceneEmbeddedCommands = {
  "scene.token.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties,
        ...tokenDeltaIncludeProperty
      },
      additionalProperties: false
    },
    { description: "List the tokens placed on a scene." }
  ),
  "scene.token.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...tokenIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read one token of a scene." }
  ),
  "scene.token.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: tokenCreateSchema,
        ...tokenPlacementProperty,
        ...tokenDeltaIncludeProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a token on a scene.", mutation: true }
  ),
  "scene.token.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        patch: tokenPatchSchema,
        ...tokenDeltaIncludeProperty,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a token on a scene.", mutation: true }
  ),
  "scene.token.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a token from a scene.", mutation: true }
  ),
  "scene.token.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        patch: tokenPatchSchema,
        ...tokenDeltaIncludeProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a token on its scene, optionally with field overrides.", mutation: true }
  ),
  "scene.token.restore-delta": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description: "Discard every token-level override of an unlinked scene token so it follows its world actor again.",
      mutation: true
    }
  ),
  ...batchWriteCommands("scene.token", {
    noun: "token",
    scopeProperties: sceneScopeProperties,
    createSchema: tokenCreateSchema,
    patchSchema: tokenPatchSchema,
    extraProperties: { "create-many": tokenPlacementProperty }
  }),
  "scene.token.item.list": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the items of the actor behind a scene token." }
  ),
  "scene.token.item.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        ...itemGetIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read one item of the actor behind a scene token." }
  ),
  "scene.token.item.create": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        data: embeddedItemDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Create an item on the actor behind a scene token.", mutation: true }
  ),
  "scene.token.item.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        patch: itemPatchSchema,
        ...dryRunProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Patch an item of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.item.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an item of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.item.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        patch: itemPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an item of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.item.effect.list": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the active effects of an item on a scene token's actor." }
  ),
  "scene.token.item.effect.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one active effect of an item on a scene token's actor." }
  ),
  "scene.token.item.effect.create": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        data: effectCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create an active effect on an item of a scene token's actor.", mutation: true }
  ),
  "scene.token.item.effect.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "effectId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch an active effect of an item on a scene token's actor.", mutation: true }
  ),
  "scene.token.item.effect.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an active effect of an item on a scene token's actor.", mutation: true }
  ),
  "scene.token.item.effect.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an active effect of an item on a scene token's actor.", mutation: true }
  ),
  ...batchWriteCommands("scene.token.item.effect", {
    noun: "token item effect",
    scopeProperties: sceneTokenItemScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  "scene.token.status.set": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "statusId", "active"],
      properties: {
        ...sceneTokenScopeProperties,
        ...statusSetProperties,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description: "Turn one configured status effect on or off for the actor behind a scene token, as the token HUD does.",
      mutation: true
    }
  ),
  "scene.token.effect.list": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the active effects stored on the actor behind a scene token." }
  ),
  "scene.token.effect.applied": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    {
      description: "List the effects currently applied to the actor behind a scene token, including transferred item effects."
    }
  ),
  "scene.token.effect.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one active effect of the actor behind a scene token." }
  ),
  "scene.token.effect.create": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        data: effectCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create an active effect on the actor behind a scene token.", mutation: true }
  ),
  "scene.token.effect.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "effectId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch an active effect of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.effect.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an active effect of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.effect.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an active effect of the actor behind a scene token.", mutation: true }
  ),
  ...batchWriteCommands("scene.token.effect", {
    noun: "token effect",
    scopeProperties: sceneTokenScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  "scene.tile.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the tiles of a scene." }
  ),
  "scene.tile.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tileId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tileId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one tile of a scene." }
  ),
  "scene.tile.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: tileCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a tile on a scene.", mutation: true }
  ),
  "scene.tile.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tileId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tileId: { type: "string", minLength: 1 },
        patch: tilePatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a tile.", mutation: true }
  ),
  "scene.tile.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tileId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tileId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a tile from a scene.", mutation: true }
  ),
  "scene.tile.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tileId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tileId: { type: "string", minLength: 1 },
        patch: tilePatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a tile on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.tile", {
    noun: "tile",
    scopeProperties: sceneScopeProperties,
    createSchema: tileCreateSchema,
    patchSchema: tilePatchSchema
  }),
  "scene.sound.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the ambient sounds of a scene." }
  ),
  "scene.sound.get": cmd(
    {
      type: "object",
      required: ["sceneId", "soundId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one ambient sound of a scene." }
  ),
  "scene.sound.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: soundCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place an ambient sound on a scene.", mutation: true }
  ),
  "scene.sound.update": cmd(
    {
      type: "object",
      required: ["sceneId", "soundId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        patch: soundPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of an ambient sound.", mutation: true }
  ),
  "scene.sound.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "soundId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove an ambient sound from a scene.", mutation: true }
  ),
  "scene.sound.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "soundId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        patch: soundPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    {
      description: "Duplicate an ambient sound on its scene, optionally with field overrides.",
      mutation: true
    }
  ),
  ...batchWriteCommands("scene.sound", {
    noun: "ambient sound",
    scopeProperties: sceneScopeProperties,
    createSchema: soundCreateSchema,
    patchSchema: soundPatchSchema
  }),
  "scene.wall.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        door: { type: "boolean" },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the walls of a scene." }
  ),
  "scene.wall.get": cmd(
    {
      type: "object",
      required: ["sceneId", "wallId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        wallId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one wall of a scene." }
  ),
  "scene.wall.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: wallCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a wall segment to a scene.", mutation: true }
  ),
  "scene.wall.update": cmd(
    {
      type: "object",
      required: ["sceneId", "wallId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        wallId: { type: "string", minLength: 1 },
        patch: wallPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a wall.", mutation: true }
  ),
  "scene.wall.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "wallId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        wallId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a wall from a scene.", mutation: true }
  ),
  "scene.wall.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "wallId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        wallId: { type: "string", minLength: 1 },
        patch: wallPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a wall on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.wall", {
    noun: "wall",
    scopeProperties: sceneScopeProperties,
    createSchema: wallCreateSchema,
    patchSchema: wallPatchSchema
  }),
  "scene.level.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the levels of a Foundry v14 scene." }
  ),
  "scene.level.get": cmd(
    {
      type: "object",
      required: ["sceneId", "levelId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one level of a Foundry v14 scene." }
  ),
  "scene.level.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: levelCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a level to a Foundry v14 scene.", mutation: true }
  ),
  "scene.level.update": cmd(
    {
      type: "object",
      required: ["sceneId", "levelId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 },
        patch: levelPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a scene level.", mutation: true }
  ),
  "scene.level.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "levelId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description: "Remove a level from a scene, together with the tokens on it and the placeables that belong only to it.",
      mutation: true
    }
  ),
  "scene.level.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "levelId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 },
        patch: levelPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a level on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.level", {
    noun: "scene level",
    scopeProperties: sceneScopeProperties,
    createSchema: levelCreateSchema,
    patchSchema: levelPatchSchema
  }),
  "scene.note.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the map notes of a scene." }
  ),
  "scene.note.get": cmd(
    {
      type: "object",
      required: ["sceneId", "noteId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        noteId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one map note of a scene." }
  ),
  "scene.note.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: noteCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a map note on a scene.", mutation: true }
  ),
  "scene.note.update": cmd(
    {
      type: "object",
      required: ["sceneId", "noteId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        noteId: { type: "string", minLength: 1 },
        patch: notePatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a map note.", mutation: true }
  ),
  "scene.note.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "noteId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        noteId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a map note from a scene.", mutation: true }
  ),
  "scene.note.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "noteId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        noteId: { type: "string", minLength: 1 },
        patch: notePatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a map note on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.note", {
    noun: "map note",
    scopeProperties: sceneScopeProperties,
    createSchema: noteCreateSchema,
    patchSchema: notePatchSchema
  }),
  "scene.drawing.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the drawings of a scene." }
  ),
  "scene.drawing.get": cmd(
    {
      type: "object",
      required: ["sceneId", "drawingId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        drawingId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one drawing of a scene." }
  ),
  "scene.drawing.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: drawingCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a drawing to a scene.", mutation: true }
  ),
  "scene.drawing.update": cmd(
    {
      type: "object",
      required: ["sceneId", "drawingId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        drawingId: { type: "string", minLength: 1 },
        patch: drawingPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a drawing.", mutation: true }
  ),
  "scene.drawing.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "drawingId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        drawingId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a drawing from a scene.", mutation: true }
  ),
  "scene.drawing.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "drawingId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        drawingId: { type: "string", minLength: 1 },
        patch: drawingPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a drawing on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.drawing", {
    noun: "drawing",
    scopeProperties: sceneScopeProperties,
    createSchema: drawingCreateSchema,
    patchSchema: drawingPatchSchema
  }),
  "scene.light.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the light sources of a scene." }
  ),
  "scene.light.get": cmd(
    {
      type: "object",
      required: ["sceneId", "lightId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        lightId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one light source of a scene." }
  ),
  "scene.light.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: lightCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a light source on a scene.", mutation: true }
  ),
  "scene.light.update": cmd(
    {
      type: "object",
      required: ["sceneId", "lightId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        lightId: { type: "string", minLength: 1 },
        patch: lightPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a light source.", mutation: true }
  ),
  "scene.light.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "lightId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        lightId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a light source from a scene.", mutation: true }
  ),
  "scene.light.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "lightId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        lightId: { type: "string", minLength: 1 },
        patch: lightPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a light source on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.light", {
    noun: "light",
    scopeProperties: sceneScopeProperties,
    createSchema: lightCreateSchema,
    patchSchema: lightPatchSchema
  }),
  "scene.template.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the measured templates of a scene." }
  ),
  "scene.template.get": cmd(
    {
      type: "object",
      required: ["sceneId", "templateId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        templateId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one measured template of a scene." }
  ),
  "scene.template.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: templateCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a measured template on a scene.", mutation: true }
  ),
  "scene.template.update": cmd(
    {
      type: "object",
      required: ["sceneId", "templateId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        templateId: { type: "string", minLength: 1 },
        patch: templatePatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a measured template.", mutation: true }
  ),
  "scene.template.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "templateId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        templateId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a measured template from a scene.", mutation: true }
  ),
  "scene.template.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "templateId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        templateId: { type: "string", minLength: 1 },
        patch: templatePatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    {
      description: "Duplicate a measured template on its scene, optionally with field overrides.",
      mutation: true
    }
  ),
  ...batchWriteCommands("scene.template", {
    noun: "measured template",
    scopeProperties: sceneScopeProperties,
    createSchema: templateCreateSchema,
    patchSchema: templatePatchSchema
  }),
  "scene.region.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the regions of a scene." }
  ),
  "scene.region.get": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one region of a scene." }
  ),
  "scene.region.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: regionCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a region to a scene.", mutation: true }
  ),
  "scene.region.update": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        patch: regionPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a region.", mutation: true }
  ),
  "scene.region.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a region from a scene.", mutation: true }
  ),
  "scene.region.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        patch: regionPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a region on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.region", {
    noun: "region",
    scopeProperties: sceneScopeProperties,
    createSchema: regionCreateSchema,
    patchSchema: regionPatchSchema
  }),
  "scene.region.behavior.list": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the behaviors of a scene region." }
  ),
  "scene.region.behavior.get": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one behavior of a scene region." }
  ),
  "scene.region.behavior.create": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        data: regionBehaviorCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a non-executable behavior to a scene region.", mutation: true }
  ),
  "scene.region.behavior.update": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },
        patch: regionBehaviorPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch a non-executable behavior of a scene region.", mutation: true }
  ),
  "scene.region.behavior.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a behavior from a scene region.", mutation: true }
  ),
  "scene.region.behavior.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },
        patch: regionBehaviorPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a non-executable behavior of a scene region.", mutation: true }
  ),
  "scene.region.behavior.executable.create": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        data: executableBehaviorCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a region behavior that runs a macro when the region fires.", mutation: true }
  ),
  "scene.region.behavior.executable.update": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },
        patch: executableBehaviorPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Edit a macro-running region behavior.", mutation: true }
  ),
  "scene.region.behavior.executable.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },
        patch: executableBehaviorPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a macro-running region behavior.", mutation: true }
  )
};

// packages/protocol/src/schemas/scene.js
var sceneIdSchema = {
  type: "object",
  required: ["sceneId"],
  properties: {
    sceneId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var sceneBackgroundSchema = {
  type: "object",
  required: [],
  properties: {
    src: { type: ["string", "null"], minLength: 1 },
    offsetX: { type: "number" },
    offsetY: { type: "number" },
    scaleX: { type: "number" },
    scaleY: { type: "number" },
    rotation: { type: "number" },
    anchorX: { type: "number" },
    anchorY: { type: "number" },
    fit: { type: "string", minLength: 1 },
    alphaThreshold: { type: "number" },
    tint: { type: "string", minLength: 1 }
  },
  additionalProperties: false,
  minProperties: 1
};
var sceneGridSchema = {
  type: "object",
  required: [],
  properties: {
    type: { type: "number" },
    size: { type: "number" },
    distance: { type: "number" },
    units: { type: "string" },
    style: { type: "string" },
    thickness: { type: "number" },
    color: { type: "string", minLength: 1 },
    alpha: { type: "number" }
  },
  additionalProperties: false,
  minProperties: 1
};
var sceneCreateSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1 },
    folder: nullableStringSchema,
    active: { type: "boolean" },
    navigation: { type: "boolean" },
    navOrder: { type: "number" },
    width: { type: ["number", "null"] },
    height: { type: ["number", "null"] },
    grid: sceneGridSchema,
    background: sceneBackgroundSchema,
    backgroundColor: { type: "string", minLength: 1 },
    tokenVision: { type: "boolean" },
    weather: nullableStringSchema,
    padding: { type: "number" },
    shiftX: { type: ["number", "null"] },
    shiftY: { type: ["number", "null"] },
    navName: nullableStringSchema,
    thumb: nullableStringSchema,
    sort: { type: "number" },
    levels: { type: "array", minItems: 1, items: levelCreateSchema },
    playlist: nullableStringSchema,
    playlistSound: nullableStringSchema,
    journal: nullableStringSchema,
    journalEntryPage: nullableStringSchema,
    environment: freeformObjectSchema,
    fog: freeformObjectSchema,
    initial: freeformObjectSchema,
    transition: freeformObjectSchema,
    foreground: nullableStringSchema,
    foregroundElevation: { type: ["number", "null"] },
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var scenePatchSchema = patchFrom(sceneCreateSchema, {
  omit: ["levels"],
  prepend: { initialLevel: nullableStringSchema }
});
var sceneCommands = {
  "scene.list": cmd(folderFilteredListSchema, {
    description: "List the scenes of the world with optional name and folder filters and pagination."
  }),
  "scene.get": cmd(sceneIdSchema, { description: "Read one scene by id." }),
  "scene.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty },
      additionalProperties: false
    },
    { description: "Read several scenes by id in one request." }
  ),
  "scene.update": cmd(
    {
      type: "object",
      required: ["sceneId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        patch: scenePatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a scene.", mutation: true }
  ),
  "scene.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: sceneCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a scene.", mutation: true }
  ),
  "scene.delete": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        force: { type: "boolean" },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a scene.", mutation: true }
  ),
  "scene.clone": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        patch: scenePatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a scene, optionally with field overrides.", mutation: true }
  ),
  "scene.import-from-compendium": cmd(compendiumImportSchema(scenePatchSchema), {
    description: "Import a scene from a compendium pack into the world.",
    mutation: true
  }),
  "scene.thumbnail.generate": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        width: {
          type: "integer",
          minimum: SCENE_THUMBNAIL_MIN_DIMENSION,
          maximum: SCENE_THUMBNAIL_MAX_DIMENSION
        },
        height: {
          type: "integer",
          minimum: SCENE_THUMBNAIL_MIN_DIMENSION,
          maximum: SCENE_THUMBNAIL_MAX_DIMENSION
        },
        includeThumb: { type: "boolean" },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Render and store a thumbnail image for a scene.", mutation: true }
  ),
  "scene.snapshot": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 },
        size: {
          type: "integer",
          minimum: RENDERED_IMAGE_MIN_DIMENSION,
          maximum: RENDERED_IMAGE_MAX_DIMENSION
        },
        format: { type: "string", enum: RENDERED_IMAGE_FORMATS },
        layers: { type: "array", items: { type: "string", enum: SCENE_SNAPSHOT_LAYERS } },
        tokenImages: { type: "boolean" }
      },
      additionalProperties: false
    },
    {
      description: "Render a scene to an image with its walls, lights, sounds, tokens, regions, drawings, notes and grid drawn over it."
    }
  ),
  "scene.fog.reset": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Reset the explored fog of war of a scene for every user.", mutation: true }
  ),
  "scene.activate": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Make a scene the active one for the whole world.", mutation: true }
  ),
  "scene.pull-users": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...userIdsProperty
      },
      additionalProperties: false
    },
    { description: "Pull the views of currently online users to a scene.", sideEffect: true }
  ),
  "scene.ownership.set": cmd(ownershipSetSchema("sceneId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a scene.",
    mutation: true
  })
};

// packages/protocol/src/schemas/search.js
var worldSearchSchema = {
  type: "object",
  required: ["query"],
  properties: {
    query: { type: "string", minLength: SEARCH_QUERY_MIN_LENGTH, maxLength: SEARCH_QUERY_MAX_LENGTH },
    mode: { type: "string", enum: [...SEARCH_MODES] },
    types: { type: "array", minItems: 1, items: { type: "string", enum: [...SEARCH_INDEXED_TYPES] } },
    includeCompendia: { type: "boolean" },
    source: { type: "string", enum: [...SEARCH_SOURCES] },
    limit: { type: "integer", minimum: 1, maximum: SEARCH_RESULT_MAX_LIMIT },
    offset: { type: "integer", minimum: 0 }
  },
  additionalProperties: false
};
var worldSearchCommands = {
  "world.search": cmd(worldSearchSchema, {
    description: "Search world and optionally compendium documents through the bridge's text index."
  })
};

// packages/protocol/src/schemas/settings.js
var settingListSchema = {
  type: "object",
  required: [],
  properties: { ...nameFilterProperty, ...paginationProperties },
  additionalProperties: false
};
var settingKeyProperties = {
  namespace: { type: "string", minLength: 1 },
  key: { type: "string", minLength: 1 }
};
var settingGetSchema = {
  type: "object",
  required: ["namespace", "key"],
  properties: { ...settingKeyProperties },
  additionalProperties: false
};
var settingWriteItemSchema = {
  type: "object",
  required: ["namespace", "key", "value"],
  properties: {
    ...settingKeyProperties,
    value: {}
  },
  additionalProperties: false
};
var settingCommands = {
  "setting.list": cmd(settingListSchema, {
    description: "List the registered world settings and their values."
  }),
  "setting.get": cmd(settingGetSchema, { description: "Read one world setting by namespace and key." }),
  "setting.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty },
      additionalProperties: false
    },
    { description: "Read several settings in one request, reporting unknown ids per element." }
  ),
  "setting.set": cmd(
    {
      type: "object",
      required: ["namespace", "key", "value"],
      properties: {
        ...settingWriteItemSchema.properties,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Write one registered setting.", mutation: true }
  ),
  "setting.set-many": cmd(
    {
      type: "object",
      required: ["items"],
      properties: {
        items: {
          type: "array",
          minItems: 1,
          maxItems: BATCH_WRITE_MAX_ITEMS,
          items: settingWriteItemSchema
        },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description: "Write several registered settings in one request, stopping at the first element Foundry refuses.",
      mutation: true
    }
  )
};

// packages/protocol/src/schemas/system.js
var systemCommands = {
  "system.ping": cmd(emptyObjectSchema, {
    description: "Check that the daemon and the connected GM client answer."
  }),
  "system.info": cmd(
    {
      type: "object",
      required: [],
      properties: {
        include: { type: "array", items: { type: "string", enum: ["modules"] } }
      },
      additionalProperties: false
    },
    {
      description: "Report the connected Foundry runtime, world, GM user, bridge state, effective limits, and module counts."
    }
  ),
  "system.reload": cmd(emptyObjectSchema, {
    description: "Reload the connected GM client, which drops the bridge until that client reconnects.",
    sideEffect: true
  })
};

// packages/protocol/src/schemas/table.js
var tableResultCreateSchema = {
  type: "object",
  required: ["range"],
  // Foundry's own `initial: []` fails its min:2 — see the note above
  properties: {
    type: { type: "string", enum: ["text", "document"] },
    // TABLE_RESULT_TYPES (executed, v13+v14)
    name: { type: "string" },
    // blank:true, initial "" → NO minLength, not required
    img: { type: ["string", "null"], minLength: 1 },
    // nullable but not blankable (see above)
    description: { type: "string" },
    documentUuid: { type: ["string", "null"], minLength: 1 },
    // ditto — "" is silently DROPPED
    weight: { type: "integer", minimum: 1 },
    range: {
      type: "array",
      minItems: 2,
      maxItems: 2,
      // advisory (validator ignores maxItems) — module-gated to exactly 2, ascending
      items: { type: "integer" }
    },
    drawn: { type: "boolean" },
    flags: freeformObjectSchema
  },
  additionalProperties: false
};
var tableResultPatchSchema = patchFrom(tableResultCreateSchema);
var tableResultIdSchema = {
  type: "object",
  required: ["tableId", "resultId"],
  properties: {
    tableId: { type: "string", minLength: 1 },
    resultId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var tableDataSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1 },
    // StringField blank:false (executed: "" is rejected)
    img: { type: ["string", "null"], minLength: 1 },
    // nullable, NOT blankable (--clear-img → null)
    description: { type: "string" },
    formula: { type: "string" },
    // NOT nullable
    replacement: { type: "boolean" },
    displayRoll: { type: "boolean" },
    folder: nullableStringSchema,
    sort: { type: "number" },
    flags: freeformObjectSchema,
    results: { type: "array", items: tableResultCreateSchema }
  },
  additionalProperties: false
};
var tablePatchSchema = patchFrom(tableDataSchema, { omit: ["results"] });
var tableIdSchema = {
  type: "object",
  required: ["tableId"],
  properties: { tableId: { type: "string", minLength: 1 } },
  additionalProperties: false
};
var TABLE_ROLL_MODES = deepFreeze(["public", "gm", "blind", "self"]);
var tableDrawSchema = {
  type: "object",
  required: ["tableId", "idempotencyKey"],
  properties: {
    tableId: { type: "string", minLength: 1 },
    count: { type: "integer", minimum: 1, maximum: TABLE_DRAW_MAX_COUNT },
    rollMode: { type: "string", enum: [...TABLE_ROLL_MODES] },
    chat: { type: "boolean" },
    // false = `displayChat:false` (CLI `--no-chat`)
    recursive: { type: "boolean" },
    // false = `recursive:false` (CLI `--no-recursive`)
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  additionalProperties: false
};
var TABLE_MUTATION_OUTCOMES = deepFreeze(["committed", "unknown", "not-executed"]);
var tableCommands = {
  "table.list": cmd(folderFilteredListSchema, {
    description: "List the roll tables with optional name and folder filters and pagination."
  }),
  "table.get": cmd(tableIdSchema, { description: "Read one roll table with its results." }),
  "table.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty },
      additionalProperties: false
    },
    { description: "Read several roll tables by id in one request." }
  ),
  "table.create": cmd(
    {
      type: "object",
      required: ["data"],
      properties: {
        data: tableDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create a roll table.", mutation: true }
  ),
  "table.update": cmd(
    {
      type: "object",
      required: ["tableId", "patch"],
      properties: {
        tableId: { type: "string", minLength: 1 },
        patch: tablePatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a roll table.", mutation: true }
  ),
  "table.delete": cmd(
    {
      type: "object",
      required: ["tableId"],
      properties: {
        tableId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete a roll table.", mutation: true }
  ),
  "table.clone": cmd(
    {
      type: "object",
      required: ["tableId"],
      properties: {
        tableId: { type: "string", minLength: 1 },
        patch: tablePatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a roll table, optionally with field overrides.", mutation: true }
  ),
  "table.import-from-compendium": cmd(compendiumImportSchema(tablePatchSchema), {
    description: "Import a roll table from a compendium pack into the world.",
    mutation: true
  }),
  "table.draw": cmd(tableDrawSchema, {
    description: "Draw one or more results from a roll table through Foundry's own draw.",
    mutation: true
  }),
  "table.reset": cmd(
    {
      type: "object",
      required: ["tableId"],
      properties: {
        tableId: { type: "string", minLength: 1 },
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Clear the drawn flag on every result of a roll table.", mutation: true }
  ),
  "table.ownership.set": cmd(ownershipSetSchema("tableId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a roll table.",
    mutation: true
  }),
  "table.result.list": cmd(
    {
      type: "object",
      required: [],
      properties: {
        tableId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the results of a roll table." }
  ),
  "table.result.get": cmd(tableResultIdSchema, { description: "Read one result of a roll table." }),
  "table.result.create": cmd(
    {
      type: "object",
      required: ["tableId", "data"],
      properties: {
        tableId: { type: "string", minLength: 1 },
        data: tableResultCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a result to a roll table.", mutation: true }
  ),
  "table.result.update": cmd(
    {
      type: "object",
      required: ["tableId", "resultId", "patch"],
      properties: {
        tableId: { type: "string", minLength: 1 },
        resultId: { type: "string", minLength: 1 },
        patch: tableResultPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a table result.", mutation: true }
  ),
  "table.result.delete": cmd(
    {
      type: "object",
      required: ["tableId", "resultId"],
      properties: {
        tableId: { type: "string", minLength: 1 },
        resultId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a result from a roll table.", mutation: true }
  ),
  "table.result.clone": cmd(
    {
      type: "object",
      required: ["tableId", "resultId"],
      properties: {
        tableId: { type: "string", minLength: 1 },
        resultId: { type: "string", minLength: 1 },
        patch: tableResultPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a result within its roll table.", mutation: true }
  )
};

// packages/protocol/src/commands.js
var COMMAND_DEFINITIONS = deepFreeze(
  mergeCommandFamilies([
    systemCommands,
    sceneCommands,
    sceneEmbeddedCommands,
    itemCommands,
    journalCommands,
    macroCommands,
    playlistCommands,
    tableCommands,
    combatCommands,
    cardsCommands,
    chatCommands,
    actorCommands,
    fileCommands,
    compendiumCommands,
    folderCommands,
    gameCommands,
    imageCommands,
    canvasCommands,
    userCommands,
    settingCommands,
    actorCompendiumImportCommands,
    worldAuditCommands,
    worldSearchCommands,
    documentCommands,
    approvalCommands
  ])
);
var COMMAND_NAMES = deepFreeze(Object.keys(COMMAND_DEFINITIONS));
var WRITE_COMMANDS = deepFreeze(
  COMMAND_NAMES.filter((command) => COMMAND_DEFINITIONS[command].mutation === true)
);
var DISCOVERABLE_COMMAND_NAMES = deepFreeze(
  COMMAND_NAMES.filter((command) => COMMAND_DEFINITIONS[command].discovery !== false)
);
var REQUEST_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "id", "command", "params"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.COMMAND_REQUEST },
    id: { type: "string", minLength: 1 },
    command: { type: "string", enum: COMMAND_NAMES },
    params: { type: "object", required: [], properties: {}, additionalProperties: true }
  },
  additionalProperties: false
};
var protocolErrorSchema = {
  type: "object",
  required: ["code", "message"],
  properties: {
    code: { type: "string", minLength: 1 },
    message: { type: "string", minLength: 1 },
    details: { type: "object", required: [], properties: {}, additionalProperties: true }
  },
  additionalProperties: false
};
var limitsSchema = {
  type: "object",
  required: ["uploadBytes", "wsMaxPayloadBytes"],
  properties: {
    uploadBytes: { type: "integer", minimum: 1 },
    wsMaxPayloadBytes: { type: "integer", minimum: 1 }
  },
  additionalProperties: false
};
var openResultSchema = {
  type: "object",
  required: [],
  properties: {},
  additionalProperties: true
};
var CLIENT_ID_SCHEMA = {
  type: "string",
  minLength: CLIENT_ID_MIN_LENGTH,
  maxLength: CLIENT_ID_MAX_LENGTH,
  pattern: CLIENT_ID_PATTERN
};
var CLIENT_LABEL_SCHEMA = {
  type: "string",
  minLength: 1,
  maxLength: CLIENT_LABEL_MAX_LENGTH,
  pattern: CLIENT_LABEL_PATTERN
};
var worldIdentitySchema = {
  type: "object",
  required: ["id", "title"],
  properties: {
    id: { type: "string", minLength: 1 },
    title: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var userIdentitySchema = {
  type: "object",
  required: ["id", "name", "isGM"],
  properties: {
    id: { type: "string", minLength: 1 },
    name: { type: "string", minLength: 1 },
    isGM: { type: "boolean" }
  },
  additionalProperties: false
};
var HELLO_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "pairingId", "credential", "clientId", "session"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.BRIDGE_HELLO },
    pairingId: { type: "string", minLength: 1 },
    credential: { type: "string", minLength: 32 },
    clientId: CLIENT_ID_SCHEMA,
    session: {
      type: "object",
      required: ["moduleId", "moduleVersion", "world", "user", "commands"],
      properties: {
        moduleId: { type: "string", minLength: 1 },
        moduleVersion: { type: "string", minLength: 1 },
        world: worldIdentitySchema,
        user: userIdentitySchema,
        commands: {
          type: "array",
          items: { type: "string", minLength: 1 },
          minItems: 1
        }
      },
      additionalProperties: false
    }
  },
  additionalProperties: false
};
var CLIENT_HELLO_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "credential", "client"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.CLIENT_HELLO },
    credential: { type: "string", minLength: 43 },
    client: { type: "string", enum: ["cli", "companion"] }
  },
  additionalProperties: false
};
var CLIENT_HELLO_ACK_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "ok"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.CLIENT_HELLO_ACK },
    ok: { type: "boolean" },
    error: protocolErrorSchema
  },
  additionalProperties: false
};
var PAIRING_REQUEST_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "identity"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.PAIRING_REQUEST },
    identity: {
      type: "object",
      required: ["moduleId", "moduleVersion", "world", "user", "client"],
      properties: {
        moduleId: { type: "string", const: MODULE_ID },
        moduleVersion: { type: "string", minLength: 1 },
        world: worldIdentitySchema,
        user: userIdentitySchema,
        client: {
          type: "object",
          required: ["id", "label"],
          properties: {
            id: CLIENT_ID_SCHEMA,
            label: CLIENT_LABEL_SCHEMA
          },
          additionalProperties: false
        }
      },
      additionalProperties: false
    }
  },
  additionalProperties: false
};
var PAIRING_PENDING_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "code", "expiresAt"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.PAIRING_PENDING },
    code: { type: "string", minLength: 8, maxLength: 8 },
    expiresAt: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};
var PAIRING_RESULT_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "ok"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.PAIRING_RESULT },
    ok: { type: "boolean" },
    pairingId: { type: "string", minLength: 1 },
    credential: { type: "string", minLength: 32 },
    error: protocolErrorSchema
  },
  additionalProperties: false
};
var DAEMON_OPERATIONS = deepFreeze([
  "auth.status",
  "auth.pending",
  "auth.await",
  "auth.approve",
  "auth.deny",
  "auth.list",
  "auth.prune",
  "auth.revoke",
  "auth.rotate-client",
  "auth.open",
  "bridge.release"
]);
var DAEMON_OPERATION_DEFINITIONS = deepFreeze({
  "auth.status": { paramsSchema: emptyObjectSchema },
  "auth.pending": { paramsSchema: emptyObjectSchema },
  "auth.await": {
    paramsSchema: {
      type: "object",
      required: [],
      properties: {
        timeoutMs: { type: "integer", minimum: 0, maximum: AUTH_AWAIT_PARK_CAP_MS }
      },
      additionalProperties: false
    }
  },
  "auth.approve": {
    paramsSchema: {
      type: "object",
      required: [],
      properties: {
        code: { type: "string", minLength: 8, maxLength: 8 }
      },
      additionalProperties: false
    }
  },
  "auth.deny": {
    paramsSchema: {
      type: "object",
      required: ["code"],
      properties: { code: { type: "string", minLength: 8, maxLength: 8 } },
      additionalProperties: false
    }
  },
  "auth.list": { paramsSchema: emptyObjectSchema },
  "auth.prune": {
    paramsSchema: {
      type: "object",
      required: [],
      properties: {
        olderThanDays: { type: "integer", minimum: 0 }
      },
      additionalProperties: false
    }
  },
  "auth.revoke": {
    paramsSchema: {
      type: "object",
      required: ["pairingId"],
      properties: { pairingId: { type: "string", minLength: 1 } },
      additionalProperties: false
    }
  },
  "auth.rotate-client": { paramsSchema: emptyObjectSchema },
  "auth.open": { paramsSchema: emptyObjectSchema },
  "bridge.release": { paramsSchema: emptyObjectSchema }
});
var DAEMON_REQUEST_VARIANT_SCHEMAS = deepFreeze(
  Object.fromEntries(
    DAEMON_OPERATIONS.map((operation) => [
      operation,
      {
        type: "object",
        required: ["protocolVersion", "type", "id", "operation", "params"],
        properties: {
          protocolVersion: { type: "string", const: PROTOCOL_VERSION },
          type: { type: "string", const: MESSAGE_TYPES.DAEMON_REQUEST },
          id: { type: "string", minLength: 1 },
          operation: { type: "string", const: operation },
          params: DAEMON_OPERATION_DEFINITIONS[operation].paramsSchema
        },
        additionalProperties: false
      }
    ])
  )
);
var DAEMON_REQUEST_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "id", "operation", "params"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.DAEMON_REQUEST },
    id: { type: "string", minLength: 1 },
    operation: { type: "string", enum: DAEMON_OPERATIONS },
    params: { type: "object", required: [], properties: {}, additionalProperties: true }
  },
  additionalProperties: false,
  oneOf: Object.values(DAEMON_REQUEST_VARIANT_SCHEMAS)
};
var DAEMON_RESPONSE_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "id", "operation", "ok"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.DAEMON_RESPONSE },
    id: { type: "string", minLength: 1 },
    operation: { type: "string", minLength: 1 },
    ok: { type: "boolean" },
    result: openResultSchema,
    error: protocolErrorSchema
  },
  additionalProperties: false
};
var BRIDGE_HELLO_ACK_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "ok"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.BRIDGE_HELLO_ACK },
    ok: { type: "boolean" },
    limits: limitsSchema,
    error: protocolErrorSchema
  },
  additionalProperties: false
};
var BRIDGE_GOODBYE_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.BRIDGE_GOODBYE }
  },
  additionalProperties: false
};
var COMMAND_RESPONSE_SCHEMA = {
  type: "object",
  required: ["protocolVersion", "type", "id", "ok"],
  properties: {
    protocolVersion: { type: "string", const: PROTOCOL_VERSION },
    type: { type: "string", const: MESSAGE_TYPES.COMMAND_RESPONSE },
    id: { type: "string", minLength: 1 },
    ok: { type: "boolean" },
    result: {},
    error: protocolErrorSchema
  },
  additionalProperties: false
};
var TRANSPORT_MESSAGE_SCHEMAS = deepFreeze({
  [MESSAGE_TYPES.CLIENT_HELLO]: CLIENT_HELLO_SCHEMA,
  [MESSAGE_TYPES.CLIENT_HELLO_ACK]: CLIENT_HELLO_ACK_SCHEMA,
  [MESSAGE_TYPES.PAIRING_REQUEST]: PAIRING_REQUEST_SCHEMA,
  [MESSAGE_TYPES.PAIRING_PENDING]: PAIRING_PENDING_SCHEMA,
  [MESSAGE_TYPES.PAIRING_RESULT]: PAIRING_RESULT_SCHEMA,
  [MESSAGE_TYPES.DAEMON_REQUEST]: DAEMON_REQUEST_SCHEMA,
  [MESSAGE_TYPES.DAEMON_RESPONSE]: DAEMON_RESPONSE_SCHEMA,
  [MESSAGE_TYPES.BRIDGE_HELLO]: HELLO_SCHEMA,
  [MESSAGE_TYPES.BRIDGE_HELLO_ACK]: BRIDGE_HELLO_ACK_SCHEMA,
  [MESSAGE_TYPES.BRIDGE_GOODBYE]: BRIDGE_GOODBYE_SCHEMA,
  [MESSAGE_TYPES.COMMAND_REQUEST]: REQUEST_SCHEMA,
  [MESSAGE_TYPES.COMMAND_RESPONSE]: COMMAND_RESPONSE_SCHEMA
});
function isKnownCommand(command) {
  return Object.hasOwn(COMMAND_DEFINITIONS, command);
}
function getCommandDefinition(command) {
  return COMMAND_DEFINITIONS[command] ?? null;
}
function isWriteCommand(command) {
  return getCommandDefinition(command)?.mutation === true;
}
function getInvalidCommandError(command) {
  return {
    code: ERROR_CODES.UNKNOWN_COMMAND,
    message: `Unsupported command: ${command}`,
    details: {
      command
    }
  };
}

// packages/protocol/src/command-metadata.js
function familyOf(name) {
  const separator = name.indexOf(".");
  return separator === -1 ? name : name.slice(0, separator);
}
var COMMAND_FAMILIES = deepFreeze([...new Set(COMMAND_NAMES.map((name) => familyOf(name)))]);
function getCommandDescription(name) {
  return getCommandDefinition(name)?.description ?? null;
}
function isMutationCommand(name) {
  return getCommandDefinition(name)?.mutation === true;
}
function hasSideEffect(name) {
  const definition = getCommandDefinition(name);
  return definition !== null && (definition.mutation === true || definition.sideEffect === true);
}
function isReadOnlyCommand(name) {
  return getCommandDefinition(name) !== null && !hasSideEffect(name);
}
function supportsDryRun(name) {
  return Object.hasOwn(getCommandDefinition(name)?.paramsSchema?.properties ?? {}, "dryRun");
}
function getCommandMetadata(name) {
  const definition = getCommandDefinition(name);
  if (definition === null) return null;
  return {
    command: name,
    family: familyOf(name),
    description: definition.description,
    mutation: definition.mutation === true,
    sideEffect: definition.sideEffect === true,
    readOnly: isReadOnlyCommand(name),
    dryRun: supportsDryRun(name),
    discoverable: definition.discovery !== false
  };
}
var COMMAND_QUERY_MISS_HINT = "No command matched every word of the query. Try fewer or different words, or list one family.";
function findCommands({ family, query }) {
  const names = DISCOVERABLE_COMMAND_NAMES.filter((name) => !family || name.startsWith(`${family}.`));
  if (query === void 0) return names;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  return names.flatMap((name, index) => {
    const { description, paramsSchema } = COMMAND_DEFINITIONS[name];
    const fields = [
      name.toLowerCase(),
      description.toLowerCase(),
      Object.keys(paramsSchema.properties).map((key) => key.toLowerCase()).join(" ")
    ];
    const tiers = [0, 0, 0];
    for (const word of words) {
      const tier = fields.findIndex((field) => field.includes(word));
      if (tier === -1) return [];
      tiers[tier] += 1;
    }
    return [{ name, index, tiers }];
  }).sort((a, b) => b.tiers[0] - a.tiers[0] || b.tiers[1] - a.tiers[1] || a.index - b.index).map((match) => match.name);
}

// packages/protocol/src/validation.js
function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function countCodePoints(value, stopAfter) {
  let count = 0;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 55296 && code <= 56319 && index + 1 < value.length) {
      const low = value.charCodeAt(index + 1);
      if (low >= 56320 && low <= 57343) {
        index += 1;
      }
    }
    count += 1;
    if (count > stopAfter) {
      return count;
    }
  }
  return count;
}
function compilePattern(pattern) {
  try {
    return new RegExp(pattern, "u");
  } catch {
    return null;
  }
}
function editDistance(a, b) {
  const rows = a.length + 1;
  const cols = b.length + 1;
  let previous = Array.from({ length: cols }, (_, index) => index);
  for (let i = 1; i < rows; i += 1) {
    const current = [i];
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[cols - 1];
}
function childPath(path, key) {
  return key.includes(".") ? `${path}[${JSON.stringify(key)}]` : `${path}.${key}`;
}
function describeDottedKey(key, properties) {
  const root = key.split(".")[0];
  if (!key.includes(".") || !Object.hasOwn(properties, root)) {
    return "";
  }
  const nested = key.split(".").reduceRight((inner, segment) => `{${JSON.stringify(segment)}: ${inner}}`, "...");
  return `; a key at this level must be one of the listed field names, so nest the rest of the path inside "${root}": ${nested}`;
}
function describeAllowedFields(key, allowedFields) {
  if (allowedFields.length === 0) {
    return "";
  }
  const threshold = Math.max(1, Math.floor(key.length / 3));
  let closest = null;
  let closestDistance = Infinity;
  for (const candidate of allowedFields) {
    const distance = editDistance(key, candidate);
    if (distance < closestDistance) {
      closest = candidate;
      closestDistance = distance;
    }
  }
  const allowedList = `allowed fields: ${allowedFields.join(", ")}`;
  if (closest !== null && closestDistance > 0 && closestDistance <= threshold) {
    return ` (did you mean "${closest}"? ${allowedList})`;
  }
  return ` (${allowedList})`;
}
function matchesType(expectedType, value) {
  if (Array.isArray(expectedType)) {
    return expectedType.some((typeName) => matchesType(typeName, value));
  }
  switch (expectedType) {
    case "array":
      return Array.isArray(value);
    case "boolean":
      return typeof value === "boolean";
    case "integer":
      return Number.isInteger(value);
    case "null":
      return value === null;
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "object":
      return isPlainObject(value);
    case "string":
      return typeof value === "string";
    default:
      return true;
  }
}
function validateObjectSchema(schema, value, path, errors) {
  const required = schema.required ?? [];
  const properties = schema.properties ?? {};
  const additionalProperties = schema.additionalProperties ?? true;
  for (const key of required) {
    if (!Object.hasOwn(value, key)) {
      errors.push(`${childPath(path, key)} is required`);
    }
  }
  const ownKeys = Object.keys(value);
  if (typeof schema.minProperties === "number" && ownKeys.length < schema.minProperties) {
    errors.push(`${path} must contain at least ${schema.minProperties} properties`);
  }
  if (isPlainObject(schema.propertyNames) && typeof schema.propertyNames.pattern === "string") {
    const namePattern = compilePattern(schema.propertyNames.pattern);
    for (const key of ownKeys) {
      if (namePattern === null) {
        errors.push(
          `${childPath(path, key)} cannot be validated: ${schema.propertyNames.pattern} is not a valid unicode-mode pattern`
        );
      } else if (!namePattern.test(key)) {
        errors.push(`${childPath(path, key)} is not an allowed property name`);
      }
    }
  }
  for (const [key, propertyValue] of Object.entries(value)) {
    const propertySchema = properties[key];
    if (propertySchema) {
      validateSchema(propertySchema, propertyValue, childPath(path, key), errors);
      continue;
    }
    if (additionalProperties === false) {
      errors.push(
        `${childPath(path, key)} is not allowed${describeAllowedFields(key, Object.keys(properties))}` + describeDottedKey(key, properties)
      );
      continue;
    }
    if (isPlainObject(additionalProperties)) {
      validateSchema(additionalProperties, propertyValue, childPath(path, key), errors);
    }
  }
}
function validateArraySchema(schema, value, path, errors) {
  if (typeof schema.minItems === "number" && value.length < schema.minItems) {
    errors.push(`${path} must contain at least ${schema.minItems} items`);
  }
  if (!schema.items) {
    return;
  }
  for (let index = 0; index < value.length; index += 1) {
    validateSchema(schema.items, value[index], `${path}[${index}]`, errors);
  }
}
function validateSchema(schema, value, path = "$", errors = []) {
  if (Array.isArray(schema.oneOf)) {
    const matches = schema.oneOf.filter(
      (candidate) => validateSchema(candidate, value, path, []).length === 0
    );
    if (matches.length !== 1) {
      errors.push(`${path} must match exactly one allowed schema`);
    }
  }
  if (schema.const !== void 0 && value !== schema.const) {
    errors.push(`${path} must equal ${JSON.stringify(schema.const)}`);
    return errors;
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path} must be one of ${schema.enum.join(", ")}`);
    return errors;
  }
  if (schema.type && !matchesType(schema.type, value)) {
    const typeNames = Array.isArray(schema.type) ? schema.type.join(" or ") : schema.type;
    errors.push(`${path} must be ${typeNames}`);
    return errors;
  }
  if (typeof value === "string" && typeof schema.minLength === "number") {
    const enoughUnits = value.length >= schema.minLength;
    const enough = enoughUnits && (value.length >= schema.minLength * 2 || countCodePoints(value, schema.minLength) >= schema.minLength);
    if (!enough) {
      errors.push(`${path} must be at least ${schema.minLength} characters long`);
    }
  }
  if (typeof value === "string" && typeof schema.maxLength === "number" && value.length > schema.maxLength && countCodePoints(value, schema.maxLength) > schema.maxLength) {
    errors.push(`${path} must be at most ${schema.maxLength} characters long`);
  }
  if (typeof value === "string" && typeof schema.pattern === "string") {
    const expression = compilePattern(schema.pattern);
    if (expression === null) {
      errors.push(`${path} cannot be validated: ${schema.pattern} is not a valid unicode-mode pattern`);
    } else if (!expression.test(value)) {
      errors.push(`${path} must match ${schema.pattern}`);
    }
  }
  if (typeof value === "number" && typeof schema.minimum === "number" && value < schema.minimum) {
    errors.push(`${path} must be >= ${schema.minimum}`);
  }
  if (typeof value === "number" && typeof schema.maximum === "number" && value > schema.maximum) {
    errors.push(`${path} must be <= ${schema.maximum}`);
  }
  if (typeof value === "number" && typeof schema.exclusiveMinimum === "number" && value <= schema.exclusiveMinimum) {
    errors.push(`${path} must be > ${schema.exclusiveMinimum}`);
  }
  if (typeof value === "number" && typeof schema.exclusiveMaximum === "number" && value >= schema.exclusiveMaximum) {
    errors.push(`${path} must be < ${schema.exclusiveMaximum}`);
  }
  if (schema.type === "object" && isPlainObject(value)) {
    validateObjectSchema(schema, value, path, errors);
  }
  if (schema.type === "array" && Array.isArray(value)) {
    validateArraySchema(schema, value, path, errors);
  }
  return errors;
}
function validateHelloMessage(message) {
  const errors = validateSchema(HELLO_SCHEMA, message);
  return {
    ok: errors.length === 0,
    errors
  };
}
function validateClientHello(message) {
  const errors = validateSchema(CLIENT_HELLO_SCHEMA, message);
  return { ok: errors.length === 0, errors };
}
function validatePairingRequest(message) {
  const errors = validateSchema(PAIRING_REQUEST_SCHEMA, message);
  return { ok: errors.length === 0, errors };
}
function validateDaemonRequest(message) {
  const errors = validateSchema(DAEMON_REQUEST_SCHEMA, message);
  const definition = DAEMON_OPERATION_DEFINITIONS[message?.operation];
  if (definition) {
    validateSchema(definition.paramsSchema, message.params, "$.params", errors);
  }
  return { ok: errors.length === 0, errors };
}
function validateOutcomeEnvelope(message, { successRequired = [], successFields = [] } = {}) {
  const errors = [];
  if (message.ok === true) {
    for (const key of successRequired) {
      if (!Object.hasOwn(message, key)) errors.push(`$.${key} is required when $.ok is true`);
    }
    if (Object.hasOwn(message, "error")) errors.push("$.error is not allowed when $.ok is true");
  } else if (message.ok === false) {
    if (!Object.hasOwn(message, "error")) errors.push("$.error is required when $.ok is false");
    for (const key of successFields) {
      if (Object.hasOwn(message, key)) errors.push(`$.${key} is not allowed when $.ok is false`);
    }
  }
  return errors;
}
function validateTransportMessage(message) {
  if (!isPlainObject(message) || typeof message.type !== "string") {
    return { ok: false, errors: ["$.type is required"] };
  }
  const schema = TRANSPORT_MESSAGE_SCHEMAS[message.type];
  if (!schema) {
    return {
      ok: false,
      errors: [`$.type must be one of ${Object.keys(TRANSPORT_MESSAGE_SCHEMAS).join(", ")}`]
    };
  }
  const errors = validateSchema(schema, message);
  if (message.type === MESSAGE_TYPES.COMMAND_REQUEST && errors.length === 0) {
    return validateCommandRequest(message);
  }
  if (message.type === MESSAGE_TYPES.DAEMON_REQUEST && errors.length === 0) {
    return validateDaemonRequest(message);
  }
  if (message.type === MESSAGE_TYPES.CLIENT_HELLO_ACK) {
    errors.push(...validateOutcomeEnvelope(message));
  } else if (message.type === MESSAGE_TYPES.PAIRING_RESULT) {
    errors.push(
      ...validateOutcomeEnvelope(message, {
        successRequired: ["pairingId", "credential"],
        successFields: ["pairingId", "credential"]
      })
    );
  } else if (message.type === MESSAGE_TYPES.DAEMON_RESPONSE) {
    errors.push(
      ...validateOutcomeEnvelope(message, {
        successRequired: ["result"],
        successFields: ["result"]
      })
    );
  } else if (message.type === MESSAGE_TYPES.BRIDGE_HELLO_ACK) {
    errors.push(...validateOutcomeEnvelope(message, { successFields: ["limits"] }));
  } else if (message.type === MESSAGE_TYPES.COMMAND_RESPONSE) {
    errors.push(
      ...validateOutcomeEnvelope(message, {
        successRequired: ["result"],
        successFields: ["result"]
      })
    );
  }
  return { ok: errors.length === 0, errors };
}
function validateCommandRequest(message) {
  const requestErrors = validateSchema(REQUEST_SCHEMA, message);
  if (requestErrors.length > 0) {
    return {
      ok: false,
      errors: requestErrors
    };
  }
  if (!isKnownCommand(message.command)) {
    return {
      ok: false,
      errors: [getInvalidCommandError(message.command).message]
    };
  }
  const definition = getCommandDefinition(message.command);
  const paramsErrors = validateSchema(definition.paramsSchema, message.params, "$.params");
  return {
    ok: paramsErrors.length === 0,
    errors: paramsErrors
  };
}
function createBridgeHello(options) {
  const { pairingId, credential, clientId, session } = options;
  return {
    protocolVersion: PROTOCOL_VERSION,
    type: MESSAGE_TYPES.BRIDGE_HELLO,
    pairingId,
    credential,
    clientId,
    session
  };
}
function createClientHello({ credential, client = "cli" }) {
  return {
    protocolVersion: PROTOCOL_VERSION,
    type: MESSAGE_TYPES.CLIENT_HELLO,
    credential,
    client
  };
}
function createCommandResponse({ id, result }) {
  return {
    protocolVersion: PROTOCOL_VERSION,
    type: MESSAGE_TYPES.COMMAND_RESPONSE,
    id,
    ok: true,
    result
  };
}
function createErrorResponse({ id, error }) {
  return {
    protocolVersion: PROTOCOL_VERSION,
    type: MESSAGE_TYPES.COMMAND_RESPONSE,
    id,
    ok: false,
    error
  };
}
function createProtocolError({ code, message, details = {} }) {
  return {
    code,
    message,
    details
  };
}
var LEGACY_PROTOCOL_RELEASES = Object.freeze({ "3.0": "1.0.0" });
var RELEASE_VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
function normalizeComparableProtocolVersion(value) {
  if (typeof value !== "string") {
    return null;
  }
  if (Object.hasOwn(LEGACY_PROTOCOL_RELEASES, value)) {
    return LEGACY_PROTOCOL_RELEASES[value];
  }
  return RELEASE_VERSION_PATTERN.test(value) ? value : null;
}
function compareReleaseVersions(left, right) {
  const leftParts = left.split(".").map(Number);
  const rightParts = right.split(".").map(Number);
  for (let index = 0; index < leftParts.length; index += 1) {
    if (leftParts[index] !== rightParts[index]) {
      return leftParts[index] < rightParts[index] ? -1 : 1;
    }
  }
  return 0;
}
function isNamedComponent(component) {
  return component === PROTOCOL_COMPONENTS.MODULE || component === PROTOCOL_COMPONENTS.CLI_DAEMON;
}
function resolveStaleness(actualVersion, peer, reporter) {
  const actual = normalizeComparableProtocolVersion(actualVersion);
  const expected = normalizeComparableProtocolVersion(PROTOCOL_VERSION);
  if (actual === null || expected === null) {
    return { staleComponent: PROTOCOL_COMPONENTS.UNKNOWN, comparable: false };
  }
  const order = compareReleaseVersions(actual, expected);
  const older = order < 0 ? peer : order > 0 ? reporter : PROTOCOL_COMPONENTS.UNKNOWN;
  return {
    staleComponent: isNamedComponent(older) ? older : PROTOCOL_COMPONENTS.UNKNOWN,
    comparable: true
  };
}
function describeStaleness({ staleComponent, comparable }) {
  if (staleComponent === PROTOCOL_COMPONENTS.MODULE) {
    return "the Foundry module is the older component, so update the module in Foundry until both halves come from the same release, then reload the GM client";
  }
  if (staleComponent === PROTOCOL_COMPONENTS.CLI_DAEMON) {
    return "the CLI and daemon are the older component, so update the fvtt-world-cli package until both halves come from the same release, then restart the daemon";
  }
  const cause = comparable ? "the older component is not identified here" : "these versions cannot be ordered, so the older component is unknown";
  return `${cause}: bring the fvtt-world-cli package and the Foundry module to the same release, restart the daemon, and reload the GM client`;
}
function getProtocolVersionError(actualVersion, options = {}) {
  const {
    peer = PROTOCOL_COMPONENTS.UNKNOWN,
    reporter = PROTOCOL_COMPONENTS.UNKNOWN,
    handshake = PROTOCOL_HANDSHAKES.UNKNOWN
  } = options;
  const staleness = resolveStaleness(actualVersion, peer, reporter);
  return createProtocolError({
    code: ERROR_CODES.UNSUPPORTED_PROTOCOL_VERSION,
    message: `Unsupported protocol version: ${actualVersion} (expected ${PROTOCOL_VERSION}); ${describeStaleness(staleness)}. Components from different releases are refused by design.`,
    details: {
      expectedVersion: PROTOCOL_VERSION,
      actualVersion,
      staleComponent: staleness.staleComponent,
      handshake
    }
  });
}
function getInvalidMessageError(errors) {
  return createProtocolError({
    code: ERROR_CODES.INVALID_MESSAGE,
    message: "Invalid bridge message",
    details: {
      errors
    }
  });
}
function getInvalidParamsError(command, errors) {
  return createProtocolError({
    code: ERROR_CODES.INVALID_PARAMS,
    message: `Invalid params for ${command}`,
    details: {
      command,
      errors
    }
  });
}
function parseBridgeMessage(rawMessage) {
  try {
    return {
      ok: true,
      value: JSON.parse(rawMessage)
    };
  } catch (error) {
    return {
      ok: false,
      error: getInvalidMessageError([error instanceof Error ? error.message : "Unknown JSON parse error"])
    };
  }
}

// packages/protocol/src/daemon-control.js
var UUID_PATTERN = "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";
var instanceIdSchema = { type: "string", pattern: UUID_PATTERN };
var nullableStringSchema2 = { type: ["string", "null"] };
var countSchema = { type: "integer", minimum: 0 };
var REFUSED_VERSION_PATTERN = "^[0-9A-Za-z.+-]{1,64}$";
var refusedVersionSchema = { type: "string", pattern: REFUSED_VERSION_PATTERN };
var protocolErrorSchema2 = {
  type: "object",
  required: ["code", "message"],
  properties: {
    code: { type: "string", minLength: 1 },
    message: { type: "string", minLength: 1 },
    details: { type: "object", required: [], properties: {}, additionalProperties: true }
  },
  additionalProperties: false
};
var DAEMON_SHUTDOWN_REQUEST_SCHEMA = deepFreeze({
  type: "object",
  required: ["instanceId", "mode"],
  properties: {
    instanceId: instanceIdSchema,
    mode: { type: "string", enum: [...DAEMON_SHUTDOWN_MODES] }
  },
  additionalProperties: false
});
var DAEMON_SHUTDOWN_ACCEPTED_SCHEMA = deepFreeze({
  type: "object",
  required: ["status", "instanceId"],
  properties: {
    status: { type: "string", const: "stopping" },
    instanceId: instanceIdSchema
  },
  additionalProperties: false
});
var DAEMON_INFO_SCHEMA = deepFreeze({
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
        worldId: nullableStringSchema2,
        worldTitle: nullableStringSchema2,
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
      properties: { count: countSchema, latestExpiresAt: nullableStringSchema2 },
      additionalProperties: false
    },
    idle: {
      type: "object",
      required: ["graceMs", "exitAt"],
      properties: { graceMs: { type: ["integer", "null"], minimum: 0 }, exitAt: nullableStringSchema2 },
      additionalProperties: false
    }
  },
  additionalProperties: false
});
var DAEMON_HTTP_ERROR_SCHEMA = deepFreeze({
  type: "object",
  required: ["error"],
  properties: { error: protocolErrorSchema2 },
  additionalProperties: false
});
var DAEMON_STOP_NOTICE_SCHEMA = deepFreeze({
  type: "object",
  required: ["instanceId", "reason"],
  properties: {
    instanceId: instanceIdSchema,
    reason: { type: "string", enum: [...DAEMON_STOP_REASONS] }
  },
  additionalProperties: false
});
var utf8 = new TextEncoder();
function byteLength(value) {
  return utf8.encode(value).length;
}
function validated(schema, value) {
  const errors = validateSchema(schema, value);
  return { ok: errors.length === 0, errors };
}
function validateDaemonShutdownRequest(value) {
  return validated(DAEMON_SHUTDOWN_REQUEST_SCHEMA, value);
}
function validateDaemonShutdownAccepted(value) {
  return validated(DAEMON_SHUTDOWN_ACCEPTED_SCHEMA, value);
}
function validateDaemonInfo(value) {
  const result = validated(DAEMON_INFO_SCHEMA, value);
  if (result.ok && value.state === "stopping" && !Object.hasOwn(value, "stopReason")) {
    return { ok: false, errors: ["$.stopReason is required when $.state is stopping"] };
  }
  if (result.ok && value.state === "running" && Object.hasOwn(value, "stopReason")) {
    return { ok: false, errors: ["$.stopReason is not allowed when $.state is running"] };
  }
  return result;
}
function validateDaemonHttpError(value) {
  return validated(DAEMON_HTTP_ERROR_SCHEMA, value);
}
function validateDaemonStopNotice(value) {
  return validated(DAEMON_STOP_NOTICE_SCHEMA, value);
}
function createDaemonStopCloseReason(notice) {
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
function parseDaemonStopCloseReason(reason) {
  if (typeof reason !== "string" || byteLength(reason) > DAEMON_STOP_CLOSE_REASON_MAX_BYTES) {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(reason);
  } catch {
    return null;
  }
  return validateDaemonStopNotice(parsed).ok ? { instanceId: parsed.instanceId, reason: parsed.reason } : null;
}

// packages/protocol/src/generated/default-command-profile.js
var DEFAULT_COMMAND_PROFILE = deepFreeze({
  "system.ping": "allow",
  "system.info": "allow",
  "system.reload": "approve",
  "scene.list": "allow",
  "scene.get": "allow",
  "scene.get-many": "allow",
  "scene.update": "allow",
  "scene.create": "allow",
  "scene.delete": "approve",
  "scene.clone": "allow",
  "scene.import-from-compendium": "allow",
  "scene.thumbnail.generate": "allow",
  "scene.snapshot": "allow",
  "scene.fog.reset": "approve",
  "scene.activate": "allow",
  "scene.pull-users": "allow",
  "scene.ownership.set": "allow",
  "scene.token.list": "allow",
  "scene.token.get": "allow",
  "scene.token.create": "allow",
  "scene.token.update": "allow",
  "scene.token.delete": "approve",
  "scene.token.clone": "allow",
  "scene.token.restore-delta": "approve",
  "scene.token.create-many": "allow",
  "scene.token.update-many": "allow",
  "scene.token.delete-many": "approve",
  "scene.token.item.list": "allow",
  "scene.token.item.get": "allow",
  "scene.token.item.create": "allow",
  "scene.token.item.update": "allow",
  "scene.token.item.delete": "approve",
  "scene.token.item.clone": "allow",
  "scene.token.item.effect.list": "allow",
  "scene.token.item.effect.get": "allow",
  "scene.token.item.effect.create": "allow",
  "scene.token.item.effect.update": "allow",
  "scene.token.item.effect.delete": "approve",
  "scene.token.item.effect.clone": "allow",
  "scene.token.item.effect.create-many": "allow",
  "scene.token.item.effect.update-many": "allow",
  "scene.token.item.effect.delete-many": "approve",
  "scene.token.status.set": "allow",
  "scene.token.effect.list": "allow",
  "scene.token.effect.applied": "allow",
  "scene.token.effect.get": "allow",
  "scene.token.effect.create": "allow",
  "scene.token.effect.update": "allow",
  "scene.token.effect.delete": "approve",
  "scene.token.effect.clone": "allow",
  "scene.token.effect.create-many": "allow",
  "scene.token.effect.update-many": "allow",
  "scene.token.effect.delete-many": "approve",
  "scene.tile.list": "allow",
  "scene.tile.get": "allow",
  "scene.tile.create": "allow",
  "scene.tile.update": "allow",
  "scene.tile.delete": "approve",
  "scene.tile.clone": "allow",
  "scene.tile.create-many": "allow",
  "scene.tile.update-many": "allow",
  "scene.tile.delete-many": "approve",
  "scene.sound.list": "allow",
  "scene.sound.get": "allow",
  "scene.sound.create": "allow",
  "scene.sound.update": "allow",
  "scene.sound.delete": "approve",
  "scene.sound.clone": "allow",
  "scene.sound.create-many": "allow",
  "scene.sound.update-many": "allow",
  "scene.sound.delete-many": "approve",
  "scene.wall.list": "allow",
  "scene.wall.get": "allow",
  "scene.wall.create": "allow",
  "scene.wall.update": "allow",
  "scene.wall.delete": "approve",
  "scene.wall.clone": "allow",
  "scene.wall.create-many": "allow",
  "scene.wall.update-many": "allow",
  "scene.wall.delete-many": "approve",
  "scene.level.list": "allow",
  "scene.level.get": "allow",
  "scene.level.create": "allow",
  "scene.level.update": "allow",
  "scene.level.delete": "approve",
  "scene.level.clone": "allow",
  "scene.level.create-many": "allow",
  "scene.level.update-many": "allow",
  "scene.level.delete-many": "approve",
  "scene.note.list": "allow",
  "scene.note.get": "allow",
  "scene.note.create": "allow",
  "scene.note.update": "allow",
  "scene.note.delete": "approve",
  "scene.note.clone": "allow",
  "scene.note.create-many": "allow",
  "scene.note.update-many": "allow",
  "scene.note.delete-many": "approve",
  "scene.drawing.list": "allow",
  "scene.drawing.get": "allow",
  "scene.drawing.create": "allow",
  "scene.drawing.update": "allow",
  "scene.drawing.delete": "approve",
  "scene.drawing.clone": "allow",
  "scene.drawing.create-many": "allow",
  "scene.drawing.update-many": "allow",
  "scene.drawing.delete-many": "approve",
  "scene.light.list": "allow",
  "scene.light.get": "allow",
  "scene.light.create": "allow",
  "scene.light.update": "allow",
  "scene.light.delete": "approve",
  "scene.light.clone": "allow",
  "scene.light.create-many": "allow",
  "scene.light.update-many": "allow",
  "scene.light.delete-many": "approve",
  "scene.template.list": "allow",
  "scene.template.get": "allow",
  "scene.template.create": "allow",
  "scene.template.update": "allow",
  "scene.template.delete": "approve",
  "scene.template.clone": "allow",
  "scene.template.create-many": "allow",
  "scene.template.update-many": "allow",
  "scene.template.delete-many": "approve",
  "scene.region.list": "allow",
  "scene.region.get": "allow",
  "scene.region.create": "allow",
  "scene.region.update": "allow",
  "scene.region.delete": "approve",
  "scene.region.clone": "allow",
  "scene.region.create-many": "allow",
  "scene.region.update-many": "allow",
  "scene.region.delete-many": "approve",
  "scene.region.behavior.list": "allow",
  "scene.region.behavior.get": "allow",
  "scene.region.behavior.create": "allow",
  "scene.region.behavior.update": "allow",
  "scene.region.behavior.delete": "approve",
  "scene.region.behavior.clone": "allow",
  "scene.region.behavior.executable.create": "deny",
  "scene.region.behavior.executable.update": "deny",
  "scene.region.behavior.executable.clone": "deny",
  "item.list": "allow",
  "item.get": "allow",
  "item.get-many": "allow",
  "item.create": "allow",
  "item.update": "allow",
  "item.delete": "approve",
  "item.clone": "allow",
  "item.import-from-compendium": "allow",
  "item.ownership.set": "allow",
  "item.update-many": "allow",
  "item.delete-many": "approve",
  "item.effect.list": "allow",
  "item.effect.get": "allow",
  "item.effect.create": "allow",
  "item.effect.update": "allow",
  "item.effect.delete": "approve",
  "item.effect.clone": "allow",
  "item.effect.create-many": "allow",
  "item.effect.update-many": "allow",
  "item.effect.delete-many": "approve",
  "journal.list": "allow",
  "journal.get": "allow",
  "journal.get-many": "allow",
  "journal.create": "allow",
  "journal.update": "allow",
  "journal.delete": "approve",
  "journal.clone": "allow",
  "journal.import-from-compendium": "allow",
  "journal.show": "allow",
  "journal.ownership.set": "allow",
  "journal.update-many": "allow",
  "journal.delete-many": "approve",
  "journal.page.list": "allow",
  "journal.page.get": "allow",
  "journal.page.create": "allow",
  "journal.page.update": "allow",
  "journal.page.delete": "approve",
  "journal.category.list": "allow",
  "journal.category.get": "allow",
  "journal.category.create": "allow",
  "journal.category.update": "allow",
  "journal.category.delete": "approve",
  "macro.list": "allow",
  "macro.get": "allow",
  "macro.get-many": "allow",
  "macro.create": "allow",
  "macro.update": "allow",
  "macro.delete": "approve",
  "macro.clone": "allow",
  "macro.execute": "deny",
  "macro.approve": "approve",
  "macro.approve-many": "approve",
  "macro.import-from-compendium": "allow",
  "macro.ownership.set": "allow",
  "playlist.list": "allow",
  "playlist.get": "allow",
  "playlist.get-many": "allow",
  "playlist.create": "allow",
  "playlist.update": "allow",
  "playlist.delete": "approve",
  "playlist.clone": "allow",
  "playlist.import-from-compendium": "allow",
  "playlist.ownership.set": "allow",
  "playlist.sound.list": "allow",
  "playlist.sound.get": "allow",
  "playlist.sound.create": "allow",
  "playlist.sound.update": "allow",
  "playlist.sound.delete": "approve",
  "playlist.sound.clone": "allow",
  "playlist.play": "allow",
  "playlist.stop": "allow",
  "playlist.playNext": "allow",
  "playlist.sound.play": "allow",
  "playlist.sound.stop": "allow",
  "table.list": "allow",
  "table.get": "allow",
  "table.get-many": "allow",
  "table.create": "allow",
  "table.update": "allow",
  "table.delete": "approve",
  "table.clone": "allow",
  "table.import-from-compendium": "allow",
  "table.draw": "allow",
  "table.reset": "allow",
  "table.ownership.set": "allow",
  "table.result.list": "allow",
  "table.result.get": "allow",
  "table.result.create": "allow",
  "table.result.update": "allow",
  "table.result.delete": "approve",
  "table.result.clone": "allow",
  "combat.list": "allow",
  "combat.get": "allow",
  "combat.create": "allow",
  "combat.update": "allow",
  "combat.delete": "approve",
  "combat.start": "allow",
  "combat.activate": "allow",
  "combat.next-turn": "allow",
  "combat.previous-turn": "allow",
  "combat.next-round": "allow",
  "combat.previous-round": "allow",
  "combat.reset-initiative": "allow",
  "combat.roll-initiative": "allow",
  "combat.set-initiative": "allow",
  "combat.combatant.list": "allow",
  "combat.combatant.get": "allow",
  "combat.combatant.create": "allow",
  "combat.combatant.update": "allow",
  "combat.combatant.delete": "approve",
  "combat.group.list": "allow",
  "combat.group.get": "allow",
  "combat.group.create": "allow",
  "combat.group.update": "allow",
  "combat.group.delete": "approve",
  "cards.list": "allow",
  "cards.get": "allow",
  "cards.get-many": "allow",
  "cards.create": "allow",
  "cards.update": "allow",
  "cards.clone": "allow",
  "cards.import-from-compendium": "allow",
  "cards.delete": "approve",
  "cards.ownership.set": "allow",
  "cards.shuffle": "allow",
  "cards.reset": "allow",
  "cards.deal": "allow",
  "cards.draw": "allow",
  "cards.pass": "allow",
  "cards.card.list": "allow",
  "cards.card.get": "allow",
  "cards.card.create": "allow",
  "cards.card.update": "allow",
  "cards.card.clone": "allow",
  "cards.card.delete": "approve",
  "chat.list": "allow",
  "chat.get": "allow",
  "chat.create": "allow",
  "chat.delete": "approve",
  "chat.flush": "approve",
  "actor.list": "allow",
  "actor.get": "allow",
  "actor.get-many": "allow",
  "actor.create": "allow",
  "actor.update": "allow",
  "actor.delete": "approve",
  "actor.clone": "allow",
  "actor.status.set": "allow",
  "actor.ownership.set": "allow",
  "actor.item.list": "allow",
  "actor.item.create": "allow",
  "actor.item.update": "allow",
  "actor.item.get": "allow",
  "actor.item.delete": "approve",
  "actor.item.clone": "allow",
  "actor.item.import-from-compendium": "allow",
  "actor.item.create-many": "allow",
  "actor.item.update-many": "allow",
  "actor.item.delete-many": "approve",
  "actor.update-many": "allow",
  "actor.delete-many": "approve",
  "actor.effect.list": "allow",
  "actor.effect.applied": "allow",
  "actor.effect.get": "allow",
  "actor.effect.create": "allow",
  "actor.effect.update": "allow",
  "actor.effect.delete": "approve",
  "actor.effect.clone": "allow",
  "actor.effect.create-many": "allow",
  "actor.effect.update-many": "allow",
  "actor.effect.delete-many": "approve",
  "actor.item.effect.list": "allow",
  "actor.item.effect.get": "allow",
  "actor.item.effect.create": "allow",
  "actor.item.effect.update": "allow",
  "actor.item.effect.delete": "approve",
  "actor.item.effect.clone": "allow",
  "actor.item.effect.create-many": "allow",
  "actor.item.effect.update-many": "allow",
  "actor.item.effect.delete-many": "approve",
  "file.list": "allow",
  "file.stat": "allow",
  "file.size": "allow",
  "file.read": "allow",
  "file.mkdir": "allow",
  "file.upload": "allow",
  "file.delete": "approve",
  "file.move": "approve",
  "compendium.list": "allow",
  "compendium.index": "allow",
  "compendium.get": "allow",
  "compendium.get-many": "allow",
  "folder.list": "allow",
  "folder.get": "allow",
  "folder.create": "allow",
  "folder.update": "allow",
  "folder.delete": "approve",
  "game.pause": "allow",
  "image.show": "allow",
  "canvas.capture": "allow",
  "canvas.pan": "approve",
  "canvas.view-scene": "approve",
  "user.list": "allow",
  "user.get": "allow",
  "user.create": "approve",
  "user.update": "allow",
  "user.delete": "approve",
  "user.role.set": "deny",
  "user.permissions.set": "deny",
  "setting.list": "allow",
  "setting.get": "allow",
  "setting.get-many": "allow",
  "setting.set": "deny",
  "setting.set-many": "deny",
  "actor.import-from-compendium": "allow",
  "world.audit-files": "allow",
  "world.references": "allow",
  "world.search": "allow",
  "document.resolve": "allow",
  "approval.await": "allow",
  "approval.cancel": "allow",
  "policy.snapshot": "allow"
});

// packages/protocol/src/command-risk.js
var DESTRUCTIVE_VERBS = Object.freeze(["delete", "delete-many"]);
var DESTRUCTIVE_COMMANDS = Object.freeze([
  "chat.flush",
  "file.move",
  "scene.fog.reset",
  "scene.token.restore-delta"
]);
var APPROVE_EXTRA_COMMANDS = Object.freeze([
  "system.reload",
  "user.create",
  "canvas.pan",
  "canvas.view-scene",
  "macro.approve",
  "macro.approve-many"
]);
var DENIED_BY_DEFAULT_COMMANDS = Object.freeze([
  "macro.execute",
  "setting.set",
  "setting.set-many",
  "user.role.set",
  "user.permissions.set",
  "scene.region.behavior.executable.create",
  "scene.region.behavior.executable.update",
  "scene.region.behavior.executable.clone"
]);
function isDestructiveCommand(name) {
  const separator = name.lastIndexOf(".");
  const verb = separator === -1 ? "" : name.slice(separator + 1);
  return DESTRUCTIVE_VERBS.includes(verb) || DESTRUCTIVE_COMMANDS.includes(name);
}
function defaultBehaviorFor(name) {
  if (DENIED_BY_DEFAULT_COMMANDS.includes(name)) return "deny";
  if (isDestructiveCommand(name) || APPROVE_EXTRA_COMMANDS.includes(name)) return "approve";
  return "allow";
}

// packages/protocol/src/policy.js
var POLICY_BEHAVIORS = Object.freeze(["allow", "approve", "deny"]);
var POLICY_EXEMPT_COMMANDS = Object.freeze([
  "system.ping",
  "system.info",
  "approval.await",
  "approval.cancel",
  "policy.snapshot"
]);
function defaultProfile(name) {
  return Object.hasOwn(DEFAULT_COMMAND_PROFILE, name) ? DEFAULT_COMMAND_PROFILE[name] : void 0;
}
export {
  APPROVAL_AWAIT_COMMAND,
  APPROVAL_AWAIT_PARK_CAP_MS,
  APPROVAL_CANCEL_COMMAND,
  APPROVAL_PENDING_MAX,
  APPROVAL_RESULT_RETENTION_MS,
  APPROVAL_TIMEOUT_DEFAULT_MINUTES,
  APPROVAL_TIMEOUT_MAX_MINUTES,
  APPROVAL_TIMEOUT_MIN_MINUTES,
  APPROVE_EXTRA_COMMANDS,
  AUDIT_FILES_MAX_DIRS,
  AUDIT_FILE_SCOPES,
  AUTH_AWAIT_PARK_CAP_MS,
  AUTH_FIRST_MESSAGE_TIMEOUT_MS,
  AUTH_PRUNE_DEFAULT_DAYS,
  BATCH_GET_MAX_IDS,
  BATCH_WRITE_MAX_ITEMS,
  BATCH_WRITE_PERSISTED_STATUSES,
  BATCH_WRITE_STATUSES,
  BATCH_WRITE_SUCCESS_STATUSES,
  BRIDGE_GOODBYE_SCHEMA,
  BRIDGE_HELLO_ACK_SCHEMA,
  BRIDGE_LEASE_MS,
  BRIDGE_RELEASE_CLOSE_CODE,
  BRIDGE_RELEASE_CLOSE_REASON,
  BRIDGE_TAKEOVER_CLOSE_CODE,
  BRIDGE_TAKEOVER_CLOSE_REASON,
  CARDS_ACTION_CHAT_STATUSES,
  CARDS_ACTION_MUTATION_OUTCOMES,
  CARDS_ACTION_RECONCILIATIONS,
  CARDS_DELETE_CHAT_STATUSES,
  CARDS_DRAW_MODES,
  CARDS_PASS_MAX_IDS,
  CARDS_RECALL_CONSEQUENCE_SCOPES,
  CARDS_RECALL_STATUSES,
  CHAT_CAPTURE_STATUSES,
  CLIENT_HELLO_ACK_SCHEMA,
  CLIENT_HELLO_SCHEMA,
  CLIENT_ID_MAX_LENGTH,
  CLIENT_ID_MIN_LENGTH,
  CLIENT_ID_PATTERN,
  CLIENT_ID_SCHEMA,
  CLIENT_LABEL_CHARACTER_PATTERN,
  CLIENT_LABEL_MAX_LENGTH,
  CLIENT_LABEL_PATTERN,
  CLIENT_LABEL_SCHEMA,
  COMBAT_INITIATIVE_MODES,
  COMBAT_INITIATIVE_SELECTIONS,
  COMBAT_MUTATION_OUTCOMES,
  COMBAT_ROLL_MODES,
  COMBAT_TRANSITIONS,
  COMMAND_DEFINITIONS,
  COMMAND_FAMILIES,
  COMMAND_NAMES,
  COMMAND_QUERY_MISS_HINT,
  COMMAND_RESPONSE_SCHEMA,
  DAEMON_HTTP_BODY_MAX_BYTES,
  DAEMON_HTTP_ERROR_SCHEMA,
  DAEMON_HTTP_ROUTES,
  DAEMON_IDLE_GRACE_DEFAULT_MS,
  DAEMON_INFO_SCHEMA,
  DAEMON_OPERATIONS,
  DAEMON_OPERATION_DEFINITIONS,
  DAEMON_REQUEST_SCHEMA,
  DAEMON_REQUEST_VARIANT_SCHEMAS,
  DAEMON_RESPONSE_SCHEMA,
  DAEMON_SHUTDOWN_ACCEPTED_SCHEMA,
  DAEMON_SHUTDOWN_MODES,
  DAEMON_SHUTDOWN_REQUEST_SCHEMA,
  DAEMON_STATES,
  DAEMON_STOP_CLOSE_CODE,
  DAEMON_STOP_CLOSE_REASON_MAX_BYTES,
  DAEMON_STOP_NOTICE_SCHEMA,
  DAEMON_STOP_REASONS,
  DEFAULT_COMMAND_PROFILE,
  DEFAULT_DAEMON_URL,
  DEFAULT_UPLOAD_SIZE_LIMIT_BYTES,
  DEFAULT_WS_MAX_PAYLOAD_BYTES,
  DENIED_BY_DEFAULT_COMMANDS,
  DISCOVERABLE_COMMAND_NAMES,
  ERROR_CODES,
  FOG_RESET_CONFIRM_POLL_INTERVAL_MS,
  FOG_RESET_CONFIRM_TIMEOUT_MS,
  HELLO_SCHEMA,
  MACRO_EXECUTE_TIMEOUT_DEFAULT_MS,
  MACRO_EXECUTE_TIMEOUT_MAX_MS,
  MESSAGE_TYPES,
  MODULE_ID,
  MODULE_TITLE,
  PAIRING_PENDING_MAX,
  PAIRING_PENDING_SCHEMA,
  PAIRING_REQUEST_SCHEMA,
  PAIRING_REQUEST_TTL_MS,
  PAIRING_RESULT_SCHEMA,
  POLICY_BEHAVIORS,
  POLICY_DISCOVERY_TIMEOUT_MS,
  POLICY_EXEMPT_COMMANDS,
  POLICY_SNAPSHOT_COMMAND,
  PREPARED_VALUE_MAX_BYTES,
  PREPARED_VALUE_MAX_DEPTH,
  PREPARED_VALUE_MAX_NODES,
  PROTOCOL_COMPONENTS,
  PROTOCOL_HANDSHAKES,
  PROTOCOL_VERSION,
  READ_ENCODING_CEILING_BYTES,
  RECONNECT_BASE_DELAY_MS,
  RECONNECT_MAX_DELAY_MS,
  REFERENCES_MAX_MATCHES,
  REFERENCE_DEFAULT_SCOPES,
  REFERENCE_SCOPES,
  REFUSED_VERSION_PATTERN,
  RENDERED_IMAGE_FORMATS,
  RENDERED_IMAGE_MAX_BYTES,
  RENDERED_IMAGE_MAX_DIMENSION,
  RENDERED_IMAGE_MIN_DIMENSION,
  REQUEST_SCHEMA,
  SCENE_SNAPSHOT_DEFAULT_SIZE,
  SCENE_SNAPSHOT_LAYERS,
  SCENE_THUMBNAIL_MAX_BYTES,
  SCENE_THUMBNAIL_MAX_DIMENSION,
  SCENE_THUMBNAIL_MIN_DIMENSION,
  SCENE_THUMBNAIL_RESPONSE_MAX_BYTES,
  SEARCH_COMPENDIUM_INDEX_MAX_BYTES,
  SEARCH_COMPENDIUM_INDEX_MAX_ENTRIES,
  SEARCH_CORPUS_STATUSES,
  SEARCH_DOC_TEXT_MAX_CHARS,
  SEARCH_INDEXED_TYPES,
  SEARCH_INDEX_BYTES_PER_CHAR,
  SEARCH_INDEX_BYTES_PER_ENTRY,
  SEARCH_MAX_MATCHES,
  SEARCH_MODES,
  SEARCH_QUERY_MAX_LENGTH,
  SEARCH_QUERY_MIN_LENGTH,
  SEARCH_RESPONSE_MAX_BYTES,
  SEARCH_RESULT_DEFAULT_LIMIT,
  SEARCH_RESULT_MAX_LIMIT,
  SEARCH_RESULT_SOURCES,
  SEARCH_SNIPPET_FIELDS,
  SEARCH_SNIPPET_MAX_CHARS,
  SEARCH_SNIPPET_MAX_MATCHES,
  SEARCH_SNIPPET_RADIUS,
  SEARCH_SOURCES,
  SEARCH_SYSTEM_WALK_MAX_BYTES,
  SEARCH_SYSTEM_WALK_MAX_DEPTH,
  SEARCH_SYSTEM_WALK_MAX_NODES,
  SEARCH_WORLD_INDEX_MAX_BYTES,
  SEARCH_WORLD_INDEX_MAX_ENTRIES,
  SERIALIZE_OMISSIONS_MAX,
  SETTING_VALUE_MAX_BYTES,
  SETTING_VALUE_MAX_DEPTH,
  SETTING_VALUE_MAX_NODES,
  TABLE_DRAW_MAX_COUNT,
  TABLE_MUTATION_OUTCOMES,
  TABLE_ROLL_MODES,
  TRANSPORT_MESSAGE_SCHEMAS,
  UPLOAD_SIZE_LIMIT_MAX_BYTES,
  WRITE_COMMANDS,
  createBridgeHello,
  createClientHello,
  createCommandResponse,
  createDaemonStopCloseReason,
  createErrorResponse,
  createProtocolError,
  defaultBehaviorFor,
  defaultProfile,
  estimateSearchIndexBytes,
  familyOf,
  findCommands,
  getCommandDefinition,
  getCommandDescription,
  getCommandMetadata,
  getInvalidCommandError,
  getInvalidMessageError,
  getInvalidParamsError,
  getProtocolVersionError,
  hasSideEffect,
  isDestructiveCommand,
  isKnownCommand,
  isMutationCommand,
  isReadOnlyCommand,
  isWriteCommand,
  normalizeComparableProtocolVersion,
  pairingPruneCutoffAt,
  parseBridgeMessage,
  parseDaemonStopCloseReason,
  resolveEffectiveLimits,
  supportsDryRun,
  validateClientHello,
  validateCommandRequest,
  validateDaemonHttpError,
  validateDaemonInfo,
  validateDaemonRequest,
  validateDaemonShutdownAccepted,
  validateDaemonShutdownRequest,
  validateDaemonStopNotice,
  validateHelloMessage,
  validatePairingRequest,
  validateSchema,
  validateTransportMessage,
  wsMaxPayloadForUploadLimit
};
