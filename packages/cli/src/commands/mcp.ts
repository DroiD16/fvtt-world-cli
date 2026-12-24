import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { Command, InvalidArgumentError, Option } from "commander";

import type { RegistrationContext } from "./shared.js";
import { parsePositiveInt } from "../parse.js";

interface McpServeOptions {
  allowDir?: string[];
  inlineResultBytes?: number;
  idleMinutes?: number;
}

function resolveCliEntry() {
  const directory = dirname(fileURLToPath(import.meta.url));
  return [
    resolve(directory, "../bin/fvtt-world-cli.js"),
    resolve(directory, "../../bin/fvtt-world-cli.js")
  ].find(existsSync)!;
}

export function registerMcp({ program, dependencies }: RegistrationContext) {
  program
    .command("mcp")
    .description("Connect an MCP client to Foundry")
    .command("serve")
    .description("Serve MCP over stdio; stdout is reserved for MCP messages")
    .option(
      "--allow-dir <path>",
      "Allow local file access beneath this directory (repeatable)",
      (value: string, previous: string[] = []) => {
        if (!value.trim()) throw new InvalidArgumentError("Provide a non-empty directory path.");
        return [...previous, value];
      }
    )
    .addOption(
      new Option(
        "--inline-result-bytes <bytes>",
        "Maximum inline result size excluding image blocks"
      ).argParser(parsePositiveInt)
    )
    .addOption(
      new Option("--idle-minutes <minutes>", "Managed daemon idle grace").argParser(parsePositiveInt)
    )
    .action(async function serveMcp(this: Command, options: McpServeOptions) {
      const { startStdio } = await import("@fvtt-world-cli/mcp-server");
      const config = dependencies.configStore.readConfig();
      const daemonUrl = this.optsWithGlobals().daemonUrl as string | undefined;
      const args = [resolveCliEntry(), "bridge", "serve", "--managed"];
      if (daemonUrl) args.push("--daemon-url", daemonUrl);
      if (options.idleMinutes !== undefined) args.push("--idle-minutes", String(options.idleMinutes));
      await startStdio({
        configStore: dependencies.configStore,
        env: dependencies.env,
        daemonUrl,
        allowedDirectories: options.allowDir ?? config?.fileSourceDirectories ?? [],
        inlineResultBytes: options.inlineResultBytes,
        idleMinutes: options.idleMinutes,
        daemonCommand: { command: process.execPath, args }
      });
    });
}
