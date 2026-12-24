import { cmd, deepFreeze, dryRunProperty, idempotencyKeyProperty, paginationProperties } from "./shared.js";

const dataPathSchema = {
  type: "string",
  minLength: 0
};

const nonEmptyDataPathSchema = {
  type: "string",
  minLength: 1
};

const fileEncodingSchema = {
  type: "string",
  enum: ["text", "base64"]
};

export const AUDIT_FILE_SCOPES = deepFreeze([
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

const auditFilesSchema = {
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

export const REFERENCE_SCOPES = deepFreeze([...AUDIT_FILE_SCOPES, "folder", "setting", "chat"]);

export const REFERENCE_DEFAULT_SCOPES = deepFreeze(REFERENCE_SCOPES.filter((scope) => scope !== "chat"));

const worldReferencesSchema = {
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

export const fileCommands = {
  "file.list": cmd(
    {
      type: "object",
      description:
        "List a data-source directory. Default: the single named directory (paginated via " +
        "limit/offset). With recursive:true it walks subdirectories depth-first (pre-order) " +
        "bounded by maxDepth (dirs at the boundary are listed but not descended) and maxEntries " +
        "(a hard cap on returned entries; hitting it sets truncated:true + truncatedAt). In " +
        "recursive mode limit/offset are ignored — maxEntries is the cap.",
      required: ["path"],
      properties: {
        path: dataPathSchema,
        recursive: { type: "boolean" },
        maxDepth: { type: "integer", minimum: 1, maximum: 10 },
        maxEntries: { type: "integer", minimum: 1, maximum: 2000 },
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
      description:
        "Upload a file to the Foundry data source. Size-capped: default 100 MiB raw " +
        "(before base64), configurable up to 512 MiB via the daemon's uploadLimitBytes " +
        "config key. An over-limit payload returns PAYLOAD_TOO_LARGE. Read the effective " +
        "limit before a large upload via system.info result.limits.uploadBytes.",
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
      description:
        "Move or rename a file inside the active world's managed data tree where Foundry supports it.",
      mutation: true
    }
  )
};

export const worldAuditCommands = {
  "world.audit-files": cmd(auditFilesSchema, {
    description: "Report document references that point at files missing from the data source."
  }),
  "world.references": cmd(worldReferencesSchema, {
    description: "Report where stored world data references a document, by its UUID."
  })
};
