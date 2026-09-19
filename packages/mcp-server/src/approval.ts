import { randomUUID } from "node:crypto";
import {
  createApprovalWait,
  localErrorEnvelope,
  readPendingApproval,
  type CommandResponseEnvelope,
  type ApprovalWait
} from "fvtt-world-cli/lib";
import { McpAdapterError, serializeMcpError } from "./errors.js";
import type { McpConnection } from "./connection.js";
import type { Operation, ResultStore } from "./results.js";

export const DEFAULT_APPROVAL_INLINE_WAIT_MS = 45_000;
const RETENTION_MS = 15 * 60_000;
const ADAPTER_PREFIX = "mcp-download-";

export interface CallScope {
  deadlineAt: number;
  signal?: AbortSignal;
}
export interface OperationResult {
  operation: Operation;
  data: unknown;
  isError?: boolean;
}
interface Context {
  identity: Operation;
  response?: CommandResponseEnvelope;
  pending?: ReturnType<typeof readPendingApproval>;
  wait?: ApprovalWait;
  adapterId?: string;
  finalize?: (response: CommandResponseEnvelope) => Promise<unknown>;
  writing?: Promise<void>;
  final?: OperationResult;
  owned: boolean;
  expiresAt: number;
  idempotencyKey?: unknown;
}

function errorEnvelope(error: unknown) {
  const value = serializeMcpError(error);
  return localErrorEnvelope(value.code, value.message, value.details);
}

function interrupted(scope: CallScope) {
  return scope.signal?.aborted || Date.now() >= scope.deadlineAt;
}

export async function withinScope<T>(work: Promise<T>, scope: CallScope): Promise<T | undefined> {
  if (interrupted(scope)) return undefined;
  let timer: ReturnType<typeof setTimeout>;
  let abort = () => {};
  const stop = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), Math.max(0, scope.deadlineAt - Date.now()));
    abort = () => resolve(undefined);
    scope.signal?.addEventListener("abort", abort, { once: true });
  });
  try {
    return await Promise.race([work, stop]);
  } finally {
    clearTimeout(timer!);
    scope.signal?.removeEventListener("abort", abort);
  }
}

