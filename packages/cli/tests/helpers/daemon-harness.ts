import { createHash } from "node:crypto";
import { request as httpRequest } from "node:http";
import { createServer } from "node:net";

import { MESSAGE_TYPES, createBridgeHello, createClientHello } from "@fvtt-world-cli/protocol";
import { expect } from "vitest";
import WebSocket from "ws";

import { createBridgeDaemon } from "../../src/bridge/daemon.js";
import { createEmptyConfig } from "../../src/config.js";

export const HARNESS_CLIENT_ID = "a1a1a1a1-b2b2-c3c3-d4d4-e5e5e5e5e5e5";

export async function freePort() {
  return await new Promise<number>((resolve) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolve(typeof address === "string" || !address ? 0 : address.port));
    });
  });
}

export async function openSocket(url: string, origin?: string) {
  const socket = new WebSocket(url, { ...(origin ? { origin } : {}) });
  await new Promise<void>((resolve, reject) => {
    socket.once("open", resolve);
    socket.once("error", reject);
  });
  return socket;
}

export function nextMessage(socket: WebSocket) {
  return new Promise<any>((resolve, reject) => {
    socket.once("message", (data) => resolve(JSON.parse(data.toString())));
    socket.once("error", reject);
  });
}

export function closeEvent(socket: WebSocket) {
  return new Promise<{ code: number; reason: string }>((resolve) => {
    socket.once("close", (code, reason) => resolve({ code, reason: reason.toString() }));
  });
}

export function bridgeSession(
  worldId = "world-1",
  userId = "gm-1",
  commands = ["system.ping", "approval.cancel", "scene.create"]
) {
  return {
    moduleId: "fvtt-world-cli",
    moduleVersion: "1.0.0",
    world: { id: worldId, title: "World" },
    user: { id: userId, name: "GM", isGM: true },
    commands
  };
}

export function withPairing(
  config: ReturnType<typeof createEmptyConfig>,
  {
    pairingId,
    credential,
    origin = "http://localhost:30000",
    worldId = "world-1",
    userId = "gm-1"
  }: {
    pairingId: string;
    credential: string;
    origin?: string;
    worldId?: string;
    userId?: string;
  }
) {
  const now = new Date().toISOString();
  config.pairings.push({
    pairingId,
    clientId: HARNESS_CLIENT_ID,
    label: "Harness Browser",
    origin,
    worldId,
    worldTitle: worldId,
    userId,
    userName: userId,
    createdAt: now,
    lastSeenAt: now,
    credentialDigest: createHash("sha256").update(credential).digest("hex")
  });
  return config;
}

export async function connectHarnessBridge(
  daemon: ReturnType<typeof createBridgeDaemon>,
  { pairingId, credential, commands }: { pairingId: string; credential: string; commands?: string[] }
) {
  const socket = await openSocket(daemon.daemonUrl, "http://localhost:30000");
  const ack = nextMessage(socket);
  socket.send(
    JSON.stringify(
      createBridgeHello({
        pairingId,
        credential,
        clientId: HARNESS_CLIENT_ID,
        session: bridgeSession("world-1", "gm-1", commands)
      })
    )
  );
  expect(await ack).toMatchObject({ type: MESSAGE_TYPES.BRIDGE_HELLO_ACK, ok: true });
  return socket;
}

export async function connectHarnessCli(daemon: ReturnType<typeof createBridgeDaemon>, credential: string) {
  const socket = await openSocket(daemon.daemonUrl);
  const ack = nextMessage(socket);
  socket.send(JSON.stringify(createClientHello({ credential })));
  expect(await ack).toMatchObject({ type: MESSAGE_TYPES.CLIENT_HELLO_ACK, ok: true });
  return socket;
}

export async function controlRequest(
  daemonUrl: string,
  path: string,
  {
    method = "GET",
    credential,
    body,
    headers = {}
  }: { method?: string; credential?: string; body?: string; headers?: Record<string, string> }
) {
  const url = new URL(daemonUrl);
  const response = await fetch(`http://${url.host}${path}`, {
    method,
    headers: {
      ...(credential ? { authorization: `Bearer ${credential}` } : {}),
      ...(body ? { "content-type": "application/json" } : {}),
      ...headers
    },
    ...(body ? { body } : {}),
    redirect: "manual"
  });
  const text = await response.text();
  let json: any = undefined;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  return { status: response.status, headers: response.headers, json, text };
}

