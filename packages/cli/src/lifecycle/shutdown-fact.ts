import { randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { DAEMON_STOP_REASONS } from "@fvtt-world-cli/protocol";

export const DAEMON_SHUTDOWN_FACT_FILENAME = "daemon-shutdown.json";

const FACT_FILE_MODE = 0o600;
const STATE_DIRECTORY_MODE = 0o700;
const INSTANCE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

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
  const temporary = join(stateDir, `.${DAEMON_SHUTDOWN_FACT_FILENAME}-${process.pid}-${randomUUID()}.tmp`);
  writeFileSync(temporary, `${JSON.stringify(fact, null, 2)}\n`, { encoding: "utf8", mode: FACT_FILE_MODE });
  chmodSync(temporary, FACT_FILE_MODE);
  renameSync(temporary, target);
  return target;
}

function isFact(value: unknown): value is DaemonShutdownFact {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.instanceId === "string" &&
    INSTANCE_ID_PATTERN.test(candidate.instanceId) &&
    typeof candidate.reason === "string" &&
    DAEMON_STOP_REASONS.includes(candidate.reason) &&
    typeof candidate.pid === "number" &&
    Number.isInteger(candidate.pid) &&
    typeof candidate.at === "string" &&
    Object.keys(candidate).length === 4
  );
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
  if (!isFact(parsed)) {
    return { status: "corrupt", path, message: "the shutdown record does not have the expected shape" };
  }
  return { status: "present", fact: parsed };
}
