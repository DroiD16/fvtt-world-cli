import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  approvalRequestMatches,
  overlayPolicy,
  policyBehavior,
  removeRunJournals,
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

  it("refuses a file whose run directory is a symbolic link out of the smoke directory", () => {
    const outside = join(root, "outside");
    mkdirSync(outside);
    writeFileSync(join(outside, "roundtrip.txt"), "keep");
    rmSync(join(data, run), { recursive: true });
    symlinkSync(outside, join(data, run));
    expect(() => resolveSmokeRunPaths(data, "w", run, [file])).toThrow(/^refused:/);
    expect(existsSync(join(outside, "roundtrip.txt"))).toBe(true);
  });

  it("refuses a file of a sibling run whose name starts with the run's name", () => {
    mkdirSync(join(data, `${run}0`));
    writeFileSync(join(data, `${run}0/roundtrip.txt`), "other run");
    expect(() => resolveSmokeRunPaths(data, "w", run, [`${run}0/roundtrip.txt`])).toThrow(/^refused:/);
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

describe("live smoke journal cleanup", () => {
  const stamp = "2026-09-30T10-00-00-000Z";
  type Journal = { id: string; name: string };

  function fakeSession(initial: Journal[], { listFails = false, arriving = [] as Journal[] } = {}) {
    const journals = new Map(initial.map((journal) => [journal.id, journal]));
    const calls: string[] = [];
    let lists = 0;
    return {
      journals,
      calls,
      read: async (command: string, params: { name: string }) => {
        calls.push(command);
        if (command !== "journal.list") throw new Error(`unexpected read ${command}`);
        if (listFails) return { data: null, error: { code: "BRIDGE_TIMEOUT" } };
        lists += 1;
        if (lists === 2) for (const journal of arriving) journals.set(journal.id, journal);
        const matches = [...journals.values()].filter((journal) =>
          journal.name.toLowerCase().includes(params.name.toLowerCase())
        );
        return { data: { journals: matches, total: matches.length, hasMore: false }, error: null };
      },
      write: async (command: string, params: { journalId: string }) => {
        calls.push(`${command} ${params.journalId}`);
        if (command !== "journal.delete") throw new Error(`unexpected write ${command}`);
        if (params.journalId === "stuck") return { data: null, error: { code: "BRIDGE_TIMEOUT" } };
        if (!journals.delete(params.journalId)) return { data: null, error: { code: "JOURNAL_NOT_FOUND" } };
        return { data: { deleted: true }, error: null };
      }
    };
  }

  const options = { stamp, settleMs: 1000, pollMs: 1 };

  it("deletes a journal Foundry persisted whose creation response the run never received", async () => {
    const session = fakeSession([
      { id: "lost", name: `MCP Smoke Journal A ${stamp}` },
      { id: "keep", name: "Unrelated journal" }
    ]);
    const outcome = await removeRunJournals({
      ...session,
      ...options,
      knownIds: [],
      unansweredNames: [`MCP Smoke Journal A ${stamp}`]
    });
    expect(outcome).toMatchObject({
      ok: true,
      deleted: ["lost"],
      recovered: ["lost"],
      absent: [],
      leftovers: []
    });
    expect([...session.journals.keys()]).toEqual(["keep"]);
  });

  it("deletes renamed journals and known ids once, and leaves other runs and stamp look-alikes", async () => {
    const session = fakeSession([
      { id: "a", name: `MCP Smoke Journal A bulk ${stamp}` },
      { id: "b", name: `MCP Smoke Journal B ${stamp}` },
      { id: "other-run", name: "MCP Smoke Journal A 2026-09-30T09-00-00-000Z" },
      { id: "no-prefix", name: `Notes ${stamp}` },
      { id: "suffix", name: `MCP Smoke Journal A ${stamp} copy` }
    ]);
    const outcome = await removeRunJournals({
      ...session,
      ...options,
      knownIds: ["a", "gone"],
      unansweredNames: []
    });
    expect(outcome).toMatchObject({
      ok: true,
      deleted: ["a", "b"],
      alreadyGone: ["gone"],
      recovered: ["b"],
      leftovers: []
    });
    expect([...session.journals.keys()]).toEqual(["other-run", "no-prefix", "suffix"]);
    expect(session.calls.filter((call) => call === "journal.delete a")).toHaveLength(1);
  });

  it("waits for a creation still in flight and deletes it once it lands", async () => {
    const session = fakeSession([], { arriving: [{ id: "late", name: `MCP Smoke Journal B ${stamp}` }] });
    const outcome = await removeRunJournals({
      ...session,
      ...options,
      knownIds: [],
      unansweredNames: [`MCP Smoke Journal B ${stamp}`]
    });
    expect(outcome).toMatchObject({ ok: true, deleted: ["late"], absent: [] });
    expect(session.journals.size).toBe(0);
  });

  it("fails with a leftover when an unanswered creation never appears within the settle window", async () => {
    const session = fakeSession([]);
    const outcome = await removeRunJournals({
      ...session,
      ...options,
      settleMs: 5,
      knownIds: [],
      unansweredNames: [`MCP Smoke Journal A ${stamp}`]
    });
    expect(outcome).toMatchObject({ ok: false, absent: [`MCP Smoke Journal A ${stamp}`], deleted: [] });
    expect(outcome.leftovers).toEqual([
      {
        kind: "journal",
        name: `MCP Smoke Journal A ${stamp}`,
        status: expect.stringContaining("unconfirmed")
      }
    ]);
  });

  it("lists an unanswered creation as a leftover and fails when the journals cannot be listed", async () => {
    const session = fakeSession([{ id: "known", name: `MCP Smoke Journal A ${stamp}` }], { listFails: true });
    const outcome = await removeRunJournals({
      ...session,
      ...options,
      knownIds: ["known"],
      unansweredNames: [`MCP Smoke Journal B ${stamp}`]
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.listError).toContain("BRIDGE_TIMEOUT");
    expect(outcome.deleted).toEqual(["known"]);
    expect(outcome.leftovers).toEqual([
      {
        kind: "journal",
        name: `MCP Smoke Journal B ${stamp}`,
        status: expect.stringContaining("not reconciled")
      }
    ]);
  });

  it("lists a journal whose delete fails as a leftover", async () => {
    const session = fakeSession([{ id: "stuck", name: `MCP Smoke Journal A ${stamp}` }]);
    const outcome = await removeRunJournals({
      ...session,
      ...options,
      knownIds: ["stuck"],
      unansweredNames: []
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.leftovers).toEqual([{ kind: "journal", id: "stuck", status: "failed: BRIDGE_TIMEOUT" }]);
  });
});
