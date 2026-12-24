import { MACRO_EXECUTE_TIMEOUT_MAX_MS } from "../constants.js";
import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  batchIdsProperty,
  batchWriteIdsProperty,
  cmd,
  compendiumImportSchema,
  dryRunProperty,
  folderFilteredListSchema,
  freeformObjectSchema,
  idempotencyKeyProperty,
  nullableStringSchema,
  patchFrom
} from "./shared.js";

const macroTypeSchema = { type: "string", enum: ["script", "chat"] };

const macroScopeSchema = { type: "string", enum: ["global", "actors", "actor"] };

const macroDataSchema = {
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

const macroPatchSchema = patchFrom(macroDataSchema);

const macroExecuteArgsSchema = {
  ...freeformObjectSchema,
  propertyNames: { pattern: "^[A-Za-z_$][A-Za-z0-9_$]*$" }
};

const macroExecuteScopeSchema = {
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

const macroIdSchema = {
  type: "object",
  required: ["macroId"],
  properties: {
    macroId: { type: "string", minLength: 1 }
  },
  additionalProperties: false
};

export const macroCommands = {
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
      description:
        "Set the GM as the approver of several script macros in one request and report each outcome.",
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
