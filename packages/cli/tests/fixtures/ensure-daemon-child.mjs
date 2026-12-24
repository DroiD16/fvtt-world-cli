// Runs ensureDaemon in a separate process so that two concurrent starts race for real.
import { fileURLToPath } from "node:url";

import {
  connectDaemonClient,
  createCliConfigStore,
  createDetachedDaemonSpawner,
  ensureDaemon
} from "../../src/lib.ts";

const configPath = process.argv[2];
const binPath = fileURLToPath(new URL("../../bin/fvtt-world-cli.js", import.meta.url));

const result = await ensureDaemon({
  configStore: createCliConfigStore(configPath),
  spawn: createDetachedDaemonSpawner({
    command: process.execPath,
    args: [binPath, "bridge", "serve", "--managed", "--idle-minutes", "1"],
    env: { ...process.env, FVTT_WORLD_CLI_FORCE_SRC: "1" }
  }),
  startTimeoutMs: 40_000,
  lockWaitMs: 60_000
});
const client = await connectDaemonClient({
  daemonUrl: result.daemonUrl,
  deviceCredential: result.deviceCredential,
  timeoutMs: 10_000
});
const ping = await client.requestControl({ operation: "auth.status", timeoutMs: 10_000 });
await client.close();
process.stdout.write(
  `${JSON.stringify({ daemonUrl: result.daemonUrl, deviceCredential: result.deviceCredential, spawned: result.spawned, authorized: ping.ok })}\n`
);
