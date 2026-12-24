import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createCliConfigStore, createDetachedDaemonSpawner, type CliConfigStore } from "fvtt-world-cli/lib";
import { createMcpServer } from "./server.js";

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
  const spawn = createDetachedDaemonSpawner({
    command: options.daemonCommand.command,
    args: ({ daemonUrl }) => [...options.daemonCommand.args, "--daemon-url", daemonUrl],
    env
  });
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
