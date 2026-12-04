import {
  createEffectClonePatch,
  createEffectCreateParams,
  createEffectUpdatePatch,
  createItemCloneParams,
  createItemCreateParams,
  createItemUpdateParams,
  type EffectFieldOptions
} from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import { parseIdList } from "../parse.js";
import {
  addEffectFieldOptions,
  addItemFieldOptions,
  addItemGetIncludeOption,
  addReservedIncludeOption
} from "./field-options.js";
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
import { write } from "../deps.js";

interface ItemScopeOptions {
  itemId: string;
}

interface ItemEffectScopeOptions extends ItemScopeOptions {
  effectId: string;
}

interface ItemFieldOptions {
  img?: string;
  folder?: string;
  clearFolder?: boolean;
  sort?: number;
  systemJson?: string;
}

interface GetItemOptions extends ItemScopeOptions {
  include?: string[];
}

interface GetManyItemsOptions {
  ids: string[];
  include?: string[];
}

interface CreateItemOptions extends ItemFieldOptions {
  name: string;
  type: string;
  dataJson?: string;
  include?: string[];
}

interface UpdateItemOptions extends ItemScopeOptions, ItemFieldOptions {
  name?: string;
  patchJson?: string;
  include?: string[];
}

interface CloneItemOptions extends ItemScopeOptions, ItemFieldOptions {
  name?: string;
  patchJson?: string;
}

interface ListItemEffectsOptions extends ItemScopeOptions, NameFilterOptions, PaginationOptions {}

interface CreateItemEffectOptions extends EffectFieldOptions, ItemScopeOptions {}

interface UpdateItemEffectOptions extends EffectFieldOptions, ItemEffectScopeOptions {}

