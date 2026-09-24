import { spawn, spawnSync } from "node:child_process";
import fs, {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync
} from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import pino from "pino";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CLIENT_LABEL_SCHEMA,
  DEFAULT_UPLOAD_SIZE_LIMIT_BYTES,
  UPLOAD_SIZE_LIMIT_MAX_BYTES,
  validateSchema
} from "@fvtt-world-cli/protocol";

import {
  CliConfigError,
  createEmptyConfig,
  createCliConfigStore,
  getDefaultCliConfigPath,
  parseUploadLimitBytes,
  resolveEffectiveUploadLimitBytes
} from "../src/config.js";
import { createBridgeDaemon } from "../src/bridge/daemon.js";
import { tryPublishLock, tryReclaimLock } from "../src/lock-file.js";
import { freePort } from "./helpers/daemon-harness.js";

const UPDATE_CHILD = fileURLToPath(new URL("./fixtures/config-update-child.mjs", import.meta.url));

const tempDirectories: string[] = [];

function createTempConfigPath() {
  const tempDirectory = mkdtempSync(join(tmpdir(), "fvtt-world-cli-config-"));
  tempDirectories.push(tempDirectory);
  return join(tempDirectory, "fvtt-world-cli", "config.json");
}

afterEach(() => {
  while (tempDirectories.length > 0) {
    const tempDirectory = tempDirectories.pop();
    if (tempDirectory) {
      rmSync(tempDirectory, {
        force: true,
        recursive: true
      });
    }
  }
});

