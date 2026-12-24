import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Writable } from "node:stream";
import { runInNewContext } from "node:vm";

import { ERROR_CODES, MESSAGE_TYPES, PROTOCOL_VERSION, createClientHello } from "@fvtt-world-cli/protocol";
import pino from "pino";
import { afterEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";

import type { BrowserOpenOutcome, BrowserOpener } from "../src/bridge/browser-opener.js";
import { createBridgeDaemon } from "../src/bridge/daemon.js";
import {
  PAIRING_ATTEMPT_LIMIT,
  PAIRING_VERSION_HEADER,
  createPairingPage
} from "../src/bridge/pairing-page.js";
import { createCliConfigStore, createEmptyConfig } from "../src/config.js";
import { recordSkillInstalls } from "../src/skill.js";
import { createInMemoryConfigStore, runCommandWithBaseArgs } from "./helpers/cli-harness.js";
import {
  HARNESS_CLIENT_ID,
  addPairing,
  closeEvent,
  connectCli,
  freePort,
  next,
  open
} from "./helpers/daemon-harness.js";

const SECOND_CLIENT_ID = "b2b2b2b2c3c3d4d4e5e5f6f6a7a7b8b8";
const FOUNDRY_ORIGIN = "http://localhost:30000";

const daemons: Array<{ stop(): Promise<void> }> = [];
const sockets: WebSocket[] = [];
const directories: string[] = [];

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.terminate();
  for (const daemon of daemons.splice(0)) await daemon.stop();
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

function captureLogs() {
  let text = "";
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      text += chunk.toString();
      callback();
    }
  });
  return { logger: pino({ level: "trace" }, stream), read: () => text };
}

function recordingOpener(outcome: BrowserOpenOutcome = { opened: true }) {
  const urls: string[] = [];
  const opener = vi.fn<BrowserOpener>(async (url) => {
    urls.push(url);
    return outcome;
  });
  return { opener, urls };
}

async function startDaemon({
  config = createEmptyConfig(),
  configStore,
  openBrowser,
  pairingAutoOpen,
  logger = pino({ level: "silent" })
}: {
  config?: ReturnType<typeof createEmptyConfig>;
  configStore?: ReturnType<typeof createCliConfigStore>;
  openBrowser?: BrowserOpener;
  pairingAutoOpen?: boolean;
  logger?: pino.Logger;
} = {}) {
  const daemon = createBridgeDaemon({
    daemonUrl: `ws://127.0.0.1:${await freePort()}`,
    ...(configStore ? { configStore } : { config }),
    logger,
    ...(openBrowser ? { openBrowser } : {}),
    ...(pairingAutoOpen === undefined ? {} : { pairingAutoOpen })
  });
  daemons.push(daemon);
  await daemon.start();
  return daemon;
}

async function control(socket: WebSocket, operation: string, params: Record<string, unknown> = {}) {
  const response = next(socket);
  socket.send(
    JSON.stringify({
      protocolVersion: PROTOCOL_VERSION,
      type: MESSAGE_TYPES.DAEMON_REQUEST,
      id: `control-${operation}`,
      operation,
      params
    })
  );
  return await response;
}

async function cli(daemon: ReturnType<typeof createBridgeDaemon>) {
  return await connectCli(daemon, daemon.config.deviceCredential, sockets);
}

async function requestPairing(
  daemon: ReturnType<typeof createBridgeDaemon>,
  {
    clientId = HARNESS_CLIENT_ID,
    label = "Zen Browser",
    worldTitle = "World",
    userName = "GM"
  }: { clientId?: string; label?: string; worldTitle?: string; userName?: string } = {}
) {
  const browser = await open(daemon.daemonUrl, FOUNDRY_ORIGIN);
  sockets.push(browser);
  const pending = next(browser);
  browser.send(
    JSON.stringify({
      protocolVersion: PROTOCOL_VERSION,
      type: MESSAGE_TYPES.PAIRING_REQUEST,
      identity: {
        moduleId: "fvtt-world-cli",
        moduleVersion: "1.0.0",
        world: { id: "world-1", title: worldTitle },
        user: { id: "gm-1", name: userName, isGM: true },
        client: { id: clientId, label }
      }
    })
  );
  return { browser, pending: await pending };
}

async function openedToken(daemon: ReturnType<typeof createBridgeDaemon>) {
  const socket = await cli(daemon);
  expect(await control(socket, "auth.open")).toMatchObject({ ok: true });
  return daemon.config.pairingConsoleToken!;
}

function page(
  daemon: ReturnType<typeof createBridgeDaemon>,
  path: string,
  {
    method = "GET",
    headers = {},
    body,
    bodySent,
    version = PROTOCOL_VERSION
  }: {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
    bodySent?: Promise<unknown>;
    version?: string | null;
  } = {}
) {
  const { port } = new URL(daemon.daemonUrl);
  const payload = body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
  return new Promise<{ status: number; headers: Record<string, unknown>; text: string; json: any }>(
    (resolve, reject) => {
      const request = httpRequest(
        {
          host: "127.0.0.1",
          port: Number(port),
          path,
          method,
          headers: {
            host: `127.0.0.1:${port}`,
            ...(version === null ? {} : { [PAIRING_VERSION_HEADER]: version }),
            ...(payload === undefined ? {} : { "content-type": "application/json" }),
            ...headers
          }
        },
        (response) => {
          let text = "";
          response.on("data", (chunk) => {
            text += chunk;
          });
          response.on("end", () => {
            let json: any;
            try {
              json = JSON.parse(text);
            } catch {
              json = undefined;
            }
            resolve({ status: response.statusCode ?? 0, headers: response.headers, text, json });
          });
        }
      );
      request.on("error", reject);
      if (bodySent === undefined) request.end(payload);
      else {
        request.flushHeaders();
        void bodySent.then(() => request.end(payload));
      }
    }
  );
}

function pendingEntry(overrides: Record<string, unknown> = {}) {
  return {
    code: "ABCDEFGH",
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    origin: FOUNDRY_ORIGIN,
    worldId: "world-1",
    worldTitle: "World",
    userId: "gm-1",
    userName: "GM",
    clientId: HARNESS_CLIENT_ID,
    label: "Zen Browser",
    moduleVersion: "1.0.0",
    originPaired: true,
    replaces: null,
    ...overrides
  };
}

