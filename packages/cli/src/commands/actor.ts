import { Option } from "commander";

import {
  type ActorFieldOptions,
  createActorCloneParams,
  createActorCreateParams,
  createActorImportParams,
  createActorItemCloneParams,
  createActorItemCreateParams,
  createActorItemImportParams,
  createActorItemUpdateParams,
  createActorUpdateParams,
  createEffectClonePatch,
  createEffectCreateParams,
  createEffectUpdatePatch,
  type EffectFieldOptions
} from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import { parseIdList, parseIncludeFor, parseNumber } from "../parse.js";
import {
  addActorFieldOptions,
  addActorIncludeOption,
  addItemGetIncludeOption,
  addEffectFieldOptions,
  addEmbeddedItemFieldOptions,
  addReservedIncludeOption
} from "./field-options.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  type StatusSetOptions,
  addStatusSetOptions,
  type WorldListOptions,
  addWorldListOptions,
  createSharedRegistrars,
  addIdempotencyKeyOption,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand,
  statusSetParams,
  worldListParams,
  DELETE_RESULT_KEY_HELP
} from "./shared.js";
import { write } from "../deps.js";

interface ActorScopeOptions {
  actorId: string;
}

interface ActorItemScopeOptions extends ActorScopeOptions {
  itemId: string;
}

interface ActorEffectScopeOptions extends ActorScopeOptions {
  effectId: string;
}

interface ActorItemEffectScopeOptions extends ActorItemScopeOptions {
  effectId: string;
}

interface ActorItemFieldOptions {
  img?: string;
  sort?: number;
  systemJson?: string;
}

interface ListActorsOptions extends WorldListOptions {
  type?: string;
}

interface GetActorOptions extends ActorScopeOptions {
  include?: string[];
}

interface GetManyActorsOptions {
  ids: string[];
  include?: string[];
}

interface CreateActorOptions extends ActorFieldOptions {
  name: string;
  type: string;
  dataJson?: string;
  include?: string[];
}

interface UpdateActorOptions extends ActorFieldOptions, ActorScopeOptions {
  patchJson?: string;
  include?: string[];
}

interface CloneActorOptions extends ActorFieldOptions, ActorScopeOptions {
  patchJson?: string;
}

interface DeleteActorOptions extends ActorScopeOptions {
  force?: boolean;
}

interface ImportActorFromCompendiumOptions {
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

interface SetActorStatusOptions extends ActorScopeOptions, StatusSetOptions {}

interface ListActorItemsOptions extends ActorScopeOptions, NameFilterOptions, PaginationOptions {
  include?: string[];
}

interface CreateActorItemOptions extends ActorScopeOptions, ActorItemFieldOptions {
  name: string;
  type: string;
  dataJson?: string;
  include?: string[];
}

interface UpdateActorItemOptions extends ActorItemScopeOptions, ActorItemFieldOptions {
  name?: string;
  patchJson?: string;
  include?: string[];
}

interface GetActorItemOptions extends ActorItemScopeOptions {
  include?: string[];
}

interface CloneActorItemOptions extends ActorItemScopeOptions, ActorItemFieldOptions {
  name?: string;
  patchJson?: string;
}

interface ImportActorItemFromCompendiumOptions extends ActorScopeOptions, ActorItemFieldOptions {
  pack: string;
  entryId: string;
  name?: string;
  patchJson?: string;
  include?: string[];
}

interface ListActorEffectsOptions extends ActorScopeOptions, NameFilterOptions, PaginationOptions {}

interface ListAppliedActorEffectsOptions extends ActorScopeOptions, PaginationOptions {}

interface CreateActorEffectOptions extends EffectFieldOptions, ActorScopeOptions {}

interface UpdateActorEffectOptions extends EffectFieldOptions, ActorEffectScopeOptions {}

interface CloneActorEffectOptions extends EffectFieldOptions, ActorEffectScopeOptions {}

interface ListActorItemEffectsOptions extends ActorItemScopeOptions, NameFilterOptions, PaginationOptions {}

interface CreateActorItemEffectOptions extends EffectFieldOptions, ActorItemScopeOptions {}

interface UpdateActorItemEffectOptions extends EffectFieldOptions, ActorItemEffectScopeOptions {}

interface CloneActorItemEffectOptions extends EffectFieldOptions, ActorItemEffectScopeOptions {}
export function registerActor({ program, dependencies }: RegistrationContext) {
  const { registerOwnershipSet, registerBatchWriteCommands } = createSharedRegistrars(dependencies);
  const actor = program.command("actor").description("Foundry actor commands");
  actor.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.actor (single/write) / .result.actors[] (list, get-many). Embedded items at .result.item / .result.items[]; effects at .result.effect / .result.effects[]."
  );

