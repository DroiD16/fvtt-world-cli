import { spawn as spawnProcess, type SpawnOptions } from "node:child_process";

export const OPENER_ACCEPT_GRACE_MS = 1_500;

export type BrowserOpenOutcome =
  | { opened: true }
  | { opened: false; reason: "no_opener" | "opener_unavailable" | "opener_failed"; cause?: string | number };

export type BrowserOpener = (url: string) => Promise<BrowserOpenOutcome>;

function openerCommand(platform: NodeJS.Platform, url: string) {
  if (platform === "darwin") return { command: "open", args: [url], verbatim: false };
  if (platform === "win32") return { command: "cmd", args: ["/c", "start", '""', url], verbatim: true };
  return { command: "xdg-open", args: [url], verbatim: false };
}

export function createSystemBrowserOpener({
  platform = process.platform,
  spawn = spawnProcess,
  acceptGraceMs = OPENER_ACCEPT_GRACE_MS
}: {
  platform?: NodeJS.Platform;
  spawn?: (command: string, args: string[], options: SpawnOptions) => ReturnType<typeof spawnProcess>;
  acceptGraceMs?: number;
} = {}): BrowserOpener {
  return (url) =>
    new Promise((resolve) => {
      const { command, args, verbatim } = openerCommand(platform, url);
      const child = spawn(command, args, {
        stdio: "ignore",
        detached: true,
        windowsHide: true,
        windowsVerbatimArguments: verbatim
      });
      const settle = (outcome: BrowserOpenOutcome) => {
        clearTimeout(grace);
        child.removeAllListeners();
        child.on("error", () => {});
        child.unref();
        resolve(outcome);
      };
      const grace = setTimeout(() => settle({ opened: true }), acceptGraceMs);
      child.once("error", (error: NodeJS.ErrnoException) =>
        settle({ opened: false, reason: "opener_unavailable", cause: error.code ?? "spawn_error" })
      );
      child.once("exit", (code, signal) =>
        settle(
          code === 0
            ? { opened: true }
            : { opened: false, reason: "opener_failed", cause: code ?? signal ?? "unknown" }
        )
      );
    });
}
