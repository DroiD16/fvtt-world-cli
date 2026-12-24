import { ERROR_CODES } from "../generated/protocol.js";
import { createBridgeError } from "./errors.js";

import {
  getActorsCollection,
  getCardsCollection,
  getCombatsCollection,
  getItemsCollection,
  getJournalsCollection,
  getMacrosCollection,
  getMessagesCollection,
  getPlaylistsCollection,
  getScenesCollection,
  getTablesCollection
} from "./game-collections.js";

export function createReturnedNothingError(subject) {
  return createBridgeError(
    ERROR_CODES.INTERNAL_ERROR,
    `${subject} returned no document: Foundry created nothing and gave no reason. One possible cause is a ` +
      "preCreate hook of Foundry core, the game system or a module that refused the document; another is a " +
      "payload that failed a client-side check Foundry reports only as a notification in the GM browser. " +
      "The GM browser's notifications and console show the cause; re-read the parent before deciding whether " +
      "to resend, change the payload, or make the change from the Foundry UI",
    { reason: "create_returned_nothing" }
  );
}

export function getCreateResult(results, subject) {
  const document = Array.isArray(results) ? (results[0] ?? null) : results;
  if (!document) {
    throw createReturnedNothingError(subject);
  }

  return document;
}

export const WORLD_DOCUMENT_COLLECTIONS = Object.freeze({
  Item: getItemsCollection,
  Actor: getActorsCollection,
  JournalEntry: getJournalsCollection,
  Macro: getMacrosCollection,
  Scene: getScenesCollection,
  Playlist: getPlaylistsCollection,
  ChatMessage: getMessagesCollection,
  RollTable: getTablesCollection,

  Combat: getCombatsCollection,

  Cards: getCardsCollection
});

export function resolveWorldDocumentClass(type) {
  return WORLD_DOCUMENT_COLLECTIONS[type]().documentClass ?? globalThis[type];
}

export async function createWorldDocument(type, data, { keepId = false } = {}) {
  const DocumentClass = resolveWorldDocumentClass(type);
  if (!DocumentClass?.create) {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, `Foundry ${type} document class is not available`);
  }

  const document = await DocumentClass.create(data, { render: true, ...(keepId ? { keepId } : {}) });
  if (!document) {
    throw createReturnedNothingError(`${type}.create`);
  }

  return document;
}

export async function updateWorldDocumentMany(type, entries, { diff = true } = {}) {
  const DocumentClass = resolveWorldDocumentClass(type);
  if (typeof DocumentClass?.updateDocuments !== "function") {
    throw createBridgeError(
      ERROR_CODES.BRIDGE_NOT_READY,
      `Foundry ${type} batch update API is not available`
    );
  }
  return DocumentClass.updateDocuments(entries, { diff, render: true });
}

export async function deleteWorldDocumentMany(type, ids) {
  const DocumentClass = resolveWorldDocumentClass(type);
  if (typeof DocumentClass?.deleteDocuments !== "function") {
    throw createBridgeError(
      ERROR_CODES.BRIDGE_NOT_READY,
      `Foundry ${type} batch delete API is not available`
    );
  }
  return DocumentClass.deleteDocuments(ids, { render: true });
}

/**
 * @param {any} parent
 * @param {"create" | "update" | "delete"} verb
 */
export function assertEmbeddedApi(parent, verb) {
  if (typeof parent?.[`${verb}EmbeddedDocuments`] !== "function") {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, `Embedded document ${verb} API is not available`);
  }
}

export async function createEmbeddedMany(parent, type, payloads) {
  assertEmbeddedApi(parent, "create");
  return parent.createEmbeddedDocuments(type, payloads, { keepId: true, render: true });
}

export async function updateEmbeddedMany(parent, type, entries) {
  assertEmbeddedApi(parent, "update");
  return parent.updateEmbeddedDocuments(type, entries, { diff: true, render: true });
}

export async function deleteEmbeddedMany(parent, type, ids) {
  assertEmbeddedApi(parent, "delete");
  return parent.deleteEmbeddedDocuments(type, ids, { render: true });
}

/** @param {"Item"|"Actor"|"JournalEntry"} type */
export function getWorldDocumentCollection(type) {
  return WORLD_DOCUMENT_COLLECTIONS[type]?.() ?? null;
}

/** @param {"Item"|"Actor"|"JournalEntry"|"Macro"} type */
export function getWorldDocumentClass(type) {
  return (WORLD_DOCUMENT_COLLECTIONS[type] ? resolveWorldDocumentClass(type) : null) ?? null;
}

export async function createWorldItem(data) {
  return createWorldDocument("Item", data);
}

