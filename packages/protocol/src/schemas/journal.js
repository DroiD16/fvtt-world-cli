import { journalOwnershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  batchWriteCommands,
  closedObjectSchema,
  cmd,
  compendiumImportSchema,
  crudCommands,
  emptyScopeProperties,
  folderFilteredListSchema,
  freeformObjectSchema,
  nameFilterProperty,
  nonEmptyStringSchema,
  nullableStringSchema,
  patchFrom,
  userIdsProperty
} from "./shared.js";

const journalScopeProperties = { journalId: nonEmptyStringSchema };

const journalPageTextSchema = {
  ...closedObjectSchema({
    content: { type: "string" },
    markdown: { type: "string" },
    format: { type: "number", enum: [1, 2] }
  }),
  minProperties: 1
};

const journalPageTitleSchema = {
  ...closedObjectSchema({
    show: { type: "boolean" },
    level: { type: "integer", minimum: 1, maximum: 6 }
  }),
  minProperties: 1
};

const journalPageImageSchema = {
  ...closedObjectSchema({ caption: { type: "string" } }),
  minProperties: 1
};

const journalPageVideoSchema = {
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

const journalPageCreateSchema = closedObjectSchema(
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

const journalPagePatchSchema = patchFrom(journalPageCreateSchema, {
  prepend: { id: nonEmptyStringSchema }
});

const journalPageOwnPatchSchema = patchFrom(journalPageCreateSchema);

const journalDataSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    folder: nullableStringSchema,
    sort: { type: "number" },
    pages: { type: "array", items: journalPageCreateSchema },
    flags: freeformObjectSchema
  },
  ["name"]
);

const journalPatchSchema = {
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

const journalCategoryCreateSchema = closedObjectSchema(
  {
    name: { type: "string" },
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  ["name"]
);

const journalCategoryPatchSchema = patchFrom(journalCategoryCreateSchema);

const journalDocumentPatchSchema = {
  ...closedObjectSchema({
    name: nonEmptyStringSchema,
    folder: nullableStringSchema,
    sort: { type: "number" },
    flags: freeformObjectSchema
  }),
  minProperties: 1
};

const journalClonePatchSchema = {
  ...closedObjectSchema({
    name: nonEmptyStringSchema,
    folder: nullableStringSchema,
    sort: { type: "number" }
  }),
  minProperties: 1
};

export const journalCommands = {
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