describe("CLI config store", () => {
  it("writes persisted config with user-only permissions", () => {
    const configPath = createTempConfigPath();
    const configStore = createCliConfigStore(configPath);

    const config = {
      ...createEmptyConfig(),
      daemonUrl: "ws://127.0.0.1:49001"
    };
    configStore.update(() => config);

    expect(configStore.readConfig()).toEqual(config);
    expect(statSync(configPath).mode & 0o777).toBe(0o600);
    expect(statSync(dirname(configPath)).mode & 0o777).toBe(0o700);
  });

  it("throws a readable error for malformed config files", () => {
    const configPath = createTempConfigPath();
    mkdirSync(dirname(configPath), {
      recursive: true
    });
    writeFileSync(configPath, "{ invalid json\n", "utf8");

    const configStore = createCliConfigStore(configPath);

    expect(() => configStore.readConfig()).toThrowError(`Invalid CLI config at ${configPath}:`);
  });

  it("persists and reads back a valid uploadLimitBytes", () => {
    const configPath = createTempConfigPath();
    const configStore = createCliConfigStore(configPath);

    const config = { ...createEmptyConfig(), uploadLimitBytes: 200 * 1024 * 1024 };
    configStore.update(() => config);

    expect(configStore.readConfig()).toEqual(config);
  });

  it("rejects an over-ceiling uploadLimitBytes in the config file (INVALID_CONFIGURATION)", () => {
    const configPath = createTempConfigPath();
    mkdirSync(dirname(configPath), { recursive: true });
    writeFileSync(configPath, JSON.stringify({ uploadLimitBytes: 600 * 1024 * 1024 }), "utf8");

    const configStore = createCliConfigStore(configPath);

    expect(() => configStore.readConfig()).toThrowError(CliConfigError);
  });

  it("rejects an unversioned legacy config without rewriting the file", () => {
    const configPath = createTempConfigPath();
    mkdirSync(dirname(configPath), { recursive: true });
    const original = JSON.stringify({
      daemonUrl: "ws://127.0.0.1:49001",
      token: "legacy-secret",
      uploadLimitBytes: 1234
    });
    writeFileSync(configPath, original, "utf8");
    expect(() => createCliConfigStore(configPath).readConfig()).toThrowError(CliConfigError);
    expect(readFileSync(configPath, "utf8")).toBe(original);
    expect(readdirSync(dirname(configPath))).toEqual(["config.json"]);
  });

  it("rejects an unknown future config version without rewriting the file", () => {
    const configPath = createTempConfigPath();
    mkdirSync(dirname(configPath), { recursive: true });
    const future = { version: 4, daemonUrl: "ws://127.0.0.1:49001", futureField: { keep: true } };
    const original = `${JSON.stringify(future, null, 2)}\n`;
    writeFileSync(configPath, original, "utf8");

    expect(() => createCliConfigStore(configPath).readConfig()).toThrowError(
      "Unsupported CLI config version 4"
    );
    expect(readFileSync(configPath, "utf8")).toBe(original);
  });

  it("rejects a config from the previous version without rewriting the file", () => {
    const configPath = createTempConfigPath();
    mkdirSync(dirname(configPath), { recursive: true });
    const previous = {
      version: 2,
      daemonUrl: "ws://127.0.0.1:49001",
      deviceCredential: "d".repeat(43),
      pairings: [
        {
          pairingId: "pair-1",
          name: "World",
          origin: "http://localhost:30000",
          worldId: "world-1",
          worldTitle: "World",
          userId: "gm-1",
          userName: "GM",
          createdAt: "2026-01-01T00:00:00.000Z",
          lastSeenAt: "2026-01-01T00:00:00.000Z",
          credentialDigest: "a".repeat(64)
        }
      ]
    };
    const original = `${JSON.stringify(previous, null, 2)}\n`;
    writeFileSync(configPath, original, "utf8");

    expect(() => createCliConfigStore(configPath).readConfig()).toThrowError(
      "delete the config to re-initialize"
    );
    expect(readFileSync(configPath, "utf8")).toBe(original);
    expect(readdirSync(dirname(configPath))).toEqual(["config.json"]);
  });

  it("accepts a current-version pairing record carrying a client id and label", () => {
    const configPath = createTempConfigPath();
    const configStore = createCliConfigStore(configPath);
    const config = {
      ...createEmptyConfig(),
      pairings: [
        {
          pairingId: "pair-1",
          clientId: "a1a1a1a1-b2b2-c3c3-d4d4-e5e5e5e5e5e5",
          label: "Зен 🎲",
          origin: "http://localhost:30000",
          worldId: "world-1",
          worldTitle: "World",
          userId: "gm-1",
          userName: "GM",
          createdAt: "2026-01-01T00:00:00.000Z",
          lastSeenAt: "2026-01-01T00:00:00.000Z",
          credentialDigest: "a".repeat(64)
        }
      ]
    };

    configStore.update(() => config);

    expect(configStore.readConfig()).toEqual(config);
  });

  it("rejects a persisted client id outside the hex-and-dash charset or length range", () => {
    const configPath = createTempConfigPath();
    const configStore = createCliConfigStore(configPath);
    const pairing = {
      pairingId: "pair-1",
      label: "Zen Browser",
      origin: "http://localhost:30000",
      worldId: "world-1",
      worldTitle: "World",
      userId: "gm-1",
      userName: "GM",
      createdAt: "2026-01-01T00:00:00.000Z",
      lastSeenAt: "2026-01-01T00:00:00.000Z",
      credentialDigest: "a".repeat(64)
    };

    for (const clientId of ["abcdef0", "a".repeat(65), "client id", "zzzzzzzz", ""]) {
      expect(() =>
        configStore.update(() => ({ ...createEmptyConfig(), pairings: [{ ...pairing, clientId }] }))
      ).toThrowError();
    }
  });

  it("rejects a persisted label that is whitespace-only or carries control or invisible characters", () => {
    const configPath = createTempConfigPath();
    const configStore = createCliConfigStore(configPath);
    const pairing = {
      pairingId: "pair-1",
      clientId: "a1a1a1a1-b2b2-c3c3-d4d4-e5e5e5e5e5e5",
      origin: "http://localhost:30000",
      worldId: "world-1",
      worldTitle: "World",
      userId: "gm-1",
      userName: "GM",
      createdAt: "2026-01-01T00:00:00.000Z",
      lastSeenAt: "2026-01-01T00:00:00.000Z",
      credentialDigest: "a".repeat(64)
    };

    for (const label of [
      `${String.fromCodePoint(0x1b)}[31mZen`,
      `Zen${String.fromCodePoint(0x200b)}Browser`,
      "",
      "   ",
      String.fromCodePoint(0x00a0)
    ]) {
      expect(() =>
        configStore.update(() => ({ ...createEmptyConfig(), pairings: [{ ...pairing, label }] }))
      ).toThrowError();
    }
  });

  it("persists a label the wire schema accepts at the astral-character cap", () => {
    const configPath = createTempConfigPath();
    const configStore = createCliConfigStore(configPath);
    const label = String.fromCodePoint(0x1f3b2).repeat(64);
    const config = {
      ...createEmptyConfig(),
      pairings: [
        {
          pairingId: "pair-1",
          clientId: "a1a1a1a1-b2b2-c3c3-d4d4-e5e5e5e5e5e5",
          label,
          origin: "http://localhost:30000",
          worldId: "world-1",
          worldTitle: "World",
          userId: "gm-1",
          userName: "GM",
          createdAt: "2026-01-01T00:00:00.000Z",
          lastSeenAt: "2026-01-01T00:00:00.000Z",
          credentialDigest: "a".repeat(64)
        }
      ]
    };

    expect(validateSchema(CLIENT_LABEL_SCHEMA, label, "$.label")).toEqual([]);
    configStore.update(() => config);

    expect(configStore.readConfig()).toEqual(config);
  });

  it("rejects an unrecognized unversioned shape", () => {
    const configPath = createTempConfigPath();
    mkdirSync(dirname(configPath), { recursive: true });
    writeFileSync(
      configPath,
      JSON.stringify({ daemonUrl: "ws://127.0.0.1:49001", futureField: true }),
      "utf8"
    );

    expect(() => createCliConfigStore(configPath).readConfig()).toThrowError("Missing CLI config version");
  });

  it("resolves Linux, macOS, Windows, and XDG config locations", () => {
    expect(getDefaultCliConfigPath({ platformName: "linux", homeDirectory: "/home/test", env: {} })).toBe(
      "/home/test/.config/fvtt-world-cli/config.json"
    );
    expect(getDefaultCliConfigPath({ platformName: "darwin", homeDirectory: "/Users/test", env: {} })).toBe(
      "/Users/test/Library/Application Support/fvtt-world-cli/config.json"
    );
    expect(
      getDefaultCliConfigPath({
        platformName: "win32",
        homeDirectory: "C:\\Users\\test",
        env: { APPDATA: "C:\\Users\\test\\AppData\\Roaming" }
      })
    ).toContain("fvtt-world-cli/config.json");
    expect(
      getDefaultCliConfigPath({
        platformName: "linux",
        homeDirectory: "/home/test",
        env: { XDG_CONFIG_HOME: "/custom" }
      })
    ).toBe("/custom/fvtt-world-cli/config.json");
  });
});

