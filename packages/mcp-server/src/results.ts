import { randomUUID } from "node:crypto";
import {
  SERVER_INFO_META_KEY,
  STDIO_DEFAULT_MAX_BUFFER_SIZE,
  type ImageContent
} from "@modelcontextprotocol/server";
import {
  PROTOCOL_VERSION,
  RENDERED_IMAGE_MAX_BYTES,
  SCENE_THUMBNAIL_RESPONSE_MAX_BYTES
} from "@fvtt-world-cli/protocol";

import { McpAdapterError } from "./errors.js";

const MAX_IMAGE_RESULT_BYTES = STDIO_DEFAULT_MAX_BUFFER_SIZE - 64 * 1024;
export const DEFAULT_INLINE_RESULT_BYTES = 32 * 1024;
export const MCP_SERVER_INFO = { name: "fvtt-world-cli", version: PROTOCOL_VERSION };

export type Operation = Record<string, unknown>;

export interface ResultEnvelope {
  operation: Operation;
  data?: unknown;
  delivery: {
    mode: "inline" | "cached" | "unavailable";
    resultId?: string;
    byteLength?: number;
    pointer?: string;
    offset?: number;
    preview?: string;
    incomplete?: boolean;
    nextOffset?: number;
    complete?: boolean;
    reason?: string;
    hint?: string;
    omittedOperationFields?: string[];
  };
}

export interface McpToolResult {
  [key: string]: unknown;
  content: [{ type: "text"; text: string }, ...ImageContent[]];
  structuredContent: ResultEnvelope & Record<string, unknown>;
  isError?: boolean;
}

export interface ResultStoreOptions {
  inlineResultBytes?: number;
  maxEntries?: number;
  maxBytes?: number;
  ttlMs?: number;
  now?: () => number;
}

export interface FetchResultOptions {
  resultId: string;
  pointer?: string;
  offset?: number;
  length?: number;
}

interface CachedResult {
  json: string;
  operation: Operation;
  isError: boolean;
  expiresAt: number;
  size: number;
}

function wrap(envelope: ResultEnvelope, isError: boolean): McpToolResult {
  return {
    _meta: { [SERVER_INFO_META_KEY]: MCP_SERVER_INFO },
    content: [{ type: "text", text: JSON.stringify(envelope) }],
    structuredContent: { ...envelope },
    ...(isError ? { isError: true } : {})
  };
}

export function resultByteLength(result: unknown): number {
  return Buffer.byteLength(JSON.stringify(result), "utf8");
}