  registerBatchWriteCommands(actor, {
    prefix: "actor",
    noun: "actor",
    scope: "world",
    verbs: ["update-many", "delete-many"],
    withForce: true
  });
  registerOwnershipSet(actor, {
    idFlag: "--actor-id <actorId>",
    idKey: "actorId",
    commandName: "actor.ownership.set",
    noun: "actor"
  });
  addWorldListOptions(bindProtocolCommand(actor.command("list"), "actor.list"))
    .option("--type <type>", "Only actors of this exact type (e.g. character, npc)")
    .action(async function listActors(options: ListActorsOptions) {
      await executeRemoteCommand({
        commandName: "actor.list",
        params: {
          ...worldListParams(options),
          ...(options.type !== undefined ? { type: options.type } : {})
        },
        command: this,
        dependencies
      });
    });
  addActorIncludeOption(
    bindProtocolCommand(actor.command("get"), "actor.get").requiredOption("--actor-id <actorId>", "Actor id")
  ).action(async function getActor(options: GetActorOptions) {
    await executeRemoteCommand({
      commandName: "actor.get",
      params: {
        actorId: options.actorId,
        ...(options.include ? { include: options.include } : {})
      },
      command: this,
      dependencies
    });
  });
  addActorIncludeOption(
    bindProtocolCommand(actor.command("get-many"), "actor.get-many").requiredOption(
      "--ids <list>",
      "Comma-separated actor ids (atomic: all must exist)",
      parseIdList
    )
  ).action(async function getManyActors(options: GetManyActorsOptions) {
    await executeRemoteCommand({
      commandName: "actor.get-many",
      params: {
        ids: options.ids,
        ...(options.include ? { include: options.include } : {})
      },
      command: this,
      dependencies
    });
  });
  addReservedIncludeOption(
    addActorFieldOptions(
      addIdempotencyKeyOption(bindProtocolCommand(actor.command("create"), "actor.create"))
        .requiredOption("--name <name>", "Actor name")
        .requiredOption("--type <type>", "Actor type (e.g. character, npc)"),
      "create"
    ).option(
      "--data-json <json>",
      "Extra actor fields (e.g. flags, prototypeToken) as a JSON object (merged last)"
    ),
    "in the result"
  ).action(async function createActorCommand(options: CreateActorOptions) {
    await executeRemoteCommand({
      commandName: "actor.create",
      params: createActorCreateParams(options),
      command: this,
      dependencies
    });
  });
  addReservedIncludeOption(
    addActorFieldOptions(
      bindProtocolCommand(actor.command("update"), "actor.update")
        .requiredOption("--actor-id <actorId>", "Actor id")
        .option("--name <name>", "New actor name"),
      "update"
    ).option(
      "--patch-json <json>",
      "Extra actor patch fields (e.g. flags, prototypeToken) as a JSON object (merged last)"
    ),
    "in the result"
  ).action(async function updateActorCommand(options: UpdateActorOptions) {
    await executeRemoteCommand({
      commandName: "actor.update",
      params: createActorUpdateParams(options),
      command: this,
      dependencies
    });
  });
  addActorFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(actor.command("clone"), "actor.clone"))
      .requiredOption("--actor-id <actorId>", "Source actor id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneActorCommand(options: CloneActorOptions) {
      await executeRemoteCommand({
        commandName: "actor.clone",
        params: createActorCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(actor.command("delete"), "actor.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--actor-id <actorId>", "Actor id")
    .option("--force", "Allow deleting an actor referenced by tokens")
    .action(async function deleteActorCommand(options: DeleteActorOptions) {
      await executeRemoteCommand({
        commandName: "actor.delete",
        params: { actorId: options.actorId, ...(options.force ? { force: true } : {}) },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(
    bindProtocolCommand(actor.command("import-from-compendium"), "actor.import-from-compendium")
  )
    .addHelpText(
      "after",
      "\nThe imported actor keeps the compendium entry's id unless the world already uses it; its provenance is reported as compendiumSource."
    )
    .requiredOption("--pack <pack>", "Compendium pack id (e.g. dnd5e.monsters)")
    .requiredOption("--entry-id <entryId>", "Compendium entry id")
    .option("--folder <folder>", "Destination folder id")
    .addOption(new Option("--clear-folder", "Place at the folder root (folder = null)").conflicts("folder"))
    .option("--name <name>", "Name override for the imported actor")
    .option("--img <img>", "Portrait image override")
    .option("--token-img <tokenImg>", "Prototype token texture override (the placed token's image)")
    .addOption(new Option("--sort <sort>", "Sort override").argParser(parseNumber))
    .option("--patch-json <json>", "Extra override fields as a JSON object (merged into updateData)")
    .action(async function importActorFromCompendium(options: ImportActorFromCompendiumOptions) {
      await executeRemoteCommand({
        commandName: "actor.import-from-compendium",
        params: createActorImportParams(options),
        command: this,
        dependencies
      });
    });

  addStatusSetOptions(
    bindProtocolCommand(
      actor.command("status").description("Actor status effects (conditions)").command("set"),
      "actor.status.set"
    ).requiredOption("--actor-id <actorId>", "Actor id")
  ).action(async function setActorStatus(options: SetActorStatusOptions) {
    await executeRemoteCommand({
      commandName: "actor.status.set",
      params: { actorId: options.actorId, ...statusSetParams(options) },
      command: this,
      dependencies
    });
  });

  const actorItem = actor.command("item").description("Foundry actor embedded item commands");
  registerBatchWriteCommands(actorItem, {
    prefix: "actor.item",
    noun: "item",
    scope: "actor",
    dataHelp:
      "Item data as a JSON ARRAY of objects; each element takes what `actor item create --data-json` takes plus name and type"
  });
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(actorItem.command("list"), "actor.item.list").requiredOption(
        "--actor-id <actorId>",
        "Actor id"
      )
    ).option(
      "--include <fields>",
      "Comma-separated extra fields to include per row (allowed: flags, effects)",
      parseIncludeFor("actor.item.list")
    )
  ).action(async function listActorItems(options: ListActorItemsOptions) {
    await executeRemoteCommand({
      commandName: "actor.item.list",
      params: {
        actorId: options.actorId,
        ...nameFilterParams(options),
        ...paginationParams(options),
        ...(options.include ? { include: options.include } : {})
      },
      command: this,
      dependencies
    });
  });
  addReservedIncludeOption(
    addEmbeddedItemFieldOptions(
      addIdempotencyKeyOption(bindProtocolCommand(actorItem.command("create"), "actor.item.create"))
        .requiredOption("--actor-id <actorId>", "Actor id")
        .requiredOption("--name <name>", "Item name")
        .requiredOption("--type <type>", "Item type"),
      "create"
    ).option("--data-json <json>", "Extra item fields (e.g. flags, effects) as a JSON object (merged last)"),
    "in the result"
  ).action(async function createActorItem(options: CreateActorItemOptions) {
    await executeRemoteCommand({
      commandName: "actor.item.create",
      params: createActorItemCreateParams(options),
      command: this,
      dependencies
    });
  });
  addReservedIncludeOption(
    addEmbeddedItemFieldOptions(
      bindProtocolCommand(actorItem.command("update"), "actor.item.update")
        .requiredOption("--actor-id <actorId>", "Actor id")
        .requiredOption("--item-id <itemId>", "Item id")
        .option("--name <name>", "New item name"),
      "update"
    ).option("--patch-json <json>", "Extra item patch fields (e.g. flags) as a JSON object (merged last)"),
    "in the result"
  ).action(async function updateActorItem(options: UpdateActorItemOptions) {
    await executeRemoteCommand({
      commandName: "actor.item.update",
      params: createActorItemUpdateParams(options),
      command: this,
      dependencies
    });
  });
  addItemGetIncludeOption(
    bindProtocolCommand(actorItem.command("get"), "actor.item.get")
      .requiredOption("--actor-id <actorId>", "Actor id")
      .requiredOption("--item-id <itemId>", "Item id")
  ).action(async function getActorItem(options: GetActorItemOptions) {
    await executeRemoteCommand({
      commandName: "actor.item.get",
      params: {
        actorId: options.actorId,
        itemId: options.itemId,
        ...(options.include ? { include: options.include } : {})
      },
      command: this,
      dependencies
    });
  });
  addEmbeddedItemFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(actorItem.command("clone"), "actor.item.clone"))
      .requiredOption("--actor-id <actorId>", "Actor id")
      .requiredOption("--item-id <itemId>", "Source item id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneActorItem(options: CloneActorItemOptions) {
      await executeRemoteCommand({
        commandName: "actor.item.clone",
        params: createActorItemCloneParams(options),
        command: this,
        dependencies
      });
    });
  addReservedIncludeOption(
    addIdempotencyKeyOption(
      bindProtocolCommand(actorItem.command("import-from-compendium"), "actor.item.import-from-compendium")
    )
      .requiredOption("--actor-id <actorId>", "Actor id")
      .requiredOption("--pack <pack>", "Compendium pack id (e.g. dnd5e.items)")
      .requiredOption("--entry-id <entryId>", "Compendium entry id")
      .option("--name <name>", "Name override for the imported item")
      .option("--img <img>", "Image override (applies reliably)")
      .addOption(new Option("--sort <sort>", "Sort override").argParser(parseNumber))
      .option("--system-json <json>", "Item system override as JSON object")
      .option("--patch-json <json>", "Extra override fields as a JSON object (merged last)"),
    "in the result"
  ).action(async function importActorItemFromCompendium(options: ImportActorItemFromCompendiumOptions) {
    await executeRemoteCommand({
      commandName: "actor.item.import-from-compendium",
      params: createActorItemImportParams(options),
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(actorItem.command("delete"), "actor.item.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--actor-id <actorId>", "Actor id")
    .requiredOption("--item-id <itemId>", "Item id")
    .action(async function deleteActorItem(options: ActorItemScopeOptions) {
      await executeRemoteCommand({
        commandName: "actor.item.delete",
        params: { actorId: options.actorId, itemId: options.itemId },
        command: this,
        dependencies
      });
    });

  const actorEffect = actor.command("effect").description("Actor ActiveEffect commands");

  registerBatchWriteCommands(actorEffect, { prefix: "actor.effect", noun: "effect", scope: "actor" });
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(actorEffect.command("list"), "actor.effect.list").requiredOption(
        "--actor-id <actorId>",
        "Actor id"
      )
    )
  ).action(async function listActorEffects(options: ListActorEffectsOptions) {
    await executeRemoteCommand({
      commandName: "actor.effect.list",
      params: { actorId: options.actorId, ...nameFilterParams(options), ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  addPaginationOptions(
    bindProtocolCommand(actorEffect.command("applied"), "actor.effect.applied")
      .addHelpText("after", "\nResult key (--json): .result.effects[] (+ .result.actorId, total/hasMore).")
      .requiredOption("--actor-id <actorId>", "Actor id")
  ).action(async function listAppliedActorEffects(options: ListAppliedActorEffectsOptions) {
    await executeRemoteCommand({
      commandName: "actor.effect.applied",
      params: { actorId: options.actorId, ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(actorEffect.command("get"), "actor.effect.get")
    .requiredOption("--actor-id <actorId>", "Actor id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function getActorEffect(options: ActorEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "actor.effect.get",
        params: { actorId: options.actorId, effectId: options.effectId },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(actorEffect.command("create"), "actor.effect.create")
    ).requiredOption("--actor-id <actorId>", "Actor id"),
    "create",
    " (item parents only)"
  )
    .option("--data-json <json>", "Effect payload as JSON object (merged last, overrides typed flags)")
    .action(async function createActorEffect(options: CreateActorEffectOptions) {
      await executeRemoteCommand({
        commandName: "actor.effect.create",
        params: { actorId: options.actorId, ...createEffectCreateParams(options) },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    bindProtocolCommand(actorEffect.command("update"), "actor.effect.update")
      .requiredOption("--actor-id <actorId>", "Actor id")
      .requiredOption("--effect-id <effectId>", "Effect id"),
    "update",
    " (item parents only)"
  )
    .option("--patch-json <json>", "Effect patch as JSON object (merged last, overrides typed flags)")
    .action(async function updateActorEffect(options: UpdateActorEffectOptions) {
      await executeRemoteCommand({
        commandName: "actor.effect.update",
        params: {
          actorId: options.actorId,
          effectId: options.effectId,
          patch: createEffectUpdatePatch(options)
        },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(actorEffect.command("clone"), "actor.effect.clone"))
      .requiredOption("--actor-id <actorId>", "Actor id")
      .requiredOption("--effect-id <effectId>", "Source effect id"),
    "clone",
    " (item parents only)"
  )
    .option("--patch-json <json>", "Effect override as JSON object (merged last, overrides typed flags)")
    .action(async function cloneActorEffect(options: CloneActorEffectOptions) {
      await executeRemoteCommand({
        commandName: "actor.effect.clone",
        params: { actorId: options.actorId, effectId: options.effectId, ...createEffectClonePatch(options) },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(actorEffect.command("delete"), "actor.effect.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--actor-id <actorId>", "Actor id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function deleteActorEffect(options: ActorEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "actor.effect.delete",
        params: { actorId: options.actorId, effectId: options.effectId },
        command: this,
        dependencies
      });
    });

  const actorItemEffect = actorItem
    .command("effect")
    .description(
      "Actor-embedded-item ActiveEffect commands (deepest nesting → protocol actor.item.effect.*)"
    );

  registerBatchWriteCommands(actorItemEffect, {
    prefix: "actor.item.effect",
    noun: "effect",
    scope: "actorItem"
  });
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(actorItemEffect.command("list"), "actor.item.effect.list")
        .requiredOption("--actor-id <actorId>", "Actor id")
        .requiredOption("--item-id <itemId>", "Item id")
    )
  ).action(async function listActorItemEffects(options: ListActorItemEffectsOptions) {
    await executeRemoteCommand({
      commandName: "actor.item.effect.list",
      params: {
        actorId: options.actorId,
        itemId: options.itemId,
        ...nameFilterParams(options),
        ...paginationParams(options)
      },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(actorItemEffect.command("get"), "actor.item.effect.get")
    .requiredOption("--actor-id <actorId>", "Actor id")
    .requiredOption("--item-id <itemId>", "Item id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function getActorItemEffect(options: ActorItemEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "actor.item.effect.get",
        params: { actorId: options.actorId, itemId: options.itemId, effectId: options.effectId },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(actorItemEffect.command("create"), "actor.item.effect.create")
    )
      .requiredOption("--actor-id <actorId>", "Actor id")
      .requiredOption("--item-id <itemId>", "Item id"),
    "create"
  )
    .option("--data-json <json>", "Effect payload as JSON object (merged last, overrides typed flags)")
    .action(async function createActorItemEffect(options: CreateActorItemEffectOptions) {
      await executeRemoteCommand({
        commandName: "actor.item.effect.create",
        params: { actorId: options.actorId, itemId: options.itemId, ...createEffectCreateParams(options) },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    bindProtocolCommand(actorItemEffect.command("update"), "actor.item.effect.update")
      .requiredOption("--actor-id <actorId>", "Actor id")
      .requiredOption("--item-id <itemId>", "Item id")
      .requiredOption("--effect-id <effectId>", "Effect id"),
    "update"
  )
    .option("--patch-json <json>", "Effect patch as JSON object (merged last, overrides typed flags)")
    .action(async function updateActorItemEffect(options: UpdateActorItemEffectOptions) {
      await executeRemoteCommand({
        commandName: "actor.item.effect.update",
        params: {
          actorId: options.actorId,
          itemId: options.itemId,
          effectId: options.effectId,
          patch: createEffectUpdatePatch(options)
        },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(actorItemEffect.command("clone"), "actor.item.effect.clone"))
      .requiredOption("--actor-id <actorId>", "Actor id")
      .requiredOption("--item-id <itemId>", "Item id")
      .requiredOption("--effect-id <effectId>", "Source effect id"),
    "clone"
  )
    .option("--patch-json <json>", "Effect override as JSON object (merged last, overrides typed flags)")
    .action(async function cloneActorItemEffect(options: CloneActorItemEffectOptions) {
      await executeRemoteCommand({
        commandName: "actor.item.effect.clone",
        params: {
          actorId: options.actorId,
          itemId: options.itemId,
          effectId: options.effectId,
          ...createEffectClonePatch(options)
        },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(actorItemEffect.command("delete"), "actor.item.effect.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--actor-id <actorId>", "Actor id")
    .requiredOption("--item-id <itemId>", "Item id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function deleteActorItemEffect(options: ActorItemEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "actor.item.effect.delete",
        params: { actorId: options.actorId, itemId: options.itemId, effectId: options.effectId },
        command: this,
        dependencies
      });
    });
}
