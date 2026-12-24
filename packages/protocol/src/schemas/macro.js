import { MACRO_EXECUTE_TIMEOUT_MAX_MS } from "../constants.js";
import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  batchWriteIdsProperty,
  closedObjectSchema,
  cmd,
  compendiumImportSchema,
  crudCommands,
  dryRunProperty,
  folderFilteredListSchema,
  freeformObjectSchema,
  nonEmptyStringSchema,
  nullableStringSchema,
  patchFrom
} from "./shared.js";

const macroTypeSchema = { type: "string", enum: ["script", "chat"] };

const macroScopeSchema = { type: "string", enum: ["global", "actors", "actor"] };

const macroDataSchema = closedObjectSchema(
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

const macroPatchSchema = patchFrom(macroDataSchema);

const macroExecuteArgsSchema = {
  ...freeformObjectSchema,
  propertyNames: { pattern: "^[A-Za-z_$][A-Za-z0-9_$]*$" }
};

const macroExecuteScopeSchema = {
  ...closedObjectSchema({
    actorId: nonEmptyStringSchema,
    sceneId: nonEmptyStringSchema,
    tokenId: nonEmptyStringSchema,
    args: macroExecuteArgsSchema
  }),
  minProperties: 1
};

export const macroCommands = {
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
    description:
      "Set the GM as the approver of several script macros in one request and report each outcome.",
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
