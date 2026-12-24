import { ERROR_CODES } from "../generated/protocol.js";
import { getSceneById } from "../lib/game-collections.js";
import {
  SCENE_PLACEABLE_KEYS,
  assertLevelsSupported,
  assertSceneTemplatesSupported,
  cloneSceneEmbedded,
  createPreparedSceneEmbedded,
  createSceneEmbeddedMany,
  deleteSceneEmbedded,
  deleteSceneEmbeddedMany,
  getSceneEmbeddedById,
  getSceneEmbeddedCollection,
  prepareSceneEmbeddedCreateData,
  prepareSceneEmbeddedUpdateData,
  previewPreparedSceneEmbeddedCreate,
  updateSceneEmbedded,
  updateSceneEmbeddedMany
} from "../lib/scene-embedded.js";
import { dryRunResponse, isDryRun } from "../lib/dry-run.js";
import {
  paginate,
  placeableName,
  serializeAmbientLight,
  serializeAmbientLightSummary,
  serializeDrawing,
  serializeDrawingSummary,
  serializeLevel,
  serializeLevelSummary,
  serializeMeasuredTemplate,
  serializeMeasuredTemplateSummary,
  serializeNote,
  serializeNoteSummary,
  serializeSound,
  serializeSoundSummary,
  serializeTile,
  serializeTileSummary,
  serializeWall,
  serializeWallSummary
} from "../lib/serializers.js";
import { computeDocumentUpdateDiff, previewDocumentUpdate } from "../lib/world-docs.js";
import { executeBatchCreate, executeBatchDelete, executeBatchUpdate } from "../lib/batch-write.js";
import { createBridgeError } from "../lib/errors.js";

/**
 * @param {{ type: keyof typeof SCENE_PLACEABLE_KEYS, notFoundCode: string, serialize: (document: any, params?: any) => any, serializeSummary: (document: any, params?: any) => any, serializePreview?: (preview: any, params: any, stored: any) => any, listFilter?: (rows: any[], params: any) => any[], sequentialCreate?: boolean, prepareCreate?: (data: Record<string, any>, scene: any, params: any) => any, assertSupported?: (scene: any) => void, assertDeleteAllowed?: (scene: any, ids: string[]) => void, summarize?: (document: any) => Record<string, unknown> }} config
 */
