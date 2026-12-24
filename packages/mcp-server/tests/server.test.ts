import { afterEach, describe, expect, it, vi } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import {
  COMMAND_QUERY_MISS_HINT,
  DISCOVERABLE_COMMAND_NAMES,
  PROTOCOL_VERSION,
  findCommands,
  getCommandDefinition,
  isReadOnlyCommand,
  validateDaemonInfo,
  validateSchema
} from "@fvtt-world-cli/protocol";
import { DaemonTransportError, localErrorEnvelope, localSuccessEnvelope } from "fvtt-world-cli/lib";
import { createSystemHandlers } from "../../foundry-module/scripts/handlers/system.js";
import { buildPolicySnapshot } from "../../foundry-module/scripts/lib/policy.js";
import { createMcpServer } from "../src/server.js";
import { USER_GUIDANCE } from "../src/guidance.js";
import type { McpConnection } from "../src/connection.js";
import { DEFAULT_INLINE_RESULT_BYTES, resultByteLength } from "../src/results.js";

const cleanups: Array<() => Promise<unknown>> = [];
afterEach(async () => {
  await Promise.all(cleanups.splice(0).map((close) => close()));
});
async function harness(
  inlineResultBytes = 1024 * 1024,
  revision: "2026-07-28" | "2025-11-25" = "2025-11-25",
  overrides: Partial<McpConnection> = {},
  approvalInlineWaitMs = 50
) {
  const send = vi.fn(async () => localSuccessEnvelope({ value: true }));
  const requestControl = vi.fn(async () => localSuccessEnvelope({ opened: true }));
  const connection = {
    start: vi.fn(),
    client: async () => ({ send, requestControl }),
    info: async () => ({
      protocolVersion: PROTOCOL_VERSION,
      instanceId: "11111111-1111-1111-1111-111111111111",
      bridge: { connected: false, worldId: "world" }
    }),
    close: async () => {},
    stop: async () => ({ stopped: true }),
    error: null,
    ...overrides
  } as unknown as McpConnection;
  const server = await createMcpServer({
    connection,
    inlineResultBytes,
    approvalInlineWaitMs
  });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const handle = serveStdio(() => server, { transport: serverTransport });
  const client = new Client(
    { name: "test", version: "0" },
    { versionNegotiation: { mode: revision === "2026-07-28" ? { pin: revision } : "legacy" } }
  );
  await client.connect(clientTransport);
  cleanups.push(async () => {
    await client.close();
    await handle.close();
  });
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    return result.structuredContent as { operation: Record<string, unknown>; data: any; delivery: any };
  };
  return { client, call, send, requestControl };
}