export async function createMacro(data) {
  return createWorldDocument("Macro", data);
}

export async function createJournalEntry(data) {
  return createWorldDocument("JournalEntry", data);
}

export async function createScene(data) {
  return createWorldDocument("Scene", data);
}

export async function deleteDocument(document) {
  if (typeof document?.delete !== "function") {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, "Foundry document delete API is not available");
  }

  return document.delete({ render: true });
}

export async function cloneDocument(document, patch = {}, { dryRun = false } = {}) {
  if (typeof document?.clone !== "function") {
    throw createBridgeError(ERROR_CODES.BRIDGE_NOT_READY, "Foundry document clone API is not available");
  }

  const addSource = document.schema?.has?.("_stats") === true;

  if (dryRun) {
    const preview = await document.clone(patch ?? {}, { save: false, addSource });
    if (!preview) {
      throw createBridgeError(ERROR_CODES.INTERNAL_ERROR, "Document clone returned no preview");
    }
    return preview;
  }

  const result = await document.clone(patch, { save: true, render: true, addSource });
  const clone = Array.isArray(result) ? (result[0] ?? null) : result;
  if (!clone) {
    throw createReturnedNothingError("Document clone");
  }

  return clone;
}

/**
 * @param {any} document
 * @param {Record<string, any>} [patch]
 * @returns {Promise<void>}
 */
export async function assertClonePatchValid(document, patch = {}) {
  await computeDocumentUpdateDiff(document, patch ?? {});
}

/**
 * @param {Record<string, any> | null | undefined} patch
 * @returns {Record<string, any>}
 */
function expandLikeClient(patch) {
  return /** @type {any} */ (globalThis).foundry.utils.expandObject(patch ?? {});
}

export async function previewDocumentUpdate(document, patch = {}) {
  if (typeof document?.clone !== "function" || typeof document?.updateSource !== "function") {
    throw createBridgeError(
      ERROR_CODES.BRIDGE_NOT_READY,
      "Foundry document construction API is not available"
    );
  }

  const preview = await document.clone({}, { keepId: true, save: false });
  if (!preview || typeof preview.updateSource !== "function") {
    throw createBridgeError(ERROR_CODES.INTERNAL_ERROR, "Document clone returned no update preview");
  }

  preview.updateSource(expandLikeClient(patch));
  return preview;
}

/**
 * @param {any} document
 * @param {Record<string, any>} [patch]
 * @returns {Promise<Record<string, any>>}
 */
export async function computeDocumentUpdateDiff(document, patch = {}) {
  if (typeof document?.clone !== "function" || typeof document?.updateSource !== "function") {
    throw createBridgeError(
      ERROR_CODES.BRIDGE_NOT_READY,
      "Foundry document construction API is not available"
    );
  }
  const probe = await document.clone({}, { keepId: true, save: false });
  if (!probe || typeof probe.updateSource !== "function") {
    throw createBridgeError(ERROR_CODES.INTERNAL_ERROR, "Document clone returned no update probe");
  }
  const diff = probe.updateSource(expandLikeClient(patch), {
    dryRun: true,
    fallback: false,
    clean: { partial: true }
  });
  return diff && typeof diff === "object" ? diff : {};
}

export function previewDocumentCreate(DocumentClass, data, { parent = null } = {}) {
  if (typeof DocumentClass !== "function") {
    throw createBridgeError(
      ERROR_CODES.BRIDGE_NOT_READY,
      "Foundry document construction API is not available"
    );
  }

  const preview = new DocumentClass(data ?? {}, { parent, strict: true });
  if (!preview) {
    throw createBridgeError(ERROR_CODES.INTERNAL_ERROR, "Document construction returned no create preview");
  }

  return preview;
}

export function previewWorldItemCreate(data) {
  return previewDocumentCreate(resolveWorldDocumentClass("Item"), data);
}

export function previewWorldActorCreate(data) {
  return previewDocumentCreate(resolveWorldDocumentClass("Actor"), data);
}

export function previewJournalEntryCreate(data) {
  return previewDocumentCreate(resolveWorldDocumentClass("JournalEntry"), data);
}

export function previewMacroCreate(data) {
  return previewDocumentCreate(resolveWorldDocumentClass("Macro"), data);
}

export function previewSceneCreate(data) {
  return previewDocumentCreate(resolveWorldDocumentClass("Scene"), data);
}

export function resolveEmbeddedDocumentClass(collection, documentName) {
  return collection?.documentClass ?? globalThis.CONFIG?.[documentName]?.documentClass;
}

export async function createActor(data) {
  return createWorldDocument("Actor", data);
}
