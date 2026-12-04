import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { validateDaemonStopNotice } from "@fvtt-world-cli/protocol";

import { STATE_DIRECTORY_MODE, writeFileAtomically } from "../config.js";

export const DAEMON_SHUTDOWN_FACT_FILENAME = "daemon-shutdown.json";

export interface DaemonShutdownFact {
  instanceId: string;
  reason: string;
  pid: number;
  at: string;
}

export type DaemonShutdownFactReading =
  | { status: "absent" }
  | { status: "present"; fact: DaemonShutdownFact }
  | { status: "corrupt"; path: string; message: string };

export function shutdownFactPath(stateDir: string) {
  return join(stateDir, DAEMON_SHUTDOWN_FACT_FILENAME);
}

export function writeDaemonShutdownFact(stateDir: string, fact: DaemonShutdownFact) {
  mkdirSync(stateDir, { recursive: true, mode: STATE_DIRECTORY_MODE });
  const target = shutdownFactPath(stateDir);
  writeFileAtomically(target, `${JSON.stringify(fact, null, 2)}\n`);
  return target;
}

function readFact(value: unknown): DaemonShutdownFact | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { instanceId, reason, pid, at } = value as Record<string, unknown>;
  return validateDaemonStopNotice({ instanceId, reason }).ok &&
    Number.isInteger(pid) &&
    typeof at === "string"
    ? { instanceId: instanceId as string, reason: reason as string, pid: pid as number, at }
    : null;
}

export function readDaemonShutdownFact(stateDir: string): DaemonShutdownFactReading {
  const path = shutdownFactPath(stateDir);
  if (!existsSync(path)) {
    return { status: "absent" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    return { status: "corrupt", path, message: error instanceof Error ? error.message : String(error) };
  }
  const fact = readFact(parsed);
  if (!fact) {
    return { status: "corrupt", path, message: "the shutdown record does not have the expected shape" };
  }
  return { status: "present", fact };
}