describe("MCP tools", () => {
  it.each([
    ["scene.snapshot", "image/webp", "2025-11-25"],
    ["canvas.capture", "image/png", "2026-07-28"]
  ] as const)("returns %s as a native image outside the JSON budget", async (name, mimeType, revision) => {
    const { client, send } = await harness(DEFAULT_INLINE_RESULT_BYTES, revision);
    const bytes = Buffer.alloc(DEFAULT_INLINE_RESULT_BYTES, 7).toString("base64");
    const metadata = {
      sceneId: "s",
      image: { width: 1024, height: 768, mimeType, sizeBytes: DEFAULT_INLINE_RESULT_BYTES },
      view: { x: 200, y: 120, width: 2048, height: 1536 },
      transform: { scale: 0.5, offsetX: -100, offsetY: -60 }
    };
    send.mockResolvedValue(
      localSuccessEnvelope({
        ...metadata,
        image: { ...metadata.image, dataUrl: `data:${mimeType};base64,${bytes}` }
      })
    );
    const result = await client.callTool({
      name: "command_read",
      arguments: { name, params: name === "scene.snapshot" ? { sceneId: "s" } : { format: "png" } }
    });
    expect(result.structuredContent).toBeUndefined();
    const text = (result.content[0] as { text: string }).text;
    expect(JSON.parse(text)).toEqual({
      operation: expect.objectContaining({ command: name }),
      data: metadata,
      delivery: { mode: "inline" }
    });
    expect(result.content).toEqual([
      { type: "text", text },
      { type: "image", mimeType, data: bytes }
    ]);
  });
  it("keeps the connection usable when base64 would overflow the stdio buffer", async () => {
    const { client, send } = await harness(DEFAULT_INLINE_RESULT_BYTES);
    const bytes = Buffer.alloc(7.5 * 1024 * 1024).toString("base64");
    send.mockResolvedValueOnce(
      localSuccessEnvelope({ image: { dataUrl: "data:image/png;base64," + bytes } })
    );
    const result = await client.callTool({
      name: "command_read",
      arguments: { name: "canvas.capture", params: { format: "png" } }
    });
    expect(result.structuredContent).toMatchObject({
      operation: { status: "succeeded" },
      delivery: { mode: "unavailable", reason: "MCP_IMAGE_TOO_LARGE", hint: expect.stringContaining("WebP") }
    });
    expect(resultByteLength(result)).toBeLessThan(DEFAULT_INLINE_RESULT_BYTES);
    expect((await client.listTools()).tools.length).toBeGreaterThan(0);
  });
  it("keeps the saved thumbnail path and sends the image when approval completes", async () => {
    const { client, send } = await harness();
    const approvalId = "T".repeat(22);
    const name = "scene.thumbnail.generate";
    send.mockResolvedValueOnce(
      localErrorEnvelope("APPROVAL_PENDING", "Waiting for GM", {
        approvalId,
        command: name,
        expiresAt: Date.now() + 60000
      })
    );
    send.mockResolvedValue(localSuccessEnvelope({ status: "pending" }));
    const pending = await client.callTool({
      name: "command_write",
      arguments: { name, params: { sceneId: "s", includeThumb: true } }
    });
    expect(pending.content).toHaveLength(1);
    expect(pending.structuredContent).toMatchObject({
      operation: { status: "approval_pending", approvalId }
    });
    const thumbnail = { storedPath: "worlds/w/thumb.webp", persisted: true };
    send.mockResolvedValueOnce(
      localSuccessEnvelope({
        status: "resolved",
        outcome: "approved",
        response: localSuccessEnvelope({
          sceneId: "s",
          thumbnail: { ...thumbnail, thumb: "data:image/webp;base64,QUJD" }
        })
      })
    );
    const result = await client.callTool({ name: "approval_await", arguments: { approvalId, waitMs: 0 } });
    expect(result.structuredContent).toBeUndefined();
    const text = (result.content[0] as { text: string }).text;
    expect(JSON.parse(text)).toEqual({
      operation: expect.objectContaining({
        command: name,
        status: "succeeded",
        approval: { approvalId, outcome: "approved" }
      }),
      data: { sceneId: "s", thumbnail },
      delivery: { mode: "inline" }
    });
    expect(result.content[1]).toEqual({ type: "image", mimeType: "image/webp", data: "QUJD" });
  });
  it.each(["2026-07-28", "2025-11-25"] as const)(
    "bounds pending identity and rejects oversized calls before dispatch over %s",
    async (revision) => {
      const { client, send } = await harness(1024, revision);
      const approvalId = "A".repeat(22);
      const requestId = "22222222-2222-2222-2222-222222222222";
      const pendingResponse = {
        ...localErrorEnvelope("APPROVAL_PENDING", "Waiting for GM", {
          approvalId,
          expiresAt: Date.now() + 600000,
          command: "actor.create"
        }),
        id: requestId
      };
      send.mockResolvedValue(pendingResponse);
      for (const idempotencyKey of ["a".repeat(64), "a".repeat(10000)]) {
        const result = await client.callTool({
          name: "command_write",
          arguments: {
            name: "actor.create",
            params: { data: { name: "Actor", type: "npc" }, idempotencyKey }
          }
        });
        expect(resultByteLength(result)).toBeLessThanOrEqual(1024);
        expect(result.isError).toBe(true);
        expect(result.structuredContent).toMatchObject({
          operation: { status: "failed", error: { code: "MCP_RESULT_BUDGET_TOO_SMALL" } },
          data: {
            error: {
              code: "MCP_RESULT_BUDGET_TOO_SMALL",
              message: expect.stringContaining("--inline-result-bytes"),
              details: { delivery: "not_sent", inlineResultBytes: 1024 }
            }
          }
        });
      }
      expect(send).not.toHaveBeenCalled();
      send.mockResolvedValueOnce(pendingResponse);
      send.mockResolvedValue(localSuccessEnvelope({ status: "pending" }));
      const pending = await client.callTool({
        name: "command_write",
        arguments: { name: "actor.create", params: { data: { name: "Actor", type: "npc" } } }
      });
      expect(resultByteLength(pending)).toBeLessThanOrEqual(1024);
      expect(pending.isError).not.toBe(true);
      expect(pending.structuredContent).toMatchObject({
        operation: { status: "approval_pending", approvalId, requestId, next: "approval_await" }
      });
      send.mockResolvedValueOnce(
        localSuccessEnvelope({
          status: "resolved",
          outcome: "approved",
          response: { ...localSuccessEnvelope({ actor: { id: "actor" } }), id: requestId }
        })
      );
      const settled = await client.callTool({ name: "approval_await", arguments: { approvalId, waitMs: 0 } });
      expect(settled.structuredContent).toMatchObject({ operation: { status: "succeeded", requestId } });
    }
  );
  it("waits a macro execution's own timeout plus margin instead of the inline call wait", async () => {
    const { call, send } = await harness();
    send.mockResolvedValue(localSuccessEnvelope({ returned: 1 }));
    await call("command_write", { name: "macro.execute", params: { macroId: "m", timeoutMs: 120000 } });
    await call("command_write", { name: "macro.execute", params: { macroId: "m" } });
    await call("command_write", { name: "actor.delete", params: { actorId: "a" } });
    await call("command_write", { name: "macro.execute", params: { macroId: "m", timeoutMs: 1e12 } });
    const requests = send.mock.calls as unknown as [{ timeoutMs: number; warnTimeout?: boolean }][];
    const timeouts = requests.map(([request]) => request.timeoutMs);
    expect(timeouts[0]).toBeGreaterThan(120000);
    expect(timeouts[0]).toBeLessThanOrEqual(125000);
    expect(timeouts[1]).toBeGreaterThan(30000);
    expect(timeouts[1]).toBeLessThanOrEqual(35000);
    expect(timeouts[2]).toBeLessThanOrEqual(50);
    expect(timeouts[3]).toBeGreaterThan(30000);
    expect(timeouts[3]).toBeLessThanOrEqual(35000);
    expect(requests.map(([request]) => request.warnTimeout)).toEqual([false, false, undefined, false]);
  });
  it("starts a macro execution's wait when it is sent, not when the connection is prepared", async () => {
    let clockOffsetMs = 0;
    const realNow = Date.now;
    const now = vi.spyOn(Date, "now").mockImplementation(() => realNow() + clockOffsetMs);
    cleanups.push(async () => now.mockRestore());
    const macroDurationMs = 59000;
    const send = vi.fn(async ({ timeoutMs }: { timeoutMs: number }) =>
      timeoutMs >= macroDurationMs
        ? localSuccessEnvelope({ returned: 1 })
        : localErrorEnvelope("BRIDGE_TIMEOUT", "The bridge did not answer in time")
    );
    const { call } = await harness(
      undefined,
      undefined,
      {
        client: async () => {
          clockOffsetMs += 8000;
          return { send } as never;
        }
      },
      20000
    );
    const result = await call("command_write", {
      name: "macro.execute",
      params: { macroId: "m", timeoutMs: 60000 }
    });
    expect(result.operation).toMatchObject({ status: "succeeded" });
    expect(send.mock.calls[0][0].timeoutMs).toBeGreaterThan(64000);
  });
  it("returns a held macro execution as pending within the inline wait", async () => {
    const { call, send } = await harness();
    const approvalId = "B".repeat(22);
    send.mockResolvedValueOnce(
      localErrorEnvelope("APPROVAL_PENDING", "Waiting for GM", {
        approvalId,
        expiresAt: Date.now() + 600000,
        command: "macro.execute",
        createdForRequest: true
      })
    );
    send.mockResolvedValue(localSuccessEnvelope({ status: "pending" }));
    const started = Date.now();
    const result = await call("command_write", {
      name: "macro.execute",
      params: { macroId: "m", timeoutMs: 120000 }
    });
    expect(result.operation).toMatchObject({ status: "approval_pending", approvalId });
    expect(Date.now() - started).toBeLessThan(2000);
  });
  it("exposes the compact tool set and lossless offline discovery", async () => {
    const { client, call } = await harness();
    const list = await client.listTools();
    expect(list.tools.map((tool) => tool.name).sort()).toEqual(
      [
        "bridge_status",
        "pairing_open",
        "command_list",
        "command_describe",
        "command_read",
        "command_write",
        "approval_await",
        "approval_cancel",
        "result_fetch",
        "workflow_guide",
        "bridge_stop"
      ].sort()
    );
    for (const tool of list.tools) expect(tool.name).toMatch(/^[a-zA-Z0-9_-]{1,64}$/);
    const commands = (await call("command_list")).data;
    expect(commands.commands.map((command: any) => command.command)).toEqual(DISCOVERABLE_COMMAND_NAMES);
    expect(commands.policy.applied).toBe(false);
    expect(commands.commands.every((command: any) => !("policy" in command))).toBe(true);
    const schema = (await call("command_describe", { name: "actor.update" })).data;
    expect(JSON.stringify(schema.paramsSchema)).toBe(
      JSON.stringify(getCommandDefinition("actor.update")!.paramsSchema)
    );
    const unknown = await call("command_describe", { name: "actor.updat" });
    expect(unknown.data.error.code).toBe("MCP_UNKNOWN_COMMAND");
    expect(unknown.data.error.details.nearest.length).toBeGreaterThan(0);
  });
  it("searches the catalog within a family and ranks the rows", async () => {
    const { call } = await harness();
    const listed = async (args: Record<string, unknown>) =>
      (await call("command_list", args)).data.commands.map((command: any) => command.command);
    expect(await listed({ query: "journal page" })).toEqual(findCommands({ query: "journal page" }));
    const combined = await listed({ family: "actor", query: "item" });
    expect(combined).toEqual(findCommands({ family: "actor", query: "item" }));
    expect(combined.length).toBeLessThan(findCommands({ query: "item" })!.length);
    expect(await listed({ family: "actor", query: ".*" })).toEqual([]);
  });
  it("hints at other words only when a query matches no command", async () => {
    const { call } = await harness();
    const miss = (await call("command_list", { query: "show zzzz" })).data;
    expect(miss).toMatchObject({ commands: [], hint: COMMAND_QUERY_MISS_HINT });
    expect((await call("command_list", { query: "show" })).data).not.toHaveProperty("hint");
    expect((await call("command_list", { family: "actor" })).data).not.toHaveProperty("hint");
  });
  it.each([
    ["module", USER_GUIDANCE.moduleOutdated],
    ["cli-daemon", USER_GUIDANCE.helperOutdated],
    ["unknown", USER_GUIDANCE.mismatch]
  ])("relays a refused %s-stale module as update guidance instead of Connect", async (stale, guidance) => {
    const versionRefusal = {
      at: "2026-12-04T16:19:00.000Z",
      expectedVersion: PROTOCOL_VERSION,
      actualVersion: "0.9.0",
      staleComponent: stale
    };
    const info = async () => ({
      protocolVersion: PROTOCOL_VERSION,
      instanceId: "11111111-1111-1111-1111-111111111111",
      bridge: { connected: false, worldId: null, worldTitle: null, versionRefusal }
    });
    const { call } = await harness(undefined, undefined, { info } as unknown as Partial<McpConnection>);
    expect((await call("bridge_status")).data).toMatchObject({
      daemon: { compatible: true, bridge: { versionRefusal } },
      world: { known: false, reason: "version_mismatch" },
      userGuidance: guidance
    });
  });
  it.each([
    ["a refused module release", { versionRefusal: { staleComponent: "module" } }, {}, "moduleOutdated"],
    ["a fresh daemon or a dropped world", {}, {}, "noWorld"],
    [
      "a pairing request waiting for approval",
      {},
      { pending: [{ origin: "http://localhost:30000" }] },
      "pairing"
    ],
    [
      "a pairing page that did not open",
      {},
      { pending: [{ origin: "http://localhost:30000" }], lastPageOpen: { opened: false } },
      "pairingFailed"
    ]
  ] as const)(
    "gives a command that found no bridge the same guidance as bridge_status for %s",
    async (_label, refusal, pairings, key) => {
      const info = async () => ({
        protocolVersion: PROTOCOL_VERSION,
        instanceId: "11111111-1111-1111-1111-111111111111",
        bridge: { connected: false, worldId: null, worldTitle: null, ...refusal }
      });
      const { call, send, requestControl } = await harness(undefined, undefined, {
        info
      } as unknown as Partial<McpConnection>);
      requestControl.mockResolvedValue(
        localSuccessEnvelope({ pending: [], lastPageOpen: null, ...pairings })
      );
      send.mockResolvedValue(localErrorEnvelope("BRIDGE_NOT_READY", "No GM client is connected"));

      const failed = await call("command_read", { name: "actor.get", params: { actorId: "a" } });
      const status = await call("bridge_status");

      expect(failed.data).toMatchObject({
        error: { code: "BRIDGE_NOT_READY" },
        userGuidance: USER_GUIDANCE[key]
      });
      expect(status.data.userGuidance).toBe(USER_GUIDANCE[key]);
    }
  );
  it("keeps the check-before-repeating guidance for a request lost in flight without reading the daemon", async () => {
    const info = vi.fn(async () => ({
      protocolVersion: PROTOCOL_VERSION,
      instanceId: "11111111-1111-1111-1111-111111111111",
      bridge: { connected: false, worldId: null, worldTitle: null }
    }));
    const { call, send, requestControl } = await harness(undefined, undefined, {
      info
    } as unknown as Partial<McpConnection>);
    send.mockResolvedValue(
      localErrorEnvelope("BRIDGE_DISCONNECTED", "Lost in flight", { reason: "disconnected" })
    );

    const failed = await call("command_write", { name: "actor.update", params: { id: "a", data: {} } });

    expect(failed.data).toMatchObject({
      error: { code: "BRIDGE_DISCONNECTED" },
      userGuidance: USER_GUIDANCE.disconnected
    });
    expect(info).toHaveBeenCalledOnce();
    expect(requestControl).not.toHaveBeenCalled();
  });
  it("leaves a module's not-ready error on a connected bridge to its own message", async () => {
    const info = async () => ({
      protocolVersion: PROTOCOL_VERSION,
      instanceId: "11111111-1111-1111-1111-111111111111",
      bridge: { connected: true, worldId: "world", worldTitle: "World" }
    });
    const { call, send, requestControl } = await harness(undefined, undefined, {
      info
    } as unknown as Partial<McpConnection>);
    requestControl.mockResolvedValue(
      localSuccessEnvelope({ pending: [{ origin: "http://localhost:30000" }], lastPageOpen: null })
    );
    send.mockResolvedValue(localErrorEnvelope("BRIDGE_NOT_READY", "The canvas is not ready"));

    const failed = await call("command_write", { name: "canvas.view-scene", params: { sceneId: "s" } });

    expect(failed.data).toMatchObject({ error: { code: "BRIDGE_NOT_READY" } });
    expect(failed.data).not.toHaveProperty("userGuidance");
  });
  it("falls back to the static no-bridge guidance when the daemon info cannot be read", async () => {
    const info = vi.fn(async () => {
      throw new DaemonTransportError("DAEMON_UNAVAILABLE", "gone", {});
    });
    const { call, send } = await harness(undefined, undefined, { info } as unknown as Partial<McpConnection>);
    send.mockResolvedValue(localErrorEnvelope("BRIDGE_NOT_READY", "No GM client is connected"));

    const failed = await call("command_read", { name: "actor.get", params: { actorId: "a" } });

    expect(failed.data).toMatchObject({
      error: { code: "BRIDGE_NOT_READY" },
      userGuidance: USER_GUIDANCE.noWorld
    });
  });
  it("keeps the connected world when a refusal was recorded beside a compatible bridge", async () => {
    const info = async () => ({
      protocolVersion: PROTOCOL_VERSION,
      instanceId: "11111111-1111-1111-1111-111111111111",
      bridge: {
        connected: true,
        worldId: "world",
        worldTitle: "World",
        versionRefusal: {
          at: "2026-12-04T16:19:00.000Z",
          expectedVersion: PROTOCOL_VERSION,
          actualVersion: "0.9.0",
          staleComponent: "module"
        }
      }
    });
    const { call } = await harness(undefined, undefined, { info } as unknown as Partial<McpConnection>);
    const status = (await call("bridge_status")).data;
    expect(status.world).toMatchObject({ known: true });
    expect(status).not.toHaveProperty("userGuidance");
  });
  it("rejects a query without words through the tool input schema", async () => {
    const info = vi.fn(async () => ({ bridge: { connected: false } }));
    const { client, send } = await harness(1024 * 1024, "2025-11-25", {
      info
    } as unknown as Partial<McpConnection>);
    const tool = (await client.listTools()).tools.find((candidate) => candidate.name === "command_list");
    expect(tool?.inputSchema.properties?.query).toMatchObject({ type: "string", pattern: "\\S" });
    for (const query of ["", "  ", "\t\n"]) {
      const result = await client.callTool({ name: "command_list", arguments: { query } });
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toBeUndefined();
      expect(JSON.stringify(result.content)).toContain("query");
    }
    expect(info).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("publishes command examples that match their parameter schemas", async () => {
    const { client } = await harness();
    const { tools } = await client.listTools();
    for (const tool of ["command_read", "command_write"]) {
      const description = tools.find((entry) => entry.name === tool)!.description!;
      const { name, params } = JSON.parse(description.match(/\{.*\}/)![0]);
      expect(isReadOnlyCommand(name)).toBe(tool === "command_read");
      expect(validateSchema(getCommandDefinition(name)!.paramsSchema, params)).toEqual([]);
    }
  });
  it("partitions every discoverable command by actual effects before dispatch", async () => {
    const { call, send } = await harness();
    for (const name of DISCOVERABLE_COMMAND_NAMES) {
      const wrong = isReadOnlyCommand(name) ? "command_write" : "command_read";
      const result = await call(wrong, { name, params: {} });
      expect(result.data.error.code).toBe(
        isReadOnlyCommand(name) ? "COMMAND_READ_ONLY" : "COMMAND_NOT_READ_ONLY"
      );
    }
    for (const name of ["approval.await", "approval.cancel", "policy.snapshot"]) {
      for (const tool of ["command_read", "command_write"]) {
        expect((await call(tool, { name, params: {} })).data.error.code).toBe("MCP_UNKNOWN_COMMAND");
      }
    }
    expect(send).not.toHaveBeenCalled();
    for (const name of ["system.reload", "image.show", "journal.show", "scene.pull-users"]) {
      await call("command_write", { name, params: {} });
    }
    expect(send).toHaveBeenCalledTimes(4);
  });
  it("reports a waiting pairing and the last page-open outcome without the pairing code", async () => {
    const { call, requestControl } = await harness();
    const pending = {
      code: "ABCDEFGH",
      expiresAt: "2026-09-24T12:05:00.000Z",
      origin: "http://localhost:30000",
      worldId: "world",
      worldTitle: "World",
      userId: "gm",
      userName: "GM",
      clientId: "a1a1a1a1b2b2c3c3d4d4e5e5f6f6a7a7",
      label: "Zen Browser",
      moduleVersion: "1.1.2",
      originPaired: false,
      replaces: null
    };
    const failedOpen = {
      at: "2026-09-24T12:00:00.000Z",
      trigger: "automatic",
      opened: false,
      reason: "opener_unavailable",
      cause: "ENOENT"
    };
    requestControl.mockResolvedValueOnce(
      localSuccessEnvelope({ pending: [pending], lastPageOpen: failedOpen })
    );
    const failed = (await call("bridge_status")).data;
    expect(failed.pairing).toMatchObject({ known: true, count: 1, lastPageOpen: failedOpen });
    expect(JSON.stringify(failed)).not.toContain("ABCDEFGH");
    expect(failed.userGuidance).toBe(USER_GUIDANCE.pairingFailed);

    requestControl.mockResolvedValueOnce(
      localSuccessEnvelope({ pending: [pending], lastPageOpen: { ...failedOpen, opened: true } })
    );
    expect((await call("bridge_status")).data.userGuidance).toBe(USER_GUIDANCE.pairing);

    requestControl.mockResolvedValueOnce(
      localErrorEnvelope("PAIRING_OPEN_FAILED", "The local helper could not open the pairing page", {
        reason: "opener_failed",
        cause: 3
      })
    );
    const reopen = (await call("pairing_open")).data;
    expect(reopen).toMatchObject({
      error: { code: "PAIRING_OPEN_FAILED", details: { reason: "opener_failed" } },
      userGuidance: USER_GUIDANCE.pairingFailed
    });
  });

  it("delivers bridge_status inline at the default budget for a connected world with 58 modules", async () => {
    const modules = Array.from({ length: 58 }, (_, index) => ({
      id: `community-module-${String(index).padStart(2, "0")}`,
      title: `Community Module Number ${index} for Foundry`,
      version: "13.0.5",
      active: index % 14 !== 0
    }));
    const previousGame = (globalThis as { game?: unknown }).game;
    (globalThis as { game?: unknown }).game = {
      version: "14.371",
      release: { version: "14.371", generation: 14 },
      system: { id: "dnd5e", version: "5.3.3" },
      world: { id: "ghosts-of-saltmarsh", title: "Ghosts of Saltmarsh" },
      user: { id: "Gx4sBf3PZ6XzLwQk", name: "Gamemaster", isGM: true },
      modules: { contents: modules, get: (id: string) => modules.find((module) => module.id === id) }
    };
    try {
      const handlers = createSystemHandlers({
        bridgeClient: {
          getStatus: () => ({
            status: "connected",
            url: "ws://127.0.0.1:47833",
            helloAcknowledged: true,
            hasEstablishedSession: true,
            lastConnectedAt: "2026-10-10T12:00:00.000Z",
            reconnectAttempts: 0,
            terminalStopReason: null,
            protocolVersionMismatch: null
          }),
          getLimitsInfo: () => ({
            uploadBytes: 104857600,
            wsMaxPayloadBytes: 140858710,
            uploadSource: "default"
          })
        }
      });
      const systemInfo = await handlers["system.info"]({});
      const info = {
        productVersion: PROTOCOL_VERSION,
        protocolVersion: PROTOCOL_VERSION,
        managed: true,
        instanceId: "11111111-1111-1111-1111-111111111111",
        pid: 280517,
        startedAt: "2026-10-10T12:00:00.000Z",
        uptimeMs: 60000,
        daemonUrl: "ws://127.0.0.1:47833",
        state: "running",
        clients: { authorized: 2 },
        bridge: { connected: true, worldId: "ghosts-of-saltmarsh", worldTitle: "Ghosts of Saltmarsh" },
        requests: { pending: 0 },
        approvals: { pending: 0 },
        protectedResults: { count: 0, latestExpiresAt: null },
        idle: { graceMs: 600000, exitAt: null }
      };
      expect(validateDaemonInfo(info).ok).toBe(true);
      const send = vi.fn(async ({ command }: { command: string }) =>
        localSuccessEnvelope(command === "system.info" ? systemInfo : buildPolicySnapshot({}))
      );
      const requestControl = vi.fn(async () => localSuccessEnvelope({ pending: [], lastPageOpen: null }));
      const { call } = await harness(DEFAULT_INLINE_RESULT_BYTES, "2025-11-25", {
        info: async () => info,
        client: async () => ({ send, requestControl })
      } as unknown as Partial<McpConnection>);

      const status = await call("bridge_status");

      expect(DEFAULT_INLINE_RESULT_BYTES).toBe(32 * 1024);
      expect(status.delivery).toEqual({ mode: "inline" });
      expect(status.data.world).toMatchObject({ known: true, moduleCount: 58, activeModuleCount: 53 });
      expect(status.data.world).not.toHaveProperty("modules");
      expect(status.data.world).not.toHaveProperty("commands");
      expect(status.data.policy).toMatchObject({ applied: true });
    } finally {
      (globalThis as { game?: unknown }).game = previousGame;
    }
  });

  it("reports a daemon start that outlasts the call deadline as starting instead of unavailable", async () => {
    const starting = async () => {
      throw new DaemonTransportError("DAEMON_UNAVAILABLE", "The local helper is still starting", {
        starting: true,
        delivery: "not_sent"
      });
    };
    const info = vi.fn(starting);
    const stop = vi.fn(starting);
    const { call } = await harness(undefined, undefined, { info, stop });
    expect((await call("bridge_status")).data).toMatchObject({
      daemon: { available: false, starting: true },
      userGuidance: USER_GUIDANCE.starting
    });
    expect((await call("command_describe", { name: "actor.update" })).data.policy).toEqual({
      applied: false,
      reason: "starting"
    });
    expect((await call("bridge_stop")).data).toMatchObject({
      error: { code: "DAEMON_UNAVAILABLE", details: { starting: true } },
      userGuidance: USER_GUIDANCE.starting
    });
    expect(info).toHaveBeenLastCalledWith({
      deadlineAt: expect.any(Number),
      signal: expect.any(AbortSignal)
    });
    expect(stop).not.toHaveBeenCalled();
  });

  it("reports a failed bridge_stop with the connection failure that bridge_status reports", async () => {
    const occupied = new DaemonTransportError("DAEMON_PORT_OCCUPIED", "Something else listens on the port", {
      reason: "occupied"
    });
    const stop = async () => {
      throw new DaemonTransportError("INVALID_MESSAGE", "Daemon control response has an unexpected shape");
    };
    const { call } = await harness(undefined, undefined, { info: stop, stop, error: occupied });
    expect((await call("bridge_status")).data.daemon.error).toMatchObject({ code: "DAEMON_PORT_OCCUPIED" });
    expect((await call("bridge_stop")).data).toMatchObject({
      error: { code: "DAEMON_PORT_OCCUPIED", details: { reason: "occupied" } },
      userGuidance: USER_GUIDANCE.unavailable
    });
  });

  it("reports a failed bridge_stop with the error of the daemon it reached", async () => {
    const mismatch = new DaemonTransportError("DAEMON_VERSION_MISMATCH", "A busy daemon of another release", {
      replacement: "refused",
      reason: "DAEMON_BUSY",
      pid: 4242
    });
    const stop = vi.fn(async () => {
      throw new DaemonTransportError(
        "DAEMON_STOP_TIMEOUT",
        "Daemon instance old (pid 4242) was still bound",
        {
          reason: "stop_timeout",
          instanceId: "old",
          pid: 4242
        }
      );
    });
    const { call } = await harness(undefined, undefined, { stop, error: mismatch });
    expect((await call("bridge_stop")).data).toMatchObject({
      error: { code: "DAEMON_STOP_TIMEOUT", details: { reason: "stop_timeout", pid: 4242 } }
    });
    expect(stop).toHaveBeenCalledOnce();
  });

  it("opens pairing through the control adapter without exposing daemon data", async () => {
    const { call, requestControl } = await harness();
    requestControl.mockResolvedValueOnce(
      localSuccessEnvelope({ opened: true, url: "secret", token: "secret" })
    );
    expect((await call("pairing_open")).data).toEqual({ opened: true });
    expect(requestControl).toHaveBeenCalledWith({ operation: "auth.open", params: {}, timeoutMs: 5000 });
    expect(Object.keys(USER_GUIDANCE)).toEqual([
      "starting",
      "unavailable",
      "disconnected",
      "noWorld",
      "pairing",
      "pairingFailed",
      "directories",
      "stopped",
      "mismatch",
      "moduleOutdated",
      "helperOutdated"
    ]);
  });
});
