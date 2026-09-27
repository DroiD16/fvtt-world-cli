import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  approvalRequestMatches,
  overlayPolicy,
  policyBehavior,
  removeSmokeRunFiles,
  resolveSmokeRunPaths
} from "../../../scripts/smoke-helpers.mjs";

describe("live smoke scratch policy", () => {
  const stored = {
    version: 1,
    overrides: {
      "scene.update": "deny",
      "item.update": "approve",
      "actor.update": "deny",
      "chat.flush": "allow"
    }
  };
  const required = { "actor.update": "allow", "journal.update": "approve", "chat.flush": "deny" };

  it("keeps unrelated stored overrides and applies only the required behaviours", () => {
    const scratch = overlayPolicy(stored, required);
    expect(scratch).toEqual({
      version: 1,
      overrides: {
        "scene.update": "deny",
        "item.update": "approve",
        "actor.update": "allow",
        "journal.update": "approve",
        "chat.flush": "deny"
      }
    });
    expect(policyBehavior(scratch, "scene.update")).toBe("deny");
    expect(policyBehavior(scratch, "item.update")).toBe("approve");
    expect(policyBehavior(scratch, "actor.update")).toBe("allow");
    expect(policyBehavior(scratch, "journal.update")).toBe("approve");
    expect(policyBehavior(scratch, "chat.flush")).toBe("deny");
  });

  it.each([null, {}, { version: 2, overrides: { "scene.update": "deny" } }, { version: 1, overrides: [] }])(
    "carries nothing from an unusable stored policy %j",
    (value) => {
      expect(overlayPolicy(value, required)).toEqual({ version: 1, overrides: required });
    }
  );

  it("resolves behaviours the way the module normalizes a stored policy", () => {
    const policy = {
      version: 1,
      overrides: { "system.info": "deny", "not.a.command": "deny", "scene.update": "sometimes" }
    };
    expect(policyBehavior(policy, "system.info")).toBe("allow");
    expect(policyBehavior(policy, "scene.update")).toBe("allow");
    expect(policyBehavior(policy, "journal.delete")).toBe("approve");
  });
});

describe("live smoke approval request matching", () => {
  const read = {
    approvalId: "abcdefghijklmNOPQRST12",
    command: "file.read",
    executing: false,
    params: JSON.stringify({ path: "worlds/w/smoke/mcp-1/roundtrip.txt", encoding: "base64" }, null, 2)
  };

  it("matches only the expected approval id", () => {
    expect(approvalRequestMatches(read, { command: "file.read", approvalId: read.approvalId })).toBe(true);
    expect(approvalRequestMatches(read, { command: "file.read", approvalId: "zbcdefghijklmNOPQRST12" })).toBe(
      false
    );
    expect(approvalRequestMatches(read, { command: "journal.update", approvalId: read.approvalId })).toBe(
      false
    );
  });

  it("matches displayed parameters when the approval id is not known", () => {
    expect(
      approvalRequestMatches(read, {
        command: "file.read",
        params: { path: "worlds/w/smoke/mcp-1/roundtrip.txt" }
      })
    ).toBe(true);
    expect(
      approvalRequestMatches(read, {
        command: "file.read",
        params: { path: "worlds/w/smoke/mcp-2/roundtrip.txt" }
      })
    ).toBe(false);
    expect(
      approvalRequestMatches({ ...read, params: "not json" }, { command: "file.read", params: { path: "x" } })
    ).toBe(false);
  });

  it("never matches an executing request or an empty window", () => {
    expect(approvalRequestMatches({ ...read, executing: true }, { command: "file.read" })).toBe(false);
    expect(approvalRequestMatches(null, { command: "file.read" })).toBe(false);
  });
});

