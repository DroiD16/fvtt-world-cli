import { dirname } from "node:path";
import { PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";
import {
  connectDaemonClient,
  createCliConfigStore,
  DaemonTransportError,
  ensureDaemon,
  readDaemonInfo,
  readDaemonShutdownFact,
  resolveRemoteCommandConfig,
  stopDaemon,
  type CliConfigStore,
  type DaemonInfo,
  type DaemonSpawner,
  type PersistentDaemonClient,
  type DaemonCloseInfo,
  type StopDaemonResult
} from "fvtt-world-cli/lib";
import { untilAborted } from "./abort.js";
import type { CallScope } from "./approval.js";

export interface McpConnection {
  start(): void;
  client(signal?: AbortSignal): Promise<PersistentDaemonClient>;
  info(scope: CallScope): Promise<DaemonInfo>;
  stop(scope: CallScope): Promise<StopDaemonResult>;
  close(): Promise<void>;
  readonly error: unknown;
}

function cancelled() {
  return new DaemonTransportError("DAEMON_UNAVAILABLE", "MCP call cancelled before dispatch", {
    delivery: "not_sent"
  });
}

export function createMcpConnection({
  spawn,
  configStore = createCliConfigStore(),
  env = process.env,
  daemonUrl,
  clientFactory = connectDaemonClient
}: {
  spawn: DaemonSpawner;
  configStore?: CliConfigStore;
  clientFactory?: typeof connectDaemonClient;
  env?: NodeJS.ProcessEnv;
  daemonUrl?: string;
}): McpConnection {
  let client: PersistentDaemonClient | null = null;
  let connecting: Promise<void> | null = null;
  let failure: unknown = null;
  let instanceId: string | null = null;
  let stopped = false;
  let closed = false;
  const shutdown = new AbortController();
  const stateDir = dirname(configStore.getConfigPath());
  const control = () =>
    resolveRemoteCommandConfig({ persistedConfig: configStore.readConfig(), env, flagDaemonUrl: daemonUrl });

  async function connect(recovery?: DaemonCloseInfo) {
    if (closed || stopped) return;
    try {
      if (recovery && instanceId) {
        const fact = readDaemonShutdownFact(stateDir);
        const notice =
          recovery.stop ??
          (fact.status === "present" && fact.fact.instanceId === instanceId ? fact.fact : null);
        if (notice && notice.reason !== "replacement") {
          stopped = true;
          throw new DaemonTransportError("DAEMON_UNAVAILABLE", "The daemon was intentionally stopped", {
            daemonStop: notice
          });
        }
        if (notice?.reason === "replacement") {
          const info = await readDaemonInfo(control());
          if (
            info.instanceId === instanceId ||
            info.protocolVersion !== PROTOCOL_VERSION ||
            info.state !== "running"
          ) {
            throw new DaemonTransportError(
              "DAEMON_VERSION_MISMATCH",
              "Restart this MCP connection after updating it to the daemon release",
              { actualVersion: info.protocolVersion, expectedVersion: PROTOCOL_VERSION }
            );
          }
        } else {
          await ensureDaemon({
            configStore,
            spawn,
            env: { ...env, ...(daemonUrl ? { FVTT_WORLD_CLI_DAEMON_URL: daemonUrl } : {}) },
            recovery: { lastKnownInstanceId: instanceId },
            signal: shutdown.signal
          });
        }
      } else {
        await ensureDaemon({
          configStore,
          spawn,
          env: { ...env, ...(daemonUrl ? { FVTT_WORLD_CLI_DAEMON_URL: daemonUrl } : {}) },
          signal: shutdown.signal
        });
      }
      if (closed) return;
      const options = control();
      const next = await clientFactory({ ...options, signal: shutdown.signal });
      let info: DaemonInfo;
      try {
        info = await readDaemonInfo(options);
      } catch (error) {
        await next.close();
        throw error;
      }
      if (closed) {
        await next.close();
        return;
      }
      instanceId = info.instanceId;
      client = next;
      failure = null;
      next.onClose((reason) => {
        if (client === next) client = null;
        if (!closed) schedule(reason);
      });
    } catch (error) {
      failure = error;
    }
  }

  function schedule(reason?: DaemonCloseInfo) {
    if (closed || stopped || connecting) return;
    connecting = connect(reason).finally(() => {
      connecting = null;
    });
  }

  async function started({ deadlineAt, signal }: CallScope) {
    if (connecting) {
      let timer: NodeJS.Timeout | undefined;
      const expired = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, Math.max(0, deadlineAt - Date.now()));
      });
      const work = Promise.race([connecting, expired]);
      await (signal ? untilAborted(work, signal) : work);
      clearTimeout(timer);
    }
    if (signal?.aborted) throw cancelled();
    if (connecting)
      throw new DaemonTransportError("DAEMON_UNAVAILABLE", "The local helper is still starting", {
        starting: true,
        delivery: "not_sent"
      });
  }

  return {
    start() {
      schedule();
    },
    async client(signal) {
      if (signal?.aborted) throw cancelled();
      if (connecting) {
        if (!signal) await connecting;
        else {
          await untilAborted(connecting, signal);
          if (signal.aborted) throw cancelled();
        }
      }
      if (!client)
        throw (
          failure ??
          new DaemonTransportError("DAEMON_UNAVAILABLE", "The local helper is not connected", {
            delivery: "not_sent"
          })
        );
      return client;
    },
    async info(scope) {
      await started(scope);
      return readDaemonInfo(control());
    },
    async stop(scope) {
      await started(scope);
      return stopDaemon({ ...control(), mode: "explicit" });
    },
    async close() {
      closed = true;
      shutdown.abort();
      await connecting;
      await client?.close();
      client = null;
    },
    get error() {
      return failure;
    }
  };
}
