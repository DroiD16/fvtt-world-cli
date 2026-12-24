import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { text } from "node:stream/consumers";

import { UPLOAD_SIZE_LIMIT_MAX_BYTES } from "@fvtt-world-cli/protocol";
import { CommanderError, InvalidArgumentError } from "commander";

import type { CliDependencies } from "./deps.js";
import { LocalPayloadTooLargeError } from "./errors.js";
import { parseJsonObject, parseJsonObjectArray, parseSettingItems } from "./parse.js";

function readLocalFileAsBase64(path: string, uploadLimitBytes: number) {
  let actualBytes: number | undefined;
  try {
    actualBytes = statSync(path).size;
  } catch {
    actualBytes = undefined;
  }
  if (typeof actualBytes === "number" && actualBytes > uploadLimitBytes) {
    throw new LocalPayloadTooLargeError(
      `Upload payload for ${path} is ${actualBytes} bytes but the effective upload limit is ${uploadLimitBytes} bytes; raise uploadLimitBytes in the daemon config (max ${UPLOAD_SIZE_LIMIT_MAX_BYTES} bytes) and restart the daemon, or shrink the asset`,
      {
        path,
        limitBytes: uploadLimitBytes,
        actualBytes
      }
    );
  }

  try {
    return readFileSync(path).toString("base64");
  } catch (error) {
    throw new CommanderError(
      1,
      "fvtt-world-cli.localFileReadError",
      `Failed to read local file ${path}: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

export function stringField<K extends string>(key: K, value: string | undefined) {
  return value !== undefined ? ({ [key]: value } as Record<K, string>) : {};
}

export function truthyStringField<K extends string>(key: K, value: string | undefined) {
  return value ? ({ [key]: value } as Record<K, string>) : {};
}

export function numberField<K extends string>(key: K, value: number | undefined) {
  return typeof value === "number" ? ({ [key]: value } as Record<K, number>) : {};
}

export function booleanField<K extends string>(key: K, value: boolean | undefined) {
  return typeof value === "boolean" ? ({ [key]: value } as Record<K, boolean>) : {};
}

export function folderField(options: { folder?: string; clearFolder?: boolean }) {
  return options.clearFolder ? { folder: null } : options.folder ? { folder: options.folder } : {};
}

export function colorField(options: { color?: string; clearColor?: boolean }) {
  return options.clearColor ? { color: null } : options.color ? { color: options.color } : {};
}

export function jsonObjectField<K extends string>(key: K, value: string | undefined, label: string) {
  return value ? ({ [key]: parseJsonObject(value, label) } as Record<K, Record<string, unknown>>) : {};
}

export function jsonArrayField<K extends string>(key: K, value: string | undefined, label: string) {
  return value ? ({ [key]: parseJsonObjectArray(value, label) } as Record<K, Record<string, unknown>[]>) : {};
}

export function optionalJsonObject(
  value: string | undefined,
  label: string
): Record<string, unknown> | undefined {
  return value ? parseJsonObject(value, label) : undefined;
}

export function optionalPatch(patch: Record<string, unknown>) {
  return Object.keys(patch).length > 0 ? { patch } : {};
}

export function assertNonEmptyPatch(patch: Record<string, unknown>) {
  if (Object.keys(patch).length === 0) {
    throw new InvalidArgumentError("No fields to update; pass at least one field flag");
  }

  return patch;
}

function updatePatch(fields: Record<string, unknown>, options: { patchJson?: string }) {
  return {
    patch: assertNonEmptyPatch({ ...fields, ...optionalJsonObject(options.patchJson, "--patch-json") })
  };
}

function clonePatch(fields: Record<string, unknown>, options: { patchJson?: string }) {
  return optionalPatch({ ...fields, ...optionalJsonObject(options.patchJson, "--patch-json") });
}

export interface WorldEntityFieldOptions {
  name?: string;
  img?: string;
  folder?: string;
  clearFolder?: boolean;
  sort?: number;
  systemJson?: string;
}

function buildWorldEntityFields(options: WorldEntityFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...stringField("img", options.img),
    ...folderField(options),
    ...numberField("sort", options.sort),
    ...jsonObjectField("system", options.systemJson, "--system-json")
  };
}

interface CreateWorldEntityOptions extends WorldEntityFieldOptions {
  name: string;
  type: string;
  dataJson?: string;
  include?: string[];
}

interface ItemPatchOptions extends WorldEntityFieldOptions {
  itemId: string;
  patchJson?: string;
  include?: string[];
}

export function createItemCreateParams(options: CreateWorldEntityOptions) {
  return {
    data: {
      name: options.name,
      type: options.type,
      ...buildWorldEntityFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    },
    ...(options.include ? { include: options.include } : {})
  };
}

export function createItemUpdateParams(options: ItemPatchOptions) {
  return {
    itemId: options.itemId,
    ...updatePatch(buildWorldEntityFields(options), options),
    ...(options.include ? { include: options.include } : {})
  };
}

export function createItemCloneParams(options: ItemPatchOptions) {
  return { itemId: options.itemId, ...clonePatch(buildWorldEntityFields(options), options) };
}

export interface SceneFieldOptions {
  name?: string;
  folder?: string;
  clearFolder?: boolean;
  active?: boolean;
  navigation?: boolean;
  navOrder?: number;
  width?: number;
  height?: number;
  gridJson?: string;
  backgroundJson?: string;
  tokenVision?: boolean;
  weather?: string;
  padding?: number;
  shiftX?: number;
  shiftY?: number;
  navName?: string;
  thumb?: string;
  foreground?: string;
  foregroundElevation?: number;
  sort?: number;
  initialLevel?: string;
  playlist?: string;
  playlistSound?: string;
  journal?: string;
  journalEntryPage?: string;
  environmentJson?: string;
  fogJson?: string;
  initialJson?: string;
  transitionJson?: string;
}

function buildScenePatch(options: SceneFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...folderField(options),
    ...booleanField("active", options.active),
    ...booleanField("navigation", options.navigation),
    ...numberField("navOrder", options.navOrder),
    ...numberField("width", options.width),
    ...numberField("height", options.height),
    ...jsonObjectField("grid", options.gridJson, "--grid-json"),
    ...jsonObjectField("background", options.backgroundJson, "--background-json"),

    ...booleanField("tokenVision", options.tokenVision),
    ...truthyStringField("weather", options.weather),
    ...numberField("padding", options.padding),
    ...numberField("shiftX", options.shiftX),
    ...numberField("shiftY", options.shiftY),
    ...truthyStringField("navName", options.navName),
    ...truthyStringField("thumb", options.thumb),
    ...truthyStringField("foreground", options.foreground),
    ...numberField("foregroundElevation", options.foregroundElevation),
    ...numberField("sort", options.sort),
    ...truthyStringField("initialLevel", options.initialLevel),
    ...truthyStringField("playlist", options.playlist),
    ...truthyStringField("playlistSound", options.playlistSound),
    ...truthyStringField("journal", options.journal),
    ...truthyStringField("journalEntryPage", options.journalEntryPage),
    ...jsonObjectField("environment", options.environmentJson, "--environment-json"),
    ...jsonObjectField("fog", options.fogJson, "--fog-json"),
    ...jsonObjectField("initial", options.initialJson, "--initial-json"),
    ...jsonObjectField("transition", options.transitionJson, "--transition-json")
  };
}

export function createSceneUpdateParams(
  options: SceneFieldOptions & { sceneId: string; patchJson?: string }
) {
  return {
    sceneId: options.sceneId,
    ...updatePatch(buildScenePatch(options), options)
  };
}

export function createSceneCreateParams(options: SceneFieldOptions & { name: string; dataJson?: string }) {
  return {
    data: {
      name: options.name,
      ...buildScenePatch(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createSceneCloneParams(options: SceneFieldOptions & { sceneId: string; patchJson?: string }) {
  return {
    sceneId: options.sceneId,
    ...clonePatch(buildScenePatch(options), options)
  };
}

export interface JournalFieldOptions {
  name?: string;
  folder?: string;
  clearFolder?: boolean;
  sort?: number;
  pagesJson?: string;
}

function buildJournalFields(options: JournalFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...folderField(options),
    ...numberField("sort", options.sort),
    ...jsonArrayField("pages", options.pagesJson, "--pages-json")
  };
}

export function createJournalCloneParams(
  options: Omit<JournalFieldOptions, "pagesJson"> & { journalId: string; patchJson?: string }
) {
  return { journalId: options.journalId, ...clonePatch(buildJournalFields(options), options) };
}

export async function resolveMacroCommandBody(
  options: { command?: string; commandFile?: string; commandStdin?: boolean },
  dependencies: CliDependencies
): Promise<string | undefined> {
  if (options.commandFile !== undefined) {
    try {
      return readFileSync(resolve(options.commandFile), "utf8");
    } catch (error) {
      throw new CommanderError(
        1,
        "fvtt-world-cli.commandFileReadError",
        `Failed to read --command-file ${options.commandFile}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
  if (options.commandStdin) {
    if (dependencies.stdin.isTTY) {
      throw new CommanderError(
        1,
        "fvtt-world-cli.macroCommandNoStdin",
        "--command-stdin requires the macro body piped on stdin; refusing to read from an interactive terminal."
      );
    }

    return await text(dependencies.stdin);
  }
  return options.command;
}

export interface MacroFieldOptions {
  name?: string;
  type?: string;
  command?: string;
  img?: string;
  folder?: string;
  clearFolder?: boolean;
  scope?: string;
}

function buildMacroFields(options: MacroFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...stringField("type", options.type),
    ...stringField("command", options.command),
    ...stringField("img", options.img),
    ...folderField(options),
    ...stringField("scope", options.scope)
  };
}

export function createMacroCreateParams(options: MacroFieldOptions & { name: string; dataJson?: string }) {
  return {
    data: {
      ...buildMacroFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

interface CreateChatOptions {
  content?: string;
  whisper?: string[];
  roll?: string;
  flavor?: string;
  blind?: boolean;
  style?: number;
  sound?: string;
  speakerJson?: string;
  alias?: string;
}

export function createChatCreateParams(options: CreateChatOptions) {
  const speaker: Record<string, unknown> = {
    ...(optionalJsonObject(options.speakerJson, "--speaker-json") ?? {})
  };
  if (options.alias) {
    speaker.alias = options.alias;
  }
  const data: Record<string, unknown> = {
    ...stringField("content", options.content),
    ...(options.whisper ? { whisper: options.whisper } : {}),
    ...booleanField("blind", options.blind),
    ...numberField("style", options.style),
    ...stringField("flavor", options.flavor),
    ...truthyStringField("sound", options.sound),
    ...(Object.keys(speaker).length > 0 ? { speaker } : {})
  };
  return {
    data,

    ...(options.roll ? { roll: { formula: options.roll } } : {})
  };
}

export function createMacroUpdateParams(
  options: MacroFieldOptions & { macroId: string; patchJson?: string }
) {
  return { macroId: options.macroId, ...updatePatch(buildMacroFields(options), options) };
}

export function createMacroCloneParams(options: MacroFieldOptions & { macroId: string; patchJson?: string }) {
  return { macroId: options.macroId, ...clonePatch(buildMacroFields(options), options) };
}

export interface PlaylistFieldOptions {
  name?: string;
  description?: string;
  mode?: number;
  playing?: boolean;
  fade?: number;
  channel?: string;
  sorting?: string;
  seed?: number;
  folder?: string;
  clearFolder?: boolean;
  sort?: number;
}

function buildPlaylistFields(options: PlaylistFieldOptions) {
  return {
    ...stringField("description", options.description),
    ...numberField("mode", options.mode),
    ...booleanField("playing", options.playing),
    ...numberField("fade", options.fade),
    ...stringField("channel", options.channel),
    ...stringField("sorting", options.sorting),
    ...numberField("seed", options.seed),
    ...folderField(options),
    ...numberField("sort", options.sort)
  };
}

export function createPlaylistCreateParams(
  options: PlaylistFieldOptions & { name: string; soundsJson?: string; dataJson?: string }
) {
  const sounds = options.soundsJson ? parseJsonObjectArray(options.soundsJson, "--sounds-json") : undefined;
  return {
    data: {
      name: options.name,
      ...buildPlaylistFields(options),
      ...(sounds ? { sounds } : {}),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createPlaylistUpdateParams(
  options: PlaylistFieldOptions & { playlistId: string; patchJson?: string }
) {
  return {
    playlistId: options.playlistId,
    ...updatePatch({ ...stringField("name", options.name), ...buildPlaylistFields(options) }, options)
  };
}

export function createPlaylistCloneParams(
  options: PlaylistFieldOptions & { playlistId: string; patchJson?: string }
) {
  return {
    playlistId: options.playlistId,
    ...clonePatch({ ...stringField("name", options.name), ...buildPlaylistFields(options) }, options)
  };
}

export interface PlaylistSoundFieldOptions {
  name?: string;
  description?: string;
  path?: string;
  channel?: string;
  playing?: boolean;
  pausedTime?: number;
  repeat?: boolean;
  volume?: number;
  fade?: number;
  sort?: number;
}

function buildPlaylistSoundFields(options: PlaylistSoundFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...stringField("description", options.description),
    ...stringField("channel", options.channel),
    ...booleanField("playing", options.playing),
    ...numberField("pausedTime", options.pausedTime),
    ...booleanField("repeat", options.repeat),
    ...numberField("volume", options.volume),
    ...numberField("fade", options.fade),
    ...numberField("sort", options.sort)
  };
}

export function createPlaylistSoundCreateParams(
  options: PlaylistSoundFieldOptions & { playlistId: string; path: string; dataJson?: string }
) {
  return {
    playlistId: options.playlistId,
    data: {
      path: options.path,
      ...buildPlaylistSoundFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createPlaylistSoundUpdateParams(
  options: PlaylistSoundFieldOptions & { playlistId: string; soundId: string; patchJson?: string }
) {
  return {
    playlistId: options.playlistId,
    soundId: options.soundId,
    ...updatePatch({ ...stringField("path", options.path), ...buildPlaylistSoundFields(options) }, options)
  };
}

export function createPlaylistSoundCloneParams(
  options: PlaylistSoundFieldOptions & { playlistId: string; soundId: string; patchJson?: string }
) {
  return {
    playlistId: options.playlistId,
    soundId: options.soundId,
    ...clonePatch({ ...stringField("path", options.path), ...buildPlaylistSoundFields(options) }, options)
  };
}

export interface JournalCategoryFieldOptions {
  name?: string;
  sort?: number;
}

function buildJournalCategoryFields(options: JournalCategoryFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...numberField("sort", options.sort)
  };
}

export function createJournalCategoryCreateParams(
  options: JournalCategoryFieldOptions & { journalId: string; name: string; dataJson?: string }
) {
  return {
    journalId: options.journalId,
    data: {
      ...buildJournalCategoryFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createJournalCategoryUpdateParams(
  options: JournalCategoryFieldOptions & { journalId: string; categoryId: string; patchJson?: string }
) {
  return {
    journalId: options.journalId,
    categoryId: options.categoryId,
    ...updatePatch(buildJournalCategoryFields(options), options)
  };
}

export interface JournalPageFieldOptions {
  name?: string;
  type?: string;
  sort?: number;
  category?: string;
  clearCategory?: boolean;
  src?: string;
}

function buildJournalPageFields(options: JournalPageFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...stringField("type", options.type),
    ...numberField("sort", options.sort),
    ...(options.clearCategory ? { category: null } : stringField("category", options.category)),
    ...stringField("src", options.src)
  };
}

export function createJournalPageCreateParams(
  options: JournalPageFieldOptions & { journalId: string; name: string; type: string; dataJson?: string }
) {
  return {
    journalId: options.journalId,
    data: {
      ...buildJournalPageFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createJournalPageUpdateParams(
  options: JournalPageFieldOptions & { journalId: string; pageId: string; patchJson?: string }
) {
  return {
    journalId: options.journalId,
    pageId: options.pageId,
    ...updatePatch(buildJournalPageFields(options), options)
  };
}

export interface TableFieldOptions {
  description?: string;
  img?: string;
  clearImg?: boolean;
  formula?: string;
  replacement?: boolean;
  displayRoll?: boolean;
  folder?: string;
  clearFolder?: boolean;
  sort?: number;
}

function buildTableFields(options: TableFieldOptions) {
  return {
    ...stringField("description", options.description),
    ...(options.clearImg ? { img: null } : stringField("img", options.img)),
    ...stringField("formula", options.formula),
    ...booleanField("replacement", options.replacement),
    ...booleanField("displayRoll", options.displayRoll),
    ...folderField(options),
    ...numberField("sort", options.sort)
  };
}

export function createTableCreateParams(
  options: TableFieldOptions & { name: string; resultsJson?: string; dataJson?: string }
) {
  const results = options.resultsJson
    ? parseJsonObjectArray(options.resultsJson, "--results-json")
    : undefined;
  return {
    data: {
      name: options.name,
      ...buildTableFields(options),
      ...(results ? { results } : {}),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createTableUpdateParams(
  options: TableFieldOptions & { tableId: string; name?: string; patchJson?: string }
) {
  return {
    tableId: options.tableId,
    ...updatePatch({ ...stringField("name", options.name), ...buildTableFields(options) }, options)
  };
}

export function createTableCloneParams(
  options: TableFieldOptions & { tableId: string; name?: string; patchJson?: string }
) {
  return {
    tableId: options.tableId,
    ...clonePatch({ ...stringField("name", options.name), ...buildTableFields(options) }, options)
  };
}

export interface CardsFieldOptions {
  description?: string;
  img?: string;
  clearImg?: boolean;
  width?: number;
  height?: number;
  rotation?: number;
  displayCount?: boolean;
  folder?: string;
  clearFolder?: boolean;
  sort?: number;
  systemJson?: string;
}

function buildCardsFields(options: CardsFieldOptions) {
  return {
    ...stringField("description", options.description),
    ...(options.clearImg ? { img: null } : stringField("img", options.img)),
    ...numberField("width", options.width),
    ...numberField("height", options.height),
    ...numberField("rotation", options.rotation),
    ...booleanField("displayCount", options.displayCount),
    ...folderField(options),
    ...numberField("sort", options.sort),
    ...jsonObjectField("system", options.systemJson, "--system-json")
  };
}

export function createCardsCreateParams(
  options: CardsFieldOptions & { name: string; type: string; cardsJson?: string; dataJson?: string }
) {
  const cards = options.cardsJson ? parseJsonObjectArray(options.cardsJson, "--cards-json") : undefined;
  return {
    data: {
      name: options.name,
      type: options.type,
      ...buildCardsFields(options),
      ...(cards ? { cards } : {}),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createCardsUpdateParams(
  options: CardsFieldOptions & { cardsId: string; name?: string; patchJson?: string }
) {
  return {
    cardsId: options.cardsId,
    ...updatePatch({ ...stringField("name", options.name), ...buildCardsFields(options) }, options)
  };
}

export function createCardsCloneParams(
  options: CardsFieldOptions & { cardsId: string; name?: string; patchJson?: string }
) {
  return {
    cardsId: options.cardsId,
    ...clonePatch({ ...stringField("name", options.name), ...buildCardsFields(options) }, options)
  };
}

export interface CardFieldOptions {
  description?: string;
  suit?: string;
  value?: number;
  clearValue?: boolean;
  face?: number;
  clearFace?: boolean;
  backJson?: string;
  facesJson?: string;
  width?: number;
  height?: number;
  rotation?: number;
  sort?: number;
  systemJson?: string;
}

function buildCardFields(options: CardFieldOptions) {
  return {
    ...stringField("description", options.description),
    ...stringField("suit", options.suit),
    ...(options.clearValue ? { value: null } : numberField("value", options.value)),
    ...(options.clearFace ? { face: null } : numberField("face", options.face)),
    ...jsonObjectField("back", options.backJson, "--back-json"),
    ...(options.facesJson === undefined
      ? {}
      : { faces: parseJsonObjectArray(options.facesJson, "--faces-json") }),
    ...numberField("width", options.width),
    ...numberField("height", options.height),
    ...numberField("rotation", options.rotation),
    ...numberField("sort", options.sort),
    ...jsonObjectField("system", options.systemJson, "--system-json")
  };
}

export function createCardCreateParams(
  options: CardFieldOptions & { cardsId: string; name: string; type?: string; dataJson?: string }
) {
  return {
    cardsId: options.cardsId,
    data: {
      name: options.name,
      ...stringField("type", options.type),
      ...buildCardFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createCardUpdateParams(
  options: CardFieldOptions & { cardsId: string; cardId: string; name?: string; patchJson?: string }
) {
  return {
    cardsId: options.cardsId,
    cardId: options.cardId,
    ...updatePatch({ ...stringField("name", options.name), ...buildCardFields(options) }, options)
  };
}

export function createCardCloneParams(
  options: CardFieldOptions & { cardsId: string; cardId: string; name?: string; patchJson?: string }
) {
  return {
    cardsId: options.cardsId,
    cardId: options.cardId,
    ...clonePatch({ ...stringField("name", options.name), ...buildCardFields(options) }, options)
  };
}

export interface CombatFieldOptions {
  name?: string;
  scene?: string;
  clearScene?: boolean;
  sort?: number;
  systemJson?: string;
}

function buildCombatFields(options: CombatFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...(options.clearScene ? { scene: null } : truthyStringField("scene", options.scene)),
    ...numberField("sort", options.sort),
    ...jsonObjectField("system", options.systemJson, "--system-json")
  };
}

export function createCombatCreateParams(options: CombatFieldOptions & { type?: string; dataJson?: string }) {
  return {
    data: {
      ...buildCombatFields(options),
      ...truthyStringField("type", options.type),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createCombatUpdateParams(
  options: CombatFieldOptions & { combatId: string; patchJson?: string }
) {
  return {
    combatId: options.combatId,
    ...updatePatch(buildCombatFields(options), options)
  };
}

export interface CombatantFieldOptions {
  name?: string;
  img?: string;
  clearImg?: boolean;
  actorId?: string;
  clearActor?: boolean;
  tokenId?: string;
  clearToken?: boolean;
  sceneId?: string;
  clearScene?: boolean;
  group?: string;
  clearGroup?: boolean;
  hidden?: boolean;
  defeated?: boolean;
  roundJoined?: number;
  systemJson?: string;
}

function buildCombatantFields(options: CombatantFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...(options.clearImg ? { img: null } : stringField("img", options.img)),
    ...(options.clearActor ? { actorId: null } : truthyStringField("actorId", options.actorId)),
    ...(options.clearToken ? { tokenId: null } : truthyStringField("tokenId", options.tokenId)),
    ...(options.clearScene ? { sceneId: null } : truthyStringField("sceneId", options.sceneId)),
    ...(options.clearGroup ? { group: null } : truthyStringField("group", options.group)),
    ...booleanField("hidden", options.hidden),
    ...booleanField("defeated", options.defeated),
    ...numberField("roundJoined", options.roundJoined),
    ...jsonObjectField("system", options.systemJson, "--system-json")
  };
}

export function createCombatantCreateParams(
  options: CombatantFieldOptions & {
    combatId: string;
    type?: string;
    initiative?: number;
    dataJson?: string;
  }
) {
  return {
    combatId: options.combatId,
    data: {
      ...buildCombatantFields(options),
      ...truthyStringField("type", options.type),

      ...numberField("initiative", options.initiative),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createCombatantUpdateParams(
  options: CombatantFieldOptions & { combatId: string; combatantId: string; patchJson?: string }
) {
  return {
    combatId: options.combatId,
    combatantId: options.combatantId,
    ...updatePatch(buildCombatantFields(options), options)
  };
}

export interface CombatantGroupFieldOptions {
  name?: string;
  img?: string;
  clearImg?: boolean;
  initiative?: number;
  clearInitiative?: boolean;
  systemJson?: string;
}

function buildCombatantGroupFields(options: CombatantGroupFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...(options.clearImg ? { img: null } : stringField("img", options.img)),
    ...(options.clearInitiative ? { initiative: null } : numberField("initiative", options.initiative)),
    ...jsonObjectField("system", options.systemJson, "--system-json")
  };
}

export function createCombatantGroupCreateParams(
  options: CombatantGroupFieldOptions & { combatId: string; type?: string; dataJson?: string }
) {
  return {
    combatId: options.combatId,
    data: {
      ...buildCombatantGroupFields(options),
      ...truthyStringField("type", options.type),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createCombatantGroupUpdateParams(
  options: CombatantGroupFieldOptions & { combatId: string; groupId: string; patchJson?: string }
) {
  return {
    combatId: options.combatId,
    groupId: options.groupId,
    ...updatePatch(buildCombatantGroupFields(options), options)
  };
}

export interface TableResultFieldOptions {
  type?: string;
  name?: string;
  img?: string;
  clearImg?: boolean;
  description?: string;
  documentUuid?: string;
  clearDocumentUuid?: boolean;
  weight?: number;
  range?: number[];
  drawn?: boolean;
}

function buildTableResultFields(options: TableResultFieldOptions) {
  return {
    ...stringField("type", options.type),
    ...stringField("name", options.name),
    ...(options.clearImg ? { img: null } : stringField("img", options.img)),
    ...stringField("description", options.description),
    ...(options.clearDocumentUuid
      ? { documentUuid: null }
      : stringField("documentUuid", options.documentUuid)),
    ...numberField("weight", options.weight),
    ...booleanField("drawn", options.drawn)
  };
}

export function createTableResultCreateParams(
  options: TableResultFieldOptions & { tableId: string; range: number[]; dataJson?: string }
) {
  return {
    tableId: options.tableId,
    data: {
      range: options.range,
      ...buildTableResultFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createTableResultUpdateParams(
  options: TableResultFieldOptions & { tableId: string; resultId: string; patchJson?: string }
) {
  return {
    tableId: options.tableId,
    resultId: options.resultId,
    ...updatePatch(
      { ...buildTableResultFields(options), ...(options.range ? { range: options.range } : {}) },
      options
    )
  };
}

export function createTableResultCloneParams(
  options: TableResultFieldOptions & { tableId: string; resultId: string; patchJson?: string }
) {
  return {
    tableId: options.tableId,
    resultId: options.resultId,
    ...clonePatch(
      { ...buildTableResultFields(options), ...(options.range ? { range: options.range } : {}) },
      options
    )
  };
}

export function createJournalCreateParams(
  options: JournalFieldOptions & { name: string; dataJson?: string }
) {
  return {
    data: {
      ...buildJournalFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createJournalUpdateParams(
  options: JournalFieldOptions & { journalId: string; deletePageIds?: string[]; patchJson?: string }
) {
  return {
    journalId: options.journalId,
    ...updatePatch(
      {
        ...buildJournalFields(options),
        ...(options.deletePageIds?.length ? { deletePageIds: options.deletePageIds } : {})
      },
      options
    )
  };
}

export function createActorItemImportParams(
  options: WorldEntityFieldOptions & {
    actorId: string;
    pack: string;
    entryId: string;
    patchJson?: string;
    include?: string[];
  }
) {
  return {
    actorId: options.actorId,
    pack: options.pack,
    entryId: options.entryId,
    ...clonePatch(buildWorldEntityFields(options), options),
    ...(options.include ? { include: options.include } : {})
  };
}

export interface EffectFieldOptions {
  name?: string;
  img?: string;
  disabled?: boolean;
  transfer?: boolean;
  dataJson?: string;
  patchJson?: string;
}

function buildEffectFields(options: EffectFieldOptions, json: Record<string, unknown> | undefined) {
  return {
    ...stringField("name", options.name),
    ...stringField("img", options.img),
    ...booleanField("disabled", options.disabled),
    ...booleanField("transfer", options.transfer),
    ...json
  };
}

export function createEffectCreateParams(options: EffectFieldOptions) {
  return {
    data: buildEffectFields(options, optionalJsonObject(options.dataJson, "--data-json"))
  };
}

export function createEffectUpdatePatch(options: EffectFieldOptions) {
  return assertNonEmptyPatch(
    buildEffectFields(options, optionalJsonObject(options.patchJson, "--patch-json"))
  );
}

export function createEffectClonePatch(options: EffectFieldOptions) {
  return optionalPatch(buildEffectFields(options, optionalJsonObject(options.patchJson, "--patch-json")));
}

export function createActorCreateParams(options: CreateWorldEntityOptions) {
  return {
    data: {
      name: options.name,
      type: options.type,
      ...buildWorldEntityFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    },
    ...(options.include ? { include: options.include } : {})
  };
}

export function createActorUpdateParams(
  options: WorldEntityFieldOptions & { actorId: string; patchJson?: string; include?: string[] }
) {
  return {
    actorId: options.actorId,

    ...updatePatch(buildWorldEntityFields(options), options),
    ...(options.include ? { include: options.include } : {})
  };
}

export function createActorCloneParams(
  options: WorldEntityFieldOptions & { actorId: string; patchJson?: string }
) {
  return {
    actorId: options.actorId,
    ...clonePatch(buildWorldEntityFields(options), options)
  };
}

interface ImportActorOptions {
  pack: string;
  entryId: string;
  folder?: string;
  clearFolder?: boolean;
  name?: string;
  img?: string;
  tokenImg?: string;
  sort?: number;
  patchJson?: string;
}

export function createActorImportParams(options: ImportActorOptions) {
  const patch = {
    ...stringField("name", options.name),
    ...stringField("img", options.img),
    ...numberField("sort", options.sort),

    ...(options.tokenImg ? { prototypeToken: { texture: { src: options.tokenImg } } } : {}),

    ...(options.patchJson ? parseJsonObject(options.patchJson, "--patch-json") : {})
  };
  return {
    pack: options.pack,
    entryId: options.entryId,
    ...folderField(options),
    ...optionalPatch(patch)
  };
}

export interface FolderFieldOptions {
  description?: string;
  color?: string;
  clearColor?: boolean;
  sorting?: string;
  sort?: number;
  folder?: string;
  clearFolder?: boolean;
}

function buildFolderFields(options: FolderFieldOptions) {
  return {
    ...stringField("description", options.description),
    ...colorField(options),
    ...stringField("sorting", options.sorting),
    ...numberField("sort", options.sort),
    ...folderField(options)
  };
}

export function createFolderCreateParams(
  options: FolderFieldOptions & { name: string; type: string; dataJson?: string }
) {
  return {
    data: {
      name: options.name,
      type: options.type,
      ...buildFolderFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createFolderUpdateParams(
  options: FolderFieldOptions & { folderId: string; name?: string; patchJson?: string }
) {
  return {
    folderId: options.folderId,
    ...updatePatch({ ...stringField("name", options.name), ...buildFolderFields(options) }, options)
  };
}

interface DeleteFolderOptions {
  folderId: string;
  deleteSubfolders?: boolean;
  deleteContents?: boolean;
  force?: boolean;
}

export function createFolderDeleteParams(options: DeleteFolderOptions) {
  return {
    folderId: options.folderId,
    ...(options.deleteSubfolders ? { deleteSubfolders: true } : {}),
    ...(options.deleteContents ? { deleteContents: true } : {}),
    ...(options.force ? { force: true } : {})
  };
}

export interface TokenFieldOptions {
  actorId?: string;
  x?: number;
  y?: number;
  name?: string;
  hidden?: boolean;
  rotation?: number;
  elevation?: number;
  disposition?: number;
  linked?: boolean;
  unlinked?: boolean;
  include?: string[];
}

function buildTokenFields(options: TokenFieldOptions, json: Record<string, unknown> | undefined) {
  return {
    ...truthyStringField("actorId", options.actorId),
    ...numberField("x", options.x),
    ...numberField("y", options.y),

    ...stringField("name", options.name),
    ...booleanField("hidden", options.hidden),
    ...numberField("rotation", options.rotation),
    ...numberField("elevation", options.elevation),
    ...numberField("disposition", options.disposition),
    ...(options.linked ? { actorLink: true } : options.unlinked ? { actorLink: false } : {}),
    ...json
  };
}

export interface TokenPlacementOptions {
  center?: boolean;
  snap?: boolean;
}

export function tokenPlacementParams(options: TokenPlacementOptions) {
  if (!options.center && !options.snap) return {};
  return {
    placement: { ...booleanField("center", options.center), ...booleanField("snap", options.snap) }
  };
}

export function createSceneTokenCreateParams(
  options: TokenFieldOptions & TokenPlacementOptions & { sceneId: string; dataJson?: string }
) {
  const json = optionalJsonObject(options.dataJson, "--data-json");
  return {
    sceneId: options.sceneId,
    data: buildTokenFields(options, json),
    ...tokenPlacementParams(options),
    ...(options.include ? { include: options.include } : {})
  };
}

export function createSceneTokenUpdateParams(
  options: TokenFieldOptions & { sceneId: string; tokenId: string; patchJson?: string }
) {
  const json = optionalJsonObject(options.patchJson, "--patch-json");
  return {
    sceneId: options.sceneId,
    tokenId: options.tokenId,
    patch: assertNonEmptyPatch(buildTokenFields(options, json)),
    ...(options.include ? { include: options.include } : {})
  };
}

export function createSceneTokenCloneParams(
  options: TokenFieldOptions & { sceneId: string; tokenId: string; patchJson?: string }
) {
  const json = optionalJsonObject(options.patchJson, "--patch-json");
  return {
    sceneId: options.sceneId,
    tokenId: options.tokenId,
    ...optionalPatch(buildTokenFields(options, json)),
    ...(options.include ? { include: options.include } : {})
  };
}

export interface TileFieldOptions {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
  elevation?: number;
  hidden?: boolean;
  locked?: boolean;
}

export function buildTileFields(options: TileFieldOptions, json: Record<string, unknown> | undefined) {
  return {
    ...numberField("x", options.x),
    ...numberField("y", options.y),
    ...numberField("width", options.width),
    ...numberField("height", options.height),
    ...numberField("rotation", options.rotation),
    ...numberField("elevation", options.elevation),
    ...booleanField("hidden", options.hidden),
    ...booleanField("locked", options.locked),
    ...json
  };
}

export interface SoundFieldOptions {
  path?: string;
  x?: number;
  y?: number;
  radius?: number;
  volume?: number;
  hidden?: boolean;
}

export function buildSoundFields(options: SoundFieldOptions, json: Record<string, unknown> | undefined) {
  return {
    ...truthyStringField("path", options.path),
    ...numberField("x", options.x),
    ...numberField("y", options.y),
    ...numberField("radius", options.radius),
    ...numberField("volume", options.volume),
    ...booleanField("hidden", options.hidden),
    ...json
  };
}

export interface RegionBehaviorFieldOptions {
  name?: string;
  disabled?: boolean;
  systemJson?: string;
}

function buildRegionBehaviorFields(options: RegionBehaviorFieldOptions) {
  return {
    ...stringField("name", options.name),
    ...booleanField("disabled", options.disabled),
    ...(options.systemJson ? { system: parseJsonObject(options.systemJson, "--system-json") } : {})
  };
}

export function createSceneRegionBehaviorCreateParams(
  options: RegionBehaviorFieldOptions & { sceneId: string; regionId: string; type: string; dataJson?: string }
) {
  return {
    sceneId: options.sceneId,
    regionId: options.regionId,
    data: {
      type: options.type,
      ...buildRegionBehaviorFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createSceneRegionBehaviorUpdateParams(
  options: RegionBehaviorFieldOptions & {
    sceneId: string;
    regionId: string;
    behaviorId: string;
    patchJson?: string;
  }
) {
  return {
    sceneId: options.sceneId,
    regionId: options.regionId,
    behaviorId: options.behaviorId,
    ...updatePatch(buildRegionBehaviorFields(options), options)
  };
}

export function createSceneRegionBehaviorCloneParams(
  options: RegionBehaviorFieldOptions & {
    sceneId: string;
    regionId: string;
    behaviorId: string;
    patchJson?: string;
  }
) {
  return {
    sceneId: options.sceneId,
    regionId: options.regionId,
    behaviorId: options.behaviorId,

    ...clonePatch(buildRegionBehaviorFields(options), options)
  };
}

export const EXECUTABLE_BEHAVIOR_TYPE = "executeMacro";

export interface UserFieldOptions {
  color?: string;
  pronouns?: string;
  avatar?: string;
  clearAvatar?: boolean;
  character?: string;
  clearCharacter?: boolean;
  dataJson?: string;
  patchJson?: string;
}

function nullableField<K extends string>(key: K, value: string | undefined, cleared: boolean | undefined) {
  return cleared ? ({ [key]: null } as Record<K, null>) : value !== undefined ? { [key]: value } : {};
}

function buildUserFields(options: UserFieldOptions) {
  return {
    ...stringField("color", options.color),
    ...stringField("pronouns", options.pronouns),
    ...nullableField("avatar", options.avatar, options.clearAvatar),
    ...nullableField("character", options.character, options.clearCharacter),
    ...optionalJsonObject(options.dataJson, "--data-json"),
    ...optionalJsonObject(options.patchJson, "--patch-json")
  };
}

export interface SettingIdentityOptions {
  namespace?: string;
  key?: string;
  id?: { namespace: string; key: string };
}

export function resolveSettingIdentity(options: SettingIdentityOptions) {
  if (options.id !== undefined) {
    return options.id;
  }
  if (options.namespace === undefined || options.key === undefined) {
    throw new CommanderError(
      1,
      "fvtt-world-cli.settingIdentity",
      "Name the setting with --id <namespace>.<key>, or with both --namespace and --key."
    );
  }
  return { namespace: options.namespace, key: options.key };
}

export interface SettingSetOptions extends SettingIdentityOptions {
  valueJson: unknown;
}

export function createSettingSetParams(options: SettingSetOptions) {
  return { ...resolveSettingIdentity(options), value: options.valueJson };
}

export async function resolveSettingItems(
  options: { itemsJson?: Record<string, unknown>[]; itemsStdin?: boolean },
  dependencies: CliDependencies
): Promise<Record<string, unknown>[]> {
  if (options.itemsStdin) {
    if (dependencies.stdin.isTTY) {
      throw new CommanderError(
        1,
        "fvtt-world-cli.settingItemsNoStdin",
        "--items-stdin requires the setting items piped on stdin as a JSON array; refusing to read from an interactive terminal."
      );
    }
    return parseSettingItems(await text(dependencies.stdin), "--items-stdin");
  }
  if (options.itemsJson === undefined) {
    throw new CommanderError(
      1,
      "fvtt-world-cli.settingItemsRequired",
      "setting set-many needs the items: pass --items-json with a JSON array of {namespace,key,value} objects, or --items-stdin to read that array from stdin."
    );
  }
  return options.itemsJson;
}

export interface ExecutableBehaviorFieldOptions extends RegionBehaviorFieldOptions {
  macroUuid?: string;
  events?: string[];
  everyone?: boolean;
}

function buildExecutableBehaviorFields(options: ExecutableBehaviorFieldOptions) {
  const system = {
    ...stringField("uuid", options.macroUuid),
    ...(options.events ? { events: options.events } : {}),
    ...booleanField("everyone", options.everyone),
    ...(options.systemJson ? parseJsonObject(options.systemJson, "--system-json") : {})
  };
  return {
    ...stringField("name", options.name),
    ...booleanField("disabled", options.disabled),
    ...(Object.keys(system).length > 0 ? { system } : {})
  };
}

export function createExecutableBehaviorCreateParams(
  options: ExecutableBehaviorFieldOptions & { sceneId: string; regionId: string; dataJson?: string }
) {
  return {
    sceneId: options.sceneId,
    regionId: options.regionId,
    data: {
      type: EXECUTABLE_BEHAVIOR_TYPE,
      ...buildExecutableBehaviorFields(options),
      ...optionalJsonObject(options.dataJson, "--data-json")
    }
  };
}

export function createExecutableBehaviorUpdateParams(
  options: ExecutableBehaviorFieldOptions & {
    sceneId: string;
    regionId: string;
    behaviorId: string;
    patchJson?: string;
  }
) {
  return {
    sceneId: options.sceneId,
    regionId: options.regionId,
    behaviorId: options.behaviorId,
    ...updatePatch(buildExecutableBehaviorFields(options), options)
  };
}

export function createExecutableBehaviorCloneParams(
  options: ExecutableBehaviorFieldOptions & {
    sceneId: string;
    regionId: string;
    behaviorId: string;
    patchJson?: string;
  }
) {
  return {
    sceneId: options.sceneId,
    regionId: options.regionId,
    behaviorId: options.behaviorId,
    ...clonePatch(buildExecutableBehaviorFields(options), options)
  };
}

interface ExecuteMacroOptions {
  macroId: string;
  actorId?: string;
  sceneId?: string;
  tokenId?: string;
  argsJson?: string;
  macroTimeoutMs?: number;
}

export function createMacroExecuteParams(options: ExecuteMacroOptions) {
  const scope = {
    ...stringField("actorId", options.actorId),
    ...stringField("sceneId", options.sceneId),
    ...stringField("tokenId", options.tokenId),
    ...jsonObjectField("args", options.argsJson, "--args-json")
  };
  return {
    macroId: options.macroId,
    ...(Object.keys(scope).length > 0 ? { scope } : {}),
    ...numberField("timeoutMs", options.macroTimeoutMs)
  };
}

export function createUserCreateParams(options: UserFieldOptions & { name: string; role?: number }) {
  return {
    data: {
      name: options.name,
      ...numberField("role", options.role),
      ...buildUserFields(options)
    }
  };
}

export function createUserUpdateParams(options: UserFieldOptions & { userId: string; name?: string }) {
  return {
    userId: options.userId,
    patch: assertNonEmptyPatch({
      ...stringField("name", options.name),
      ...buildUserFields(options)
    })
  };
}

export function createFileUploadParams(
  options: {
    path: string;
    fromFile: string;
    mimeType?: string;
  },
  uploadLimitBytes: number
) {
  return {
    path: options.path,
    contentBase64: readLocalFileAsBase64(options.fromFile, uploadLimitBytes),
    ...truthyStringField("mimeType", options.mimeType)
  };
}
