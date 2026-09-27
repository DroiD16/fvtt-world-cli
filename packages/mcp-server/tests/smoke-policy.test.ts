import { describe, expect, it } from "vitest";
import { overlayPolicy, policyBehavior } from "../../../scripts/smoke-helpers.mjs";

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
