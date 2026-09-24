import { spawn as spawnProcess, type SpawnOptions } from "node:child_process";

export const OPENER_ACCEPT_GRACE_MS = 1_500;
export const OPENER_LATE_FAILURE_WINDOW_MS = 15_000;

export type BrowserOpenFailure = {
  opened: false;
  reason: "no_opener" | "config_error" | "opener_unavailable" | "opener_failed";
  cause?: string | number;
};

export type BrowserOpenOutcome = { opened: true } | BrowserOpenFailure;

export type BrowserOpener = (
  url: string,
  onLateFailure: (outcome: BrowserOpenFailure) => void
) => Promise<BrowserOpenOutcome>;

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
  return (url, onLateFailure) =>
    new Promise((resolve) => {
      const { command, args, verbatim } = openerCommand(platform, url);
      const child = spawn(command, args, {
        stdio: "ignore",
        detached: true,
        windowsHide: true,
        windowsVerbatimArguments: verbatim
      });
      const exitOutcome = (code: number | null, signal: NodeJS.Signals | null): BrowserOpenOutcome =>
        code === 0
          ? { opened: true }
          : { opened: false, reason: "opener_failed", cause: code ?? signal ?? "unknown" };
      const settle = (outcome: BrowserOpenOutcome) => {
        clearTimeout(grace);
        child.removeAllListeners();
        child.on("error", () => {});
        child.unref();
        resolve(outcome);
      };
      const grace = setTimeout(() => {
        settle({ opened: true });
        const onLateExit = (code: number | null) => {
          clearTimeout(lateWindow);
          if (code !== null && code !== 0)
            onLateFailure({ opened: false, reason: "opener_failed", cause: code });
        };
        const lateWindow = setTimeout(() => child.off("exit", onLateExit), OPENER_LATE_FAILURE_WINDOW_MS);
        lateWindow.unref();
        child.once("exit", onLateExit);
      }, acceptGraceMs);
      child.once("error", (error: NodeJS.ErrnoException) =>
        settle({ opened: false, reason: "opener_unavailable", cause: error.code ?? "spawn_error" })
      );
      child.once("exit", (code, signal) => settle(exitOutcome(code, signal)));
    });
}
