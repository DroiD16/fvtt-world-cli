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

const FILE_TOOLS = ["local_file_list", "file_upload", "file_download"];
const root = mkdtempSync(join(tmpdir(), "world-mcpb-"));
const extension = join(root, "extension");
const linkedExtension = join(root, "linked extension");
const configHome = join(root, "xdg");
const folders = ["My Maps", "Карты и токены", "odd;name:,'&(1)"].map((name) => join(root, name));
let daemonUrl: string;
let manifest: any;

beforeAll(async () => {
  execFileSync(process.execPath, [resolve("scripts/build-mcpb.mjs")], { stdio: "ignore" });
  mkdirSync(extension);
  execFileSync("unzip", ["-q", resolve("dist/fvtt-world-cli.mcpb"), "-d", extension]);
  symlinkSync(extension, linkedExtension, "dir");
  for (const folder of folders) mkdirSync(folder);
  manifest = JSON.parse(readFileSync(join(extension, "manifest.json"), "utf8"));
  daemonUrl = `ws://127.0.0.1:${await freePort()}/bridge`;
}, 60000);

afterAll(async () => {
  const config = createCliConfigStore(
    getDefaultCliConfigPath({ env: { ...process.env, XDG_CONFIG_HOME: configHome } })
  ).readConfig();
  if (config?.deviceCredential)
    await stopDaemon({ daemonUrl, deviceCredential: config.deviceCredential, mode: "explicit" }).catch(
      () => {}
    );
  rmSync(root, { recursive: true, force: true });
});

function serverEnv() {
  return Object.fromEntries(
    Object.entries({
      ...process.env,
      XDG_CONFIG_HOME: configHome,
      FVTT_WORLD_CLI_DAEMON_URL: daemonUrl
    }).filter((entry): entry is [string, string] => entry[1] !== undefined)
  );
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

  it("writes only JSON-RPC messages to stdout and starts its managed daemon of the same release from the same file", async () => {
    const child = spawn(process.execPath, await hostArgs({ file_directories: folders }), {
      env: serverEnv(),
      stdio: ["pipe", "pipe", "ignore"]
    });
    let stdout = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
    const send = (message: unknown) => child.stdin.write(`${JSON.stringify(message)}\n`);
    const lines = () => stdout.split("\n").filter(Boolean);
    const waitForLines = async (count: number) => {
      for (let attempt = 0; attempt < 100 && lines().length < count; attempt++)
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
    let daemon: { managed?: boolean; productVersion?: string } | undefined;
    for (let attempt = 2; attempt < 40 && daemon?.managed !== true; attempt++) {
      send({
        jsonrpc: "2.0",
        id: attempt,
        method: "tools/call",
        params: { name: "bridge_status", arguments: {} }
      });
      await waitForLines(attempt);
      daemon = JSON.parse(lines().at(-1)!).result?.structuredContent?.data?.daemon;
      if (daemon?.managed !== true) await new Promise((resolveWait) => setTimeout(resolveWait, 250));
    }
    const exited = new Promise((resolveExit) => child.on("exit", resolveExit));
    child.stdin.end();
    expect(await exited).toBe(0);
    expect(daemon).toMatchObject({
      managed: true,
      productVersion: JSON.parse(readFileSync("packages/mcp-server/package.json", "utf8")).version
    });
    for (const line of lines()) expect(JSON.parse(line)).toMatchObject({ jsonrpc: "2.0" });
  }, 30000);
});
