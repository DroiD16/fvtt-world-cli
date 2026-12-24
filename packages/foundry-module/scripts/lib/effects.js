import { ERROR_CODES } from "../generated/protocol.js";
import { createBridgeError } from "./errors.js";
import { deleteEmbeddedDocument, updateEmbeddedDocument } from "./write-confirmation.js";

import { omitFields, sanitizeEffectCreateData, sanitizeEffectData } from "./sanitize.js";
import {
  assertEmbeddedApi,
  cloneDocument,
  getCreateResult,
  previewDocumentCreate,
  resolveEmbeddedDocumentClass
} from "./world-docs.js";

function coerceEffectTransferForParent(parent, prepared) {
  if (parent?.documentName === "Actor") {
    return { ...omitFields(prepared, EFFECT_TRANSFER_FIELD), transfer: false };
  }
  return prepared;
}

const EFFECT_TRANSFER_FIELD = Object.freeze(new Set(["transfer"]));

/**
 * @param {any} parent
 * @param {Record<string, any>} data
 */
export function prepareEmbeddedEffectCreateData(parent, data) {
  return coerceEffectTransferForParent(parent, sanitizeEffectCreateData(data));
}

/**
 * @param {any} parent
 * @param {Record<string, any>} patch
 */
export function prepareEmbeddedEffectUpdateData(parent, patch) {
  return coerceEffectTransferForParent(parent, sanitizeEffectData(patch ?? {}));
}

/** @param {any} parent */
export function getEmbeddedEffectCollection(parent) {
  return parent?.effects ?? null;
}

/** @param {any} parent */
export function getEmbeddedEffectDocumentClass(parent) {
  return resolveEmbeddedDocumentClass(parent?.effects, "ActiveEffect") ?? null;
}

/**
 * @param {any} parent
 * @param {Record<string, any>} preparedData
 */
export function previewPreparedEmbeddedEffectCreate(parent, preparedData) {
  return previewDocumentCreate(resolveEmbeddedDocumentClass(parent?.effects, "ActiveEffect"), preparedData, {
    parent
  });
}

export function getEmbeddedEffect(parent, effectId, details = {}) {
  const effect = parent.effects?.get?.(effectId) ?? null;
  if (!effect) {
    throw createBridgeError(
      ERROR_CODES.EFFECT_NOT_FOUND,
      `Effect ${effectId} was not found; use the matching embedded effect list command (actor.effect.list, actor.item.effect.list, scene.token.effect.list, or scene.token.item.effect.list) to find valid ids`,
      {
        ...details,
        effectId
      }
    );
  }

  return effect;
}

export async function createEmbeddedEffect(parent, data, { dryRun = false } = {}) {
  assertEmbeddedApi(parent, "create");
  const prepared = prepareEmbeddedEffectCreateData(parent, data);
  if (dryRun) {
    return previewPreparedEmbeddedEffectCreate(parent, prepared);
  }

  const results = await parent.createEmbeddedDocuments("ActiveEffect", [prepared], { render: true });
  return getCreateResult(results, "Embedded effect creation");
}

function effectSubject(parent, effectId) {
  return `Active effect ${effectId} of ${parent.documentName ?? "document"} ${parent.id}`;
}

export async function updateEmbeddedEffect(parent, effectId, patch, details = {}, { dryRun = false } = {}) {
  assertEmbeddedApi(parent, "update");
  const updated = await updateEmbeddedDocument({
    parent,
    document: getEmbeddedEffect(parent, effectId, details),
    type: "ActiveEffect",
    patch: prepareEmbeddedEffectUpdateData(parent, patch),
    subject: effectSubject(parent, effectId),
    details: { ...details, effectId },
    dryRun
  });
  return dryRun ? updated : getEmbeddedEffect(parent, effectId, details);
}

export async function deleteEmbeddedEffect(parent, effectId, details = {}, { dryRun = false } = {}) {
  assertEmbeddedApi(parent, "delete");
  getEmbeddedEffect(parent, effectId, details);
  if (dryRun) return;

  await deleteEmbeddedDocument({
    parent,
    type: "ActiveEffect",
    id: effectId,
    subject: effectSubject(parent, effectId),
    details: { ...details, effectId }
  });
}

export async function cloneEmbeddedEffect(
  parent,
  effectId,
  patch = {},
  details = {},
  { dryRun = false } = {}
) {
  const effect = getEmbeddedEffect(parent, effectId, details);
  return cloneDocument(effect, prepareEmbeddedEffectUpdateData(parent, patch), { dryRun });
}
