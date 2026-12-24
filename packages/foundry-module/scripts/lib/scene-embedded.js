import { ERROR_CODES } from "../generated/protocol.js";
import { createBridgeError } from "./errors.js";
import { canonicalizeFilePathFields } from "./file-access.js";
import { deleteEmbeddedDocument, updateEmbeddedDocument } from "./write-confirmation.js";

import { getActorById, getSceneById } from "./game-collections.js";
import { sanitizeEmbeddedData } from "./sanitize.js";
import {
  assertRegionBehaviorsAllowed,
  assertRegionBehaviorsSuppliedAsArray
} from "./region-behavior-guards.js";
import {
  cloneDocument,
  createReturnedNothingError,
  previewDocumentCreate,
  resolveEmbeddedDocumentClass
} from "./world-docs.js";

/**
 * @param {any} scene
 * @param {string} type
 * @param {Record<string, any>} preparedData
 */
export function previewPreparedSceneEmbeddedCreate(scene, type, preparedData) {
  return previewDocumentCreate(
    resolveEmbeddedDocumentClass(getSceneEmbeddedCollection(scene, type), type),
    preparedData,
    {
      parent: scene
    }
  );
}

/**
 * @param {any} scene
 * @param {string} type
 */
export function getSceneEmbeddedCollection(scene, type) {
  const key = SCENE_PLACEABLE_KEYS[type];
  return key ? (scene[`${key}s`] ?? null) : null;
}

export async function createSceneEmbeddedMany(scene, type, payloads) {
  if (typeof scene?.createEmbeddedDocuments !== "function") {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, "Scene embedded document API is not available");
  }
  return scene.createEmbeddedDocuments(type, payloads, { keepId: true, render: true });
}

export async function updateSceneEmbeddedMany(scene, type, entries) {
  if (typeof scene?.updateEmbeddedDocuments !== "function") {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, "Scene embedded document API is not available");
  }
  return scene.updateEmbeddedDocuments(type, entries, { diff: true, render: true });
}

export async function deleteSceneEmbeddedMany(scene, type, ids) {
  if (typeof scene?.deleteEmbeddedDocuments !== "function") {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, "Scene embedded document API is not available");
  }
  return scene.deleteEmbeddedDocuments(type, ids, { render: true });
}

export const SCENE_PLACEABLE_KEYS = Object.freeze({
  Token: "token",
  Tile: "tile",
  AmbientSound: "sound",
  Wall: "wall",
  Note: "note",
  Drawing: "drawing",
  AmbientLight: "light",
  Region: "region",
  Level: "level"
});

/**
 * @param {Record<string, any> | undefined} patch
 * @param {string[]} levelIds
 * @param {Record<string, unknown>} details
 */
export function assertInitialLevelExists(patch, levelIds, details) {
  const levelId = patch?.initialLevel;
  if (levelId === undefined || levelId === null || levelIds.includes(levelId)) return;
  throw createBridgeError(
    ERROR_CODES.LEVEL_NOT_FOUND,
    `initialLevel ${levelId} is not a level of the target scene; its levels are ${levelIds.join(", ")} (scene.level.list reports them with names). Pass one of these ids or omit initialLevel. To reset a scene to its first level, send initialLevel as JSON null through scene.update (on the CLI: scene update --patch-json '{"initialLevel":null}'). Nothing was written`,
    { ...details, levelId }
  );
}

/**
 * @param {any} scene
 * @param {string | undefined} levelId
 */
export function resolveSceneLevel(scene, levelId) {
  if (levelId === undefined) {
    return scene.initialLevel;
  }
  const level = scene.levels?.get?.(levelId) ?? null;
  if (level) return level;
  const levelIds = Array.from(scene.levels ?? [], (/** @type {any} */ entry) => entry.id);
  throw createBridgeError(
    ERROR_CODES.LEVEL_NOT_FOUND,
    `Level ${levelId} is not a level of scene ${scene.id}; its levels are ${levelIds.join(", ")} (scene.level.list reports them with names). Pass one of these ids, or omit levelId`,
    { sceneId: scene.id, levelId, levelIds }
  );
}

export function getSceneEmbeddedById(sceneId, type, embeddedId, notFoundCode, idField) {
  const scene = getSceneById(sceneId);
  const document = getSceneEmbeddedCollection(scene, type)?.get?.(embeddedId) ?? null;
  if (!document) {
    const key = SCENE_PLACEABLE_KEYS[type];
    const hint = key ? `; use scene.${key}.list to find valid ids` : "";
    throw createBridgeError(notFoundCode, `${type} ${embeddedId} was not found${hint}`, {
      sceneId,
      [idField]: embeddedId
    });
  }

  return { scene, document };
}

/**
 * @param {string} type
 * @param {Record<string, any>} data
 */
export function prepareSceneEmbeddedCreateData(type, data) {
  if (type === "Region") {
    assertRegionBehaviorsSuppliedAsArray(data);
    assertRegionBehaviorsAllowed(data?.behaviors);
  }
  return sanitizeEmbeddedData(canonicalizeFilePathFields(data, type));
}

/**
 * @param {string} type
 * @param {Record<string, any>} patch
 * @param {any} [existingDocument]
 */
