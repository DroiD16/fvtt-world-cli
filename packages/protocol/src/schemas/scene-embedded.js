import { effectCreateSchema, effectPatchSchema } from "./effect-data.js";
import { embeddedItemDataSchema, itemPatchSchema } from "./item-data.js";
import {
  batchWriteCommands,
  closedObjectSchema,
  cmd,
  crudCommands,
  dryRunProperty,
  freeformObjectSchema,
  includeProperty,
  itemGetIncludeProperty,
  nameFilterProperty,
  nonEmptyStringSchema,
  nullableStringSchema,
  openPayloadSchema,
  paginationProperties,
  patchFrom,
  sceneScopeProperties,
  sceneTokenItemScopeProperties,
  sceneTokenScopeProperties,
  statusSetProperties,
  tokenDeltaIncludeProperty,
  tokenIncludeProperty
} from "./shared.js";

const tokenPayloadSchema = openPayloadSchema({
  actorId: { type: ["string", "null"], minLength: 1 },
  actorLink: { type: "boolean" },
  name: nonEmptyStringSchema,
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  rotation: { type: "number" },
  width: { type: "number" },
  height: { type: "number" },
  hidden: { type: "boolean" },
  disposition: { type: "number" },
  texture: freeformObjectSchema,
  light: freeformObjectSchema,
  sight: freeformObjectSchema,
  bar1: freeformObjectSchema,
  bar2: freeformObjectSchema,
  flags: freeformObjectSchema
});

const tokenPlacementProperty = {
  placement: closedObjectSchema({ center: { type: "boolean" }, snap: { type: "boolean" } })
};

const tilePayloadSchema = openPayloadSchema({
  texture: freeformObjectSchema,
  x: { type: "number" },
  y: { type: "number" },
  width: { type: "number" },
  height: { type: "number" },
  rotation: { type: "number" },
  elevation: { type: "number" },
  sort: { type: "number" },
  hidden: { type: "boolean" },
  locked: { type: "boolean" },
  alpha: { type: "number" },
  occlusion: freeformObjectSchema,
  restrictions: freeformObjectSchema,
  flags: freeformObjectSchema
});

const soundPayloadSchema = openPayloadSchema({
  path: { type: ["string", "null"], minLength: 1 },
  x: { type: "number" },
  y: { type: "number" },
  radius: { type: "number" },
  elevation: { type: "number" },
  volume: { type: "number" },
  walls: { type: "boolean" },
  easing: { type: "boolean" },
  repeat: { type: "boolean" },
  hidden: { type: "boolean" },
  darkness: freeformObjectSchema,
  effects: freeformObjectSchema,
  flags: freeformObjectSchema
});

const wallPayloadSchema = openPayloadSchema({
  c: { type: "array", items: { type: "number" } },
  light: { type: "number" },
  sight: { type: "number" },
  sound: { type: "number" },
  move: { type: "number" },
  dir: { type: "number" },
  door: { type: "number" },
  ds: { type: "number" },
  doorSound: { type: "string" },
  threshold: freeformObjectSchema,
  flags: freeformObjectSchema
});

const notePayloadSchema = openPayloadSchema({
  entryId: nullableStringSchema,
  pageId: nullableStringSchema,
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  sort: { type: "number" },
  texture: freeformObjectSchema,
  iconSize: { type: "number" },
  text: { type: "string" },
  fontFamily: { type: "string" },
  fontSize: { type: "number" },
  textAnchor: { type: "number" },
  textColor: { type: "string" },
  global: { type: "boolean" },
  flags: freeformObjectSchema
});

const drawingPayloadSchema = openPayloadSchema({
  shape: freeformObjectSchema,
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  sort: { type: "number" },
  rotation: { type: "number" },
  bezierFactor: { type: "number" },
  fillType: { type: "number" },
  fillColor: { type: "string" },
  fillAlpha: { type: "number" },
  strokeWidth: { type: "number" },
  strokeColor: { type: "string" },
  strokeAlpha: { type: "number" },
  texture: nullableStringSchema,
  text: { type: "string" },
  fontFamily: { type: "string" },
  fontSize: { type: "number" },
  textColor: { type: "string" },
  textAlpha: { type: "number" },
  hidden: { type: "boolean" },
  locked: { type: "boolean" },
  interface: { type: "boolean" },
  flags: freeformObjectSchema
});

