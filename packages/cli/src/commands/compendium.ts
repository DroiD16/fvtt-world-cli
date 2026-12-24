import type { Command } from "commander";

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
  protocolCommandOf,
  remoteActions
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
  const remote = remoteActions(dependencies);
  const compendium = program.command("compendium").description("Foundry compendium pack commands (read)");
  compendium.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.packs[] (list), .result.entries[] (index), .result.document (get — Foundry's raw source object plus id, compendiumSource and duplicateSource), .result.entries[] (get-many — one get result per requested id, in request order)."
  );
  addPaginationOptions(bindProtocolCommand(compendium.command("list"), "compendium.list")).action(
    remote(paginationParams)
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
    .action(
      remote((options: IndexCompendiumOptions) => ({
        pack: options.pack,
        ...nameFilterParams(options),
        ...(options.exact ? { exact: true } : {}),
        ...(options.fields && options.fields.length ? { fields: options.fields } : {}),
        ...paginationParams(options)
      }))
    );
  addCompendiumIncludeOption(
    bindProtocolCommand(compendium.command("get"), "compendium.get")
      .requiredOption("--pack <pack>", "Compendium pack id")
      .requiredOption("--entry-id <entryId>", "Compendium entry id")
      .addHelpText(
        "after",
        "\nA UUID Compendium.<scope>.<pack>.<Type>.<entryId> splits into --pack <scope>.<pack> and --entry-id <entryId>."
      )
  ).action(
    remote((options: GetCompendiumEntryOptions) => ({
      pack: options.pack,
      entryId: options.entryId,
      ...(options.include ? { include: options.include } : {})
    }))
  );
  addCompendiumIncludeOption(
    bindProtocolCommand(compendium.command("get-many"), "compendium.get-many")
      .requiredOption("--pack <pack>", "Compendium pack id")
      .requiredOption("--ids <list>", "Comma-separated entry ids (atomic: all must exist)", parseIdList)
  ).action(
    remote((options: GetManyCompendiumEntriesOptions) => ({
      pack: options.pack,
      ids: options.ids,
      ...(options.include ? { include: options.include } : {})
    }))
  );
}
