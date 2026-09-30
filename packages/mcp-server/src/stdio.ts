import { serveStdio } from "@modelcontextprotocol/server/stdio";
import {
  createCliConfigStore,
  createDetachedDaemonSpawner,
  runManagedDaemon,
  type CliConfigStore
} from "fvtt-world-cli/lib";
import { createMcpServer } from "./server.js";
import { McpAdapterError } from "./errors.js";

export interface StdioOptions {
  allowedDirectories?: string[];
  inlineResultBytes?: number;
  idleMinutes?: number;
  daemonCommand: { command: string; args: string[] };
  configStore?: CliConfigStore;
  env?: NodeJS.ProcessEnv;
  daemonUrl?: string;
}

export async function startStdio(options: StdioOptions) {
  const env = options.env ?? process.env;
  const configStore = options.configStore ?? createCliConfigStore();
  const spawn = createDetachedDaemonSpawner({ ...options.daemonCommand, env });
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

type StdioArgs = Omit<StdioOptions, "daemonCommand"> & { daemon?: boolean };

export function parseStdioArgs(argv: string[]): StdioArgs {
  const options: StdioArgs = { allowedDirectories: [] };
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

async function main(entry: string) {
  const options = parseStdioArgs(process.argv.slice(2));
  if (!options.daemon)
    return startStdio({
      ...options,
      daemonCommand: {
        command: process.execPath,
        args: [
          ...process.execArgv,
          entry,
          "daemon",
          "--managed",
          ...(options.daemonUrl === undefined ? [] : ["--daemon-url", options.daemonUrl]),
          ...(options.idleMinutes === undefined ? [] : ["--idle-minutes", String(options.idleMinutes)])
        ]
      }
    });
  await runManagedDaemon({
    configStore: createCliConfigStore(),
    env: process.env,
    stderr: process.stderr,
    daemonUrl: options.daemonUrl,
    managed: true,
    idleMinutes: options.idleMinutes
  });
}

export function runMain(entry: string) {
  main(entry).catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
