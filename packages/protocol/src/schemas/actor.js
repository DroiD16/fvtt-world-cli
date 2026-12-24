import { effectCreateSchema, effectPatchSchema } from "./effect-data.js";
import { embeddedItemDataSchema, itemPatchSchema } from "./item-data.js";
import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  actorIncludeProperty,
  actorItemScopeProperties,
  actorScopeProperties,
  batchIdsProperty,
  batchWriteCommands,
  cmd,
  compendiumImportSchema,
  dryRunProperty,
  emptyScopeProperties,
  folderFilteredListSchema,
  freeformObjectSchema,
  idempotencyKeyProperty,
  includeProperty,
  itemGetIncludeProperty,
  nameFilterProperty,
  nullableStringSchema,
  paginationProperties,
  patchFrom,
  statusSetProperties
} from "./shared.js";

const actorDataSchema = {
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

const actorPatchSchema = patchFrom(actorDataSchema, { omit: ["type"] });

export const actorCommands = {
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

export const actorCompendiumImportCommands = {
  "actor.import-from-compendium": cmd(compendiumImportSchema(actorPatchSchema), {
    description: "Import an actor from a compendium pack into the world.",
    mutation: true
  })
};
