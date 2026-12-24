import { dirname } from "node:path";
import { PROTOCOL_VERSION } from "@fvtt-world-cli/protocol";
import {
  clientMaxPayloadForConfig,
  connectDaemonClient,
  createCliConfigStore,
  DaemonTransportError,
  DAEMON_HTTP_TIMEOUT_MS,
  ensureDaemon,
  readDaemonInfo,
  readDaemonShutdownFact,
  resolveRemoteCommandConfig,
  selectClientDaemonUrl,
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
  client(scope?: CallScope): Promise<PersistentDaemonClient>;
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
  const address = selectClientDaemonUrl({
    persistedConfig: configStore.readConfig(),
    env,
    flagDaemonUrl: daemonUrl
  });
  let target: ReturnType<typeof resolveRemoteCommandConfig> | undefined;
  let shutdownAtConnect: ReturnType<typeof readDaemonShutdownFact> | undefined;
  const control = () =>
    target ??
    resolveRemoteCommandConfig({ persistedConfig: configStore.readConfig(), env, flagDaemonUrl: address });

  async function ensure(lastKnownInstanceId?: string) {
    const ready = await ensureDaemon({
      configStore,
      spawn,
      env: { ...env, FVTT_WORLD_CLI_DAEMON_URL: address },
      ...(lastKnownInstanceId ? { recovery: { lastKnownInstanceId, shutdownAtConnect } } : {}),
      signal: shutdown.signal
    });
    target = { daemonUrl: ready.daemonUrl, deviceCredential: ready.deviceCredential };
  }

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
          await ensure(instanceId);
        }
      } else {
        await ensure();
      }
      if (closed) return;
      const options = control();
      const previousStop = readDaemonShutdownFact(stateDir);
      const next = await clientFactory({
        ...options,
        ...clientMaxPayloadForConfig(configStore.readConfig()),
        signal: shutdown.signal
      });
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
      shutdownAtConnect = previousStop;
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
    async client(scope) {
      if (scope) await started(scope);
      else await connecting;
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
      const timeoutMs = Math.max(1, Math.min(DAEMON_HTTP_TIMEOUT_MS, scope.deadlineAt - Date.now()));
      const expectedInstanceId = instanceId;
      try {
        const info = await readDaemonInfo({
          ...control(),
          timeoutMs,
          ...(scope.signal ? { signal: scope.signal } : {})
        });
        if (expectedInstanceId && info.instanceId !== expectedInstanceId)
          throw new DaemonTransportError(
            "DAEMON_INSTANCE_CHANGED",
            "A different daemon answered the status request.",
            {
              instanceId: expectedInstanceId,
              currentInstanceId: info.instanceId
            }
          );
        return info;
      } catch (error) {
        if (scope.signal?.aborted) throw cancelled();
        throw error;
      }
    },
    async stop(scope) {
      await started(scope);
      return stopDaemon({ ...control(), mode: "explicit", expectedInstanceId: instanceId ?? undefined });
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