type FakeElement = {
  tag: string;
  textContent: string;
  className: string;
  type: string;
  children: FakeElement[];
  listeners: Record<string, () => void>;
  append(...nodes: FakeElement[]): void;
  replaceChildren(...nodes: FakeElement[]): void;
  addEventListener(type: string, listener: () => void): void;
  click(): void;
};

function fakeElement(tag: string): FakeElement {
  const element: FakeElement = {
    tag,
    textContent: "",
    className: "",
    type: "",
    children: [],
    listeners: {},
    append: (...nodes) => element.children.push(...nodes),
    replaceChildren: (...nodes) => {
      element.children = nodes;
    },
    addEventListener: (type, listener) => {
      element.listeners[type] = listener;
    },
    click: () => element.listeners.click?.()
  };
  for (const property of ["innerHTML", "outerHTML", "insertAdjacentHTML"])
    Object.defineProperty(element, property, {
      get: () => {
        throw new Error(`the page used ${property}`);
      },
      set: () => {
        throw new Error(`the page used ${property}`);
      }
    });
  return element;
}

function runPageScript(
  script: string,
  answer: (
    path: string,
    init?: { method?: string; headers?: Record<string, string> }
  ) => { status: number; body: unknown }
) {
  const list = fakeElement("div");
  const status = fakeElement("p");
  const created: string[] = [];
  const walk = (element: FakeElement): FakeElement[] => [element, ...element.children.flatMap(walk)];
  let polls: Array<() => Promise<unknown>> = [];
  const run = {
    list,
    status,
    created,
    texts: () => walk(list).map((element) => element.textContent),
    classNames: () =>
      walk(list)
        .slice(1)
        .map((element) => element.className),
    buttons: () => walk(list).filter((element) => element.tag === "button"),
    poll: async () => {
      await polls.at(-1)?.();
    }
  };
  runInNewContext(script, {
    location: { pathname: "/pair/page-token" },
    document: {
      getElementById: (id: string) => ({ requests: list, status })[id],
      createElement: (tag: string) => {
        created.push(tag);
        return fakeElement(tag);
      }
    },
    fetch: async (path: string, init?: { method?: string; headers?: Record<string, string> }) => {
      const { status: code, body } = answer(path, init);
      return { status: code, ok: code < 400, json: async () => body };
    },
    setTimeout: (callback: () => Promise<unknown>) => {
      polls = [callback];
      return 0;
    }
  });
  return run;
}

