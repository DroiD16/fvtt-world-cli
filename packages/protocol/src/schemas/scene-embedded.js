import { effectCreateSchema, effectPatchSchema } from "./effect-data.js";
import { embeddedItemDataSchema, itemPatchSchema } from "./item-data.js";
import {
  batchWriteCommands,
  cmd,
  dryRunProperty,
  freeformObjectSchema,
  idempotencyKeyProperty,
  includeProperty,
  itemGetIncludeProperty,
  nameFilterProperty,
  nullableStringSchema,
  paginationProperties,
  patchFrom,
  sceneScopeProperties,
  sceneTokenItemScopeProperties,
  sceneTokenScopeProperties,
  statusSetProperties,
  tokenIncludeProperty,
  tokenDeltaIncludeProperty
} from "./shared.js";

const tokenWriteProperties = {
  actorId: { type: ["string", "null"], minLength: 1 },
  actorLink: { type: "boolean" },
  name: { type: "string", minLength: 1 },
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
};

const tokenCreateSchema = {
  type: "object",
  required: [],
  properties: tokenWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const tokenPlacementProperty = {
  placement: {
    type: "object",
    required: [],
    properties: { center: { type: "boolean" }, snap: { type: "boolean" } },
    additionalProperties: false
  }
};

const tokenPatchSchema = {
  type: "object",
  required: [],
  properties: tokenWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const tileWriteProperties = {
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
};

const tileCreateSchema = {
  type: "object",
  required: [],
  properties: tileWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const tilePatchSchema = {
  type: "object",
  required: [],
  properties: tileWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const soundWriteProperties = {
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
};

const soundCreateSchema = {
  type: "object",
  required: [],
  properties: soundWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const soundPatchSchema = {
  type: "object",
  required: [],
  properties: soundWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const wallWriteProperties = {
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
};

const wallCreateSchema = {
  type: "object",
  required: [],
  properties: wallWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const wallPatchSchema = {
  type: "object",
  required: [],
  properties: wallWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const noteWriteProperties = {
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
};

const noteCreateSchema = {
  type: "object",
  required: [],
  properties: noteWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const notePatchSchema = {
  type: "object",
  required: [],
  properties: noteWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const drawingWriteProperties = {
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
};

const drawingCreateSchema = {
  type: "object",
  required: [],
  properties: drawingWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const drawingPatchSchema = {
  type: "object",
  required: [],
  properties: drawingWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const lightWriteProperties = {
  x: { type: "number" },
  y: { type: "number" },
  elevation: { type: "number" },
  rotation: { type: "number" },
  walls: { type: "boolean" },
  vision: { type: "boolean" },
  config: freeformObjectSchema,
  hidden: { type: "boolean" },
  flags: freeformObjectSchema
};

const lightCreateSchema = {
  type: "object",
  required: [],
  properties: lightWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const lightPatchSchema = {
  type: "object",
  required: [],
  properties: lightWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const templateWriteProperties = {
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
};

const templateCreateSchema = {
  type: "object",
  required: [],
  properties: templateWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const templatePatchSchema = {
  type: "object",
  required: [],
  properties: templateWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const regionWriteProperties = {
  name: { type: "string" },
  color: { type: "string" },
  shapes: { type: "array", items: freeformObjectSchema },
  elevation: freeformObjectSchema,
  behaviors: { type: "array", items: freeformObjectSchema },
  visibility: { type: "number" },
  locked: { type: "boolean" },
  flags: freeformObjectSchema
};

const regionCreateSchema = {
  type: "object",
  required: [],
  properties: regionWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

const regionPatchSchema = {
  type: "object",
  required: [],
  properties: regionWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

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
    type: { type: "string", minLength: 1 },
    ...regionBehaviorWriteProperties
  },
  additionalProperties: true
};

const regionBehaviorPatchSchema = {
  type: "object",
  required: [],

  properties: regionBehaviorWriteProperties,
  additionalProperties: true,
  minProperties: 1
};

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

const executableBehaviorPatchSchema = {
  type: "object",
  required: [],
  properties: {
    type: executableBehaviorTypeSchema,
    ...regionBehaviorWriteProperties
  },
  additionalProperties: true,
  minProperties: 1
};

const nullableNumberSchema = { type: ["number", "null"] };

const levelImageProperties = {
  src: nullableStringSchema,
  tint: { type: "string", minLength: 1 },
  alphaThreshold: { type: "number" }
};

export const levelCreateSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1 },
    elevation: {
      type: "object",
      required: [],
      properties: { bottom: nullableNumberSchema, top: nullableNumberSchema },
      additionalProperties: false
    },
    background: {
      type: "object",
      required: [],
      properties: { color: { type: "string", minLength: 1 }, ...levelImageProperties },
      additionalProperties: false
    },
    foreground: {
      type: "object",
      required: [],
      properties: levelImageProperties,
      additionalProperties: false
    },
    fog: {
      type: "object",
      required: [],
      properties: { src: nullableStringSchema },
      additionalProperties: false
    },
    textures: {
      type: "object",
      required: [],
      properties: {
        anchorX: { type: "number" },
        anchorY: { type: "number" },
        offsetX: { type: "integer" },
        offsetY: { type: "integer" },
        fit: { type: "string", minLength: 1 },
        scaleX: { type: "number" },
        scaleY: { type: "number" },
        rotation: { type: "number" }
      },
      additionalProperties: false
    },
    visibility: {
      type: "object",
      required: [],
      properties: { levels: { type: "array", items: { type: "string", minLength: 1 } } },
      additionalProperties: false
    },
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  additionalProperties: false
};

const levelPatchSchema = patchFrom(levelCreateSchema);

export const sceneEmbeddedCommands = {
  "scene.token.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties,
        ...tokenDeltaIncludeProperty
      },
      additionalProperties: false
    },
    { description: "List the tokens placed on a scene." }
  ),
  "scene.token.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...tokenIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read one token of a scene." }
  ),
  "scene.token.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: tokenCreateSchema,
        ...tokenPlacementProperty,
        ...tokenDeltaIncludeProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a token on a scene.", mutation: true }
  ),
  "scene.token.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        patch: tokenPatchSchema,
        ...tokenDeltaIncludeProperty,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a token on a scene.", mutation: true }
  ),
  "scene.token.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a token from a scene.", mutation: true }
  ),
  "scene.token.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        patch: tokenPatchSchema,
        ...tokenDeltaIncludeProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a token on its scene, optionally with field overrides.", mutation: true }
  ),
  "scene.token.restore-delta": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description:
        "Discard every token-level override of an unlinked scene token so it follows its world actor again.",
      mutation: true
    }
  ),
  ...batchWriteCommands("scene.token", {
    noun: "token",
    scopeProperties: sceneScopeProperties,
    createSchema: tokenCreateSchema,
    patchSchema: tokenPatchSchema,
    extraProperties: { "create-many": tokenPlacementProperty }
  }),
  "scene.token.item.list": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the items of the actor behind a scene token." }
  ),
  "scene.token.item.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        ...itemGetIncludeProperty
      },
      additionalProperties: false
    },
    { description: "Read one item of the actor behind a scene token." }
  ),
  "scene.token.item.create": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        data: embeddedItemDataSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Create an item on the actor behind a scene token.", mutation: true }
  ),
  "scene.token.item.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        patch: itemPatchSchema,
        ...dryRunProperty,
        ...includeProperty
      },
      additionalProperties: false
    },
    { description: "Patch an item of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.item.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an item of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.item.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        patch: itemPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an item of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.item.effect.list": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the active effects of an item on a scene token's actor." }
  ),
  "scene.token.item.effect.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one active effect of an item on a scene token's actor." }
  ),
  "scene.token.item.effect.create": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        data: effectCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create an active effect on an item of a scene token's actor.", mutation: true }
  ),
  "scene.token.item.effect.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "effectId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch an active effect of an item on a scene token's actor.", mutation: true }
  ),
  "scene.token.item.effect.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an active effect of an item on a scene token's actor.", mutation: true }
  ),
  "scene.token.item.effect.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "itemId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        itemId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an active effect of an item on a scene token's actor.", mutation: true }
  ),
  ...batchWriteCommands("scene.token.item.effect", {
    noun: "token item effect",
    scopeProperties: sceneTokenItemScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  "scene.token.status.set": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "statusId", "active"],
      properties: {
        ...sceneTokenScopeProperties,
        ...statusSetProperties,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description:
        "Turn one configured status effect on or off for the actor behind a scene token, as the token HUD does.",
      mutation: true
    }
  ),
  "scene.token.effect.list": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the active effects stored on the actor behind a scene token." }
  ),
  "scene.token.effect.applied": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    {
      description:
        "List the effects currently applied to the actor behind a scene token, including transferred item effects."
    }
  ),
  "scene.token.effect.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one active effect of the actor behind a scene token." }
  ),
  "scene.token.effect.create": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        data: effectCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Create an active effect on the actor behind a scene token.", mutation: true }
  ),
  "scene.token.effect.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "effectId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch an active effect of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.effect.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Delete an active effect of the actor behind a scene token.", mutation: true }
  ),
  "scene.token.effect.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tokenId", "effectId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tokenId: { type: "string", minLength: 1 },
        effectId: { type: "string", minLength: 1 },
        patch: effectPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate an active effect of the actor behind a scene token.", mutation: true }
  ),
  ...batchWriteCommands("scene.token.effect", {
    noun: "token effect",
    scopeProperties: sceneTokenScopeProperties,
    createSchema: effectCreateSchema,
    patchSchema: effectPatchSchema
  }),
  "scene.tile.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the tiles of a scene." }
  ),
  "scene.tile.get": cmd(
    {
      type: "object",
      required: ["sceneId", "tileId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tileId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one tile of a scene." }
  ),
  "scene.tile.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: tileCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a tile on a scene.", mutation: true }
  ),
  "scene.tile.update": cmd(
    {
      type: "object",
      required: ["sceneId", "tileId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tileId: { type: "string", minLength: 1 },
        patch: tilePatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a tile.", mutation: true }
  ),
  "scene.tile.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "tileId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tileId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a tile from a scene.", mutation: true }
  ),
  "scene.tile.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "tileId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        tileId: { type: "string", minLength: 1 },
        patch: tilePatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a tile on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.tile", {
    noun: "tile",
    scopeProperties: sceneScopeProperties,
    createSchema: tileCreateSchema,
    patchSchema: tilePatchSchema
  }),
  "scene.sound.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the ambient sounds of a scene." }
  ),
  "scene.sound.get": cmd(
    {
      type: "object",
      required: ["sceneId", "soundId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one ambient sound of a scene." }
  ),
  "scene.sound.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: soundCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place an ambient sound on a scene.", mutation: true }
  ),
  "scene.sound.update": cmd(
    {
      type: "object",
      required: ["sceneId", "soundId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        patch: soundPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of an ambient sound.", mutation: true }
  ),
  "scene.sound.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "soundId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove an ambient sound from a scene.", mutation: true }
  ),
  "scene.sound.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "soundId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        soundId: { type: "string", minLength: 1 },
        patch: soundPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    {
      description: "Duplicate an ambient sound on its scene, optionally with field overrides.",
      mutation: true
    }
  ),
  ...batchWriteCommands("scene.sound", {
    noun: "ambient sound",
    scopeProperties: sceneScopeProperties,
    createSchema: soundCreateSchema,
    patchSchema: soundPatchSchema
  }),
  "scene.wall.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },

        door: { type: "boolean" },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the walls of a scene." }
  ),
  "scene.wall.get": cmd(
    {
      type: "object",
      required: ["sceneId", "wallId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        wallId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one wall of a scene." }
  ),
  "scene.wall.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: wallCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a wall segment to a scene.", mutation: true }
  ),
  "scene.wall.update": cmd(
    {
      type: "object",
      required: ["sceneId", "wallId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        wallId: { type: "string", minLength: 1 },
        patch: wallPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a wall.", mutation: true }
  ),
  "scene.wall.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "wallId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        wallId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a wall from a scene.", mutation: true }
  ),
  "scene.wall.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "wallId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        wallId: { type: "string", minLength: 1 },
        patch: wallPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a wall on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.wall", {
    noun: "wall",
    scopeProperties: sceneScopeProperties,
    createSchema: wallCreateSchema,
    patchSchema: wallPatchSchema
  }),
  "scene.level.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the levels of a Foundry v14 scene." }
  ),
  "scene.level.get": cmd(
    {
      type: "object",
      required: ["sceneId", "levelId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one level of a Foundry v14 scene." }
  ),
  "scene.level.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: levelCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a level to a Foundry v14 scene.", mutation: true }
  ),
  "scene.level.update": cmd(
    {
      type: "object",
      required: ["sceneId", "levelId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 },
        patch: levelPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a scene level.", mutation: true }
  ),
  "scene.level.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "levelId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description:
        "Remove a level from a scene, together with the tokens on it and the placeables that belong only to it.",
      mutation: true
    }
  ),
  "scene.level.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "levelId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        levelId: { type: "string", minLength: 1 },
        patch: levelPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a level on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.level", {
    noun: "scene level",
    scopeProperties: sceneScopeProperties,
    createSchema: levelCreateSchema,
    patchSchema: levelPatchSchema
  }),
  "scene.note.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the map notes of a scene." }
  ),
  "scene.note.get": cmd(
    {
      type: "object",
      required: ["sceneId", "noteId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        noteId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one map note of a scene." }
  ),
  "scene.note.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: noteCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a map note on a scene.", mutation: true }
  ),
  "scene.note.update": cmd(
    {
      type: "object",
      required: ["sceneId", "noteId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        noteId: { type: "string", minLength: 1 },
        patch: notePatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a map note.", mutation: true }
  ),
  "scene.note.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "noteId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        noteId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a map note from a scene.", mutation: true }
  ),
  "scene.note.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "noteId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        noteId: { type: "string", minLength: 1 },
        patch: notePatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a map note on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.note", {
    noun: "map note",
    scopeProperties: sceneScopeProperties,
    createSchema: noteCreateSchema,
    patchSchema: notePatchSchema
  }),
  "scene.drawing.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },

        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the drawings of a scene." }
  ),
  "scene.drawing.get": cmd(
    {
      type: "object",
      required: ["sceneId", "drawingId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        drawingId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one drawing of a scene." }
  ),
  "scene.drawing.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: drawingCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a drawing to a scene.", mutation: true }
  ),
  "scene.drawing.update": cmd(
    {
      type: "object",
      required: ["sceneId", "drawingId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        drawingId: { type: "string", minLength: 1 },
        patch: drawingPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a drawing.", mutation: true }
  ),
  "scene.drawing.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "drawingId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        drawingId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a drawing from a scene.", mutation: true }
  ),
  "scene.drawing.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "drawingId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        drawingId: { type: "string", minLength: 1 },
        patch: drawingPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a drawing on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.drawing", {
    noun: "drawing",
    scopeProperties: sceneScopeProperties,
    createSchema: drawingCreateSchema,
    patchSchema: drawingPatchSchema
  }),
  "scene.light.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },

        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the light sources of a scene." }
  ),
  "scene.light.get": cmd(
    {
      type: "object",
      required: ["sceneId", "lightId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        lightId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one light source of a scene." }
  ),
  "scene.light.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: lightCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a light source on a scene.", mutation: true }
  ),
  "scene.light.update": cmd(
    {
      type: "object",
      required: ["sceneId", "lightId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        lightId: { type: "string", minLength: 1 },
        patch: lightPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a light source.", mutation: true }
  ),
  "scene.light.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "lightId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        lightId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a light source from a scene.", mutation: true }
  ),
  "scene.light.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "lightId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        lightId: { type: "string", minLength: 1 },
        patch: lightPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a light source on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.light", {
    noun: "light",
    scopeProperties: sceneScopeProperties,
    createSchema: lightCreateSchema,
    patchSchema: lightPatchSchema
  }),
  "scene.template.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },

        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the measured templates of a scene." }
  ),
  "scene.template.get": cmd(
    {
      type: "object",
      required: ["sceneId", "templateId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        templateId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one measured template of a scene." }
  ),
  "scene.template.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: templateCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Place a measured template on a scene.", mutation: true }
  ),
  "scene.template.update": cmd(
    {
      type: "object",
      required: ["sceneId", "templateId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        templateId: { type: "string", minLength: 1 },
        patch: templatePatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a measured template.", mutation: true }
  ),
  "scene.template.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "templateId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        templateId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a measured template from a scene.", mutation: true }
  ),
  "scene.template.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "templateId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        templateId: { type: "string", minLength: 1 },
        patch: templatePatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    {
      description: "Duplicate a measured template on its scene, optionally with field overrides.",
      mutation: true
    }
  ),
  ...batchWriteCommands("scene.template", {
    noun: "measured template",
    scopeProperties: sceneScopeProperties,
    createSchema: templateCreateSchema,
    patchSchema: templatePatchSchema
  }),
  "scene.region.list": cmd(
    {
      type: "object",
      required: ["sceneId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },

        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the regions of a scene." }
  ),
  "scene.region.get": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one region of a scene." }
  ),
  "scene.region.create": cmd(
    {
      type: "object",
      required: ["sceneId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        data: regionCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a region to a scene.", mutation: true }
  ),
  "scene.region.update": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        patch: regionPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch the stored fields of a region.", mutation: true }
  ),
  "scene.region.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a region from a scene.", mutation: true }
  ),
  "scene.region.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        patch: regionPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a region on its scene, optionally with field overrides.", mutation: true }
  ),
  ...batchWriteCommands("scene.region", {
    noun: "region",
    scopeProperties: sceneScopeProperties,
    createSchema: regionCreateSchema,
    patchSchema: regionPatchSchema
  }),
  "scene.region.behavior.list": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },

        ...nameFilterProperty,
        ...paginationProperties
      },
      additionalProperties: false
    },
    { description: "List the behaviors of a scene region." }
  ),
  "scene.region.behavior.get": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    { description: "Read one behavior of a scene region." }
  ),
  "scene.region.behavior.create": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        data: regionBehaviorCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a non-executable behavior to a scene region.", mutation: true }
  ),
  "scene.region.behavior.update": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },
        patch: regionBehaviorPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Patch a non-executable behavior of a scene region.", mutation: true }
  ),
  "scene.region.behavior.delete": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Remove a behavior from a scene region.", mutation: true }
  ),
  "scene.region.behavior.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },

        patch: regionBehaviorPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a non-executable behavior of a scene region.", mutation: true }
  ),
  "scene.region.behavior.executable.create": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "data"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        data: executableBehaviorCreateSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Add a region behavior that runs a macro when the region fires.", mutation: true }
  ),
  "scene.region.behavior.executable.update": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId", "patch"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },
        patch: executableBehaviorPatchSchema,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Edit a macro-running region behavior.", mutation: true }
  ),
  "scene.region.behavior.executable.clone": cmd(
    {
      type: "object",
      required: ["sceneId", "regionId", "behaviorId"],
      properties: {
        sceneId: { type: "string", minLength: 1 },
        regionId: { type: "string", minLength: 1 },
        behaviorId: { type: "string", minLength: 1 },
        patch: executableBehaviorPatchSchema,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      additionalProperties: false
    },
    { description: "Duplicate a macro-running region behavior.", mutation: true }
  )
};
