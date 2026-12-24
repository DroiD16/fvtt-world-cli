import {
  type CliConfigStore,
  readOrCreateConfig,
  resolveBridgeServeConfig,
  resolveEffectiveIdleGraceMs,
  resolveEffectiveUploadLimitBytes
} from "../config.js";
import { createSystemBrowserOpener } from "./browser-opener.js";
import { type BridgeDaemon, type BridgeDaemonOptions, createBridgeDaemon } from "./daemon.js";

export interface BridgeDaemonListening {
  daemonUrl: string;
  uploadLimitBytes: number;
  idleGraceMs: number | null;
}

export interface RunManagedDaemonOptions {
  configStore: CliConfigStore;
  env: NodeJS.ProcessEnv;
  stderr: { write(chunk: string): void };
  daemonUrl?: string;
  managed?: boolean;
  idleMinutes?: number;
  requestTimeoutMs?: number;
  uploadLimitBytes?: number;
  autoOpenPairing?: boolean;
  createDaemon?: (options: BridgeDaemonOptions) => BridgeDaemon;
  onListening?: (listening: BridgeDaemonListening) => void;
}

function untilStopped(daemon: BridgeDaemon, stderr: RunManagedDaemonOptions["stderr"]) {
  return new Promise<void>((resolve, reject) => {
    const detach = () => {
      process.off("SIGINT", onSignal);
      process.off("SIGTERM", onSignal);
    };

    let forceOnNextSignal = false;
    const onSignal = () => {
      if (forceOnNextSignal) {
        detach();
        stderr.write("Forcing an exit without a recorded stop\n");
        daemon.stop().then(resolve, reject);
        return;
      }
      const decision = daemon.requestShutdown({ mode: "explicit" });
      if (decision.ok) {
        detach();
        return;
      }
      forceOnNextSignal = true;
      stderr.write(
        `${decision.code}: ${decision.message}. The daemon keeps running because the stop could not be recorded; fix the cause and stop again, or send the signal once more to force an exit without a recorded stop\n`
      );
    };

    process.on("SIGINT", onSignal);
    process.on("SIGTERM", onSignal);
    daemon.whenStopped().then(() => {
      detach();
      resolve();
    }, reject);
  });
}

export async function runManagedDaemon({
  configStore,
  env,
  stderr,
  daemonUrl,
  managed = false,
  idleMinutes,
  requestTimeoutMs,
  uploadLimitBytes: flagUploadLimitBytes,
  autoOpenPairing = true,
  createDaemon = createBridgeDaemon,
  onListening
}: RunManagedDaemonOptions) {
  const persistedConfig = readOrCreateConfig(configStore);
  const resolved = resolveBridgeServeConfig({ flagDaemonUrl: daemonUrl, env, persistedConfig });
  const uploadLimitBytes = resolveEffectiveUploadLimitBytes({ flagUploadLimitBytes, persistedConfig });
  const idleGraceMs = resolveEffectiveIdleGraceMs({ flagIdleMinutes: idleMinutes, persistedConfig });
  const daemon = createDaemon({
    daemonUrl: resolved.daemonUrl,
    uploadLimitBytes,
    configStore,
    config: persistedConfig,
    openBrowser: createSystemBrowserOpener(),
    pairingAutoOpen: autoOpenPairing && persistedConfig.pairingAutoOpen !== false,
    ...(typeof requestTimeoutMs === "number" ? { requestTimeoutMs } : {}),
    ...(managed ? { managed: true, idleGraceMs } : {})
  });

  await daemon.start();
  onListening?.({
    daemonUrl: daemon.getConnectionInfo().daemonUrl,
    uploadLimitBytes,
    idleGraceMs: managed ? idleGraceMs : null
  });
  await untilStopped(daemon, stderr);
}
