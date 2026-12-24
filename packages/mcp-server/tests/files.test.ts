import * as fs from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createLocalFiles, type LocalFiles } from "../src/files.js";

vi.mock("node:fs/promises", async (original) => {
  const actual = await original<typeof import("node:fs/promises")>();
  return { ...actual, open: vi.fn(actual.open), readdir: vi.fn(actual.readdir) };
});

const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");

let scratch: string;
let allowed: string;
let external: string;
let files: LocalFiles;

beforeEach(async () => {
  scratch = await fs.mkdtemp(join(tmpdir(), "mcp-files-"));
  allowed = join(scratch, "allowed");
  external = join(scratch, "external");
  await fs.mkdir(allowed);
  await fs.mkdir(external);
  files = await createLocalFiles([allowed]);
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.mocked(fs.open).mockImplementation(actual.open);
  vi.mocked(fs.readdir).mockImplementation(actual.readdir);
  vi.clearAllMocks();
  await fs.rm(scratch, { recursive: true, force: true });
});

describe("local file discovery", () => {
  it("rejects a blank root even alongside a valid directory", async () => {
    await expect(createLocalFiles([allowed, ""])).rejects.toMatchObject({ code: "LOCAL_PATH_NOT_ALLOWED" });
  });
  it("lists roots and immediate children without opening contents and uploads a discovered name", async () => {
    const extra = join(scratch, "other root");
    await fs.mkdir(extra);
    const nested = join(allowed, "nested");
    await fs.mkdir(nested);
    const name = "é image %2F.png";
    await fs.writeFile(join(allowed, name), Buffer.from([0, 255, 123]));
    await fs.writeFile(join(nested, "not-recursive"), "private");
    const multi = await createLocalFiles([allowed, extra]);
    expect((await multi.list()).entries.map((entry) => entry.path)).toEqual([allowed, extra]);
    const listing = await files.list({ directory: allowed });
    expect(listing.entries.map((entry) => entry.name)).toEqual(["nested", name]);
    expect(fs.open).not.toHaveBeenCalled();
    const file = listing.entries.find((entry) => entry.type === "file")!;
    expect(file.size).toBe(3);
    expect(await files.prepareUpload(file.path, 10)).toMatchObject({
      sourcePath: file.path,
      size: 3,
      contentBase64: "AP97"
    });
    expect(await multi.list({ directory: extra })).toEqual({ entries: [], skipped: 0 });
  });

  it("paginates by count and byte budget with process and directory scoped cursors", async () => {
    for (let index = 0; index < 5; index++) await fs.writeFile(join(allowed, `file-${index}`), "x");
    const first = await files.list({ directory: allowed, limit: 2 });
    expect(first.entries).toHaveLength(2);
    const second = await files.list({ directory: allowed, cursor: first.nextCursor, limit: 2 });
    expect(second.entries.map((entry) => entry.name)).toEqual(["file-2", "file-3"]);
    const last = await files.list({ directory: allowed, cursor: second.nextCursor, limit: 2 });
    expect(last.entries.map((entry) => entry.name)).toEqual(["file-4"]);
    expect(last.nextCursor).toBeUndefined();
    const budgetedFiles = await createLocalFiles([allowed], { inlineResultBytes: 3336 });
    const budgeted = await budgetedFiles.list({ directory: allowed });
    expect(Buffer.byteLength(JSON.stringify(budgeted))).toBeLessThanOrEqual(512);
    expect(budgeted.nextCursor).toBeDefined();
    expect(budgeted.entries.length).toBeGreaterThan(0);
    await expect(files.list({ cursor: first.nextCursor })).rejects.toMatchObject({
      code: "LOCAL_LIST_CURSOR_INVALID"
    });
    await expect(
      (await createLocalFiles([allowed])).list({ directory: allowed, cursor: first.nextCursor })
    ).rejects.toMatchObject({ code: "LOCAL_LIST_CURSOR_INVALID" });
    await expect(files.list({ directory: allowed, cursor: "broken" })).rejects.toMatchObject({
      code: "LOCAL_LIST_CURSOR_INVALID"
    });
    await expect(files.list({ directory: allowed, limit: 201 })).rejects.toMatchObject({
      code: "LOCAL_LIST_INVALID_RANGE"
    });
    const wide = join(allowed, "wide");
    await fs.mkdir(wide);
    await fs.writeFile(join(wide, "w".repeat(200)), "x");
    await expect(
      (await createLocalFiles([allowed], { inlineResultBytes: 1024 })).list({ directory: wide })
    ).rejects.toMatchObject({ code: "LOCAL_LIST_ENTRY_TOO_LARGE" });
  });

  it("omits external symlink or junction targets without disclosing them", async () => {
    await fs.writeFile(join(external, "secret"), "private");
    await fs.symlink(external, join(allowed, "escape"), process.platform === "win32" ? "junction" : "dir");
    expect(await files.list({ directory: allowed })).toEqual({ entries: [], skipped: 1 });
    await expect(files.list({ directory: join(allowed, "escape") })).rejects.toMatchObject({
      code: "LOCAL_PATH_NOT_ALLOWED"
    });
    await expect(files.list({ directory: external })).rejects.toMatchObject({
      code: "LOCAL_PATH_NOT_ALLOWED"
    });
    await expect(files.prepareUpload(join(allowed, "escape", "secret"), 50)).rejects.toMatchObject({
      code: "LOCAL_PATH_NOT_ALLOWED"
    });
    await expect(files.validateDestination(join(allowed, "escape", "new"))).rejects.toMatchObject({
      code: "LOCAL_PATH_NOT_ALLOWED"
    });
  });

  it("reports directory access failures with a structured filesystem code", async () => {
    vi.mocked(fs.readdir).mockRejectedValueOnce(Object.assign(new Error("denied"), { code: "EACCES" }));
    await expect(files.list({ directory: allowed })).rejects.toMatchObject({
      code: "LOCAL_FILE_ERROR",
      details: { filesystemCode: "EACCES" }
    });
  });

  it.skipIf(process.platform === "win32")("omits special files and refuses to upload them", async () => {
    const socket = join(allowed, "socket");
    const server = createServer();
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(socket, resolve);
    });
    try {
      expect(await files.list({ directory: allowed })).toEqual({ entries: [], skipped: 1 });
      await expect(files.prepareUpload(socket, 100)).rejects.toMatchObject({
        code: "LOCAL_FILE_NOT_REGULAR"
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve()))
      );
    }
  });

  it("rejects replacement of a configured root", async () => {
    await fs.rename(allowed, join(scratch, "old-allowed"));
    await fs.mkdir(allowed);
    await expect(files.list({ directory: allowed })).rejects.toMatchObject({ code: "LOCAL_PATH_CHANGED" });
  });
});

