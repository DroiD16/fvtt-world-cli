// A long-lived daemon client for process tests: it ensures the daemon, keeps an authenticated
// socket open and runs one control request per "status" line on stdin until stdin closes or it
// is killed.
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import {
  connectDaemonClient,
  createCliConfigStore,
  createDetachedDaemonSpawner,
  ensureDaemon,
  readDaemonInfo
} from "../../src/lib.ts";

const configPath = process.argv[2];
const binPath = fileURLToPath(new URL("../../bin/fvtt-world-cli.js", import.meta.url));

const emit = (payload) => process.stdout.write(`${JSON.stringify(payload)}\n`);

const result = await ensureDaemon({
  configStore: createCliConfigStore(configPath),
  spawn: createDetachedDaemonSpawner({
    command: process.execPath,
    args: [binPath, "bridge", "serve", "--managed"],
    env: { ...process.env, FVTT_WORLD_CLI_FORCE_SRC: "1" }
  }),
  startTimeoutMs: 40_000,
  lockWaitMs: 60_000
});
const control = { daemonUrl: result.daemonUrl, deviceCredential: result.deviceCredential };
const client = await connectDaemonClient({ ...control, timeoutMs: 10_000 });
const info = await readDaemonInfo(control);
client.onClose((closeInfo) => emit({ event: "closed", stop: closeInfo.stop ?? null }));
emit({
  event: "ready",
  spawned: result.spawned,
  daemonUrl: result.daemonUrl,
  deviceCredential: result.deviceCredential,
  pid: info.pid,
  instanceId: info.instanceId
});

const lines = createInterface({ input: process.stdin });
lines.on("line", async (line) => {
  if (line !== "status") return;
  const response = await client
    .requestControl({ operation: "auth.status", timeoutMs: 10_000 })
    .catch((error) => ({ ok: false, error: { code: error?.code ?? null } }));
  emit({ event: "status", ok: response.ok === true, code: response.error?.code ?? null });
});
lines.on("close", async () => {
  await client.close();
  process.exit(0);
});
