import { Option } from "commander";

import {
  createActorCloneParams,
  createActorCreateParams,
  createActorImportParams,
  createActorItemImportParams,
  createActorUpdateParams
} from "../params.js";
import { parseIdList, parseNumber } from "../parse.js";
import { addActorFieldOptions, addActorIncludeOption, addReservedIncludeOption } from "./field-options.js";
import { createEmbeddedItemRegistrars, registerEffectCommands } from "./embedded.js";
import {
  type RegistrationContext,
  type StatusSetOptions,
  addStatusSetOptions,
  type WorldListOptions,
  addWorldListOptions,
  createSharedRegistrars,
  addIdempotencyKeyOption,
  bindProtocolCommand,
  statusSetParams,
  worldListParams,
  DELETE_RESULT_KEY_HELP,
  remoteActions
} from "./shared.js";

interface ActorScopeOptions {
  actorId: string;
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

interface DeleteActorOptions extends ActorScopeOptions {
  force?: boolean;
}

interface SetActorStatusOptions extends ActorScopeOptions, StatusSetOptions {}

export function registerActor({ program, dependencies }: RegistrationContext) {
  const remote = remoteActions(dependencies);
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
    .action(
      remote((options: ListActorsOptions) => ({
        ...worldListParams(options),
        ...(options.type !== undefined ? { type: options.type } : {})
      }))
    );
  addActorIncludeOption(
    bindProtocolCommand(actor.command("get"), "actor.get").requiredOption("--actor-id <actorId>", "Actor id")
  ).action(
    remote((options: GetActorOptions) => ({
      actorId: options.actorId,
      ...(options.include ? { include: options.include } : {})
    }))
  );
  addActorIncludeOption(
    bindProtocolCommand(actor.command("get-many"), "actor.get-many").requiredOption(
      "--ids <list>",
      "Comma-separated actor ids (atomic: all must exist)",
      parseIdList
    )
  ).action(
    remote((options: GetManyActorsOptions) => ({
      ids: options.ids,
      ...(options.include ? { include: options.include } : {})
    }))
  );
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
  ).action(remote(createActorCreateParams));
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
  ).action(remote(createActorUpdateParams));
  addActorFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(actor.command("clone"), "actor.clone"))
      .requiredOption("--actor-id <actorId>", "Source actor id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(remote(createActorCloneParams));
  bindProtocolCommand(actor.command("delete"), "actor.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--actor-id <actorId>", "Actor id")
    .option("--force", "Allow deleting an actor referenced by tokens")
    .action(
      remote((options: DeleteActorOptions) => ({
        actorId: options.actorId,
        ...(options.force ? { force: true } : {})
      }))
    );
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
    .action(remote(createActorImportParams));

  addStatusSetOptions(
    bindProtocolCommand(
      actor.command("status").description("Actor status effects (conditions)").command("set"),
      "actor.status.set"
    ).requiredOption("--actor-id <actorId>", "Actor id")
  ).action(
    remote((options: SetActorStatusOptions) => ({ actorId: options.actorId, ...statusSetParams(options) }))
  );

  const actorItem = actor.command("item").description("Foundry actor embedded item commands");
  registerBatchWriteCommands(actorItem, {
    prefix: "actor.item",
    noun: "item",
    scope: "actor",
    dataHelp:
      "Item data as a JSON ARRAY of objects; each element takes what `actor item create --data-json` takes plus name and type"
  });
  const itemCommands = createEmbeddedItemRegistrars(
    actorItem,
    { prefix: "actor.item", scope: "actor" },
    dependencies
  );
  itemCommands.list({ withInclude: true });
  itemCommands.create();
  itemCommands.update();
  itemCommands.get();
  itemCommands.clone();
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
  ).action(remote(createActorItemImportParams));
  itemCommands.delete();

  registerEffectCommands(
    actor.command("effect").description("Actor ActiveEffect commands"),
    {
      prefix: "actor.effect",
      scope: "actor",
      appliedResultKey: "actorId",
      transferNote: " (item parents only)"
    },
    dependencies
  );

  const actorItemEffect = actorItem
    .command("effect")
    .description(
      "Actor-embedded-item ActiveEffect commands (deepest nesting → protocol actor.item.effect.*)"
    );

  registerEffectCommands(actorItemEffect, { prefix: "actor.item.effect", scope: "actorItem" }, dependencies);
}
