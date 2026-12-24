import { TABLE_DRAW_MAX_COUNT } from "../constants.js";
import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  closedObjectSchema,
  cmd,
  compendiumImportSchema,
  crudCommands,
  deepFreeze,
  dryRunProperty,
  folderFilteredListSchema,
  freeformObjectSchema,
  idempotencyKeyProperty,
  nameFilterProperty,
  nonEmptyStringSchema,
  nullableStringSchema,
  paginationProperties,
  patchFrom
} from "./shared.js";

const tableScopeProperties = { tableId: nonEmptyStringSchema };

const tableResultCreateSchema = closedObjectSchema(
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

const tableResultPatchSchema = patchFrom(tableResultCreateSchema);

const tableDataSchema = closedObjectSchema(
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

// Embedded result mutations go through table.result.*, never a whole-table patch.
const tablePatchSchema = patchFrom(tableDataSchema, { omit: ["results"] });

export const TABLE_ROLL_MODES = deepFreeze(["public", "gm", "blind", "self"]);

export const TABLE_MUTATION_OUTCOMES = deepFreeze(["committed", "unknown", "not-executed"]);

export const tableCommands = {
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
