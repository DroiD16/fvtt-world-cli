import { dirname, join } from "node:path";

import { ERROR_CODES, PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";

import {
  type CliConfigStore,
  type PersistedCliConfigV3,
  createEmptyConfig,
  resolveRemoteCommandConfig
} from "../config.js";
import { DaemonTransportError } from "../transport-util.js";
import { abortableSleep, createDeadline, type Deadline } from "./deadline.js";
import {
  DAEMON_HTTP_TIMEOUT_MS,
  readDaemonInfo,
  requestDaemonShutdown,
  type DaemonControlOptions,
  type DaemonInfo
} from "./http-client.js";
import { acquireDaemonLock } from "./lock.js";
import { DAEMON_PROBE_TIMEOUT_MS, probeDaemon, type DaemonProbe } from "./probe.js";
import { readDaemonShutdownFact, type DaemonShutdownFactReading } from "./shutdown-fact.js";
import { type DaemonSpawner } from "./spawn.js";
import { DAEMON_STOP_TIMEOUT_MS, waitForDaemonToLeave } from "./stop.js";

export const DAEMON_START_TIMEOUT_MS = 10_000;
export const DAEMON_LOG_RELATIVE_PATH = join("logs", "daemon.log");
const START_POLL_MS = 100;

export interface LifecycleLogger {
  info(payload: Record<string, unknown>, message: string): void;
  warn(payload: Record<string, unknown>, message: string): void;
}

export interface DaemonRecoveryContext {
  lastKnownInstanceId: string;
}

export interface EnsureDaemonOptions {
  configStore: CliConfigStore;
  spawn: DaemonSpawner;
  env?: NodeJS.ProcessEnv;
  logger?: LifecycleLogger;
  recovery?: DaemonRecoveryContext;
  lockWaitMs?: number;
  startTimeoutMs?: number;
  stopTimeoutMs?: number;
  probeTimeoutMs?: number;
  httpTimeoutMs?: number;
  pollMs?: number;
  signal?: AbortSignal;
  now?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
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

function bounded(control: DaemonControlOptions, deadline: Deadline): DaemonControlOptions {
  return { ...control, timeoutMs: deadline.clamp(control.timeoutMs ?? DAEMON_HTTP_TIMEOUT_MS) };
}

function abortedError() {
  return new DaemonTransportError(ERROR_CODES.DAEMON_UNAVAILABLE, "Stopped ensuring the daemon on request", {
    reason: "closed"
  });
}

export function assessRecovery(
  reading: DaemonShutdownFactReading,
  recovery: DaemonRecoveryContext
):
  | { verdict: "recover" }
  | { verdict: "stopped"; error: DaemonTransportError }
  | { verdict: "diagnose"; error: DaemonTransportError } {
  if (reading.status === "absent") {
    return { verdict: "recover" };
  }
  if (reading.status === "corrupt") {
    return {
      verdict: "diagnose",
      error: new DaemonTransportError(
        ERROR_CODES.DAEMON_START_FAILED,
        `The daemon shutdown record at ${reading.path} is unreadable (${reading.message}); no daemon was started. Inspect the record and the daemon log, then remove the record to allow a fresh start`,
        { reason: "corrupt_shutdown_record", path: reading.path }
      )
    };
  }
  if (reading.fact.instanceId === recovery.lastKnownInstanceId) {
    return {
      verdict: "stopped",
      error: new DaemonTransportError(
        ERROR_CODES.DAEMON_UNAVAILABLE,
        `Daemon instance ${reading.fact.instanceId} was stopped on purpose (${reading.fact.reason}) and is not restarted automatically; a new connection has to be requested explicitly`,
        {
          reason: "stopped",
          daemonStop: { instanceId: reading.fact.instanceId, reason: reading.fact.reason }
        }
      )
    };
  }
  return {
    verdict: "diagnose",
    error: new DaemonTransportError(
      ERROR_CODES.DAEMON_START_FAILED,
      `The last recorded daemon stop names instance ${reading.fact.instanceId} (${reading.fact.reason}), not the instance ${recovery.lastKnownInstanceId} this client knew; no daemon was started. Another client stopped or replaced the daemon, so the state needs a look before a new start`,
      {
        reason: "ambiguous_shutdown_record",
        recordedInstanceId: reading.fact.instanceId,
        recordedReason: reading.fact.reason,
        lastKnownInstanceId: recovery.lastKnownInstanceId
      }
    )
  };
}

export async function ensureDaemon({
  configStore,
  spawn,
  env = process.env,
  logger = silentLogger,
  recovery,
  lockWaitMs,
  startTimeoutMs = DAEMON_START_TIMEOUT_MS,
  stopTimeoutMs = DAEMON_STOP_TIMEOUT_MS,
  probeTimeoutMs = DAEMON_PROBE_TIMEOUT_MS,
  httpTimeoutMs = DAEMON_HTTP_TIMEOUT_MS,
  pollMs = START_POLL_MS,
  signal,
  now = () => Date.now(),
  sleep = abortableSleep
}: EnsureDaemonOptions): Promise<EnsureDaemonResult> {
  const configPath = configStore.getConfigPath();
  const stateDir = dirname(configPath);
  const lock = await acquireDaemonLock({
    stateDir,
    ...(lockWaitMs === undefined ? {} : { waitMs: lockWaitMs }),
    now,
    signal,
    sleep: (ms) => sleep(ms, signal)
  });

  try {
    const config = readOrCreateConfig(configStore);
    const { daemonUrl, deviceCredential } = resolveRemoteCommandConfig({ env, persistedConfig: config });
    const control = { daemonUrl, deviceCredential, timeoutMs: httpTimeoutMs };
    const base = { daemonUrl, deviceCredential, configPath, stateDir };
    const probe = (deadline?: Deadline) =>
      probeDaemon({
        daemonUrl,
        deviceCredential,
        timeoutMs: deadline ? deadline.clamp(probeTimeoutMs) : probeTimeoutMs
      });

    let current = await probe();
    let replaced: EnsureDaemonResult["replaced"] = null;

    if (current.status === "ready") {
      return { ...base, spawned: false, replaced: null };
    }
    if (current.status === "unauthorized") {
      throw new DaemonTransportError(
        ERROR_CODES.UNAUTHORIZED,
        `${current.message} (${configPath}); stop that daemon from its own terminal or point this client at its configuration`,
        { daemonUrl, configPath }
      );
    }
    if (current.status === "occupied") {
      throw new DaemonTransportError(
        current.code,
        `${current.message}; choose another daemon URL or free the address`,
        {
          daemonUrl
        }
      );
    }

    if (recovery) {
      const assessment = assessRecovery(readDaemonShutdownFact(stateDir), recovery);
      if (assessment.verdict !== "recover") throw assessment.error;
    }
    if (signal?.aborted) throw abortedError();

    if (current.status === "mismatch") {
      const mismatch = current;
      const deadline = createDeadline(stopTimeoutMs, { now });
      let info: DaemonInfo;
      try {
        info = await readDaemonInfo(bounded(control, deadline));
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
          await requestDaemonShutdown({
            ...bounded(control, deadline),
            instanceId: info.instanceId,
            mode: "ifIdle"
          });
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
        deadline,
        pollMs,
        signal,
        sleep
      });
      if (!left.portReleased) {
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
      current = await probe();
    }

    if (current.status === "stopping") {
      const deadline = createDeadline(stopTimeoutMs, { now });
      while (current.status !== "absent") {
        if (signal?.aborted) throw abortedError();
        if (deadline.expired()) {
          throw new DaemonTransportError(
            ERROR_CODES.DAEMON_STOP_TIMEOUT,
            `The daemon at ${daemonUrl} reports that it is stopping but kept its address for longer than ${stopTimeoutMs}ms; nothing was started`,
            { reason: "stop_timeout", instanceId: current.status === "stopping" ? current.instanceId : null }
          );
        }
        await sleep(deadline.clamp(pollMs), signal);
        current = await probe(deadline);
      }
    }

    if (current.status !== "absent") {
      throw new DaemonTransportError(
        ERROR_CODES.DAEMON_START_FAILED,
        `The daemon address ${daemonUrl} did not become free (${current.status}); nothing was started`,
        { reason: "address_not_free", probe: current.status }
      );
    }

    if (recovery) {
      const reading = readDaemonShutdownFact(stateDir);
      const confirmedReplacement =
        replaced !== null &&
        reading.status === "present" &&
        reading.fact.instanceId === replaced.instanceId &&
        reading.fact.reason === "replacement";
      if (!confirmedReplacement) {
        const assessment = assessRecovery(reading, recovery);
        if (assessment.verdict !== "recover") throw assessment.error;
      }
    }
    if (signal?.aborted) throw abortedError();

    const logPath = join(stateDir, DAEMON_LOG_RELATIVE_PATH);
    await spawn({ daemonUrl, configPath, stateDir, logPath });
    const startDeadline = createDeadline(startTimeoutMs, { now });
    for (;;) {
      await sleep(startDeadline.clamp(pollMs), signal);
      if (signal?.aborted) throw abortedError();
      const started = await probe(startDeadline);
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
      if (startDeadline.expired()) {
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
