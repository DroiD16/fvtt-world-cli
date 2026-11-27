import {
  MACRO_EXECUTE_TIMEOUT_DEFAULT_MS,
  MACRO_EXECUTE_TIMEOUT_MAX_MS,
  SERIALIZE_OMISSIONS_MAX
} from "@fvtt-world-cli/protocol";
import { Option } from "commander";

import {
  createMacroCloneParams,
  createMacroCreateParams,
  createMacroExecuteParams,
  createMacroUpdateParams,
  resolveMacroCommandBody
} from "../params.js";
import { DEFAULT_REQUEST_TIMEOUT_MS } from "../bridge/session-store.js";
import { executeRemoteCommand } from "../exec.js";
import { AWAIT_FLOOR_MARGIN_MS } from "../park-polling.js";
import { parseIdList, parsePositiveInt } from "../parse.js";
import { addMacroFieldOptions } from "./field-options.js";
import {
  type RegistrationContext,
  type WorldListOptions,
  addWorldListOptions,
  createSharedRegistrars,
  addIdempotencyKeyOption,
  worldListParams,
  DELETE_RESULT_KEY_HELP
} from "./shared.js";
import { write } from "../deps.js";

interface MacroCloneOptions {
  macroId: string;
  name?: string;
  type?: string;
  command?: string;
  commandFile?: string;
  commandStdin?: boolean;
  img?: string;
  folder?: string;
  clearFolder?: boolean;
  scope?: string;
  patchJson?: string;
}

