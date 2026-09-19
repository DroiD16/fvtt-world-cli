#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const consumerDirectory = join(repositoryRoot, "scripts", "fixtures", "lib-consumer");
const binPath = join(repositoryRoot, "packages", "cli", "bin", "fvtt-world-cli.js");
const tsc = join(repositoryRoot, "node_modules", "typescript", "bin", "tsc");
const unusedPort = 1;

function run(label, command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  return { label, status: result.status, output };
}

function expect(step, condition, detail) {
  if (condition) {
    process.stdout.write(`ok   ${step.label}\n`);
    return;
  }
  process.stderr.write(`FAIL ${step.label}: ${detail}\n${step.output}\n`);
  process.exit(1);
}

const build = run("build the CLI package", "npm", ["run", "build", "-w", "packages/cli"], {
  cwd: repositoryRoot
});
expect(build, build.status === 0, "build failed");

const typecheck = run(
  "typecheck a consumer of fvtt-world-cli/lib against the built declarations",
  process.execPath,
  [tsc, "--project", join(consumerDirectory, "tsconfig.json")]
);
expect(typecheck, typecheck.status === 0, "tsc reported errors");

const consumer = run("run the consumer against the built lib bundle", process.execPath, [
  "--experimental-strip-types",
  "--no-warnings",
  join(consumerDirectory, "check.ts")
]);
expect(
  consumer,
  consumer.status === 0 && consumer.output.includes("lib consumer checks passed"),
  "consumer run failed"
);

const configHome = mkdtempSync(join(tmpdir(), "fvtt-bin-check-"));
try {
  for (const [mode, env] of [
    ["dist", {}],
    ["source", { FVTT_WORLD_CLI_FORCE_SRC: "1" }]
  ]) {
    const environment = { ...process.env, ...env, XDG_CONFIG_HOME: configHome };
    const help = run(`bin --help in ${mode} mode`, process.execPath, [binPath, "--help"], {
      env: environment
    });
    expect(help, help.status === 0 && help.output.includes("Usage: fvtt-world-cli"), "help did not render");

    const status = run(
      `bin bridge status --json in ${mode} mode without a daemon`,
      process.execPath,
      [binPath, "--daemon-url", `ws://127.0.0.1:${unusedPort}`, "bridge", "status", "--json"],
      { env: environment }
    );
    let envelope = null;
    try {
      envelope = JSON.parse(status.output);
    } catch {
      envelope = null;
    }
    expect(
      status,
      status.status === 3 && envelope?.ok === false && envelope?.error?.code === "DAEMON_UNAVAILABLE",
      "expected exit 3 with a DAEMON_UNAVAILABLE envelope"
    );
  }
} finally {
  rmSync(configHome, { recursive: true, force: true });
}

process.stdout.write("Library consumer and bin checks passed.\n");
