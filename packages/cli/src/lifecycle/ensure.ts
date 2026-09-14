import { dirname, join } from "node:path";

import { ERROR_CODES, PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";

import {
  type CliConfigStore,
  type PersistedCliConfigV3,
  createEmptyConfig,
  resolveRemoteCommandConfig
} from "../config.js";
import { DaemonTransportError } from "../transport-util.js";
import { readDaemonInfo, requestDaemonShutdown, type DaemonInfo } from "./http-client.js";
import { acquireDaemonLock } from "./lock.js";
import { probeDaemon, type DaemonProbe } from "./probe.js";
import { type DaemonSpawner } from "./spawn.js";
import { DAEMON_STOP_TIMEOUT_MS, waitForDaemonToLeave } from "./stop.js";

export const DAEMON_START_TIMEOUT_MS = 10_000;
export const DAEMON_LOG_RELATIVE_PATH = join("logs", "daemon.log");
const START_POLL_MS = 100;

export interface LifecycleLogger {
  info(payload: Record<string, unknown>, message: string): void;
  warn(payload: Record<string, unknown>, message: string): void;
}

export interface EnsureDaemonOptions {
  configStore: CliConfigStore;
  spawn: DaemonSpawner;
  env?: NodeJS.ProcessEnv;
  logger?: LifecycleLogger;
  lockWaitMs?: number;
  startTimeoutMs?: number;
  stopTimeoutMs?: number;
  probeTimeoutMs?: number;
  httpTimeoutMs?: number;
  pollMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export interface EnsureDaemonResult {
  daemonUrl: string;
  deviceCredential: string;
  configPath: string;
  stateDir: string;
  spawned: boolean;
  replaced: { instanceId: string; productVersion: string; protocolVersion: string } | null;
}

const silentLogger: LifecycleLogger = { info() {}, warn() {} };

function readOrCreateConfig(configStore: CliConfigStore): PersistedCliConfigV3 {
  const existing = configStore.readConfig();
  if (existing && typeof existing.deviceCredential === "string") return existing as PersistedCliConfigV3;
  const created = createEmptyConfig();
  configStore.writeConfig(created);
  return created;
}

function mismatchError(
  probe: Extract<DaemonProbe, { status: "mismatch" }>,
  replacement: string,
  details: Record<string, unknown>
) {
  return new DaemonTransportError(
    ERROR_CODES.DAEMON_VERSION_MISMATCH,
    `${probe.message}; ${replacement}. Components from different releases are refused by design: bring the running daemon and this client to the same release`,
    { actualVersion: probe.actualVersion, expectedVersion: PROTOCOL_VERSION, ...details }
  );
}

export async function ensureDaemon({
  configStore,
  spawn,
  env = process.env,
  logger = silentLogger,
  lockWaitMs,
  startTimeoutMs = DAEMON_START_TIMEOUT_MS,
  stopTimeoutMs = DAEMON_STOP_TIMEOUT_MS,
  probeTimeoutMs,
  httpTimeoutMs,
  pollMs = START_POLL_MS,
  now = () => Date.now(),
  sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
}: EnsureDaemonOptions): Promise<EnsureDaemonResult> {
  const configPath = configStore.getConfigPath();
  const stateDir = dirname(configPath);
  const lock = await acquireDaemonLock({
    stateDir,
    ...(lockWaitMs === undefined ? {} : { waitMs: lockWaitMs }),
    now,
    sleep
  });

  try {
    const config = readOrCreateConfig(configStore);
    const { daemonUrl, deviceCredential } = resolveRemoteCommandConfig({ env, persistedConfig: config });
    const probeOptions = {
      daemonUrl,
      deviceCredential,
      ...(probeTimeoutMs ? { timeoutMs: probeTimeoutMs } : {})
    };
    const control = { daemonUrl, deviceCredential, ...(httpTimeoutMs ? { timeoutMs: httpTimeoutMs } : {}) };
    const base = { daemonUrl, deviceCredential, configPath, stateDir };

    let probe = await probeDaemon(probeOptions);
    let replaced: EnsureDaemonResult["replaced"] = null;

    if (probe.status === "ready") {
      return { ...base, spawned: false, replaced: null };
    }
    if (probe.status === "unauthorized") {
      throw new DaemonTransportError(
        ERROR_CODES.UNAUTHORIZED,
        `${probe.message} (${configPath}); stop that daemon from its own terminal or point this client at its configuration`,
        { daemonUrl, configPath }
      );
    }
    if (probe.status === "occupied") {
      throw new DaemonTransportError(
        probe.code,
        `${probe.message}; choose another daemon URL or free the address`,
        {
          daemonUrl
        }
      );
    }

    if (probe.status === "mismatch") {
      const mismatch = probe;
      let info: DaemonInfo;
      try {
        info = await readDaemonInfo(control);
      } catch (error) {
        const cause = error instanceof DaemonTransportError ? error : null;
        throw mismatchError(
          mismatch,
          "it could not be replaced automatically because its control routes did not answer",
          {
            replacement: "unavailable",
            cause: cause
              ? { code: cause.code, ...(cause.details ?? {}) }
              : { code: ERROR_CODES.INTERNAL_ERROR }
          }
        );
      }
      if (!info.managed) {
        throw mismatchError(
          mismatch,
          "it runs under `fvtt-world-cli bridge serve` and only stops from its own terminal",
          {
            replacement: "not_managed",
            instanceId: info.instanceId,
            pid: info.pid,
            productVersion: info.productVersion
          }
        );
      }
      if (info.state !== "stopping") {
        try {
          await requestDaemonShutdown({ ...control, instanceId: info.instanceId, mode: "ifIdle" });
        } catch (error) {
          const cause = error instanceof DaemonTransportError ? error : null;
          if (cause?.code === ERROR_CODES.DAEMON_BUSY) {
            throw mismatchError(
              mismatch,
              "it still serves other clients or protects results, so it was left running; `fvtt-world-cli bridge stop` stops it explicitly",
              {
                replacement: "refused",
                reason: ERROR_CODES.DAEMON_BUSY,
                instanceId: info.instanceId,
                pid: info.pid,
                holds: cause.details?.holds ?? null
              }
            );
          }
          throw mismatchError(mismatch, "its replacement was refused", {
            replacement: "refused",
            reason: cause?.code ?? ERROR_CODES.INTERNAL_ERROR,
            instanceId: info.instanceId,
            pid: info.pid
          });
        }
      }
      logger.info(
        { instanceId: info.instanceId, productVersion: info.productVersion },
        "Replacing an idle managed daemon of another release"
      );
      const left = await waitForDaemonToLeave({
        ...control,
        instanceId: info.instanceId,
        deadlineAt: now() + stopTimeoutMs,
        pollMs,
        now,
        sleep
      });
      if (left.replacedBy !== null) {
        throw new DaemonTransportError(
          ERROR_CODES.DAEMON_INSTANCE_CHANGED,
          `Daemon instance ${info.instanceId} left but another instance ${left.replacedBy} appeared at ${daemonUrl} while this client held the start lock`,
          { instanceId: info.instanceId, currentInstanceId: left.replacedBy }
        );
      }
      replaced = {
        instanceId: info.instanceId,
        productVersion: info.productVersion,
        protocolVersion: mismatch.actualVersion ?? "unknown"
      };
      probe = await probeDaemon(probeOptions);
    }

    if (probe.status === "stopping") {
      const deadlineAt = now() + stopTimeoutMs;
      while (probe.status !== "absent") {
        if (now() >= deadlineAt) {
          throw new DaemonTransportError(
            ERROR_CODES.DAEMON_STOP_TIMEOUT,
            `The daemon at ${daemonUrl} reports that it is stopping but kept its address for longer than ${stopTimeoutMs}ms; nothing was started`,
            { reason: "stop_timeout", instanceId: probe.status === "stopping" ? probe.instanceId : null }
          );
        }
        await sleep(pollMs);
        probe = await probeDaemon(probeOptions);
      }
    }

    if (probe.status !== "absent") {
      throw new DaemonTransportError(
        ERROR_CODES.DAEMON_START_FAILED,
        `The daemon address ${daemonUrl} did not become free (${probe.status}); nothing was started`,
        { reason: "address_not_free", probe: probe.status }
      );
    }

    const logPath = join(stateDir, DAEMON_LOG_RELATIVE_PATH);
    await spawn({ daemonUrl, configPath, stateDir, logPath });
    const startDeadline = now() + startTimeoutMs;
    for (;;) {
      await sleep(pollMs);
      const started = await probeDaemon(probeOptions);
      if (started.status === "ready") {
        return { ...base, spawned: true, replaced };
      }
      if (
        started.status === "unauthorized" ||
        started.status === "mismatch" ||
        started.status === "occupied"
      ) {
        throw new DaemonTransportError(
          ERROR_CODES.DAEMON_START_FAILED,
          `The spawned daemon at ${daemonUrl} answered the handshake unexpectedly (${started.status}); see ${logPath}`,
          { reason: "unexpected_handshake", probe: started.status, logPath }
        );
      }
      if (now() >= startDeadline) {
        throw new DaemonTransportError(
          ERROR_CODES.DAEMON_START_FAILED,
          `The spawned daemon did not start listening on ${daemonUrl} within ${startTimeoutMs}ms; see ${logPath}`,
          { reason: "start_timeout", logPath, startTimeoutMs }
        );
      }
    }
  } finally {
    lock.release();
  }
}
