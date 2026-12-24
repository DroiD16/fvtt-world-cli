import { createItemCloneParams, createItemCreateParams, createItemUpdateParams } from "../params.js";
import { parseIdList } from "../parse.js";
import { addItemFieldOptions, addItemGetIncludeOption, addReservedIncludeOption } from "./field-options.js";
import { registerEffectCommands } from "./embedded.js";
import {
  type RegistrationContext,
  addWorldListOptions,
  createSharedRegistrars,
  addIdempotencyKeyOption,
  bindProtocolCommand,
  worldListParams,
  DELETE_RESULT_KEY_HELP,
  remoteActions
} from "./shared.js";

interface ItemScopeOptions {
  itemId: string;
}

interface GetItemOptions extends ItemScopeOptions {
  include?: string[];
}

interface GetManyItemsOptions {
  ids: string[];
  include?: string[];
}

export function registerItem({ program, dependencies }: RegistrationContext) {
  const remote = remoteActions(dependencies);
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
  addWorldListOptions(bindProtocolCommand(item.command("list"), "item.list")).action(remote(worldListParams));
  addItemGetIncludeOption(
    bindProtocolCommand(item.command("get"), "item.get").requiredOption("--item-id <itemId>", "Item id")
  ).action(
    remote((options: GetItemOptions) => ({
      itemId: options.itemId,
      ...(options.include ? { include: options.include } : {})
    }))
  );
  addItemGetIncludeOption(
    bindProtocolCommand(item.command("get-many"), "item.get-many").requiredOption(
      "--ids <list>",
      "Comma-separated item ids (atomic: all must exist)",
      parseIdList
    )
  ).action(
    remote((options: GetManyItemsOptions) => ({
      ids: options.ids,
      ...(options.include ? { include: options.include } : {})
    }))
  );
  addReservedIncludeOption(
    addItemFieldOptions(
      addIdempotencyKeyOption(bindProtocolCommand(item.command("create"), "item.create"))
        .requiredOption("--name <name>", "Item name")
        .requiredOption("--type <type>", "Item type"),
      "create"
    ).option("--data-json <json>", "Extra item fields (e.g. flags) as a JSON object (merged last)"),
    "in the result"
  ).action(remote(createItemCreateParams));
  addReservedIncludeOption(
    addItemFieldOptions(
      bindProtocolCommand(item.command("update"), "item.update")
        .requiredOption("--item-id <itemId>", "Item id")
        .option("--name <name>", "New item name"),
      "update"
    ).option("--patch-json <json>", "Extra item patch fields (e.g. flags) as a JSON object (merged last)"),
    "in the result"
  ).action(remote(createItemUpdateParams));
  addItemFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(item.command("clone"), "item.clone"))
      .requiredOption("--item-id <itemId>", "Source item id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(remote(createItemCloneParams));
  bindProtocolCommand(item.command("delete"), "item.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--item-id <itemId>", "Item id")
    .action(remote((options: ItemScopeOptions) => ({ itemId: options.itemId })));

  registerCompendiumImport(item, {
    commandName: "item.import-from-compendium",
    noun: "item",
    packExample: "dnd5e.items"
  });

  const itemEffect = item.command("effect").description("World-item ActiveEffect commands");

  registerEffectCommands(itemEffect, { prefix: "item.effect", scope: "item" }, dependencies);
}
