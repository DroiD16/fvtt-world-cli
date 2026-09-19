import {
  DaemonTransportError,
  connectDaemonClient,
  createApprovalWait,
  createBridgeDaemon,
  ensureDaemon,
  probeDaemon,
  readDaemonInfo,
  requestControl,
  stopDaemon,
  type DaemonInfo,
  type EnsureDaemonResult,
  type StopDaemonResult
} from "fvtt-world-cli/lib";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const stateDir = mkdtempSync(join(tmpdir(), "fvtt-lib-consumer-"));
try {
  const absent = await probeDaemon({ daemonUrl: "ws://127.0.0.1:1", deviceCredential: "x" });
  if (absent.status !== "absent") throw new Error(`expected an absent daemon, got ${absent.status}`);

  const daemon = createBridgeDaemon({ daemonUrl: "ws://127.0.0.1:0", managed: true, stateDir });
  await daemon.start();
  const control = { daemonUrl: daemon.daemonUrl, deviceCredential: daemon.config.deviceCredential };
  const info: DaemonInfo = await readDaemonInfo(control);
  const status = await requestControl({ ...control, operation: "auth.status" });
  const client = await connectDaemonClient(control);
  const stopped: StopDaemonResult = await stopDaemon(control);
  const closeReason = client.closeInfo?.stop?.reason ?? null;

  const checks = {
    managed: info.managed === true,
    instance: stopped.instanceId === info.instanceId,
    controlOk: status.ok === true,
    closeReason: closeReason === "explicit",
    approvalWait: typeof createApprovalWait === "function",
    ensureDaemon: typeof ensureDaemon === "function",
    errorClass: new DaemonTransportError("X", "y") instanceof Error
  };
  const typeOnly: EnsureDaemonResult | null = null;
  void typeOnly;
  const failed = Object.entries(checks).filter(([, ok]) => !ok);
  if (failed.length > 0) {
    throw new Error(`lib consumer checks failed: ${failed.map(([name]) => name).join(", ")}`);
  }
  process.stdout.write(`lib consumer checks passed: ${Object.keys(checks).join(", ")}\n`);
} finally {
  rmSync(stateDir, { recursive: true, force: true });
}
