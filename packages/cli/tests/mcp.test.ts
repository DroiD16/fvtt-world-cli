import { describe, expect, it, vi } from "vitest";

import { createEmptyConfig, PersistedCliConfigSchema } from "../src/config.js";
import { executeCli } from "../src/index.js";

const { startStdio } = vi.hoisted(() => ({ startStdio: vi.fn(async () => {}) }));
vi.mock("@fvtt-world-cli/mcp-server", () => ({ startStdio }));

function dependencies(directories: string[] = []) {
  const stdout = { write: vi.fn() };
  const stderr = { write: vi.fn() };
  const config = { ...createEmptyConfig(), fileSourceDirectories: directories };
  return {
    stdout,
    stderr,
    configStore: {
      readConfig: () => config,
      update: () => config,
      getConfigPath: () => "config.json"
    }
  };
}

describe("MCP serve command", () => {
  it("uses configured directories and writes no startup text to stdout", async () => {
    const deps = dependencies(["/example/assets"]);
    expect(await executeCli(["node", "fvtt-world-cli", "mcp", "serve"], deps)).toBe(0);
    expect(startStdio).toHaveBeenLastCalledWith(
      expect.objectContaining({ allowedDirectories: ["/example/assets"] })
    );
    expect(deps.stdout.write).not.toHaveBeenCalled();
  });

  it("preserves repeated explicit paths and replaces configured roots", async () => {
    const deps = dependencies(["/example/default"]);
    expect(
      await executeCli(
        [
          "node",
          "fvtt-world-cli",
          "mcp",
          "serve",
          "--allow-dir",
          "/example/Map art",
          "--allow-dir",
          "/example/Карты",
          "--allow-dir",
          "/example/odd;name:,'&(1)",
          "--inline-result-bytes",
          "8192",
          "--idle-minutes",
          "3"
        ],
        deps
      )
    ).toBe(0);
    expect(startStdio).toHaveBeenLastCalledWith(
      expect.objectContaining({
        allowedDirectories: ["/example/Map art", "/example/Карты", "/example/odd;name:,'&(1)"],
        inlineResultBytes: 8192,
        idleMinutes: 3
      })
    );
  });

  it.each([
    ["mcp", "serve", "--allow-dir", ""],
    ["mcp", "serve", "--allow-dir", "  "],
    ["--json", "mcp", "serve", "--inline-result-bytes", "0"],
    ["mcp", "--json", "serve", "--inline-result-bytes", "0"],
    ["mcp", "serve", "--json", "--inline-result-bytes", "0"],
    ["mcp", "--json", "serve", "--timeout-ms", "0"]
  ])("keeps startup errors on stderr with global options in %j", async (...command) => {
    const deps = dependencies();
    expect(await executeCli(["node", "fvtt-world-cli", ...command], deps)).not.toBe(0);
    expect(deps.stdout.write).not.toHaveBeenCalled();
    expect(deps.stderr.write).toHaveBeenCalled();
  });

  it("accepts optional file roots without changing the configuration version", () => {
    expect(
      PersistedCliConfigSchema.parse({ ...createEmptyConfig(), fileSourceDirectories: [] }).version
    ).toBe(3);
    expect(
      PersistedCliConfigSchema.safeParse({ ...createEmptyConfig(), fileSourceDirectories: [""] }).success
    ).toBe(false);
  });
});
