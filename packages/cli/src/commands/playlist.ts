import { Option } from "commander";

import {
  createPlaylistCloneParams,
  createPlaylistCreateParams,
  createPlaylistSoundCloneParams,
  createPlaylistSoundCreateParams,
  createPlaylistSoundUpdateParams,
  createPlaylistUpdateParams,
  type PlaylistFieldOptions,
  type PlaylistSoundFieldOptions
} from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import { parseIdList, parseNumber } from "../parse.js";
import { addPlaylistFieldOptions, addPlaylistSoundFieldOptions } from "./field-options.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  type WorldListOptions,
  addWorldListOptions,
  createSharedRegistrars,
  addIdempotencyKeyOption,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand,
  worldListParams,
  DELETE_RESULT_KEY_HELP
} from "./shared.js";

interface PlaylistScopeOptions {
  playlistId: string;
}

interface PlaylistSoundScopeOptions extends PlaylistScopeOptions {
  soundId: string;
}

interface GetManyPlaylistsOptions {
  ids: string[];
}

interface CreatePlaylistOptions extends PlaylistFieldOptions {
  name: string;
  soundsJson?: string;
  dataJson?: string;
}

interface UpdatePlaylistOptions extends PlaylistFieldOptions, PlaylistScopeOptions {
  patchJson?: string;
}

interface ClonePlaylistOptions extends PlaylistFieldOptions, PlaylistScopeOptions {
  patchJson?: string;
}

interface PlayNextPlaylistOptions extends PlaylistScopeOptions {
  soundId?: string;
  direction?: number;
}

interface ListPlaylistSoundsOptions extends NameFilterOptions, PaginationOptions {
  playlistId?: string;
  path?: string;
}

interface CreatePlaylistSoundOptions extends PlaylistSoundFieldOptions, PlaylistScopeOptions {
  path: string;
  dataJson?: string;
}

interface UpdatePlaylistSoundOptions extends PlaylistSoundFieldOptions, PlaylistSoundScopeOptions {
  patchJson?: string;
}

interface ClonePlaylistSoundOptions extends PlaylistSoundFieldOptions, PlaylistSoundScopeOptions {
  patchJson?: string;
}