describe("live smoke Foundry file removal from disk", () => {
  const run = "worlds/w/fvtt-world-cli/smoke/mcp-1";
  const file = `${run}/roundtrip.txt`;
  let root: string;
  let data: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "smoke-disk-"));
    data = join(root, "Data");
    mkdirSync(join(data, "worlds/w/fvtt-world-cli/smoke/mcp-1"), { recursive: true });
    mkdirSync(join(data, "worlds/w/fvtt-world-cli/smoke/mcp-0"), { recursive: true });
    writeFileSync(join(data, file), "x");
    writeFileSync(join(data, "worlds/w/fvtt-world-cli/smoke/mcp-0/roundtrip.txt"), "older run");
    writeFileSync(join(data, "worlds/w/world.json"), "{}");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("resolves the run directory and its files inside the world's smoke directory", () => {
    expect(resolveSmokeRunPaths(data, "w", run, [file, run])).toEqual([join(data, file), join(data, run)]);
  });

  it.each([
    ["a sibling run's file", run, "worlds/w/fvtt-world-cli/smoke/mcp-0/roundtrip.txt"],
    ["a parent escape", run, `${run}/../../../world.json`],
    ["the smoke directory itself", "worlds/w/fvtt-world-cli/smoke", "worlds/w/fvtt-world-cli/smoke"],
    [
      "a prefix-alike directory",
      "worlds/w/fvtt-world-cli/smoke-x/mcp-1",
      "worlds/w/fvtt-world-cli/smoke-x/mcp-1"
    ],
    ["a nested run directory", `${run}/mcp-2`, `${run}/mcp-2`],
    [
      "a directory without the run prefix",
      "worlds/w/fvtt-world-cli/smoke/other",
      "worlds/w/fvtt-world-cli/smoke/other"
    ]
  ])("refuses %s", (_label, runDirectory, path) => {
    expect(() => resolveSmokeRunPaths(data, "w", runDirectory, [path])).toThrow(/^refused:/);
  });

  it.each(["..", ".", "a/b", "", null])("refuses the world id %j", (worldId) => {
    expect(() => resolveSmokeRunPaths(data, worldId, run, [file])).toThrow(/^refused:/);
  });

  it("refuses a world that is not in the given Data directory", () => {
    expect(() => resolveSmokeRunPaths(join(root, "Other"), "w", run, [file])).toThrow(
      /not a world directory/
    );
  });

  it("refuses a run directory or file that is a symbolic link out of the smoke directory", () => {
    const outside = join(root, "outside");
    mkdirSync(outside);
    writeFileSync(join(outside, "keep.txt"), "keep");
    rmSync(join(data, run), { recursive: true });
    symlinkSync(outside, join(data, run));
    expect(() => resolveSmokeRunPaths(data, "w", run, [run])).toThrow(/^refused:/);
    rmSync(join(data, run));
    mkdirSync(join(data, run));
    symlinkSync(join(outside, "keep.txt"), join(data, file));
    expect(() => resolveSmokeRunPaths(data, "w", run, [file])).toThrow(/symbolic link/);
    expect(existsSync(join(outside, "keep.txt"))).toBe(true);
  });

  it("accepts a world directory that is itself a symbolic link", () => {
    const moved = join(root, "moved-world");
    rmSync(join(data, "worlds/w"), { recursive: true });
    mkdirSync(join(moved, "fvtt-world-cli/smoke/mcp-1"), { recursive: true });
    symlinkSync(moved, join(data, "worlds/w"));
    expect(resolveSmokeRunPaths(data, "w", run, [run])).toEqual([join(data, run)]);
  });

  it("removes the run's files and directory and leaves other runs in place", () => {
    const outcome = removeSmokeRunFiles(data, "w", run, [
      { kind: "managed directory", path: run, confirmed: true },
      { kind: "managed file", path: file, confirmed: true }
    ]);
    expect(outcome).toMatchObject({ ok: true, reason: null, removed: [file, run], remaining: [] });
    expect(existsSync(join(data, run))).toBe(false);
    expect(existsSync(join(data, "worlds/w/fvtt-world-cli/smoke/mcp-0/roundtrip.txt"))).toBe(true);
  });

  it("accepts an artifact the run registered but never confirmed creating", () => {
    rmSync(join(data, file));
    const outcome = removeSmokeRunFiles(data, "w", run, [
      { kind: "managed directory", path: run, confirmed: true },
      { kind: "managed file", path: file, confirmed: false }
    ]);
    expect(outcome).toMatchObject({ ok: true, removed: [run], absent: [file], remaining: [] });
  });

  it("fails when a confirmed artifact is missing, as with another instance's Data directory", () => {
    rmSync(join(data, file));
    const outcome = removeSmokeRunFiles(data, "w", run, [
      { kind: "managed directory", path: run, confirmed: true },
      { kind: "managed file", path: file, confirmed: true }
    ]);
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toContain("another Foundry instance");
    expect(outcome.remaining).toEqual([run]);
  });

  it("fails without deleting content the run did not register", () => {
    writeFileSync(join(data, run, "foreign.txt"), "not ours");
    const outcome = removeSmokeRunFiles(data, "w", run, [
      { kind: "managed directory", path: run, confirmed: true },
      { kind: "managed file", path: file, confirmed: true }
    ]);
    expect(outcome.ok).toBe(false);
    expect(outcome.remaining).toEqual([run]);
    expect(existsSync(join(data, run, "foreign.txt"))).toBe(true);
  });

  it("reports every artifact as remaining when the guard refuses", () => {
    const outcome = removeSmokeRunFiles(data, "..", run, [
      { kind: "managed file", path: file, confirmed: true }
    ]);
    expect(outcome).toMatchObject({ ok: false, remaining: [file] });
    expect(existsSync(join(data, file))).toBe(true);
  });
});
