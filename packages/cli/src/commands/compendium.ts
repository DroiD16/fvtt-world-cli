import type { Command } from "commander";

import { executeRemoteCommand } from "../exec.js";
import { parseCompendiumFieldsList, parseIdList, parseIncludeFor } from "../parse.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand,
  protocolCommandOf
} from "./shared.js";

interface IndexCompendiumOptions extends NameFilterOptions, PaginationOptions {
  pack: string;
  exact?: boolean;
  fields?: string[];
}

interface GetCompendiumEntryOptions {
  pack: string;
  entryId: string;
  include?: string[];
}

interface GetManyCompendiumEntriesOptions {
  pack: string;
  ids: string[];
  include?: string[];
}

function addCompendiumIncludeOption(command: Command): Command {
  return command.option(
    "--include <fields>",
    "Comma-separated extra fields to include (allowed: effects)",
    parseIncludeFor(protocolCommandOf(command))
  );
}

export function registerCompendium({ program, dependencies }: RegistrationContext) {
  const compendium = program.command("compendium").description("Foundry compendium pack commands (read)");
  compendium.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.packs[] (list), .result.entries[] (index), .result.document (get — Foundry's raw source object plus id, compendiumSource and duplicateSource), .result.entries[] (get-many — one get result per requested id, in request order)."
  );
  addPaginationOptions(bindProtocolCommand(compendium.command("list"), "compendium.list")).action(
    async function listCompendiums(options: PaginationOptions) {
      await executeRemoteCommand({
        commandName: "compendium.list",
        params: paginationParams(options),
        command: this,
        dependencies
      });
    }
  );
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(compendium.command("index"), "compendium.index").requiredOption(
        "--pack <pack>",
        "Compendium pack id"
      )
    )
  )
    .option("--exact", "Match the --name filter as a case-insensitive full-string equality (not substring)")
    .option(
      "--fields <list>",
      "Comma-separated extra index dot-paths to include (via pack.getIndex({fields})), returned at their paths",
      parseCompendiumFieldsList
    )
    .action(async function indexCompendium(options: IndexCompendiumOptions) {
      await executeRemoteCommand({
        commandName: "compendium.index",
        params: {
          pack: options.pack,
          ...nameFilterParams(options),
          ...(options.exact ? { exact: true } : {}),
          ...(options.fields && options.fields.length ? { fields: options.fields } : {}),
          ...paginationParams(options)
        },
        command: this,
        dependencies
      });
    });
  addCompendiumIncludeOption(
    bindProtocolCommand(compendium.command("get"), "compendium.get")
      .requiredOption("--pack <pack>", "Compendium pack id")
      .requiredOption("--entry-id <entryId>", "Compendium entry id")
      .addHelpText(
        "after",
        "\nA UUID Compendium.<scope>.<pack>.<Type>.<entryId> splits into --pack <scope>.<pack> and --entry-id <entryId>."
      )
  ).action(async function getCompendiumEntry(options: GetCompendiumEntryOptions) {
    await executeRemoteCommand({
      commandName: "compendium.get",
      params: {
        pack: options.pack,
        entryId: options.entryId,
        ...(options.include ? { include: options.include } : {})
      },
      command: this,
      dependencies
    });
  });
  addCompendiumIncludeOption(
    bindProtocolCommand(compendium.command("get-many"), "compendium.get-many")
      .requiredOption("--pack <pack>", "Compendium pack id")
      .requiredOption("--ids <list>", "Comma-separated entry ids (atomic: all must exist)", parseIdList)
  ).action(async function getManyCompendiumEntries(options: GetManyCompendiumEntriesOptions) {
    await executeRemoteCommand({
      commandName: "compendium.get-many",
      params: {
        pack: options.pack,
        ids: options.ids,
        ...(options.include ? { include: options.include } : {})
      },
      command: this,
      dependencies
    });
  });
}
