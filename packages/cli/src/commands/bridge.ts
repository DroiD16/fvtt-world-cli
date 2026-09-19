import { DEFAULT_UPLOAD_SIZE_LIMIT_BYTES } from "@fvtt-world-cli/protocol";
import { Command, CommanderError, InvalidArgumentError, Option } from "commander";

import type { RegistrationContext } from "./shared.js";
import { type BridgeDaemonOptions } from "../bridge/daemon.js";
import { getBridgeDaemonConfig, getCommandConfig, getStoredConfig } from "../config-io.js";
import {
  parseUploadLimitBytes,
  resolveEffectiveIdleGraceMs,
  resolveEffectiveUploadLimitBytes
} from "../config.js";
import { createDaemonControlRunner } from "../daemon-control.js";
import { type CliDependencies, write } from "../deps.js";
import { localSuccessEnvelope, toTransportErrorEnvelope } from "../envelopes.js";
import { exitCodeForErrorCode, renderProtocolError } from "../errors.js";
import type { DaemonInfo } from "../lifecycle/http-client.js";
import { inspectDaemon, type DaemonInspection } from "../lifecycle/status.js";
import { stopDaemon, type StopDaemonResult } from "../lifecycle/stop.js";
import { parsePositiveInt } from "../parse.js";
import { syncInstalledSkillCopies } from "../skill.js";

interface ServeOptions {
  requestTimeoutMs?: number;
  uploadLimitBytes?: string;
  managed?: boolean;
  idleMinutes?: number;
}

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

export function renderDaemonStatus({ daemon, compatible, clientProtocolVersion }: DaemonInspection) {
  const bridge = daemon.bridge.connected
    ? `connected to ${daemon.bridge.worldTitle ?? "?"} (${daemon.bridge.worldId ?? "?"})`
    : "not connected";
  const idle =
    daemon.idle.exitAt !== null
      ? `exits at ${daemon.idle.exitAt} unless a client returns`
      : daemon.managed
        ? `held (grace ${formatDuration(daemon.idle.graceMs ?? 0)})`
        : "never (not managed)";
  return [
    `Daemon: ${daemon.state}${daemon.stopReason ? ` (${daemon.stopReason})` : ""}, ${daemon.managed ? "managed" : "not managed"}, pid ${daemon.pid}, up ${formatDuration(daemon.uptimeMs)}`,
    `URL: ${daemon.daemonUrl}`,
    `Version: ${daemon.productVersion} (protocol ${daemon.protocolVersion})${compatible ? "" : ` - this CLI speaks ${clientProtocolVersion}; world commands are refused until both come from the same release`}`,
    `Instance: ${daemon.instanceId}`,
    `Bridge: ${bridge}`,
    `Clients: ${daemon.clients.authorized} authorized; pending requests: ${daemon.requests.pending}; pending GM decisions: ${daemon.approvals.pending}; protected results: ${daemon.protectedResults.count}`,
    `Idle exit: ${idle}`
  ].join("\n");
}

export function renderDaemonStop(result: StopDaemonResult) {
  const address = result.portReleased
    ? "address released"
    : `address now served by instance ${result.replacedBy ?? "unknown"}`;
  return `Stopped daemon ${result.instanceId} (pid ${result.pid}) after ${formatDuration(result.waitedMs)}; ${address}.`;
}

async function runControlAction(
  command: Command,
  dependencies: CliDependencies,
  action: () => Promise<{ result: unknown; human: string }>
) {
  const json = Boolean(command.optsWithGlobals().json);
  try {
    const outcome = await action();
    if (json)
      write(dependencies.stdout, `${JSON.stringify(localSuccessEnvelope(outcome.result), null, 2)}\n`);
    else write(dependencies.stdout, `${outcome.human}\n`);
  } catch (error) {
    const envelope = toTransportErrorEnvelope(error);
    if (json) write(dependencies.stdout, `${JSON.stringify(envelope, null, 2)}\n`);
    else write(dependencies.stderr, `${renderProtocolError(envelope.error)}\n`);
    throw new CommanderError(
      exitCodeForErrorCode(envelope.error?.code),
      "fvtt-world-cli.remoteError",
      envelope.error?.message ?? "Daemon control request failed"
    );
  }
}

function controlOptions(command: Command, dependencies: CliDependencies) {
  const clientConfig = getCommandConfig(command, dependencies);
  const { timeoutMs } = command.optsWithGlobals() as { timeoutMs?: number };
  return {
    daemonUrl: clientConfig.daemonUrl,
    deviceCredential: clientConfig.deviceCredential,
    ...(typeof timeoutMs === "number" ? { timeoutMs } : {})
  };
}