describe("parseUploadLimitBytes", () => {
  it("parses a plain byte count", () => {
    expect(parseUploadLimitBytes("104857600")).toBe(100 * 1024 * 1024);
  });

  it("parses binary size suffixes (case-insensitive)", () => {
    expect(parseUploadLimitBytes("100MiB")).toBe(100 * 1024 * 1024);
    expect(parseUploadLimitBytes("256mib")).toBe(256 * 1024 * 1024);
    expect(parseUploadLimitBytes("2KiB")).toBe(2 * 1024);
  });

  it("parses decimal size suffixes", () => {
    expect(parseUploadLimitBytes("100MB")).toBe(100 * 1000 * 1000);
    expect(parseUploadLimitBytes("500 KB")).toBe(500 * 1000);
  });

  it("accepts exactly the ceiling but rejects a value above it", () => {
    expect(parseUploadLimitBytes(String(UPLOAD_SIZE_LIMIT_MAX_BYTES))).toBe(UPLOAD_SIZE_LIMIT_MAX_BYTES);
    expect(() => parseUploadLimitBytes("600MiB")).toThrowError(CliConfigError);
  });

  it("rejects non-positive and garbage values", () => {
    expect(() => parseUploadLimitBytes("0")).toThrowError(CliConfigError);
    expect(() => parseUploadLimitBytes("-5")).toThrowError(CliConfigError);
    expect(() => parseUploadLimitBytes("abc")).toThrowError(CliConfigError);
    expect(() => parseUploadLimitBytes("10.5MiB")).toThrowError(CliConfigError);
  });
});

describe("resolveEffectiveUploadLimitBytes", () => {
  it("prefers the flag, then config, then the default", () => {
    expect(
      resolveEffectiveUploadLimitBytes({ flagUploadLimitBytes: 7, persistedConfig: { uploadLimitBytes: 9 } })
    ).toBe(7);
    expect(resolveEffectiveUploadLimitBytes({ persistedConfig: { uploadLimitBytes: 9 } })).toBe(9);
    expect(resolveEffectiveUploadLimitBytes({ persistedConfig: null })).toBe(DEFAULT_UPLOAD_SIZE_LIMIT_BYTES);
    expect(resolveEffectiveUploadLimitBytes({ persistedConfig: {} })).toBe(DEFAULT_UPLOAD_SIZE_LIMIT_BYTES);
  });
});