export function createScenePlaceableHandlers({
  type,
  notFoundCode,
  serialize,
  serializeSummary,
  serializePreview,
  listFilter,
  sequentialCreate,
  prepareCreate,
  assertSupported,
  assertDeleteAllowed,
  summarize
}) {
  const resultKey = SCENE_PLACEABLE_KEYS[type];
  const pluralKey = `${resultKey}s`;
  const prefix = `scene.${resultKey}`;
  const idField = `${resultKey}Id`;
  const resolveScene = (sceneId) => {
    const scene = getSceneById(sceneId);
    assertSupported?.(scene);
    return scene;
  };

  const createCommand = `${prefix}.create-many`;
  const updateCommand = `${prefix}.update-many`;
  const deleteCommand = `${prefix}.delete-many`;

  const collectionOf = (scene) => getSceneEmbeddedCollection(scene, type);
  const preview = serializePreview ?? serialize;
  const storedDocument = (params) =>
    getSceneEmbeddedById(params.sceneId, type, params[idField], notFoundCode, idField).document;

  return {
    async [`${prefix}.list`](params) {
      const scene = resolveScene(params.sceneId);
      const rows = Array.from(collectionOf(scene) ?? []);
      const filtered = listFilter ? listFilter(rows, params) : rows;
      const { page, total, hasMore } = paginate(filtered, params);
      return {
        sceneId: params.sceneId,
        [pluralKey]: page.map((row) => serializeSummary(row, params)),
        total,
        hasMore
      };
    },

    async [`${prefix}.get`](params) {
      assertSupported?.(getSceneById(params.sceneId));
      return { sceneId: params.sceneId, [resultKey]: serialize(storedDocument(params), params) };
    },

    async [`${prefix}.create`](params) {
      const scene = resolveScene(params.sceneId);
      const prepared = prepareCreate
        ? await prepareCreate(params.data, scene, params)
        : prepareSceneEmbeddedCreateData(type, params.data);
      const document = await createPreparedSceneEmbedded(scene, type, prepared, { dryRun: isDryRun(params) });
      if (isDryRun(params)) {
        return dryRunResponse({
          sceneId: params.sceneId,
          [resultKey]: preview(document, params, null)
        });
      }
      return { sceneId: params.sceneId, [resultKey]: serialize(document, params) };
    },

    async [`${prefix}.update`](params) {
      assertSupported?.(getSceneById(params.sceneId));
      const { document, stored } = await updateSceneEmbedded(
        params.sceneId,
        type,
        params[idField],
        params.patch,
        notFoundCode,
        idField,
        { dryRun: isDryRun(params) }
      );
      if (isDryRun(params)) {
        return dryRunResponse({
          sceneId: params.sceneId,
          [resultKey]: preview(document, params, stored)
        });
      }
      return { sceneId: params.sceneId, [resultKey]: serialize(document, params) };
    },

    async [`${prefix}.clone`](params) {
      assertSupported?.(getSceneById(params.sceneId));
      const clone = await cloneSceneEmbedded(
        params.sceneId,
        type,
        params[idField],
        params.patch ?? {},
        notFoundCode,
        idField,
        { dryRun: isDryRun(params) }
      );
      if (isDryRun(params)) {
        return dryRunResponse({
          sceneId: params.sceneId,
          [resultKey]: preview(clone, params, serializePreview ? storedDocument(params) : null)
        });
      }
      return { sceneId: params.sceneId, [resultKey]: serialize(clone, params) };
    },

    async [`${prefix}.delete`](params) {
      const scene = resolveScene(params.sceneId);
      assertDeleteAllowed?.(scene, [params[idField]]);
      await deleteSceneEmbedded(params.sceneId, type, params[idField], notFoundCode, idField, {
        dryRun: isDryRun(params)
      });
      const result = { sceneId: params.sceneId, id: params[idField], deleted: !isDryRun(params) };
      return isDryRun(params) ? dryRunResponse(result) : result;
    },

    async [createCommand](params) {
      const scene = resolveScene(params.sceneId);
      const collection = collectionOf(scene);
      const result = await executeBatchCreate({
        command: createCommand,
        items: params.data,
        dryRun: isDryRun(params),
        sequential: sequentialCreate,
        prepare: (data) =>
          prepareCreate ? prepareCreate(data, scene, params) : prepareSceneEmbeddedCreateData(type, data),
        preview: (preparedCopy) => previewPreparedSceneEmbeddedCreate(scene, type, preparedCopy),
        isIdTaken: (id) => Boolean(collection?.has?.(id)),
        create: (payloads) => createSceneEmbeddedMany(scene, type, payloads),
        readBack: (id) => collection?.get?.(id) ?? null,
        summarize
      });
      return { sceneId: params.sceneId, ...result };
    },

    async [updateCommand](params) {
      const scene = resolveScene(params.sceneId);
      const collection = collectionOf(scene);
      const result = await executeBatchUpdate({
        command: updateCommand,
        patches: params.patches,
        dryRun: isDryRun(params),
        resolve: (id, index) => {
          const document = collection?.get?.(id) ?? null;
          if (!document) {
            throw createBridgeError(
              notFoundCode,
              `${updateCommand} element ${index} names ${type} ${id}, which was not found on scene ${params.sceneId}; use ${prefix}.list to find valid ids. Nothing was written.`,
              { sceneId: params.sceneId, [idField]: id, index }
            );
          }
          return document;
        },
        prepare: (patch, _index, document) => prepareSceneEmbeddedUpdateData(type, patch, document),
        diff: computeDocumentUpdateDiff,
        mergePreview: previewDocumentUpdate,
        update: (entries) => updateSceneEmbeddedMany(scene, type, entries),
        summarize
      });
      return { sceneId: params.sceneId, ...result };
    },

    async [deleteCommand](params) {
      const scene = resolveScene(params.sceneId);
      assertDeleteAllowed?.(scene, params.ids);
      const collection = collectionOf(scene);
      const result = await executeBatchDelete({
        command: deleteCommand,
        ids: params.ids,
        dryRun: isDryRun(params),
        resolve: (id) => collection?.get?.(id) ?? null,
        remove: (ids) => deleteSceneEmbeddedMany(scene, type, ids),
        exists: (id) => Boolean(collection?.has?.(id))
      });
      return { sceneId: params.sceneId, ...result };
    }
  };
}

