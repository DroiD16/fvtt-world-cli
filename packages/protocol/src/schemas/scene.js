import {
  RENDERED_IMAGE_FORMATS,
  RENDERED_IMAGE_MAX_DIMENSION,
  RENDERED_IMAGE_MIN_DIMENSION,
  SCENE_SNAPSHOT_LAYERS,
  SCENE_THUMBNAIL_MAX_DIMENSION,
  SCENE_THUMBNAIL_MIN_DIMENSION
} from "../constants.js";
import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import { levelCreateSchema } from "./scene-embedded.js";
import {
  closedObjectSchema,
  cmd,
  compendiumImportSchema,
  crudCommands,
  dryRunProperty,
  folderFilteredListSchema,
  freeformObjectSchema,
  nonEmptyStringSchema,
  nullableStringSchema,
  patchFrom,
  sceneScopeProperties,
  userIdsProperty
} from "./shared.js";

const sceneBackgroundSchema = {
  ...closedObjectSchema({
    src: { type: ["string", "null"], minLength: 1 },
    offsetX: { type: "number" },
    offsetY: { type: "number" },
    scaleX: { type: "number" },
    scaleY: { type: "number" },
    rotation: { type: "number" },
    anchorX: { type: "number" },
    anchorY: { type: "number" },
    fit: nonEmptyStringSchema,
    alphaThreshold: { type: "number" },
    tint: nonEmptyStringSchema
  }),
  minProperties: 1
};

const sceneGridSchema = {
  ...closedObjectSchema({
    type: { type: "number" },
    size: { type: "number" },
    distance: { type: "number" },
    units: { type: "string" },
    style: { type: "string" },
    thickness: { type: "number" },
    color: nonEmptyStringSchema,
    alpha: { type: "number" }
  }),
  minProperties: 1
};

const sceneCreateSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    folder: nullableStringSchema,
    active: { type: "boolean" },
    navigation: { type: "boolean" },
    navOrder: { type: "number" },
    width: { type: ["number", "null"] },
    height: { type: ["number", "null"] },
    grid: sceneGridSchema,
    background: sceneBackgroundSchema,
    backgroundColor: nonEmptyStringSchema,
    tokenVision: { type: "boolean" },
    weather: nullableStringSchema,
    padding: { type: "number" },
    shiftX: { type: ["number", "null"] },
    shiftY: { type: ["number", "null"] },
    navName: nullableStringSchema,
    thumb: nullableStringSchema,
    sort: { type: "number" },
    levels: { type: "array", minItems: 1, items: levelCreateSchema },
    playlist: nullableStringSchema,
    playlistSound: nullableStringSchema,
    journal: nullableStringSchema,
    journalEntryPage: nullableStringSchema,
    environment: freeformObjectSchema,
    fog: freeformObjectSchema,
    initial: freeformObjectSchema,
    transition: freeformObjectSchema,
    foreground: nullableStringSchema,
    foregroundElevation: { type: ["number", "null"] },
    flags: freeformObjectSchema
  },
  ["name"]
);

const scenePatchSchema = patchFrom(sceneCreateSchema, {
  omit: ["levels"],
  prepend: { initialLevel: nullableStringSchema }
});

const sceneMutationSchema = closedObjectSchema({ ...sceneScopeProperties, ...dryRunProperty }, ["sceneId"]);

export const sceneCommands = {
  ...crudCommands("scene", {
    idKey: "sceneId",
    createSchema: sceneCreateSchema,
    patchSchema: scenePatchSchema,
    listSchema: folderFilteredListSchema,
    deleteExtra: { force: { type: "boolean" } },
    descriptions: {
      list: "List the scenes of the world with optional name and folder filters and pagination.",
      get: "Read one scene by id.",
      "get-many": "Read several scenes by id in one request.",
      update: "Patch the stored fields of a scene.",
      create: "Create a scene.",
      delete: "Delete a scene.",
      clone: "Duplicate a scene, optionally with field overrides."
    }
  }),
  "scene.import-from-compendium": cmd(compendiumImportSchema(scenePatchSchema), {
    description: "Import a scene from a compendium pack into the world.",
    mutation: true
  }),
  "scene.thumbnail.generate": cmd(
    closedObjectSchema(
      {
        ...sceneScopeProperties,
        width: {
          type: "integer",
          minimum: SCENE_THUMBNAIL_MIN_DIMENSION,
          maximum: SCENE_THUMBNAIL_MAX_DIMENSION
        },
        height: {
          type: "integer",
          minimum: SCENE_THUMBNAIL_MIN_DIMENSION,
          maximum: SCENE_THUMBNAIL_MAX_DIMENSION
        },
        includeThumb: { type: "boolean" },
        ...dryRunProperty
      },
      ["sceneId"]
    ),
    { description: "Render and store a thumbnail image for a scene.", mutation: true }
  ),
  "scene.snapshot": cmd(
    closedObjectSchema(
      {
        ...sceneScopeProperties,
        levelId: nonEmptyStringSchema,
        size: {
          type: "integer",
          minimum: RENDERED_IMAGE_MIN_DIMENSION,
          maximum: RENDERED_IMAGE_MAX_DIMENSION
        },
        format: { type: "string", enum: RENDERED_IMAGE_FORMATS },
        layers: { type: "array", items: { type: "string", enum: SCENE_SNAPSHOT_LAYERS } },
        tokenImages: { type: "boolean" }
      },
      ["sceneId"]
    ),
    {
      description:
        "Render a scene to an image with its walls, lights, sounds, tokens, regions, drawings, notes and grid drawn over it."
    }
  ),
  "scene.fog.reset": cmd(sceneMutationSchema, {
    description: "Reset the explored fog of war of a scene for every user.",
    mutation: true
  }),
  "scene.activate": cmd(sceneMutationSchema, {
    description: "Make a scene the active one for the whole world.",
    mutation: true
  }),
  "scene.pull-users": cmd(closedObjectSchema({ ...sceneScopeProperties, ...userIdsProperty }, ["sceneId"]), {
    description: "Pull the views of currently online users to a scene.",
    sideEffect: true
  }),
  "scene.ownership.set": cmd(ownershipSetSchema("sceneId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a scene.",
    mutation: true
  })
};
