import { effectCreateSchema, effectPatchSchema } from "./effect-data.js";
import { embeddedItemDataSchema, itemPatchSchema } from "./item-data.js";
import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  actorIncludeProperty,
  actorItemScopeProperties,
  actorScopeProperties,
  batchWriteCommands,
  closedObjectSchema,
  cmd,
  compendiumImportSchema,
  crudCommands,
  dryRunProperty,
  emptyScopeProperties,
  folderFilteredListSchema,
  freeformObjectSchema,
  idempotencyKeyProperty,
  includeProperty,
  itemGetIncludeProperty,
  nameFilterProperty,
  nonEmptyStringSchema,
  nullableStringSchema,
  paginationProperties,
  patchFrom,
  statusSetProperties
} from "./shared.js";

const actorDataSchema = closedObjectSchema(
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

const actorPatchSchema = patchFrom(actorDataSchema, { omit: ["type"] });

export const actorCommands = {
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

export const actorCompendiumImportCommands = {
  "actor.import-from-compendium": cmd(compendiumImportSchema(actorPatchSchema), {
    description: "Import an actor from a compendium pack into the world.",
    mutation: true
  })
};
