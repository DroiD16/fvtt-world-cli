import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  COMMAND_QUERY_MISS_HINT,
  COMMAND_DEFINITIONS,
  ERROR_CODES,
  POLICY_DISCOVERY_TIMEOUT_MS,
  POLICY_SNAPSHOT_COMMAND,
  findCommands,
  getCommandDefinition,
  isKnownCommand
} from "@fvtt-world-cli/protocol";
import { Command, CommanderError, InvalidArgumentError } from "commander";

import type { RegistrationContext } from "./shared.js";
import type { CommandResponseEnvelope } from "../transport-util.js";
import { clientMaxPayloadOption, getCommandConfig } from "../config-io.js";
import { listDocEntries, resolveDocsDirectory } from "../docs.js";
import { localSuccessEnvelope, toTransportErrorEnvelope } from "../envelopes.js";
import { exitCodeForErrorCode, renderProtocolError } from "../errors.js";
import { type CliDependencies, write } from "../deps.js";

const POLICY_AVAILABILITY_CODES: ReadonlySet<string> = new Set([
  ERROR_CODES.DAEMON_UNAVAILABLE,
  ERROR_CODES.BRIDGE_NOT_READY,
  ERROR_CODES.BRIDGE_DISCONNECTED
]);

type PolicyDiscovery =
  | { status: "applied"; approve: ReadonlySet<string>; deny: ReadonlySet<string> }
  | { status: "fallback"; reason: string; detail: string }
  | { status: "failed"; envelope: CommandResponseEnvelope };

function commandNameSet(value: unknown): ReadonlySet<string> {
  return new Set(
    Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : []
  );
}

async function discoverPolicy(command: Command, dependencies: CliDependencies): Promise<PolicyDiscovery> {
  const clientConfig = getCommandConfig(command, dependencies);

  let response: CommandResponseEnvelope;
  try {
    response = await dependencies.sendCommand({
      daemonUrl: clientConfig.daemonUrl,
      deviceCredential: clientConfig.deviceCredential,
      command: POLICY_SNAPSHOT_COMMAND,
      params: {},
      ...clientMaxPayloadOption(dependencies),
      timeoutMs: POLICY_DISCOVERY_TIMEOUT_MS
    });
  } catch (error) {
    response = toTransportErrorEnvelope(error);
  }

  if (response.ok) {
    const snapshot = (response.result ?? {}) as { approve?: unknown; deny?: unknown };
    return {
      status: "applied",
      approve: commandNameSet(snapshot.approve),
      deny: commandNameSet(snapshot.deny)
    };
  }

  const code = response.error?.code ?? ERROR_CODES.INTERNAL_ERROR;
  if (!POLICY_AVAILABILITY_CODES.has(code)) {
    return { status: "failed", envelope: response };
  }

  return { status: "fallback", reason: code, detail: response.error?.message ?? "no reason reported" };
}

interface CommandsOptions {
  family?: string;
  query?: string;
}