function pointerValue(value: unknown, pointer: string): unknown {
  if (pointer === "") return value;
  if (!pointer.startsWith("/") || /~(?:[^01]|$)/u.test(pointer)) {
    throw new McpAdapterError("RESULT_INVALID_POINTER", "Use a valid JSON Pointer.");
  }
  for (const part of pointer.slice(1).split("/")) {
    const key = part.replace(/~1/gu, "/").replace(/~0/gu, "~");
    if (
      value === null ||
      typeof value !== "object" ||
      (Array.isArray(value) && !/^(0|[1-9]\d*)$/u.test(key)) ||
      !Object.hasOwn(value, key)
    ) {
      throw new McpAdapterError("RESULT_INVALID_POINTER", "The JSON Pointer does not select a value.");
    }
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

function boundary(bytes: Buffer, offset: number): boolean {
  return offset === bytes.length || (bytes[offset] & 0xc0) !== 0x80;
}

function characterStart(bytes: Buffer, offset: number): number {
  while (!boundary(bytes, offset)) offset--;
  return offset;
}

function characterEnd(bytes: Buffer, offset: number): number {
  while (!boundary(bytes, offset)) offset++;
  return offset;
}

function cloneOperation(operation: Operation): Operation {
  return JSON.parse(JSON.stringify(operation)) as Operation;
}

function imageBlock(url: unknown, thumbnail: boolean): ImageContent {
  const invalid = () =>
    new McpAdapterError("MCP_INVALID_IMAGE", "The command returned an invalid or oversized image.");
  if (typeof url !== "string" || (thumbnail && url.length > SCENE_THUMBNAIL_RESPONSE_MAX_BYTES))
    throw invalid();
  const header = /^data:(image\/(?:png|webp|jpeg));base64,/u.exec(url);
  if (!header) throw invalid();
  const data = url.slice(header[0].length);
  const size = Buffer.byteLength(data, "base64");
  if (!size || size > RENDERED_IMAGE_MAX_BYTES || Buffer.from(data, "base64").toString("base64") !== data)
    throw invalid();
  return { type: "image", mimeType: header[1], data };
}

function separateImage(command: unknown, data: unknown) {
  const result = data as { image?: { dataUrl?: unknown }; thumbnail?: { thumb?: unknown } };
  if (command === "scene.snapshot" || command === "canvas.capture") {
    const { dataUrl, ...image } = result?.image ?? {};
    return { data: { ...result, image }, block: imageBlock(dataUrl, false) };
  }
  if (command === "scene.thumbnail.generate" && result?.thumbnail?.thumb != null) {
    const { thumb, ...thumbnail } = result.thumbnail;
    return { data: { ...result, thumbnail }, block: imageBlock(thumb, true) };
  }
  return undefined;
}

export class ResultStore {
  readonly inlineResultBytes: number;
  private readonly maxEntries: number;
  private readonly maxBytes: number;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly entries = new Map<string, CachedResult>();
  private bytes = 0;

  constructor(options: ResultStoreOptions = {}) {
    this.inlineResultBytes = options.inlineResultBytes ?? DEFAULT_INLINE_RESULT_BYTES;
    this.maxEntries = options.maxEntries ?? 50;
    this.maxBytes = options.maxBytes ?? 64 * 1024 * 1024;
    this.ttlMs = options.ttlMs ?? 15 * 60 * 1000;
    this.now = options.now ?? Date.now;
    if (
      !Number.isSafeInteger(this.inlineResultBytes) ||
      this.inlineResultBytes < 1024 ||
      !Number.isSafeInteger(this.maxEntries) ||
      this.maxEntries < 1 ||
      !Number.isSafeInteger(this.maxBytes) ||
      this.maxBytes < 1 ||
      !Number.isSafeInteger(this.ttlMs) ||
      this.ttlMs < 1
    ) {
      throw new McpAdapterError(
        "MCP_INVALID_OPTIONS",
        "Result budgets must be positive integers; inlineResultBytes must be at least 1024."
      );
    }
  }

  deliver(operation: Operation, data: unknown, isError = false): McpToolResult {
    const image = !isError && operation.status === "succeeded" && separateImage(operation.command, data);
    const result = this.deliverJson(operation, image ? image.data : data, isError);
    if (image) result.content.push(image.block);
    return result;
  }

  deliverToClient(operation: Operation, data: unknown, isError = false) {
    const result = this.deliver(operation, data, isError);
    if (result.content.length === 1) return result;
    const { structuredContent, ...image } = result;
    if (resultByteLength(image) > MAX_IMAGE_RESULT_BYTES)
      return this.unavailable(operation, "MCP_IMAGE_TOO_LARGE");
    return image;
  }

  private deliverJson(operation: Operation, data: unknown, isError: boolean): McpToolResult {
    const source = cloneOperation(operation);
    const json = JSON.stringify(data ?? null);
    const inline = wrap({ operation: source, data: JSON.parse(json), delivery: { mode: "inline" } }, isError);
    if (resultByteLength(inline) <= this.inlineResultBytes) return inline;
    this.prune();
    const size = Buffer.byteLength(json) + resultByteLength(source);
    if (size > this.maxBytes) {
      return this.checked(
        wrap(
          {
            operation: source,
            delivery: { mode: "unavailable", byteLength: Buffer.byteLength(json), reason: "RESULT_TOO_LARGE" }
          },
          isError
        )
      );
    }
    const resultId = randomUUID();
    const entry = { json, operation: source, isError, size, expiresAt: this.now() + this.ttlMs };
    const result = this.slice(resultId, entry, "", Buffer.from(json), 0, this.inlineResultBytes);
    while (this.entries.size >= this.maxEntries || this.bytes + size > this.maxBytes) {
      this.remove(this.entries.keys().next().value!);
    }
    this.entries.set(resultId, entry);
    this.bytes += size;
    return result;
  }

  unavailable(operation: Operation, reason: string, isError = false): McpToolResult {
    const delivery: ResultEnvelope["delivery"] = { mode: "unavailable", reason };
    if (reason === "MCP_IMAGE_TOO_LARGE")
      delivery.hint = "Request a smaller size or use WebP for the capture.";
    const full = wrap({ operation, delivery }, isError);
    if (resultByteLength(full) <= this.inlineResultBytes) return full;
    const { path, destinationPath, ...identity } = operation;
    const omittedOperationFields = ["path", "destinationPath"].filter((key) => Object.hasOwn(operation, key));
    return this.checked(
      wrap({ operation: identity, delivery: { ...delivery, omittedOperationFields } }, isError)
    );
  }

  checkPendingBudget(operation: Operation): void {
    try {
      this.unavailable(operation, "RESULT_ENVELOPE_TOO_LARGE");
    } catch (error) {
      if (!(error instanceof McpAdapterError) || error.code !== "RESULT_ENVELOPE_TOO_LARGE") throw error;
      throw new McpAdapterError(
        "MCP_RESULT_BUDGET_TOO_SMALL",
        "Increase --inline-result-bytes to retain this command's pending approval identity.",
        { delivery: "not_sent", inlineResultBytes: this.inlineResultBytes }
      );
    }
  }

  fetch({
    resultId,
    pointer = "",
    offset = 0,
    length = this.inlineResultBytes
  }: FetchResultOptions): McpToolResult {
    this.prune();
    const entry = this.entries.get(resultId);
    if (!entry) {
      throw new McpAdapterError(
        "RESULT_NOT_FOUND",
        "The result expired, was evicted, or belongs to another MCP process. Check the original operation outcome before considering another command.",
        { resultId }
      );
    }
    if (typeof pointer !== "string") {
      throw new McpAdapterError("RESULT_INVALID_POINTER", "Use a valid JSON Pointer.");
    }
    const selected =
      pointer === "" ? entry.json : JSON.stringify(pointerValue(JSON.parse(entry.json), pointer));
    const bytes = Buffer.from(selected);
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      offset > bytes.length ||
      !Number.isSafeInteger(length) ||
      length < 1 ||
      !boundary(bytes, offset)
    ) {
      throw new McpAdapterError(
        "RESULT_INVALID_RANGE",
        "Use a nonnegative UTF-8 boundary offset and a positive integer length."
      );
    }
    return this.slice(resultId, entry, pointer, bytes, offset, length);
  }

  private slice(
    resultId: string,
    entry: CachedResult,
    pointer: string,
    bytes: Buffer,
    offset: number,
    length: number
  ): McpToolResult {
    const make = (end: number, operation = entry.operation) =>
      wrap(
        {
          operation,
          delivery: {
            mode: "cached",
            resultId,
            byteLength: bytes.length,
            pointer,
            offset,
            preview: bytes.subarray(offset, end).toString("utf8"),
            incomplete: end < bytes.length,
            nextOffset: end,
            complete: end === bytes.length
          }
        },
        entry.isError
      );
    const budget = this.inlineResultBytes;
    const size = (end: number) => resultByteLength(make(end));
    const limit = offset + Math.min(length, bytes.length - offset, budget);
    const overhead = size(offset);
    let end = characterStart(
      bytes,
      Math.min(limit, offset + Math.max(0, Math.floor((budget - overhead) / 2)))
    );
    let current = size(end);
    while (end > offset && current > budget) {
      const bytesPerPreviewByte = Math.max(1, (current - overhead) / (end - offset));
      const shrink = Math.max(1, Math.ceil((current - budget) / bytesPerPreviewByte));
      end = characterStart(bytes, Math.max(offset, end - shrink));
      current = size(end);
    }
    if (end === offset && offset < bytes.length) {
      const next = characterEnd(bytes, offset + 1);
      if (next <= limit && size(next) <= budget) end = next;
    }
    const result = this.checked(make(end, cloneOperation(entry.operation)));
    if (end === offset && offset < bytes.length) {
      throw new McpAdapterError(
        "RESULT_INVALID_RANGE",
        "The requested range or response budget cannot fit the next UTF-8 character."
      );
    }
    return result;
  }

  private checked(result: McpToolResult): McpToolResult {
    if (resultByteLength(result) > this.inlineResultBytes) {
      throw new McpAdapterError(
        "RESULT_ENVELOPE_TOO_LARGE",
        "The operation identity exceeds the response budget."
      );
    }
    return result;
  }

  private remove(id: string) {
    const entry = this.entries.get(id);
    if (entry) this.bytes -= entry.size;
    this.entries.delete(id);
  }

  private prune() {
    const now = this.now();
    for (const [id, entry] of this.entries) {
      if (entry.expiresAt <= now) this.remove(id);
    }
  }
}
