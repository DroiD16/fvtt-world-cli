import { z } from "zod";
import { McpAdapterError } from "../errors.js";
import type { ToolRegistry } from "../server.js";
import type { createLocalFiles } from "../files.js";

export function registerFileTools(
  registry: ToolRegistry,
  files: Awaited<ReturnType<typeof createLocalFiles>>
) {
  registry.register(
    "local_file_list",
    'List allowed folders or the immediate entries in one allowed local folder, without reading contents. Example: {"directory":"a returned folder path"}. Use a returned file path with file_upload; this is separate from Foundry file.list.',
    z
      .object({
        directory: z.string().optional(),
        cursor: z.string().optional(),
        limit: z.number().int().min(1).max(200).optional()
      })
      .strict(),
    true,
    async (args) =>
      registry.value(
        "local_file_list",
        await files.list(args, Math.max(256, Math.floor(registry.inlineResultBytes / 3) - 600))
      )
  );
  registry.register(
    "file_upload",
    'Upload an allowed local file into Foundry\'s managed data tree. Use sourcePath from local_file_list unless already known. Example: {"sourcePath":"returned local path","path":"worlds/world-id/art.png"}. World policy and validation apply.',
    z
      .object({
        sourcePath: z.string(),
        path: z.string(),
        mimeType: z.string().optional(),
        dryRun: z.boolean().optional(),
        idempotencyKey: z.string().optional()
      })
      .strict(),
    false,
    async (args, scope) => {
      const client = await registry.connection.client(scope.signal);
      const info = await client.send({
        command: "system.info",
        params: {},
        timeoutMs: Math.max(1, scope.deadlineAt - Date.now()),
        signal: scope.signal
      });
      if (!info.ok) throw new McpAdapterError(info.error!.code, info.error!.message, info.error!.details);
      const maxBytes = (info.result as { limits?: { uploadBytes?: number } }).limits?.uploadBytes;
      if (typeof maxBytes !== "number")
        throw new McpAdapterError(
          "MCP_UPLOAD_LIMIT_UNKNOWN",
          "The connected bridge did not report its upload limit."
        );
      const { sourcePath, ...params } = args;
      const upload = await files.prepareUpload(sourcePath, maxBytes);
      return registry.approvals.execute(
        "file.upload",
        { ...params, contentBase64: upload.contentBase64 },
        scope,
        { tool: "file_upload" }
      );
    }
  );
  registry.register(
    "file_download",
    "Read a managed Foundry file and exclusively create an allowed local destination. Existing files are never overwritten. Success means local bytes are saved; continue pending downloads with approval_await.",
    z.object({ path: z.string(), destinationPath: z.string() }).strict(),
    false,
    async (args, scope) => {
      const destination = await files.validateDestination(args.destinationPath);
      return registry.approvals.execute("file.read", { path: args.path, encoding: "base64" }, scope, {
        tool: "file_download",
        identity: { path: args.path, destinationPath: destination },
        finalize: async (response) => {
          const result = response.result as { contentBase64?: unknown; content?: unknown };
          const content = result.contentBase64 ?? result.content;
          if (typeof content !== "string")
            throw new McpAdapterError(
              "MCP_INVALID_FILE_RESPONSE",
              "Foundry did not return base64 file data."
            );
          return files.writeDownload(destination, content);
        }
      });
    }
  );
}
