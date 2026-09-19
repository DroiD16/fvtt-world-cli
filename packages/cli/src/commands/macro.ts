import { MACRO_EXECUTE_TIMEOUT_DEFAULT_MS, MACRO_EXECUTE_TIMEOUT_MAX_MS } from "@fvtt-world-cli/protocol";
import { Option } from "commander";

import {
  createMacroCloneParams,
  createMacroCreateParams,
  createMacroExecuteParams,
  createMacroUpdateParams,
  resolveMacroCommandBody
} from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import { parseIdList, parsePositiveInt } from "../parse.js";
import { addMacroFieldOptions } from "./field-options.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  createSharedRegistrars,
  addIdempotencyKeyOption,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand
} from "./shared.js";
import { write } from "../deps.js";

interface MacroScopeOptions {
  macroId: string;
}

interface MacroFieldOptions {
  type?: string;
  command?: string;
  commandFile?: string;
  commandStdin?: boolean;
  img?: string;
  folder?: string;
  clearFolder?: boolean;
  scope?: string;
}

interface ListMacrosOptions extends NameFilterOptions, PaginationOptions {}

interface GetManyMacrosOptions {
  ids: string[];
}

interface CreateMacroOptions extends MacroFieldOptions {
  name: string;
  dataJson?: string;
}

interface UpdateMacroOptions extends MacroScopeOptions, MacroFieldOptions {
  name?: string;
  patchJson?: string;
}

interface CloneMacroOptions extends MacroScopeOptions, MacroFieldOptions {
  name?: string;
}

interface ExecuteMacroOptions extends MacroScopeOptions {
  actorId?: string;
  sceneId?: string;
  tokenId?: string;
  argsJson?: string;
  macroTimeoutMs?: number;
}

export function registerMacro({ program, dependencies }: RegistrationContext) {
  const { registerOwnershipSet, registerCompendiumImport } = createSharedRegistrars(dependencies);
  const macro = program.command("macro").description("Foundry macro commands");
  macro.addHelpText(
    "after",
    "\nResult key (--json): .result.macro (single/write) / .result.macros[] (list, get-many)."
  );
  registerOwnershipSet(macro, {
    idFlag: "--macro-id <macroId>",
    idKey: "macroId",
    commandName: "macro.ownership.set",
    noun: "macro"
  });
  addNameFilterOption(addPaginationOptions(bindProtocolCommand(macro.command("list"), "macro.list"))).action(
    async function listMacros(options: ListMacrosOptions) {
      await executeRemoteCommand({
        commandName: "macro.list",
        params: { ...nameFilterParams(options), ...paginationParams(options) },
        command: this,
        dependencies
      });
    }
  );
  bindProtocolCommand(macro.command("get"), "macro.get")
    .requiredOption("--macro-id <macroId>", "Macro id")
    .action(async function getMacro(options: MacroScopeOptions) {
      await executeRemoteCommand({
        commandName: "macro.get",
        params: { macroId: options.macroId },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(macro.command("get-many"), "macro.get-many")
    .requiredOption("--ids <list>", "Comma-separated macro ids (atomic: all must exist)", parseIdList)
    .action(async function getManyMacros(options: GetManyMacrosOptions) {
      await executeRemoteCommand({
        commandName: "macro.get-many",
        params: { ids: options.ids },
        command: this,
        dependencies
      });
    });
  addMacroFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(macro.command("create"), "macro.create")).requiredOption(
      "--name <name>",
      "Macro name"
    ),
    "create"
  )
    .option("--data-json <json>", "Extra macro fields (e.g. flags) as a JSON object (merged last)")
    .action(async function createMacroCommand(options: CreateMacroOptions) {
      const command = await resolveMacroCommandBody(options, dependencies);
      await executeRemoteCommand({
        commandName: "macro.create",
        params: createMacroCreateParams({ ...options, command }),
        command: this,
        dependencies
      });
    });
  addMacroFieldOptions(
    bindProtocolCommand(macro.command("update"), "macro.update")
      .requiredOption("--macro-id <macroId>", "Macro id")
      .option("--name <name>", "New macro name"),
    "update"
  )
    .option("--patch-json <json>", "Extra macro patch fields (e.g. flags) as a JSON object (merged last)")
    .action(async function updateMacroCommand(options: UpdateMacroOptions) {
      const command = await resolveMacroCommandBody(options, dependencies);
      await executeRemoteCommand({
        commandName: "macro.update",
        params: createMacroUpdateParams({ ...options, command }),
        command: this,
        dependencies
      });
    });
  addMacroFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(macro.command("clone"), "macro.clone"))
      .requiredOption("--macro-id <macroId>", "Source macro id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  ).action(async function cloneMacroCommand(options: CloneMacroOptions) {
    const command = await resolveMacroCommandBody(options, dependencies);
    await executeRemoteCommand({
      commandName: "macro.clone",
      params: createMacroCloneParams({ ...options, command }),
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(macro.command("delete"), "macro.delete")
    .requiredOption("--macro-id <macroId>", "Macro id")
    .action(async function deleteMacro(options: MacroScopeOptions) {
      await executeRemoteCommand({
        commandName: "macro.delete",
        params: { macroId: options.macroId },
        command: this,
        dependencies
      });
    });

  bindProtocolCommand(macro.command("execute"), "macro.execute")
    .requiredOption("--macro-id <macroId>", "Macro id")
    .option("--actor-id <actorId>", "Actor the macro receives as its `actor`/speaker")
    .option("--scene-id <sceneId>", "Scene the token belongs to (required with --token-id)")
    .option("--token-id <tokenId>", "Token the macro receives as its `token` (needs --scene-id)")
    .option("--args-json <json>", "Extra scope values as a JSON object, reachable as `scope` in the macro")
    .addOption(
      new Option(
        "--macro-timeout-ms <ms>",
        `How long the GM client waits for the macro, in ms (default ${MACRO_EXECUTE_TIMEOUT_DEFAULT_MS}, max ${MACRO_EXECUTE_TIMEOUT_MAX_MS}). Raise the global --timeout-ms above it, or the CLI stops waiting before MACRO_TIMEOUT can be reported.`
      ).argParser(parsePositiveInt)
    )
    .action(async function executeMacroCommand(options: ExecuteMacroOptions) {
      await executeRemoteCommand({
        commandName: "macro.execute",
        params: createMacroExecuteParams(options),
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
