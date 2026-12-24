import { ERROR_CODES } from "../generated/protocol.js";
import { createBridgeError } from "./errors.js";
import { canonicalizeFilePathFields } from "./file-access.js";
import { deleteEmbeddedDocument, updateEmbeddedDocument } from "./write-confirmation.js";

import { getActorById, getItemsCollection } from "./game-collections.js";
import { sanitizeEmbeddedItemData, stripProtectedMeta } from "./sanitize.js";
import {
  assertEmbeddedApi,
  cloneDocument,
  getCreateResult,
  previewDocumentCreate,
  resolveEmbeddedDocumentClass
} from "./world-docs.js";
import { getCompendiumDocument, getCompendiumPack } from "./compendium.js";
import { getSceneEmbeddedById } from "./scene-embedded.js";

export function getEmbeddedItem(actor, itemId, details = {}) {
  const item = actor.items?.get?.(itemId) ?? null;
  if (!item) {
    throw createBridgeError(
      ERROR_CODES.ITEM_NOT_FOUND,
      `Item ${itemId} was not found; use actor.item.list or scene.token.item.list to find valid ids`,
      {
        ...details,
        itemId
      }
    );
  }

  return item;
}

export async function createEmbeddedItem(actor, data, { dryRun = false } = {}) {
  assertEmbeddedApi(actor, "create");
  const prepared = prepareEmbeddedItemCreateData(data);
  if (dryRun) {
    return previewPreparedEmbeddedItemCreate(actor, prepared);
  }

  const results = await actor.createEmbeddedDocuments("Item", [prepared], { render: true });
  return getCreateResult(results, "Embedded item creation");
}

export async function importActorItemFromCompendium(
  actor,
  packId,
  entryId,
  updateData = {},
  { dryRun = false } = {}
) {
  const pack = getCompendiumPack(packId);
  if (pack.documentName !== "Item") {
    throw createBridgeError(
      ERROR_CODES.INVALID_PARAMS,
      `Compendium ${packId} holds ${pack.documentName} documents, not Item`,
      { pack: packId, documentName: pack.documentName }
    );
  }

  const source = await getCompendiumDocument(packId, entryId);

  const items = getItemsCollection();
  if (typeof items.fromCompendium !== "function") {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, "Item fromCompendium API is not available");
  }

  const importData = items.fromCompendium(source, { keepId: false, clearFolder: true, clearOwnership: true });

  const safeUpdate = stripProtectedMeta(updateData);
  const mergeObject = globalThis.foundry?.utils?.mergeObject;
  const merged =
    typeof mergeObject === "function"
      ? mergeObject(importData, safeUpdate, {
          inplace: false,
          insertKeys: true,
          insertValues: true
        })
      : { ...importData, ...safeUpdate };

  return createEmbeddedItem(actor, merged, { dryRun });
}

export async function updateEmbeddedItem(actor, itemId, patch, details = {}, { dryRun = false } = {}) {
  assertEmbeddedApi(actor, "update");
  const updated = await updateEmbeddedDocument({
    parent: actor,
    document: getEmbeddedItem(actor, itemId, details),
    type: "Item",
    patch: prepareEmbeddedItemUpdateData(patch),
    subject: `Item ${itemId} of actor ${actor.id}`,
    details: { ...details, itemId },
    dryRun
  });
  return dryRun ? updated : getEmbeddedItem(actor, itemId, details);
}

export async function deleteEmbeddedItem(actor, itemId, details = {}, { dryRun = false } = {}) {
  assertEmbeddedApi(actor, "delete");
  getEmbeddedItem(actor, itemId, details);
  if (dryRun) return;

  await deleteEmbeddedDocument({
    parent: actor,
    type: "Item",
    id: itemId,
    subject: `Item ${itemId} of actor ${actor.id}`,
    details: { ...details, itemId }
  });
}

export async function cloneEmbeddedItem(actor, itemId, patch = {}, details = {}, { dryRun = false } = {}) {
  return cloneDocument(getEmbeddedItem(actor, itemId, details), prepareEmbeddedItemUpdateData(patch), {
    dryRun
  });
}

export function getActorItemById(actorId, itemId) {
  return getEmbeddedItem(getActorById(actorId), itemId, { actorId });
}

/** @param {Record<string, any>} data */
export function prepareEmbeddedItemCreateData(data) {
  const prepared = sanitizeEmbeddedItemData(canonicalizeFilePathFields(data, "Item"));
  const effects = prepared?.effects;
  if (!Array.isArray(effects)) return prepared;
  const firstIndexById = new Map();
  effects.forEach((effect, index) => {
    const id = effect?._id;
    if (id == null) return;
    if (firstIndexById.has(id)) {
      throw createBridgeError(
        ERROR_CODES.INVALID_PARAMS,
        `effects ${firstIndexById.get(id)} and ${index} of the item both carry _id ${JSON.stringify(id)}. ` +
          `Foundry keeps only one of two sibling effects with the same _id and drops the other without an ` +
          `error. Give each effect its own _id, or leave _id out so Foundry assigns one. Nothing was written`,
        { field: "effects", duplicateEntryId: id, indexes: [firstIndexById.get(id), index] }
      );
    }
    firstIndexById.set(id, index);
  });
  return prepared;
}

/** @param {Record<string, any>} patch */
export function prepareEmbeddedItemUpdateData(patch) {
  return canonicalizeFilePathFields(patch, "Item");
}

/**
 * @param {any} parent
 * @param {Record<string, any>} preparedData
 */
export function previewPreparedEmbeddedItemCreate(parent, preparedData) {
  return previewDocumentCreate(resolveEmbeddedDocumentClass(parent?.items, "Item"), preparedData, { parent });
}

export function getSceneTokenActor(sceneId, tokenId) {
  const { document: token } = getSceneEmbeddedById(
    sceneId,
    "Token",
    tokenId,
    ERROR_CODES.TOKEN_NOT_FOUND,
    "tokenId"
  );

  const actor = token.actor ?? null;
  if (!actor) {
    throw createBridgeError(ERROR_CODES.ACTOR_NOT_FOUND, `Token ${tokenId} has no actor`, {
      sceneId,
      tokenId
    });
  }

  return { token, actor, actorLink: Boolean(token.actorLink) };
}
