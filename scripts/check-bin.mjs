#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cliDirectory = join(repositoryRoot, "packages", "cli");
const binPath = join(cliDirectory, "bin", "fvtt-world-cli.js");
const unusedDaemonUrl = "ws://127.0.0.1:1";

function run(label, command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  return { label, status: result.status, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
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
expect(
  { label: "the build produced dist/index.js", output: "" },
  existsSync(join(cliDirectory, "dist", "index.js")),
  "dist/index.js is missing, so dist mode would silently run from source"
);

const configHome = mkdtempSync(join(tmpdir(), "fvtt-bin-check-"));
const outsideDirectory = join(configHome, "outside");
mkdirSync(outsideDirectory);
symlinkSync(join(repositoryRoot, "node_modules"), join(outsideDirectory, "node_modules"), "dir");
try {
  for (const [mode, env] of [
    ["dist", {}],
    ["source", { FVTT_WORLD_CLI_FORCE_SRC: "1" }]
  ]) {
    const environment = {
      ...process.env,
      FVTT_WORLD_CLI_FORCE_SRC: undefined,
      ...env,
      HOME: configHome,
      USERPROFILE: configHome,
      XDG_CONFIG_HOME: configHome
    };
    const help = run(`bin --help in ${mode} mode`, process.execPath, [binPath, "--help"], {
      env: environment
    });
    expect(help, help.status === 0 && help.output.includes("Usage: fvtt-world-cli"), "help did not render");

    const status = run(
      `bin bridge status --json in ${mode} mode without a daemon`,
      process.execPath,
      [binPath, "--daemon-url", unusedDaemonUrl, "bridge", "status", "--json"],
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

    const mcp = run(
      `bin mcp serve in ${mode} mode outside the repository exits cleanly when stdin closes`,
      process.execPath,
      [binPath, "--daemon-url", unusedDaemonUrl, "mcp", "serve"],
      { cwd: outsideDirectory, env: environment, input: "", timeout: 30_000 }
    );
    expect(mcp, mcp.status === 0 && mcp.output === "", "expected exit 0 with no output");
  }
} finally {
  rmSync(configHome, { recursive: true, force: true });
}

process.stdout.write("Bin checks passed.\n");
