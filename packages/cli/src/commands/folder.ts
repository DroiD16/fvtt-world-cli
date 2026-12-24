import { createFolderCreateParams, createFolderDeleteParams, createFolderUpdateParams } from "../params.js";
import { addFolderFieldOptions } from "./field-options.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  addIdempotencyKeyOption,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand,
  remoteActions
} from "./shared.js";

interface FolderScopeOptions {
  folderId: string;
}

interface ListFoldersOptions extends NameFilterOptions, PaginationOptions {
  type?: string;
}

export function registerFolder({ program, dependencies }: RegistrationContext) {
  const remote = remoteActions(dependencies);
  const folder = program.command("folder").description("Foundry folder commands");
  folder.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.folder (get/create/update) / .result.folders[] (list). Rows carry both id and _id (Folder is a document)."
  );
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(folder.command("list"), "folder.list").option(
        "--type <type>",
        "Filter by document type (e.g. Actor, Item, Scene, JournalEntry)"
      )
    )
  ).action(
    remote((options: ListFoldersOptions) => ({
      ...(options.type ? { type: options.type } : {}),
      ...nameFilterParams(options),
      ...paginationParams(options)
    }))
  );
  bindProtocolCommand(folder.command("get"), "folder.get")
    .requiredOption("--folder-id <folderId>", "Folder id")
    .action(remote((options: FolderScopeOptions) => ({ folderId: options.folderId })));
  addFolderFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(folder.command("create"), "folder.create"))
      .requiredOption("--name <name>", "Folder name")
      .requiredOption("--type <type>", "Document type the folder holds (e.g. Actor)"),
    "create"
  )
    .option("--data-json <json>", "Extra folder fields (e.g. flags) as a JSON object (merged last)")
    .action(remote(createFolderCreateParams));
  addFolderFieldOptions(
    bindProtocolCommand(folder.command("update"), "folder.update")
      .requiredOption("--folder-id <folderId>", "Folder id")
      .option("--name <name>", "New folder name"),
    "update"
  )
    .option("--patch-json <json>", "Extra folder patch fields (e.g. flags) as a JSON object (merged last)")
    .action(remote(createFolderUpdateParams));
  addIdempotencyKeyOption(bindProtocolCommand(folder.command("delete"), "folder.delete"))
    .requiredOption("--folder-id <folderId>", "Folder id")
    .addHelpText(
      "after",
      "\nResult key (--json): .result.folders/.result.contents (deleted/reparented counts + capped ids), .result.counts, .result.complete, .result.deleted; on a partial commit (.result.complete === false) the folder row is removed last, so the folder itself may survive (.result.deleted === false), the .result.*.deleted lists hold only ids observed gone, and any planned deletion still present surfaces under .result.remaining (folders/contents)."
    )
    .option(
      "--delete-subfolders",
      "Delete descendant folders too (default: re-parent them to this folder's parent)"
    )
    .option(
      "--delete-contents",
      "Delete the documents in the folder too (requires --force; forbidden for Cards folders). Default: re-parent them to this folder's parent"
    )
    .option(
      "--force",
      "Required with --delete-contents; bypasses per-family delete guards (token-used actors, active scene)"
    )
    .action(remote(createFolderDeleteParams));
}
