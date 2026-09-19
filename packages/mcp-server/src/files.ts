import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { constants, type Stats } from "node:fs";
import { lstat, open, readdir, realpath, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import { McpAdapterError } from "./errors.js";
import { DEFAULT_INLINE_RESULT_BYTES, resultByteLength } from "./results.js";

export interface LocalFileEntry {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
}

export interface LocalListing {
  entries: LocalFileEntry[];
  skipped: number;
  nextCursor?: string;
}

export interface LocalListOptions {
  directory?: string;
  cursor?: string;
  limit?: number;
}

export interface LocalUpload {
  contentBase64: string;
  size: number;
  sourcePath: string;
}

export interface LocalDownload {
  destinationPath: string;
  size: number;
}

export interface LocalFiles {
  allowedDirectories: string[];
  list(options?: LocalListOptions, maxBytes?: number): Promise<LocalListing>;
  prepareUpload(sourcePath: string, maxBytes: number): Promise<LocalUpload>;
  validateDestination(destinationPath: string): Promise<string>;
  writeDownload(destinationPath: string, contentBase64: string): Promise<LocalDownload>;
}

function sameFile(left: Stats, right: Stats): boolean {
  return left.dev === right.dev && left.ino === right.ino;
}

function within(root: string, path: string): boolean {
  const remainder = relative(root, path);
  return (
    remainder === "" || (!isAbsolute(remainder) && remainder !== ".." && !remainder.startsWith(`..${sep}`))
  );
}

function changed(): never {
  throw new McpAdapterError(
    "LOCAL_PATH_CHANGED",
    "The local path changed during this operation. Inspect it before trying again."
  );
}

function fileError(error: unknown): never {
  if (error instanceof McpAdapterError) throw error;
  throw new McpAdapterError("LOCAL_FILE_ERROR", "The local file operation failed.", {
    filesystemCode: error && typeof error === "object" && "code" in error ? String(error.code) : "UNKNOWN"
  });
}

export async function createLocalFiles(directories: readonly string[]): Promise<LocalFiles> {
  const roots: Array<{ path: string; identity: Stats }> = [];
  try {
    for (const directory of directories) {
      const path = await realpath(resolve(directory));
      const identity = await stat(path);
      if (!identity.isDirectory())
        throw new McpAdapterError("LOCAL_PATH_NOT_ALLOWED", "An allowed root must be a directory.");
      if (!roots.some((root) => root.path === path)) roots.push({ path, identity });
    }
  } catch (error) {
    fileError(error);
  }
  const cursorKey = randomBytes(32);

  async function checkedPath(path: string): Promise<{ path: string; identity: Stats }> {
    const canonical = await realpath(resolve(path));
    const root = roots.find((item) => within(item.path, canonical));
    if (!root)
      throw new McpAdapterError("LOCAL_PATH_NOT_ALLOWED", "Choose a local path inside an allowed directory.");
    if ((await realpath(root.path)) !== root.path || !sameFile(root.identity, await stat(root.path)))
      changed();
    return { path: canonical, identity: await stat(canonical) };
  }

  async function recheck(path: string, expected: { path: string; identity: Stats }) {
    const current = await checkedPath(path);
    if (current.path !== expected.path || !sameFile(current.identity, expected.identity)) changed();
    return current.identity;
  }

  function encodeCursor(scope: string, index: number): string {
    const body = Buffer.from(JSON.stringify({ scope, index })).toString("base64url");
    return `${body}.${createHmac("sha256", cursorKey).update(body).digest("base64url")}`;
  }

  function decodeCursor(cursor: string | undefined, scope: string): number {
    if (cursor === undefined) return 0;
    const invalid = () =>
      new McpAdapterError(
        "LOCAL_LIST_CURSOR_INVALID",
        "Restart local_file_list without a cursor; this cursor is invalid, belongs to another directory, or was lost when MCP restarted."
      );
    try {
      const parts = cursor.split(".");
      if (parts.length !== 2) throw invalid();
      const expected = createHmac("sha256", cursorKey).update(parts[0]).digest();
      const actual = Buffer.from(parts[1], "base64url");
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw invalid();
      const parsed = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
      if (parsed.scope !== scope || !Number.isSafeInteger(parsed.index) || parsed.index < 0) throw invalid();
      return parsed.index;
    } catch {
      throw invalid();
    }
  }

  async function validateDestination(destinationPath: string): Promise<string> {
    try {
      const destination = resolve(destinationPath);
      const parent = await checkedPath(dirname(destination));
      if (!parent.identity.isDirectory())
        throw new McpAdapterError(
          "LOCAL_PATH_NOT_ALLOWED",
          "The destination parent must be an allowed directory."
        );
      const canonical = join(parent.path, basename(destination));
      try {
        await lstat(canonical);
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === "ENOENT")
          return canonical;
        throw error;
      }
      throw new McpAdapterError(
        "LOCAL_FILE_EXISTS",
        "The destination already exists. Choose a new filename; downloads never overwrite files."
      );
    } catch (error) {
      fileError(error);
    }
  }

  return {
    allowedDirectories: roots.map((root) => root.path),
    validateDestination,
    async list(
      { directory, cursor, limit = 100 } = {},
      maxBytes = Math.floor(DEFAULT_INLINE_RESULT_BYTES / 3) - 512
    ) {
      try {
        if (
          !Number.isInteger(limit) ||
          limit < 1 ||
          limit > 200 ||
          !Number.isSafeInteger(maxBytes) ||
          maxBytes < 1
        ) {
          throw new McpAdapterError(
            "LOCAL_LIST_INVALID_RANGE",
            "Listing limit must be an integer from 1 to 200 and the byte budget must be positive."
          );
        }
        const target = directory === undefined ? undefined : await checkedPath(directory);
        if (target && !target.identity.isDirectory())
          throw new McpAdapterError("LOCAL_PATH_NOT_DIRECTORY", "Choose an allowed directory to list.");
        const scope = target
          ? JSON.stringify([target.path, target.identity.dev, target.identity.ino])
          : "roots";
        const names = target ? (await readdir(target.path)).sort() : roots.map((root) => root.path);
        if (target) await recheck(directory!, target);
        let index = decodeCursor(cursor, scope);
        if (index > names.length)
          throw new McpAdapterError(
            "LOCAL_LIST_CURSOR_INVALID",
            "The directory changed. Restart local_file_list without a cursor."
          );
        const result: LocalListing = { entries: [], skipped: 0 };
        while (index < names.length && result.entries.length < limit) {
          let entry: LocalFileEntry | undefined;
          try {
            const item = await checkedPath(target ? join(target.path, names[index]) : names[index]);
            if (item.identity.isFile() || item.identity.isDirectory()) {
              entry = {
                name: target ? names[index] : basename(item.path),
                path: item.path,
                type: item.identity.isFile() ? "file" : "directory",
                ...(item.identity.isFile() ? { size: item.identity.size } : {})
              };
            }
          } catch (error) {
            if (
              !(error instanceof McpAdapterError && error.code === "LOCAL_PATH_NOT_ALLOWED") &&
              !(error && typeof error === "object" && "code" in error && error.code === "ENOENT")
            )
              throw error;
          }
          if (!entry) {
            result.skipped++;
            index++;
            continue;
          }
          const candidate = {
            ...result,
            entries: [...result.entries, entry],
            ...(index + 1 < names.length ? { nextCursor: encodeCursor(scope, index + 1) } : {})
          };
          if (resultByteLength(candidate) > maxBytes) {
            if (result.entries.length === 0)
              throw new McpAdapterError(
                "LOCAL_LIST_ENTRY_TOO_LARGE",
                "A listing entry cannot fit the response budget. Increase inlineResultBytes."
              );
            break;
          }
          result.entries.push(entry);
          index++;
        }
        if (index < names.length) result.nextCursor = encodeCursor(scope, index);
        if (target) await recheck(directory!, target);
        if (resultByteLength(result) > maxBytes)
          throw new McpAdapterError(
            "LOCAL_LIST_ENTRY_TOO_LARGE",
            "The listing metadata exceeds the response budget."
          );
        return result;
      } catch (error) {
        fileError(error);
      }
    },
    async prepareUpload(sourcePath, maxBytes) {
      try {
        if (!Number.isSafeInteger(maxBytes) || maxBytes < 1)
          throw new McpAdapterError(
            "MCP_INVALID_OPTIONS",
            "The upload byte limit must be a positive integer."
          );
        const source = await checkedPath(sourcePath);
        if (!source.identity.isFile())
          throw new McpAdapterError("LOCAL_FILE_NOT_REGULAR", "Uploads require a regular file.");
        if (source.identity.size > maxBytes)
          throw new McpAdapterError("LOCAL_FILE_TOO_LARGE", "The source exceeds the daemon upload limit.", {
            maxBytes
          });
        const handle = await open(
          source.path,
          constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0)
        );
        try {
          const initial = await handle.stat();
          if (!initial.isFile() || !sameFile(initial, source.identity)) changed();
          await recheck(sourcePath, source);
          if (initial.size > maxBytes)
            throw new McpAdapterError("LOCAL_FILE_TOO_LARGE", "The source exceeds the daemon upload limit.", {
              maxBytes
            });
          const chunks: Buffer[] = [];
          let size = 0;
          while (size <= maxBytes) {
            const chunk = Buffer.alloc(Math.min(64 * 1024, maxBytes + 1 - size));
            const { bytesRead } = await handle.read(chunk, 0, chunk.length, null);
            if (bytesRead === 0) break;
            size += bytesRead;
            if (size > maxBytes)
              throw new McpAdapterError(
                "LOCAL_FILE_TOO_LARGE",
                "The source grew beyond the daemon upload limit.",
                { maxBytes }
              );
            chunks.push(chunk.subarray(0, bytesRead));
          }
          const final = await handle.stat();
          await recheck(sourcePath, source);
          if (
            initial.size !== final.size ||
            initial.mtimeMs !== final.mtimeMs ||
            initial.ctimeMs !== final.ctimeMs ||
            final.size !== size
          )
            changed();
          return {
            contentBase64: Buffer.concat(chunks, size).toString("base64"),
            size,
            sourcePath: source.path
          };
        } finally {
          await handle.close();
        }
      } catch (error) {
        fileError(error);
      }
    },
    async writeDownload(destinationPath, contentBase64): Promise<LocalDownload> {
      let created = false;
      let writing = false;
      try {
        const destination = await validateDestination(destinationPath);
        const parent = await checkedPath(dirname(destination));
        const bytes = typeof contentBase64 === "string" ? Buffer.from(contentBase64, "base64") : undefined;
        if (!bytes || bytes.toString("base64") !== contentBase64) {
          throw new McpAdapterError(
            "LOCAL_DOWNLOAD_INVALID_CONTENT",
            "The download did not contain valid base64 data."
          );
        }
        await recheck(dirname(destinationPath), parent);
        const handle = await open(
          destination,
          constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0),
          0o600
        );
        created = true;
        try {
          const identity = await handle.stat();
          const current = await checkedPath(destinationPath);
          await recheck(dirname(destinationPath), parent);
          if (!identity.isFile() || current.path !== destination || !sameFile(identity, current.identity))
            changed();
          writing = true;
          await handle.writeFile(bytes);
          if ((await handle.stat()).size !== bytes.length) changed();
        } finally {
          await handle.close();
        }
        return { destinationPath: destination, size: bytes.length };
      } catch (error) {
        const filesystemCode =
          error && typeof error === "object" && "code" in error ? String(error.code) : "UNKNOWN";
        if (writing) {
          throw new McpAdapterError(
            "LOCAL_FILE_WRITE_FAILED",
            "The local write did not finish successfully. Inspect the destination before trying again; a partial file may remain.",
            { destinationPath, localOutcome: "indeterminate", filesystemCode }
          );
        }
        if (created) {
          throw new McpAdapterError(
            error instanceof McpAdapterError ? error.code : "LOCAL_FILE_ERROR",
            "The destination changed or could not be verified before writing content. An empty file may remain; inspect the destination before trying again.",
            { destinationPath, localOutcome: "not-written", destinationMayExist: true, filesystemCode }
          );
        }
        if (filesystemCode === "EEXIST")
          throw new McpAdapterError(
            "LOCAL_FILE_EXISTS",
            "The destination already exists. Choose a new filename; downloads never overwrite files."
          );
        fileError(error);
      }
    }
  };
}