export function registerPlaylist({ program, dependencies }: RegistrationContext) {
  const { registerOwnershipSet, registerCompendiumImport } = createSharedRegistrars(dependencies);
  const playlist = program.command("playlist").description("Foundry playlist commands");
  playlist.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.playlist / .result.playlists[] (list, get-many); sounds at .result.sound / .result.sounds[] (+ .result.playlistId)."
  );
  registerOwnershipSet(playlist, {
    idFlag: "--playlist-id <playlistId>",
    idKey: "playlistId",
    commandName: "playlist.ownership.set",
    noun: "playlist"
  });
  addWorldListOptions(bindProtocolCommand(playlist.command("list"), "playlist.list")).action(
    async function listPlaylists(options: WorldListOptions) {
      await executeRemoteCommand({
        commandName: "playlist.list",
        params: worldListParams(options),
        command: this,
        dependencies
      });
    }
  );
  bindProtocolCommand(playlist.command("get"), "playlist.get")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .action(async function getPlaylist(options: PlaylistScopeOptions) {
      await executeRemoteCommand({
        commandName: "playlist.get",
        params: { playlistId: options.playlistId },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(playlist.command("get-many"), "playlist.get-many")
    .requiredOption("--ids <list>", "Comma-separated playlist ids (atomic: all must exist)", parseIdList)
    .action(async function getManyPlaylists(options: GetManyPlaylistsOptions) {
      await executeRemoteCommand({
        commandName: "playlist.get-many",
        params: { ids: options.ids },
        command: this,
        dependencies
      });
    });
  addPlaylistFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(playlist.command("create"), "playlist.create")
    ).requiredOption("--name <name>", "Playlist name"),
    "create"
  )
    .option("--sounds-json <json>", "Inline PlaylistSounds as a JSON array (each requires path)")
    .option("--data-json <json>", "Extra playlist fields (e.g. flags) as a JSON object (merged last)")
    .action(async function createPlaylistCommand(options: CreatePlaylistOptions) {
      await executeRemoteCommand({
        commandName: "playlist.create",
        params: createPlaylistCreateParams(options),
        command: this,
        dependencies
      });
    });
  addPlaylistFieldOptions(
    bindProtocolCommand(playlist.command("update"), "playlist.update")
      .requiredOption("--playlist-id <playlistId>", "Playlist id")
      .option("--name <name>", "New playlist name"),
    "update"
  )
    .option("--patch-json <json>", "Extra playlist patch fields (e.g. flags) as a JSON object (merged last)")
    .action(async function updatePlaylistCommand(options: UpdatePlaylistOptions) {
      await executeRemoteCommand({
        commandName: "playlist.update",
        params: createPlaylistUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addPlaylistFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(playlist.command("clone"), "playlist.clone"))
      .addHelpText("after", "\nThe copy and its sounds are stopped.")
      .requiredOption("--playlist-id <playlistId>", "Source playlist id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function clonePlaylistCommand(options: ClonePlaylistOptions) {
      await executeRemoteCommand({
        commandName: "playlist.clone",
        params: createPlaylistCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(playlist.command("delete"), "playlist.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .action(async function deletePlaylist(options: PlaylistScopeOptions) {
      await executeRemoteCommand({
        commandName: "playlist.delete",
        params: { playlistId: options.playlistId },
        command: this,
        dependencies
      });
    });

  bindProtocolCommand(playlist.command("play"), "playlist.play")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .action(async function playPlaylistCommand(options: PlaylistScopeOptions) {
      await executeRemoteCommand({
        commandName: "playlist.play",
        params: { playlistId: options.playlistId },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(playlist.command("stop"), "playlist.stop")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .action(async function stopPlaylistCommand(options: PlaylistScopeOptions) {
      await executeRemoteCommand({
        commandName: "playlist.stop",
        params: { playlistId: options.playlistId },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(playlist.command("play-next"), "playlist.playNext")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .option("--sound-id <soundId>", "Current sound id to advance from")
    .addOption(new Option("--direction <direction>", "1 (forward) or -1 (backward)").argParser(parseNumber))
    .action(async function playNextPlaylistCommand(options: PlayNextPlaylistOptions) {
      await executeRemoteCommand({
        commandName: "playlist.playNext",
        params: {
          playlistId: options.playlistId,
          ...(options.soundId ? { soundId: options.soundId } : {}),
          ...(options.direction !== undefined ? { direction: options.direction } : {})
        },
        command: this,
        dependencies
      });
    });

  const playlistSound = playlist.command("sound").description("Playlist-embedded sound (track) commands");
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(playlistSound.command("list"), "playlist.sound.list")
        // --playlist-id is OPTIONAL: omit it to list sounds across ALL playlists.
        .option("--playlist-id <playlistId>", "Playlist id (omit to list across all playlists)")
        .option("--path <substring>", "Case-insensitive substring filter on the sound path")
    )
  ).action(async function listPlaylistSounds(options: ListPlaylistSoundsOptions) {
    await executeRemoteCommand({
      commandName: "playlist.sound.list",
      params: {
        ...(options.playlistId !== undefined ? { playlistId: options.playlistId } : {}),
        ...nameFilterParams(options),
        ...(options.path !== undefined ? { path: options.path } : {}),
        ...paginationParams(options)
      },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(playlistSound.command("get"), "playlist.sound.get")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(async function getPlaylistSound(options: PlaylistSoundScopeOptions) {
      await executeRemoteCommand({
        commandName: "playlist.sound.get",
        params: { playlistId: options.playlistId, soundId: options.soundId },
        command: this,
        dependencies
      });
    });
  addPlaylistSoundFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(playlistSound.command("create"), "playlist.sound.create"))
      .requiredOption("--playlist-id <playlistId>", "Playlist id")
      .requiredOption("--path <path>", "Audio file path"),
    "create"
  )
    .option(
      "--data-json <json>",
      "Extra sound fields as a JSON object, merged last; the schema's data fields map to the flags above, so --path is required here too"
    )
    .action(async function createPlaylistSoundCommand(options: CreatePlaylistSoundOptions) {
      await executeRemoteCommand({
        commandName: "playlist.sound.create",
        params: createPlaylistSoundCreateParams(options),
        command: this,
        dependencies
      });
    });
  addPlaylistSoundFieldOptions(
    bindProtocolCommand(playlistSound.command("update"), "playlist.sound.update")
      .requiredOption("--playlist-id <playlistId>", "Playlist id")
      .requiredOption("--sound-id <soundId>", "Sound id"),
    "update"
  )
    .option("--patch-json <json>", "Full/extra sound patch as a JSON object (merged last)")
    .action(async function updatePlaylistSoundCommand(options: UpdatePlaylistSoundOptions) {
      await executeRemoteCommand({
        commandName: "playlist.sound.update",
        params: createPlaylistSoundUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addPlaylistSoundFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(playlistSound.command("clone"), "playlist.sound.clone"))
      .addHelpText("after", "\nThe copy is stopped unless --playing true.")
      .requiredOption("--playlist-id <playlistId>", "Playlist id")
      .requiredOption("--sound-id <soundId>", "Source sound id"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function clonePlaylistSoundCommand(options: ClonePlaylistSoundOptions) {
      await executeRemoteCommand({
        commandName: "playlist.sound.clone",
        params: createPlaylistSoundCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(playlistSound.command("delete"), "playlist.sound.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(async function deletePlaylistSound(options: PlaylistSoundScopeOptions) {
      await executeRemoteCommand({
        commandName: "playlist.sound.delete",
        params: { playlistId: options.playlistId, soundId: options.soundId },
        command: this,
        dependencies
      });
    });

  bindProtocolCommand(playlistSound.command("play"), "playlist.sound.play")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(async function playPlaylistSoundCommand(options: PlaylistSoundScopeOptions) {
      await executeRemoteCommand({
        commandName: "playlist.sound.play",
        params: { playlistId: options.playlistId, soundId: options.soundId },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(playlistSound.command("stop"), "playlist.sound.stop")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(async function stopPlaylistSoundCommand(options: PlaylistSoundScopeOptions) {
      await executeRemoteCommand({
        commandName: "playlist.sound.stop",
        params: { playlistId: options.playlistId, soundId: options.soundId },
        command: this,
        dependencies
      });
    });

  registerCompendiumImport(playlist, {
    commandName: "playlist.import-from-compendium",
    noun: "playlist",
    packExample: "mymodule.playlists"
  });
}