export function registerDiscovery({ program, dependencies }: RegistrationContext) {
  program
    .command("commands")
    .description("List discoverable protocol commands and whether each mutates world state")
    .option("--family <name>", "Only commands of this family, e.g. actor")
    .option(
      "--query <words>",
      "Only commands whose name, description, or parameter names contain every word; best match first"
    )
    .addHelpText(
      "after",
      "\nResult key (--json): .result[] holds {command, mutation, approval?} entries and .policy sits beside .result. A --query that matches nothing adds .hint beside .result. With .policy.applied true the list follows the command policy of the GM client holding the bridge: a denied command is left out, so a command absent from the list without --family and --query is denied or unknown, and approval: true marks one that waits for the GM. With .policy.applied false it is the static registry, not filtered by policy."
    )
    .action(async function listCommands(this: Command, options: CommandsOptions) {
      const json = Boolean(this.optsWithGlobals().json);
      const names = findCommands(options);
      if (names === null) {
        throw new InvalidArgumentError("--query needs at least one search word");
      }
      const discovery = await discoverPolicy(this, dependencies);

      if (discovery.status === "failed") {
        const error = discovery.envelope.error;
        if (json) {
          write(dependencies.stdout, `${JSON.stringify(discovery.envelope, null, 2)}\n`);
        } else {
          write(dependencies.stderr, `${renderProtocolError(error)}\n`);
        }
        throw new CommanderError(
          exitCodeForErrorCode(error?.code),
          "fvtt-world-cli.remoteError",
          error?.message ?? "Reading the command policy failed"
        );
      }

      const applied = discovery.status === "applied";
      const payload = names
        .filter((name) => !applied || !discovery.deny.has(name))
        .map((name) => ({
          command: name,
          mutation: COMMAND_DEFINITIONS[name].mutation,
          ...(applied && discovery.approve.has(name) ? { approval: true } : {})
        }));

      const policy = applied
        ? { applied: true, source: "bridge" }
        : { applied: false, source: "static", reason: discovery.reason };
      const hint = options.query !== undefined && names.length === 0 ? COMMAND_QUERY_MISS_HINT : undefined;

      if (json) {
        write(
          dependencies.stdout,
          `${JSON.stringify({ ...localSuccessEnvelope(payload), policy, ...(hint ? { hint } : {}) }, null, 2)}\n`
        );
        return;
      }

      if (hint) {
        write(dependencies.stderr, `${hint}\n`);
      }

      if (!applied) {
        write(
          dependencies.stderr,
          `warning: the command policy of the GM client holding the bridge could not be read (${discovery.reason}: ${discovery.detail}); this is the static command registry, so denied commands are still listed and commands needing approval are not marked.\n`
        );
      }

      write(
        dependencies.stdout,
        payload
          .map(
            (entry) =>
              `${entry.command}\t${entry.mutation ? "write" : "read"}${entry.approval ? "\tapproval" : ""}\n`
          )
          .join("")
      );
    });
  program
    .command("schema")
    .description("Print the parameter JSON schema for a protocol command")
    .argument("<command>", "Protocol command name, e.g. scene.update")
    .addHelpText(
      "after",
      "\nResult key (--json): .result.paramsSchema, with .result.command and .result.mutation. Without --json the schema prints as text."
    )
    .action(function commandSchema(commandName: string) {
      if (!isKnownCommand(commandName)) {
        throw new InvalidArgumentError(`Unknown command: ${commandName}`);
      }

      const definition = getCommandDefinition(commandName);

      const payload = {
        command: commandName,
        mutation: definition.mutation,
        paramsSchema: definition.paramsSchema
      };

      if (Boolean(this.optsWithGlobals().json)) {
        write(dependencies.stdout, `${JSON.stringify(localSuccessEnvelope(payload), null, 2)}\n`);
        return;
      }

      write(
        dependencies.stdout,
        `${[
          `command: ${payload.command}`,
          `mutation: ${payload.mutation ? "write" : "read"}`,
          "paramsSchema:",
          JSON.stringify(payload.paramsSchema, null, 2)
        ].join("\n")}\n`
      );
    });

  program
    .command("docs")
    .description("List or print the documentation shipped with the CLI")
    .argument("[name]", "Document name from the list, e.g. protocol")
    .action(function printDocs(this: Command, name?: string) {
      const docsDirectory = resolveDocsDirectory();
      if (!docsDirectory) {
        throw new CommanderError(
          1,
          "fvtt-world-cli.docsUnavailable",
          "Documentation files are not available in this installation. Use `commands --json` and `schema <command>` for runtime discovery."
        );
      }

      const entries = listDocEntries(docsDirectory);
      const json = Boolean(this.optsWithGlobals().json);

      if (!name) {
        const payload = entries.map((entry) => ({ name: entry.name, title: entry.title }));
        if (json) {
          write(dependencies.stdout, `${JSON.stringify(localSuccessEnvelope(payload), null, 2)}\n`);
          return;
        }
        write(dependencies.stdout, `${entries.map((entry) => `${entry.name}\t${entry.title}`).join("\n")}\n`);
        return;
      }

      const entry = entries.find((candidate) => candidate.name === name.toLowerCase());
      if (!entry) {
        throw new InvalidArgumentError(
          `Unknown document: ${name}. Available: ${entries.map((candidate) => candidate.name).join(", ")}`
        );
      }

      const content = readFileSync(resolve(docsDirectory, entry.file), "utf8");
      if (json) {
        write(
          dependencies.stdout,
          `${JSON.stringify(localSuccessEnvelope({ name: entry.name, title: entry.title, content }), null, 2)}\n`
        );
        return;
      }
      write(dependencies.stdout, content.endsWith("\n") ? content : `${content}\n`);
    });
}
