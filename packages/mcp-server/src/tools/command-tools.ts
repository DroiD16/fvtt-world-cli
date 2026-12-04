import {
  DISCOVERABLE_COMMAND_NAMES,
  ERROR_CODES,
  getCommandDefinition,
  getCommandMetadata,
  isReadOnlyCommand,
  searchCommands
} from "@fvtt-world-cli/protocol";
import { commandRunWaitMs } from "fvtt-world-cli/lib";
import { z } from "zod";
import type { CallScope } from "../approval.js";
import type { McpConnection } from "../connection.js";
import { McpAdapterError, serializeMcpError } from "../errors.js";
import type { ToolRegistry } from "../server.js";

export interface WorldPolicy {
  applied: boolean;
  approve: string[];
  deny: string[];
  reason?: string;
}

export async function readWorldPolicy(connection: McpConnection, scope: CallScope): Promise<WorldPolicy> {
  try {
    const info = await connection.info(scope);
    if (!info.bridge.connected)
      return { applied: false, approve: [], deny: [], reason: "bridge_not_connected" };
    const response = await (
      await connection.client(scope)
    ).send({ command: "policy.snapshot", params: {}, timeoutMs: 5000 });
    if (response.ok) {
      const policy = response.result as { approve: string[]; deny: string[] };
      return { applied: true, ...policy };
    }
    return { applied: false, approve: [], deny: [], reason: response.error?.code ?? "unknown" };
  } catch (error) {
    const failure = serializeMcpError(error);
    return {
      applied: false,
      approve: [],
      deny: [],
      reason: failure.details?.starting === true ? "starting" : failure.code
    };
  }
}

const discoverable = new Set<string>(DISCOVERABLE_COMMAND_NAMES);
function requireCommand(name: string) {
  if (discoverable.has(name)) return;
  const parts = name.split(".");
  const nearest = [...discoverable]
    .map((candidate) => ({
      candidate,
      score: candidate.split(".").filter((part) => parts.includes(part)).length
    }))
    .sort((a, b) => b.score - a.score || a.candidate.localeCompare(b.candidate))
    .slice(0, 5)
    .map((value) => value.candidate);
  throw new McpAdapterError("MCP_UNKNOWN_COMMAND", "Choose a discoverable command with command_list.", {
    name,
    nearest
  });
}

export function registerCommandTools(registry: ToolRegistry) {
  registry.register(
    "command_list",
    'List available command names, descriptions and current world policy. Example: {"family":"actor"}. Search with words matched in names, descriptions and parameter names, best match first: {"query":"move file"}. Without a connected world policy is unknown; presence never grants permission.',
    z.object({ family: z.string().optional(), query: z.string().optional() }).strict(),
    { readOnly: true },
    async (args, scope) => {
      const inFamily = DISCOVERABLE_COMMAND_NAMES.filter(
        (name) => !args.family || name.startsWith(`${args.family}.`)
      );
      const names = args.query === undefined ? inFamily : searchCommands(args.query, inFamily);
      if (names === null)
        throw new McpAdapterError(ERROR_CODES.INVALID_PARAMS, "Pass at least one search word in query.", {
          field: "query"
        });
      const policy = await readWorldPolicy(registry.connection, scope);
      return registry.value("command_list", {
        commands: names.map((name) => ({
          ...getCommandMetadata(name),
          ...(policy.applied
            ? {
                policy: policy.deny.includes(name)
                  ? "deny"
                  : policy.approve.includes(name)
                    ? "approve"
                    : "allow"
              }
            : {})
        })),
        policy: { applied: policy.applied, ...(policy.reason ? { reason: policy.reason } : {}) }
      });
    }
  );
  registry.register(
    "command_describe",
    'Read the exact request schema and effects before an unfamiliar command. Example: {"name":"actor.update"}. Policy is checked again when a command runs.',
    z.object({ name: z.string() }).strict(),
    { readOnly: true },
    async (args, scope) => {
      requireCommand(args.name);
      const policy = await readWorldPolicy(registry.connection, scope);
      return registry.value("command_describe", {
        ...getCommandMetadata(args.name),
        paramsSchema: getCommandDefinition(args.name)!.paramsSchema,
        policy: policy.applied
          ? {
              applied: true,
              behavior: policy.deny.includes(args.name)
                ? "deny"
                : policy.approve.includes(args.name)
                  ? "approve"
                  : "allow"
            }
          : { applied: false, reason: policy.reason }
      });
    }
  );
  for (const readOnly of [true, false]) {
    const tool = readOnly ? "command_read" : "command_write";
    registry.register(
      tool,
      readOnly
        ? 'Run a discoverable command without effects. Inspect its schema first. Example: {"name":"actor.get","params":{"actorId":"known-id"}}. For Foundry files use file.list or file.read.'
        : 'Run a discoverable command that changes content or has effects, including reloads and displays. Its actual effects appear in command_describe. Example: {"name":"actor.update","params":{"actorId":"known-id","changes":{"name":"New name"},"dryRun":true}}. Use dryRun and idempotencyKey only where the command schema supports them.',
      z.object({ name: z.string(), params: z.record(z.string(), z.unknown()) }).strict(),
      { readOnly },
      async (args, scope) => {
        requireCommand(args.name);
        if (isReadOnlyCommand(args.name) !== readOnly)
          throw new McpAdapterError(
            readOnly ? "COMMAND_NOT_READ_ONLY" : "COMMAND_READ_ONLY",
            `Use ${readOnly ? "command_write" : "command_read"} for this command.`,
            { command: args.name }
          );
        const dispatchWaitMs = commandRunWaitMs(args.name, args.params);
        return registry.approvals.execute(args.name, args.params, scope, {
          tool,
          ...(dispatchWaitMs === undefined ? {} : { dispatchWaitMs })
        });
      }
    );
  }
}