describe("local uploads", () => {
  it("revalidates a previously listed source and checks size before opening", async () => {
    const path = join(allowed, "source");
    await fs.writeFile(path, "original");
    const listed = (await files.list({ directory: allowed })).entries[0];
    await expect(files.prepareUpload(path, 2)).rejects.toMatchObject({ code: "LOCAL_FILE_TOO_LARGE" });
    expect(fs.open).not.toHaveBeenCalled();
    await fs.unlink(path);
    await fs.writeFile(join(external, "source"), "secret");
    await fs.symlink(join(external, "source"), path);
    await expect(files.prepareUpload(listed.path, 100)).rejects.toMatchObject({
      code: "LOCAL_PATH_NOT_ALLOWED"
    });
    await expect(files.prepareUpload(allowed, 100)).rejects.toMatchObject({ code: "LOCAL_FILE_NOT_REGULAR" });
  });

  it("rejects a different regular file substituted between validation and open", async () => {
    const path = join(allowed, "source");
    await fs.writeFile(path, "original");
    vi.mocked(fs.open).mockImplementationOnce(async (...args) => {
      await fs.rename(path, join(allowed, "old-source"));
      await fs.writeFile(path, "replacement");
      return actual.open(...args);
    });
    await expect(files.prepareUpload(path, 100)).rejects.toMatchObject({ code: "LOCAL_PATH_CHANGED" });
  });

  it("rejects a source link changed between validation and open", async () => {
    const directory = join(allowed, "nested");
    await fs.mkdir(directory);
    await fs.writeFile(join(directory, "source"), "original");
    await fs.writeFile(join(external, "source"), "secret");
    vi.mocked(fs.open).mockImplementationOnce(async (...args) => {
      await fs.rename(directory, join(allowed, "old-nested"));
      await fs.symlink(external, directory, process.platform === "win32" ? "junction" : "dir");
      return actual.open(...args);
    });
    await expect(files.prepareUpload(join(directory, "source"), 100)).rejects.toMatchObject({
      code: "LOCAL_PATH_CHANGED"
    });
  });

  it("bounds reads if the source grows after its opened size check", async () => {
    const path = join(allowed, "source");
    await fs.writeFile(path, "small");
    let readBytes = 0;
    vi.mocked(fs.open).mockImplementationOnce(async (...args) => {
      const handle = await actual.open(...args);
      const read = handle.read.bind(handle);
      vi.spyOn(handle, "read").mockImplementationOnce(async (...readArgs: any[]) => {
        await fs.appendFile(path, "x".repeat(100));
        const result = await (read as Function)(...readArgs);
        readBytes += result.bytesRead;
        return result;
      });
      return handle;
    });
    await expect(files.prepareUpload(path, 10)).rejects.toMatchObject({ code: "LOCAL_FILE_TOO_LARGE" });
    expect(readBytes).toBe(11);
  });
});

