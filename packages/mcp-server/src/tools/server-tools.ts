import { PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";
import { z } from "zod";
import { McpAdapterError, serializeMcpError } from "../errors.js";
import { USER_GUIDANCE, guidanceForError, guidanceForRefusal } from "../guidance.js";
import { loadWorkflowGuide } from "../instructions.js";
import type { ToolRegistry } from "../server.js";
import { readWorldPolicy } from "./command-tools.js";

export function registerServerTools(registry: ToolRegistry) {
  const empty = z.object({}).strict();
  registry.register(
    "bridge_status",
    "Check daemon availability, connected world, policy, pairing requests and allowed local folders before world work.",
    empty,
    { readOnly: true },
    async (_args, scope) => {
      let info;
      try {
        info = await registry.connection.info(scope);
      } catch (error) {
        const thrown = serializeMcpError(error);
        const starting = thrown.details?.starting === true;
        const failure = starting ? thrown : serializeMcpError(registry.connection.error ?? error);
        return registry.value("bridge_status", {
          daemon: starting ? { available: false, starting } : { available: false, error: failure },
          world: { known: false },
          policy: { known: false },
          pairing: { known: false },
          allowedDirectories: registry.allowedDirectories,
          userGuidance: guidanceForError(failure.code, failure.details) ?? USER_GUIDANCE.unavailable
        });
      }
      const compatible = info.protocolVersion === PROTOCOL_VERSION;
      const refusal = info.bridge.connected ? undefined : info.bridge.versionRefusal;
      const status: Record<string, unknown> = {
        daemon: { available: true, ...info, compatible },
        world: { known: false, reason: compatible && !refusal ? "bridge_not_connected" : "version_mismatch" },
        policy: { known: false },
        pairing: { known: false },
        allowedDirectories: registry.allowedDirectories
      };
      if (!compatible) status.userGuidance = USER_GUIDANCE.mismatch;
      else {
        try {
          const client = await registry.connection.client(scope);
          const pending = await client.requestControl({
            operation: "auth.pending",
            params: {},
            timeoutMs: 5000
          });
          if (pending.ok) {
            const data = pending.result as {
              pending?: Array<Record<string, unknown>>;
              lastPageOpen?: { opened?: boolean } | null;
            };
            const requests = Array.isArray(data.pending) ? data.pending : [];
            const lastPageOpen = data.lastPageOpen ?? null;
            status.pairing = {
              known: true,
              count: requests.length,
              requests: requests.map(
                ({ origin, worldId, worldTitle, userId, userName, label, clientId }) => ({
                  origin,
                  worldId,
                  worldTitle,
                  userId,
                  userName,
                  label,
                  clientId
                })
              ),
              lastPageOpen
            };
            if (requests.length)
              status.userGuidance =
                lastPageOpen?.opened === false ? USER_GUIDANCE.pairingFailed : USER_GUIDANCE.pairing;
          }
          if (info.bridge.connected) {
            const world = await client.send({ command: "system.info", params: {}, timeoutMs: 5000 });
            if (world.ok) status.world = { known: true, ...(world.result as object) };
            else status.world = { known: false, error: world.error };
            status.policy = await readWorldPolicy(registry.connection, scope);
          } else if (!status.userGuidance)
            status.userGuidance = refusal
              ? guidanceForRefusal(refusal.staleComponent)
              : info.bridge.worldId
                ? USER_GUIDANCE.disconnected
                : USER_GUIDANCE.noWorld;
        } catch (error) {
          const failure = serializeMcpError(error);
          status.connectionError = failure;
          status.userGuidance = guidanceForError(failure.code, failure.details) ?? USER_GUIDANCE.unavailable;
        }
      }
      if (!registry.allowedDirectories.length) status.fileGuidance = USER_GUIDANCE.directories;
      return registry.value("bridge_status", status);
    }
  );
  registry.register(
    "pairing_open",
    "Ask the local helper to open the human pairing approval page in the browser. Use again if the page was lost. This never approves a pairing and returns no secret URL.",
    empty,
    { readOnly: false, destructive: false },
    async (_args, scope) => {
      const result = await (
        await registry.connection.client(scope)
      ).requestControl({ operation: "auth.open", params: {}, timeoutMs: 5000 });
      if (!result.ok)
        throw new McpAdapterError(result.error!.code, result.error!.message, result.error!.details);
      return registry.value("pairing_open", { opened: true });
    }
  );
  registry.register(
    "approval_await",
    "Continue the original operation using its approvalId. A download completes its local file write here. waitMs:0 checks once without parking; a pending result is not evidence that execution has not begun.",
    z
      .object({
        approvalId: z.string(),
        waitMs: z.number().int().min(0).max(registry.approvalInlineWaitMs).optional()
      })
      .strict(),
    { readOnly: false },
    async (args, scope) => {
      const waitMs = args.waitMs ?? registry.approvalInlineWaitMs;
      return registry.approvals.await(
        args.approvalId,
        {
          ...scope,
          deadlineAt:
            Date.now() + (waitMs === 0 ? 5000 : Math.min(waitMs, Math.max(0, scope.deadlineAt - Date.now())))
        },
        waitMs === 0
      );
    }
  );
  registry.register(
    "approval_cancel",
    "Request cancellation of the original operation before execution. A running world mutation or local download write may already be beyond cancellation; report only the returned confirmed outcome.",
    z.object({ approvalId: z.string() }).strict(),
    { readOnly: false },
    (args, scope) => registry.approvals.cancel(args.approvalId, scope)
  );
  registry.register(
    "result_fetch",
    'Read a bounded UTF-8 fragment of a saved result. Example: {"resultId":"returned-id","pointer":"/actors","offset":0}. Follow nextOffset until complete. A preview fragment is text, not a complete JSON document.',
    z
      .object({
        resultId: z.string(),
        pointer: z.string().optional(),
        offset: z.number().int().nonnegative().optional(),
        length: z.number().int().positive().optional()
      })
      .strict(),
    { readOnly: true },
    (args) => registry.results.fetch(args)
  );
  registry.register(
    "workflow_guide",
    'Read the shared world-editing workflow. Omit section to list sections. Example: {"section":"errors"} for retry rules.',
    z.object({ section: z.string().optional() }).strict(),
    { readOnly: true },
    (args) => registry.value("workflow_guide", loadWorkflowGuide(args.section))
  );
  registry.register(
    "bridge_stop",
    "Stop the shared managed local helper ONLY when the user directly asks. Other MCP/CLI clients lose their connections.",
    empty,
    { readOnly: false },
    async (_args, scope) => {
      try {
        await registry.connection.info(scope);
      } catch (error) {
        if (serializeMcpError(error).details?.delivery === "not_sent") throw error;
        throw registry.connection.error ?? error;
      }
      return registry.value("bridge_stop", await registry.connection.stop(scope));
    }
  );
}
