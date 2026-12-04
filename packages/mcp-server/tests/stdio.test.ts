import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { createCliConfigStore, getDefaultCliConfigPath, stopDaemon } from "fvtt-world-cli/lib";
import { freePort } from "../../cli/tests/helpers/daemon-harness.js";
import { USER_GUIDANCE } from "../src/guidance.js";

const TOOLS = [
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
  "local_file_list",
  "file_upload",
  "file_download",
  "bridge_stop"
];
const FILE_TOOLS = ["local_file_list", "file_upload", "file_download"];
const bin = resolve("packages/cli/bin/fvtt-world-cli.js");
const root = mkdtempSync(join(tmpdir(), "world-mcp-stdio-"));
const folders = ["My Maps", "Карты и токены", "odd;name:,'&(1)"].map((name) => join(root, name));
const shared = { configHome: join(root, "xdg"), daemonUrl: "" };
const cold = { configHome: join(root, "xdg-cold"), daemonUrl: "" };
const coldStop = { configHome: join(root, "xdg-cold-stop"), daemonUrl: "" };
const coldDescribe = { configHome: join(root, "xdg-cold-describe"), daemonUrl: "" };
const homes = [shared, cold, coldStop, coldDescribe];

beforeAll(async () => {
  for (const folder of folders) mkdirSync(folder);
  for (const home of homes) home.daemonUrl = `ws://127.0.0.1:${await freePort()}/bridge`;
});

afterAll(async () => {
  for (const { configHome, daemonUrl } of homes) {
    const config = createCliConfigStore(
      getDefaultCliConfigPath({ env: { ...process.env, XDG_CONFIG_HOME: configHome } })
    ).readConfig();
    if (config?.deviceCredential)
      await stopDaemon({ daemonUrl, deviceCredential: config.deviceCredential, mode: "explicit" }).catch(
        () => {}
      );
  }
  rmSync(root, { recursive: true, force: true });
});

function serverEnv({ configHome } = shared) {
  return Object.fromEntries(
    Object.entries({
      ...process.env,
      XDG_CONFIG_HOME: configHome,
      FVTT_WORLD_CLI_DAEMON_URL: undefined,
      FVTT_WORLD_CLI_FORCE_SRC: "1"
    }).filter((entry): entry is [string, string] => entry[1] !== undefined)
  );
}

function serveArgs({ daemonUrl } = shared, directories: string[] = []) {
  return [
    bin,
    "--daemon-url",
    daemonUrl,
    "mcp",
    "serve",
    ...directories.flatMap((directory) => ["--allow-dir", directory])
  ];
}

async function coldClient(home: typeof shared) {
  const client = new Client({ name: "mcp-serve-cold", version: "0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: serveArgs(home),
      env: serverEnv(home),
      stderr: "pipe"
    })
  );
  return client;
}

