import { describe, expect, it } from "vitest";
import { approvalRequestMatches, overlayPolicy, policyBehavior } from "../../../scripts/smoke-helpers.mjs";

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