function assertLevelsRemain(scene, ids) {
  const removed = new Set(ids.filter((id) => scene.levels.get(id)));
  if (removed.size < scene.levels.size) return;
  throw createBridgeError(
    ERROR_CODES.DELETE_FORBIDDEN,
    `Refusing to delete every level of scene ${scene.id}: a Foundry scene must keep at least one level. Create the replacement level first with scene.level.create, or delete the whole scene with scene.delete. Nothing was deleted`,
    { sceneId: scene.id, levelIds: [...removed] }
  );
}

const summarizePlaceableName = (document) => ({ name: placeableName(document) });

/** @type {Record<string, Parameters<typeof createScenePlaceableHandlers>[0]>} */
const STANDARD_SCENE_PLACEABLE_CONFIGS = {
  "scene.tile": {
    type: "Tile",
    notFoundCode: ERROR_CODES.TILE_NOT_FOUND,
    serialize: serializeTile,
    serializeSummary: serializeTileSummary
  },
  "scene.wall": {
    type: "Wall",
    notFoundCode: ERROR_CODES.WALL_NOT_FOUND,
    serialize: serializeWall,
    serializeSummary: serializeWallSummary,
    listFilter: (walls, params) =>
      params.door === true ? walls.filter((wall) => Number(wall.door ?? 0) > 0) : walls
  },
  "scene.level": {
    type: "Level",
    notFoundCode: ERROR_CODES.LEVEL_NOT_FOUND,
    serialize: serializeLevel,
    serializeSummary: serializeLevelSummary,
    assertSupported: () => assertLevelsSupported({ family: "scene.level" }),
    assertDeleteAllowed: assertLevelsRemain,
    summarize: summarizePlaceableName
  },
  "scene.note": {
    type: "Note",
    notFoundCode: ERROR_CODES.NOTE_NOT_FOUND,
    serialize: serializeNote,
    serializeSummary: serializeNoteSummary
  },
  "scene.drawing": {
    type: "Drawing",
    notFoundCode: ERROR_CODES.DRAWING_NOT_FOUND,
    serialize: serializeDrawing,
    serializeSummary: serializeDrawingSummary,
    summarize: summarizePlaceableName
  },
  "scene.light": {
    type: "AmbientLight",
    notFoundCode: ERROR_CODES.LIGHT_NOT_FOUND,
    serialize: serializeAmbientLight,
    serializeSummary: serializeAmbientLightSummary,
    summarize: summarizePlaceableName
  },
  "scene.template": {
    type: "MeasuredTemplate",
    notFoundCode: ERROR_CODES.TEMPLATE_NOT_FOUND,
    serialize: serializeMeasuredTemplate,
    serializeSummary: serializeMeasuredTemplateSummary,
    assertSupported: assertSceneTemplatesSupported
  },
  "scene.sound": {
    type: "AmbientSound",
    notFoundCode: ERROR_CODES.SOUND_NOT_FOUND,
    serialize: serializeSound,
    serializeSummary: serializeSoundSummary
  }
};

export const STANDARD_SCENE_PLACEABLE_FACTORIES = Object.freeze(
  Object.fromEntries(
    Object.entries(STANDARD_SCENE_PLACEABLE_CONFIGS).map(([prefix, config]) => [
      prefix,
      () => createScenePlaceableHandlers(config)
    ])
  )
);

export function createStandardScenePlaceableHandlers() {
  return Object.assign({}, ...Object.values(STANDARD_SCENE_PLACEABLE_FACTORIES).map((factory) => factory()));
}
