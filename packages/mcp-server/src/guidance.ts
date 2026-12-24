import type { DaemonInfo } from "fvtt-world-cli/lib";
import { untilAborted } from "./abort.js";
import type { CallScope } from "./approval.js";
import type { McpConnection } from "./connection.js";

const BRIDGE_GUIDANCE_INFO_MS = 2000;

const PACKAGE_UPDATE =
  "On Foundry v13, keep the module at 2.0.0 and run npm install -g fvtt-world-cli@2.0.0. On v14, run npm install -g fvtt-world-cli@latest.";

export const USER_GUIDANCE = {
  starting: "The local helper is still starting, so nothing was sent. Retry the request in a moment.",
  unavailable:
    "The local helper could not start. Check the reported reason and daemon log, then restart the MCP connection in your app.",
  disconnected:
    "A Foundry world that was connected before reconnects by itself within a few seconds. If it stays disconnected, click Connect in the World CLI controls on the left or in Authorization. Once it is connected, repeat your request after checking the world and targets.",
  noWorld:
    "A Foundry world that was connected before reconnects by itself within a few seconds. If it stays disconnected, make sure fvtt-world-cli is installed through Foundry's package installer and enabled in your world, open the world as a GM, and click Connect in the World CLI controls or Authorization.",
  pairing:
    "Foundry is waiting for pairing approval. The approval page may already be open in your browser; if it did not open or you closed it, ask me to open it again. Approve only the request whose Foundry address is the one you use for Foundry and whose code matches the one Foundry shows.",
  pairingFailed:
    "The approval page could not be opened in your browser. Ask me to open it again. Pairing approval is completed by you on that page.",
  directories:
    "Local file access is off. Add --allow-dir followed by a folder path to the mcp serve launch arguments in your app, once per folder, or list the folders under fileSourceDirectories in the fvtt-world-cli configuration file. Then restart the MCP connection.",
  stopped:
    "The local helper was intentionally stopped. Restart the MCP connection in your app when you want to connect again.",
  mismatch: `The client, local helper, and Foundry module must use the same release. ${PACKAGE_UPDATE} Install the matching module in Foundry's package manager. Restart the MCP connection in your app, then click Connect in the open Foundry world. A running older client does not update itself.`,
  moduleOutdated:
    "The local helper refused the Foundry module because the module is from an older release. Update fvtt-world-cli in Foundry's package manager, then reload the Foundry world and click Connect if it does not connect by itself.",
  helperOutdated: `The local helper refused the Foundry module because the helper is from an older release. ${PACKAGE_UPDATE} Restart the MCP connection in your app, then click Connect in the open Foundry world.`
} as const;

function guidanceForRefusal(staleComponent: string) {
  if (staleComponent === "module") return USER_GUIDANCE.moduleOutdated;
  if (staleComponent === "cli-daemon") return USER_GUIDANCE.helperOutdated;
  return USER_GUIDANCE.mismatch;
}

export interface PendingPairings {
  pending?: Array<Record<string, unknown>>;
  lastPageOpen?: { opened?: boolean } | null;
}

export function guidanceForPairing({ pending, lastPageOpen }: PendingPairings) {
  if (!Array.isArray(pending) || !pending.length) return undefined;
  return lastPageOpen?.opened === false ? USER_GUIDANCE.pairingFailed : USER_GUIDANCE.pairing;
}

export function guidanceForBridge(bridge: DaemonInfo["bridge"]) {
  if (bridge.connected) return undefined;
  if (bridge.versionRefusal) return guidanceForRefusal(bridge.versionRefusal.staleComponent);
  return USER_GUIDANCE.noWorld;
}

async function readPendingPairings(connection: McpConnection, scope: CallScope) {
  const response = await (
    await connection.client(scope)
  ).requestControl({
    operation: "auth.pending",
    params: {},
    timeoutMs: Math.max(1, scope.deadlineAt - Date.now())
  });
  return response.ok ? (response.result as PendingPairings) : null;
}

export async function guidanceForFailure(
  connection: McpConnection,
  code: string,
  details?: Record<string, unknown>,
  signal?: AbortSignal
) {
  if (code === "BRIDGE_NOT_READY") {
    const scope = { deadlineAt: Date.now() + BRIDGE_GUIDANCE_INFO_MS, ...(signal ? { signal } : {}) };
    const reads = Promise.all([
      readPendingPairings(connection, scope).catch(() => null),
      connection.info(scope).catch(() => null)
    ]);
    const [pairings, info] = (signal ? await untilAborted(reads, signal) : await reads) ?? [null, null];
    if (info?.bridge.connected) return undefined;
    const guidance =
      (pairings ? guidanceForPairing(pairings) : undefined) ??
      (info ? guidanceForBridge(info.bridge) : undefined);
    if (guidance) return guidance;
  }
  return guidanceForError(code, details);
}

export function guidanceForError(code: string, details?: Record<string, unknown>) {
  if (details?.daemonStop) return USER_GUIDANCE.stopped;
  if (details?.starting) return USER_GUIDANCE.starting;
  if (code === "DAEMON_VERSION_MISMATCH" || code === "UNSUPPORTED_PROTOCOL_VERSION")
    return USER_GUIDANCE.mismatch;
  if (code === "BRIDGE_NOT_READY") return USER_GUIDANCE.noWorld;
  if (code === "BRIDGE_DISCONNECTED") return USER_GUIDANCE.disconnected;
  if (code === "PAIRING_OPEN_FAILED") return USER_GUIDANCE.pairingFailed;
  if (code.startsWith("DAEMON_")) return USER_GUIDANCE.unavailable;
  return undefined;
}
