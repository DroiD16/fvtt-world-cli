import { Option } from "commander";

import {
  createPlaylistCloneParams,
  createPlaylistCreateParams,
  createPlaylistSoundCloneParams,
  createPlaylistSoundCreateParams,
  createPlaylistSoundUpdateParams,
  createPlaylistUpdateParams
} from "../params.js";
import { parseIdList, parseNumber } from "../parse.js";
import { addPlaylistFieldOptions, addPlaylistSoundFieldOptions } from "./field-options.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  addWorldListOptions,
  createSharedRegistrars,
  addIdempotencyKeyOption,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand,
  worldListParams,
  DELETE_RESULT_KEY_HELP,
  remoteActions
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

interface PlayNextPlaylistOptions extends PlaylistScopeOptions {
  soundId?: string;
  direction?: number;
}

interface ListPlaylistSoundsOptions extends NameFilterOptions, PaginationOptions {
  playlistId?: string;
  path?: string;
}

export function registerPlaylist({ program, dependencies }: RegistrationContext) {
  const remote = remoteActions(dependencies);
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
    remote(worldListParams)
  );
  bindProtocolCommand(playlist.command("get"), "playlist.get")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .action(remote((options: PlaylistScopeOptions) => ({ playlistId: options.playlistId })));
  bindProtocolCommand(playlist.command("get-many"), "playlist.get-many")
    .requiredOption("--ids <list>", "Comma-separated playlist ids (atomic: all must exist)", parseIdList)
    .action(remote((options: GetManyPlaylistsOptions) => ({ ids: options.ids })));
  addPlaylistFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(playlist.command("create"), "playlist.create")
    ).requiredOption("--name <name>", "Playlist name"),
    "create"
  )
    .option("--sounds-json <json>", "Inline PlaylistSounds as a JSON array (each requires path)")
    .option("--data-json <json>", "Extra playlist fields (e.g. flags) as a JSON object (merged last)")
    .action(remote(createPlaylistCreateParams));
  addPlaylistFieldOptions(
    bindProtocolCommand(playlist.command("update"), "playlist.update")
      .requiredOption("--playlist-id <playlistId>", "Playlist id")
      .option("--name <name>", "New playlist name"),
    "update"
  )
    .option("--patch-json <json>", "Extra playlist patch fields (e.g. flags) as a JSON object (merged last)")
    .action(remote(createPlaylistUpdateParams));
  addPlaylistFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(playlist.command("clone"), "playlist.clone"))
      .addHelpText("after", "\nThe copy and its sounds are stopped.")
      .requiredOption("--playlist-id <playlistId>", "Source playlist id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(remote(createPlaylistCloneParams));
  bindProtocolCommand(playlist.command("delete"), "playlist.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .action(remote((options: PlaylistScopeOptions) => ({ playlistId: options.playlistId })));

  bindProtocolCommand(playlist.command("play"), "playlist.play")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .action(remote((options: PlaylistScopeOptions) => ({ playlistId: options.playlistId })));
  bindProtocolCommand(playlist.command("stop"), "playlist.stop")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .action(remote((options: PlaylistScopeOptions) => ({ playlistId: options.playlistId })));
  bindProtocolCommand(playlist.command("play-next"), "playlist.playNext")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .option("--sound-id <soundId>", "Current sound id to advance from")
    .addOption(new Option("--direction <direction>", "1 (forward) or -1 (backward)").argParser(parseNumber))
    .action(
      remote((options: PlayNextPlaylistOptions) => ({
        playlistId: options.playlistId,
        ...(options.soundId ? { soundId: options.soundId } : {}),
        ...(options.direction !== undefined ? { direction: options.direction } : {})
      }))
    );

  const playlistSound = playlist.command("sound").description("Playlist-embedded sound (track) commands");
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(playlistSound.command("list"), "playlist.sound.list")
        // --playlist-id is OPTIONAL: omit it to list sounds across ALL playlists.
        .option("--playlist-id <playlistId>", "Playlist id (omit to list across all playlists)")
        .option("--path <substring>", "Case-insensitive substring filter on the sound path")
    )
  ).action(
    remote((options: ListPlaylistSoundsOptions) => ({
      ...(options.playlistId !== undefined ? { playlistId: options.playlistId } : {}),
      ...nameFilterParams(options),
      ...(options.path !== undefined ? { path: options.path } : {}),
      ...paginationParams(options)
    }))
  );
  bindProtocolCommand(playlistSound.command("get"), "playlist.sound.get")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(
      remote((options: PlaylistSoundScopeOptions) => ({
        playlistId: options.playlistId,
        soundId: options.soundId
      }))
    );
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
    .action(remote(createPlaylistSoundCreateParams));
  addPlaylistSoundFieldOptions(
    bindProtocolCommand(playlistSound.command("update"), "playlist.sound.update")
      .requiredOption("--playlist-id <playlistId>", "Playlist id")
      .requiredOption("--sound-id <soundId>", "Sound id"),
    "update"
  )
    .option("--patch-json <json>", "Full/extra sound patch as a JSON object (merged last)")
    .action(remote(createPlaylistSoundUpdateParams));
  addPlaylistSoundFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(playlistSound.command("clone"), "playlist.sound.clone"))
      .addHelpText("after", "\nThe copy is stopped unless --playing true.")
      .requiredOption("--playlist-id <playlistId>", "Playlist id")
      .requiredOption("--sound-id <soundId>", "Source sound id"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(remote(createPlaylistSoundCloneParams));
  bindProtocolCommand(playlistSound.command("delete"), "playlist.sound.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(
      remote((options: PlaylistSoundScopeOptions) => ({
        playlistId: options.playlistId,
        soundId: options.soundId
      }))
    );

  bindProtocolCommand(playlistSound.command("play"), "playlist.sound.play")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(
      remote((options: PlaylistSoundScopeOptions) => ({
        playlistId: options.playlistId,
        soundId: options.soundId
      }))
    );
  bindProtocolCommand(playlistSound.command("stop"), "playlist.sound.stop")
    .requiredOption("--playlist-id <playlistId>", "Playlist id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(
      remote((options: PlaylistSoundScopeOptions) => ({
        playlistId: options.playlistId,
        soundId: options.soundId
      }))
    );

  registerCompendiumImport(playlist, {
    commandName: "playlist.import-from-compendium",
    noun: "playlist",
    packExample: "mymodule.playlists"
  });
}
