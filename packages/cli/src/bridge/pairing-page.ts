import { createHash } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import {
  DAEMON_OPERATION_DEFINITIONS,
  ERROR_CODES,
  PROTOCOL_COMPONENTS,
  PROTOCOL_HANDSHAKES,
  PROTOCOL_VERSION,
  validateSchema
} from "@fvtt-world-cli/protocol";

import { equalSecret, readJsonBody, sendHttpError, sendJsonResponse } from "./daemon-http.js";

export const PAIRING_PATH_PREFIX = "/pair/";
export const PAIRING_ATTEMPT_LIMIT = 10;
export const PAIRING_VERSION_HEADER = "x-protocol-version";
const PAIRING_ATTEMPT_WINDOW_MS = 60_000;

const LOOPBACK_HOST_NAMES = ["127.0.0.1", "localhost", "[::1]"];

const PAGE_STYLE = `
body { font: 15px/1.45 system-ui, sans-serif; max-width: 44rem; margin: 2rem auto; padding: 0 1rem; color: #1d1d1f; background: #fafafa; }
h1 { font-size: 1.4rem; }
.request { background: #fff; border: 1px solid #ccc; border-radius: 8px; padding: 1rem; margin: 1rem 0; }
.request h2 { font-size: 1.1rem; margin: 0 0 .5rem; }
dl { display: grid; grid-template-columns: max-content 1fr; gap: .25rem 1rem; margin: 0 0 .75rem; }
dt { color: #555; }
dd { margin: 0; overflow-wrap: anywhere; }
.code { font: 600 1.2rem ui-monospace, monospace; letter-spacing: .1em; }
.warning { color: #8a4b00; }
button { font: inherit; padding: .4rem 1rem; margin-right: .5rem; cursor: pointer; }
#status { min-height: 1.5rem; font-weight: 600; }
#status.error { color: #b00020; }
#status.done { color: #16632d; }
`;

const PAGE_SCRIPT = `
const base = location.pathname;
const version = ${JSON.stringify(PROTOCOL_VERSION)};
const list = document.getElementById("requests");
const status = document.getElementById("status");
let shown = null;
let stopped = false;
let deciding = false;
const waiting = "Waiting for the local helper to answer...";
const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const say = (text, kind) => {
  status.textContent = text;
  status.className = kind || "";
};
const invalid = () => {
  stopped = true;
  list.replaceChildren();
  say("This page link is no longer valid. Ask your agent to open the pairing page again.", "error");
};
const stale = () => {
  stopped = true;
  list.replaceChildren();
  say("This page comes from another release of the local helper. Reload the page to continue.", "error");
};
const api = (path, init) =>
  fetch(base + "/api/" + path, {
    ...init,
    cache: "no-store",
    headers: { ...(init && init.headers), "${PAIRING_VERSION_HEADER}": version }
  });
const failure = (action, error) => {
  if (error.code === "RATE_LIMITED") return "Too many decisions in a short time. Wait a minute, then try again.";
  if (error.details && error.details.reason === "config_error")
    return "The local helper could not read or save its config file, so the request is still waiting. When the file cannot be read, fvtt-world-cli config get shows the parse error. Fix the file, then try again.";
  if (error.code === "PAIRING_EXPIRED") return "This request expired and was not approved. Click Pair in Foundry to send a new one.";
  if (error.code === "PAIRING_NOT_FOUND")
    return "This request is no longer pending. It may already have been handled in another tab, expired, been closed by Foundry, or been replaced by a newer request from the same browser. Foundry shows whether it is paired.";
  return (action === "approve" ? "Approval failed: " : "Denial failed: ") + error.message + " (" + error.code + ")";
};
const decide = async (action, request) => {
  if (deciding) return;
  deciding = true;
  say(action === "approve" ? "Approving..." : "Denying...");
  try {
    const response = await api(action, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: request.code })
    });
    if (response.status === 404) return invalid();
    const body = await response.json();
    if (body.error && body.error.code === "UNSUPPORTED_PROTOCOL_VERSION") return stale();
    if (!response.ok) say(failure(action, body.error), "error");
    else if (action === "deny") say("Denied the request from " + request.label + ". Foundry shows that pairing failed.", "done");
    else if (body.replaced) say("Approved " + request.label + " for " + request.worldTitle + ". The previous pairing of this browser was replaced. Foundry connects on its own.", "done");
    else say("Approved " + request.label + " for " + request.worldTitle + ". Foundry connects on its own.", "done");
  } catch {
    say("The local helper did not answer. It may have stopped.", "error");
  }
  shown = null;
  await poll();
  deciding = false;
};
const render = (pending) => {
  list.replaceChildren();
  if (!pending.length) {
    list.append(node("p", "No pairing request is waiting. In Foundry, open World CLI, then Authorization, and click Pair."));
    return;
  }
  for (const request of pending) {
    const card = node("section", undefined, "request");
    card.append(node("h2", request.worldTitle));
    const fields = node("dl");
    for (const [label, value, className] of [
      ["Code", request.code, "code"],
      ["World", request.worldTitle + " (" + request.worldId + ")"],
      ["GM", request.userName + " (" + request.userId + ")"],
      ["Browser", request.label],
      ["Browser id", request.clientId],
      ["Foundry address", request.origin],
      ["Expires", new Date(request.expiresAt).toLocaleTimeString()]
    ])
      fields.append(node("dt", label), node("dd", value, className));
    card.append(fields);
    if (request.replaces)
      card.append(node("p", "Approving replaces the existing pairing of this browser (" + request.replaces.label + ", last seen " + new Date(request.replaces.lastSeenAt).toLocaleString() + "). Its old credential stops working.", "warning"));
    if (!request.originPaired)
      card.append(node("p", "This Foundry address was never paired on this computer. Another web page can send a request and see its code, so check that this is the address you open Foundry at.", "warning"));
    card.append(node("p", "Approve only if the Foundry address is the one you use and the code matches the one Foundry shows."));
    const approve = node("button", "Approve");
    approve.type = "button";
    approve.addEventListener("click", () => decide("approve", request));
    const deny = node("button", "Deny");
    deny.type = "button";
    deny.addEventListener("click", () => decide("deny", request));
    card.append(approve, deny);
    list.append(card);
  }
};
const poll = async () => {
  if (stopped) return;
  try {
    const response = await api("pending");
    if (response.status === 404) return invalid();
    const body = await response.json();
    if (body.error && body.error.code === "UNSUPPORTED_PROTOCOL_VERSION") return stale();
    if (status.textContent === waiting) say("");
    const snapshot = JSON.stringify(body.pending);
    if (snapshot !== shown) {
      shown = snapshot;
      render(body.pending);
    }
  } catch {
    say(waiting, "error");
  }
};
const loop = async () => {
  await poll();
  if (!stopped) setTimeout(loop, 2000);
};
loop();
`;

const PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>World CLI pairing approval</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<h1>World CLI pairing approval</h1>
<p>A Foundry browser asks to connect to the local World CLI helper on this computer. This page comes from that helper, not from Foundry. Approve it only if you started the pairing yourself and the details match.</p>
<p id="status" role="status"></p>
<div id="requests"></div>
<script>${PAGE_SCRIPT}</script>
</body>
</html>
`;

function sourceHash(source: string) {
  return `'sha256-${createHash("sha256").update(source, "utf8").digest("base64")}'`;
}

const PAGE_CSP = [
  "default-src 'none'",
  `script-src ${sourceHash(PAGE_SCRIPT)}`,
  `style-src ${sourceHash(PAGE_STYLE)}`,
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'"
].join("; ");

const PAIRING_ROUTE_METHODS: Record<string, "GET" | "POST"> = {
  "": "GET",
  "/api/pending": "GET",
  "/api/approve": "POST",
  "/api/deny": "POST"
};

const PAIRING_DECISION_SCHEMA = DAEMON_OPERATION_DEFINITIONS["auth.deny"].paramsSchema;

export type PairingOperation = "auth.pending" | "auth.approve" | "auth.deny";
export type PairingOperationOutcome =
  | { ok: true; result: unknown }
  | { ok: false; error: { code: string; message: string; details: Record<string, unknown> } };

interface PairingPageBackend {
  port: number;
  token(): string | undefined;
  runOperation(
    operation: PairingOperation,
    params: Record<string, unknown>
  ): Promise<PairingOperationOutcome>;
}

function sendNotFound(response: ServerResponse) {
  sendHttpError(response, { status: 404, code: ERROR_CODES.INVALID_MESSAGE, message: "Unknown route" });
}

function sendOutcome(response: ServerResponse, outcome: PairingOperationOutcome) {
  if (outcome.ok) {
    sendJsonResponse(response, 200, outcome.result);
    return;
  }
  sendHttpError(response, {
    status:
      outcome.error.code === ERROR_CODES.INVALID_PARAMS
        ? 400
        : outcome.error.code === ERROR_CODES.INTERNAL_ERROR
          ? 500
          : 409,
    ...outcome.error
  });
}

export function createPairingPage(backend: PairingPageBackend) {
  let attempts = { token: "", windowStartedAt: 0, count: 0 };

  const allowedHosts = new Set(
    LOOPBACK_HOST_NAMES.flatMap((name) => {
      const authority = `${name}:${backend.port}`;
      return [authority, new URL(`http://${authority}`).host];
    })
  );

  const withinAttemptLimit = (token: string) => {
    const now = Date.now();
    if (attempts.token !== token || now - attempts.windowStartedAt >= PAIRING_ATTEMPT_WINDOW_MS)
      attempts = { token, windowStartedAt: now, count: 0 };
    attempts.count += 1;
    return attempts.count <= PAIRING_ATTEMPT_LIMIT;
  };

  const currentToken = (token: string) => {
    const current = backend.token();
    return current !== undefined && equalSecret(token, current);
  };

  const crossSite = (request: IncomingMessage) => {
    const origin = request.headers.origin;
    if (origin !== undefined && origin !== `http://${request.headers.host}`) return true;
    return request.headers["sec-fetch-site"] === "cross-site";
  };

  return {
    async handle(request: IncomingMessage, response: ServerResponse) {
      response.setHeader("referrer-policy", "no-referrer");
      response.setHeader("x-content-type-options", "nosniff");
      response.setHeader("x-frame-options", "DENY");
      if (!allowedHosts.has(request.headers.host ?? "")) {
        sendHttpError(response, { status: 400, code: ERROR_CODES.INVALID_MESSAGE, message: "Invalid Host" });
        return;
      }
      const { pathname } = new URL(request.url ?? "/", "http://pairing.invalid");
      const remainder = pathname.startsWith(PAIRING_PATH_PREFIX)
        ? pathname.slice(PAIRING_PATH_PREFIX.length)
        : "";
      const slash = remainder.indexOf("/");
      const token = slash === -1 ? remainder : remainder.slice(0, slash);
      const route = slash === -1 ? "" : remainder.slice(slash);
      const method = PAIRING_ROUTE_METHODS[route];
      if (!currentToken(token) || !method) {
        sendNotFound(response);
        return;
      }
      if (request.method !== method) {
        response.setHeader("allow", method);
        sendHttpError(response, {
          status: 405,
          code: ERROR_CODES.INVALID_MESSAGE,
          message: `This pairing route accepts ${method} only`
        });
        return;
      }
      if (route === "") {
        const html = Buffer.from(PAGE_HTML, "utf8");
        response.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-length": html.length,
          "content-security-policy": PAGE_CSP,
          "cache-control": "no-store",
          connection: "close"
        });
        response.end(html);
        return;
      }
      const pageVersion = request.headers[PAIRING_VERSION_HEADER];
      if (pageVersion !== PROTOCOL_VERSION) {
        sendHttpError(response, {
          status: 409,
          code: ERROR_CODES.UNSUPPORTED_PROTOCOL_VERSION,
          message: `This pairing page belongs to another fvtt-world-cli release (${String(pageVersion ?? "no version")}, the daemon runs ${PROTOCOL_VERSION}); reload the page`,
          details: {
            expectedVersion: PROTOCOL_VERSION,
            actualVersion: pageVersion ?? null,
            staleComponent: PROTOCOL_COMPONENTS.UNKNOWN,
            handshake: PROTOCOL_HANDSHAKES.UNKNOWN
          }
        });
        return;
      }
      if (route === "/api/pending") {
        sendOutcome(response, await backend.runOperation("auth.pending", {}));
        return;
      }
      if (crossSite(request)) {
        sendHttpError(response, {
          status: 403,
          code: ERROR_CODES.UNAUTHORIZED,
          message: "Pairing decisions are accepted only from the pairing page itself"
        });
        return;
      }
      if (!withinAttemptLimit(token)) {
        response.setHeader("retry-after", String(Math.ceil(PAIRING_ATTEMPT_WINDOW_MS / 1000)));
        sendHttpError(response, {
          status: 429,
          code: ERROR_CODES.RATE_LIMITED,
          message: `Too many pairing decisions; wait a minute before trying again`,
          details: { limit: PAIRING_ATTEMPT_LIMIT, windowMs: PAIRING_ATTEMPT_WINDOW_MS }
        });
        return;
      }
      const body = await readJsonBody(request);
      if (!body.ok) {
        sendHttpError(response, body.error);
        return;
      }
      const errors = validateSchema(PAIRING_DECISION_SCHEMA, body.value);
      if (errors.length > 0) {
        sendHttpError(response, {
          status: 400,
          code: ERROR_CODES.INVALID_PARAMS,
          message: "A pairing decision needs exactly one pending code",
          details: { errors }
        });
        return;
      }
      if (!currentToken(token)) {
        sendNotFound(response);
        return;
      }
      sendOutcome(
        response,
        await backend.runOperation(route === "/api/approve" ? "auth.approve" : "auth.deny", {
          code: (body.value as { code: string }).code
        })
      );
    }
  };
}