describe("mcp serve over stdio", () => {
  for (const version of ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]) {
    it(`negotiates ${version} and serves discovery and a tool`, async () => {
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: serveArgs(),
        env: serverEnv(),
        stderr: "pipe"
      });
      const client = new Client(
        { name: "revision-test", version: "0" },
        version === "2026-07-28"
          ? { versionNegotiation: { mode: { pin: version } } }
          : { supportedProtocolVersions: [version] }
      );
      try {
        await client.connect(transport);
        expect(client.getNegotiatedProtocolVersion()).toBe(version);
        expect((await client.listTools()).tools.some((tool) => tool.name === "command_describe")).toBe(true);
        const result = await client.callTool({ name: "workflow_guide", arguments: { section: "approval" } });
        expect(result.isError).not.toBe(true);
        expect(JSON.stringify(result.structuredContent)).toContain("approval");
        const status = await client.callTool({ name: "bridge_status", arguments: {} });
        expect(status.structuredContent).toMatchObject({ data: { daemon: { available: true } } });
      } finally {
        await client.close();
      }
    }, 30000);
  }

  it.each([
    ["no folders", undefined],
    ["one folder", [folders[0]]],
    ["three folders", folders]
  ])(
    "serves the compact tool set with %s passed as separate --allow-dir arguments",
    async (_label, chosen) => {
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: serveArgs(shared, chosen),
        env: serverEnv(),
        stderr: "pipe"
      });
      const client = new Client({ name: "mcp-serve-test", version: "0" });
      try {
        await client.connect(transport);
        expect((await client.listTools()).tools.map((tool) => tool.name).sort()).toEqual(
          (chosen ? TOOLS : TOOLS.filter((name) => !FILE_TOOLS.includes(name))).sort()
        );
        const guide = await client.callTool({ name: "workflow_guide", arguments: { section: "approval" } });
        expect((guide.structuredContent as any).data.text).toContain("approval_pending");
        const status = await client.callTool({ name: "bridge_status", arguments: {} });
        expect((status.structuredContent as any).data.allowedDirectories).toEqual(
          (chosen ?? []).map((folder) => realpathSync(folder))
        );
      } finally {
        await client.close();
      }
    },
    30000
  );

  it("writes only JSON-RPC messages to stdout and reports its managed daemon on the first status call after a cold start", async () => {
    const child = spawn(process.execPath, serveArgs(cold, folders), {
      env: serverEnv(cold),
      stdio: ["pipe", "pipe", "ignore"]
    });
    let stdout = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
    const send = (message: unknown) => child.stdin.write(`${JSON.stringify(message)}\n`);
    const lines = () => stdout.split("\n").filter(Boolean);
    const waitForLines = async (count: number) => {
      for (let attempt = 0; attempt < 300 && lines().length < count; attempt++)
        await new Promise((resolveWait) => setTimeout(resolveWait, 100));
    };
    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "raw", version: "0" } }
    });
    await waitForLines(1);
    send({ jsonrpc: "2.0", method: "notifications/initialized" });
    send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "bridge_status", arguments: {} } });
    await waitForLines(2);
    const exited = new Promise((resolveExit) => child.on("exit", resolveExit));
    child.stdin.end();
    expect(await exited).toBe(0);
    expect(lines()).toHaveLength(2);
    for (const line of lines()) expect(JSON.parse(line)).toMatchObject({ jsonrpc: "2.0" });
    expect(JSON.parse(lines()[1]).result.structuredContent.data).toMatchObject({
      daemon: {
        available: true,
        managed: true,
        productVersion: JSON.parse(readFileSync("packages/mcp-server/package.json", "utf8")).version
      },
      userGuidance: USER_GUIDANCE.noWorld
    });
  }, 40000);

  it("stops its managed daemon on the first bridge_stop after a cold start and reports a later stop as intentional", async () => {
    const client = await coldClient(coldStop);
    try {
      const stopped = await client.callTool({ name: "bridge_stop", arguments: {} });
      expect(stopped.isError).not.toBe(true);
      expect((stopped.structuredContent as any).data).toMatchObject({ stopped: true, managed: true });
      const status = await client.callTool({ name: "bridge_status", arguments: {} });
      expect((status.structuredContent as any).data).toMatchObject({
        daemon: { available: false },
        userGuidance: USER_GUIDANCE.stopped
      });
      const again = await client.callTool({ name: "bridge_stop", arguments: {} });
      expect((again.structuredContent as any).data).toMatchObject({
        error: { code: "DAEMON_UNAVAILABLE", details: { daemonStop: { reason: "explicit" } } },
        userGuidance: USER_GUIDANCE.stopped
      });
    } finally {
      await client.close();
    }
  }, 40000);

  it("reports the world policy as not connected on the first command_describe after a cold start", async () => {
    const client = await coldClient(coldDescribe);
    try {
      const described = await client.callTool({
        name: "command_describe",
        arguments: { name: "actor.update" }
      });
      expect((described.structuredContent as any).data.policy).toEqual({
        applied: false,
        reason: "bridge_not_connected"
      });
      await client.callTool({ name: "bridge_stop", arguments: {} });
    } finally {
      await client.close();
    }
  }, 40000);
});
