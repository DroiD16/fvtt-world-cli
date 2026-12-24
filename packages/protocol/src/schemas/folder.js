import {
  closedObjectSchema,
  cmd,
  crudCommands,
  dryRunProperty,
  freeformObjectSchema,
  idempotencyKeyProperty,
  nameFilterProperty,
  nonEmptyStringSchema,
  nullableStringSchema,
  paginationProperties
} from "./shared.js";

const folderMutableFields = {
  name: nonEmptyStringSchema,
  description: { type: "string" },
  color: { type: ["string", "null"], minLength: 1 },
  sorting: { type: "string", enum: ["a", "m"] },
  sort: { type: "number" },
  folder: nullableStringSchema,
  flags: freeformObjectSchema
};

const folderCreateDataSchema = closedObjectSchema({ ...folderMutableFields, type: nonEmptyStringSchema }, [
  "name",
  "type"
]);

const folderPatchSchema = {
  ...closedObjectSchema({ ...folderMutableFields }),
  minProperties: 1
};

export const folderCommands = {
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
