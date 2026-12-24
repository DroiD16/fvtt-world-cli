import { getCommandDescription } from "@fvtt-world-cli/protocol";
import { Command, Option } from "commander";

import type { CliDependencies } from "../deps.js";
import { executeRemoteCommand } from "../exec.js";
import { folderField, numberField, optionalJsonObject, optionalPatch, stringField } from "../params.js";
import {
  parseBoolean,
  parseIdList,
  parseJsonObjectArray,
  parseNonNegativeInt,
  parseNumber,
  parseOwnershipLevel,
  parseOwnershipUserEntry,
  parseOwnershipUsers,
  parsePositiveInt
} from "../parse.js";

export interface RegistrationContext {
  program: Command;
  dependencies: CliDependencies;
}

export interface PaginationOptions {
  limit?: number;
  offset?: number;
}

export interface NameFilterOptions {
  name?: string;
}

interface OwnershipSetOptions extends Record<string, unknown> {
  pageId?: string;
  default?: number;
  user?: Record<string, number | null>;
  usersJson?: Record<string, number | null>;
}

interface ImportFromCompendiumOptions {
  pack: string;
  entryId: string;
  folder?: string;
  clearFolder?: boolean;
  name?: string;
  img?: string;
  sort?: number;
  patchJson?: string;
}

interface CreateManyOptions extends Record<string, any> {
  dataJson: Array<Record<string, unknown>>;
}

interface UpdateManyOptions extends Record<string, any> {
  patchesJson: Array<Record<string, unknown>>;
}

interface DeleteManyOptions extends Record<string, any> {
  ids: string[];
  force?: boolean;
}

const PROTOCOL_BINDINGS = new WeakMap<Command, string>();

export function bindProtocolCommand(command: Command, protocolName: string): Command {
  const description = getCommandDescription(protocolName);
  if (description === null) {
    throw new Error(`CLI command ${command.name()} is bound to an unknown protocol command ${protocolName}`);
  }
  PROTOCOL_BINDINGS.set(command, protocolName);
  return command.description(description);
}

export function protocolCommandOf(command: Command): string | null {
  return PROTOCOL_BINDINGS.get(command) ?? null;
}

export function remoteActions(dependencies: CliDependencies) {
  return function remote<Options>(
    params: (options: Options) => Record<string, unknown> | Promise<Record<string, unknown>>,
    prepareResult?: (options: Options) => ((result: any) => Promise<any> | any) | undefined
  ) {
    return async function runRemoteCommand(this: Command, options: Options) {
      const commandName = protocolCommandOf(this);
      if (commandName === null) {
        throw new Error(`CLI command ${this.name()} is not bound to a protocol command`);
      }
      await executeRemoteCommand({
        commandName,
        params: await params(options),
        command: this,
        dependencies,
        prepareResult: prepareResult?.(options)
      });
    };
  };
}

export function addIdempotencyKeyOption(command: Command): Command {
  return command.option(
    "--idempotency-key <key>",
    "Client-supplied key so a retried create/upload returns the original result instead of duplicating. Reuse the SAME key across retries of one operation."
  );
}

export function addPaginationOptions(command: Command): Command {
  return command
    .addOption(new Option("--limit <n>", "Maximum number of entries to return").argParser(parsePositiveInt))
    .addOption(
      new Option("--offset <n>", "Number of entries to skip before this page").argParser(parseNonNegativeInt)
    );
}

export function paginationParams(options: PaginationOptions): Record<string, number> {
  const params: Record<string, number> = {};
  if (options.limit !== undefined) {
    params.limit = options.limit;
  }
  if (options.offset !== undefined) {
    params.offset = options.offset;
  }
  return params;
}

export function addNameFilterOption(command: Command): Command {
  return command.option(
    "--name <substring>",
    "Case-insensitive substring filter on the entry name (applied server-side before pagination)"
  );
}

export function nameFilterParams(options: NameFilterOptions): Record<string, string> {
  return options.name !== undefined ? { name: options.name } : {};
}

export interface WorldListOptions {
  name?: string;
  folder?: string;
  limit?: number;
  offset?: number;
}

export function addWorldListOptions(command: Command): Command {
  return addNameFilterOption(addPaginationOptions(command)).option(
    "--folder <folderId>",
    "Only entries directly in this folder, not in its subfolders (applied server-side before pagination)"
  );
}

export function worldListParams(options: WorldListOptions): Record<string, string | number> {
  return {
    ...nameFilterParams(options),
    ...(options.folder !== undefined ? { folder: options.folder } : {}),
    ...paginationParams(options)
  };
}

export const DELETE_RESULT_KEY_HELP =
  "\nResult key (--json): .result.id and .result.deleted, with the parent ids alongside.";

export interface StatusSetOptions {
  statusId: string;
  active: boolean;
  overlay?: boolean;
}

