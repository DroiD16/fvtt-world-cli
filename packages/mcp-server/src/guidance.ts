export const USER_GUIDANCE = {
  starting: "The local helper is still starting, so nothing was sent. Retry the request in a moment.",
  unavailable:
    "The local helper could not start. Check the reported reason and daemon log, then restart the MCP connection in your app.",
  disconnected:
    "Open your Foundry tab and click Connect in the World CLI controls on the left or in Authorization. Then repeat your request after checking the world and targets.",
  noWorld:
    "Make sure fvtt-world-cli is installed through Foundry's package installer and enabled in your world. Open the world as a GM and click Connect in the World CLI controls or Authorization.",
  pairing:
    "Foundry is waiting for pairing approval. The local helper may have tried to open the approval page in your browser. If the page did not open or you closed it, ask me to open it again, then approve the expected world and GM there.",
  pairingFailed:
    "The approval page could not be opened in your browser. Ask me to try pairing_open again. Pairing approval is completed by you on that page.",
  directories:
    "Choose allowed folders in the extension settings and restart its MCP connection. If your app has no folder picker, add --allow-dir followed by the folder path to its server launch arguments, then restart the connection.",
  stopped:
    "The local helper was intentionally stopped. Restart the MCP connection in your app when you want to connect again.",
  mismatch:
    "The client, local helper, and Foundry module must use the same release. Update the Foundry module in Foundry's package manager and update the MCP extension or npm server in your app. Restart the MCP connection, then click Connect in the open Foundry world. A running older client does not update itself."
} as const;

export function guidanceForError(code: string, details?: Record<string, unknown>) {
  if (details?.daemonStop) return USER_GUIDANCE.stopped;
  if (details?.starting) return USER_GUIDANCE.starting;
  if (code === "DAEMON_VERSION_MISMATCH" || code === "UNSUPPORTED_PROTOCOL_VERSION")
    return USER_GUIDANCE.mismatch;
  if (code === "BRIDGE_NOT_READY" || code === "BRIDGE_DISCONNECTED") return USER_GUIDANCE.disconnected;
  if (code === "PAIRING_OPEN_FAILED") return USER_GUIDANCE.pairingFailed;
  if (code.startsWith("DAEMON_")) return USER_GUIDANCE.unavailable;
  return undefined;
}