export function rawControlRequest(
  daemonUrl: string,
  path: string,
  { credential, headers = {} }: { credential?: string; headers?: Record<string, string> }
) {
  const url = new URL(daemonUrl);
  return new Promise<{ status: number; json: any }>((resolve, reject) => {
    const request = httpRequest(
      {
        host: url.hostname,
        port: Number(url.port),
        path,
        method: "GET",
        headers: { ...(credential ? { authorization: `Bearer ${credential}` } : {}), ...headers }
      },
      (response) => {
        let text = "";
        response.on("data", (chunk) => {
          text += chunk;
        });
        response.on("end", () => {
          let json: any = undefined;
          try {
            json = JSON.parse(text);
          } catch {
            json = undefined;
          }
          resolve({ status: response.statusCode ?? 0, json });
        });
      }
    );
    request.on("error", reject);
    request.end();
  });
}

export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export async function waitFor(
  check: () => boolean | Promise<boolean>,
  { timeoutMs = 5_000, stepMs = 25 } = {}
) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (await check()) return;
    if (Date.now() >= deadline) throw new Error("waitFor timed out");
    await sleep(stepMs);
  }
}

export { HARNESS_CLIENT_ID as DEFAULT_CLIENT_ID, nextMessage as next };

export async function open(url: string, origin?: string, host?: string) {
  const socket = new WebSocket(url, {
    ...(origin ? { origin } : {}),
    ...(host ? { headers: { Host: host } } : {})
  });
  await new Promise<void>((resolve, reject) => {
    socket.once("open", resolve);
    socket.once("error", reject);
  });
  return socket;
}

export function session(worldId = "world-1", userId = "gm-1", commands = ["system.ping"]) {
  return {
    moduleId: "fvtt-world-cli",
    moduleVersion: "1.0.0",
    world: { id: worldId, title: "World" },
    user: { id: userId, name: "GM", isGM: true },
    commands
  };
}

export function addPairing(
  config: ReturnType<typeof createEmptyConfig>,
  {
    pairingId,
    credential,
    origin = "http://localhost:30000",
    worldId = "world-1",
    userId = "gm-1",
    clientId = HARNESS_CLIENT_ID,
    label = "Zen Browser",
    createdAt,
    lastSeenAt
  }: {
    pairingId: string;
    credential: string;
    origin?: string;
    worldId?: string;
    userId?: string;
    clientId?: string;
    label?: string;
    createdAt?: string;
    lastSeenAt?: string;
  }
) {
  const now = new Date().toISOString();
  config.pairings.push({
    pairingId,
    clientId,
    label,
    origin,
    worldId,
    worldTitle: worldId,
    userId,
    userName: userId,
    createdAt: createdAt ?? now,
    lastSeenAt: lastSeenAt ?? now,
    credentialDigest: createHash("sha256").update(credential).digest("hex")
  });
}

export async function connectBridge(
  daemon: ReturnType<typeof createBridgeDaemon>,
  {
    pairingId,
    credential,
    origin = "http://localhost:30000",
    worldId = "world-1",
    userId = "gm-1",
    clientId = HARNESS_CLIENT_ID,
    commands = ["system.ping"]
  }: {
    pairingId: string;
    credential: string;
    origin?: string;
    worldId?: string;
    userId?: string;
    clientId?: string;
    commands?: string[];
  },
  sockets: WebSocket[] = []
) {
  const socket = await open(daemon.daemonUrl, origin);
  sockets.push(socket);
  const ack = nextMessage(socket);
  socket.send(
    JSON.stringify(
      createBridgeHello({
        pairingId,
        credential,
        clientId,
        session: session(worldId, userId, commands)
      })
    )
  );
  return { socket, ack: await ack };
}

export async function connectCli(
  daemon: ReturnType<typeof createBridgeDaemon>,
  credential: string,
  sockets: WebSocket[] = []
) {
  const socket = await open(daemon.daemonUrl);
  sockets.push(socket);
  const ack = nextMessage(socket);
  socket.send(JSON.stringify(createClientHello({ credential })));
  expect(await ack).toMatchObject({ type: MESSAGE_TYPES.CLIENT_HELLO_ACK, ok: true });
  return socket;
}