export function addStatusSetOptions(command: Command): Command {
  return command
    .requiredOption("--status-id <statusId>", "Status id from CONFIG.statusEffects (e.g. prone)")
    .requiredOption("--active <active>", "Requested state (true|false)", parseBoolean)
    .option("--overlay", "Show the status as the token's large overlay icon when it is turned on")
    .addHelpText(
      "after",
      "\nResult key (--json): .result.previous and .result.changed report the state before the call and whether it changed. An unknown status id lists the valid ones in .error.details.validStatusIds; a toggle that does not reach the requested state is indeterminate, and .error.details.effects lists the effects still carrying the status. With dnd5e 6 on Foundry 14, exhaustion goes up one level each time this command calls Foundry's toggle, --active false included."
    );
}

export function statusSetParams(options: StatusSetOptions) {
  return {
    statusId: options.statusId,
    active: options.active,
    ...(options.overlay ? { overlay: true } : {})
  };
}

type ImportPatchFlag = "name" | "img" | "sort";

export const IMPORT_PATCH_FLAGS = {
  "scene.import-from-compendium": ["name", "sort"],
  "item.import-from-compendium": ["name", "img", "sort"],
  "journal.import-from-compendium": ["name", "sort"],
  "macro.import-from-compendium": ["name", "img"],
  "playlist.import-from-compendium": ["name", "sort"],
  "table.import-from-compendium": ["name", "img", "sort"],
  "cards.import-from-compendium": ["name", "img", "sort"]
} as const satisfies Record<string, readonly ImportPatchFlag[]>;

const IMPORT_PATCH_FLAG_OPTIONS: Record<ImportPatchFlag, (command: Command, noun: string) => void> = {
  name: (command, noun) => {
    command.option("--name <name>", `Name override for the imported ${noun}`);
  },
  img: (command) => {
    command.option("--img <img>", "Image override");
  },
  sort: (command) => {
    command.addOption(new Option("--sort <sort>", "Sort override").argParser(parseNumber));
  }
};

export type CommandScope =
  "world" | "scene" | "actor" | "item" | "actorItem" | "sceneToken" | "sceneTokenItem";

interface ScopeOption {
  flag: string;
  key: string;
  help: string;
  batchHelp?: string;
}

const SCENE_ID: ScopeOption = { flag: "--scene-id <sceneId>", key: "sceneId", help: "Scene id" };
const TOKEN_ID: ScopeOption = { flag: "--token-id <tokenId>", key: "tokenId", help: "Token id" };
const ACTOR_ID: ScopeOption = { flag: "--actor-id <actorId>", key: "actorId", help: "Actor id" };
const ITEM_ID: ScopeOption = { flag: "--item-id <itemId>", key: "itemId", help: "Item id" };

export const COMMAND_SCOPES: Record<CommandScope, readonly ScopeOption[]> = {
  world: [],
  scene: [SCENE_ID],
  actor: [ACTOR_ID],
  item: [ITEM_ID],
  actorItem: [ACTOR_ID, { ...ITEM_ID, batchHelp: "Embedded item id" }],
  sceneToken: [SCENE_ID, TOKEN_ID],
  sceneTokenItem: [SCENE_ID, TOKEN_ID, { ...ITEM_ID, batchHelp: "Item id on the token's actor" }]
};

export function scopeParams(scope: CommandScope, options: Record<string, unknown>) {
  return Object.fromEntries(COMMAND_SCOPES[scope].map(({ key }) => [key, options[key]]));
}