describe("pairing page routes", () => {
  it("serves a self-contained page whose inline code matches its content security policy", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);

    const response = await page(daemon, `/pair/${token}`);

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("text/html; charset=utf-8");
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["referrer-policy"]).toBe("no-referrer");
    expect(response.headers["x-frame-options"]).toBe("DENY");
    const csp = String(response.headers["content-security-policy"]);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("unsafe-inline");
    const script = /<script>([\s\S]*)<\/script>/.exec(response.text)![1];
    const style = /<style>([\s\S]*)<\/style>/.exec(response.text)![1];
    const hash = (source: string) => `'sha256-${createHash("sha256").update(source).digest("base64")}'`;
    expect(csp).toContain(`script-src ${hash(script)}`);
    expect(csp).toContain(`style-src ${hash(style)}`);
    expect(response.text).not.toMatch(/\b(src|href)=/);
    expect(script).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/);
    expect(response.text).not.toContain(token);
  });

  it("answers every path under a wrong or missing token with the same not-found response", async () => {
    const fresh = await startDaemon();
    const beforeToken = await page(fresh, "/pair/anything");
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const wrong = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`;

    const responses = [
      beforeToken,
      await page(daemon, `/pair/${wrong}`),
      await page(daemon, `/pair/${wrong}/api/pending`),
      await page(daemon, `/pair/${wrong}/api/approve`, { method: "POST", body: { code: "ABCDEFGH" } }),
      await page(daemon, `/pair/${wrong}/api/deny`, { method: "DELETE" }),
      await page(daemon, `/pair/${wrong}/elsewhere`),
      await page(daemon, "/pair/"),
      await page(daemon, `/pair/${token}/`),
      await page(daemon, `/pair/${token}/api/unknown`)
    ];
    for (const response of responses) {
      expect({ status: response.status, text: response.text }).toEqual({
        status: 404,
        text: beforeToken.text
      });
    }
    expect(beforeToken.json.error).toMatchObject({ code: ERROR_CODES.INVALID_MESSAGE });
  });

  it("refuses page API calls without the serving protocol version after the token check", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const { pending } = await requestPairing(daemon);
    const wrongToken = await page(daemon, "/pair/not-the-token/api/pending");

    for (const version of [null, "0.0.1"]) {
      for (const [path, init] of [
        [`/pair/${token}/api/pending`, {}],
        [`/pair/${token}/api/approve`, { method: "POST", body: { code: pending.code } }]
      ] as const) {
        const response = await page(daemon, path, { ...init, version });
        expect(response.status, `${path} ${version}`).toBe(409);
        expect(response.json.error).toMatchObject({
          code: ERROR_CODES.UNSUPPORTED_PROTOCOL_VERSION,
          details: { expectedVersion: PROTOCOL_VERSION, actualVersion: version }
        });
        expect(response.json.error.message).toContain(version ?? "no version");
      }
      const missingToken = await page(daemon, "/pair/not-the-token/api/pending", { version });
      expect({ status: missingToken.status, text: missingToken.text }).toEqual({
        status: 404,
        text: wrongToken.text
      });
    }
    expect((await page(daemon, `/pair/${token}`, { version: null })).status).toBe(200);
    expect(daemon.config.pairings).toHaveLength(0);
    expect(daemon.pendingPairings.has(pending.code)).toBe(true);
  });

  it("accepts only loopback host names on the daemon's port", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const { port } = new URL(daemon.daemonUrl);

    for (const host of [`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]) {
      expect((await page(daemon, `/pair/${token}/api/pending`, { headers: { host } })).status, host).toBe(
        200
      );
    }
    for (const host of [`evil.example:${port}`, `127.0.0.1:${Number(port) + 1}`, "localhost"]) {
      const response = await page(daemon, `/pair/${token}/api/pending`, { headers: { host } });
      expect(response.status, host).toBe(400);
      expect(response.json.error.code).toBe(ERROR_CODES.INVALID_MESSAGE);
    }
  });

  it("accepts loopback hosts without a port when the daemon listens on the default HTTP port", async () => {
    const token = "t".repeat(43);
    const pairingPage = createPairingPage({
      port: 80,
      token: () => token,
      runOperation: async () => ({ ok: true, result: { pending: [] } })
    });
    const server = createServer((request, response) => void pairingPage.handle(request, response));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    const send = (host: string, { method = "GET", route = "/api/pending", origin = "" } = {}) =>
      new Promise<number>((resolve, reject) => {
        const request = httpRequest(
          {
            host: "127.0.0.1",
            port,
            path: `/pair/${token}${route}`,
            method,
            headers: {
              host,
              [PAIRING_VERSION_HEADER]: PROTOCOL_VERSION,
              ...(origin ? { origin } : {}),
              ...(method === "POST" ? { "content-type": "application/json" } : {})
            }
          },
          (response) => {
            response.resume();
            response.on("end", () => resolve(response.statusCode ?? 0));
          }
        );
        request.on("error", reject);
        request.end(method === "POST" ? JSON.stringify({ code: "ABCDEFGH" }) : undefined);
      });

    try {
      for (const host of ["127.0.0.1", "localhost", "[::1]", "127.0.0.1:80"])
        expect(await send(host), host).toBe(200);
      for (const host of ["127.0.0.1:81", "evil.example", "localhost:8080"])
        expect(await send(host), host).toBe(400);
      expect(
        await send("127.0.0.1", { method: "POST", route: "/api/deny", origin: "http://127.0.0.1" })
      ).toBe(200);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("refuses cross-site decisions and accepts same-origin or origin-less ones", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const { port } = new URL(daemon.daemonUrl);
    const first = await requestPairing(daemon);

    for (const headers of [
      { origin: FOUNDRY_ORIGIN },
      { origin: `http://localhost:${port}` },
      { origin: "null" },
      { "sec-fetch-site": "cross-site" }
    ] as Record<string, string>[]) {
      const response = await page(daemon, `/pair/${token}/api/deny`, {
        method: "POST",
        headers,
        body: { code: first.pending.code }
      });
      expect(response.status, JSON.stringify(headers)).toBe(403);
      expect(response.json.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    }
    expect(daemon.pendingPairings.has(first.pending.code)).toBe(true);

    const sameOrigin = await page(daemon, `/pair/${token}/api/deny`, {
      method: "POST",
      headers: { origin: `http://127.0.0.1:${port}`, "sec-fetch-site": "same-origin" },
      body: { code: first.pending.code }
    });
    expect(sameOrigin).toMatchObject({ status: 200, json: { denied: true } });

    const second = await requestPairing(daemon);
    const denial = next(second.browser);
    const originless = await page(daemon, `/pair/${token}/api/deny`, {
      method: "POST",
      body: { code: second.pending.code }
    });
    expect(originless).toMatchObject({ status: 200, json: { denied: true } });
    expect(await denial).toMatchObject({ type: MESSAGE_TYPES.PAIRING_RESULT, ok: false });
  });

  it("approves only the code in the request body and hands the credential to the waiting browser", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const { browser, pending } = await requestPairing(daemon);

    for (const body of [undefined, {}, { code: pending.code, label: "Other" }, { code: 12345678 }]) {
      const response = await page(daemon, `/pair/${token}/api/approve`, { method: "POST", body });
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(response.json.error.code).toBe(ERROR_CODES.INVALID_PARAMS);
    }
    expect(daemon.config.pairings).toHaveLength(0);

    const result = next(browser);
    const approved = await page(daemon, `/pair/${token}/api/approve`, {
      method: "POST",
      body: { code: pending.code }
    });
    expect(approved.status).toBe(200);
    expect(approved.headers["cache-control"]).toBe("no-store");
    expect(approved.headers["referrer-policy"]).toBe("no-referrer");
    expect(approved.json).toMatchObject({ replaced: false, pairing: { clientId: HARNESS_CLIENT_ID } });
    expect(JSON.stringify(approved.json)).not.toContain("credentialDigest");
    expect(await result).toMatchObject({ type: MESSAGE_TYPES.PAIRING_RESULT, ok: true });
    expect(daemon.config.pairings).toHaveLength(1);
  });

  it("renders hostile label, world, GM, and Origin in the page only as text", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const script = /<script>([\s\S]*)<\/script>/.exec((await page(daemon, `/pair/${token}`)).text)![1];
    const hostile = (name: string) =>
      `<img src=x onerror="alert('${name}')"></script><script>${name}</script>`;
    const request = pendingEntry({
      origin: `https://evil.example/${hostile("origin")}`,
      worldTitle: hostile("world"),
      userName: hostile("gm"),
      label: hostile("label"),
      originPaired: false,
      replaces: { pairingId: "pair-1", label: hostile("replaced"), createdAt: "x", lastSeenAt: "x" }
    });
    let decided = false;
    const pageRun = runPageScript(script, (path) => {
      if (path.endsWith("/api/pending")) return { status: 200, body: { pending: decided ? [] : [request] } };
      decided = true;
      if (path.endsWith("/api/deny"))
        return { status: 429, body: { error: { code: "RATE_LIMITED", message: "slow down", details: {} } } };
      return { status: 200, body: { replaced: false, pairing: {} } };
    });

    await vi.waitFor(() => expect(pageRun.list.children).toHaveLength(1));
    const texts = pageRun.texts();
    for (const name of ["origin", "world", "gm", "label", "replaced"])
      expect(
        texts.some((text) => text.includes(hostile(name))),
        name
      ).toBe(true);
    expect(texts.some((text) => text.includes("never paired"))).toBe(true);
    expect(new Set(pageRun.created)).toEqual(new Set(["section", "h2", "dl", "dt", "dd", "p", "button"]));
    expect(new Set(pageRun.classNames())).toEqual(new Set(["", "request", "code", "warning"]));

    const [approve, deny] = pageRun.buttons();
    deny.click();
    await vi.waitFor(() => expect(pageRun.status.textContent).toContain("Too many decisions"));
    decided = false;
    await pageRun.poll();
    approve.click();
    await vi.waitFor(() => expect(pageRun.status.textContent).toContain(`Approved ${hostile("label")}`));
    expect(pageRun.status.className).toBe("done");
  });

  it("sends one approval for a double click and keeps the approval on the page", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const script = /<script>([\s\S]*)<\/script>/.exec((await page(daemon, `/pair/${token}`)).text)![1];
    const request = pendingEntry();
    let approvals = 0;
    const pageRun = runPageScript(script, (path) => {
      if (path.endsWith("/api/pending"))
        return { status: 200, body: { pending: approvals ? [] : [request] } };
      approvals += 1;
      if (approvals > 1)
        return { status: 409, body: { error: { code: "PAIRING_NOT_FOUND", message: "gone", details: {} } } };
      return { status: 200, body: { replaced: false, pairing: {} } };
    });

    await vi.waitFor(() => expect(pageRun.list.children).toHaveLength(1));
    const [approve] = pageRun.buttons();
    approve.click();
    approve.click();
    await vi.waitFor(() =>
      expect(pageRun.texts().some((text) => text.includes("No pairing request"))).toBe(true)
    );
    await pageRun.poll();
    expect(approvals).toBe(1);
    expect(pageRun.status.textContent).toContain("Approved Zen Browser");
    expect(pageRun.status.className).toBe("done");
  });

  it("sends the protocol version on every call and asks for a reload when it no longer matches", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const script = /<script>([\s\S]*)<\/script>/.exec((await page(daemon, `/pair/${token}`)).text)![1];
    const versions: Array<string | undefined> = [];
    let mismatch = false;
    const pageRun = runPageScript(script, (path, init) => {
      versions.push(init?.headers?.[PAIRING_VERSION_HEADER]);
      if (mismatch)
        return {
          status: 409,
          body: { error: { code: "UNSUPPORTED_PROTOCOL_VERSION", message: "reload", details: {} } }
        };
      if (path.endsWith("/api/pending")) return { status: 200, body: { pending: [pendingEntry()] } };
      return { status: 200, body: { replaced: false, pairing: {} } };
    });

    await vi.waitFor(() => expect(pageRun.list.children).toHaveLength(1));
    mismatch = true;
    pageRun.buttons()[0].click();
    await vi.waitFor(() => expect(pageRun.status.textContent).toContain("Reload the page"));
    expect(pageRun.status.className).toBe("error");
    expect(pageRun.list.children).toHaveLength(0);
    expect(versions.length).toBeGreaterThanOrEqual(2);
    expect(new Set(versions)).toEqual(new Set([PROTOCOL_VERSION]));
  });

  it("does not guess the outcome when another tab already handled the request", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const script = /<script>([\s\S]*)<\/script>/.exec((await page(daemon, `/pair/${token}`)).text)![1];
    const pageRun = runPageScript(script, (path) => {
      if (path.endsWith("/api/pending")) return { status: 200, body: { pending: [pendingEntry()] } };
      return { status: 409, body: { error: { code: "PAIRING_NOT_FOUND", message: "gone", details: {} } } };
    });

    await vi.waitFor(() => expect(pageRun.list.children).toHaveLength(1));
    pageRun.buttons()[0].click();
    await vi.waitFor(() => expect(pageRun.status.textContent).toContain("no longer pending"));
    expect(pageRun.status.textContent).toContain("another tab");
    expect(pageRun.status.textContent).not.toMatch(/nothing was|not approved/i);
    expect(pageRun.status.className).toBe("error");
  });

  it("clears the waiting status once a poll after a failed one succeeds", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const script = /<script>([\s\S]*)<\/script>/.exec((await page(daemon, `/pair/${token}`)).text)![1];
    const request = pendingEntry();
    let polls = 0;
    const pageRun = runPageScript(script, () => {
      polls += 1;
      if (polls === 1) throw new TypeError("fetch failed");
      return { status: 200, body: { pending: [request] } };
    });

    await vi.waitFor(() => expect(pageRun.status.textContent).toContain("Waiting for the local helper"));
    expect(pageRun.status.className).toBe("error");
    await pageRun.poll();
    expect(pageRun.list.children).toHaveLength(1);
    expect(pageRun.status.textContent).toBe("");
    expect(pageRun.status.className).toBe("");
  });

  it("flags a request whose Origin no stored pairing uses and still opens the page for it", async () => {
    const { opener } = recordingOpener();
    const daemon = await startDaemon({ openBrowser: opener });
    const token = await openedToken(daemon);
    await requestPairing(daemon);

    expect((await page(daemon, `/pair/${token}/api/pending`)).json.pending[0]).toMatchObject({
      origin: FOUNDRY_ORIGIN,
      originPaired: false
    });
    await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(2));
  });

  it("keeps two browsers of one GM apart and marks a request that would replace a pairing", async () => {
    const config = createEmptyConfig();
    addPairing(config, { pairingId: "pair-zen", credential: "z".repeat(43), label: "Old Zen" });
    const daemon = await startDaemon({ config, openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const zen = await requestPairing(daemon, { label: "Zen Browser" });
    await requestPairing(daemon, { clientId: SECOND_CLIENT_ID, label: "Zen Browser" });

    const listed = (await page(daemon, `/pair/${token}/api/pending`)).json.pending;
    expect(listed.map((entry: any) => entry.clientId)).toEqual([HARNESS_CLIENT_ID, SECOND_CLIENT_ID]);
    expect(listed[0].replaces).toMatchObject({ pairingId: "pair-zen", label: "Old Zen" });
    expect(listed[1].replaces).toBeNull();
    expect(listed.map((entry: any) => entry.originPaired)).toEqual([true, true]);

    const approved = await page(daemon, `/pair/${token}/api/approve`, {
      method: "POST",
      body: { code: zen.pending.code }
    });
    expect(approved.json).toMatchObject({ replaced: true, pairing: { pairingId: "pair-zen" } });
  });

  it("reports an expired or superseded code as a failure instead of an approval", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const expired = await requestPairing(daemon);
    daemon.pendingPairings.get(expired.pending.code)!.expiresAt = Date.now() - 1;

    const expiredApproval = await page(daemon, `/pair/${token}/api/approve`, {
      method: "POST",
      body: { code: expired.pending.code }
    });
    expect(expiredApproval.status).toBe(409);
    expect(expiredApproval.json.error.code).toBe(ERROR_CODES.PAIRING_EXPIRED);

    const superseded = await requestPairing(daemon);
    await requestPairing(daemon);
    const supersededApproval = await page(daemon, `/pair/${token}/api/approve`, {
      method: "POST",
      body: { code: superseded.pending.code }
    });
    expect(supersededApproval.status).toBe(409);
    expect(supersededApproval.json.error.code).toBe(ERROR_CODES.PAIRING_NOT_FOUND);
    expect(daemon.config.pairings).toHaveLength(0);
  });

  it("keeps a request pending and points at the config file when an approval cannot be saved", async () => {
    const directory = mkdtempSync(join(tmpdir(), "fvtt-world-cli-pairing-"));
    directories.push(directory);
    const store = createCliConfigStore(join(directory, "config.json"));
    store.update(() => createEmptyConfig());
    const daemon = await startDaemon({ configStore: store, openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const script = /<script>([\s\S]*)<\/script>/.exec((await page(daemon, `/pair/${token}`)).text)![1];
    const { pending } = await requestPairing(daemon);
    const saved = readFileSync(store.getConfigPath(), "utf8");
    writeFileSync(store.getConfigPath(), "{");

    const failed = await page(daemon, `/pair/${token}/api/approve`, {
      method: "POST",
      body: { code: pending.code }
    });
    expect(failed.status).toBe(500);
    expect(failed.json.error).toMatchObject({
      code: ERROR_CODES.INTERNAL_ERROR,
      details: { reason: "config_error" }
    });
    expect(daemon.config.pairings).toHaveLength(0);
    expect(daemon.pendingPairings.has(pending.code)).toBe(true);

    const pageRun = runPageScript(script, (path) =>
      path.endsWith("/api/pending")
        ? { status: 200, body: { pending: [pendingEntry({ code: pending.code })] } }
        : { status: failed.status, body: failed.json }
    );
    await vi.waitFor(() => expect(pageRun.list.children).toHaveLength(1));
    pageRun.buttons()[0].click();
    await vi.waitFor(() => expect(pageRun.status.textContent).toContain("config get"));

    writeFileSync(store.getConfigPath(), saved);
    const approved = await page(daemon, `/pair/${token}/api/approve`, {
      method: "POST",
      body: { code: pending.code }
    });
    expect(approved.status).toBe(200);
    expect(store.readConfig()?.pairings).toHaveLength(1);
  });

  it("limits decision attempts under the valid token without changing wrong-token answers", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const decide = () =>
      page(daemon, `/pair/${token}/api/deny`, { method: "POST", body: { code: "ABCDEFGH" } });

    for (let attempt = 0; attempt < PAIRING_ATTEMPT_LIMIT; attempt += 1)
      expect((await decide()).json.error.code).toBe(ERROR_CODES.PAIRING_NOT_FOUND);
    const limited = await decide();
    expect(limited.status).toBe(429);
    expect(limited.json.error).toMatchObject({
      code: ERROR_CODES.RATE_LIMITED,
      details: { limit: PAIRING_ATTEMPT_LIMIT }
    });
    expect((await page(daemon, `/pair/${token}/api/pending`)).status).toBe(200);
    expect((await page(daemon, "/pair/not-the-token/api/deny", { method: "POST", body: {} })).status).toBe(
      404
    );
  });

  it("cuts off an open page when the client credential rotates", async () => {
    const { opener, urls } = recordingOpener();
    const daemon = await startDaemon({ openBrowser: opener });
    const token = await openedToken(daemon);
    expect((await page(daemon, `/pair/${token}/api/pending`)).status).toBe(200);

    const socket = await cli(daemon);
    const oldSocketsClosed = Promise.all(sockets.map(closeEvent));
    expect(await control(socket, "auth.rotate-client")).toMatchObject({ ok: true });
    for (const closed of await oldSocketsClosed)
      expect(closed).toEqual({ code: 1008, reason: "Client credential rotated" });

    expect((await page(daemon, `/pair/${token}`)).status).toBe(404);
    expect((await page(daemon, `/pair/${token}/api/pending`)).status).toBe(404);
    const rotated = await openedToken(daemon);
    expect(rotated).not.toBe(token);
    expect(urls.at(-1)).toBe(`http://${new URL(daemon.daemonUrl).host}/pair/${rotated}`);
    expect((await page(daemon, `/pair/${rotated}/api/pending`)).status).toBe(200);
  });

  it("answers a decision whose body arrives after a rotation like a wrong token", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const { pending } = await requestPairing(daemon);
    const wrongToken = await page(daemon, "/pair/not-the-token/api/approve", {
      method: "POST",
      body: { code: pending.code }
    });
    let sendBody: (value?: unknown) => void = () => {};
    const bodySent = new Promise((resolve) => {
      sendBody = resolve;
    });

    const held = page(daemon, `/pair/${token}/api/approve`, {
      method: "POST",
      body: { code: pending.code },
      bodySent
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    daemon.daemonOperations["auth.rotate-client"](
      {},
      () => {},
      () => {},
      null
    );
    sendBody();

    expect({ status: (await held).status, text: (await held).text }).toEqual({
      status: 404,
      text: wrongToken.text
    });
    expect(daemon.config.pairings).toHaveLength(0);
    expect(daemon.pendingPairings.has(pending.code)).toBe(true);
  });

  it("closes only the sockets that authenticated before the client credential rotated", async () => {
    const daemon = await startDaemon();
    const oldCredential = daemon.config.deviceCredential;
    const rotatedSocket = await cli(daemon);
    const rotatedClosed = closeEvent(rotatedSocket);
    const deferredCloses: Array<() => void> = [];
    const timers = vi.spyOn(globalThis, "setTimeout").mockImplementationOnce(((callback: () => void) => {
      deferredCloses.push(callback);
      return 0;
    }) as unknown as typeof setTimeout);
    daemon.daemonOperations["auth.rotate-client"](
      {},
      () => {},
      () => {},
      null
    );
    timers.mockRestore();

    const freshSocket = await cli(daemon);
    const freshClosed = closeEvent(freshSocket);
    const lateSocket = await open(daemon.daemonUrl);
    sockets.push(lateSocket);
    const lateAck = next(lateSocket);
    const lateClosed = closeEvent(lateSocket);
    lateSocket.send(JSON.stringify(createClientHello({ credential: oldCredential })));
    expect(await lateAck).toMatchObject({ ok: false, error: { code: ERROR_CODES.UNAUTHORIZED } });
    expect(await lateClosed).toEqual({ code: 1008, reason: "Unauthorized client" });
    expect(rotatedSocket.readyState).toBe(WebSocket.OPEN);

    deferredCloses[0]!();
    expect(await rotatedClosed).toEqual({ code: 1008, reason: "Client credential rotated" });
    expect(await Promise.race([freshClosed, control(freshSocket, "auth.status")])).toMatchObject({
      ok: true
    });
  });

  it("never writes the page token into the daemon log", async () => {
    const logs = captureLogs();
    const daemon = await startDaemon({
      openBrowser: async () => ({ opened: false, reason: "opener_failed", cause: 3 }),
      logger: logs.logger
    });
    const socket = await cli(daemon);
    expect(await control(socket, "auth.open")).toMatchObject({ ok: false });
    const token = daemon.config.pairingConsoleToken!;
    await page(daemon, `/pair/${token}/api/approve`, { method: "POST", body: "{" });
    await page(daemon, `/pair/${token}/api/pending`, { headers: { host: "evil.example" } });
    await page(daemon, `/pair/${token}%ZZ`);

    expect(logs.read()).toContain("The pairing page could not be opened");
    expect(logs.read()).not.toContain(token);
  });
});

describe("pairing page opening", () => {
  it("opens the page once per pairing burst and not at all when auto-open is disabled", async () => {
    const { opener, urls } = recordingOpener();
    const daemon = await startDaemon({ openBrowser: opener });
    await requestPairing(daemon);
    await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(1));
    await requestPairing(daemon, { clientId: SECOND_CLIENT_ID });
    expect(opener).toHaveBeenCalledTimes(1);
    expect(urls[0]).toBe(
      `http://${new URL(daemon.daemonUrl).host}/pair/${daemon.config.pairingConsoleToken}`
    );

    daemon.lastAutoOpenAt -= 60_000;
    await requestPairing(daemon);
    await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(2));

    const quiet = recordingOpener();
    const disabled = await startDaemon({ openBrowser: quiet.opener, pairingAutoOpen: false });
    await requestPairing(disabled);
    const socket = await cli(disabled);
    expect((await control(socket, "auth.pending")).result).toMatchObject({ lastPageOpen: null });
    expect(quiet.opener).not.toHaveBeenCalled();
  });

  it("leaves the page closed while a terminal wait is parked and opens it once the wait ends", async () => {
    const { opener } = recordingOpener();
    const daemon = await startDaemon({ openBrowser: opener });
    const waiting = await cli(daemon);
    const other = await cli(daemon);

    const parked = control(waiting, "auth.await", { timeoutMs: 10_000 });
    await vi.waitFor(() => expect(daemon.awaitWaiters.size).toBe(1));
    await requestPairing(daemon);
    expect((await parked).result.request).toMatchObject({ label: "Zen Browser" });
    expect(opener).not.toHaveBeenCalled();
    expect((await control(other, "auth.pending")).result).toMatchObject({ lastPageOpen: null });

    await requestPairing(daemon, { clientId: SECOND_CLIENT_ID });
    await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(1));
    expect((await control(other, "auth.pending")).result.lastPageOpen).toMatchObject({
      trigger: "automatic",
      opened: true
    });
  });

  it("opens the page on explicit request during a terminal wait", async () => {
    const { opener } = recordingOpener();
    const daemon = await startDaemon({ openBrowser: opener });
    const waiting = await cli(daemon);
    const other = await cli(daemon);

    void control(waiting, "auth.await", { timeoutMs: 10_000 });
    await vi.waitFor(() => expect(daemon.awaitWaiters.size).toBe(1));

    expect(await control(other, "auth.open")).toMatchObject({ ok: true, result: { opened: true } });
    expect(opener).toHaveBeenCalledTimes(1);
    expect(daemon.awaitWaiters.size).toBe(1);
  });

  it("opens the page again after a terminal wait disconnects or times out", async () => {
    const { opener } = recordingOpener();
    const daemon = await startDaemon({ openBrowser: opener });
    const leaving = await cli(daemon);
    void control(leaving, "auth.await", { timeoutMs: 10_000 }).catch(() => {});
    await vi.waitFor(() => expect(daemon.awaitWaiters.size).toBe(1));
    leaving.terminate();
    await vi.waitFor(() => expect(daemon.awaitWaiters.size).toBe(0));

    const waiting = await cli(daemon);
    expect(await control(waiting, "auth.await", { timeoutMs: 20 })).toMatchObject({
      ok: true,
      result: { request: null }
    });
    await requestPairing(daemon);
    await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(1));
  });

  it("opens the page on explicit request without a bridge and returns no secret", async () => {
    const { opener } = recordingOpener();
    const daemon = await startDaemon({ openBrowser: opener });
    await requestPairing(daemon);
    await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(1));
    const socket = await cli(daemon);

    const first = await control(socket, "auth.open");
    const again = await control(socket, "auth.open");

    expect(first).toMatchObject({ ok: true, result: { opened: true } });
    expect(again).toEqual(first);
    expect(opener).toHaveBeenCalledTimes(3);
    expect(daemon.getConnectionInfo().bridge.connected).toBe(false);
    for (const response of [first, again, await control(socket, "auth.pending")])
      expect(JSON.stringify(response)).not.toContain(daemon.config.pairingConsoleToken);
    expect((await control(socket, "auth.pending")).result.lastPageOpen).toMatchObject({
      trigger: "explicit",
      opened: true
    });
  });

  it("coalesces concurrent explicit opens into one opener attempt", async () => {
    let release: (outcome: BrowserOpenOutcome) => void = () => {};
    const opener = vi.fn<BrowserOpener>(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    const daemon = await startDaemon({ openBrowser: opener });
    const first = await cli(daemon);
    const second = await cli(daemon);

    const answers = Promise.all([control(first, "auth.open"), control(second, "auth.open")]);
    await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    release({ opened: true });

    expect((await answers).map((answer) => answer.ok)).toEqual([true, true]);
    expect(opener).toHaveBeenCalledTimes(1);
  });

  it("starts a fresh open with the new token after a rotation, whichever attempt finishes first", async () => {
    for (const staleFinishesFirst of [false, true]) {
      const releases: Array<(outcome: BrowserOpenOutcome) => void> = [];
      const urls: string[] = [];
      const opener = vi.fn<BrowserOpener>(
        (url) =>
          new Promise((resolve) => {
            urls.push(url);
            releases.push(resolve);
          })
      );
      const daemon = await startDaemon({ openBrowser: opener });
      await requestPairing(daemon);
      await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(1));
      const staleToken = daemon.config.pairingConsoleToken;
      daemon.daemonOperations["auth.rotate-client"](
        {},
        () => {},
        () => {},
        null
      );

      const socket = await cli(daemon);
      const reopened = control(socket, "auth.open");
      await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(2));
      const freshToken = daemon.config.pairingConsoleToken;
      expect(freshToken).not.toBe(staleToken);
      expect(urls[1]).toBe(`http://${new URL(daemon.daemonUrl).host}/pair/${freshToken}`);

      if (staleFinishesFirst) {
        releases[0]({ opened: false, reason: "opener_failed" });
        await new Promise((resolve) => setTimeout(resolve, 10));
        const joined = control(socket, "auth.open");
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect(opener).toHaveBeenCalledTimes(2);
        releases[1]({ opened: true });
        expect(await reopened).toMatchObject({ ok: true, result: { opened: true } });
        expect(await joined).toMatchObject({ ok: true, result: { opened: true } });
      } else {
        releases[1]({ opened: true });
        expect(await reopened).toMatchObject({ ok: true, result: { opened: true } });
        releases[0]({ opened: false, reason: "opener_failed" });
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      expect(
        (await control(socket, "auth.pending")).result.lastPageOpen,
        String(staleFinishesFirst)
      ).toMatchObject({
        trigger: "explicit",
        opened: true
      });
    }
  });

  it("reports an opener failure with a safe reason and without the page address", async () => {
    const failing = await startDaemon({
      openBrowser: async () => ({ opened: false, reason: "opener_unavailable", cause: "ENOENT" })
    });
    const socket = await cli(failing);
    const failure = await control(socket, "auth.open");
    expect(failure).toMatchObject({
      ok: false,
      error: {
        code: ERROR_CODES.PAIRING_OPEN_FAILED,
        details: { reason: "opener_unavailable", cause: "ENOENT" }
      }
    });
    expect(JSON.stringify(failure)).not.toContain("/pair/");
    expect((await control(socket, "auth.pending")).result.lastPageOpen).toMatchObject({
      trigger: "explicit",
      opened: false,
      reason: "opener_unavailable"
    });

    const throwing = await startDaemon({
      openBrowser: async () => {
        throw new Error("spawn xdg-open http://127.0.0.1/pair/secret");
      }
    });
    const thrown = await control(await cli(throwing), "auth.open");
    expect(thrown.error).toMatchObject({
      code: ERROR_CODES.PAIRING_OPEN_FAILED,
      details: { reason: "opener_failed" }
    });
    expect(JSON.stringify(thrown)).not.toContain("secret");

    const unconfigured = await startDaemon();
    expect((await control(await cli(unconfigured), "auth.open")).error).toMatchObject({
      code: ERROR_CODES.PAIRING_OPEN_FAILED,
      details: { reason: "no_opener" }
    });
  });

  it("records an opener failure that arrives after the open was accepted, for the latest attempt only", async () => {
    const lateFailures: Array<(outcome: { opened: false; reason: "opener_failed"; cause: number }) => void> =
      [];
    const daemon = await startDaemon({
      openBrowser: async (_url, onLateFailure) => {
        lateFailures.push(onLateFailure);
        return { opened: true };
      }
    });
    const socket = await cli(daemon);
    expect(await control(socket, "auth.open")).toMatchObject({ ok: true });
    expect(await control(socket, "auth.open")).toMatchObject({ ok: true });

    lateFailures[0]({ opened: false, reason: "opener_failed", cause: 3 });
    expect((await control(socket, "auth.pending")).result.lastPageOpen).toMatchObject({ opened: true });
    lateFailures[1]({ opened: false, reason: "opener_failed", cause: 3 });
    expect((await control(socket, "auth.pending")).result.lastPageOpen).toMatchObject({
      trigger: "explicit",
      opened: false,
      reason: "opener_failed",
      cause: 3
    });
  });

  it("reports a config failure apart from the opener and never opens an unsaved token", async () => {
    const directory = mkdtempSync(join(tmpdir(), "fvtt-world-cli-pairing-"));
    directories.push(directory);
    const store = createCliConfigStore(join(directory, "config.json"));
    store.update(() => createEmptyConfig());
    const { opener } = recordingOpener();
    const daemon = await startDaemon({ configStore: store, openBrowser: opener });
    const socket = await cli(daemon);
    const onDisk = JSON.parse(readFileSync(store.getConfigPath(), "utf8"));
    writeFileSync(store.getConfigPath(), JSON.stringify({ ...onDisk, pairingAutoOpen: "no" }));

    for (const attempt of [1, 2]) {
      const failure = await control(socket, "auth.open");
      expect(failure.error, `attempt ${attempt}`).toMatchObject({
        code: ERROR_CODES.PAIRING_OPEN_FAILED,
        details: { reason: "config_error" }
      });
    }
    expect(opener).not.toHaveBeenCalled();
    expect(daemon.config.pairingConsoleToken).toBeUndefined();
  });

  it("refuses auth.open from an unauthenticated socket and from a pairing browser", async () => {
    const { opener } = recordingOpener();
    const daemon = await startDaemon({ openBrowser: opener, pairingAutoOpen: false });
    const request = JSON.stringify({
      protocolVersion: PROTOCOL_VERSION,
      type: MESSAGE_TYPES.DAEMON_REQUEST,
      id: "open-1",
      operation: "auth.open",
      params: {}
    });

    const stranger = await open(daemon.daemonUrl, FOUNDRY_ORIGIN);
    sockets.push(stranger);
    const strangerClosed = closeEvent(stranger);
    stranger.send(request);
    const { browser } = await requestPairing(daemon);
    const browserClosed = closeEvent(browser);
    browser.send(request);

    for (const closed of [await strangerClosed, await browserClosed])
      expect(closed).toEqual({ code: 1008, reason: "Unsupported message type" });
    expect(opener).not.toHaveBeenCalled();
    expect(daemon.config.pairingConsoleToken).toBeUndefined();
  });

  it("refuses auth.open params and a foreign release through the ordinary control checks", async () => {
    const daemon = await startDaemon({ openBrowser: recordingOpener().opener });
    const socket = await cli(daemon);
    const withParams = await control(socket, "auth.open", { url: "http://example.test" });
    expect(withParams.error.code).toBe(ERROR_CODES.INVALID_MESSAGE);

    const foreign = next(socket);
    socket.send(
      JSON.stringify({
        protocolVersion: "0.0.1",
        type: MESSAGE_TYPES.DAEMON_REQUEST,
        id: "foreign-open",
        operation: "auth.open",
        params: {}
      })
    );
    expect((await foreign).error.code).toBe(ERROR_CODES.UNSUPPORTED_PROTOCOL_VERSION);
    expect(daemon.config.pairingConsoleToken).toBeUndefined();
  });

  it.each([
    [[], undefined, true],
    [["--no-auto-open-pairing"], undefined, false],
    [[], false, false],
    [["--no-auto-open-pairing"], true, false]
  ] as const)(
    "resolves bridge serve %j with pairingAutoOpen %j to auto-open %j",
    async (flags, key, expected) => {
      const createBridgeDaemon = vi.fn(() => ({
        start: vi.fn(async () => {}),
        whenStopped: vi.fn(async () => {}),
        getConnectionInfo: vi.fn(() => ({ daemonUrl: "ws://127.0.0.1:47833", bridge: {} }))
      }));
      const config = { ...createEmptyConfig(), ...(key === undefined ? {} : { pairingAutoOpen: key }) };
      const result = await runCommandWithBaseArgs(
        ["node", "fvtt-world-cli", "bridge", "serve", ...flags],
        undefined,
        {
          configStore: createInMemoryConfigStore(config),
          createBridgeDaemon: createBridgeDaemon as never
        }
      );

      expect(result.error).toBeNull();
      expect(createBridgeDaemon).toHaveBeenCalledWith(
        expect.objectContaining({ pairingAutoOpen: expected, openBrowser: expect.any(Function) })
      );
    }
  );

  it("opens the page through the auth open command", async () => {
    const { opener } = recordingOpener();
    const daemon = await startDaemon({ openBrowser: opener });
    const result = await runCommandWithBaseArgs(
      ["node", "fvtt-world-cli", "--daemon-url", daemon.daemonUrl, "--json", "auth", "open"],
      undefined,
      { configStore: createInMemoryConfigStore(daemon.config) }
    );

    expect(result.error).toBeNull();
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: true, result: { opened: true } });
    expect(result.stdout).not.toContain(daemon.config.pairingConsoleToken);
    expect(opener).toHaveBeenCalledTimes(1);
  });
});

