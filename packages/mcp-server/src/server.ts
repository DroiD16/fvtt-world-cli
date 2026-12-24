import { McpServer } from "@modelcontextprotocol/server";
import type { z } from "zod";
import {
  createApprovalManager,
  DEFAULT_APPROVAL_INLINE_WAIT_MS,
  type CallScope,
  type OperationResult
} from "./approval.js";
import { createMcpConnection, type McpConnection } from "./connection.js";
import { createLocalFiles } from "./files.js";
import { serializeMcpError } from "./errors.js";
import { guidanceForFailure } from "./guidance.js";
import { createInstructions } from "./instructions.js";
import { ResultStore, DEFAULT_INLINE_RESULT_BYTES, MCP_SERVER_INFO, type McpToolResult } from "./results.js";
import { registerCommandTools } from "./tools/command-tools.js";
import { registerServerTools } from "./tools/server-tools.js";
import { registerFileTools } from "./tools/file-tools.js";

export interface McpServerOptions {
  allowedDirectories?: string[];
  inlineResultBytes?: number;
  approvalInlineWaitMs?: number;
  connection?: McpConnection;
  connectionOptions?: Parameters<typeof createMcpConnection>[0];
  logger?: { error(message: string): void };
}
export interface ToolEffects {
  readOnly: boolean;
  destructive?: boolean;
}

export interface ToolRegistry {
  register<T extends z.ZodObject>(
    name: string,
    description: string,
    schema: T,
    effects: ToolEffects,
    handler: (
      args: z.infer<T>,
      scope: CallScope
    ) => Promise<OperationResult | McpToolResult> | OperationResult | McpToolResult
  ): void;
  value(tool: string, data: unknown): OperationResult;
  connection: McpConnection;
  approvals: ReturnType<typeof createApprovalManager>;
  results: ResultStore;
  allowedDirectories: string[];
  approvalInlineWaitMs: number;
}

export async function createMcpServer(options: McpServerOptions) {
  const connection = options.connection ?? createMcpConnection(options.connectionOptions!);
  const inlineResultBytes = options.inlineResultBytes ?? DEFAULT_INLINE_RESULT_BYTES;
  const files = await createLocalFiles(options.allowedDirectories ?? [], { inlineResultBytes });
  const approvalInlineWaitMs = options.approvalInlineWaitMs ?? DEFAULT_APPROVAL_INLINE_WAIT_MS;
  const results = new ResultStore({ inlineResultBytes });
  const approvals = createApprovalManager(connection, { results });
  const server = new McpServer(MCP_SERVER_INFO, {
    instructions: createInstructions(files.allowedDirectories)
  });
  let closePromise: Promise<void> | null = null;
  const close = () => (closePromise ??= approvals.close().finally(() => connection.close()));
  const originalClose = server.close.bind(server);
  server.close = async () => {
    await close();
    await originalClose();
  };
  server.server.onclose = () => {
    void close();
  };
  const registry: ToolRegistry = {
    connection,
    approvals,
    results,
    allowedDirectories: files.allowedDirectories,
    approvalInlineWaitMs,
    value(tool, data) {
      return { operation: { tool, status: "succeeded", outcome: "complete" }, data };
    },
    register(name, description, inputSchema, { readOnly, destructive = !readOnly }, handler) {
      server.registerTool(
        name,
        {
          description,
          inputSchema: inputSchema as z.ZodObject,
          annotations: { readOnlyHint: readOnly, destructiveHint: destructive, openWorldHint: false }
        },
        async (args, ctx) => {
          const started = Date.now();
          const token = ctx.mcpReq._meta?.progressToken;
          let progress = 0;
          const timer =
            token === undefined
              ? null
              : setInterval(() => {
                  void ctx.mcpReq
                    .notify({
                      method: "notifications/progress",
                      params: {
                        progressToken: token,
                        progress: ++progress,
                        message: "Waiting for the operation outcome"
                      }
                    })
                    .catch(() => {});
                }, 5000);
          let settled: OperationResult | undefined;
          try {
            const result = await handler(args as never, {
              deadlineAt: started + approvalInlineWaitMs,
              signal: ctx.mcpReq.signal
            });
            if ("structuredContent" in result) return result as McpToolResult;
            settled = result;
            const failure = (result.data as { error?: { code?: string; details?: Record<string, unknown> } })
              ?.error;
            const guidance = result.isError
              ? await guidanceForFailure(
                  connection,
                  String(failure?.code ?? ""),
                  failure?.details,
                  ctx.mcpReq.signal
                )
              : undefined;
            return results.deliverToClient(
              result.operation,
              guidance ? { ...(result.data as object), userGuidance: guidance } : result.data,
              result.isError
            );
          } catch (error) {
            const failure = serializeMcpError(error);
            if (settled) return results.unavailable(settled.operation, failure.code, settled.isError);
            const guidance = await guidanceForFailure(
              connection,
              failure.code,
              failure.details,
              ctx.mcpReq.signal
            );
            return results.deliver(
              {
                tool: name,
                status: "failed",
                outcome: failure.details?.indeterminate ? "indeterminate" : "complete",
                error: { code: failure.code }
              },
              { error: failure, ...(guidance ? { userGuidance: guidance } : {}) },
              true
            );
          } finally {
            if (timer) clearInterval(timer);
          }
        }
      );
    }
  };
  registerCommandTools(registry);
  registerServerTools(registry);
  if (files.allowedDirectories.length) registerFileTools(registry, files);
  connection.start();
  return server;
}
