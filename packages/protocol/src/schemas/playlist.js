import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  closedObjectSchema,
  cmd,
  compendiumImportSchema,
  crudCommands,
  dryRunProperty,
  folderFilteredListSchema,
  freeformObjectSchema,
  nameFilterProperty,
  nonEmptyStringSchema,
  nullableStringSchema,
  paginationProperties,
  patchFrom
} from "./shared.js";

const playlistScopeProperties = { playlistId: nonEmptyStringSchema };
const playlistSoundScopeProperties = { playlistId: nonEmptyStringSchema, soundId: nonEmptyStringSchema };

const playlistSoundCreateSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    description: { type: "string" },
    path: { type: ["string", "null"], minLength: 1 },
    channel: { type: ["string", "null"], enum: ["music", "environment", "interface", null] },
    playing: { type: "boolean" },
    pausedTime: { type: ["number", "null"] },
    repeat: { type: "boolean" },
    volume: { type: "number" },
    fade: { type: ["number", "null"] },
    sort: { type: "number" },
    flags: freeformObjectSchema
  },
  ["path"]
);

const playlistSoundPatchSchema = patchFrom(playlistSoundCreateSchema);

const playlistDataSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    description: { type: "string" },
    mode: { type: "number", enum: [-1, 0, 1, 2] },
    playing: { type: "boolean" },
    fade: { type: ["number", "null"] },
    channel: { type: "string", enum: ["music", "environment", "interface"] },
    sorting: { type: "string", enum: ["a", "m"] },
    seed: { type: ["number", "null"] },
    folder: nullableStringSchema,
    sort: { type: "number" },
    flags: freeformObjectSchema,
    sounds: { type: "array", items: playlistSoundCreateSchema }
  },
  ["name"]
);

// Embedded sound mutations go through playlist.sound.*, never a whole-playlist patch.
const playlistPatchSchema = patchFrom(playlistDataSchema, { omit: ["sounds"] });

const playlistActionSchema = closedObjectSchema({ ...playlistScopeProperties, ...dryRunProperty }, [
  "playlistId"
]);

const playlistSoundActionSchema = closedObjectSchema({ ...playlistSoundScopeProperties, ...dryRunProperty }, [
  "playlistId",
  "soundId"
]);

export const playlistCommands = {
  ...crudCommands("playlist", {
    idKey: "playlistId",
    createSchema: playlistDataSchema,
    patchSchema: playlistPatchSchema,
    listSchema: folderFilteredListSchema,
    descriptions: {
      list: "List the playlists with optional name and folder filters and pagination.",
      get: "Read one playlist with its sounds.",
      "get-many": "Read several playlists by id in one request.",
      create: "Create a playlist.",
      update: "Patch the stored fields of a playlist.",
      delete: "Delete a playlist.",
      clone: "Duplicate a playlist, optionally with field overrides."
    }
  }),
  "playlist.import-from-compendium": cmd(compendiumImportSchema(playlistPatchSchema), {
    description: "Import a playlist from a compendium pack into the world.",
    mutation: true
  }),
  "playlist.ownership.set": cmd(ownershipSetSchema("playlistId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a playlist.",
    mutation: true
  }),
  ...crudCommands("playlist.sound", {
    scopeProperties: playlistScopeProperties,
    idKey: "soundId",
    createSchema: playlistSoundCreateSchema,
    patchSchema: playlistSoundPatchSchema,
    listSchema: closedObjectSchema({
      ...playlistScopeProperties,
      ...nameFilterProperty,
      path: nonEmptyStringSchema,
      ...paginationProperties
    }),
    descriptions: {
      list: "List the sounds of a playlist.",
      get: "Read one sound of a playlist.",
      create: "Add a sound to a playlist.",
      update: "Patch the stored fields of a playlist sound.",
      delete: "Remove a sound from a playlist.",
      clone: "Duplicate a sound within its playlist."
    }
  }),
  "playlist.play": cmd(playlistActionSchema, {
    description: "Start playback of a playlist.",
    mutation: true
  }),
  "playlist.stop": cmd(playlistActionSchema, {
    description: "Stop playback of a playlist.",
    mutation: true
  }),
  "playlist.playNext": cmd(
    closedObjectSchema(
      {
        ...playlistScopeProperties,
        soundId: nonEmptyStringSchema,
        direction: { enum: [1, -1] },
        ...dryRunProperty
      },
      ["playlistId"]
    ),
    { description: "Advance a playing playlist to the next or previous sound.", mutation: true }
  ),
  "playlist.sound.play": cmd(playlistSoundActionSchema, {
    description: "Start playback of one sound in a playlist.",
    mutation: true
  }),
  "playlist.sound.stop": cmd(playlistSoundActionSchema, {
    description: "Stop playback of one sound in a playlist.",
    mutation: true
  })
};
