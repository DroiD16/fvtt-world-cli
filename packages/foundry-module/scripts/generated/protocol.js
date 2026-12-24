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
var nonEmptyStringSchema = { type: "string", minLength: 1 };
function closedObjectSchema(properties, required = []) {
  return {
    type: "object",
    required,
    properties,
    additionalProperties: false
  };
}
function openPayloadSchema(properties) {
  return {
    type: "object",
    required: [],
    properties,
    additionalProperties: true,
    minProperties: 1
  };
}
var emptyObjectSchema = closedObjectSchema({});
var paginationProperties = {
  limit: { type: "integer", minimum: 1 },
  offset: { type: "integer", minimum: 0 }
};
var paginatedListSchema = closedObjectSchema({ ...paginationProperties });
var nameFilterProperty = {
  name: nonEmptyStringSchema
};
var nameFilteredListSchema = closedObjectSchema({ ...nameFilterProperty, ...paginationProperties });
var folderFilteredListSchema = closedObjectSchema({
  ...nameFilterProperty,
  folder: nonEmptyStringSchema,
  ...paginationProperties
});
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
function crudCommands(prefix, {
  scopeProperties = emptyScopeProperties,
  idKey,
  createSchema,
  patchSchema,
  clonePatchSchema = patchSchema,
  listSchema,
  listExtra = {},
  listAfter = {},
  getExtra = {},
  getManyExtra = {},
  createExtra = {},
  createAfter = {},
  updateExtra = {},
  updateAfter = {},
  deleteExtra = {},
  cloneExtra = {},
  descriptions
}) {
  const scopeKeys = Object.keys(scopeProperties);
  const idProperty = idKey ? { [idKey]: nonEmptyStringSchema } : {};
  const targetKeys = idKey ? [...scopeKeys, idKey] : scopeKeys;
  const builders = {
    list: (description) => cmd(
      listSchema ?? closedObjectSchema(
        { ...scopeProperties, ...listExtra, ...paginationProperties, ...listAfter },
        scopeKeys
      ),
      { description }
    ),
    get: (description) => cmd(closedObjectSchema({ ...scopeProperties, ...idProperty, ...getExtra }, targetKeys), {
      description
    }),
    "get-many": (description) => cmd(closedObjectSchema({ ...batchIdsProperty, ...getManyExtra }, ["ids"]), { description }),
    create: (description) => cmd(
      closedObjectSchema(
        {
          ...scopeProperties,
          data: createSchema,
          ...createExtra,
          ...dryRunProperty,
          ...idempotencyKeyProperty,
          ...createAfter
        },
        [...scopeKeys, "data"]
      ),
      { description, mutation: true }
    ),
    update: (description) => cmd(
      closedObjectSchema(
        {
          ...scopeProperties,
          ...idProperty,
          patch: patchSchema,
          ...updateExtra,
          ...dryRunProperty,
          ...updateAfter
        },
        [...targetKeys, "patch"]
      ),
      { description, mutation: true }
    ),
    delete: (description) => cmd(
      closedObjectSchema(
        { ...scopeProperties, ...idProperty, ...deleteExtra, ...dryRunProperty },
        targetKeys
      ),
      { description, mutation: true }
    ),
    clone: (description) => cmd(
      closedObjectSchema(
        {
          ...scopeProperties,
          ...idProperty,
          patch: clonePatchSchema,
          ...cloneExtra,
          ...dryRunProperty,
          ...idempotencyKeyProperty
        },
        targetKeys
      ),
      { description, mutation: true }
    )
  };
  return Object.fromEntries(
    Object.entries(descriptions).map(([verb, description]) => [
      `${prefix}.${verb}`,
      builders[verb](description)
    ])
  );
}
var sceneScopeProperties = { sceneId: nonEmptyStringSchema };
var emptyScopeProperties = {};
var actorScopeProperties = { actorId: nonEmptyStringSchema };
var itemScopeProperties = { itemId: nonEmptyStringSchema };
var actorItemScopeProperties = {
  actorId: nonEmptyStringSchema,
  itemId: nonEmptyStringSchema
};
var sceneTokenScopeProperties = {
  sceneId: nonEmptyStringSchema,
  tokenId: nonEmptyStringSchema
};
var sceneTokenItemScopeProperties = {
  sceneId: nonEmptyStringSchema,
  tokenId: nonEmptyStringSchema,
  itemId: nonEmptyStringSchema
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
var actorDataSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    type: nonEmptyStringSchema,
    img: { type: ["string", "null"], minLength: 1 },
    folder: nullableStringSchema,
    sort: { type: "number" },
    system: freeformObjectSchema,
    prototypeToken: freeformObjectSchema,
    flags: freeformObjectSchema
  },
  ["name", "type"]
);
var actorPatchSchema = patchFrom(actorDataSchema, { omit: ["type"] });
var actorCommands = {
  ...crudCommands("actor", {
    idKey: "actorId",
    createSchema: actorDataSchema,
    patchSchema: actorPatchSchema,
    listSchema: {
      ...folderFilteredListSchema,
      properties: { ...folderFilteredListSchema.properties, type: nonEmptyStringSchema }
    },
    getExtra: actorIncludeProperty,
    getManyExtra: actorIncludeProperty,
    createAfter: includeProperty,
    updateAfter: includeProperty,
    deleteExtra: { force: { type: "boolean" } },
    descriptions: {
      list: "List the actors with optional name, folder and type filters and pagination.",
      get: "Read one actor by id.",
      "get-many": "Read several actors by id in one request.",
      create: "Create an actor.",
      update: "Patch the stored fields of an actor.",
      delete: "Delete an actor.",
      clone: "Duplicate an actor, optionally with field overrides."
    }
  }),
  "actor.status.set": cmd(
    closedObjectSchema({ ...actorScopeProperties, ...statusSetProperties, ...dryRunProperty }, [
      "actorId",
      "statusId",
      "active"
    ]),
    {
      description: "Turn one configured status effect on or off for an actor, as the token HUD does.",
      mutation: true
    }
  ),
  "actor.ownership.set": cmd(ownershipSetSchema("actorId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of an actor.",
    mutation: true
  }),
  ...crudCommands("actor.item", {
    scopeProperties: actorScopeProperties,
    idKey: "itemId",
    createSchema: embeddedItemDataSchema,
    patchSchema: itemPatchSchema,
    listExtra: nameFilterProperty,
    listAfter: includeProperty,
    getExtra: itemGetIncludeProperty,
    createAfter: includeProperty,
    updateAfter: includeProperty,
    descriptions: {
      list: "List the items owned by an actor.",
      create: "Create an item on an actor.",
      update: "Patch an item owned by an actor.",
      get: "Read one item owned by an actor.",
      delete: "Delete an item owned by an actor.",
      clone: "Duplicate an item owned by an actor."
    }
  }),
  "actor.item.import-from-compendium": cmd(
    closedObjectSchema(
      {
        actorId: nonEmptyStringSchema,
        pack: nonEmptyStringSchema,
        entryId: nonEmptyStringSchema,
        patch: itemPatchSchema,
        ...includeProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      ["actorId", "pack", "entryId"]
    ),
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
    closedObjectSchema({ ...actorScopeProperties, ...nameFilterProperty, ...paginationProperties }, [
      "actorId"
    ]),
    { description: "List the active effects stored on an actor." }
  ),
  "actor.effect.applied": cmd(
    closedObjectSchema({ ...actorScopeProperties, ...paginationProperties }, ["actorId"]),
    { description: "List the effects currently applied to an actor, including transferred item effects." }
  ),
  ...crudCommands("actor.effect", {
    scopeProperties: actorScopeProperties,
    idKey: "effectId",
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema,
    descriptions: {
      get: "Read one active effect of an actor.",
      create: "Create an active effect on an actor.",
      update: "Patch an active effect of an actor.",
      delete: "Delete an active effect of an actor.",
      clone: "Duplicate an active effect of an actor."
    }
  }),
  ...batchWriteCommands("actor.effect", {
    noun: "actor effect",
    scopeProperties: actorScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  ...crudCommands("actor.item.effect", {
    scopeProperties: actorItemScopeProperties,
    idKey: "effectId",
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the active effects of an item owned by an actor.",
      get: "Read one active effect of an item owned by an actor.",
      create: "Create an active effect on an item owned by an actor.",
      update: "Patch an active effect of an item owned by an actor.",
      delete: "Delete an active effect of an item owned by an actor.",
      clone: "Duplicate an active effect of an item owned by an actor."
    }
  }),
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
var cardsScopeProperties = { cardsId: nonEmptyStringSchema };
var cardFaceSchema = closedObjectSchema({
  name: { type: "string" },
  text: { type: "string" },
  img: { type: ["string", "null"], minLength: 1 }
});
var cardCreateSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    description: { type: "string" },
    type: nonEmptyStringSchema,
    system: freeformObjectSchema,
    suit: { type: "string" },
    value: { type: ["number", "null"] },
    back: cardFaceSchema,
    faces: { type: "array", items: cardFaceSchema },
    face: { type: ["integer", "null"], minimum: 0 },
    width: { type: ["integer", "null"], minimum: 1 },
    height: { type: ["integer", "null"], minimum: 1 },
    rotation: { type: "number", minimum: 0, exclusiveMaximum: 360 },
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  ["name"]
);
var cardPatchSchema = patchFrom(cardCreateSchema, { omit: ["type"] });
var cardsDataSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    type: { type: "string", enum: ["deck", "hand", "pile"] },
    description: { type: "string" },
    img: { type: ["string", "null"], minLength: 1 },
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
  ["name", "type"]
);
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
var cardsActionSchema = closedObjectSchema(
  {
    ...cardsScopeProperties,
    ...cardsActionChatProperty,
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  ["cardsId"]
);
var cardsCommands = {
  ...crudCommands("cards", {
    idKey: "cardsId",
    createSchema: cardsDataSchema,
    patchSchema: cardsPatchSchema,
    listSchema: folderFilteredListSchema,
    descriptions: {
      list: "List the card stacks with optional name and folder filters and pagination.",
      get: "Read one card stack with its cards.",
      "get-many": "Read several card stacks by id in one request.",
      create: "Create a card stack.",
      update: "Patch the stored fields of a card stack.",
      clone: "Duplicate a card stack; the copied cards get new ids and arrive undrawn while keeping their origin."
    }
  }),
  "cards.import-from-compendium": cmd(compendiumImportSchema(cardsPatchSchema), {
    description: "Import a card stack from a compendium pack into the world.",
    mutation: true
  }),
  "cards.delete": cmd(
    closedObjectSchema({ ...cardsScopeProperties, ...dryRunProperty, ...idempotencyKeyProperty }, [
      "cardsId"
    ]),
    {
      description: "Delete a card stack after Foundry recalls its cards to their origin stacks.",
      mutation: true
    }
  ),
  "cards.ownership.set": cmd(ownershipSetSchema("cardsId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a card stack.",
    mutation: true
  }),
  "cards.shuffle": cmd(cardsActionSchema, {
    description: "Shuffle the cards of a stack.",
    mutation: true
  }),
  "cards.reset": cmd(cardsActionSchema, {
    description: "Recall a stack: a deck pulls its cards back from every other stack, a hand or pile returns its cards to their origin deck.",
    mutation: true
  }),
  "cards.deal": cmd(
    closedObjectSchema(
      {
        ...cardsScopeProperties,
        to: { type: "array", minItems: 1, items: nonEmptyStringSchema },
        ...cardsMoveCountProperty,
        how: { type: "string", enum: [...CARDS_DRAW_MODES] },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      ["cardsId", "to", "idempotencyKey"]
    ),
    { description: "Deal a number of cards from a stack into each destination stack.", mutation: true }
  ),
  "cards.draw": cmd(
    closedObjectSchema(
      {
        ...cardsScopeProperties,
        from: nonEmptyStringSchema,
        ...cardsMoveCountProperty,
        how: { type: "string", enum: [...CARDS_DRAW_MODES] },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      ["cardsId", "from", "idempotencyKey"]
    ),
    { description: "Draw cards from a source stack into the target stack.", mutation: true }
  ),
  "cards.pass": cmd(
    closedObjectSchema(
      {
        ...cardsScopeProperties,
        to: nonEmptyStringSchema,
        cardIds: {
          type: "array",
          minItems: 1,
          maxItems: CARDS_PASS_MAX_IDS,
          items: nonEmptyStringSchema
        },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      ["cardsId", "to", "cardIds", "idempotencyKey"]
    ),
    {
      description: "Pass named cards from a stack to a destination stack without an availability check.",
      mutation: true
    }
  ),
  ...crudCommands("cards.card", {
    scopeProperties: cardsScopeProperties,
    idKey: "cardId",
    createSchema: cardCreateSchema,
    patchSchema: cardPatchSchema,
    listSchema: closedObjectSchema({
      ...cardsScopeProperties,
      ...nameFilterProperty,
      ...paginationProperties
    }),
    descriptions: {
      list: "List the cards of a stack.",
      get: "Read one card of a stack.",
      create: "Add a card to a stack.",
      update: "Patch the stored fields of a card.",
      clone: "Duplicate a card inside its stack, keeping its drawn state and origin.",
      delete: "Remove a card from a stack."
    }
  })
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
var combatScopeProperties = { combatId: nonEmptyStringSchema };
var combatDataSchema = closedObjectSchema({
  name: { type: "string" },
  type: nonEmptyStringSchema,
  system: freeformObjectSchema,
  scene: { type: ["string", "null"], minLength: 1 },
  sort: { type: "integer" },
  flags: freeformObjectSchema
});
var combatPatchSchema = patchFrom(combatDataSchema, { omit: ["type"] });
var combatExpectedStateProperties = {
  expectedRound: { type: "integer", minimum: 0 },
  expectedTurn: { type: ["integer", "null"], minimum: 0 }
};
var COMBAT_TRANSITIONS = deepFreeze(["none", "turn", "round"]);
var COMBAT_MUTATION_OUTCOMES = deepFreeze(["committed", "unknown", "not-executed"]);
var COMBAT_ROLL_MODES = deepFreeze(["public", "gm", "blind", "self"]);
var COMBAT_INITIATIVE_SELECTIONS = deepFreeze(["all", "npc"]);
var COMBAT_INITIATIVE_MODES = deepFreeze(["ids", ...COMBAT_INITIATIVE_SELECTIONS]);
var combatAdvanceSchema = closedObjectSchema(
  {
    ...combatScopeProperties,
    ...combatExpectedStateProperties,
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  ["combatId", "idempotencyKey"]
);
var combatActionSchema = closedObjectSchema(
  { ...combatScopeProperties, ...dryRunProperty, ...idempotencyKeyProperty },
  ["combatId"]
);
var combatRollInitiativeSchema = closedObjectSchema(
  {
    ...combatScopeProperties,
    combatantIds: { type: "array", minItems: 1, items: nonEmptyStringSchema },
    select: { type: "string", enum: [...COMBAT_INITIATIVE_SELECTIONS] },
    formula: nonEmptyStringSchema,
    rollMode: { type: "string", enum: [...COMBAT_ROLL_MODES] },
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  ["combatId", "idempotencyKey"]
);
var combatSetInitiativeSchema = closedObjectSchema(
  {
    ...combatScopeProperties,
    combatantId: nonEmptyStringSchema,
    initiative: { type: ["number", "null"] },
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  ["combatId", "combatantId", "initiative"]
);
var combatantCreateSchema = closedObjectSchema({
  type: nonEmptyStringSchema,
  system: freeformObjectSchema,
  actorId: { type: ["string", "null"], minLength: 1 },
  tokenId: { type: ["string", "null"], minLength: 1 },
  sceneId: { type: ["string", "null"], minLength: 1 },
  name: { type: "string" },
  img: { type: ["string", "null"], minLength: 1 },
  initiative: { type: ["number", "null"] },
  hidden: { type: "boolean" },
  defeated: { type: "boolean" },
  group: { type: ["string", "null"], minLength: 1 },
  roundJoined: { type: "integer", minimum: 1 },
  flags: freeformObjectSchema
});
var combatantPatchSchema = patchFrom(combatantCreateSchema, { omit: ["type", "initiative"] });
var combatantGroupCreateSchema = closedObjectSchema({
  type: nonEmptyStringSchema,
  system: freeformObjectSchema,
  name: { type: "string" },
  img: { type: ["string", "null"], minLength: 1 },
  initiative: { type: ["number", "null"] },
  flags: freeformObjectSchema
});
var combatantGroupPatchSchema = patchFrom(combatantGroupCreateSchema, { omit: ["type"] });
var combatCommands = {
  ...crudCommands("combat", {
    idKey: "combatId",
    createSchema: combatDataSchema,
    patchSchema: combatPatchSchema,
    listSchema: paginatedListSchema,
    descriptions: {
      list: "List the combat encounters of the world.",
      get: "Read one combat encounter with its combatants.",
      create: "Create a combat encounter.",
      update: "Patch the stored fields of a combat encounter.",
      delete: "Delete a combat encounter."
    }
  }),
  "combat.start": cmd(combatActionSchema, {
    description: "Begin an encounter at round 1, turn 0.",
    mutation: true
  }),
  "combat.activate": cmd(combatActionSchema, {
    description: "Make an encounter the world's active one, deactivating every other active encounter.",
    mutation: true
  }),
  "combat.next-turn": cmd(combatAdvanceSchema, {
    description: "Advance a combat encounter to the next turn, rolling into the next round at the end of the order.",
    mutation: true
  }),
  "combat.previous-turn": cmd(combatAdvanceSchema, {
    description: "Rewind a combat encounter to the previous turn, which at turn 0 rewinds the round and at round 1 unstarts the encounter.",
    mutation: true
  }),
  "combat.next-round": cmd(combatAdvanceSchema, {
    description: "Advance a combat encounter to the next round.",
    mutation: true
  }),
  "combat.previous-round": cmd(combatAdvanceSchema, {
    description: "Rewind a combat encounter to the previous round, which at round 1 unstarts the encounter.",
    mutation: true
  }),
  "combat.reset-initiative": cmd(combatActionSchema, {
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
  ...crudCommands("combat.combatant", {
    scopeProperties: combatScopeProperties,
    idKey: "combatantId",
    createSchema: combatantCreateSchema,
    patchSchema: combatantPatchSchema,
    descriptions: {
      list: "List the combatants of an encounter.",
      get: "Read one combatant of an encounter.",
      create: "Add a combatant to an encounter.",
      update: "Patch the stored fields of a combatant.",
      delete: "Remove a combatant from an encounter."
    }
  }),
  ...crudCommands("combat.group", {
    scopeProperties: combatScopeProperties,
    idKey: "groupId",
    createSchema: combatantGroupCreateSchema,
    patchSchema: combatantGroupPatchSchema,
    descriptions: {
      list: "List the combatant groups of an encounter.",
      get: "Read one combatant group of an encounter.",
      create: "Create a combatant group in an encounter.",
      update: "Patch the stored fields of a combatant group.",
      delete: "Delete a combatant group of an encounter."
    }
  })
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
var folderMutableFields = {
  name: nonEmptyStringSchema,
  description: { type: "string" },
  color: { type: ["string", "null"], minLength: 1 },
  sorting: { type: "string", enum: ["a", "m"] },
  sort: { type: "number" },
  folder: nullableStringSchema,
  flags: freeformObjectSchema
};
var folderCreateDataSchema = closedObjectSchema({ ...folderMutableFields, type: nonEmptyStringSchema }, [
  "name",
  "type"
]);
var folderPatchSchema = {
  ...closedObjectSchema({ ...folderMutableFields }),
  minProperties: 1
};
var folderCommands = {
  ...crudCommands("folder", {
    idKey: "folderId",
    createSchema: folderCreateDataSchema,
    patchSchema: folderPatchSchema,
    listSchema: closedObjectSchema({
      type: nonEmptyStringSchema,
      ...nameFilterProperty,
      ...paginationProperties
    }),
    descriptions: {
      list: "List the folders of the world, optionally by document type.",
      get: "Read one folder by id.",
      create: "Create a folder for a document type.",
      update: "Patch the stored fields of a folder."
    }
  }),
  "folder.delete": cmd(
    closedObjectSchema(
      {
        folderId: nonEmptyStringSchema,
        deleteSubfolders: { type: "boolean" },
        deleteContents: { type: "boolean" },
        force: { type: "boolean" },
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      ["folderId"]
    ),
    { description: "Delete a folder, keeping or removing its contents as requested.", mutation: true }
  )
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
  ...crudCommands("item", {
    idKey: "itemId",
    createSchema: itemDataSchema,
    patchSchema: itemPatchSchema,
    listSchema: folderFilteredListSchema,
    getExtra: itemGetIncludeProperty,
    getManyExtra: itemGetIncludeProperty,
    createAfter: includeProperty,
    updateAfter: includeProperty,
    descriptions: {
      list: "List the world items with optional name and folder filters and pagination.",
      get: "Read one world item by id.",
      "get-many": "Read several world items by id in one request.",
      create: "Create a world item.",
      update: "Patch the stored fields of a world item.",
      delete: "Delete a world item.",
      clone: "Duplicate a world item, optionally with field overrides."
    }
  }),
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
  ...crudCommands("item.effect", {
    scopeProperties: itemScopeProperties,
    idKey: "effectId",
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the active effects of a world item.",
      get: "Read one active effect of a world item.",
      create: "Create an active effect on a world item.",
      update: "Patch an active effect of a world item.",
      delete: "Delete an active effect of a world item.",
      clone: "Duplicate an active effect of a world item."
    }
  }),
  ...batchWriteCommands("item.effect", {
    noun: "item effect",
    scopeProperties: itemScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  })
};

// packages/protocol/src/schemas/journal.js
var journalScopeProperties = { journalId: nonEmptyStringSchema };
var journalPageTextSchema = {
  ...closedObjectSchema({
    content: { type: "string" },
    markdown: { type: "string" },
    format: { type: "number", enum: [1, 2] }
  }),
  minProperties: 1
};
var journalPageTitleSchema = {
  ...closedObjectSchema({
    show: { type: "boolean" },
    level: { type: "integer", minimum: 1, maximum: 6 }
  }),
  minProperties: 1
};
var journalPageImageSchema = {
  ...closedObjectSchema({ caption: { type: "string" } }),
  minProperties: 1
};
var journalPageVideoSchema = {
  ...closedObjectSchema({
    controls: { type: "boolean" },
    loop: { type: "boolean" },
    autoplay: { type: "boolean" },
    volume: { type: "number", minimum: 0, maximum: 1 },
    timestamp: { type: ["number", "null"], minimum: 0 },
    width: { type: ["integer", "null"], exclusiveMinimum: 0 },
    height: { type: ["integer", "null"], exclusiveMinimum: 0 }
  }),
  minProperties: 1
};
var journalPageCreateSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    type: nonEmptyStringSchema,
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
  ["name", "type"]
);
var journalPagePatchSchema = patchFrom(journalPageCreateSchema, {
  prepend: { id: nonEmptyStringSchema }
});
var journalPageOwnPatchSchema = patchFrom(journalPageCreateSchema);
var journalDataSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    folder: nullableStringSchema,
    sort: { type: "number" },
    pages: { type: "array", items: journalPageCreateSchema },
    flags: freeformObjectSchema
  },
  ["name"]
);
var journalPatchSchema = {
  ...closedObjectSchema({
    name: nonEmptyStringSchema,
    folder: nullableStringSchema,
    sort: { type: "number" },
    pages: { type: "array", items: journalPagePatchSchema, minItems: 1 },
    deletePageIds: { type: "array", items: nonEmptyStringSchema, minItems: 1 },
    flags: freeformObjectSchema
  }),
  minProperties: 1
};
var journalCategoryCreateSchema = closedObjectSchema(
  {
    name: { type: "string" },
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  ["name"]
);
var journalCategoryPatchSchema = patchFrom(journalCategoryCreateSchema);
var journalDocumentPatchSchema = {
  ...closedObjectSchema({
    name: nonEmptyStringSchema,
    folder: nullableStringSchema,
    sort: { type: "number" },
    flags: freeformObjectSchema
  }),
  minProperties: 1
};
var journalClonePatchSchema = {
  ...closedObjectSchema({
    name: nonEmptyStringSchema,
    folder: nullableStringSchema,
    sort: { type: "number" }
  }),
  minProperties: 1
};
var journalCommands = {
  ...crudCommands("journal", {
    idKey: "journalId",
    createSchema: journalDataSchema,
    patchSchema: journalPatchSchema,
    clonePatchSchema: journalClonePatchSchema,
    listSchema: folderFilteredListSchema,
    descriptions: {
      list: "List the journal entries with optional name and folder filters and pagination.",
      get: "Read one journal entry with its pages.",
      "get-many": "Read several journal entries by id in one request.",
      create: "Create a journal entry with its pages.",
      update: "Patch a journal entry and its pages.",
      delete: "Delete a journal entry.",
      clone: "Duplicate a journal entry, optionally with field overrides."
    }
  }),
  "journal.import-from-compendium": cmd(compendiumImportSchema(journalDocumentPatchSchema), {
    description: "Import a journal entry from a compendium pack into the world.",
    mutation: true
  }),
  "journal.show": cmd(
    closedObjectSchema({ journalId: nonEmptyStringSchema, force: { type: "boolean" }, ...userIdsProperty }, [
      "journalId"
    ]),
    {
      description: "Open a journal entry or one of its pages in the browsers of connected users.",
      sideEffect: true
    }
  ),
  "journal.ownership.set": cmd(
    ownershipSetSchema("journalId", {
      levelSchema: journalOwnershipLevelSchema,
      extraProperties: { pageId: nonEmptyStringSchema }
    }),
    { description: "Set the ownership levels of a journal entry or one of its pages.", mutation: true }
  ),
  ...batchWriteCommands("journal", {
    noun: "journal entry",
    scopeProperties: emptyScopeProperties,
    patchSchema: journalDocumentPatchSchema,
    verbs: ["update-many", "delete-many"]
  }),
  ...crudCommands("journal.page", {
    scopeProperties: journalScopeProperties,
    idKey: "pageId",
    createSchema: journalPageCreateSchema,
    patchSchema: journalPageOwnPatchSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the pages of a journal entry with optional name filter and pagination.",
      get: "Read one page of a journal entry.",
      create: "Create a page in a journal entry.",
      update: "Patch one page of a journal entry.",
      delete: "Delete one page of a journal entry."
    }
  }),
  ...crudCommands("journal.category", {
    scopeProperties: journalScopeProperties,
    idKey: "categoryId",
    createSchema: journalCategoryCreateSchema,
    patchSchema: journalCategoryPatchSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the page categories of a journal entry.",
      get: "Read one page category of a journal entry.",
      create: "Create a page category in a journal entry.",
      update: "Patch a page category of a journal entry.",
      delete: "Delete a page category of a journal entry."
    }
  })
};

// packages/protocol/src/schemas/macro.js
var macroTypeSchema = { type: "string", enum: ["script", "chat"] };
var macroScopeSchema = { type: "string", enum: ["global", "actors", "actor"] };
var macroDataSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    type: macroTypeSchema,
    command: { type: "string" },
    img: { type: ["string", "null"], minLength: 1 },
    folder: nullableStringSchema,
    scope: macroScopeSchema,
    flags: freeformObjectSchema
  },
  ["name"]
);
var macroPatchSchema = patchFrom(macroDataSchema);
var macroExecuteArgsSchema = {
  ...freeformObjectSchema,
  propertyNames: { pattern: "^[A-Za-z_$][A-Za-z0-9_$]*$" }
};
var macroExecuteScopeSchema = {
  ...closedObjectSchema({
    actorId: nonEmptyStringSchema,
    sceneId: nonEmptyStringSchema,
    tokenId: nonEmptyStringSchema,
    args: macroExecuteArgsSchema
  }),
  minProperties: 1
};
var macroCommands = {
  ...crudCommands("macro", {
    idKey: "macroId",
    createSchema: macroDataSchema,
    patchSchema: macroPatchSchema,
    listSchema: folderFilteredListSchema,
    descriptions: {
      list: "List the macros with optional name and folder filters and pagination.",
      get: "Read one macro including its command body.",
      "get-many": "Read several macros by id in one request.",
      create: "Create a chat or script macro.",
      update: "Patch the stored fields of a macro.",
      delete: "Delete a macro.",
      clone: "Duplicate a macro, optionally with field overrides."
    }
  }),
  "macro.execute": cmd(
    closedObjectSchema(
      {
        macroId: nonEmptyStringSchema,
        scope: macroExecuteScopeSchema,
        timeoutMs: { type: "integer", minimum: 1, maximum: MACRO_EXECUTE_TIMEOUT_MAX_MS },
        ...dryRunProperty
      },
      ["macroId"]
    ),
    { description: "Run a macro in the GM client and wait for it to finish.", mutation: true }
  ),
  "macro.approve": cmd(
    closedObjectSchema({ macroId: nonEmptyStringSchema, ...dryRunProperty }, ["macroId"]),
    {
      description: "Set the GM as the approver of a script macro so users other than its author can run it.",
      mutation: true
    }
  ),
  "macro.approve-many": cmd(closedObjectSchema({ ...batchWriteIdsProperty, ...dryRunProperty }, ["ids"]), {
    description: "Set the GM as the approver of several script macros in one request and report each outcome.",
    mutation: true
  }),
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
var playlistScopeProperties = { playlistId: nonEmptyStringSchema };
var playlistSoundScopeProperties = { playlistId: nonEmptyStringSchema, soundId: nonEmptyStringSchema };
var playlistSoundCreateSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    description: { type: "string" },
    path: { type: ["string", "null"], minLength: 1 },
    channel: { type: ["string", "null"], enum: ["music", "environment", "interface", null] },
    playing: { type: "boolean" },
    pausedTime: { type: ["number", "null"] },
    repeat: { type: "boolean" },
    volume: { type: "number" },
    fade: { type: ["number", "null"] },
    sort: { type: "number" },
    flags: freeformObjectSchema
  },
  ["path"]
);
var playlistSoundPatchSchema = patchFrom(playlistSoundCreateSchema);
var playlistDataSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    description: { type: "string" },
    mode: { type: "number", enum: [-1, 0, 1, 2] },
    playing: { type: "boolean" },
    fade: { type: ["number", "null"] },
    channel: { type: "string", enum: ["music", "environment", "interface"] },
    sorting: { type: "string", enum: ["a", "m"] },
    seed: { type: ["number", "null"] },
    folder: nullableStringSchema,
    sort: { type: "number" },
    flags: freeformObjectSchema,
    sounds: { type: "array", items: playlistSoundCreateSchema }
  },
  ["name"]
);
var playlistPatchSchema = patchFrom(playlistDataSchema, { omit: ["sounds"] });
var playlistActionSchema = closedObjectSchema({ ...playlistScopeProperties, ...dryRunProperty }, [
  "playlistId"
]);
var playlistSoundActionSchema = closedObjectSchema({ ...playlistSoundScopeProperties, ...dryRunProperty }, [
  "playlistId",
  "soundId"
]);
var playlistCommands = {
  ...crudCommands("playlist", {
    idKey: "playlistId",
    createSchema: playlistDataSchema,
    patchSchema: playlistPatchSchema,
    listSchema: folderFilteredListSchema,
    descriptions: {
      list: "List the playlists with optional name and folder filters and pagination.",
      get: "Read one playlist with its sounds.",
      "get-many": "Read several playlists by id in one request.",
      create: "Create a playlist.",
      update: "Patch the stored fields of a playlist.",
      delete: "Delete a playlist.",
      clone: "Duplicate a playlist, optionally with field overrides."
    }
  }),
  "playlist.import-from-compendium": cmd(compendiumImportSchema(playlistPatchSchema), {
    description: "Import a playlist from a compendium pack into the world.",
    mutation: true
  }),
  "playlist.ownership.set": cmd(ownershipSetSchema("playlistId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a playlist.",
    mutation: true
  }),
  ...crudCommands("playlist.sound", {
    scopeProperties: playlistScopeProperties,
    idKey: "soundId",
    createSchema: playlistSoundCreateSchema,
    patchSchema: playlistSoundPatchSchema,
    listSchema: closedObjectSchema({
      ...playlistScopeProperties,
      ...nameFilterProperty,
      path: nonEmptyStringSchema,
      ...paginationProperties
    }),
    descriptions: {
      list: "List the sounds of a playlist.",
      get: "Read one sound of a playlist.",
      create: "Add a sound to a playlist.",
      update: "Patch the stored fields of a playlist sound.",
      delete: "Remove a sound from a playlist.",
      clone: "Duplicate a sound within its playlist."
    }
  }),
  "playlist.play": cmd(playlistActionSchema, {
    description: "Start playback of a playlist.",
    mutation: true
  }),
  "playlist.stop": cmd(playlistActionSchema, {
    description: "Stop playback of a playlist.",
    mutation: true
  }),
  "playlist.playNext": cmd(
    closedObjectSchema(
      {
        ...playlistScopeProperties,
        soundId: nonEmptyStringSchema,
        direction: { enum: [1, -1] },
        ...dryRunProperty
      },
      ["playlistId"]
    ),
    { description: "Advance a playing playlist to the next or previous sound.", mutation: true }
  ),
  "playlist.sound.play": cmd(playlistSoundActionSchema, {
    description: "Start playback of one sound in a playlist.",
    mutation: true
  }),
  "playlist.sound.stop": cmd(playlistSoundActionSchema, {
    description: "Stop playback of one sound in a playlist.",
    mutation: true
  })
};

// packages/protocol/src/schemas/scene-embedded.js
var tokenPayloadSchema = openPayloadSchema({
  actorId: { type: ["string", "null"], minLength: 1 },
  actorLink: { type: "boolean" },
  name: nonEmptyStringSchema,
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
});
var tokenPlacementProperty = {
  placement: closedObjectSchema({ center: { type: "boolean" }, snap: { type: "boolean" } })
};
var tilePayloadSchema = openPayloadSchema({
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
});
var soundPayloadSchema = openPayloadSchema({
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
});
var wallPayloadSchema = openPayloadSchema({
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
});
var notePayloadSchema = openPayloadSchema({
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
});
var drawingPayloadSchema = openPayloadSchema({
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
});
var lightPayloadSchema = openPayloadSchema({
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  rotation: { type: "number" },
  walls: { type: "boolean" },
  vision: { type: "boolean" },
  config: freeformObjectSchema,
  hidden: { type: "boolean" },
  flags: freeformObjectSchema
});
var templatePayloadSchema = openPayloadSchema({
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
});
var regionPayloadSchema = openPayloadSchema({
  name: { type: "string" },
  color: { type: "string" },
  shapes: { type: "array", items: freeformObjectSchema },
  elevation: freeformObjectSchema,
  behaviors: { type: "array", items: freeformObjectSchema },
  visibility: { type: "number" },
  locked: { type: "boolean" },
  flags: freeformObjectSchema
});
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
    type: nonEmptyStringSchema,
    ...regionBehaviorWriteProperties
  },
  additionalProperties: true
};
var regionBehaviorPatchSchema = openPayloadSchema(regionBehaviorWriteProperties);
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
var executableBehaviorPatchSchema = openPayloadSchema({
  type: executableBehaviorTypeSchema,
  ...regionBehaviorWriteProperties
});
var nullableNumberSchema = { type: ["number", "null"] };
var levelImageProperties = {
  src: nullableStringSchema,
  tint: nonEmptyStringSchema,
  alphaThreshold: { type: "number" }
};
var levelCreateSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    elevation: closedObjectSchema({ bottom: nullableNumberSchema, top: nullableNumberSchema }),
    background: closedObjectSchema({ color: nonEmptyStringSchema, ...levelImageProperties }),
    foreground: closedObjectSchema(levelImageProperties),
    fog: closedObjectSchema({ src: nullableStringSchema }),
    textures: closedObjectSchema({
      anchorX: { type: "number" },
      anchorY: { type: "number" },
      offsetX: { type: "integer" },
      offsetY: { type: "integer" },
      fit: nonEmptyStringSchema,
      scaleX: { type: "number" },
      scaleY: { type: "number" },
      rotation: { type: "number" }
    }),
    visibility: closedObjectSchema({ levels: { type: "array", items: nonEmptyStringSchema } }),
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  ["name"]
);
var levelPatchSchema = patchFrom(levelCreateSchema);
var sceneRegionScopeProperties = {
  sceneId: nonEmptyStringSchema,
  regionId: nonEmptyStringSchema
};
function scenePlaceableCommands(key, { noun = key, createSchema, patchSchema = createSchema, listExtra = {}, descriptions }) {
  const prefix = `scene.${key}`;
  return {
    ...crudCommands(prefix, {
      scopeProperties: sceneScopeProperties,
      idKey: `${key}Id`,
      createSchema,
      patchSchema,
      listExtra,
      descriptions
    }),
    ...batchWriteCommands(prefix, {
      noun,
      scopeProperties: sceneScopeProperties,
      createSchema,
      patchSchema
    })
  };
}
var sceneEmbeddedCommands = {
  ...crudCommands("scene.token", {
    scopeProperties: sceneScopeProperties,
    idKey: "tokenId",
    createSchema: tokenPayloadSchema,
    patchSchema: tokenPayloadSchema,
    listExtra: nameFilterProperty,
    listAfter: tokenDeltaIncludeProperty,
    getExtra: tokenIncludeProperty,
    createExtra: { ...tokenPlacementProperty, ...tokenDeltaIncludeProperty },
    updateExtra: tokenDeltaIncludeProperty,
    cloneExtra: tokenDeltaIncludeProperty,
    descriptions: {
      list: "List the tokens placed on a scene.",
      get: "Read one token of a scene.",
      create: "Place a token on a scene.",
      update: "Patch the stored fields of a token on a scene.",
      delete: "Remove a token from a scene.",
      clone: "Duplicate a token on its scene, optionally with field overrides."
    }
  }),
  "scene.token.restore-delta": cmd(
    closedObjectSchema({ ...sceneTokenScopeProperties, ...dryRunProperty }, ["sceneId", "tokenId"]),
    {
      description: "Discard every token-level override of an unlinked scene token so it follows its world actor again.",
      mutation: true
    }
  ),
  ...batchWriteCommands("scene.token", {
    noun: "token",
    scopeProperties: sceneScopeProperties,
    createSchema: tokenPayloadSchema,
    patchSchema: tokenPayloadSchema,
    extraProperties: { "create-many": tokenPlacementProperty }
  }),
  ...crudCommands("scene.token.item", {
    scopeProperties: sceneTokenScopeProperties,
    idKey: "itemId",
    createSchema: embeddedItemDataSchema,
    patchSchema: itemPatchSchema,
    listExtra: nameFilterProperty,
    getExtra: itemGetIncludeProperty,
    createAfter: includeProperty,
    updateAfter: includeProperty,
    descriptions: {
      list: "List the items of the actor behind a scene token.",
      get: "Read one item of the actor behind a scene token.",
      create: "Create an item on the actor behind a scene token.",
      update: "Patch an item of the actor behind a scene token.",
      delete: "Delete an item of the actor behind a scene token.",
      clone: "Duplicate an item of the actor behind a scene token."
    }
  }),
  ...crudCommands("scene.token.item.effect", {
    scopeProperties: sceneTokenItemScopeProperties,
    idKey: "effectId",
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the active effects of an item on a scene token's actor.",
      get: "Read one active effect of an item on a scene token's actor.",
      create: "Create an active effect on an item of a scene token's actor.",
      update: "Patch an active effect of an item on a scene token's actor.",
      delete: "Delete an active effect of an item on a scene token's actor.",
      clone: "Duplicate an active effect of an item on a scene token's actor."
    }
  }),
  ...batchWriteCommands("scene.token.item.effect", {
    noun: "token item effect",
    scopeProperties: sceneTokenItemScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  "scene.token.status.set": cmd(
    closedObjectSchema({ ...sceneTokenScopeProperties, ...statusSetProperties, ...dryRunProperty }, [
      "sceneId",
      "tokenId",
      "statusId",
      "active"
    ]),
    {
      description: "Turn one configured status effect on or off for the actor behind a scene token, as the token HUD does.",
      mutation: true
    }
  ),
  "scene.token.effect.list": cmd(
    closedObjectSchema({ ...sceneTokenScopeProperties, ...nameFilterProperty, ...paginationProperties }, [
      "sceneId",
      "tokenId"
    ]),
    { description: "List the active effects stored on the actor behind a scene token." }
  ),
  "scene.token.effect.applied": cmd(
    closedObjectSchema({ ...sceneTokenScopeProperties, ...paginationProperties }, ["sceneId", "tokenId"]),
    {
      description: "List the effects currently applied to the actor behind a scene token, including transferred item effects."
    }
  ),
  ...crudCommands("scene.token.effect", {
    scopeProperties: sceneTokenScopeProperties,
    idKey: "effectId",
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema,
    descriptions: {
      get: "Read one active effect of the actor behind a scene token.",
      create: "Create an active effect on the actor behind a scene token.",
      update: "Patch an active effect of the actor behind a scene token.",
      delete: "Delete an active effect of the actor behind a scene token.",
      clone: "Duplicate an active effect of the actor behind a scene token."
    }
  }),
  ...batchWriteCommands("scene.token.effect", {
    noun: "token effect",
    scopeProperties: sceneTokenScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  ...scenePlaceableCommands("tile", {
    createSchema: tilePayloadSchema,
    descriptions: {
      list: "List the tiles of a scene.",
      get: "Read one tile of a scene.",
      create: "Place a tile on a scene.",
      update: "Patch the stored fields of a tile.",
      delete: "Remove a tile from a scene.",
      clone: "Duplicate a tile on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("sound", {
    noun: "ambient sound",
    createSchema: soundPayloadSchema,
    descriptions: {
      list: "List the ambient sounds of a scene.",
      get: "Read one ambient sound of a scene.",
      create: "Place an ambient sound on a scene.",
      update: "Patch the stored fields of an ambient sound.",
      delete: "Remove an ambient sound from a scene.",
      clone: "Duplicate an ambient sound on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("wall", {
    createSchema: wallPayloadSchema,
    listExtra: { door: { type: "boolean" } },
    descriptions: {
      list: "List the walls of a scene.",
      get: "Read one wall of a scene.",
      create: "Add a wall segment to a scene.",
      update: "Patch the stored fields of a wall.",
      delete: "Remove a wall from a scene.",
      clone: "Duplicate a wall on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("level", {
    noun: "scene level",
    createSchema: levelCreateSchema,
    patchSchema: levelPatchSchema,
    descriptions: {
      list: "List the levels of a Foundry v14 scene.",
      get: "Read one level of a Foundry v14 scene.",
      create: "Add a level to a Foundry v14 scene.",
      update: "Patch the stored fields of a scene level.",
      delete: "Remove a level from a scene, together with the tokens on it and the placeables that belong only to it.",
      clone: "Duplicate a level on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("note", {
    noun: "map note",
    createSchema: notePayloadSchema,
    descriptions: {
      list: "List the map notes of a scene.",
      get: "Read one map note of a scene.",
      create: "Place a map note on a scene.",
      update: "Patch the stored fields of a map note.",
      delete: "Remove a map note from a scene.",
      clone: "Duplicate a map note on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("drawing", {
    createSchema: drawingPayloadSchema,
    descriptions: {
      list: "List the drawings of a scene.",
      get: "Read one drawing of a scene.",
      create: "Add a drawing to a scene.",
      update: "Patch the stored fields of a drawing.",
      delete: "Remove a drawing from a scene.",
      clone: "Duplicate a drawing on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("light", {
    createSchema: lightPayloadSchema,
    descriptions: {
      list: "List the light sources of a scene.",
      get: "Read one light source of a scene.",
      create: "Place a light source on a scene.",
      update: "Patch the stored fields of a light source.",
      delete: "Remove a light source from a scene.",
      clone: "Duplicate a light source on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("template", {
    noun: "measured template",
    createSchema: templatePayloadSchema,
    descriptions: {
      list: "List the measured templates of a scene.",
      get: "Read one measured template of a scene.",
      create: "Place a measured template on a scene.",
      update: "Patch the stored fields of a measured template.",
      delete: "Remove a measured template from a scene.",
      clone: "Duplicate a measured template on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("region", {
    createSchema: regionPayloadSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the regions of a scene.",
      get: "Read one region of a scene.",
      create: "Add a region to a scene.",
      update: "Patch the stored fields of a region.",
      delete: "Remove a region from a scene.",
      clone: "Duplicate a region on its scene, optionally with field overrides."
    }
  }),
  ...crudCommands("scene.region.behavior", {
    scopeProperties: sceneRegionScopeProperties,
    idKey: "behaviorId",
    createSchema: regionBehaviorCreateSchema,
    patchSchema: regionBehaviorPatchSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the behaviors of a scene region.",
      get: "Read one behavior of a scene region.",
      create: "Add a non-executable behavior to a scene region.",
      update: "Patch a non-executable behavior of a scene region.",
      delete: "Remove a behavior from a scene region.",
      clone: "Duplicate a non-executable behavior of a scene region."
    }
  }),
  ...crudCommands("scene.region.behavior.executable", {
    scopeProperties: sceneRegionScopeProperties,
    idKey: "behaviorId",
    createSchema: executableBehaviorCreateSchema,
    patchSchema: executableBehaviorPatchSchema,
    descriptions: {
      create: "Add a region behavior that runs a macro when the region fires.",
      update: "Edit a macro-running region behavior.",
      clone: "Duplicate a macro-running region behavior."
    }
  })
};

// packages/protocol/src/schemas/scene.js
var sceneBackgroundSchema = {
  ...closedObjectSchema({
    src: { type: ["string", "null"], minLength: 1 },
    offsetX: { type: "number" },
    offsetY: { type: "number" },
    scaleX: { type: "number" },
    scaleY: { type: "number" },
    rotation: { type: "number" },
    anchorX: { type: "number" },
    anchorY: { type: "number" },
    fit: nonEmptyStringSchema,
    alphaThreshold: { type: "number" },
    tint: nonEmptyStringSchema
  }),
  minProperties: 1
};
var sceneGridSchema = {
  ...closedObjectSchema({
    type: { type: "number" },
    size: { type: "number" },
    distance: { type: "number" },
    units: { type: "string" },
    style: { type: "string" },
    thickness: { type: "number" },
    color: nonEmptyStringSchema,
    alpha: { type: "number" }
  }),
  minProperties: 1
};
var sceneCreateSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    folder: nullableStringSchema,
    active: { type: "boolean" },
    navigation: { type: "boolean" },
    navOrder: { type: "number" },
    width: { type: ["number", "null"] },
    height: { type: ["number", "null"] },
    grid: sceneGridSchema,
    background: sceneBackgroundSchema,
    backgroundColor: nonEmptyStringSchema,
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
  ["name"]
);
var scenePatchSchema = patchFrom(sceneCreateSchema, {
  omit: ["levels"],
  prepend: { initialLevel: nullableStringSchema }
});
var sceneMutationSchema = closedObjectSchema({ ...sceneScopeProperties, ...dryRunProperty }, ["sceneId"]);
var sceneCommands = {
  ...crudCommands("scene", {
    idKey: "sceneId",
    createSchema: sceneCreateSchema,
    patchSchema: scenePatchSchema,
    listSchema: folderFilteredListSchema,
    deleteExtra: { force: { type: "boolean" } },
    descriptions: {
      list: "List the scenes of the world with optional name and folder filters and pagination.",
      get: "Read one scene by id.",
      "get-many": "Read several scenes by id in one request.",
      update: "Patch the stored fields of a scene.",
      create: "Create a scene.",
      delete: "Delete a scene.",
      clone: "Duplicate a scene, optionally with field overrides."
    }
  }),
  "scene.import-from-compendium": cmd(compendiumImportSchema(scenePatchSchema), {
    description: "Import a scene from a compendium pack into the world.",
    mutation: true
  }),
  "scene.thumbnail.generate": cmd(
    closedObjectSchema(
      {
        ...sceneScopeProperties,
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
      ["sceneId"]
    ),
    { description: "Render and store a thumbnail image for a scene.", mutation: true }
  ),
  "scene.snapshot": cmd(
    closedObjectSchema(
      {
        ...sceneScopeProperties,
        levelId: nonEmptyStringSchema,
        size: {
          type: "integer",
          minimum: RENDERED_IMAGE_MIN_DIMENSION,
          maximum: RENDERED_IMAGE_MAX_DIMENSION
        },
        format: { type: "string", enum: RENDERED_IMAGE_FORMATS },
        layers: { type: "array", items: { type: "string", enum: SCENE_SNAPSHOT_LAYERS } },
        tokenImages: { type: "boolean" }
      },
      ["sceneId"]
    ),
    {
      description: "Render a scene to an image with its walls, lights, sounds, tokens, regions, drawings, notes and grid drawn over it."
    }
  ),
  "scene.fog.reset": cmd(sceneMutationSchema, {
    description: "Reset the explored fog of war of a scene for every user.",
    mutation: true
  }),
  "scene.activate": cmd(sceneMutationSchema, {
    description: "Make a scene the active one for the whole world.",
    mutation: true
  }),
  "scene.pull-users": cmd(closedObjectSchema({ ...sceneScopeProperties, ...userIdsProperty }, ["sceneId"]), {
    description: "Pull the views of currently online users to a scene.",
    sideEffect: true
  }),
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
var tableScopeProperties = { tableId: nonEmptyStringSchema };
var tableResultCreateSchema = closedObjectSchema(
  {
    type: { type: "string", enum: ["text", "document"] },
    name: { type: "string" },
    img: { type: ["string", "null"], minLength: 1 },
    description: { type: "string" },
    documentUuid: { type: ["string", "null"], minLength: 1 },
    weight: { type: "integer", minimum: 1 },
    range: {
      type: "array",
      minItems: 2,
      maxItems: 2,
      items: { type: "integer" }
    },
    drawn: { type: "boolean" },
    flags: freeformObjectSchema
  },
  ["range"]
);
var tableResultPatchSchema = patchFrom(tableResultCreateSchema);
var tableDataSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    img: { type: ["string", "null"], minLength: 1 },
    description: { type: "string" },
    formula: { type: "string" },
    replacement: { type: "boolean" },
    displayRoll: { type: "boolean" },
    folder: nullableStringSchema,
    sort: { type: "number" },
    flags: freeformObjectSchema,
    results: { type: "array", items: tableResultCreateSchema }
  },
  ["name"]
);
var tablePatchSchema = patchFrom(tableDataSchema, { omit: ["results"] });
var TABLE_ROLL_MODES = deepFreeze(["public", "gm", "blind", "self"]);
var TABLE_MUTATION_OUTCOMES = deepFreeze(["committed", "unknown", "not-executed"]);
var tableCommands = {
  ...crudCommands("table", {
    idKey: "tableId",
    createSchema: tableDataSchema,
    patchSchema: tablePatchSchema,
    listSchema: folderFilteredListSchema,
    descriptions: {
      list: "List the roll tables with optional name and folder filters and pagination.",
      get: "Read one roll table with its results.",
      "get-many": "Read several roll tables by id in one request.",
      create: "Create a roll table.",
      update: "Patch the stored fields of a roll table.",
      delete: "Delete a roll table.",
      clone: "Duplicate a roll table, optionally with field overrides."
    }
  }),
  "table.import-from-compendium": cmd(compendiumImportSchema(tablePatchSchema), {
    description: "Import a roll table from a compendium pack into the world.",
    mutation: true
  }),
  "table.draw": cmd(
    closedObjectSchema(
      {
        ...tableScopeProperties,
        count: { type: "integer", minimum: 1, maximum: TABLE_DRAW_MAX_COUNT },
        rollMode: { type: "string", enum: [...TABLE_ROLL_MODES] },
        chat: { type: "boolean" },
        recursive: { type: "boolean" },
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      ["tableId", "idempotencyKey"]
    ),
    {
      description: "Draw one or more results from a roll table through Foundry's own draw.",
      mutation: true
    }
  ),
  "table.reset": cmd(
    closedObjectSchema({ ...tableScopeProperties, ...dryRunProperty, ...idempotencyKeyProperty }, [
      "tableId"
    ]),
    { description: "Clear the drawn flag on every result of a roll table.", mutation: true }
  ),
  "table.ownership.set": cmd(ownershipSetSchema("tableId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a roll table.",
    mutation: true
  }),
  ...crudCommands("table.result", {
    scopeProperties: tableScopeProperties,
    idKey: "resultId",
    createSchema: tableResultCreateSchema,
    patchSchema: tableResultPatchSchema,
    listSchema: closedObjectSchema({
      ...tableScopeProperties,
      ...nameFilterProperty,
      ...paginationProperties
    }),
    descriptions: {
      list: "List the results of a roll table.",
      get: "Read one result of a roll table.",
      create: "Add a result to a roll table.",
      update: "Patch the stored fields of a table result.",
      delete: "Remove a result from a roll table.",
      clone: "Duplicate a result within its roll table."
    }
  })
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
function getCommandDescription(name) {
  return getCommandDefinition(name)?.description ?? null;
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
var protocolErrorSchema2 = {
  type: "object",
  required: ["code", "message"],
  properties: {
    code: { type: "string", minLength: 1 },
    message: { type: "string", minLength: 1 },
    details: { type: "object", required: [], properties: {}, additionalProperties: true }
  }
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
  }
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
      properties: { authorized: countSchema }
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
            at: { type: "string" },
            expectedVersion: { type: "string" },
            actualVersion: { type: "string" },
            staleComponent: { type: "string" }
          }
        }
      }
    },
    requests: {
      type: "object",
      required: ["pending"],
      properties: { pending: countSchema }
    },
    approvals: {
      type: "object",
      required: ["pending"],
      properties: { pending: countSchema }
    },
    protectedResults: {
      type: "object",
      required: ["count", "latestExpiresAt"],
      properties: { count: countSchema, latestExpiresAt: nullableStringSchema2 }
    },
    idle: {
      type: "object",
      required: ["graceMs", "exitAt"],
      properties: { graceMs: { type: ["integer", "null"], minimum: 0 }, exitAt: nullableStringSchema2 }
    }
  }
});
var DAEMON_HTTP_ERROR_SCHEMA = deepFreeze({
  type: "object",
  required: ["error"],
  properties: { error: protocolErrorSchema2 }
});
var DAEMON_STOP_NOTICE_SCHEMA = deepFreeze({
  type: "object",
  required: ["instanceId", "reason"],
  properties: {
    instanceId: instanceIdSchema,
    reason: { type: "string", enum: [...DAEMON_STOP_REASONS] }
  }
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
  describeStaleness,
  estimateSearchIndexBytes,
  familyOf,
  findCommands,
  getCommandDefinition,
  getCommandDescription,
  getCommandMetadata,
  getInvalidCommandError,
  getInvalidMessageError,
  getProtocolVersionError,
  hasSideEffect,
  isDestructiveCommand,
  isKnownCommand,
  isReadOnlyCommand,
  isWriteCommand,
  normalizeComparableProtocolVersion,
  pairingPruneCutoffAt,
  parseBridgeMessage,
  parseDaemonStopCloseReason,
  resolveEffectiveLimits,
  supportsDryRun,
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
