import { Option } from "commander";

import {
  createJournalCategoryCreateParams,
  createJournalCategoryUpdateParams,
  createJournalPageCreateParams,
  createJournalPageUpdateParams,
  createJournalCloneParams,
  createJournalCreateParams,
  createJournalUpdateParams,
  booleanField,
  type JournalCategoryFieldOptions,
  type JournalPageFieldOptions
} from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import { parseBoolean, parseCsvList, parseIdList } from "../parse.js";
import {
  JOURNAL_CATEGORY_NAME_HELP,
  addJournalCategoryFieldOptions,
  addJournalFieldOptions,
  addJournalPageFieldOptions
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

interface JournalScopeOptions {
  journalId: string;
}

interface JournalCategoryScopeOptions extends JournalScopeOptions {
  categoryId: string;
}

interface JournalPageScopeOptions extends JournalScopeOptions {
  pageId: string;
}

interface JournalFieldOptions {
  folder?: string;
  clearFolder?: boolean;
  sort?: number;
}

interface GetManyJournalsOptions {
  ids: string[];
}

interface CreateJournalOptions extends JournalFieldOptions {
  name: string;
  pagesJson?: string;
  dataJson?: string;
}

interface UpdateJournalOptions extends JournalScopeOptions, JournalFieldOptions {
  name?: string;
  pagesJson?: string;
  deletePageIds?: string[];
  patchJson?: string;
}

interface CloneJournalOptions extends JournalScopeOptions, JournalFieldOptions {
  name?: string;
  patchJson?: string;
}

interface ListJournalPagesOptions extends JournalScopeOptions, NameFilterOptions, PaginationOptions {}

interface CreateJournalPageOptions extends JournalPageFieldOptions, JournalScopeOptions {
  name: string;
  type: string;
  dataJson?: string;
}

interface UpdateJournalPageOptions extends JournalPageFieldOptions, JournalPageScopeOptions {
  patchJson?: string;
}

interface ListJournalCategoriesOptions extends JournalScopeOptions, NameFilterOptions, PaginationOptions {}

interface CreateJournalCategoryOptions extends JournalCategoryFieldOptions, JournalScopeOptions {
  name: string;
  dataJson?: string;
}

interface UpdateJournalCategoryOptions extends JournalCategoryFieldOptions, JournalCategoryScopeOptions {
  patchJson?: string;
}

interface ShowJournalOptions extends JournalScopeOptions {
  force?: boolean;
  userIds?: string[];
}
export function registerJournal({ program, dependencies }: RegistrationContext) {
  const { registerOwnershipSet, registerCompendiumImport, registerBatchWriteCommands } =
    createSharedRegistrars(dependencies);
  const journal = program.command("journal").description("Foundry journal commands");
  journal.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.journal (single/write; pages at .result.journal.pages[]) / .result.journals[] (list); `journal page` returns .result.page / .result.pages[] and `journal category` .result.category / .result.categories[], each with .result.journalId."
  );

  registerBatchWriteCommands(journal, {
    prefix: "journal",
    noun: "journal",
    scope: "world",
    verbs: ["update-many", "delete-many"]
  });
  registerOwnershipSet(journal, {
    idFlag: "--journal-id <journalId>",
    idKey: "journalId",
    commandName: "journal.ownership.set",
    noun: "journal",
    withPageId: true
  });
  addWorldListOptions(bindProtocolCommand(journal.command("list"), "journal.list")).action(
    async function listJournals(options: WorldListOptions) {
      await executeRemoteCommand({
        commandName: "journal.list",
        params: worldListParams(options),
        command: this,
        dependencies
      });
    }
  );
  bindProtocolCommand(journal.command("get"), "journal.get")
    .requiredOption("--journal-id <journalId>", "Journal id")
    .action(async function getJournal(options: JournalScopeOptions) {
      await executeRemoteCommand({
        commandName: "journal.get",
        params: { journalId: options.journalId },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(journal.command("get-many"), "journal.get-many")
    .requiredOption("--ids <list>", "Comma-separated journal ids (atomic: all must exist)", parseIdList)
    .action(async function getManyJournals(options: GetManyJournalsOptions) {
      await executeRemoteCommand({
        commandName: "journal.get-many",
        params: { ids: options.ids },
        command: this,
        dependencies
      });
    });
  addJournalFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(journal.command("create"), "journal.create")).requiredOption(
      "--name <name>",
      "Journal name"
    ),
    "create"
  )
    .option(
      "--pages-json <json>",
      "Journal pages as a JSON array; each page accepts name/type/sort/src/category/system/flags plus text(content,markdown,format)/title(show,level)/image.caption/video — see `fvtt-world-cli schema journal.create`"
    )
    .option("--data-json <json>", "Extra journal fields (e.g. flags) as a JSON object (merged last)")
    .action(async function createJournal(options: CreateJournalOptions) {
      await executeRemoteCommand({
        commandName: "journal.create",
        params: createJournalCreateParams(options),
        command: this,
        dependencies
      });
    });
  addJournalFieldOptions(
    bindProtocolCommand(journal.command("update"), "journal.update")
      .requiredOption("--journal-id <journalId>", "Journal id")
      .option("--name <name>", "New journal name"),
    "update"
  )
    .option(
      "--pages-json <json>",
      "Journal page patches as a JSON array; entries with `id` update, without create; each accepts name/type/sort/src/category/system/flags plus text(content,markdown,format)/title(show,level)/image.caption/video — see `fvtt-world-cli schema journal.update`"
    )
    .addOption(
      new Option("--delete-page-ids <ids>", "Comma-separated journal page ids to delete").argParser((value) =>
        parseCsvList(value, "--delete-page-ids")
      )
    )
    .option("--patch-json <json>", "Extra journal patch fields (e.g. flags) as a JSON object (merged last)")
    .action(async function updateJournal(options: UpdateJournalOptions) {
      await executeRemoteCommand({
        commandName: "journal.update",
        params: createJournalUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addJournalFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(journal.command("clone"), "journal.clone"))
      .requiredOption("--journal-id <journalId>", "Source journal id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneJournal(options: CloneJournalOptions) {
      await executeRemoteCommand({
        commandName: "journal.clone",
        params: createJournalCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(journal.command("delete"), "journal.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--journal-id <journalId>", "Journal id")
    .action(async function deleteJournal(options: JournalScopeOptions) {
      await executeRemoteCommand({
        commandName: "journal.delete",
        params: { journalId: options.journalId },
        command: this,
        dependencies
      });
    });

  const journalPage = journal
    .command("page")
    .description("Journal-embedded page commands (one page at a time; journal update batches several)");
  journalPage.addHelpText(
    "after",
    "\nResult key (--json): .result.page (get and writes) / .result.pages[] (list), with .result.journalId." +
      "\nlist returns summaries without text, system or flags, with textFormat (1 HTML, 2 Markdown, null on media pages); get returns the full page." +
      "\nText fields belong to text pages, src to image, pdf and video pages, image.caption to image pages (schema journal.page.create)." +
      '\nText content goes through --data-json/--patch-json, e.g. --patch-json \'{"text":{"content":"<p>…</p>"}}\'.' +
      "\nPage ownership: journal ownership set --journal-id <id> --page-id <pageId>."
  );
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(journalPage.command("list"), "journal.page.list").requiredOption(
        "--journal-id <journalId>",
        "Journal id"
      )
    )
  ).action(async function listJournalPages(options: ListJournalPagesOptions) {
    await executeRemoteCommand({
      commandName: "journal.page.list",
      params: { journalId: options.journalId, ...nameFilterParams(options), ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(journalPage.command("get"), "journal.page.get")
    .requiredOption("--journal-id <journalId>", "Journal id")
    .requiredOption("--page-id <pageId>", "Page id")
    .action(async function getJournalPage(options: JournalPageScopeOptions) {
      await executeRemoteCommand({
        commandName: "journal.page.get",
        params: { journalId: options.journalId, pageId: options.pageId },
        command: this,
        dependencies
      });
    });
  addJournalPageFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(journalPage.command("create"), "journal.page.create"))
      .requiredOption("--journal-id <journalId>", "Journal id")
      .requiredOption("--name <name>", "Page name")
      .requiredOption("--type <type>", "Page type (text, image, pdf, video, or a system page type)"),
    "create"
  )
    .option("--data-json <json>", "Full/extra page data as a JSON object (merged last)")
    .action(async function createJournalPage(options: CreateJournalPageOptions) {
      await executeRemoteCommand({
        commandName: "journal.page.create",
        params: createJournalPageCreateParams(options),
        command: this,
        dependencies
      });
    });
  addJournalPageFieldOptions(
    bindProtocolCommand(journalPage.command("update"), "journal.page.update")
      .requiredOption("--journal-id <journalId>", "Journal id")
      .requiredOption("--page-id <pageId>", "Page id")
      .option("--name <name>", "New page name")
      .option("--type <type>", "New page type"),
    "update"
  )
    .option("--patch-json <json>", "Full/extra page patch as a JSON object (merged last)")
    .action(async function updateJournalPage(options: UpdateJournalPageOptions) {
      await executeRemoteCommand({
        commandName: "journal.page.update",
        params: createJournalPageUpdateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(journalPage.command("delete"), "journal.page.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--journal-id <journalId>", "Journal id")
    .requiredOption("--page-id <pageId>", "Page id")
    .action(async function deleteJournalPage(options: JournalPageScopeOptions) {
      await executeRemoteCommand({
        commandName: "journal.page.delete",
        params: { journalId: options.journalId, pageId: options.pageId },
        command: this,
        dependencies
      });
    });

  const journalCategory = journal
    .command("category")
    .description("Journal-embedded category commands (labels pages are grouped under)");
  journalCategory.addHelpText(
    "after",
    "\nResult key (--json): .result.category (single/write) / .result.categories[] (list), with .result.journalId alongside." +
      '\nA category name may legitimately be BLANK (Foundry allows it): pass --name "" to author one; the CLI prints it as (blank).' +
      '\nSet a page\'s category with: journal update --journal-id <id> --pages-json \'[{"id":"<pageId>","category":"<categoryId>"}]\'' +
      "\ndelete does NOT re-point pages (Foundry rewrites nothing either); it reports how many pages of this journal are left referencing the id, which Foundry then renders as uncategorized."
  );
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(journalCategory.command("list"), "journal.category.list").requiredOption(
        "--journal-id <journalId>",
        "Journal id"
      )
    )
  ).action(async function listJournalCategories(options: ListJournalCategoriesOptions) {
    await executeRemoteCommand({
      commandName: "journal.category.list",
      params: {
        journalId: options.journalId,
        ...nameFilterParams(options),
        ...paginationParams(options)
      },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(journalCategory.command("get"), "journal.category.get")
    .requiredOption("--journal-id <journalId>", "Journal id")
    .requiredOption("--category-id <categoryId>", "Category id")
    .action(async function getJournalCategory(options: JournalCategoryScopeOptions) {
      await executeRemoteCommand({
        commandName: "journal.category.get",
        params: { journalId: options.journalId, categoryId: options.categoryId },
        command: this,
        dependencies
      });
    });
  addJournalCategoryFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(journalCategory.command("create"), "journal.category.create"))
      .requiredOption("--journal-id <journalId>", "Journal id")
      // REQUIRED but BLANK-ALLOWED: Foundry itself accepts an omitted name and stores "", so requiring
      // the flag is bridge policy — it makes an unnamed category an explicit `--name ""`.
      .requiredOption("--name <name>", JOURNAL_CATEGORY_NAME_HELP),
    "create"
  )
    .option("--data-json <json>", "Full/extra category data as a JSON object (merged last)")
    .action(async function createJournalCategoryCommand(options: CreateJournalCategoryOptions) {
      await executeRemoteCommand({
        commandName: "journal.category.create",
        params: createJournalCategoryCreateParams(options),
        command: this,
        dependencies
      });
    });
  addJournalCategoryFieldOptions(
    bindProtocolCommand(journalCategory.command("update"), "journal.category.update")
      .requiredOption("--journal-id <journalId>", "Journal id")
      .requiredOption("--category-id <categoryId>", "Category id"),
    "update"
  )
    .option("--patch-json <json>", "Full/extra category patch as a JSON object (merged last)")
    .action(async function updateJournalCategoryCommand(options: UpdateJournalCategoryOptions) {
      await executeRemoteCommand({
        commandName: "journal.category.update",
        params: createJournalCategoryUpdateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(journalCategory.command("delete"), "journal.category.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--journal-id <journalId>", "Journal id")
    .requiredOption("--category-id <categoryId>", "Category id")
    .action(async function deleteJournalCategory(options: JournalCategoryScopeOptions) {
      await executeRemoteCommand({
        commandName: "journal.category.delete",
        params: { journalId: options.journalId, categoryId: options.categoryId },
        command: this,
        dependencies
      });
    });

  bindProtocolCommand(journal.command("show"), "journal.show")
    .addHelpText("after", "\nA broadcast, not a mutation: nothing can be confirmed afterwards.")
    .addHelpText(
      "after",
      "\nResult key (--json): .result.journalId, .result.userIds, .result.activeUserIds, .result.inactiveUserIds and .result.dispatched."
    )
    .requiredOption("--journal-id <journalId>", "Journal entry id")
    .addOption(
      new Option(
        "--force <force>",
        "Push the entry even to users who cannot normally see it (true|false)"
      ).argParser(parseBoolean)
    )
    .option(
      "--user-ids <list>",
      "Comma-separated user ids to show it to (default: every user); offline users are reported as skipped",
      (value: string) => parseCsvList(value, "--user-ids")
    )
    .action(async function showJournal(options: ShowJournalOptions) {
      await executeRemoteCommand({
        commandName: "journal.show",
        params: {
          journalId: options.journalId,
          ...booleanField("force", options.force),
          ...(options.userIds ? { userIds: options.userIds } : {})
        },
        command: this,
        dependencies
      });
    });

  registerCompendiumImport(journal, {
    commandName: "journal.import-from-compendium",
    noun: "journal entry",
    packExample: "dnd5e.rules"
  });
}
