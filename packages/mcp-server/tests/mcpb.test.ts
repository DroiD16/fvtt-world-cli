import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { getMcpConfigForManifest } from "@anthropic-ai/mcpb";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { createCliConfigStore, getDefaultCliConfigPath, stopDaemon } from "fvtt-world-cli/lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freePort } from "../../cli/tests/helpers/daemon-harness.js";
import { USER_GUIDANCE } from "../src/guidance.js";

const FILE_TOOLS = ["local_file_list", "file_upload", "file_download"];
const root = mkdtempSync(join(tmpdir(), "world-mcpb-"));
const extension = join(root, "extension");
const linkedExtension = join(root, "linked extension");
const folders = ["My Maps", "Карты и токены", "odd;name:,'&(1)"].map((name) => join(root, name));
const shared = { configHome: join(root, "xdg"), daemonUrl: "" };
const cold = { configHome: join(root, "xdg-cold"), daemonUrl: "" };
const coldStop = { configHome: join(root, "xdg-cold-stop"), daemonUrl: "" };
const coldDescribe = { configHome: join(root, "xdg-cold-describe"), daemonUrl: "" };
let manifest: any;

beforeAll(async () => {
  execFileSync(process.execPath, [resolve("scripts/build-mcpb.mjs")], { stdio: "ignore" });
  mkdirSync(extension);
  execFileSync("unzip", ["-q", resolve("dist/fvtt-world-cli.mcpb"), "-d", extension]);
  symlinkSync(extension, linkedExtension, "dir");
  for (const folder of folders) mkdirSync(folder);
  manifest = JSON.parse(readFileSync(join(extension, "manifest.json"), "utf8"));
  shared.daemonUrl = `ws://127.0.0.1:${await freePort()}/bridge`;
  for (const home of [cold, coldStop, coldDescribe])
    home.daemonUrl = `ws://127.0.0.1:${await freePort()}/bridge`;
}, 60000);

afterAll(async () => {
  for (const { configHome, daemonUrl } of [shared, cold, coldStop, coldDescribe]) {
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

function serverEnv({ configHome, daemonUrl } = shared) {
  return Object.fromEntries(
    Object.entries({
      ...process.env,
      XDG_CONFIG_HOME: configHome,
      FVTT_WORLD_CLI_DAEMON_URL: daemonUrl
    }).filter((entry): entry is [string, string] => entry[1] !== undefined)
  );
}

async function coldClient(home: typeof shared) {
  const client = new Client({ name: "mcpb-cold", version: "0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: await hostArgs(),
      env: serverEnv(home),
      stderr: "pipe"
    })
  );
  return client;
}

async function hostArgs(userConfig?: Record<string, string[]>) {
  const config = await getMcpConfigForManifest({
    manifest,
    extensionPath: linkedExtension,
    systemDirs: {},
    userConfig: userConfig ?? {},
    pathSeparator: "/"
  });
  return config!.args!;
}

describe("MCPB bundle", () => {
  it("packs the manifest template with the package version and the host launch contract", () => {
    const template = JSON.parse(readFileSync("packages/mcp-server/mcpb/manifest.template.json", "utf8"));
    const { version } = JSON.parse(readFileSync("packages/mcp-server/package.json", "utf8"));
    expect(manifest).toEqual({ ...template, version });
    expect(JSON.parse(readFileSync(join(extension, "package.json"), "utf8"))).toMatchObject({
      version,
      type: "module"
    });
    expect(manifest.server.mcp_config.args).toEqual([
      "${__dirname}/server/index.js",
      "--allow-dirs",
      "${user_config.file_directories}"
    ]);
    expect(manifest.user_config).toEqual({
      file_directories: expect.objectContaining({
        type: "directory",
        multiple: true,
        required: false,
        default: []
      })
    });
  });

  it("expands chosen folders into separate argv entries and none when the setting is unset or empty", async () => {
    expect(await hostArgs()).toEqual([`${linkedExtension}/server/index.js`, "--allow-dirs"]);
    expect(await hostArgs({ file_directories: [] })).toEqual([
      `${linkedExtension}/server/index.js`,
      "--allow-dirs"
    ]);
    expect(await hostArgs({ file_directories: folders })).toEqual([
      `${linkedExtension}/server/index.js`,
      "--allow-dirs",
      ...folders
    ]);
  });

  it.each([
    ["no folders", undefined],
    ["one folder", [folders[0]]],
    ["three folders", folders]
  ])(
    "serves the declared tools from the packed entry through a linked path with %s",
    async (_label, chosen) => {
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: await hostArgs(chosen && { file_directories: chosen }),
        env: serverEnv(),
        stderr: "pipe"
      });
      const client = new Client({ name: "mcpb-test", version: "0" });
      try {
        await client.connect(transport);
        const declared = manifest.tools.map((tool: { name: string }) => tool.name);
        expect((await client.listTools()).tools.map((tool) => tool.name).sort()).toEqual(
          (chosen ? declared : declared.filter((name: string) => !FILE_TOOLS.includes(name))).sort()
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
    const child = spawn(process.execPath, await hostArgs({ file_directories: folders }), {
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
  }, 30000);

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
  }, 30000);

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
  }, 30000);
});
