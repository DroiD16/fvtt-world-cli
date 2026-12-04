import { describe, expect, it } from "vitest";

import { ResultStore, resultByteLength, type McpToolResult } from "../src/results.js";

const operation = {
  requestId: "request-one",
  command: "actor.update",
  worldId: "original-world",
  bridgeSessionId: "original-session",
  outcome: "partial",
  confirmation: { confirmed: true }
};

function envelope(result: McpToolResult) {
  expect(JSON.parse(result.content[0].text)).toEqual(result.structuredContent);
  expect(resultByteLength(result)).toBeLessThanOrEqual(1024);
  return result.structuredContent;
}

describe("MCP result delivery", () => {
  it("preserves operation outcomes and errors in complete inline envelopes", () => {
    const store = new ResultStore({ inlineResultBytes: 1024 });
    for (const outcome of ["complete", "partial", "indeterminate"]) {
      const identity = { ...operation, outcome };
      const result = store.deliver(identity, { code: "WRITE_FAILED", details: { remaining: 2 } }, true);
      expect(envelope(result)).toEqual({
        operation: identity,
        data: { code: "WRITE_FAILED", details: { remaining: 2 } },
        delivery: { mode: "inline" }
      });
      expect(result.isError).toBe(true);
    }
  });

  it("reassembles an immutable cached snapshot across bounded UTF-8 slices", () => {
    const store = new ResultStore({ inlineResultBytes: 1024 });
    const identity = { ...operation };
    const data = { text: '💫\n"\\é'.repeat(250) };
    const expected = JSON.stringify(data);
    const first = envelope(store.deliver(identity, data));
    identity.worldId = "another-world";
    data.text = "changed";
    first.operation.worldId = "mutated-client-copy";
    let offset = 0;
    let json = "";
    do {
      const result = envelope(store.fetch({ resultId: first.delivery.resultId!, offset }));
      expect(result.operation).toEqual(operation);
      expect(result.delivery.preview).not.toContain("�");
      json += result.delivery.preview;
      offset = result.delivery.nextOffset!;
      if (result.delivery.complete) break;
    } while (offset < Buffer.byteLength(expected));
    expect(json).toBe(expected);
    expect(JSON.parse(json)).toEqual({ text: '💫\n"\\é'.repeat(250) });
  });

  it("keeps the approval marker of an operation in every cached slice", () => {
    const store = new ResultStore({ inlineResultBytes: 1024 });
    const approved = {
      requestId: "request-one",
      command: "actor.get",
      approval: { approvalId: "abcdefghijklmNOPQRST12", outcome: "approved" }
    };
    const resultId = envelope(store.deliver(approved, "x".repeat(2000))).delivery.resultId!;
    expect(envelope(store.fetch({ resultId, offset: 0 })).operation).toEqual(approved);
  });

  it("selects escaped JSON Pointer keys and bounds a large selected object", () => {
    const store = new ResultStore({ inlineResultBytes: 1024 });
    const resultId = store.deliver(operation, {
      "a/b": { "~": { payload: "x".repeat(4000) } },
      array: ["💫"]
    }).structuredContent.delivery.resultId!;
    const result = envelope(store.fetch({ resultId, pointer: "/a~1b/~0" }));
    expect(result.delivery.preview).toMatch(/^\{"payload":/u);
    expect(result.delivery.incomplete).toBe(true);
    const selected = envelope(store.fetch({ resultId, pointer: "/array/0" }));
    expect(selected.delivery.preview).toBe('"💫"');
    expect(selected.delivery.complete).toBe(true);
    expect(() => store.fetch({ resultId, pointer: "/array/00" })).toThrow(
      expect.objectContaining({ code: "RESULT_INVALID_POINTER" })
    );
    expect(() => store.fetch({ resultId, pointer: "/~2" })).toThrow(
      expect.objectContaining({ code: "RESULT_INVALID_POINTER" })
    );
    expect(() => store.fetch({ resultId, pointer: "/__proto__" })).toThrow(
      expect.objectContaining({ code: "RESULT_INVALID_POINTER" })
    );
    expect(() => store.fetch({ resultId, pointer: "missing" })).toThrow(
      expect.objectContaining({ code: "RESULT_INVALID_POINTER" })
    );
  });

  it("rejects invalid byte ranges and offsets inside multibyte characters", () => {
    const store = new ResultStore({ inlineResultBytes: 1024 });
    const resultId = store.deliver(operation, "💫".repeat(2000)).structuredContent.delivery.resultId!;
    for (const range of [
      { offset: -1 },
      { offset: 2 },
      { offset: 100000 },
      { offset: 0.5 },
      { length: 0 },
      { length: -1 },
      { length: 0.5 },
      { offset: 1, length: 1 }
    ]) {
      expect(() => store.fetch({ resultId, ...range })).toThrow(
        expect.objectContaining({ code: "RESULT_INVALID_RANGE" })
      );
    }
    expect(envelope(store.fetch({ resultId, offset: 1, length: 4 })).delivery.preview).toBe("💫");
    expect(envelope(store.fetch({ resultId, offset: 8002 })).delivery).toMatchObject({
      preview: "",
      complete: true,
      nextOffset: 8002
    });
  });

  it("expires snapshots without extending their lifetime when fetched", () => {
    let now = 0;
    const store = new ResultStore({ inlineResultBytes: 1024, now: () => now });
    const resultId = store.deliver(operation, "x".repeat(2000)).structuredContent.delivery.resultId!;
    now = 899999;
    store.fetch({ resultId });
    now++;
    expect(() => store.fetch({ resultId })).toThrow(expect.objectContaining({ code: "RESULT_NOT_FOUND" }));
    expect(() => new ResultStore().fetch({ resultId })).toThrow(
      expect.objectContaining({ code: "RESULT_NOT_FOUND" })
    );
  });

  it("evicts oldest snapshots at both entry and byte budgets", () => {
    for (const options of [{ maxEntries: 1 }, { maxBytes: 3000 }]) {
      const store = new ResultStore({ inlineResultBytes: 1024, ...options });
      const first = store.deliver(operation, "x".repeat(2000)).structuredContent.delivery.resultId!;
      const second = store.deliver(operation, "y".repeat(2000)).structuredContent.delivery.resultId!;
      expect(() => store.fetch({ resultId: first })).toThrow(
        expect.objectContaining({ code: "RESULT_NOT_FOUND" })
      );
      expect(store.fetch({ resultId: second }).structuredContent.operation).toEqual(operation);
    }
  });

  it("preserves a confirmed write when payload exceeds the entire cache", () => {
    const store = new ResultStore({ inlineResultBytes: 1024, maxBytes: 1000 });
    const result = envelope(store.deliver(operation, { rows: "x".repeat(2000) }));
    expect(result.operation).toEqual(operation);
    expect(result.delivery).toMatchObject({ mode: "unavailable", reason: "RESULT_TOO_LARGE" });
    expect(result).not.toHaveProperty("data");
  });
});
