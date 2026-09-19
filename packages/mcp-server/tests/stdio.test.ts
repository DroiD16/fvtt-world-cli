import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:net";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { createCliConfigStore, getDefaultCliConfigPath, stopDaemon } from "fvtt-world-cli/lib";
import { parseStdioArgs } from "../src/stdio.js";

const directory = mkdtempSync(join(tmpdir(), "world-mcp-stdio-"));
let daemonUrl: string;
beforeAll(async () => {
  const port = await new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address() as { port: number };
      server.close(() => resolve(address.port));
    });
  });
  daemonUrl = `ws://127.0.0.1:${port}/bridge`;
});
afterAll(async () => {
  const config = createCliConfigStore(
    getDefaultCliConfigPath({ env: { ...process.env, XDG_CONFIG_HOME: directory } })
  ).readConfig();
  if (config?.deviceCredential)
    await stopDaemon({ daemonUrl, deviceCredential: config.deviceCredential, mode: "explicit" }).catch(
      () => {}
    );
  rmSync(directory, { recursive: true, force: true });
});

describe("stdio protocol negotiation", () => {
  for (const version of ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]) {
    it(`negotiates ${version} and serves discovery and a tool`, async () => {
      const env = Object.fromEntries(
        Object.entries({
          ...process.env,
          XDG_CONFIG_HOME: directory,
          FVTT_WORLD_CLI_DAEMON_URL: undefined
        }).filter((entry): entry is [string, string] => entry[1] !== undefined)
      );
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: [
          "--conditions=fvtt-source",
          "--import",
          "tsx/esm",
          resolve("packages/mcp-server/src/stdio.ts"),
          "--daemon-url",
          daemonUrl
        ],
        env,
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
        await vi.waitFor(
          async () => {
            const status = await client.callTool({ name: "bridge_status", arguments: {} });
            expect(status.structuredContent).toMatchObject({ data: { daemon: { available: true } } });
          },
          { timeout: 10000 }
        );
      } finally {
        await client.close();
      }
    }, 20000);
  }
  it("keeps directory argv entries intact, including punctuation and Unicode", () => {
    expect(
      parseStdioArgs([
        "--allow-dir",
        "/first path",
        "--inline-result-bytes",
        "4096",
        "--allow-dirs",
        "/next;colon:",
        "/Ünicode"
      ]).allowedDirectories
    ).toEqual(["/first path", "/next;colon:", "/Ünicode"]);
    expect(parseStdioArgs(["--allow-dirs"]).allowedDirectories).toEqual([]);
  });
});
