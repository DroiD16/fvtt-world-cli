import { READ_ENCODING_CEILING_BYTES } from "@fvtt-world-cli/protocol";
import { CommanderError, Option } from "commander";

import { createFileUploadParams } from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import { getEffectiveUploadLimitBytes } from "../config-io.js";
import { parsePositiveInt } from "../parse.js";
import {
  type PaginationOptions,
  type RegistrationContext,
  addIdempotencyKeyOption,
  addPaginationOptions,
  paginationParams,
  bindProtocolCommand
} from "./shared.js";

interface FilePathOptions {
  path: string;
}

interface ListFilesOptions extends FilePathOptions, PaginationOptions {
  recursive?: boolean;
  maxDepth?: number;
  maxEntries?: number;
}

interface ReadFileOptions extends FilePathOptions {
  encoding: "text" | "base64";
}

interface UploadFileOptions extends FilePathOptions {
  fromFile: string;
  mimeType?: string;
}

interface MoveFileOptions {
  from: string;
  to: string;
}

interface RenameFileOptions {
  from: string;
  toName: string;
}
export function registerFile({ program, dependencies }: RegistrationContext) {
  const file = program.command("file").description("Foundry data source file commands");
  file.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.entries[] (list), .result.entry (stat), .result.size (size), .result.content (read; also .result.file), .result.directory (mkdir), .result.file (upload/delete/move; delete also .result.deleted/.result.exists; move also .result.from)."
  );
  addPaginationOptions(
    bindProtocolCommand(file.command("list"), "file.list")
      .option("--path <path>", "Data-relative directory path", "")
      .option("--recursive", "Walk subdirectories depth-first (bounded by --max-depth/--max-entries)")
      .addOption(
        new Option("--max-depth <n>", "Max recursion depth (1-10, default 5; recursive only)").argParser(
          parsePositiveInt
        )
      )
      .addOption(
        new Option(
          "--max-entries <n>",
          "Hard cap on returned entries (1-2000, default 500; recursive only)"
        ).argParser(parsePositiveInt)
      )
  ).action(async function listFiles(options: ListFilesOptions) {
    await executeRemoteCommand({
      commandName: "file.list",
      params: {
        path: options.path,
        ...(options.recursive ? { recursive: true } : {}),
        ...(options.maxDepth != null ? { maxDepth: options.maxDepth } : {}),
        ...(options.maxEntries != null ? { maxEntries: options.maxEntries } : {}),
        ...paginationParams(options)
      },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(file.command("stat"), "file.stat")
    .option("--path <path>", "Data-relative file or directory path", "")
    .action(async function statFile(options: FilePathOptions) {
      await executeRemoteCommand({
        commandName: "file.stat",
        params: { path: options.path },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(file.command("size"), "file.size")
    .addHelpText(
      "after",
      "\nThe size is the Content-Length the server sends for an HTTP HEAD request on the file."
    )
    .requiredOption("--path <path>", "Data-relative file path")
    .action(async function sizeFile(options: FilePathOptions) {
      await executeRemoteCommand({
        commandName: "file.size",
        params: { path: options.path },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(file.command("read"), "file.read")
    .requiredOption("--path <path>", "Data-relative file path")
    .addOption(
      new Option("--encoding <encoding>", "Read encoding").choices(["text", "base64"]).makeOptionMandatory()
    )
    .addHelpText(
      "after",
      `\nA file over the upload limit (system info: limits.uploadBytes) or about ${Math.floor(READ_ENCODING_CEILING_BYTES / (1024 * 1024))} MiB returns PAYLOAD_TOO_LARGE.` +
        "\nThe CLI's receive limit follows the persisted limit (config set-upload-limit), not bridge serve --upload-limit-bytes; a larger response closes this command's connection." +
        "\nText escapes control bytes in JSON and refuses bytes that are not UTF-8 with INVALID_PARAMS; read a binary file as base64."
    )
    .action(async function readFileCommand(options: ReadFileOptions) {
      await executeRemoteCommand({
        commandName: "file.read",
        params: {
          path: options.path,
          encoding: options.encoding
        },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(file.command("mkdir"), "file.mkdir")
    .requiredOption("--path <path>", "Data-relative directory path")
    .action(async function mkdirFile(options: FilePathOptions) {
      await executeRemoteCommand({
        commandName: "file.mkdir",
        params: { path: options.path },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(file.command("upload"), "file.upload"))
    .requiredOption("--path <path>", "Data-relative destination file path")
    .requiredOption("--from-file <localPath>", "Read upload content from a local file")
    .option("--mime-type <type>", "Optional MIME type override")
    .action(async function uploadFile(options: UploadFileOptions) {
      await executeRemoteCommand({
        commandName: "file.upload",
        params: createFileUploadParams(options, getEffectiveUploadLimitBytes(dependencies)),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(file.command("delete"), "file.delete")
    .requiredOption("--path <path>", "Data-relative file path to delete")
    .action(async function deleteFileCommand(options: FilePathOptions) {
      await executeRemoteCommand({
        commandName: "file.delete",
        params: { path: options.path },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(
    bindProtocolCommand(file.command("move"), "file.move").addHelpText(
      "after",
      "\nCapability-gated: returns UNSUPPORTED_OPERATION on stock Foundry v13/v14."
    )
  )
    .requiredOption("--from <path>", "Data-relative source file path")
    .requiredOption("--to <path>", "Data-relative destination file path")
    .action(async function moveFileCommand(options: MoveFileOptions) {
      await executeRemoteCommand({
        commandName: "file.move",
        params: { from: options.from, to: options.to },
        command: this,
        dependencies
      });
    });

  addIdempotencyKeyOption(
    bindProtocolCommand(file.command("rename"), "file.move").addHelpText(
      "after",
      "\nRenames the file's leaf name; an alias of file move with the same capability gate (UNSUPPORTED_OPERATION on stock Foundry v13/v14)."
    )
  )
    .requiredOption("--from <path>", "Data-relative source file path")
    .requiredOption("--to-name <name>", "New leaf filename (no path separators)")
    .action(async function renameFileCommand(options: RenameFileOptions) {
      if (options.toName.includes("/") || options.toName.includes("\\")) {
        throw new CommanderError(
          1,
          "invalidRenameLeaf",
          "--to-name must be a bare filename with no path separators; use `file move --to <path>` to change directories"
        );
      }
      const lastSlash = options.from.replace(/\\/g, "/").lastIndexOf("/");
      const parent = lastSlash === -1 ? "" : options.from.slice(0, lastSlash);
      const to = parent ? `${parent}/${options.toName}` : options.toName;
      await executeRemoteCommand({
        commandName: "file.move",
        params: { from: options.from, to },
        command: this,
        dependencies
      });
    });
}
