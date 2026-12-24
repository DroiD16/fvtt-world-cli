import { getSceneById } from "../lib/game-collections.js";
import {
  SCENE_PLACEABLE_KEYS,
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
import { paginate } from "../lib/serializers.js";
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
