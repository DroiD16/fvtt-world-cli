import { TABLE_ROLL_MODES } from "@fvtt-world-cli/protocol";
import { Option } from "commander";

import {
  createTableCloneParams,
  createTableCreateParams,
  createTableResultCloneParams,
  createTableResultCreateParams,
  createTableResultUpdateParams,
  createTableUpdateParams
} from "../params.js";
import { parseIdList, parsePositiveInt, parseResultRange } from "../parse.js";
import { addTableFieldOptions, addTableResultFieldOptions } from "./field-options.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  addWorldListOptions,
  createSharedRegistrars,
  addIdempotencyKeyOption,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand,
  worldListParams,
  DELETE_RESULT_KEY_HELP,
  remoteActions
} from "./shared.js";

interface TableScopeOptions {
  tableId: string;
}

interface TableResultScopeOptions extends TableScopeOptions {
  resultId: string;
}

interface GetManyTablesOptions {
  ids: string[];
}

interface DrawFromTableOptions extends TableScopeOptions {
  count?: number;
  rollMode?: string;
  chat: boolean;
  recursive: boolean;
}

interface ListTableResultsOptions extends NameFilterOptions, PaginationOptions {
  tableId?: string;
}

export function registerTable({ program, dependencies }: RegistrationContext) {
  const remote = remoteActions(dependencies);
  const { registerOwnershipSet, registerCompendiumImport } = createSharedRegistrars(dependencies);
  const table = program.command("table").description("Foundry roll table commands");

  const TABLE_RESULT_KEY_HELP =
    "rows at .result.result / .result.results[] (+ .result.tableId; rows also ride inside .result.table.results[] on a table read)";

  table.addHelpText(
    "afterAll",
    `\nResult key (--json): .result.table / .result.tables[] (list, get-many); ${TABLE_RESULT_KEY_HELP}.`
  );
  registerOwnershipSet(table, {
    idFlag: "--table-id <tableId>",
    idKey: "tableId",
    commandName: "table.ownership.set",
    noun: "table"
  });
  addWorldListOptions(bindProtocolCommand(table.command("list"), "table.list")).action(
    remote(worldListParams)
  );
  bindProtocolCommand(table.command("get"), "table.get")
    .requiredOption("--table-id <tableId>", "Roll table id")
    .action(remote((options: TableScopeOptions) => ({ tableId: options.tableId })));
  bindProtocolCommand(table.command("get-many"), "table.get-many")
    .requiredOption("--ids <list>", "Comma-separated roll table ids (atomic: all must exist)", parseIdList)
    .action(remote((options: GetManyTablesOptions) => ({ ids: options.ids })));
  addTableFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(table.command("create"), "table.create")).requiredOption(
      "--name <name>",
      "Roll table name"
    ),
    "create"
  )
    .option(
      "--results-json <json>",
      'Inline results as a JSON array; each entry REQUIRES `range` ([low, high]), e.g. [{"name":"Sword","range":[1,3]}]'
    )
    .option("--data-json <json>", "Extra table fields (e.g. flags) as a JSON object (merged last)")
    .action(remote(createTableCreateParams));
  addTableFieldOptions(
    bindProtocolCommand(table.command("update"), "table.update")
      .requiredOption("--table-id <tableId>", "Roll table id")
      .option("--name <name>", "New table name"),
    "update"
  )
    .option("--patch-json <json>", "Extra table patch fields (e.g. flags) as a JSON object (merged last)")
    .action(remote(createTableUpdateParams));
  addTableFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(table.command("clone"), "table.clone"))
      .requiredOption("--table-id <tableId>", "Source roll table id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(remote(createTableCloneParams));
  bindProtocolCommand(table.command("delete"), "table.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--table-id <tableId>", "Roll table id")
    .action(remote((options: TableScopeOptions) => ({ tableId: options.tableId })));

  bindProtocolCommand(table.command("draw"), "table.draw")
    .requiredOption("--table-id <tableId>", "Roll table id")
    .addHelpText(
      "after",
      "\nResult key (--json): .result.results[] (the drawn rows, each carrying its own owning tableId; there is NO .result.table) plus .result.complete/.mutation/.roll/.availableBefore/.availableAfter/.chatMessages (and .failure on a partial commit)."
    )
    .requiredOption(
      "--idempotency-key <key>",
      "REQUIRED: client-supplied key so a retried draw returns the original result instead of drawing again. Reuse the SAME key across retries of one draw."
    )
    .addOption(
      new Option(
        "--count <n>",
        "Number of draw ITERATIONS, max 100 (>1 uses RollTable#drawMany); each iteration can return several rows, so results are not capped at this number"
      ).argParser(parsePositiveInt)
    )
    .addOption(
      new Option(
        "--roll-mode <mode>",
        "Chat visibility of the draw message (translated per Foundry version; default public)"
      ).choices([...TABLE_ROLL_MODES])
    )
    .option("--no-chat", "Do not post Foundry's draw message to chat")
    .option("--no-recursive", "Do not roll into nested roll-table results")
    .action(
      remote((options: DrawFromTableOptions) => ({
        tableId: options.tableId,
        ...(options.count !== undefined ? { count: options.count } : {}),
        ...(options.rollMode !== undefined ? { rollMode: options.rollMode } : {}),

        ...(options.chat === false ? { chat: false } : {}),
        ...(options.recursive === false ? { recursive: false } : {})
      }))
    );

  addIdempotencyKeyOption(bindProtocolCommand(table.command("reset"), "table.reset"))
    .requiredOption("--table-id <tableId>", "Roll table id")
    .addHelpText("after", "\nResult key (--json): .result.table plus .result.tableId/.reset/.changedCount.")
    .action(remote((options: TableScopeOptions) => ({ tableId: options.tableId })));

  const tableResult = table.command("result").description("Roll-table row (result) commands");
  tableResult.addHelpText("afterAll", `\nResult key (--json): ${TABLE_RESULT_KEY_HELP}.`);
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(tableResult.command("list"), "table.result.list")
        // --table-id is OPTIONAL: omit it to list rows across ALL roll tables.
        .option("--table-id <tableId>", "Roll table id (omit to list across all roll tables)")
    )
  ).action(
    remote((options: ListTableResultsOptions) => ({
      ...(options.tableId !== undefined ? { tableId: options.tableId } : {}),
      ...nameFilterParams(options),
      ...paginationParams(options)
    }))
  );
  bindProtocolCommand(tableResult.command("get"), "table.result.get")
    .requiredOption("--table-id <tableId>", "Roll table id")
    .requiredOption("--result-id <resultId>", "Result (row) id")
    .action(
      remote((options: TableResultScopeOptions) => ({ tableId: options.tableId, resultId: options.resultId }))
    );
  addTableResultFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(tableResult.command("create"), "table.result.create"))
      .requiredOption("--table-id <tableId>", "Roll table id")
      .requiredOption(
        "--range <low,high>",
        "REQUIRED two-integer ASCENDING roll range, e.g. 1,3 (a single-value row uses the same number twice: 3,3)",
        parseResultRange
      ),
    "create"
  )
    .option("--data-json <json>", "Extra row fields (e.g. flags) as a JSON object (merged last)")
    .action(remote(createTableResultCreateParams));
  addTableResultFieldOptions(
    bindProtocolCommand(tableResult.command("update"), "table.result.update")
      .requiredOption("--table-id <tableId>", "Roll table id")
      .requiredOption("--result-id <resultId>", "Result (row) id")
      .addOption(
        new Option("--range <low,high>", "New two-integer ascending roll range, e.g. 1,3").argParser(
          parseResultRange
        )
      ),
    "update"
  )
    .option("--patch-json <json>", "Extra row patch fields (e.g. flags) as a JSON object (merged last)")
    .action(remote(createTableResultUpdateParams));
  addTableResultFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(tableResult.command("clone"), "table.result.clone"))
      .requiredOption("--table-id <tableId>", "Roll table id")
      .requiredOption("--result-id <resultId>", "Source result (row) id")
      .addOption(
        new Option("--range <low,high>", "Range override (two ascending integers), e.g. 4,6").argParser(
          parseResultRange
        )
      ),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(remote(createTableResultCloneParams));
  bindProtocolCommand(tableResult.command("delete"), "table.result.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--table-id <tableId>", "Roll table id")
    .requiredOption("--result-id <resultId>", "Result (row) id")
    .action(
      remote((options: TableResultScopeOptions) => ({ tableId: options.tableId, resultId: options.resultId }))
    );

  registerCompendiumImport(table, {
    commandName: "table.import-from-compendium",
    noun: "roll table",
    packExample: "dnd5e.tables"
  });
}
