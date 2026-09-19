import { executeRemoteCommand } from "../exec.js";
import { parseCompendiumFieldsList, parseCompendiumIncludeFields } from "../parse.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand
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

export function registerCompendium({ program, dependencies }: RegistrationContext) {
  const compendium = program.command("compendium").description("Foundry compendium pack commands (read)");
  compendium.addHelpText(
    "after",
    "\nResult key (--json): .result.packs[] (list), .result.entries[] (index), .result.document (get — Foundry's raw source object)."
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
  bindProtocolCommand(compendium.command("get"), "compendium.get")
    .requiredOption("--pack <pack>", "Compendium pack id")
    .requiredOption("--entry-id <entryId>", "Compendium entry id")
    .option(
      "--include <fields>",
      "Comma-separated extra fields to include (allowed: effects)",
      parseCompendiumIncludeFields
    )
    .action(async function getCompendiumEntry(options: GetCompendiumEntryOptions) {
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
}
