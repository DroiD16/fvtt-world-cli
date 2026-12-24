import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DaemonTransportError,
  localErrorEnvelope,
  localSuccessEnvelope,
  type CommandResponseEnvelope
} from "fvtt-world-cli/lib";
import { createApprovalManager } from "../src/approval.js";
import type { McpConnection } from "../src/connection.js";

const approvalId = "abcdefghijklmNOPQRST12";
function pending(owned = true) {
  return {
    ...localErrorEnvelope("APPROVAL_PENDING", "wait", {
      approvalId,
      expiresAt: Date.now() + 60000,
      command: "actor.update",
      createdForRequest: owned
    }),
    id: "initial-request"
  };
}
function harness(send: ReturnType<typeof vi.fn>) {
  return {
    start() {},
    client: async () => ({ send }),
    info: async () => ({ instanceId: "daemon", bridge: { worldId: "world" } }),
    close: async () => {},
    error: null
  } as unknown as McpConnection;
}
function scope(ms = 100) {
  return { deadlineAt: Date.now() + ms };
}
afterEach(() => vi.useRealTimers());

describe("MCP approval continuation", () => {
  it.each(["actor.update", "file.read"])(
    "resumes %s after a lost approval poll without resending the command",
    async (command) => {
      const initial = pending();
      initial.error!.details = { ...initial.error!.details, command, expiresAt: Date.now() - 60000 };
      const send = vi
        .fn()
        .mockResolvedValueOnce(initial)
        .mockResolvedValueOnce(localErrorEnvelope("BRIDGE_NOT_READY", "offline"))
        .mockResolvedValueOnce(
          localSuccessEnvelope({
            status: "resolved",
            outcome: "approved",
            response: localSuccessEnvelope({ saved: true })
          })
        );
      const manager = createApprovalManager(harness(send));
      const finalize = vi.fn(async () => ({ saved: true }));
      const failed = await manager.execute(
        command,
        {},
        scope(),
        command === "file.read" ? { finalize, tool: "file_download" } : {}
      );
      expect(failed.operation).toMatchObject({
        outcome: "indeterminate",
        requestId: "initial-request",
        error: { code: "APPROVAL_UNKNOWN" }
      });
      const id = (failed.operation.approval as { approvalId: string }).approvalId;
      expect(failed.data).toMatchObject({
        error: { details: { approvalId: id, pollError: "BRIDGE_NOT_READY" } }
      });
      if (command === "file.read") expect(JSON.stringify(failed)).not.toContain(approvalId);
      expect((await manager.await(id, scope())).operation).toMatchObject({
        status: "succeeded",
        requestId: "initial-request"
      });
      expect(send.mock.calls.map(([r]) => r.command)).toEqual([command, "approval.await", "approval.await"]);
      expect(finalize).toHaveBeenCalledTimes(command === "file.read" ? 1 : 0);
    }
  );
  it("returns pending at the original deadline and resumes the correlated result", async () => {
    vi.useFakeTimers();
    const terminal = {
      ...localSuccessEnvelope({ complete: false, outcomes: [{ status: "updated" }] }),
      id: "original-request"
    };
    const send = vi.fn(async ({ command, signal }) => {
      if (command === "actor.update") return pending();
      return new Promise<CommandResponseEnvelope>((resolve) => {
        signal.addEventListener("abort", () => resolve(localSuccessEnvelope({ status: "pending" })), {
          once: true
        });
        setTimeout(() => resolve(localSuccessEnvelope({ status: "pending" })), 20);
      });
    });
    const manager = createApprovalManager(harness(send));
    const first = manager.execute("actor.update", {}, scope());
    await vi.advanceTimersByTimeAsync(100);
    expect((await first).operation.status).toBe("approval_pending");
    expect(send.mock.calls.some(([request]) => request.command === "approval.cancel")).toBe(false);
    send.mockResolvedValueOnce(
      localSuccessEnvelope({ status: "resolved", outcome: "approved", response: terminal })
    );
    const result = await manager.await(approvalId, scope(), true);
    expect(result.data).toEqual(terminal.result);
    expect(result.operation).toMatchObject({
      requestId: "initial-request",
      command: "actor.update",
      worldId: "world",
      outcome: "partial"
    });
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each([
    {
      command: "scene.fog.reset",
      response: localErrorEnvelope("FOG_RESET_UNCONFIRMED", "Unconfirmed fog reset", {
        sceneId: "scene-1",
        timeoutMs: 5000,
        elapsedMs: 5000,
        snapshotCount: 1,
        queryError: "socket disconnected",
        remaining: { count: 1, ids: ["fog-before-reset"], truncated: false, observed: false }
      }),
      expected: {
        status: "failed",
        outcome: "indeterminate",
        error: { code: "FOG_RESET_UNCONFIRMED" }
      }
    },
    {
      command: "cards.shuffle",
      response: localErrorEnvelope("INTERNAL_ERROR", "Unconfirmed shuffle", {
        cardsId: "cards",
        mutation: "partial",
        reconciliation: "confirmed"
      }),
      expected: { outcome: "partial", mutation: "partial", reconciliation: "confirmed" }
    },
    {
      command: "actor.update-many",
      response: localErrorEnvelope("INTERNAL_ERROR", "Unconfirmed batch", {
        command: "actor.update-many",
        outcomes: [{ index: 0, id: "actor", status: "unknown" }]
      }),
      expected: { outcome: "indeterminate" }
    },
    {
      command: "table.draw",
      response: localSuccessEnvelope({ complete: false, mutation: "unknown", results: [] }),
      expected: { outcome: "indeterminate", mutation: "unknown" }
    }
  ])(
    "preserves $command outcome markers directly and after approval",
    async ({ command, response, expected }) => {
      vi.useFakeTimers();
      const terminal = { ...response, id: "initial-request" };
      const send = vi.fn(async () => terminal);
      const manager = createApprovalManager(harness(send));
      const direct = await manager.execute(command, {}, scope());
      expect(direct.operation).toMatchObject(expected);
      send.mockResolvedValueOnce(pending());
      send.mockResolvedValue(localSuccessEnvelope({ status: "pending" }));
      const first = manager.execute(command, {}, scope(1));
      await vi.advanceTimersByTimeAsync(1);
      expect((await first).operation.status).toBe("approval_pending");
      send.mockResolvedValueOnce(
        localSuccessEnvelope({ status: "resolved", outcome: "approved", response: terminal })
      );
      const resumed = await manager.await(approvalId, scope(), true);
      expect(resumed).toEqual({
        ...direct,
        operation: { ...direct.operation, approval: { approvalId, outcome: "approved" } }
      });
      expect(vi.getTimerCount()).toBe(0);
    }
  );
  it("marks an operation settled by a GM decision within the inline wait, and only that one", async () => {
    const terminal = { ...localSuccessEnvelope({ actor: { id: "actor" } }), id: approvalId };
    const send = vi.fn(async ({ command }) =>
      command === "actor.update"
        ? pending()
        : localSuccessEnvelope({ status: "resolved", outcome: "approved", response: terminal })
    );
    const manager = createApprovalManager(harness(send));

    const approved = await manager.execute("actor.update", {}, scope(1000));

    expect(approved.operation).toMatchObject({
      status: "succeeded",
      requestId: "initial-request",
      approval: { approvalId, outcome: "approved" }
    });

    const deniedId = "zyxwvutsrqponMLKJIH987";
    send.mockResolvedValueOnce({
      ...localErrorEnvelope("APPROVAL_PENDING", "wait", {
        approvalId: deniedId,
        expiresAt: Date.now() + 60000,
        command: "actor.update",
        createdForRequest: true
      }),
      id: "denied-request"
    });
    send.mockResolvedValueOnce(localSuccessEnvelope({ status: "resolved", outcome: "denied" }));
    const denied = await manager.execute("actor.update", {}, scope(1000));
    expect(denied.operation).toMatchObject({
      status: "failed",
      error: { code: "APPROVAL_DENIED" },
      approval: { approvalId: deniedId, outcome: "denied" }
    });

    send.mockResolvedValueOnce({ ...localSuccessEnvelope({ actor: { id: "actor" } }), id: "plain" });
    const plain = await manager.execute("actor.update", {}, scope(1000));
    expect(plain.operation).not.toHaveProperty("approval");

    send.mockResolvedValueOnce({ ...localSuccessEnvelope({ content: "YWJj" }), id: "read" });
    const download = await manager.execute("file.read", {}, scope(1000), {
      tool: "file_download",
      finalize: async () => ({ destinationPath: "destination", size: 3 })
    });
    expect(download.operation).toMatchObject({ status: "succeeded" });
    expect(download.operation).not.toHaveProperty("approval");
  });
  it.each([
    ["timeout", "APPROVAL_TIMEOUT"],
    ["cancelled", "APPROVAL_CANCELLED"]
  ])("marks an approval that ended as %s with its outcome", async (outcome, code) => {
    const send = vi.fn(async ({ command }) =>
      command === "actor.update" ? pending() : localSuccessEnvelope({ status: "resolved", outcome })
    );
    const manager = createApprovalManager(harness(send));

    const settled = await manager.execute("actor.update", {}, scope(1000));

    expect(settled.operation).toMatchObject({
      status: "failed",
      error: { code },
      approval: { approvalId, outcome }
    });
  });
  it("marks a download that waited for approval with its continuation id", async () => {
    const terminal = { ...localSuccessEnvelope({ content: "YWJj" }), id: "read-request" };
    const send = vi.fn(async ({ command }) =>
      command === "file.read"
        ? { ...pending(), id: "read-request" }
        : localSuccessEnvelope({ status: "resolved", outcome: "approved", response: terminal })
    );
    const manager = createApprovalManager(harness(send));

    const download = await manager.execute("file.read", {}, scope(1000), {
      tool: "file_download",
      finalize: async () => ({ destinationPath: "destination", size: 3 })
    });

    expect(download.operation).toMatchObject({
      status: "succeeded",
      approval: { approvalId: expect.stringMatching(/^mcp-download-/), outcome: "approved" }
    });
  });
  it.each([
    ["succeeded", localSuccessEnvelope({ actor: { id: "actor" } })],
    ["failed", localErrorEnvelope("DOCUMENT_NOT_FOUND", "Actor is gone", { actorId: "a" })]
  ])(
    "keeps the GM approval when a cancel arrives after the approved command %s",
    async (status, response) => {
      vi.useFakeTimers();
      const send = vi.fn(async ({ command }) => {
        if (command === "actor.update") return pending();
        if (command === "approval.cancel") return localSuccessEnvelope({ status: "resolved" });
        return localSuccessEnvelope({ status: "pending" });
      });
      const manager = createApprovalManager(harness(send));
      const first = manager.execute("actor.update", {}, scope(1));
      await vi.advanceTimersByTimeAsync(1);
      expect((await first).operation.status).toBe("approval_pending");
      send.mockImplementation(async ({ command }) =>
        command === "approval.cancel"
          ? localSuccessEnvelope({ status: "resolved" })
          : localSuccessEnvelope({
              status: "resolved",
              outcome: "approved",
              response: { ...response, id: "initial-request" }
            })
      );

      const cancelled = await manager.cancel(approvalId, scope());

      expect(cancelled.operation).toMatchObject({ status, approval: { approvalId, outcome: "approved" } });
      expect((await manager.await(approvalId, scope())).operation).toEqual(cancelled.operation);
    }
  );
  it("marks a cancel that won the decision as cancelled", async () => {
    vi.useFakeTimers();
    const send = vi.fn(async ({ command }) => {
      if (command === "actor.update") return pending();
      if (command === "approval.cancel") return localSuccessEnvelope({ status: "cancelled" });
      return localSuccessEnvelope({ status: "pending" });
    });
    const manager = createApprovalManager(harness(send));
    const first = manager.execute("actor.update", {}, scope(1));
    await vi.advanceTimersByTimeAsync(1);
    await first;

    const cancelled = await manager.cancel(approvalId, scope());

    expect(cancelled.operation).toMatchObject({
      status: "failed",
      error: { code: "APPROVAL_CANCELLED" },
      approval: { approvalId, outcome: "cancelled" }
    });
  });
  it("marks an awaited id this adapter never saw only when the GM decision is known", async () => {
    const send = vi.fn(async () =>
      localErrorEnvelope("APPROVAL_UNKNOWN", "No such approval", { approvalId })
    );
    const unknown = await createApprovalManager(harness(send)).await(approvalId, scope());
    expect(unknown.operation).toMatchObject({ status: "failed", error: { code: "APPROVAL_UNKNOWN" } });
    expect(unknown.operation).not.toHaveProperty("approval");

    send.mockResolvedValue(
      localSuccessEnvelope({
        status: "resolved",
        outcome: "approved",
        response: { ...localSuccessEnvelope({ actor: { id: "actor" } }), id: "initial-request" }
      })
    );
    const recovered = await createApprovalManager(harness(send)).await(approvalId, scope());
    expect(recovered.operation).toMatchObject({
      status: "succeeded",
      approval: { approvalId, outcome: "approved" }
    });
  });
  it("releases the download slot after success, failed reads and failed saves", async () => {
    const send = vi.fn(async () => localSuccessEnvelope({ content: "YWJj" }));
    const manager = createApprovalManager(harness(send), { maxContexts: 1 });
    const finalize = vi.fn(async () => ({ destinationPath: "destination", size: 3 }));
    const download = () => manager.execute("file.read", {}, scope(), { tool: "file_download", finalize });
    expect((await download()).data).toEqual({ destinationPath: "destination", size: 3 });
    send.mockResolvedValueOnce(localErrorEnvelope("DOCUMENT_NOT_FOUND", "Missing"));
    expect((await download()).isError).toBe(true);
    finalize.mockRejectedValueOnce(new Error("Cannot save"));
    expect((await download()).isError).toBe(true);
    expect((await manager.execute("actor.get", {}, scope())).operation.status).toBe("succeeded");
    expect(finalize).toHaveBeenCalledTimes(2);
  });
  it("retains only the newest completed download continuations separately from active work", async () => {
    vi.useFakeTimers();
    const send = vi.fn(async ({ command }) =>
      command === "file.read"
        ? pending()
        : localSuccessEnvelope({
            status: "resolved",
            outcome: "approved",
            response: localSuccessEnvelope({ content: "YWJj" })
          })
    );
    const manager = createApprovalManager(harness(send), { maxContexts: 1 });
    const finalize = vi.fn(async () => ({ destinationPath: "destination", size: 3 }));
    const download = () => manager.execute("file.read", {}, scope(), { tool: "file_download", finalize });
    const first = download();
    await expect(download()).rejects.toMatchObject({ code: "MCP_OPERATION_LIMIT" });
    const firstId = ((await first).operation.approval as { approvalId: string }).approvalId;
    expect(await manager.await(firstId, scope())).toEqual(await first);
    const second = await download();
    const secondId = (second.operation.approval as { approvalId: string }).approvalId;
    await expect(manager.await(firstId, scope())).rejects.toMatchObject({
      code: "MCP_OPERATION_CONTEXT_LOST"
    });
    expect(await manager.cancel(secondId, scope())).toEqual(second);
    await vi.advanceTimersByTimeAsync(15 * 60_000 + 1);
    await expect(manager.await(secondId, scope())).rejects.toMatchObject({
      code: "MCP_OPERATION_CONTEXT_LOST"
    });
    expect(finalize).toHaveBeenCalledTimes(2);
  });
  it("uses one download write across concurrent awaits and rejects lost adapter contexts", async () => {
    vi.useFakeTimers();
    let finishWrite: (value: unknown) => void = () => {};
    const finalize = vi.fn(
      () =>
        new Promise((resolve) => {
          finishWrite = resolve;
        })
    );
    const send = vi.fn(async () => ({
      ...localSuccessEnvelope({ content: "YWJj" }),
      id: "read-request"
    }));
    const manager = createApprovalManager(harness(send));
    const first = manager.execute("file.read", {}, scope(20), { tool: "file_download", finalize });
    await vi.advanceTimersByTimeAsync(20);
    const id = (await first).operation.approvalId as string;
    expect(id).toMatch(/^mcp-download-/);
    const a = manager.await(id, scope(100));
    const b = manager.await(id, scope(100));
    finishWrite({ destinationPath: "destination", size: 3 });
    expect((await a).data).toEqual({ destinationPath: "destination", size: 3 });
    expect(await b).toEqual(await a);
    expect(finalize).toHaveBeenCalledTimes(1);
    expect(await manager.await(id, scope())).toEqual(await a);
    const restarted = createApprovalManager(harness(send));
    await expect(restarted.await(id, scope())).rejects.toMatchObject({ code: "MCP_OPERATION_CONTEXT_LOST" });
    expect(vi.getTimerCount()).toBe(0);
  });
  it("keeps a pending download continuation pending while the daemon is starting", async () => {
    vi.useFakeTimers();
    const send = vi.fn(async ({ command }) =>
      command === "file.read"
        ? {
            ...localErrorEnvelope("APPROVAL_PENDING", "wait", {
              approvalId,
              expiresAt: Date.now() + 60000,
              command: "file.read",
              createdForRequest: true
            }),
            id: "read-request"
          }
        : localSuccessEnvelope({ status: "pending" })
    );
    let starting = false;
    const client = vi.fn(async () => {
      if (starting)
        throw new DaemonTransportError("DAEMON_UNAVAILABLE", "The local helper is still starting", {
          starting: true,
          delivery: "not_sent"
        });
      return { send };
    });
    const finalize = vi.fn();
    const manager = createApprovalManager({ ...harness(send), client } as unknown as McpConnection);
    const first = manager.execute("file.read", {}, scope(20), { tool: "file_download", finalize });
    await vi.advanceTimersByTimeAsync(20);
    const id = (await first).operation.approvalId as string;
    expect(id).toMatch(/^mcp-download-/);
    starting = true;
    client.mockClear();
    const awaited = manager.await(id, scope(100));
    await vi.advanceTimersByTimeAsync(100);
    expect((await awaited).data).toMatchObject({ status: "approval_pending", approvalId: id });
    expect(client).toHaveBeenCalled();
    expect(finalize).not.toHaveBeenCalled();
  });
  it("rethrows a cancelled cancel call and reports an unreachable daemon as an unconfirmed cancellation", async () => {
    const send = vi.fn();
    const client = vi.fn(async (callScope?: { signal?: AbortSignal }) => {
      if (callScope?.signal?.aborted)
        throw new DaemonTransportError("DAEMON_UNAVAILABLE", "MCP call cancelled before dispatch", {
          delivery: "not_sent"
        });
      throw new DaemonTransportError("DAEMON_UNAVAILABLE", "connect ECONNREFUSED", {
        reason: "connect_error"
      });
    });
    const manager = createApprovalManager({ ...harness(send), client } as unknown as McpConnection);
    const controller = new AbortController();
    controller.abort();
    await expect(
      manager.cancel(approvalId, { deadlineAt: Date.now() + 100, signal: controller.signal })
    ).rejects.toMatchObject({ code: "DAEMON_UNAVAILABLE", details: { delivery: "not_sent" } });
    expect(client).toHaveBeenCalledOnce();
    expect((await manager.cancel(approvalId, scope())).data).toMatchObject({
      error: { code: "APPROVAL_UNKNOWN", details: { cancellation: "unconfirmed" } }
    });
    expect(send).not.toHaveBeenCalled();
  });
  it("reports an unsent cancel outside a daemon start as an unconfirmed cancellation", async () => {
    const send = vi.fn();
    const client = vi.fn(async () => {
      throw new DaemonTransportError("DAEMON_UNAVAILABLE", "Bridge is not connected", {
        delivery: "not_sent"
      });
    });
    const manager = createApprovalManager({ ...harness(send), client } as unknown as McpConnection);
    const result = await manager.cancel(approvalId, {
      deadlineAt: Date.now() + 100,
      signal: new AbortController().signal
    });
    expect(result.data).toMatchObject({
      error: { code: "APPROVAL_UNKNOWN", details: { cancellation: "unconfirmed" } }
    });
    expect(client).toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("does not cancel another client's reused approval on shutdown", async () => {
    vi.useFakeTimers();
    const send = vi.fn(async (_request: { command: string }) => pending(false));
    const manager = createApprovalManager(harness(send));
    const first = manager.execute("actor.update", {}, scope(1));
    await vi.advanceTimersByTimeAsync(1);
    await first;
    await manager.close();
    expect(send.mock.calls.every(([request]) => request.command !== "approval.cancel")).toBe(true);
  });
  it("checks waitMs zero once and preserves owned approval across a key retry and shutdown", async () => {
    vi.useFakeTimers();
    const send = vi.fn(async ({ command }) =>
      command === "actor.update" ? pending() : localSuccessEnvelope({ status: "pending" })
    );
    const manager = createApprovalManager(harness(send));
    const first = manager.execute("actor.update", { idempotencyKey: "same-key" }, scope(1));
    await vi.advanceTimersByTimeAsync(1);
    await first;
    send.mockResolvedValueOnce({ ...pending(false), id: "retry-request" });
    const retry = manager.execute("actor.update", { idempotencyKey: "same-key" }, scope(1));
    await vi.advanceTimersByTimeAsync(1);
    expect((await retry).operation).toMatchObject({
      status: "approval_pending",
      requestId: "initial-request"
    });
    send.mockClear();
    expect((await manager.await(approvalId, scope(100), true)).operation.status).toBe("approval_pending");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].params.waitMs).toBe(0);
    await manager.close();
    expect(send.mock.calls.at(-1)?.[0].command).toBe("approval.cancel");
  });
});
