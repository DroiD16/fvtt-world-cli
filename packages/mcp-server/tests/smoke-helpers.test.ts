import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ERROR_CODES } from "@fvtt-world-cli/protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  approvalRequestMatches,
  overlayPolicy,
  policyBehavior,
  refusedBeforeExecution,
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

  const remove = (
    artifacts: Array<{ kind: string; path: string; confirmed: boolean }>,
    options: { worldId?: string; listRun?: (() => Promise<string[]>) | null; settleMs?: number } = {}
  ) =>
    removeSmokeRunFiles({
      foundryDataDir: data,
      worldId: options.worldId ?? "w",
      runDirectory: run,
      artifacts,
      listRun: options.listRun === undefined ? unexpectedList : options.listRun,
      settleMs: options.settleMs ?? 1000,
      pollMs: 1
    });

  const unexpectedList = async (): Promise<string[]> => {
    throw new Error("the run was listed although every artifact was accounted for");
  };

  function diskListing(beforeList: (call: number) => void = () => {}) {
    let calls = 0;
    return async () => {
      calls += 1;
      beforeList(calls);
      if (!existsSync(join(data, run))) return [];
      return [run, ...readdirSync(join(data, run)).map((name) => `${run}/${name}`)];
    };
  }

  it("removes the run's files and directory and leaves other runs in place", async () => {
    const outcome = await remove([
      { kind: "managed directory", path: run, confirmed: true },
      { kind: "managed file", path: file, confirmed: true }
    ]);
    expect(outcome).toMatchObject({
      ok: true,
      reason: null,
      removed: [file, run],
      remaining: [],
      leftovers: []
    });
    expect(existsSync(join(data, run))).toBe(false);
    expect(existsSync(join(data, "worlds/w/fvtt-world-cli/smoke/mcp-0/roundtrip.txt"))).toBe(true);
  });

  it("removes an unanswered creation that is already on disk without listing the run", async () => {
    const outcome = await remove([
      { kind: "managed directory", path: run, confirmed: false },
      { kind: "managed file", path: file, confirmed: false }
    ]);
    expect(outcome).toMatchObject({ ok: true, removed: [file, run], recovered: [], leftovers: [] });
  });

  it("removes a run directory whose creation lands after its response was lost", async () => {
    rmSync(join(data, run), { recursive: true });
    const outcome = await remove([{ kind: "managed directory", path: run, confirmed: false }], {
      listRun: diskListing((call) => {
        if (call === 2) mkdirSync(join(data, run));
      })
    });
    expect(outcome).toMatchObject({ ok: true, recovered: [run], removed: [run], absent: [], leftovers: [] });
    expect(existsSync(join(data, run))).toBe(false);
  });

  it("removes an upload that lands after its response was lost", async () => {
    rmSync(join(data, file));
    const outcome = await remove(
      [
        { kind: "managed directory", path: run, confirmed: true },
        { kind: "managed file", path: file, confirmed: false }
      ],
      {
        listRun: diskListing((call) => {
          if (call === 3) writeFileSync(join(data, file), "late");
        })
      }
    );
    expect(outcome).toMatchObject({ ok: true, recovered: [file], removed: [file, run], leftovers: [] });
    expect(existsSync(join(data, run))).toBe(false);
  });

  it("removes an upload that lands after the last listing and before the removal", async () => {
    rmSync(join(data, file));
    const outcome = await remove(
      [
        { kind: "managed directory", path: run, confirmed: true },
        { kind: "managed file", path: file, confirmed: false }
      ],
      {
        listRun: async () => {
          if (!existsSync(join(data, file))) writeFileSync(join(data, file), "late");
          return [run];
        },
        settleMs: 0
      }
    );
    expect(outcome).toMatchObject({
      ok: true,
      recovered: [file],
      removed: [file, run],
      absent: [],
      remaining: [],
      leftovers: []
    });
    expect(existsSync(join(data, run))).toBe(false);
  });

  it("removes an upload that lands on disk although the run cannot be listed", async () => {
    rmSync(join(data, file));
    const outcome = await remove(
      [
        { kind: "managed directory", path: run, confirmed: true },
        { kind: "managed file", path: file, confirmed: false }
      ],
      {
        listRun: async () => {
          writeFileSync(join(data, file), "late");
          throw new Error("file.list failed: BRIDGE_TIMEOUT");
        }
      }
    );
    expect(outcome).toMatchObject({ ok: true, recovered: [file], removed: [file, run], leftovers: [] });
    expect(existsSync(join(data, run))).toBe(false);
  });

  it("fails with an unconfirmed leftover when an unanswered creation is never listed", async () => {
    rmSync(join(data, file));
    const outcome = await remove(
      [
        { kind: "managed directory", path: run, confirmed: true },
        { kind: "managed file", path: file, confirmed: false }
      ],
      { listRun: diskListing(), settleMs: 5 }
    );
    expect(outcome).toMatchObject({ ok: false, absent: [file], removed: [run] });
    expect(outcome.leftovers).toEqual([
      { kind: "managed file", path: file, status: expect.stringContaining("unconfirmed") }
    ]);
  });

  it("lists an unanswered creation as not reconciled when the run cannot be listed", async () => {
    rmSync(join(data, file));
    const outcome = await remove(
      [
        { kind: "managed directory", path: run, confirmed: true },
        { kind: "managed file", path: file, confirmed: false }
      ],
      {
        listRun: async () => {
          throw new Error("file.list failed: BRIDGE_TIMEOUT");
        }
      }
    );
    expect(outcome).toMatchObject({
      ok: false,
      listError: "file.list failed: BRIDGE_TIMEOUT",
      removed: [run]
    });
    expect(outcome.leftovers).toEqual([
      { kind: "managed file", path: file, status: expect.stringContaining("not reconciled") }
    ]);
  });

  it("lists an unanswered creation as not reconciled without an MCP session", async () => {
    rmSync(join(data, run), { recursive: true });
    const outcome = await remove([{ kind: "managed directory", path: run, confirmed: false }], {
      listRun: null
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.leftovers).toEqual([
      { kind: "managed directory", path: run, status: "not reconciled: no MCP session" }
    ]);
  });

  it("fails when Foundry lists an unanswered creation that the given Data directory lacks", async () => {
    rmSync(join(data, file));
    const outcome = await remove(
      [
        { kind: "managed directory", path: run, confirmed: true },
        { kind: "managed file", path: file, confirmed: false }
      ],
      { listRun: async () => [run, file] }
    );
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toContain("another Foundry instance");
    expect(outcome.leftovers.map((entry) => entry.path)).toEqual([file, run]);
  });

  it("fails when a confirmed artifact is missing, as with another instance's Data directory", async () => {
    rmSync(join(data, file));
    const outcome = await remove([
      { kind: "managed directory", path: run, confirmed: true },
      { kind: "managed file", path: file, confirmed: true }
    ]);
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toContain("another Foundry instance");
    expect(outcome.remaining).toEqual([run]);
    expect(outcome.leftovers.map((entry) => entry.path)).toEqual([file, run]);
  });

  it("fails without deleting content the run did not register", async () => {
    writeFileSync(join(data, run, "foreign.txt"), "not ours");
    const outcome = await remove([
      { kind: "managed directory", path: run, confirmed: true },
      { kind: "managed file", path: file, confirmed: true }
    ]);
    expect(outcome.ok).toBe(false);
    expect(outcome.remaining).toEqual([run]);
    expect(outcome.leftovers).toEqual([{ kind: "managed directory", path: run, status: expect.any(String) }]);
    expect(existsSync(join(data, run, "foreign.txt"))).toBe(true);
  });

  it("refuses to delete when the run directory becomes a symbolic link while the run is listed", async () => {
    const outside = join(root, "outside");
    mkdirSync(outside);
    writeFileSync(join(outside, "roundtrip.txt"), "unrelated");
    rmSync(join(data, file));
    const outcome = await remove(
      [
        { kind: "managed directory", path: run, confirmed: true },
        { kind: "managed file", path: file, confirmed: false }
      ],
      {
        listRun: async () => {
          rmSync(join(data, run), { recursive: true });
          symlinkSync(outside, join(data, run));
          return [run, file];
        }
      }
    );
    expect(outcome).toMatchObject({ ok: false, removed: [], remaining: [file, run] });
    expect(outcome.leftovers).toEqual([
      { kind: "managed file", path: file, status: expect.stringContaining("refused") },
      { kind: "managed directory", path: run, status: expect.stringContaining("refused") }
    ]);
    expect(existsSync(join(outside, "roundtrip.txt"))).toBe(true);
  });

  it.each([
    ["smoke directory", "worlds/w/fvtt-world-cli/smoke", "mcp-1"],
    ["module directory", "worlds/w/fvtt-world-cli", "smoke/mcp-1"]
  ])(
    "refuses to delete when the %s becomes a symbolic link while the run is listed",
    async (_label, ancestor, runBelowAncestor) => {
      const outside = join(root, "outside");
      mkdirSync(join(outside, runBelowAncestor), { recursive: true });
      writeFileSync(join(outside, runBelowAncestor, "roundtrip.txt"), "unrelated");
      rmSync(join(data, file));
      const outcome = await remove(
        [
          { kind: "managed directory", path: run, confirmed: true },
          { kind: "managed file", path: file, confirmed: false }
        ],
        {
          listRun: async () => {
            rmSync(join(data, ancestor), { recursive: true });
            symlinkSync(outside, join(data, ancestor));
            return [run, file];
          }
        }
      );
      expect(outcome).toMatchObject({ ok: false, removed: [], remaining: [file, run] });
      expect(outcome.leftovers).toEqual([
        { kind: "managed file", path: file, status: expect.stringContaining("refused") },
        { kind: "managed directory", path: run, status: expect.stringContaining("refused") }
      ]);
      expect(existsSync(join(outside, runBelowAncestor, "roundtrip.txt"))).toBe(true);
    }
  );

  it("keeps an unlisted upload's leftover when the smoke directory becomes a symbolic link while the run is listed", async () => {
    const outside = join(root, "outside");
    mkdirSync(join(outside, "mcp-1"), { recursive: true });
    rmSync(join(data, file));
    const realRun = realpathSync(join(data, run));
    const outcome = await remove(
      [
        { kind: "managed directory", path: run, confirmed: true },
        { kind: "managed file", path: file, confirmed: false }
      ],
      {
        listRun: async () => {
          rmSync(join(data, "worlds/w/fvtt-world-cli/smoke"), { recursive: true });
          symlinkSync(outside, join(data, "worlds/w/fvtt-world-cli/smoke"));
          return [];
        },
        settleMs: 0
      }
    );
    expect(outcome).toMatchObject({ ok: false, removed: [], absent: [file], remaining: [run] });
    expect(outcome.leftovers).toEqual([
      {
        kind: "managed file",
        path: file,
        status: "unconfirmed: not listed within 0 ms, so its creation may still land"
      },
      {
        kind: "managed directory",
        path: run,
        status: `failed: refused: ${run} resolved to ${realRun} and now resolves to ${join(realpathSync(outside), "mcp-1")}`
      }
    ]);
    expect(existsSync(join(outside, "mcp-1"))).toBe(true);
  });

  it("refuses to delete an upload found on disk through a run directory that became a symbolic link", async () => {
    const outside = join(root, "outside");
    mkdirSync(outside);
    rmSync(join(data, file));
    const outcome = await remove(
      [
        { kind: "managed directory", path: run, confirmed: true },
        { kind: "managed file", path: file, confirmed: false }
      ],
      {
        listRun: async () => {
          if (existsSync(join(outside, "roundtrip.txt"))) return [run];
          rmSync(join(data, run), { recursive: true });
          symlinkSync(outside, join(data, run));
          writeFileSync(join(outside, "roundtrip.txt"), "unrelated");
          return [run];
        },
        settleMs: 0
      }
    );
    expect(outcome).toMatchObject({ ok: false, recovered: [file], removed: [], remaining: [file, run] });
    expect(outcome.leftovers.map((entry) => entry.status)).toEqual([
      expect.stringContaining("refused"),
      expect.stringContaining("refused")
    ]);
    expect(existsSync(join(outside, "roundtrip.txt"))).toBe(true);
  });

  it("reports every artifact as remaining when the guard refuses", async () => {
    const outcome = await remove([{ kind: "managed file", path: file, confirmed: true }], { worldId: ".." });
    expect(outcome).toMatchObject({ ok: false, remaining: [file] });
    expect(outcome.leftovers).toEqual([
      { kind: "managed file", path: file, status: expect.stringContaining("refused") }
    ]);
    expect(existsSync(join(data, file))).toBe(true);
  });
});