export function registerMacro({ program, dependencies }: RegistrationContext) {
  const { registerOwnershipSet, registerCompendiumImport } = createSharedRegistrars(dependencies);
  const macro = program.command("macro").description("Foundry macro commands");
  macro.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.macro (single/write) / .result.macros[] (list, get-many)." +
      '\n`approver` is the stored Foundry field: null, a user id, or "required" for a macro waiting' +
      " for a Gamemaster. `foundryApproved` is DERIVED from it and from the author's role" +
      " (Macro#isApproved): a script macro that reads false runs for its author only. Both read null" +
      " on a Foundry version without macro approval."
  );
  registerOwnershipSet(macro, {
    idFlag: "--macro-id <macroId>",
    idKey: "macroId",
    commandName: "macro.ownership.set",
    noun: "macro"
  });
  addWorldListOptions(macro.command("list")).action(async function listMacros(options: WorldListOptions) {
    await executeRemoteCommand({
      commandName: "macro.list",
      params: worldListParams(options),
      command: this,
      dependencies
    });
  });
  macro
    .command("get")
    .requiredOption("--macro-id <macroId>", "Macro id")
    .action(async function getMacro(options: { macroId: string }) {
      await executeRemoteCommand({
        commandName: "macro.get",
        params: { macroId: options.macroId },
        command: this,
        dependencies
      });
    });
  macro
    .command("get-many")
    .requiredOption("--ids <list>", "Comma-separated macro ids (atomic: all must exist)", parseIdList)
    .action(async function getManyMacros(options: { ids: string[] }) {
      await executeRemoteCommand({
        commandName: "macro.get-many",
        params: { ids: options.ids },
        command: this,
        dependencies
      });
    });
  addMacroFieldOptions(
    addIdempotencyKeyOption(macro.command("create")).requiredOption("--name <name>", "Macro name"),
    "create"
  )
    .option("--data-json <json>", "Extra macro fields (e.g. flags) as a JSON object (merged last)")
    .action(async function createMacroCommand(options: {
      name: string;
      type?: string;
      command?: string;
      commandFile?: string;
      commandStdin?: boolean;
      img?: string;
      folder?: string;
      clearFolder?: boolean;
      scope?: string;
      dataJson?: string;
    }) {
      const command = await resolveMacroCommandBody(options, dependencies);
      await executeRemoteCommand({
        commandName: "macro.create",
        params: createMacroCreateParams({ ...options, command }),
        command: this,
        dependencies
      });
    });
  addMacroFieldOptions(
    macro
      .command("update")
      .requiredOption("--macro-id <macroId>", "Macro id")
      .option("--name <name>", "New macro name"),
    "update"
  )
    .option("--patch-json <json>", "Extra macro patch fields (e.g. flags) as a JSON object (merged last)")
    .action(async function updateMacroCommand(options: {
      macroId: string;
      name?: string;
      type?: string;
      command?: string;
      commandFile?: string;
      commandStdin?: boolean;
      img?: string;
      folder?: string;
      clearFolder?: boolean;
      scope?: string;
      patchJson?: string;
    }) {
      const command = await resolveMacroCommandBody(options, dependencies);
      await executeRemoteCommand({
        commandName: "macro.update",
        params: createMacroUpdateParams({ ...options, command }),
        command: this,
        dependencies
      });
    });
  addMacroFieldOptions(
    addIdempotencyKeyOption(macro.command("clone"))
      .requiredOption("--macro-id <macroId>", "Source macro id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneMacroCommand(options: MacroCloneOptions) {
      const command = await resolveMacroCommandBody(options, dependencies);
      await executeRemoteCommand({
        commandName: "macro.clone",
        params: createMacroCloneParams({ ...options, command }),
        command: this,
        dependencies
      });
    });
  macro
    .command("delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--macro-id <macroId>", "Macro id")
    .action(async function deleteMacro(options: { macroId: string }) {
      await executeRemoteCommand({
        commandName: "macro.delete",
        params: { macroId: options.macroId },
        command: this,
        dependencies
      });
    });

  macro
    .command("execute")
    .description("Run a macro in the GM client and wait for it to finish")
    .requiredOption("--macro-id <macroId>", "Macro id")
    .option("--actor-id <actorId>", "Actor the macro receives as its `actor`/speaker")
    .option("--scene-id <sceneId>", "Scene the token belongs to (required with --token-id)")
    .option("--token-id <tokenId>", "Token the macro receives as its `token` (needs --scene-id)")
    .option("--args-json <json>", "Extra scope values as a JSON object, reachable as `scope` in the macro")
    .addOption(
      new Option(
        "--macro-timeout-ms <ms>",
        `How long the GM client waits for the macro, in ms (default ${MACRO_EXECUTE_TIMEOUT_DEFAULT_MS}, max ${MACRO_EXECUTE_TIMEOUT_MAX_MS}). The CLI waits ${AWAIT_FLOOR_MARGIN_MS / 1000} s longer; the daemon's forward timeout (bridge serve --request-timeout-ms, default ${DEFAULT_REQUEST_TIMEOUT_MS}) still applies.`
      ).argParser(parsePositiveInt)
    )
    .addHelpText(
      "after",
      `\nResult key (--json): .result.returned (the macro's return value), .result.macroId, .result.type, .result.chatMessageIds and .result.chatCapture.` +
        `\nA return value node with no JSON form (a function, an own accessor, a circular reference) comes back as {"$unserializable": "<reason>"} and is listed in .result.returnedOmissions (at most ${SERIALIZE_OMISSIONS_MAX} entries); a return value over the size limits is dropped and explained in .result.returnedOmitted.`
    )
    .action(async function executeMacroCommand(options: {
      macroId: string;
      actorId?: string;
      sceneId?: string;
      tokenId?: string;
      argsJson?: string;
      macroTimeoutMs?: number;
    }) {
      await executeRemoteCommand({
        commandName: "macro.execute",
        params: createMacroExecuteParams(options),
        command: this,
        dependencies
      });
    });

  macro
    .command("approve")
    .description("Give a script macro Foundry's approval, so users other than its author can run it")
    .requiredOption("--macro-id <macroId>", "Macro id")
    .addHelpText(
      "after",
      "\nResult key (--json): .result.macro and .result.changed (false for a macro Foundry already counts as approved; nothing is written then)."
    )
    .action(async function approveMacroCommand(options: { macroId: string }) {
      await executeRemoteCommand({
        commandName: "macro.approve",
        params: { macroId: options.macroId },
        command: this,
        dependencies
      });
    });
  macro
    .command("approve-many")
    .description(
      "Give many script macros Foundry's approval in ONE call (an already approved macro reports `unchanged`)"
    )
    .requiredOption("--ids <list>", "Comma-separated macro ids", parseIdList)
    .addHelpText(
      "after",
      "\nResult key (--json): .result.complete and .result.outcomes[] ({index, id, status, name} per element), plus .result.failure on a partial commit."
    )
    .action(async function approveManyMacros(options: { ids: string[] }) {
      await executeRemoteCommand({
        commandName: "macro.approve-many",
        params: { ids: options.ids },
        command: this,
        dependencies
      });
    });

  registerCompendiumImport(macro, {
    commandName: "macro.import-from-compendium",
    noun: "macro",
    packExample: "mymodule.macros"
  });
}