describe("CLI config updates", () => {
  it("makes a daemon write wait for a CLI update that already read the config and keeps both changes", async () => {
    const configPath = createTempConfigPath();
    const store = createCliConfigStore(configPath);
    store.update(() => ({ ...createEmptyConfig(), pairingConsoleToken: "t".repeat(43) }));
    const daemon = createBridgeDaemon({
      daemonUrl: `ws://127.0.0.1:${await freePort()}`,
      configStore: store,
      logger: pino({ level: "silent" })
    });
    await daemon.start();
    const oldCredential = daemon.config.deviceCredential;
    const readyPath = join(dirname(configPath), "child-read");
    const child = spawn(
      process.execPath,
      ["--import", "tsx/esm", UPDATE_CHILD, configPath, readyPath, "400"],
      {
        stdio: "ignore"
      }
    );
    const exited = new Promise<number | null>((resolve) => child.on("exit", resolve));

    try {
      await vi.waitFor(() => expect(existsSync(readyPath)).toBe(true), { timeout: 10_000 });
      daemon.daemonOperations["auth.rotate-client"](
        {},
        () => {},
        () => {},
        null
      );
      expect(await exited).toBe(0);
    } finally {
      await daemon.stop();
    }

    const onDisk = store.readConfig();
    expect(onDisk?.uploadLimitBytes).toBe(1234);
    expect(onDisk?.deviceCredential).toBe(daemon.config.deviceCredential);
    expect(onDisk?.deviceCredential).not.toBe(oldCredential);
    expect(onDisk?.pairingConsoleToken).toBeUndefined();
    expect(existsSync(`${configPath}.lock`)).toBe(false);
  }, 30_000);

  it("waits for a live holder however old its lock is and fails after the bounded wait", () => {
    const configPath = createTempConfigPath();
    const store = createCliConfigStore(configPath);
    store.update(() => createEmptyConfig());
    const lockPath = `${configPath}.lock`;
    const holder = spawn(process.execPath, ["-e", "setTimeout(() => {}, 60000)"], { stdio: "ignore" });
    try {
      const record = JSON.stringify({ pid: holder.pid, token: "foreign" });
      writeFileSync(lockPath, record);
      const past = new Date(Date.now() - 60_000);
      utimesSync(lockPath, past, past);
      const started = Date.now();

      expect(() => store.update((current) => ({ ...current, uploadLimitBytes: 4321 }))).toThrow(
        expect.objectContaining({ name: "CliConfigError", message: expect.stringContaining(lockPath) })
      );
      expect(Date.now() - started).toBeGreaterThanOrEqual(4_900);
      expect(readFileSync(lockPath, "utf8")).toBe(record);
      expect(store.readConfig()?.uploadLimitBytes).toBeUndefined();
    } finally {
      holder.kill();
    }
  }, 20_000);

  it("reclaims a lock whose recorded process has exited", () => {
    const configPath = createTempConfigPath();
    const store = createCliConfigStore(configPath);
    store.update(() => createEmptyConfig());
    const lockPath = `${configPath}.lock`;
    const { pid } = spawnSync(process.execPath, ["-e", ""]);
    writeFileSync(lockPath, JSON.stringify({ pid, token: "crashed" }));

    expect(store.update((current) => ({ ...current, uploadLimitBytes: 4321 })).uploadLimitBytes).toBe(4321);
    expect(existsSync(lockPath)).toBe(false);
  });

  it("keeps a lock without a readable record and fails after the bounded wait", () => {
    const configPath = createTempConfigPath();
    const store = createCliConfigStore(configPath);
    store.update(() => createEmptyConfig());
    const lockPath = `${configPath}.lock`;
    writeFileSync(lockPath, "12345");

    expect(() => store.update((current) => ({ ...current, uploadLimitBytes: 4321 }))).toThrow(
      expect.objectContaining({
        name: "CliConfigError",
        message: expect.stringContaining("unreadable record")
      })
    );
    expect(readFileSync(lockPath, "utf8")).toBe("12345");
    expect(store.readConfig()?.uploadLimitBytes).toBeUndefined();
  }, 20_000);

  it("fails at once with the file system error when the lock cannot be published", () => {
    const configPath = createTempConfigPath();
    const store = createCliConfigStore(configPath);
    store.update(() => createEmptyConfig());
    const linkSync = fs.linkSync;
    fs.linkSync = () => {
      throw Object.assign(new Error("EPERM: operation not permitted, link"), { code: "EPERM" });
    };
    syncBuiltinESMExports();
    try {
      const started = Date.now();
      expect(() => store.update((current) => ({ ...current, uploadLimitBytes: 4321 }))).toThrow(
        expect.objectContaining({ code: "EPERM" })
      );
      expect(Date.now() - started).toBeLessThan(1_000);
    } finally {
      fs.linkSync = linkSync;
      syncBuiltinESMExports();
    }
    expect(readdirSync(dirname(configPath)).sort()).toEqual(["config.json"]);
  });

  it("keeps a lock published after the inspected stale record when reclaiming", () => {
    const configPath = createTempConfigPath();
    mkdirSync(dirname(configPath), { recursive: true });
    const lockPath = `${configPath}.lock`;
    const { pid } = spawnSync(process.execPath, ["-e", ""]);
    writeFileSync(lockPath, JSON.stringify({ pid, token: "crashed" }));
    const staleText = readFileSync(lockPath, "utf8");
    expect(tryReclaimLock(lockPath, staleText)).toBe(true);
    expect(tryPublishLock(lockPath, { pid: process.pid, token: "fresh" })).toBe(true);
    const freshText = readFileSync(lockPath, "utf8");

    expect(tryReclaimLock(lockPath, staleText)).toBe(false);
    expect(readFileSync(lockPath, "utf8")).toBe(freshText);
    expect(existsSync(`${lockPath}.reclaim`)).toBe(false);
  });

  it("lets two writers that find the same dead lock both apply their updates", async () => {
    const configPath = createTempConfigPath();
    const store = createCliConfigStore(configPath);
    store.update(() => createEmptyConfig());
    const lockPath = `${configPath}.lock`;
    const { pid } = spawnSync(process.execPath, ["-e", ""]);
    writeFileSync(lockPath, JSON.stringify({ pid, token: "crashed" }));
    const writers = [{ uploadLimitBytes: 1111 }, { daemonIdleGraceMs: 2222 }].map((updates, index) => {
      const child = spawn(
        process.execPath,
        [
          "--import",
          "tsx/esm",
          UPDATE_CHILD,
          configPath,
          join(dirname(configPath), `writer-${index}`),
          "1000",
          JSON.stringify(updates)
        ],
        { stdio: "ignore" }
      );
      return new Promise<number | null>((resolve) => child.on("exit", resolve));
    });

    expect(await Promise.all(writers)).toEqual([0, 0]);
    expect(store.readConfig()).toMatchObject({ uploadLimitBytes: 1111, daemonIdleGraceMs: 2222 });
    expect(existsSync(lockPath)).toBe(false);
    expect(existsSync(`${lockPath}.reclaim`)).toBe(false);
  }, 30_000);

  it("leaves a lock it does not own in place on release", () => {
    const configPath = createTempConfigPath();
    const store = createCliConfigStore(configPath);
    store.update(() => createEmptyConfig());
    const lockPath = `${configPath}.lock`;
    const foreign = JSON.stringify({ pid: process.pid, token: "foreign" });

    store.update((current) => {
      writeFileSync(lockPath, foreign);
      return { ...current, uploadLimitBytes: 99 };
    });
    expect(readFileSync(lockPath, "utf8")).toBe(foreign);
    expect(store.readConfig()?.uploadLimitBytes).toBe(99);
  });

  it("reclaims a lock its own process left behind", () => {
    const configPath = createTempConfigPath();
    const store = createCliConfigStore(configPath);
    store.update(() => createEmptyConfig());
    const lockPath = `${configPath}.lock`;
    writeFileSync(lockPath, JSON.stringify({ pid: process.pid, token: "earlier" }));

    expect(store.update((current) => ({ ...current, uploadLimitBytes: 77 })).uploadLimitBytes).toBe(77);
    expect(existsSync(lockPath)).toBe(false);
  });

  it("releases the lock when the update fails", () => {
    const configPath = createTempConfigPath();
    const store = createCliConfigStore(configPath);
    store.update(() => createEmptyConfig());

    expect(() =>
      store.update(() => {
        throw new CliConfigError("refused");
      })
    ).toThrow("refused");
    expect(existsSync(`${configPath}.lock`)).toBe(false);
    expect(store.update((current) => ({ ...current, uploadLimitBytes: 99 })).uploadLimitBytes).toBe(99);
  });
});
