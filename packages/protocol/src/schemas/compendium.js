import {
  batchIdsProperty,
  cmd,
  compendiumIncludeProperty,
  nameFilterProperty,
  paginatedListSchema,
  paginationProperties
} from "./shared.js";

export const compendiumCommands = {
  "compendium.list": cmd(paginatedListSchema, {
    description: "List the compendium packs available to the world."
  }),
  "compendium.index": cmd(
    {
      type: "object",
      required: ["pack"],
      properties: {
        pack: { type: "string", minLength: 1 },
        ...nameFilterProperty,

        exact: { type: "boolean" },
        fields: { type: "array", items: { type: "string" } },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "Read the index of a compendium pack with optional filters." }
  ),
  "compendium.get": cmd(
    {
      type: "object",
      required: ["pack", "entryId"],
      properties: {
        pack: { type: "string", minLength: 1 },
        entryId: { type: "string", minLength: 1 },
        ...compendiumIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read one document from a compendium pack." }
  ),
  "compendium.get-many": cmd(
    {
      type: "object",
      required: ["pack", "ids"],
      properties: {
        pack: { type: "string", minLength: 1 },
        ...batchIdsProperty,
        ...compendiumIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read several documents of one compendium pack in one request." }
  )
};