export function createApprovalManager(
  connection: McpConnection,
  { maxContexts = 100, results }: { maxContexts?: number; results?: ResultStore } = {}
) {
  const contexts = new Map<string, Context>();
  const active = new Set<Context>();
  const send = async (request: {
    command: string;
    params: Record<string, unknown>;
    timeoutMs: number;
    signal?: AbortSignal;
  }) => (await connection.client(request.signal)).send(request);

  function prune() {
    for (const [id, context] of contexts)
      if (context.expiresAt < Date.now() && !context.writing) contexts.delete(id);
  }
  function pendingResult(context: Context): OperationResult {
    return {
      operation: {
        ...context.identity,
        status: "approval_pending",
        approvalId: context.adapterId ?? context.pending?.approvalId,
        ...(context.pending ? { expiresAt: context.pending.expiresAt } : {}),
        next: "approval_await",
        ...(context.idempotencyKey === undefined ? {} : { idempotencyKey: context.idempotencyKey })
      },
      data: {
        status: "approval_pending",
        approvalId: context.adapterId ?? context.pending?.approvalId,
        ...(context.pending ? { expiresAt: context.pending.expiresAt } : {}),
        next: "approval_await",
        ...(context.idempotencyKey === undefined ? {} : { idempotencyKey: context.idempotencyKey })
      }
    };
  }
  function settle(
    context: Context,
    response: CommandResponseEnvelope,
    data = response.ok ? response.result : { error: response.error }
  ) {
    const value = (response.ok ? response.result : response.error?.details) as
      Record<string, unknown> | undefined;
    const indeterminate =
      value?.indeterminate === true ||
      value?.localOutcome === "indeterminate" ||
      value?.mutation === "unknown" ||
      (Array.isArray(value?.outcomes) && value.outcomes.some((outcome) => outcome?.status === "unknown")) ||
      ["APPROVAL_UNKNOWN", "BRIDGE_DISCONNECTED", "BRIDGE_TIMEOUT", "FOG_RESET_UNCONFIRMED"].includes(
        response.error?.code ?? ""
      );
    context.final = {
      operation: {
        ...context.identity,
        requestId: context.identity.requestId ?? response.id,
        status: response.ok ? "succeeded" : "failed",
        outcome: indeterminate
          ? "indeterminate"
          : value?.partial === true || value?.complete === false || value?.mutation === "partial"
            ? "partial"
            : "complete",
        ...(value && Object.hasOwn(value, "confirmation") ? { confirmation: value.confirmation } : {}),
        ...(value && Object.hasOwn(value, "mutation") ? { mutation: value.mutation } : {}),
        ...(value && Object.hasOwn(value, "reconciliation") ? { reconciliation: value.reconciliation } : {}),
        ...(response.error ? { error: { code: response.error.code } } : {})
      },
      data,
      ...(!response.ok ? { isError: true } : {})
    };
    context.expiresAt = Date.now() + RETENTION_MS;
    context.owned = false;
    return context.final;
  }
  async function finish(
    context: Context,
    response: CommandResponseEnvelope,
    scope: CallScope
  ): Promise<OperationResult> {
    context.response = response;
    if (!response.ok || !context.finalize) return settle(context, response);
    if (!context.writing && !context.final) {
      context.writing = context
        .finalize(response)
        .then(
          (data) => {
            settle(context, response, data);
          },
          (error) => {
            settle(context, errorEnvelope(error));
          }
        )
        .finally(() => {
          context.writing = undefined;
        });
    }
    if (context.writing) await withinScope(context.writing, scope);
    return context.final ?? pendingResult(context);
  }
  function attachPending(context: Context, response: CommandResponseEnvelope) {
    const pending = readPendingApproval(response);
    if (!pending) return undefined;
    const known = contexts.get(context.adapterId ?? pending.approvalId);
    if (known && known !== context) {
      known.owned ||= response.error?.details?.createdForRequest === true;
      return known;
    }
    context.pending = pending;
    context.response = response;
    context.wait = createApprovalWait({ pendingResponse: response, send })!;
    context.owned = response.error?.details?.createdForRequest === true;
    context.expiresAt = Math.max(Date.now(), pending.expiresAt) + RETENTION_MS;
    contexts.set(context.adapterId ?? pending.approvalId, context);
    return context;
  }
  async function resume(context: Context, scope: CallScope, once = false): Promise<OperationResult> {
    if (context.final) return context.final;
    if (context.writing) {
      await withinScope(context.writing, scope);
      return context.final ?? pendingResult(context);
    }
    if (!context.wait) return pendingResult(context);
    let wait = context.wait;
    const onceAbort = new AbortController();
    if (once) {
      wait = createApprovalWait({
        pendingResponse: context.response!,
        send: async (request) => {
          const response = await send({
            ...request,
            params: { ...request.params, waitMs: 0 },
            timeoutMs: Math.min(request.timeoutMs, 5000)
          });
          onceAbort.abort();
          return response;
        }
      })!;
    }
    const outcome = await wait.poll({ ...scope, signal: once ? onceAbort.signal : scope.signal });
    if (outcome.kind === "pending") return pendingResult(context);
    return finish(context, outcome.envelope, scope);
  }
  function contextFor(approvalId: string): Context {
    prune();
    const known = contexts.get(approvalId);
    if (known) return known;
    if (approvalId.startsWith(ADAPTER_PREFIX))
      throw new McpAdapterError(
        "MCP_OPERATION_CONTEXT_LOST",
        "The download continuation is no longer available. Check the local destination before starting a new download; its outcome is unknown.",
        { approvalId, indeterminate: true }
      );
    const context: Context = {
      identity: { command: "unknown" },
      owned: false,
      expiresAt: Date.now() + RETENTION_MS
    };
    attachPending(
      context,
      localErrorEnvelope("APPROVAL_PENDING", "Read approval outcome", {
        approvalId,
        expiresAt: Date.now() + RETENTION_MS,
        command: "unknown"
      })
    );
    if (!context.wait)
      throw new McpAdapterError(
        "MCP_INVALID_APPROVAL_ID",
        "Use the approvalId returned by the original call."
      );
    return context;
  }

  return {
    async execute(
      command: string,
      params: Record<string, unknown>,
      scope: CallScope,
      options: {
        tool?: string;
        identity?: Operation;
        finalize?: (response: CommandResponseEnvelope) => Promise<unknown>;
      } = {}
    ): Promise<OperationResult> {
      prune();
      if (contexts.size >= maxContexts)
        throw new McpAdapterError(
          "MCP_OPERATION_LIMIT",
          "Finish existing operations before starting another one."
        );
      const context: Context = {
        identity: { command, tool: options.tool ?? command, ...options.identity },
        owned: false,
        expiresAt: Date.now() + RETENTION_MS,
        idempotencyKey: params.idempotencyKey,
        finalize: options.finalize
      };
      if (options.finalize) {
        context.adapterId = ADAPTER_PREFIX + randomUUID();
      }
      active.add(context);
      let dispatched = false;
      const abort = new AbortController();
      const forwardAbort = () => abort.abort();
      scope.signal?.addEventListener("abort", forwardAbort, { once: true });
      const timer = setTimeout(() => abort.abort(), Math.max(0, scope.deadlineAt - Date.now()));
      try {
        const client = await connection.client(abort.signal);
        const info = await withinScope(
          connection.info().catch(() => null),
          scope
        );
        if (info)
          context.identity = {
            ...context.identity,
            daemonInstanceId: info.instanceId,
            worldId: info.bridge.worldId
          };
        if (interrupted(scope) || abort.signal.aborted)
          throw new McpAdapterError("DAEMON_UNAVAILABLE", "The call expired before command dispatch", {
            delivery: "not_sent"
          });
        results?.checkPendingBudget(
          pendingResult({
            ...context,
            identity: { ...context.identity, requestId: randomUUID() },
            pending: { approvalId: "A".repeat(22), expiresAt: Number.MAX_SAFE_INTEGER, command }
          }).operation
        );
        if (context.adapterId) contexts.set(context.adapterId, context);
        dispatched = true;
        const response = await client.send({
          command,
          params,
          timeoutMs: Math.max(1, scope.deadlineAt - Date.now()),
          signal: abort.signal
        });
        context.identity.requestId = response.id;
        const pendingContext = attachPending(context, response);
        if (pendingContext) return await resume(pendingContext, scope);
        return await finish(context, response, scope);
      } catch (error) {
        if (!dispatched && error instanceof McpAdapterError && error.code === "MCP_RESULT_BUDGET_TOO_SMALL")
          throw error;
        const envelope = errorEnvelope(error);
        if (
          dispatched &&
          envelope.error &&
          ["DAEMON_UNAVAILABLE", "BRIDGE_DISCONNECTED", "BRIDGE_TIMEOUT"].includes(envelope.error.code)
        )
          envelope.error.details = {
            ...envelope.error.details,
            delivery: "sent_unconfirmed",
            indeterminate: true
          };
        return settle(context, envelope);
      } finally {
        clearTimeout(timer);
        scope.signal?.removeEventListener("abort", forwardAbort);
        active.delete(context);
      }
    },
    async await(approvalId: string, scope: CallScope, once = false) {
      return resume(contextFor(approvalId), scope, once);
    },
    async cancel(approvalId: string, scope: CallScope) {
      const context = contextFor(approvalId);
      if (context.final) return context.final;
      if (context.writing || (!context.wait && context.finalize))
        throw new McpAdapterError(
          "MCP_LOCAL_WRITE_IN_PROGRESS",
          "The local write has started and cannot be cancelled. Use approval_await to check its outcome.",
          { approvalId, indeterminate: true }
        );
      const response = await context.wait!.cancel();
      if (response.error?.details?.cancellation === "unconfirmed") return settle({ ...context }, response);
      return finish(context, response, scope);
    },
    async close() {
      await Promise.allSettled(
        [...new Set([...contexts.values(), ...active])]
          .filter((context) => context.owned && context.wait && !context.writing && !context.final)
          .map(async (context) => {
            const client = await connection.client();
            await client.send({
              command: "approval.cancel",
              params: { approvalId: context.pending!.approvalId },
              timeoutMs: 2000
            });
          })
      );
    }
  };
}
