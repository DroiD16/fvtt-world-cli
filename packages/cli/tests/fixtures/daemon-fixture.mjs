// A stand-in daemon for lifecycle tests: it answers the client handshake with a configurable
// protocol version and serves the HTTP control contract, so version replacement, busy refusal,
// missing routes and a hanging stop can be exercised without touching release metadata.
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:http";

import { WebSocketServer } from "ws";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  const [key, value] = process.argv[index].split("=");
  args.set(key.replace(/^--/, ""), value ?? "true");
}

const port = Number(args.get("port"));
const protocolVersion = args.get("protocol-version") ?? "9.9.9";
const credential = args.get("credential") ?? "";
const managed = args.get("managed") === "true";
const busy = args.get("busy") === "true";
const serveHttp = args.get("no-http") !== "true";
const hang = args.get("hang") === "true";
const dropShutdownResponse = args.get("drop-shutdown-response") === "true";
let shutdownRequests = 0;
const instanceId = randomUUID();
const startedAt = Date.now();
let state = "running";
let stopReason = "replacement";

function beginStop(reason) {
  if (state === "stopping") return;
  stopReason = reason;
  const stateDir = args.get("state-dir");
  if (stateDir) {
    writeFileSync(
      join(stateDir, "daemon-shutdown.json"),
      JSON.stringify({ instanceId, reason, pid: process.pid, at: new Date().toISOString() })
    );
  }
  state = "stopping";
  if (!hang) {
    setTimeout(
      () => {
        wss.close();
        httpServer.close();
        httpServer.closeAllConnections();
        process.exit(0);
      },
      dropShutdownResponse ? 400 : 50
    );
  }
}

function info() {
  return {
    productVersion: protocolVersion,
    protocolVersion,
    managed,
    instanceId,
    pid: process.pid,
    startedAt: new Date(startedAt).toISOString(),
    uptimeMs: Date.now() - startedAt,
    daemonUrl: `ws://127.0.0.1:${port}/`,
    state,
    ...(state === "stopping" ? { stopReason } : {}),
    clients: { authorized: busy ? 1 : 0 },
    bridge: { connected: false, worldId: null, worldTitle: null },
    requests: { pending: 0 },
    approvals: { pending: 0 },
    protectedResults: { count: 0, latestExpiresAt: null },
    idle: { graceMs: managed ? 600000 : null, exitAt: null }
  };
}

function send(response, status, body) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json",
    "content-length": Buffer.byteLength(payload)
  });
  response.end(payload);
}

const httpServer = createServer((request, response) => {
  if (!serveHttp) {
    response.writeHead(426, { "content-type": "text/plain" });
    response.end("Upgrade Required");
    return;
  }
  if (request.headers.authorization !== `Bearer ${credential}`) {
    send(response, 401, { error: { code: "UNAUTHORIZED", message: "no", details: {} } });
    return;
  }
  if (request.method === "GET" && request.url === "/daemon/info") {
    if (args.get("explicit-stop-at") === "info") beginStop("explicit");
    send(response, 200, info());
    return;
  }
  if (request.method === "GET" && request.url === "/fixture/state") {
    send(response, 200, { shutdownRequests });
    return;
  }
  if (request.method === "POST" && request.url === "/daemon/shutdown") {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      const parsed = JSON.parse(body);
      if (parsed.instanceId !== instanceId) {
        send(response, 409, { error: { code: "DAEMON_INSTANCE_CHANGED", message: "other", details: {} } });
        return;
      }
      if (!managed) {
        send(response, 403, { error: { code: "DAEMON_NOT_MANAGED", message: "not managed", details: {} } });
        return;
      }
      if (parsed.mode === "ifIdle" && busy) {
        send(response, 409, {
          error: { code: "DAEMON_BUSY", message: "busy", details: { holds: { clients: 1 } } }
        });
        return;
      }
      beginStop(args.get("explicit-stop-at") === "shutdown" ? "explicit" : "replacement");
      shutdownRequests += 1;
      if (dropShutdownResponse) response.socket.destroy();
      else send(response, 202, { status: "stopping", instanceId });
    });
    return;
  }
  send(response, 404, { error: { code: "INVALID_MESSAGE", message: "unknown", details: {} } });
});

const wss = new WebSocketServer({ server: httpServer });
wss.on("connection", (socket) => {
  socket.once("message", () => {
    socket.send(
      JSON.stringify({
        protocolVersion,
        type: "client.hello.ack",
        ok: false,
        error: {
          code: "UNSUPPORTED_PROTOCOL_VERSION",
          message: `fixture speaks ${protocolVersion}`,
          details: { actualVersion: protocolVersion }
        }
      })
    );
    socket.close(1008, "Unsupported protocol version");
  });
});

httpServer.listen(port, "127.0.0.1", () => {
  process.stdout.write(`READY ${instanceId}\n`);
});