describe("live smoke creation outcomes", () => {
  const protocolDoc = readFileSync(new URL("../../../docs/protocol.md", import.meta.url), "utf8");
  const deliveryTable = protocolDoc.split("## Delivery states and retries")[1].split("\n## ")[0];
  const codes: string[] = Object.values(ERROR_CODES);
  const notExecuted = new Set(
    deliveryTable
      .split("\n")
      .map((line) => line.split("|").map((cell) => cell.trim()))
      .filter((cells) => cells[2] === "No" || cells[3]?.startsWith("Not executed"))
      .flatMap((cells) => [...cells[1].matchAll(/`([A-Z_]+)`/g)].map((match) => match[1]))
  );

  it.each(codes)("classifies a creation answered with %s as the protocol table does", (code) => {
    expect(refusedBeforeExecution({ code })).toBe(notExecuted.has(code));
  });

  it("reads protocol error codes as the not-executed rows of the protocol's delivery table", () => {
    expect(notExecuted.size).toBeGreaterThan(0);
    expect([...notExecuted].filter((code) => !codes.includes(code))).toEqual([]);
  });

  it("keeps a creation without a structured error unconfirmed", () => {
    expect(refusedBeforeExecution(null)).toBe(false);
  });

  it("treats a DAEMON_UNAVAILABLE creation as never run only when the adapter reports it not sent", () => {
    expect(refusedBeforeExecution({ code: "DAEMON_UNAVAILABLE", details: { delivery: "not_sent" } })).toBe(
      true
    );
    expect(
      refusedBeforeExecution({
        code: "DAEMON_UNAVAILABLE",
        details: { starting: true, delivery: "not_sent" }
      })
    ).toBe(true);
    expect(refusedBeforeExecution({ code: "DAEMON_UNAVAILABLE" })).toBe(false);
    expect(refusedBeforeExecution({ code: "DAEMON_UNAVAILABLE", details: { starting: true } })).toBe(false);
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