const lightPayloadSchema = openPayloadSchema({
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  rotation: { type: "number" },
  walls: { type: "boolean" },
  vision: { type: "boolean" },
  config: freeformObjectSchema,
  hidden: { type: "boolean" },
  flags: freeformObjectSchema
});

const templatePayloadSchema = openPayloadSchema({
  t: { type: "string" },
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  sort: { type: "number" },
  distance: { type: "number" },
  direction: { type: "number" },
  angle: { type: "number" },
  width: { type: "number" },
  borderColor: { type: "string" },
  fillColor: { type: "string" },
  texture: nullableStringSchema,
  hidden: { type: "boolean" },
  flags: freeformObjectSchema
});

const regionPayloadSchema = openPayloadSchema({
  name: { type: "string" },
  color: { type: "string" },
  shapes: { type: "array", items: freeformObjectSchema },
  elevation: freeformObjectSchema,
  behaviors: { type: "array", items: freeformObjectSchema },
  visibility: { type: "number" },
  locked: { type: "boolean" },
  flags: freeformObjectSchema
});

const regionBehaviorWriteProperties = {
  name: { type: "string" },
  disabled: { type: "boolean" },
  system: freeformObjectSchema,
  flags: freeformObjectSchema
};

const regionBehaviorCreateSchema = {
  type: "object",
  required: ["type"],
  properties: {
    type: nonEmptyStringSchema,
    ...regionBehaviorWriteProperties
  },
  additionalProperties: true
};

const regionBehaviorPatchSchema = openPayloadSchema(regionBehaviorWriteProperties);

const executableBehaviorTypeSchema = { type: "string", enum: ["executeMacro"] };

const executableBehaviorCreateSchema = {
  type: "object",
  required: ["type"],
  properties: {
    type: executableBehaviorTypeSchema,
    ...regionBehaviorWriteProperties
  },
  additionalProperties: true
};

const executableBehaviorPatchSchema = openPayloadSchema({
  type: executableBehaviorTypeSchema,
  ...regionBehaviorWriteProperties
});

const nullableNumberSchema = { type: ["number", "null"] };

const levelImageProperties = {
  src: nullableStringSchema,
  tint: nonEmptyStringSchema,
  alphaThreshold: { type: "number" }
};

export const levelCreateSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    elevation: closedObjectSchema({ bottom: nullableNumberSchema, top: nullableNumberSchema }),
    background: closedObjectSchema({ color: nonEmptyStringSchema, ...levelImageProperties }),
    foreground: closedObjectSchema(levelImageProperties),
    fog: closedObjectSchema({ src: nullableStringSchema }),
    textures: closedObjectSchema({
      anchorX: { type: "number" },
      anchorY: { type: "number" },
      offsetX: { type: "integer" },
      offsetY: { type: "integer" },
      fit: nonEmptyStringSchema,
      scaleX: { type: "number" },
      scaleY: { type: "number" },
      rotation: { type: "number" }
    }),
    visibility: closedObjectSchema({ levels: { type: "array", items: nonEmptyStringSchema } }),
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  ["name"]
);

const levelPatchSchema = patchFrom(levelCreateSchema);

const sceneRegionScopeProperties = {
  sceneId: nonEmptyStringSchema,
  regionId: nonEmptyStringSchema
};

function scenePlaceableCommands(
  key,
  { noun = key, createSchema, patchSchema = createSchema, listExtra = {}, descriptions }
) {
  const prefix = `scene.${key}`;
  return {
    ...crudCommands(prefix, {
      scopeProperties: sceneScopeProperties,
      idKey: `${key}Id`,
      createSchema,
      patchSchema,
      listExtra,
      descriptions
    }),
    ...batchWriteCommands(prefix, {
      noun,
      scopeProperties: sceneScopeProperties,
      createSchema,
      patchSchema
    })
  };
}

