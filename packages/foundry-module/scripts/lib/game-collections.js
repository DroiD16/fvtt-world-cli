import { ERROR_CODES } from "../generated/protocol.js";
import { createBridgeError } from "./errors.js";
import { getGame } from "./validators.js";

export { getGame };

export function getScenesCollection() {
  const game = getGame();
  return game.scenes ?? [];
}

export function getItemsCollection() {
  const game = getGame();
  return game.items ?? [];
}

export function getJournalsCollection() {
  const game = getGame();
  return game.journal ?? [];
}

export function getActorsCollection() {
  const game = getGame();
  return game.actors ?? [];
}

export function getMacrosCollection() {
  const game = getGame();
  return game.macros ?? [];
}

export function getPlaylistsCollection() {
  const game = getGame();
  return game.playlists ?? [];
}

export function getMessagesCollection() {
  const game = getGame();
  return game.messages ?? [];
}

export function getTablesCollection() {
  const game = getGame();
  return game.tables ?? [];
}

export function getFoldersCollection() {
  const game = getGame();
  return game.folders ?? [];
}

export function getUsersCollection() {
  const game = getGame();
  return game.users ?? [];
}

export function getCombatsCollection() {
  const game = getGame();
  return game.combats ?? [];
}

export function getCardsCollection() {
  const game = getGame();
  return game.cards ?? [];
}

function getById(collection, id, code, label, family, detailKey) {
  const document = collection.get?.(id) ?? null;
  if (!document) {
    throw createBridgeError(code, `${label} ${id} was not found; use ${family}.list to find valid ids`, {
      [detailKey]: id
    });
  }
  return document;
}

export function getSceneById(sceneId) {
  return getById(getScenesCollection(), sceneId, ERROR_CODES.SCENE_NOT_FOUND, "Scene", "scene", "sceneId");
}

export function getItemById(itemId) {
  return getById(getItemsCollection(), itemId, ERROR_CODES.ITEM_NOT_FOUND, "Item", "item", "itemId");
}

export function getJournalById(journalId) {
  return getById(
    getJournalsCollection(),
    journalId,
    ERROR_CODES.JOURNAL_NOT_FOUND,
    "Journal",
    "journal",
    "journalId"
  );
}

export function getMacroById(macroId) {
  return getById(getMacrosCollection(), macroId, ERROR_CODES.MACRO_NOT_FOUND, "Macro", "macro", "macroId");
}

export function getActorById(actorId) {
  return getById(getActorsCollection(), actorId, ERROR_CODES.ACTOR_NOT_FOUND, "Actor", "actor", "actorId");
}

export function getUserById(userId) {
  return getById(getUsersCollection(), userId, ERROR_CODES.USER_NOT_FOUND, "User", "user", "userId");
}
