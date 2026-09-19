export {
  APPROVAL_AWAIT_CLIENT_TIMEOUT_FLOOR_MS,
  APPROVAL_EMPTY_POLL_DELAY_MS,
  APPROVAL_RETRY_BASE_DELAY_MS,
  APPROVAL_RETRY_MARGIN_MS,
  APPROVAL_RETRY_MAX_DELAY_MS,
  createApprovalWait,
  readPendingApproval,
  type ApprovalPollOptions,
  type ApprovalPollResult,
  type ApprovalSendRequest,
  type ApprovalWait,
  type ApprovalWaitCoreOptions,
  type PendingApproval
} from "./approval-wait.js";
export {
  BridgeDaemon,
  createBridgeDaemon,
  createDaemonLogger,
  type BridgeDaemonOptions,
  type DaemonShutdownDecision,
  type DaemonShutdownMode,
  type DaemonStopReason,
  type DaemonStopSummary
} from "./bridge/daemon.js";
export { DEFAULT_CLIENT_TIMEOUT_MS, DEFAULT_REQUEST_TIMEOUT_MS } from "./bridge/session-store.js";
export { requestControl, type RequestControlOptions } from "./client/control.js";
export {
  connectDaemonClient,
  sendCommand,
  type PersistentDaemonClient,
  type SendCommandOptions
} from "./client/send-command.js";
export {
  CONFIG_VERSION,
  CliConfigError,
  PersistedCliConfigSchema,
  createCliConfigStore,
  createEmptyConfig,
  getDefaultCliConfigPath,
  mergePersistedCliConfig,
  parseUploadLimitBytes,
  resolveBridgeServeConfig,
  resolveEffectiveIdleGraceMs,
  resolveEffectiveUploadLimitBytes,
  resolveRemoteCommandConfig,
  type CliConfigStore,
  type PersistedCliConfig,
  type PersistedCliConfigV3,
  type ResolvedBridgeServeConfig,
  type ResolvedRemoteCommandConfig
} from "./config.js";
export { localErrorEnvelope, localSuccessEnvelope, toTransportErrorEnvelope } from "./envelopes.js";
export { abortableSleep, createDeadline, type Deadline } from "./lifecycle/deadline.js";
export {
  DAEMON_LOG_RELATIVE_PATH,
  DAEMON_START_TIMEOUT_MS,
  assessRecovery,
  ensureDaemon,
  type DaemonRecoveryContext,
  type EnsureDaemonOptions,
  type EnsureDaemonResult,
  type LifecycleLogger
} from "./lifecycle/ensure.js";
export {
  DAEMON_HTTP_TIMEOUT_MS,
  daemonControlBaseUrl,
  readDaemonInfo,
  requestDaemonShutdown,
  type DaemonControlOptions,
  type DaemonInfo,
  type DaemonShutdownAccepted
} from "./lifecycle/http-client.js";
export {
  DAEMON_LOCK_FILENAME,
  DAEMON_LOCK_STALE_MS,
  DAEMON_LOCK_WAIT_MS,
  acquireDaemonLock,
  daemonLockPath,
  type DaemonLockHandle,
  type DaemonLockOptions
} from "./lifecycle/lock.js";
export {
  DAEMON_PROBE_TIMEOUT_MS,
  probeDaemon,
  type DaemonProbe,
  type DaemonProbeOptions
} from "./lifecycle/probe.js";
export {
  DAEMON_SHUTDOWN_FACT_FILENAME,
  readDaemonShutdownFact,
  shutdownFactPath,
  writeDaemonShutdownFact,
  type DaemonShutdownFact,
  type DaemonShutdownFactReading
} from "./lifecycle/shutdown-fact.js";
export {
  DAEMON_LOG_MAX_BYTES,
  createDetachedDaemonSpawner,
  type DaemonSpawnContext,
  type DaemonSpawner,
  type DetachedDaemonSpawnerOptions
} from "./lifecycle/spawn.js";
export { inspectDaemon, type DaemonInspection } from "./lifecycle/status.js";
export {
  DAEMON_STOP_TIMEOUT_MS,
  isDaemonAbsent,
  stopDaemon,
  waitForDaemonToLeave,
  type DaemonLeaveOutcome,
  type StopDaemonOptions,
  type StopDaemonResult
} from "./lifecycle/stop.js";
export {
  DaemonTransportError,
  readDaemonCloseInfo,
  type CommandResponseEnvelope,
  type DaemonCloseInfo,
  type DaemonStopNotice,
  type ProtocolErrorShape
} from "./transport-util.js";
export { resolveCliVersion } from "./version.js";