export function registerBridge({ program, dependencies }: RegistrationContext) {
  const runDaemonControl = createDaemonControlRunner(dependencies);
  const bridge = program.command("bridge").description("Run or manage the local bridge daemon");
  bridge.command("release").action(function releaseBridge(this: Command) {
    return runDaemonControl(this, "bridge.release");
  });
  bridge
    .command("status")
    .description("Show the running daemon's version, instance, clients, bridge session, and idle exit time")
    .action(async function bridgeStatus(this: Command) {
      await runControlAction(this, dependencies, async () => {
        const inspection = await inspectDaemon(controlOptions(this, dependencies));
        return {
          result: { daemon: inspection.daemon as DaemonInfo, compatible: inspection.compatible },
          human: renderDaemonStatus(inspection)
        };
      });
    });
  bridge
    .command("stop")
    .description("Stop a managed daemon through its local control route and wait until its address is free")
    .action(async function bridgeStop(this: Command) {
      await runControlAction(this, dependencies, async () => {
        const result = await stopDaemon({ ...controlOptions(this, dependencies), mode: "explicit" });
        return { result, human: renderDaemonStop(result) };
      });
    });
  bridge
    .command("serve")
    .description("Start the local bridge daemon")
    .option("--request-timeout-ms <ms>", "Response timeout for forwarded Foundry requests", parsePositiveInt)
    .option(
      "--upload-limit-bytes <size>",
      "Override the file.upload size limit as bytes or a size like 100MiB (max 512MiB)"
    )
    .option(
      "--managed",
      "Accept authenticated stop requests and exit on its own once no client, request, or protected result has held it for the idle grace"
    )
    .addOption(
      new Option(
        "--idle-minutes <minutes>",
        "Idle grace of a managed daemon in whole minutes (default 10, or the daemonIdleGraceMs config key)"
      ).argParser(parsePositiveInt)
    )
    .action(async function serveBridge(this: Command, options: ServeOptions) {
      if (options.idleMinutes !== undefined && !options.managed) {
        throw new InvalidArgumentError("--idle-minutes applies only together with --managed");
      }
      const bridgeConfig = getBridgeDaemonConfig(this, options, dependencies);
      const persistedConfig = getStoredConfig(dependencies);

      const flagUploadLimitBytes =
        typeof options.uploadLimitBytes === "string"
          ? parseUploadLimitBytes(options.uploadLimitBytes)
          : undefined;
      const uploadLimitBytes = resolveEffectiveUploadLimitBytes({ flagUploadLimitBytes, persistedConfig });
      const idleGraceMs = resolveEffectiveIdleGraceMs({
        flagIdleMinutes: options.idleMinutes,
        persistedConfig
      });
      const managed = Boolean(options.managed);
      const daemonOptions: BridgeDaemonOptions = {
        daemonUrl: bridgeConfig.daemonUrl,

        ...(uploadLimitBytes !== DEFAULT_UPLOAD_SIZE_LIMIT_BYTES ? { uploadLimitBytes } : {}),
        configStore: dependencies.configStore,
        config: persistedConfig,
        ...(typeof options.requestTimeoutMs === "number"
          ? { requestTimeoutMs: options.requestTimeoutMs }
          : {}),
        ...(managed ? { managed: true, idleGraceMs } : {})
      };
      const daemon = dependencies.createBridgeDaemon(daemonOptions);

      await daemon.start();
      syncInstalledSkillCopies(dependencies);
      const info = daemon.getConnectionInfo();
      write(dependencies.stdout, `Listening on ${info.daemonUrl}\n`);
      write(dependencies.stdout, `Upload limit: ${uploadLimitBytes} bytes\n`);
      if (managed) {
        write(
          dependencies.stdout,
          `Managed: exits ${formatDuration(idleGraceMs)} after the last client, request, or protected result leaves\n`
        );
      }

      await new Promise<void>((resolve, reject) => {
        const detach = () => {
          process.off("SIGINT", onSignal);
          process.off("SIGTERM", onSignal);
        };

        let forceOnNextSignal = false;
        const onSignal = () => {
          if (forceOnNextSignal) {
            detach();
            write(dependencies.stderr, "Forcing an exit without a recorded stop\n");
            daemon.stop().then(resolve, reject);
            return;
          }
          const decision = daemon.requestShutdown({ mode: "signal" });
          if (decision.ok) {
            detach();
            return;
          }
          forceOnNextSignal = true;
          write(
            dependencies.stderr,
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
    });
}