describe("local downloads", () => {
  it("writes exact bytes exclusively and preserves existing files and symlinks", async () => {
    const destination = join(allowed, "download");
    const bytes = Buffer.from([0, 255, 128, 34]);
    expect(await files.writeDownload(destination, bytes.toString("base64"))).toEqual({
      destinationPath: destination,
      size: bytes.length
    });
    expect(await fs.readFile(destination)).toEqual(bytes);
    await expect(files.writeDownload(destination, "eA==")).rejects.toMatchObject({
      code: "LOCAL_FILE_EXISTS"
    });
    const link = join(allowed, "link");
    await fs.symlink(destination, link);
    await expect(files.writeDownload(link, "eA==")).rejects.toMatchObject({ code: "LOCAL_FILE_EXISTS" });
    expect(await fs.readFile(destination)).toEqual(bytes);
  });

  it("rechecks a destination after an approval delay and before any creation", async () => {
    const nested = join(allowed, "nested");
    await fs.mkdir(nested);
    const destination = join(nested, "download");
    await files.validateDestination(destination);
    await fs.rename(nested, join(allowed, "old-nested"));
    await fs.symlink(external, nested, process.platform === "win32" ? "junction" : "dir");
    await expect(files.writeDownload(destination, "eA==")).rejects.toMatchObject({
      code: "LOCAL_PATH_NOT_ALLOWED"
    });
    expect(await fs.readdir(external)).toEqual([]);
  });

  it("writes no content when the destination parent is swapped at exclusive creation", async () => {
    const nested = join(allowed, "nested");
    await fs.mkdir(nested);
    vi.mocked(fs.open).mockImplementationOnce(async (...args) => {
      await fs.rename(nested, join(allowed, "old-nested"));
      await fs.symlink(external, nested, process.platform === "win32" ? "junction" : "dir");
      return actual.open(...args);
    });
    await expect(files.writeDownload(join(nested, "download"), "c2VjcmV0")).rejects.toMatchObject({
      code: "LOCAL_PATH_NOT_ALLOWED",
      details: { localOutcome: "not-written", destinationMayExist: true }
    });
    expect((await fs.stat(join(external, "download"))).size).toBe(0);
  });

  it("reports a failed local write without claiming successful download", async () => {
    vi.mocked(fs.open).mockImplementationOnce(async (...args) => {
      const handle = await actual.open(...args);
      vi.spyOn(handle, "writeFile").mockRejectedValueOnce(
        Object.assign(new Error("full"), { code: "ENOSPC" })
      );
      return handle;
    });
    await expect(files.writeDownload(join(allowed, "download"), "eA==")).rejects.toMatchObject({
      code: "LOCAL_FILE_WRITE_FAILED",
      details: { localOutcome: "indeterminate", filesystemCode: "ENOSPC" }
    });
    expect((await fs.stat(join(allowed, "download"))).size).toBe(0);
  });
});
