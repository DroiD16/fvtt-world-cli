import { execFileSync, spawn } from "node:child_process";

import {
  COMMAND_NAMES,
  MODULE_ID,
  POLICY_BEHAVIORS,
  POLICY_EXEMPT_COMMANDS,
  defaultProfile
} from "../packages/protocol/src/index.js";

export const POLICY_SETTING_KEY = "commandPolicy";

export const POLICY_STORAGE_VERSION = 1;

const GM_CONTROL_TIMEOUT_MS = 30_000;
const GM_CLIENT_READY_WAIT_MS = 240_000;
const GM_CLIENT_STOP_WAIT_MS = 10_000;

export const APPROVAL_WINDOW_SCRIPT = `
const root = document.querySelector(".fvtt-world-cli-approval-window");
const button = root ? root.querySelector('button[data-action="allow"]') : null;
if (!button) return null;
const name = root.querySelector(".fvtt-world-cli-approval-command-name");
return {
  approvalId: button.dataset.approvalId || null,
  command: name ? name.textContent.trim() : null,
  executing: button.disabled === true
};
`;

export const APPROVAL_REQUEST_SCRIPT = `
const root = document.querySelector(".fvtt-world-cli-approval-window");
const button = root ? root.querySelector('button[data-action="allow"]') : null;
if (!button) return null;
const name = root.querySelector(".fvtt-world-cli-approval-command-name");
const params = root.querySelector(".fvtt-world-cli-approval-params .fvtt-world-cli-approval-json code");
return {
  approvalId: button.dataset.approvalId || null,
  command: name ? name.textContent.trim() : null,
  executing: button.disabled === true,
  params: params ? params.textContent : null
};
`;

export function approvalRequestMatches(view, expected) {
  if (!view?.approvalId || view.executing || view.command !== expected.command) return false;
  if (expected.approvalId !== undefined && view.approvalId !== expected.approvalId) return false;
  if (expected.params === undefined) return true;
  let params;
  try {
    params = JSON.parse(view.params);
  } catch {
    return false;
  }
  return Object.entries(expected.params).every(
    ([key, value]) => JSON.stringify(params?.[key]) === JSON.stringify(value)
  );
}

export function approvalClickScript(action, approvalId) {
  return `
const root = document.querySelector(".fvtt-world-cli-approval-window");
const buttons = root ? Array.from(root.querySelectorAll('button[data-action="${action}"]')) : [];
const button = buttons.find((entry) => entry.dataset.approvalId === ${JSON.stringify(approvalId)});
if (!button || button.disabled) return false;
button.click();
return true;
`;
}

export function moduleSettingReadScript(key) {
  return `return globalThis.game.settings.get(${JSON.stringify(MODULE_ID)}, ${JSON.stringify(key)}) ?? null;`;
}

export function moduleSettingWriteScript(key, value) {
  return `await globalThis.game.settings.set(${JSON.stringify(MODULE_ID)}, ${JSON.stringify(key)}, ${JSON.stringify(value)});
return true;`;
}

function storedOverrides(policy) {
  const valid =
    typeof policy === "object" &&
    policy !== null &&
    policy.version === POLICY_STORAGE_VERSION &&
    typeof policy.overrides === "object" &&
    policy.overrides !== null &&
    !Array.isArray(policy.overrides);
  return valid ? policy.overrides : {};
}

export function overlayPolicy(storedPolicy, overrides) {
  return { version: POLICY_STORAGE_VERSION, overrides: { ...storedOverrides(storedPolicy), ...overrides } };
}

export function policyBehavior(policy, command) {
  if (POLICY_EXEMPT_COMMANDS.includes(command)) return "allow";
  const behavior = storedOverrides(policy)[command];
  if (COMMAND_NAMES.includes(command) && POLICY_BEHAVIORS.includes(behavior)) return behavior;
  const profile = defaultProfile(command);
  return profile !== undefined && POLICY_BEHAVIORS.includes(profile) ? profile : "deny";
}

export function sourceRevision(cwd) {
  const git = (args) => {
    try {
      return execFileSync("git", args, { cwd, encoding: "utf8" }).trimEnd();
    } catch {
      return null;
    }
  };
  return {
    gitRevision: git(["rev-parse", "HEAD"]),
    gitStatus: git(["status", "--porcelain"])?.split("\n").filter(Boolean) ?? null
  };
}

export function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function evaluateInGmPage(gmControlUrl, script) {
  let response;
  try {
    response = await fetch(gmControlUrl, {
      method: "POST",
      headers: { "content-type": "application/json", connection: "close" },
      body: JSON.stringify({ script }),
      signal: AbortSignal.timeout(GM_CONTROL_TIMEOUT_MS)
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : null;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new Error(
        `GM control endpoint did not answer within ${GM_CONTROL_TIMEOUT_MS}ms; the GM page may be busy, reloading, or gone`
      );
    }
    throw error;
  }

  if (!response.ok) {
    throw new Error(`GM control endpoint answered HTTP ${response.status}`);
  }

  const body = await response.json();
  if (body?.ok !== true) {
    throw new Error(`GM control evaluation failed: ${body?.error || "no reason reported"}`);
  }

  return body.value ?? null;
}

let gmClient = null;

export function killGmClientGroup(signal) {
  if (!gmClient) {
    return;
  }
  try {
    process.kill(-gmClient.child.pid, signal);
  } catch {
    return;
  }
}

export function installGmClientSignalTeardown() {
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      killGmClientGroup("SIGKILL");
      process.kill(process.pid, signal);
    });
  }
}

export function gmClientOutput() {
  return gmClient?.output.slice(-2000) ?? null;
}

export async function launchGmClient(commandLine, cwd) {
  process.on("exit", () => killGmClientGroup("SIGKILL"));
  const child = spawn("bash", ["-c", commandLine], {
    cwd,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  const exited = new Promise((resolve) => child.on("exit", resolve));
  gmClient = { child, exited, output: "" };
  const state = gmClient;

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  const controlUrl = await new Promise((resolveUrl, rejectUrl) => {
    const timer = setTimeout(
      () =>
        rejectUrl(
          new Error(
            `the GM client announced no "control channel: <url>" line within ${GM_CLIENT_READY_WAIT_MS}ms; its output so far:\n${state.output.slice(-2000)}`
          )
        ),
      GM_CLIENT_READY_WAIT_MS
    );
    const inspect = (chunk) => {
      state.output += chunk;
      const match = state.output.match(/control channel: (\S+)/);
      if (match) {
        clearTimeout(timer);
        resolveUrl(match[1]);
      }
    };
    child.stdout.on("data", inspect);
    child.stderr.on("data", inspect);
    child.on("exit", (code) => {
      clearTimeout(timer);
      rejectUrl(
        new Error(
          `the GM client exited with code ${code} before announcing a control channel; its output:\n${state.output.slice(-2000)}`
        )
      );
    });
  });

  return { controlUrl };
}

export async function stopGmClient() {
  if (!gmClient) {
    return;
  }
  const { child, exited } = gmClient;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    gmClient = null;
    return;
  }
  await Promise.race([exited, delayMs(GM_CLIENT_STOP_WAIT_MS)]);
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    gmClient = null;
    return;
  }
  gmClient = null;
}
