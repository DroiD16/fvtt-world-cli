import type { Command } from "commander";

import type { CliDependencies } from "../deps.js";
import {
  type EffectFieldOptions,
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
  remoteActions,
  scopeParams
} from "./shared.js";

interface EffectTargetOptions extends EffectFieldOptions {
  effectId: string;
}

interface EffectCommandsConfig {
  prefix: string;
  scope: CommandScope;
  appliedResultKey?: string;
  transferNote?: string;
}

interface ListEmbeddedOptions extends NameFilterOptions, PaginationOptions {
  include?: string[];
}

interface ItemTargetOptions {
  itemId: string;
  include?: string[];
}

function createScopedRegistrar(
  group: Command,
  { prefix, scope, dependencies }: { prefix: string; scope: CommandScope; dependencies: CliDependencies }
) {
  const remote = remoteActions(dependencies);
  return function register<Options>(
    verb: string,
    { creates = false, help, idOption }: { creates?: boolean; help?: string; idOption?: [string, string] },
    params: (options: Options) => Record<string, unknown>
  ): Command {
    const command = bindProtocolCommand(group.command(verb), `${prefix}.${verb}`);
    if (creates) addIdempotencyKeyOption(command);
    if (help) command.addHelpText("after", help);
    for (const { flag, help: scopeHelp } of COMMAND_SCOPES[scope]) command.requiredOption(flag, scopeHelp);
    if (idOption) command.requiredOption(...idOption);
    return command.action(
      remote((options: Options & Record<string, unknown>) => ({
        ...scopeParams(scope, options),
        ...params(options)
      }))
    );
  };
}

export function registerEffectCommands(
  group: Command,
  { prefix, scope, appliedResultKey, transferNote }: EffectCommandsConfig,
  dependencies: CliDependencies
) {
  createSharedRegistrars(dependencies).registerBatchWriteCommands(group, { prefix, noun: "effect", scope });
  const register = createScopedRegistrar(group, { prefix, scope, dependencies });
  const effectId: [string, string] = ["--effect-id <effectId>", "Effect id"];

  addNameFilterOption(
    addPaginationOptions(
      register<ListEmbeddedOptions>("list", {}, (options) => ({
        ...nameFilterParams(options),
        ...paginationParams(options)
      }))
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
  register<EffectTargetOptions>("get", { idOption: effectId }, ({ effectId }) => ({ effectId }));
  addEffectFieldOptions(
    register("create", { creates: true }, createEffectCreateParams),
    "create",
    transferNote
  ).option("--data-json <json>", "Effect payload as JSON object (merged last, overrides typed flags)");
  addEffectFieldOptions(
    register<EffectTargetOptions>("update", { idOption: effectId }, (options) => ({
      effectId: options.effectId,
      patch: createEffectUpdatePatch(options)
    })),
    "update",
    transferNote
  ).option("--patch-json <json>", "Effect patch as JSON object (merged last, overrides typed flags)");
  addEffectFieldOptions(
    register<EffectTargetOptions>(
      "clone",
      { creates: true, idOption: ["--effect-id <effectId>", "Source effect id"] },
      (options) => ({ effectId: options.effectId, ...createEffectClonePatch(options) })
    ),
    "clone",
    transferNote
  ).option("--patch-json <json>", "Effect override as JSON object (merged last, overrides typed flags)");
  register<EffectTargetOptions>(
    "delete",
    { help: DELETE_RESULT_KEY_HELP, idOption: effectId },
    ({ effectId }) => ({ effectId })
  );
}

export function createEmbeddedItemRegistrars(
  group: Command,
  { prefix, scope }: { prefix: string; scope: CommandScope },
  dependencies: CliDependencies
) {
  const register = createScopedRegistrar(group, { prefix, scope, dependencies });
  const itemId: [string, string] = ["--item-id <itemId>", "Item id"];

  return {
    list({ withInclude = false } = {}) {
      const command = addPaginationOptions(
        register<ListEmbeddedOptions>("list", {}, (options) => ({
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
        register<ItemTargetOptions>("get", { idOption: itemId }, (options) => ({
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
      register<ItemTargetOptions>(
        "delete",
        { help: DELETE_RESULT_KEY_HELP, idOption: itemId },
        ({ itemId }) => ({ itemId })
      );
    }
  };
}
