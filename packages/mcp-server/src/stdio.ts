import { fileURLToPath, pathToFileURL } from "node:url";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import {
  createCliConfigStore,
  createDetachedDaemonSpawner,
  createBridgeDaemon,
  resolveBridgeServeConfig,
  resolveEffectiveIdleGraceMs,
  resolveEffectiveUploadLimitBytes,
  type CliConfigStore
} from "fvtt-world-cli/lib";
import { createMcpServer } from "./server.js";
import { McpAdapterError } from "./errors.js";

export interface StdioOptions {
  allowedDirectories?: string[];
  inlineResultBytes?: number;
  idleMinutes?: number;
  daemonCommand?: { command: string; args: string[] };
  configStore?: CliConfigStore;
  env?: NodeJS.ProcessEnv;
  daemonUrl?: string;
}

export async function startStdio(options: StdioOptions = {}) {
  const env = options.env ?? process.env;
  const configStore = options.configStore ?? createCliConfigStore();
  const command = options.daemonCommand ?? {
    command: process.execPath,
    args: [
      ...process.execArgv,
      fileURLToPath(import.meta.url),
      "daemon",
      "--managed",
      ...(options.daemonUrl === undefined ? [] : ["--daemon-url", options.daemonUrl]),
      ...(options.idleMinutes === undefined ? [] : ["--idle-minutes", String(options.idleMinutes)])
    ]
  };
  const spawn = createDetachedDaemonSpawner({ ...command, env });
  let server: Awaited<ReturnType<typeof createMcpServer>> | undefined;
  let closing: Promise<void> | undefined;
  let resolveClosed: () => void = () => {};
  const closed = new Promise<void>((resolve) => {
    resolveClosed = resolve;
  });
  const handle = serveStdio(
    async () => {
      server = await createMcpServer({
        ...options,
        connectionOptions: { spawn, configStore, env, daemonUrl: options.daemonUrl }
      });
      return server;
    },
    { onerror: (error) => process.stderr.write(`${error.message}\n`) }
  );
  const close = () =>
    (closing ??= (async () => {
      await server?.close();
      await handle.close();
      process.off("SIGINT", close);
      process.off("SIGTERM", close);
      process.stdin.off("end", close);
      resolveClosed();
    })());
  process.on("SIGINT", close);
  process.on("SIGTERM", close);
  process.stdin.on("end", close);
  await closed;
}

export function parseStdioArgs(argv: string[]): StdioOptions & { daemon?: boolean } {
  const options: StdioOptions & { daemon?: boolean } = { allowedDirectories: [] };
  let index = 0;
  if (argv[0] === "daemon") {
    options.daemon = true;
    index++;
  }
  for (; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--managed" && options.daemon) continue;
    if (arg === "--allow-dirs") {
      options.allowedDirectories!.push(...argv.slice(index + 1));
      break;
    }
    const value = argv[++index];
    if (value === undefined) throw new McpAdapterError("MCP_INVALID_ARGUMENT", `Missing value for ${arg}`);
    if (arg === "--allow-dir") options.allowedDirectories!.push(value);
    else if (arg === "--daemon-url") options.daemonUrl = value;
    else if (arg === "--inline-result-bytes" || arg === "--idle-minutes") {
      const number = Number(value);
      if (!Number.isSafeInteger(number) || number <= 0)
        throw new McpAdapterError("MCP_INVALID_ARGUMENT", `${arg} requires a positive integer`);
      if (arg === "--inline-result-bytes") options.inlineResultBytes = number;
      else options.idleMinutes = number;
    } else throw new McpAdapterError("MCP_INVALID_ARGUMENT", `Unknown argument ${arg}`);
  }
  return options;
}

async function main() {
  const options = parseStdioArgs(process.argv.slice(2));
  if (!options.daemon) return startStdio(options);
  const configStore = createCliConfigStore();
  const config = configStore.readConfig();
  const resolved = resolveBridgeServeConfig({
    flagDaemonUrl: options.daemonUrl,
    env: process.env,
    persistedConfig: config
  });
  const daemon = createBridgeDaemon({
    configStore,
    config: config ?? undefined,
    daemonUrl: resolved.daemonUrl,
    managed: true,
    idleGraceMs: resolveEffectiveIdleGraceMs({
      flagIdleMinutes: options.idleMinutes,
      persistedConfig: config
    }),
    uploadLimitBytes: resolveEffectiveUploadLimitBytes({ persistedConfig: config })
  });
  await daemon.start();
  const stop = () => {
    const decision = daemon.requestShutdown({ mode: "explicit" });
    if (!decision.ok) process.stderr.write(`${decision.code}: ${decision.message}\n`);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  await daemon.whenStopped();
  process.off("SIGINT", stop);
  process.off("SIGTERM", stop);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
