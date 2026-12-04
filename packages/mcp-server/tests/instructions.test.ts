import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { createInstructions, loadWorkflowGuide, WORKFLOW_SECTIONS } from "../src/instructions.js";

describe("agent workflow", () => {
  it("serves every declared section from the canonical document", () => {
    const source = readFileSync(new URL("../../../docs/agent-workflow.md", import.meta.url), "utf8");
    expect(loadWorkflowGuide().sections).toEqual(WORKFLOW_SECTIONS);
    for (const section of WORKFLOW_SECTIONS) {
      const guide = loadWorkflowGuide(section);
      expect(source).toContain(`## ${section}\n`);
      expect(source).toContain(guide.text);
      expect(guide.text?.length).toBeGreaterThan(100);
    }
  });

  it("keeps startup instructions bounded and critical guidance first", () => {
    for (const directories of [[], ["/example/assets"]]) {
      const instructions = createInstructions(directories);
      expect(Buffer.byteLength(instructions)).toBeLessThan(2048);
      expect(instructions.slice(0, 512)).toContain("denied");
      expect(instructions.slice(0, 512)).toContain("preview");
      expect(instructions.slice(0, 512)).toContain("verify");
      expect(instructions.slice(0, 512)).toContain("unknown outcome");
      expect(instructions.slice(0, 512)).toContain("approval");
      expect(instructions.slice(0, 512)).toContain("workflow_guide");
      expect(instructions.slice(0, 512)).toContain('{"query":');
    }
  });
});
