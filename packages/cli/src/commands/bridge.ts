import { PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";
import { Command, InvalidArgumentError, Option } from "commander";

import type { RegistrationContext } from "./shared.js";
import { runManagedDaemon } from "../bridge/serve.js";
import { parseUploadLimitBytes } from "../config.js";
import { createDaemonControlRunner, daemonControlOptions } from "../daemon-control.js";
import { write } from "../deps.js";
import type { DaemonInfo } from "../lifecycle/http-client.js";
import { inspectDaemon } from "../lifecycle/status.js";
import { stopDaemon, type StopDaemonResult } from "../lifecycle/stop.js";
import { parsePositiveInt } from "../parse.js";
import { syncInstalledSkillCopies } from "../skill.js";

interface ServeOptions {
  requestTimeoutMs?: number;
  uploadLimitBytes?: string;
  managed?: boolean;
  idleMinutes?: number;
  autoOpenPairing: boolean;
}

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

const REFUSAL_ADVICE: Record<string, string> = {
  module:
    "the module is older, so update it in Foundry, reload the world, and click Connect if it stays disconnected",
  "cli-daemon":
    "the package is older, so update fvtt-world-cli, restart the daemon, and click Connect in Foundry",
  unknown: "bring the package and the Foundry module to the same release"
};

function renderVersionRefusal(daemon: DaemonInfo) {
  const refusal = daemon.bridge.versionRefusal;
  if (!refusal) return [];
  const advice = REFUSAL_ADVICE[refusal.staleComponent] ?? REFUSAL_ADVICE.unknown;
  return [
    `Refused module: release ${refusal.actualVersion} at ${refusal.at}, this daemon is ${refusal.expectedVersion}; ${advice}`
  ];
}

export function renderDaemonStatus(daemon: DaemonInfo) {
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
    `Version: ${daemon.productVersion} (protocol ${daemon.protocolVersion})${daemon.protocolVersion === PROTOCOL_VERSION ? "" : ` - this CLI speaks ${PROTOCOL_VERSION}; world commands are refused until both come from the same release`}`,
    `Instance: ${daemon.instanceId}`,
    `Bridge: ${bridge}`,
    ...renderVersionRefusal(daemon),
    `Clients: ${daemon.clients.authorized} authorized; pending requests: ${daemon.requests.pending}; pending GM decisions: ${daemon.approvals.pending}; protected results: ${daemon.protectedResults.count}`,
    `Idle exit: ${idle}`
  ].join("\n");
}

export function renderDaemonStop(result: StopDaemonResult) {
  return `Stopped daemon ${result.instanceId} (pid ${result.pid}) after ${formatDuration(result.waitedMs)}; address released.`;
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
      await runDaemonControl(this, async () => {
        const daemon = await inspectDaemon(daemonControlOptions(this, dependencies));
        return {
          result: { daemon, compatible: daemon.protocolVersion === PROTOCOL_VERSION },
          human: renderDaemonStatus(daemon)
        };
      });
    });
  bridge
    .command("stop")
    .description("Stop a managed daemon through its local control route and wait until its address is free")
    .action(async function bridgeStop(this: Command) {
      await runDaemonControl(this, async () => {
        const result = await stopDaemon({ ...daemonControlOptions(this, dependencies), mode: "explicit" });
        return { result, human: renderDaemonStop(result) };
      });
    });
  bridge
    .command("serve")
    .description("Start the local bridge daemon")
    .option("--request-timeout-ms <ms>", "Response timeout for forwarded Foundry requests", parsePositiveInt)
    .option(
      "--upload-limit-bytes <size>",
      "Override the file.upload and file.read size limit for this run, as bytes or a size like 100MiB (max 512MiB)"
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
    .option(
      "--no-auto-open-pairing",
      "Do not open the pairing approval page in a browser when Foundry sends a pairing request"
    )
    .action(async function serveBridge(this: Command, options: ServeOptions) {
      if (options.idleMinutes !== undefined && !options.managed) {
        throw new InvalidArgumentError("--idle-minutes applies only together with --managed");
      }
      const managed = Boolean(options.managed);
      await runManagedDaemon({
        configStore: dependencies.configStore,
        env: dependencies.env,
        stderr: dependencies.stderr,
        daemonUrl: (this.optsWithGlobals() as { daemonUrl?: string }).daemonUrl,
        managed,
        idleMinutes: options.idleMinutes,
        autoOpenPairing: options.autoOpenPairing,
        requestTimeoutMs: options.requestTimeoutMs,
        uploadLimitBytes:
          typeof options.uploadLimitBytes === "string"
            ? parseUploadLimitBytes(options.uploadLimitBytes)
            : undefined,
        createDaemon: dependencies.createBridgeDaemon,
        onListening({ daemonUrl, uploadLimitBytes, idleGraceMs }) {
          syncInstalledSkillCopies(dependencies);
          write(dependencies.stdout, `Listening on ${daemonUrl}\n`);
          write(dependencies.stdout, `Upload limit: ${uploadLimitBytes} bytes\n`);
          if (idleGraceMs !== null) {
            write(
              dependencies.stdout,
              `Managed: exits ${formatDuration(idleGraceMs)} after the last client, request, or protected result leaves\n`
            );
          }
        }
      });
    });
}
