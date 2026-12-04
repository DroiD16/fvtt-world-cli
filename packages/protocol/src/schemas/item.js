import { effectCreateSchema, effectPatchSchema } from "./effect-data.js";
import { itemDataSchema, itemPatchSchema } from "./item-data.js";
import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  batchIdsProperty,
  batchWriteCommands,
  cmd,
  compendiumImportSchema,
  dryRunProperty,
  emptyScopeProperties,
  folderFilteredListSchema,
  idempotencyKeyProperty,
  includeProperty,
  itemGetIncludeProperty,
  itemScopeProperties,
  nameFilterProperty,
  paginationProperties
} from "./shared.js";

export const itemCommands = {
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
