export { createApprovalWait, readPendingApproval, type ApprovalWait } from "./approval-wait.js";
export { createBridgeDaemon } from "./bridge/daemon.js";
export { runBridgeDaemon } from "./bridge/serve.js";
export { requestControl } from "./client/control.js";
export { connectDaemonClient, sendCommand, type PersistentDaemonClient } from "./client/send-command.js";
export {
  createCliConfigStore,
  createEmptyConfig,
  getDefaultCliConfigPath,
  resolveBridgeServeConfig,
  resolveEffectiveIdleGraceMs,
  resolveEffectiveUploadLimitBytes,
  resolveRemoteCommandConfig,
  type CliConfigStore
} from "./config.js";
export { localErrorEnvelope, localSuccessEnvelope } from "./envelopes.js";
export { assessRecovery, ensureDaemon } from "./lifecycle/ensure.js";
export { readDaemonInfo, type DaemonInfo } from "./lifecycle/http-client.js";
export { probeDaemon } from "./lifecycle/probe.js";
export { readDaemonShutdownFact } from "./lifecycle/shutdown-fact.js";
export { createDetachedDaemonSpawner, type DaemonSpawner } from "./lifecycle/spawn.js";
export { stopDaemon, type StopDaemonResult } from "./lifecycle/stop.js";
export {
  DaemonTransportError,
  type CommandResponseEnvelope,
  type DaemonCloseInfo
} from "./transport-util.js";
