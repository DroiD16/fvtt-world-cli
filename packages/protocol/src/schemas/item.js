import { effectCreateSchema, effectPatchSchema } from "./effect-data.js";
import { itemDataSchema, itemPatchSchema } from "./item-data.js";
import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  batchWriteCommands,
  cmd,
  compendiumImportSchema,
  crudCommands,
  emptyScopeProperties,
  folderFilteredListSchema,
  includeProperty,
  itemGetIncludeProperty,
  itemScopeProperties,
  nameFilterProperty
} from "./shared.js";

export const itemCommands = {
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
