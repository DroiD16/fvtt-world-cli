import { describe, expect, it } from "vitest";
import { RENDERED_IMAGE_MAX_BYTES, SCENE_THUMBNAIL_RESPONSE_MAX_BYTES } from "@fvtt-world-cli/protocol";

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
  it("caches only the metadata and keeps the image on the original response", () => {
    const store = new ResultStore({ inlineResultBytes: 1024 });
    const result = store.deliver(
      { command: "scene.snapshot", status: "succeeded" },
      {
        image: { dataUrl: "data:image/png;base64,QUJD", width: 512 },
        other: "x".repeat(2000)
      }
    );
    expect(result.content[1]).toEqual({ type: "image", mimeType: "image/png", data: "QUJD" });
    const resultId = result.structuredContent.delivery.resultId!;
    const page = store.fetch({ resultId, pointer: "/image" });
    expect(page.content).toHaveLength(1);
    expect(envelope(page).delivery.preview).toBe('{"width":512}');
  });

  it("leaves files, unrelated data URLs, errors and thumbnails without an image alone", () => {
    const store = new ResultStore();
    const image = { dataUrl: "data:image/png;base64,QUJD" };
    for (const [command, data, isError] of [
      ["file.read", { encoding: "base64", content: "QUJD" }, false],
      ["macro.execute", { image }, false],
      ["canvas.capture", { error: { details: { image } } }, true],
      ["scene.thumbnail.generate", { thumbnail: { thumb: null } }, false]
    ] as const) {
      const result = store.deliver({ command, status: isError ? "failed" : "succeeded" }, data, isError);
      expect(result.content).toHaveLength(1);
      expect(result.structuredContent.data).toEqual(data);
    }
  });

  it("rejects malformed or oversized image blocks before caching", () => {
    const store = new ResultStore();
    for (const [command, data] of [
      ["canvas.capture", { image: { dataUrl: "data:image/png;base64,???" } }],
      ["scene.snapshot", { image: { dataUrl: "data:text/html;base64,QUJD" } }],
      [
        "scene.snapshot",
        {
          image: {
            dataUrl: "data:image/png;base64," + Buffer.alloc(RENDERED_IMAGE_MAX_BYTES + 1).toString("base64")
          }
        }
      ],
      [
        "scene.thumbnail.generate",
        { thumbnail: { thumb: "data:image/webp;base64," + "A".repeat(SCENE_THUMBNAIL_RESPONSE_MAX_BYTES) } }
      ]
    ]) {
      expect(() => store.deliver({ command, status: "succeeded" }, data)).toThrow(
        expect.objectContaining({ code: "MCP_INVALID_IMAGE" })
      );
    }
  });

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