interface CloneItemEffectOptions extends EffectFieldOptions, ItemEffectScopeOptions {}
export function registerItem({ program, dependencies }: RegistrationContext) {
  const { registerOwnershipSet, registerCompendiumImport, registerBatchWriteCommands } =
    createSharedRegistrars(dependencies);
  const item = program.command("item").description("Foundry world item commands");
  item.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.item (single/write) / .result.items[] (list, get-many); effects at .result.effect / .result.effects[]."
  );

  registerBatchWriteCommands(item, {
    prefix: "item",
    noun: "item",
    scope: "world",
    verbs: ["update-many", "delete-many"]
  });
  registerOwnershipSet(item, {
    idFlag: "--item-id <itemId>",
    idKey: "itemId",
    commandName: "item.ownership.set",
    noun: "item"
  });
  addWorldListOptions(bindProtocolCommand(item.command("list"), "item.list")).action(async function listItems(
    options: WorldListOptions
  ) {
    await executeRemoteCommand({
      commandName: "item.list",
      params: worldListParams(options),
      command: this,
      dependencies
    });
  });
  addItemGetIncludeOption(
    bindProtocolCommand(item.command("get"), "item.get").requiredOption("--item-id <itemId>", "Item id")
  ).action(async function getItem(options: GetItemOptions) {
    await executeRemoteCommand({
      commandName: "item.get",
      params: {
        itemId: options.itemId,
        ...(options.include ? { include: options.include } : {})
      },
      command: this,
      dependencies
    });
  });
  addItemGetIncludeOption(
    bindProtocolCommand(item.command("get-many"), "item.get-many").requiredOption(
      "--ids <list>",
      "Comma-separated item ids (atomic: all must exist)",
      parseIdList
    )
  ).action(async function getManyItems(options: GetManyItemsOptions) {
    await executeRemoteCommand({
      commandName: "item.get-many",
      params: {
        ids: options.ids,
        ...(options.include ? { include: options.include } : {})
      },
      command: this,
      dependencies
    });
  });
  addReservedIncludeOption(
    addItemFieldOptions(
      addIdempotencyKeyOption(bindProtocolCommand(item.command("create"), "item.create"))
        .requiredOption("--name <name>", "Item name")
        .requiredOption("--type <type>", "Item type"),
      "create"
    ).option("--data-json <json>", "Extra item fields (e.g. flags) as a JSON object (merged last)"),
    "in the result"
  ).action(async function createItem(options: CreateItemOptions) {
    await executeRemoteCommand({
      commandName: "item.create",
      params: createItemCreateParams(options),
      command: this,
      dependencies
    });
  });
  addReservedIncludeOption(
    addItemFieldOptions(
      bindProtocolCommand(item.command("update"), "item.update")
        .requiredOption("--item-id <itemId>", "Item id")
        .option("--name <name>", "New item name"),
      "update"
    ).option("--patch-json <json>", "Extra item patch fields (e.g. flags) as a JSON object (merged last)"),
    "in the result"
  ).action(async function updateItem(options: UpdateItemOptions) {
    await executeRemoteCommand({
      commandName: "item.update",
      params: createItemUpdateParams(options),
      command: this,
      dependencies
    });
  });
  addItemFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(item.command("clone"), "item.clone"))
      .requiredOption("--item-id <itemId>", "Source item id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneItem(options: CloneItemOptions) {
      await executeRemoteCommand({
        commandName: "item.clone",
        params: createItemCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(item.command("delete"), "item.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--item-id <itemId>", "Item id")
    .action(async function deleteItem(options: ItemScopeOptions) {
      await executeRemoteCommand({
        commandName: "item.delete",
        params: { itemId: options.itemId },
        command: this,
        dependencies
      });
    });

  registerCompendiumImport(item, {
    commandName: "item.import-from-compendium",
    noun: "item",
    packExample: "dnd5e.items"
  });

  const itemEffect = item.command("effect").description("World-item ActiveEffect commands");

  registerBatchWriteCommands(itemEffect, { prefix: "item.effect", noun: "effect", scope: "item" });
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(itemEffect.command("list"), "item.effect.list").requiredOption(
        "--item-id <itemId>",
        "Item id"
      )
    )
  ).action(async function listItemEffects(options: ListItemEffectsOptions) {
    await executeRemoteCommand({
      commandName: "item.effect.list",
      params: { itemId: options.itemId, ...nameFilterParams(options), ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(itemEffect.command("get"), "item.effect.get")
    .requiredOption("--item-id <itemId>", "Item id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function getItemEffect(options: ItemEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "item.effect.get",
        params: { itemId: options.itemId, effectId: options.effectId },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(itemEffect.command("create"), "item.effect.create")
    ).requiredOption("--item-id <itemId>", "Item id"),
    "create"
  )
    .option("--data-json <json>", "Effect payload as JSON object (merged last, overrides typed flags)")
    .action(async function createItemEffect(options: CreateItemEffectOptions) {
      await executeRemoteCommand({
        commandName: "item.effect.create",
        params: { itemId: options.itemId, ...createEffectCreateParams(options) },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    bindProtocolCommand(itemEffect.command("update"), "item.effect.update")
      .requiredOption("--item-id <itemId>", "Item id")
      .requiredOption("--effect-id <effectId>", "Effect id"),
    "update"
  )
    .option("--patch-json <json>", "Effect patch as JSON object (merged last, overrides typed flags)")
    .action(async function updateItemEffect(options: UpdateItemEffectOptions) {
      await executeRemoteCommand({
        commandName: "item.effect.update",
        params: {
          itemId: options.itemId,
          effectId: options.effectId,
          patch: createEffectUpdatePatch(options)
        },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(itemEffect.command("clone"), "item.effect.clone"))
      .requiredOption("--item-id <itemId>", "Item id")
      .requiredOption("--effect-id <effectId>", "Source effect id"),
    "clone"
  )
    .option("--patch-json <json>", "Effect override as JSON object (merged last, overrides typed flags)")
    .action(async function cloneItemEffect(options: CloneItemEffectOptions) {
      await executeRemoteCommand({
        commandName: "item.effect.clone",
        params: { itemId: options.itemId, effectId: options.effectId, ...createEffectClonePatch(options) },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(itemEffect.command("delete"), "item.effect.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--item-id <itemId>", "Item id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function deleteItemEffect(options: ItemEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "item.effect.delete",
        params: { itemId: options.itemId, effectId: options.effectId },
        command: this,
        dependencies
      });
    });
}
