export {
  createApprovalWait,
  readPendingApproval,
  type ApprovalOutcome,
  type ApprovalWait
} from "./approval-wait.js";
export { requestControl } from "./client/control.js";
export { commandRunWaitMs } from "./command-wait.js";
export { connectDaemonClient, type PersistentDaemonClient } from "./client/send-command.js";
export {
  clientMaxPayloadForConfig,
  createCliConfigStore,
  createEmptyConfig,
  getDefaultCliConfigPath,
  resolveRemoteCommandConfig,
  selectClientDaemonUrl,
  type CliConfigStore
} from "./config.js";
export { localErrorEnvelope, localSuccessEnvelope } from "./envelopes.js";
export { ensureDaemon } from "./lifecycle/ensure.js";
export { DAEMON_HTTP_TIMEOUT_MS, readDaemonInfo, type DaemonInfo } from "./lifecycle/http-client.js";
export { readDaemonShutdownFact } from "./lifecycle/shutdown-fact.js";
export { createDetachedDaemonSpawner, type DaemonSpawner } from "./lifecycle/spawn.js";
export { stopDaemon, type StopDaemonResult } from "./lifecycle/stop.js";
export {
  DaemonTransportError,
  type CommandResponseEnvelope,
  type DaemonCloseInfo
} from "./transport-util.js";
