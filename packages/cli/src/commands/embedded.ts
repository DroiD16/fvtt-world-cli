import type { Command } from "commander";

import type { CliDependencies } from "../deps.js";
import { executeRemoteCommand } from "../exec.js";
import {
  type EffectFieldOptions,
  type WorldEntityFieldOptions,
  createEffectClonePatch,
  createEffectCreateParams,
  createEffectUpdatePatch,
  createItemCloneParams,
  createItemCreateParams,
  createItemUpdateParams
} from "../params.js";
import { parseIncludeFor } from "../parse.js";
import {
  addEffectFieldOptions,
  addEmbeddedItemFieldOptions,
  addItemGetIncludeOption,
  addReservedIncludeOption
} from "./field-options.js";
import {
  COMMAND_SCOPES,
  type CommandScope,
  DELETE_RESULT_KEY_HELP,
  type NameFilterOptions,
  type PaginationOptions,
  addIdempotencyKeyOption,
  addNameFilterOption,
  addPaginationOptions,
  bindProtocolCommand,
  createSharedRegistrars,
  nameFilterParams,
  paginationParams,
  scopeParams
} from "./shared.js";

interface EffectCommandOptions
  extends EffectFieldOptions, NameFilterOptions, PaginationOptions, Record<string, unknown> {
  effectId: string;
}

interface EffectCommandsConfig {
  prefix: string;
  scope: CommandScope;
  appliedResultKey?: string;
  transferNote?: string;
}

interface ItemCommandOptions extends WorldEntityFieldOptions, PaginationOptions, Record<string, unknown> {
  name: string;
  type: string;
  itemId: string;
  dataJson?: string;
  patchJson?: string;
  include?: string[];
}

function createScopedRegistrar<Options extends Record<string, unknown>>(
  group: Command,
  { prefix, scope, dependencies }: { prefix: string; scope: CommandScope; dependencies: CliDependencies }
) {
  return function register(
    verb: string,
    { creates = false, help, idOption }: { creates?: boolean; help?: string; idOption?: [string, string] },
    params: (options: Options) => Record<string, unknown>
  ): Command {
    const commandName = `${prefix}.${verb}`;
    const command = bindProtocolCommand(group.command(verb), commandName);
    if (creates) addIdempotencyKeyOption(command);
    if (help) command.addHelpText("after", help);
    for (const { flag, help: scopeHelp } of COMMAND_SCOPES[scope]) command.requiredOption(flag, scopeHelp);
    if (idOption) command.requiredOption(...idOption);
    return command.action(async (options: Options) =>
      executeRemoteCommand({
        commandName,
        params: { ...scopeParams(scope, options), ...params(options) },
        command,
        dependencies
      })
    );
  };
}

export function registerEffectCommands(
  group: Command,
  { prefix, scope, appliedResultKey, transferNote }: EffectCommandsConfig,
  dependencies: CliDependencies
) {
  createSharedRegistrars(dependencies).registerBatchWriteCommands(group, { prefix, noun: "effect", scope });
  const register = createScopedRegistrar<EffectCommandOptions>(group, { prefix, scope, dependencies });
  const effectId: [string, string] = ["--effect-id <effectId>", "Effect id"];

  addNameFilterOption(
    addPaginationOptions(
      register("list", {}, (options) => ({ ...nameFilterParams(options), ...paginationParams(options) }))
    )
  );
  if (appliedResultKey) {
    addPaginationOptions(
      register(
        "applied",
        { help: `\nResult key (--json): .result.effects[] (+ .result.${appliedResultKey}, total/hasMore).` },
        paginationParams
      )
    );
  }
  register("get", { idOption: effectId }, ({ effectId }) => ({ effectId }));
  addEffectFieldOptions(
    register("create", { creates: true }, createEffectCreateParams),
    "create",
    transferNote
  ).option("--data-json <json>", "Effect payload as JSON object (merged last, overrides typed flags)");
  addEffectFieldOptions(
    register("update", { idOption: effectId }, (options) => ({
      effectId: options.effectId,
      patch: createEffectUpdatePatch(options)
    })),
    "update",
    transferNote
  ).option("--patch-json <json>", "Effect patch as JSON object (merged last, overrides typed flags)");
  addEffectFieldOptions(
    register(
      "clone",
      { creates: true, idOption: ["--effect-id <effectId>", "Source effect id"] },
      (options) => ({ effectId: options.effectId, ...createEffectClonePatch(options) })
    ),
    "clone",
    transferNote
  ).option("--patch-json <json>", "Effect override as JSON object (merged last, overrides typed flags)");
  register("delete", { help: DELETE_RESULT_KEY_HELP, idOption: effectId }, ({ effectId }) => ({ effectId }));
}

export function createEmbeddedItemRegistrars(
  group: Command,
  { prefix, scope }: { prefix: string; scope: CommandScope },
  dependencies: CliDependencies
) {
  const register = createScopedRegistrar<ItemCommandOptions>(group, { prefix, scope, dependencies });
  const itemId: [string, string] = ["--item-id <itemId>", "Item id"];

  return {
    list({ withInclude = false } = {}) {
      const command = addPaginationOptions(
        register("list", {}, (options) => ({
          ...nameFilterParams(options),
          ...paginationParams(options),
          ...(options.include ? { include: options.include } : {})
        }))
      );
      if (withInclude) {
        command.option(
          "--include <fields>",
          "Comma-separated extra fields to include per row (allowed: flags, effects)",
          parseIncludeFor(`${prefix}.list`)
        );
      }
      addNameFilterOption(command);
    },

    get() {
      addItemGetIncludeOption(
        register("get", { idOption: itemId }, (options) => ({
          itemId: options.itemId,
          ...(options.include ? { include: options.include } : {})
        }))
      );
    },

    create() {
      const command = register("create", { creates: true }, createItemCreateParams)
        .requiredOption("--name <name>", "Item name")
        .requiredOption("--type <type>", "Item type");
      addReservedIncludeOption(
        addEmbeddedItemFieldOptions(command, "create").option(
          "--data-json <json>",
          "Extra item fields (e.g. flags, effects) as a JSON object (merged last)"
        ),
        "in the result"
      );
    },

    update() {
      const command = register("update", { idOption: itemId }, createItemUpdateParams).option(
        "--name <name>",
        "New item name"
      );
      addReservedIncludeOption(
        addEmbeddedItemFieldOptions(command, "update").option(
          "--patch-json <json>",
          "Extra item patch fields (e.g. flags) as a JSON object (merged last)"
        ),
        "in the result"
      );
    },

    clone() {
      const command = register(
        "clone",
        { creates: true, idOption: ["--item-id <itemId>", "Source item id"] },
        createItemCloneParams
      ).option("--name <name>", "Name override for the clone");
      addEmbeddedItemFieldOptions(command, "clone").option(
        "--patch-json <json>",
        "Override fields for the clone as a JSON object (merged last)"
      );
    },

    delete() {
      register("delete", { help: DELETE_RESULT_KEY_HELP, idOption: itemId }, ({ itemId }) => ({ itemId }));
    }
  };
}