describe("pairing page token storage", () => {
  function fileStore() {
    const directory = mkdtempSync(join(tmpdir(), "fvtt-world-cli-pairing-"));
    directories.push(directory);
    return { directory, store: createCliConfigStore(join(directory, "config.json")) };
  }

  function storeThatInterleaves(path: string, interleave: () => void) {
    const inner = createCliConfigStore(path);
    let pending = true;
    return {
      ...inner,
      update(mutate: Parameters<typeof inner.update>[0]) {
        if (pending) {
          pending = false;
          interleave();
        }
        return inner.update(mutate);
      }
    };
  }

  it("keeps a page token the daemon creates while config set-upload-limit is writing", async () => {
    const { store } = fileStore();
    store.update(() => createEmptyConfig());
    const daemon = await startDaemon({ configStore: store, openBrowser: recordingOpener().opener });
    const configStore = storeThatInterleaves(store.getConfigPath(), () => {
      void daemon.openPairingPage("explicit");
    });

    const result = await runCommandWithBaseArgs(
      ["node", "fvtt-world-cli", "config", "set-upload-limit", "1234"],
      undefined,
      { configStore }
    );

    expect(result.error).toBeNull();
    expect(daemon.config.pairingConsoleToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(store.readConfig()).toMatchObject({
      pairingConsoleToken: daemon.config.pairingConsoleToken,
      uploadLimitBytes: 1234
    });
  });

  it("keeps a rotated token and credential rotated when a skill install record overlaps", async () => {
    const { store } = fileStore();
    store.update(() => createEmptyConfig());
    const daemon = await startDaemon({ configStore: store, openBrowser: recordingOpener().opener });
    const token = await openedToken(daemon);
    const oldCredential = daemon.config.deviceCredential;
    const configStore = storeThatInterleaves(store.getConfigPath(), () => {
      void daemon.daemonOperations["auth.rotate-client"](
        {},
        () => {},
        () => {},
        null
      );
    });
    const stderr = new Writable({ write: (_chunk, _encoding, callback) => callback() });

    recordSkillInstalls({ stderr, configStore } as never, ["/skills/b"]);

    const onDisk = store.readConfig();
    expect(onDisk?.skillInstalls).toEqual(["/skills/b"]);
    expect(onDisk?.pairingConsoleToken).toBeUndefined();
    expect(onDisk?.deviceCredential).toBe(daemon.config.deviceCredential);
    expect(onDisk?.deviceCredential).not.toBe(oldCredential);
    expect(JSON.stringify(onDisk)).not.toContain(token);
  });

  it("creates the token on first use and keeps config changes written before it", async () => {
    const { directory, store } = fileStore();
    const config = createEmptyConfig();
    addPairing(config, { pairingId: "pair-1", credential: "p".repeat(43) });
    store.update(() => config);
    const daemon = await startDaemon({ configStore: store, openBrowser: recordingOpener().opener });
    expect(store.readConfig()?.pairingConsoleToken).toBeUndefined();

    const onDisk = JSON.parse(readFileSync(store.getConfigPath(), "utf8"));
    writeFileSync(
      store.getConfigPath(),
      JSON.stringify({ ...onDisk, uploadLimitBytes: 1234, skillInstalls: ["/skills/a"] })
    );
    const token = await openedToken(daemon);

    expect(store.readConfig()).toMatchObject({
      deviceCredential: config.deviceCredential,
      pairingConsoleToken: token,
      uploadLimitBytes: 1234,
      skillInstalls: ["/skills/a"],
      pairings: [expect.objectContaining({ pairingId: "pair-1" })]
    });
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await openedToken(daemon)).toBe(token);
    expect(readdirSync(directory)).toEqual(["config.json"]);
  });

  it("shows pairingAutoOpen and keeps the token out of config get", async () => {
    const config = { ...createEmptyConfig(), pairingConsoleToken: "t".repeat(43), pairingAutoOpen: false };
    const run = (json: boolean) =>
      runCommandWithBaseArgs(
        ["node", "fvtt-world-cli", ...(json ? ["--json"] : []), "config", "get"],
        undefined,
        {
          configStore: createInMemoryConfigStore(config)
        }
      );
    const [asJson, human] = [await run(true), await run(false)];
    for (const result of [asJson, human]) {
      expect(result.error).toBeNull();
      expect(result.stdout).not.toContain("t".repeat(43));
    }
    expect(JSON.parse(asJson.stdout).config.pairingAutoOpen).toBe(false);
    expect(human.stdout).toContain("Pairing page auto-open: off");
  });
});