export function prepareSceneEmbeddedUpdateData(type, patch, existingDocument = null) {
  if (type === "Region") {
    assertRegionBehaviorsSuppliedAsArray(patch);
    assertRegionBehaviorsAllowed(patch?.behaviors, existingDocument);
  }
  const prepared = sanitizeEmbeddedData(canonicalizeFilePathFields(patch, type), {
    preserveNestedBehaviorIds: true
  });
  for (const key of ["levels", "==levels"]) {
    if (!Object.hasOwn(prepared, key)) continue;
    const value = prepared[key];
    const ids = Array.isArray(value) ? value : [value];
    prepared[key] = ids.map((id) => {
      if (Number.isInteger(id)) return String(id);
      const trimmed = typeof id === "string" ? id.trim() : "";
      if (trimmed) return trimmed;
      throw createBridgeError(
        ERROR_CODES.INVALID_PARAMS,
        `"${key}" expects non-empty string or integer level ids.`,
        { field: key }
      );
    });
  }
  return prepared;
}

/**
 * @param {any} scene
 * @param {string} type
 * @param {Record<string, any>} prepared
 * @param {{ dryRun?: boolean }} [options]
 */
export async function createPreparedSceneEmbedded(scene, type, prepared, { dryRun = false } = {}) {
  if (typeof scene.createEmbeddedDocuments !== "function") {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, "Scene embedded document API is not available");
  }
  if (dryRun) {
    return previewPreparedSceneEmbeddedCreate(scene, type, prepared);
  }

  const results = await scene.createEmbeddedDocuments(type, [prepared], {
    render: true
  });
  const document = Array.isArray(results) ? (results[0] ?? null) : results;
  if (!document) {
    throw createReturnedNothingError(`${type} creation`);
  }

  return document;
}

export async function updateSceneEmbedded(
  sceneId,
  type,
  embeddedId,
  patch,
  notFoundCode,
  idField,
  { dryRun = false } = {}
) {
  const { scene, document } = getSceneEmbeddedById(sceneId, type, embeddedId, notFoundCode, idField);

  const preparedPatch = prepareSceneEmbeddedUpdateData(type, patch, document);

  const updated = await updateEmbeddedDocument({
    parent: scene,
    document,
    type,
    patch: preparedPatch,
    subject: `${type} ${embeddedId} of scene ${sceneId}`,
    details: { sceneId, [idField]: embeddedId },
    dryRun
  });
  return {
    document: dryRun ? updated : getSceneEmbeddedCollection(scene, type).get(embeddedId),
    stored: document
  };
}

export async function deleteSceneEmbedded(
  sceneId,
  type,
  embeddedId,
  notFoundCode,
  idField,
  { dryRun = false } = {}
) {
  const { scene } = getSceneEmbeddedById(sceneId, type, embeddedId, notFoundCode, idField);

  if (dryRun) {
    return;
  }

  await deleteEmbeddedDocument({
    parent: scene,
    type,
    id: embeddedId,
    subject: `${type} ${embeddedId} of scene ${sceneId}`,
    details: { sceneId, [idField]: embeddedId }
  });
}

export async function cloneSceneEmbedded(
  sceneId,
  type,
  embeddedId,
  patch,
  notFoundCode,
  idField,
  { dryRun = false } = {}
) {
  const { document } = getSceneEmbeddedById(sceneId, type, embeddedId, notFoundCode, idField);

  const overrides = sanitizeEmbeddedData(canonicalizeFilePathFields(patch ?? {}, type));

  if (type === "Region") {
    assertRegionBehaviorsSuppliedAsArray(patch);
    assertRegionBehaviorsAllowed(patch?.behaviors, document);
  }

  return cloneDocument(document, overrides, { dryRun });
}

export async function buildTokenDataFromActor(actorId, overrides, scene) {
  const actor = getActorById(actorId);
  if (typeof actor.getTokenDocument !== "function") {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, "Actor.getTokenDocument is not available");
  }
  if (!scene) {
    throw createBridgeError(
      ERROR_CODES.INTERNAL_ERROR,
      "Internal error: the target scene was not passed to the token create resolution; nothing was written"
    );
  }

  const tokenDocument = await actor.getTokenDocument(overrides, { parent: scene });
  return typeof tokenDocument?.toObject === "function" ? tokenDocument.toObject() : tokenDocument;
}

/**
 * @param {Record<string, any>} data
 * @param {any} scene
 */
export async function resolveSceneTokenCreateData(data, scene) {
  const { actorId, ...fields } = data ?? {};
  let overrides = fields;
  if (fields.sort === undefined) {
    let max = -Infinity;
    for (const token of scene?.tokens ?? []) max = Math.max(max, token.sort ?? 0);
    overrides = { ...fields, sort: Math.max(max + 1, 0) };
  }
  return actorId ? buildTokenDataFromActor(actorId, overrides, scene) : overrides;
}

/**
 * @param {any} scene
 * @param {Record<string, any>} data
 * @param {{ center?: boolean, snap?: boolean } | undefined} placement
 */
export function placeTokenData(scene, data, placement) {
  if (!placement?.center && !placement?.snap) return data;
  const token = previewPreparedSceneEmbeddedCreate(scene, "Token", data);
  const { x, y, elevation, width, height, shape } = token._source;
  let position = { x, y, elevation, width, height, shape };
  if (placement.center) {
    const pivot = token.getCenterPoint({ x: 0, y: 0, elevation: 0, width, height, shape });
    position = { ...position, x: x - pivot.x, y: y - pivot.y };
  }
  if (placement.snap) {
    const snapped = token.getSnappedPosition(position);
    position = { ...position, x: snapped.x, y: snapped.y };
  }
  return { ...data, x: Math.round(position.x), y: Math.round(position.y) };
}