export function createSharedRegistrars(dependencies: CliDependencies) {
  const remote = remoteActions(dependencies);

  function registerOwnershipSet(
    group: Command,
    {
      idFlag,
      idKey,
      commandName,
      noun,
      withPageId = false
    }: { idFlag: string; idKey: string; commandName: string; noun: string; withPageId?: boolean }
  ) {
    const ownership = group
      .command("ownership")
      .description(`${noun} ownership (visibility / access policy)`);
    const set = bindProtocolCommand(ownership.command("set"), commandName).requiredOption(
      idFlag,
      `${noun} id`
    );
    if (withPageId) {
      set.option(
        "--page-id <pageId>",
        "Target a single journal page (page ownership overrides the entry; level -1 = inherit)"
      );
    }
    set
      .addOption(
        new Option(
          "--default <level>",
          "Default ownership level for all users (0=none, 1=limited, 2=observer, 3=owner)"
        ).argParser(parseOwnershipLevel)
      )
      .addOption(
        new Option(
          "--user <userId=level>",
          "One user's level, or <userId>=default to remove the user's entry so the document's default level applies (repeatable; use `fvtt-world-cli user list` for ids)"
        ).argParser(parseOwnershipUserEntry)
      )
      .addOption(
        new Option(
          "--users-json <json>",
          'Per-user levels as a JSON object, e.g. {"<userId>":3}; null removes that user\'s entry'
        )
          .argParser(parseOwnershipUsers)
          .conflicts("user")
      )
      .action(
        remote((options: OwnershipSetOptions) => {
          const users = options.user ?? options.usersJson;
          return {
            [idKey]: options[idKey],
            ...(options.pageId !== undefined ? { pageId: options.pageId } : {}),
            ...(options.default !== undefined ? { default: options.default } : {}),
            ...(users !== undefined ? { users } : {})
          };
        })
      );
  }

  function registerCompendiumImport(
    group: Command,
    {
      commandName,
      noun,
      packExample
    }: { commandName: keyof typeof IMPORT_PATCH_FLAGS; noun: string; packExample: string }
  ) {
    const command = addIdempotencyKeyOption(
      bindProtocolCommand(group.command("import-from-compendium"), commandName)
    )
      .addHelpText(
        "after",
        `\nThe imported ${noun} keeps the compendium entry's id unless the world already uses it; its provenance is reported as compendiumSource.`
      )
      .requiredOption("--pack <pack>", `Compendium pack id (e.g. ${packExample})`)
      .requiredOption("--entry-id <entryId>", "Compendium entry id")
      .option("--folder <folder>", "Destination folder id")
      .addOption(
        new Option("--clear-folder", "Place at the folder root (folder = null)").conflicts("folder")
      );
    for (const field of IMPORT_PATCH_FLAGS[commandName]) {
      IMPORT_PATCH_FLAG_OPTIONS[field](command, noun);
    }
    command
      .option("--patch-json <json>", "Extra override fields as a JSON object (merged into the patch)")
      .action(
        remote((options: ImportFromCompendiumOptions) => ({
          pack: options.pack,
          entryId: options.entryId,
          ...folderField(options),
          ...optionalPatch({
            ...stringField("name", options.name),
            ...stringField("img", options.img),
            ...numberField("sort", options.sort),
            ...optionalJsonObject(options.patchJson, "--patch-json")
          })
        }))
      );
  }

  function registerBatchWriteCommands(
    group: Command,
    {
      prefix,
      noun,
      dataHelp,
      scope = "scene",
      verbs = ["create-many", "update-many", "delete-many"],
      withForce = false,
      createExtras
    }: {
      prefix: string;
      noun: string;
      dataHelp?: string;
      scope?: CommandScope;
      verbs?: Array<"create-many" | "update-many" | "delete-many">;
      withForce?: boolean;
      createExtras?: {
        helpText: string;
        addOptions: (command: Command) => Command;
        params: (options: Record<string, any>) => Record<string, unknown>;
      };
    }
  ) {
    const scopeOption = (command: Command, note: string) => {
      for (const { flag, help, batchHelp } of COMMAND_SCOPES[scope]) {
        command.requiredOption(flag, batchHelp ?? help);
      }
      return command
        .addHelpText("after", note)
        .addHelpText(
          "after",
          "\nResult key (--json): .result.complete and .result.outcomes[] ({index, id, status} per element), plus .result.failure on a partial commit."
        );
    };

    if (verbs.includes("create-many")) registerBatchCreateMany();
    if (verbs.includes("update-many")) registerBatchUpdateMany();
    if (verbs.includes("delete-many")) registerBatchDeleteMany();

    function registerBatchCreateMany() {
      const command = scopeOption(
        addIdempotencyKeyOption(bindProtocolCommand(group.command("create-many"), `${prefix}.create-many`)),
        createExtras ? createExtras.helpText : "\nNothing is written if any element is invalid."
      );
      (createExtras ? createExtras.addOptions(command) : command)
        .requiredOption(
          "--data-json <json>",
          dataHelp ?? `${noun[0].toUpperCase()}${noun.slice(1)} data as a JSON ARRAY of objects`,
          (value) => parseJsonObjectArray(value, "--data-json")
        )
        .action(
          remote((options: CreateManyOptions) => ({
            ...scopeParams(scope, options),
            data: options.dataJson,
            ...(createExtras ? createExtras.params(options) : {})
          }))
        );
    }

    function registerBatchUpdateMany() {
      scopeOption(
        addIdempotencyKeyOption(bindProtocolCommand(group.command("update-many"), `${prefix}.update-many`)),
        "\nA no-op element reports `unchanged`."
      )
        .requiredOption(
          "--patches-json <json>",
          `${noun[0].toUpperCase()}${noun.slice(1)} patches as a JSON ARRAY of {"id","patch"} objects`,
          (value) => parseJsonObjectArray(value, "--patches-json")
        )
        .action(
          remote((options: UpdateManyOptions) => ({
            ...scopeParams(scope, options),
            patches: options.patchesJson
          }))
        );
    }

    function registerBatchDeleteMany() {
      const deleteCommand = scopeOption(
        addIdempotencyKeyOption(bindProtocolCommand(group.command("delete-many"), `${prefix}.delete-many`)),
        "\nAn already-gone id reports `alreadyDeleted`."
      ).requiredOption("--ids <list>", `Comma-separated ${noun} ids`, parseIdList);

      if (withForce) {
        deleteCommand.option(
          "--force",
          `Delete even when an element trips the ${noun} delete guard (without it, ONE violation rejects the whole call naming its index)`
        );
      }
      deleteCommand.action(
        remote((options: DeleteManyOptions) => ({
          ...scopeParams(scope, options),
          ids: options.ids,
          ...(options.force === true ? { force: true } : {})
        }))
      );
    }
  }

  return { registerOwnershipSet, registerCompendiumImport, registerBatchWriteCommands };
}
