import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Command } from "commander";

import {
  type CliDependencies,
  ignoreClosedPipe,
  resolveDependencies,
  suppressCommanderStderr
} from "./deps.js";
import { planCliErrorOutput } from "./errors.js";
import { createProgram } from "./program.js";

export { IMPORT_PATCH_FLAGS } from "./commands/shared.js";
export { exitCodeForErrorCode, planCliErrorOutput, planLocalError } from "./errors.js";
export {
  booleanField,
  colorField,
  folderField,
  jsonArrayField,
  jsonObjectField,
  numberField,
  optionalJsonObject,
  optionalPatch,
  stringField,
  truthyStringField
} from "./params.js";
export { createProgram } from "./program.js";
export {
  buildSkillsAddArguments,
  inspectInstalledSkill,
  installSkillIntoRoot,
  syncInstalledSkillCopies,
  updateSkillInRoot
} from "./skill.js";

function argvWantsJson(argv: readonly string[]) {
  return argv.includes("--json");
}

function argvWantsMcpStdio(argv: readonly string[], program: Command) {
  const serve = program.commands
    .find((command) => command.name() === "mcp")!
    .commands.find((command) => command.name() === "serve")!;
  const options = [...program.options, ...serve.options];
  const operands: string[] = [];
  for (let index = 2; index < argv.length && operands.length < 2; index++) {
    const argument = argv[index];
    if (argument === "--") {
      operands.push(...argv.slice(index + 1, index + 3));
      break;
    }
    const flag = argument.split("=")[0];
    const option = options.find((candidate) => candidate.long === flag || candidate.short === flag);
    if (option) {
      if (option.required && !argument.includes("=")) index++;
    } else if (!argument.startsWith("-")) operands.push(argument);
  }
  return operands[0] === "mcp" && operands[1] === "serve";
}

export async function executeCli(argv = process.argv, partialDependencies: Partial<CliDependencies> = {}) {
  const base = resolveDependencies(partialDependencies);
  const releaseStdout = ignoreClosedPipe(base.stdout);
  const releaseStderr = ignoreClosedPipe(base.stderr);

  let commanderWroteStderr = false;
  const dependencies: CliDependencies = {
    ...base,
    stderr: {
      write: (chunk: string) => {
        if (typeof chunk === "string" && chunk.length > 0) {
          commanderWroteStderr = true;
        }
        base.stderr.write(chunk);
      }
    }
  };

  const program = createProgram(dependencies);

  const mcpStdio = argvWantsMcpStdio(argv, program);
  let resolvedJsonMode = argvWantsJson(argv) && !mcpStdio;
  program.hook("preAction", (_thisCommand, actionCommand) => {
    resolvedJsonMode = Boolean(actionCommand.optsWithGlobals().json) && !mcpStdio;
    if (mcpStdio || (actionCommand.name() === "serve" && actionCommand.parent?.name() === "bridge")) {
      releaseStdout();
      releaseStderr();
    }
  });

  if (resolvedJsonMode) {
    suppressCommanderStderr(program);
  }

  try {
    await program.parseAsync(argv, { from: "node" });
    return 0;
  } catch (error) {
    const { exitCode, stdout, stderr } = planCliErrorOutput(error, resolvedJsonMode, {
      commanderAlreadyPrinted: commanderWroteStderr
    });
    if (stdout) {
      dependencies.stdout.write(stdout);
    }
    if (stderr) {
      base.stderr.write(stderr);
    }

    return exitCode;
  }
}

async function main() {
  process.exitCode = await executeCli(process.argv);
}

const currentFilePath = fileURLToPath(import.meta.url);
const entryPath = process.argv[1] ? resolve(process.argv[1]) : "";

if (currentFilePath === entryPath) {
  void main();
}