export const sceneEmbeddedCommands = {
  ...crudCommands("scene.token", {
    scopeProperties: sceneScopeProperties,
    idKey: "tokenId",
    createSchema: tokenPayloadSchema,
    patchSchema: tokenPayloadSchema,
    listExtra: nameFilterProperty,
    listAfter: tokenDeltaIncludeProperty,
    getExtra: tokenIncludeProperty,
    createExtra: { ...tokenPlacementProperty, ...tokenDeltaIncludeProperty },
    updateExtra: tokenDeltaIncludeProperty,
    cloneExtra: tokenDeltaIncludeProperty,
    descriptions: {
      list: "List the tokens placed on a scene.",
      get: "Read one token of a scene.",
      create: "Place a token on a scene.",
      update: "Patch the stored fields of a token on a scene.",
      delete: "Remove a token from a scene.",
      clone: "Duplicate a token on its scene, optionally with field overrides."
    }
  }),
  "scene.token.restore-delta": cmd(
    closedObjectSchema({ ...sceneTokenScopeProperties, ...dryRunProperty }, ["sceneId", "tokenId"]),
    {
      description:
        "Discard every token-level override of an unlinked scene token so it follows its world actor again.",
      mutation: true
    }
  ),
  ...batchWriteCommands("scene.token", {
    noun: "token",
    scopeProperties: sceneScopeProperties,
    createSchema: tokenPayloadSchema,
    patchSchema: tokenPayloadSchema,
    extraProperties: { "create-many": tokenPlacementProperty }
  }),
  ...crudCommands("scene.token.item", {
    scopeProperties: sceneTokenScopeProperties,
    idKey: "itemId",
    createSchema: embeddedItemDataSchema,
    patchSchema: itemPatchSchema,
    listExtra: nameFilterProperty,
    getExtra: itemGetIncludeProperty,
    createAfter: includeProperty,
    updateAfter: includeProperty,
    descriptions: {
      list: "List the items of the actor behind a scene token.",
      get: "Read one item of the actor behind a scene token.",
      create: "Create an item on the actor behind a scene token.",
      update: "Patch an item of the actor behind a scene token.",
      delete: "Delete an item of the actor behind a scene token.",
      clone: "Duplicate an item of the actor behind a scene token."
    }
  }),
  ...crudCommands("scene.token.item.effect", {
    scopeProperties: sceneTokenItemScopeProperties,
    idKey: "effectId",
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the active effects of an item on a scene token's actor.",
      get: "Read one active effect of an item on a scene token's actor.",
      create: "Create an active effect on an item of a scene token's actor.",
      update: "Patch an active effect of an item on a scene token's actor.",
      delete: "Delete an active effect of an item on a scene token's actor.",
      clone: "Duplicate an active effect of an item on a scene token's actor."
    }
  }),
  ...batchWriteCommands("scene.token.item.effect", {
    noun: "token item effect",
    scopeProperties: sceneTokenItemScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  "scene.token.status.set": cmd(
    closedObjectSchema({ ...sceneTokenScopeProperties, ...statusSetProperties, ...dryRunProperty }, [
      "sceneId",
      "tokenId",
      "statusId",
      "active"
    ]),
    {
      description:
        "Turn one configured status effect on or off for the actor behind a scene token, as the token HUD does.",
      mutation: true
    }
  ),
  "scene.token.effect.list": cmd(
    closedObjectSchema({ ...sceneTokenScopeProperties, ...nameFilterProperty, ...paginationProperties }, [
      "sceneId",
      "tokenId"
    ]),
    { description: "List the active effects stored on the actor behind a scene token." }
  ),
  "scene.token.effect.applied": cmd(
    closedObjectSchema({ ...sceneTokenScopeProperties, ...paginationProperties }, ["sceneId", "tokenId"]),
    {
      description:
        "List the effects currently applied to the actor behind a scene token, including transferred item effects."
    }
  ),
  ...crudCommands("scene.token.effect", {
    scopeProperties: sceneTokenScopeProperties,
    idKey: "effectId",
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema,
    descriptions: {
      get: "Read one active effect of the actor behind a scene token.",
      create: "Create an active effect on the actor behind a scene token.",
      update: "Patch an active effect of the actor behind a scene token.",
      delete: "Delete an active effect of the actor behind a scene token.",
      clone: "Duplicate an active effect of the actor behind a scene token."
    }
  }),
  ...batchWriteCommands("scene.token.effect", {
    noun: "token effect",
    scopeProperties: sceneTokenScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  ...scenePlaceableCommands("tile", {
    createSchema: tilePayloadSchema,
    descriptions: {
      list: "List the tiles of a scene.",
      get: "Read one tile of a scene.",
      create: "Place a tile on a scene.",
      update: "Patch the stored fields of a tile.",
      delete: "Remove a tile from a scene.",
      clone: "Duplicate a tile on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("sound", {
    noun: "ambient sound",
    createSchema: soundPayloadSchema,
    descriptions: {
      list: "List the ambient sounds of a scene.",
      get: "Read one ambient sound of a scene.",
      create: "Place an ambient sound on a scene.",
      update: "Patch the stored fields of an ambient sound.",
      delete: "Remove an ambient sound from a scene.",
      clone: "Duplicate an ambient sound on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("wall", {
    createSchema: wallPayloadSchema,
    listExtra: { door: { type: "boolean" } },
    descriptions: {
      list: "List the walls of a scene.",
      get: "Read one wall of a scene.",
      create: "Add a wall segment to a scene.",
      update: "Patch the stored fields of a wall.",
      delete: "Remove a wall from a scene.",
      clone: "Duplicate a wall on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("level", {
    noun: "scene level",
    createSchema: levelCreateSchema,
    patchSchema: levelPatchSchema,
    descriptions: {
      list: "List the levels of a Foundry v14 scene.",
      get: "Read one level of a Foundry v14 scene.",
      create: "Add a level to a Foundry v14 scene.",
      update: "Patch the stored fields of a scene level.",
      delete:
        "Remove a level from a scene, together with the tokens on it and the placeables that belong only to it.",
      clone: "Duplicate a level on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("note", {
    noun: "map note",
    createSchema: notePayloadSchema,
    descriptions: {
      list: "List the map notes of a scene.",
      get: "Read one map note of a scene.",
      create: "Place a map note on a scene.",
      update: "Patch the stored fields of a map note.",
      delete: "Remove a map note from a scene.",
      clone: "Duplicate a map note on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("drawing", {
    createSchema: drawingPayloadSchema,
    descriptions: {
      list: "List the drawings of a scene.",
      get: "Read one drawing of a scene.",
      create: "Add a drawing to a scene.",
      update: "Patch the stored fields of a drawing.",
      delete: "Remove a drawing from a scene.",
      clone: "Duplicate a drawing on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("light", {
    createSchema: lightPayloadSchema,
    descriptions: {
      list: "List the light sources of a scene.",
      get: "Read one light source of a scene.",
      create: "Place a light source on a scene.",
      update: "Patch the stored fields of a light source.",
      delete: "Remove a light source from a scene.",
      clone: "Duplicate a light source on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("template", {
    noun: "measured template",
    createSchema: templatePayloadSchema,
    descriptions: {
      list: "List the measured templates of a scene.",
      get: "Read one measured template of a scene.",
      create: "Place a measured template on a scene.",
      update: "Patch the stored fields of a measured template.",
      delete: "Remove a measured template from a scene.",
      clone: "Duplicate a measured template on its scene, optionally with field overrides."
    }
  }),
  ...scenePlaceableCommands("region", {
    createSchema: regionPayloadSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the regions of a scene.",
      get: "Read one region of a scene.",
      create: "Add a region to a scene.",
      update: "Patch the stored fields of a region.",
      delete: "Remove a region from a scene.",
      clone: "Duplicate a region on its scene, optionally with field overrides."
    }
  }),
  ...crudCommands("scene.region.behavior", {
    scopeProperties: sceneRegionScopeProperties,
    idKey: "behaviorId",
    createSchema: regionBehaviorCreateSchema,
    patchSchema: regionBehaviorPatchSchema,
    listExtra: nameFilterProperty,
    descriptions: {
      list: "List the behaviors of a scene region.",
      get: "Read one behavior of a scene region.",
      create: "Add a non-executable behavior to a scene region.",
      update: "Patch a non-executable behavior of a scene region.",
      delete: "Remove a behavior from a scene region.",
      clone: "Duplicate a non-executable behavior of a scene region."
    }
  }),
  ...crudCommands("scene.region.behavior.executable", {
    scopeProperties: sceneRegionScopeProperties,
    idKey: "behaviorId",
    createSchema: executableBehaviorCreateSchema,
    patchSchema: executableBehaviorPatchSchema,
    descriptions: {
      create: "Add a region behavior that runs a macro when the region fires.",
      update: "Edit a macro-running region behavior.",
      clone: "Duplicate a macro-running region behavior."
    }
  })
};
