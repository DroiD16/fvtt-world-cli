import { COMMAND_DEFINITIONS, DISCOVERABLE_COMMAND_NAMES } from "@fvtt-world-cli/protocol";
import { type Command, InvalidArgumentError } from "commander";
import { describe, expect, it } from "vitest";

import { protocolCommandOf } from "../src/commands/shared.js";
import { createProgram } from "../src/index.js";

function walk(command: Command, visit: (command: Command, path: string[]) => void, path: string[] = []) {
  visit(command, path);
  for (const child of command.commands) {
    walk(child, visit, [...path, child.name()]);
  }
}

function collectBindings() {
  const bound: Array<{ path: string; protocolName: string; description: string }> = [];
  const unbound: Array<{ path: string; description: string; leaf: boolean }> = [];
  walk(createProgram({}), (command, path) => {
    if (path.length === 0) return;
    const protocolName = protocolCommandOf(command);
    if (protocolName === null) {
      unbound.push({
        path: path.join(" "),
        description: command.description(),
        leaf: command.commands.length === 0
      });
      return;
    }
    bound.push({ path: path.join(" "), protocolName, description: command.description() });
  });
  return { bound, unbound };
}

describe("CLI descriptions of protocol commands", () => {
  const { bound, unbound } = collectBindings();

  it("shows the registry description on every CLI verb bound to a protocol command", () => {
    expect(bound.length).toBeGreaterThan(0);
    for (const entry of bound) {
      expect(entry.description, entry.path).toBe(COMMAND_DEFINITIONS[entry.protocolName].description);
    }
  });

  it("binds every discoverable protocol command to at least one CLI verb", () => {
    const boundNames = new Set(bound.map((entry) => entry.protocolName));
    expect([...DISCOVERABLE_COMMAND_NAMES].filter((name) => !boundNames.has(name))).toEqual([]);
    expect([...boundNames].filter((name) => !DISCOVERABLE_COMMAND_NAMES.includes(name))).toEqual([]);
  });

  it("keeps local commands and command groups on their own descriptions", () => {
    const localLeaves = unbound.filter((entry) => entry.leaf).map((entry) => entry.path);
    for (const path of [
      "auth approve",
      "bridge serve",
      "bridge release",
      "config get",
      "exec",
      "commands",
      "schema",
      "docs",
      "skill install"
    ]) {
      expect(localLeaves).toContain(path);
    }
    for (const entry of unbound) {
      if (!entry.leaf) expect(entry.description, entry.path).not.toBe("");
    }
    for (const path of ["scene", "scene token", "actor item effect", "auth", "bridge"]) {
      expect(unbound.map((entry) => entry.path)).toContain(path);
    }
  });
});

describe("CLI --include options", () => {
  it("accept exactly the include enum of the protocol command each verb is bound to", () => {
    const checked: string[] = [];
    walk(createProgram({}), (command, path) => {
      const option = command.options.find((entry) => entry.long === "--include");
      if (!option) return;
      const protocolName = protocolCommandOf(command);
      if (path.join(" ") === "document get") {
        expect(protocolName).toBeNull();
        return;
      }
      expect(protocolName, path.join(" ")).not.toBeNull();
      const allowed = COMMAND_DEFINITIONS[protocolName as string].paramsSchema.properties.include.items.enum;
      const parse = option.parseArg as (value: string, previous: unknown) => unknown;
      expect(parse(allowed.join(","), undefined), path.join(" ")).toEqual(allowed);
      expect(() => parse("not-a-field", undefined), path.join(" ")).toThrow(InvalidArgumentError);
      checked.push(protocolName as string);
    });
    expect(checked).toEqual(expect.arrayContaining(["actor.get", "system.info", "compendium.get"]));
  });
});
