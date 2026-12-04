import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  type IncomingMessage,
  type Server as HttpServer,
  type ServerResponse,
  createServer
} from "node:http";
import { dirname } from "node:path";

import {
  APPROVAL_AWAIT_COMMAND,
  APPROVAL_CANCEL_COMMAND,
  AUTH_AWAIT_PARK_CAP_MS,
  AUTH_FIRST_MESSAGE_TIMEOUT_MS,
  AUTH_PRUNE_DEFAULT_DAYS,
  BRIDGE_LEASE_MS,
  BRIDGE_RELEASE_CLOSE_CODE,
  BRIDGE_RELEASE_CLOSE_REASON,
  DAEMON_HTTP_ROUTES,
  DAEMON_IDLE_GRACE_DEFAULT_MS,
  DAEMON_STOP_CLOSE_CODE,
  DEFAULT_DAEMON_URL,
  DEFAULT_UPLOAD_SIZE_LIMIT_BYTES,
  ERROR_CODES,
  MESSAGE_TYPES,
  MODULE_ID,
  PAIRING_PENDING_MAX,
  PAIRING_REQUEST_TTL_MS,
  PROTOCOL_COMPONENTS,
  PROTOCOL_HANDSHAKES,
  PROTOCOL_VERSION,
  REFUSED_VERSION_PATTERN,
  createDaemonStopCloseReason,
  createErrorResponse,
  createProtocolError,
  getProtocolVersionError,
  pairingPruneCutoffAt,
  parseBridgeMessage,
  resolveEffectiveLimits,
  validateDaemonShutdownRequest,
  validateTransportMessage
} from "@fvtt-world-cli/protocol";
import pino, { type Logger } from "pino";
import { WebSocketServer } from "ws";
import type WebSocket from "ws";
import type { CliConfigStore, PersistedCliConfig, PersistedCliConfigV3 } from "../config.js";
import { CliConfigError, PersistedCliConfigSchema, createEmptyConfig } from "../config.js";
import { writeDaemonShutdownFact } from "../lifecycle/shutdown-fact.js";
import {
  DaemonTransportError,
  isCommandResponseEnvelope,
  normalizeIncomingData,
  readPendingApprovalDetails,
  sendJson,
  type CommandResponseEnvelope
} from "../transport-util.js";
import { resolveCliVersion } from "../version.js";

import {
  ApprovalIdempotencyLinks,
  readApprovalSettlement,
  type ApprovalLinkOptions
} from "./approval-link.js";
import type { BrowserOpenFailure, BrowserOpenOutcome, BrowserOpener } from "./browser-opener.js";
import {
  equalSecret,
  readBearerCredential,
  readJsonBody,
  sendHttpError,
  sendJsonResponse
} from "./daemon-http.js";
import { IdleTimer, holdsAreEmpty, type HoldSummary } from "./idle-timer.js";
import {
  IdempotencyCache,
  computeRequestFingerprint,
  type IdempotencyCacheOptions
} from "./idempotency-cache.js";
import {
  PAIRING_PATH_PREFIX,
  createPairingPage,
  type PairingOperation,
  type PairingOperationOutcome
} from "./pairing-page.js";
import {
  BridgeSessionStore,
  DEFAULT_CLIENT_TIMEOUT_MS,
  DEFAULT_REQUEST_TIMEOUT_MS,
  type BridgeSessionInfo,
  type CommandRequestEnvelope,
  type LostKeyedRequest
} from "./session-store.js";

const DEFAULT_HEARTBEAT_INTERVAL_MS = 30_000;
const DEFAULT_IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;
const DEFAULT_SHUTDOWN_DRAIN_MS = 5_000;
const ACCEPTED_BRIDGE_RESPONSE_TYPES: readonly string[] = Object.freeze([MESSAGE_TYPES.COMMAND_RESPONSE]);

export type DaemonStopReason = "explicit" | "replacement" | "idle";
export type DaemonShutdownMode = "ifIdle" | "explicit" | "idle";

export type DaemonShutdownDecision =
  | { ok: true; instanceId: string; reason: DaemonStopReason }
  | { ok: false; status: number; code: string; message: string; details: Record<string, unknown> };

interface ShutdownCancelEntry {
  approvalId: string;
  settle: (confirmed: boolean) => void;
}

interface TrackedApproval {
  pollId: string | null;
  polledAt: number;
}

const IDLE_SHUTDOWN_RETRY_MS = 30_000;
const PAIRING_AUTO_OPEN_INTERVAL_MS = 60_000;

type PairingPageOpenTrigger = "automatic" | "explicit";
type PairingPageOpen = { at: string; trigger: PairingPageOpenTrigger } & BrowserOpenOutcome;

const DAEMON_OWNED_CONFIG_KEYS = [
  "version",
  "daemonUrl",
  "deviceCredential",
  "pairings",
  "pairingConsoleToken"
] as const;

type DaemonOwnedConfig = Pick<PersistedCliConfigV3, (typeof DAEMON_OWNED_CONFIG_KEYS)[number]>;

interface ConnectionState {
  authorizedCli: boolean;
  role: "unknown" | "bridge" | "cli" | "pairing";
  origin: string | null;
  pairingId: string | null;

  isAlive: boolean;
}

type ProtocolMismatchOrigin = {
  peer: string;
  handshake: (typeof PROTOCOL_HANDSHAKES)[keyof typeof PROTOCOL_HANDSHAKES];
};

const CLI_HELLO_ORIGIN: ProtocolMismatchOrigin = {
  peer: PROTOCOL_COMPONENTS.CLI_DAEMON,
  handshake: PROTOCOL_HANDSHAKES.CLI_DAEMON
};
const MODULE_HELLO_ORIGIN: ProtocolMismatchOrigin = {
  peer: PROTOCOL_COMPONENTS.MODULE,
  handshake: PROTOCOL_HANDSHAKES.MODULE_DAEMON
};
const REFUSED_VERSION = new RegExp(REFUSED_VERSION_PATTERN);

type BridgeVersionRefusal = {
  at: string;
  expectedVersion: string;
  actualVersion: string;
  staleComponent: string;
};

function readRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function matchHelloPairing(
  pairings: PersistedCliConfigV3["pairings"],
  origin: string | null,
  message: Record<string, unknown>
) {
  const session = readRecord(message.session);
  const world = readRecord(session?.world);
  const user = readRecord(session?.user);
  const pairing = pairings.find((entry) => entry.pairingId === message.pairingId);
  if (
    !pairing ||
    !origin ||
    pairing.origin !== origin ||
    pairing.worldId !== world?.id ||
    pairing.userId !== user?.id ||
    pairing.clientId !== message.clientId ||
    session?.moduleId !== MODULE_ID ||
    user?.isGM !== true ||
    typeof message.credential !== "string" ||
    !equalSecret(digestCredential(message.credential), pairing.credentialDigest)
  ) {
    return null;
  }
  return pairing;
}

const CLI_COMMAND_ORIGIN: ProtocolMismatchOrigin = {
  peer: PROTOCOL_COMPONENTS.CLI_DAEMON,
  handshake: PROTOCOL_HANDSHAKES.COMMAND_REQUEST
};
const CLI_CONTROL_ORIGIN: ProtocolMismatchOrigin = {
  peer: PROTOCOL_COMPONENTS.CLI_DAEMON,
  handshake: PROTOCOL_HANDSHAKES.DAEMON_REQUEST
};

function createBridgeHelloAck({
  ok,
  error,
  limits
}: {
  ok: boolean;
  error?: unknown;

  limits?: { uploadBytes: number; wsMaxPayloadBytes: number };
}) {
  return {
    protocolVersion: PROTOCOL_VERSION,
    type: MESSAGE_TYPES.BRIDGE_HELLO_ACK,
    ok,
    ...(error ? { error } : {}),
    ...(limits ? { limits } : {})
  };
}

function parseListenUrl(daemonUrl: string) {
  const url = new URL(daemonUrl);
  if (url.protocol !== "ws:") {
    throw new Error(`Daemon URL must use ws://, received ${daemonUrl}`);
  }
  if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(url.hostname)) {
    throw new Error(`Daemon must listen on a loopback host, received ${url.hostname}`);
  }

  return {
    host: url.hostname,
    port: Number(url.port || "80"),
    path: url.pathname === "/" ? undefined : url.pathname
  };
}

function normalizeOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function describeFailure(error: unknown) {
  if (!(error instanceof CliConfigError)) return { err: error };
  return { name: error.name, code: error.code ?? (error.cause as { code?: string } | undefined)?.code };
}

function digestCredential(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function daemonEnvelope(
  type: string,
  id: string,
  operation: string,
  ok: boolean,
  result?: unknown,
  error?: unknown
) {
  return { protocolVersion: PROTOCOL_VERSION, type, id, operation, ok, ...(ok ? { result } : { error }) };
}

function idempotencyConflict(
  requestId: string,
  command: string,
  idempotencyKey: string,
  remedy: string,
  clause = "was already used for"
) {
  return createErrorResponse({
    id: requestId,
    error: createProtocolError({
      code: ERROR_CODES.IDEMPOTENCY_KEY_CONFLICT,
      message: `Idempotency key "${idempotencyKey}" ${clause} a different ${command} request (same key, different command or params); use a fresh idempotencyKey for this new request, or ${remedy}`,
      details: { command, idempotencyKey }
    })
  });
}

export interface BridgeDaemonOptions {
  daemonUrl?: string;
  configStore?: CliConfigStore;
  config?: PersistedCliConfig;
  requestTimeoutMs?: number;
  heartbeatIntervalMs?: number;

  idempotencyTtlMs?: number;

  uploadLimitBytes?: number;

  idempotencyCacheOptions?: IdempotencyCacheOptions;
  approvalLinkOptions?: ApprovalLinkOptions;
  logger?: Logger;
  managed?: boolean;
  idleGraceMs?: number;
  stateDir?: string | null;
  productVersion?: string;
  shutdownDrainMs?: number;
  openBrowser?: BrowserOpener;
  pairingAutoOpen?: boolean;
}

export function createDaemonLogger(level = process.env.FVTT_WORLD_CLI_LOG_LEVEL ?? "warn"): Logger {
  return pino({ level }, pino.destination(2));
}

interface PendingPairingEntry {
  code: string;
  socket: WebSocket;
  origin: string;
  expiresAt: number;
  identity: any;
}

interface AwaitWaiter {
  socket: WebSocket | null;
  timer: NodeJS.Timeout;
  settle: (entry: PendingPairingEntry) => void;
}

type DaemonOperationRespond = (result: unknown) => void;
type DaemonOperationReject = (code: string, text: string, details?: Record<string, unknown>) => void;
type DaemonOperationHandler = (
  params: Record<string, unknown>,
  respond: DaemonOperationRespond,
  reject: DaemonOperationReject,
  socket: WebSocket | null
) => void;

export class BridgeDaemon {
  daemonUrl: string;
  listenAuthority: string;
  configStore?: CliConfigStore;
  config: PersistedCliConfigV3;
  pendingPairings: Map<string, PendingPairingEntry>;
  awaitWaiters: Set<AwaitWaiter>;
  activePairingId: string | null;
  leasePairingId: string | null;
  leaseExpiresAt: number;
  logger: Logger;
  requestTimeoutMs: number;
  heartbeatIntervalMs: number;
  uploadLimitBytes: number;
  wsMaxPayloadBytes: number;
  sessionStore: BridgeSessionStore;
  idempotencyCache: IdempotencyCache;
  approvalLinks: ApprovalIdempotencyLinks;

  cachedWorldId: string | null;
  server: WebSocketServer | null;
  httpServer: HttpServer | null;
  connectionStates: WeakMap<WebSocket, ConnectionState>;
  heartbeatTimer: NodeJS.Timeout | null;
  daemonOperations: Record<string, DaemonOperationHandler>;
  readonly instanceId: string;
  readonly managed: boolean;
  readonly idleGraceMs: number;
  readonly stateDir: string | null;
  readonly productVersion: string;
  readonly shutdownDrainMs: number;
  startedAt: number;
  state: "running" | "stopping";
  stopReason: DaemonStopReason | null;
  idleTimer: IdleTimer | null;
  shutdownCancels: Map<string, ShutdownCancelEntry>;
  pendingApprovals: Map<string, TrackedApproval>;
  readonly openBrowser: BrowserOpener | null;
  readonly pairingAutoOpen: boolean;
  lastAutoOpenAt: number;
  pairingPageOpening: Promise<PairingPageOpen> | null;
  lastPairingPageOpen: PairingPageOpen | null;
  pairingPage: ReturnType<typeof createPairingPage> | null;
  bridgeVersionRefusal: { pairingId: string; refusal: BridgeVersionRefusal } | null;
  private stoppedResolvers: Array<() => void>;
  private stopped: boolean;

  constructor({
    daemonUrl = DEFAULT_DAEMON_URL,
    configStore,
    config,
    requestTimeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
    heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
    idempotencyTtlMs = DEFAULT_IDEMPOTENCY_TTL_MS,
    idempotencyCacheOptions = {},
    approvalLinkOptions = {},
    uploadLimitBytes = DEFAULT_UPLOAD_SIZE_LIMIT_BYTES,
    logger = createDaemonLogger(),
    managed = false,
    idleGraceMs = DAEMON_IDLE_GRACE_DEFAULT_MS,
    stateDir,
    productVersion = resolveCliVersion(),
    shutdownDrainMs = DEFAULT_SHUTDOWN_DRAIN_MS,
    openBrowser,
    pairingAutoOpen = true
  }: BridgeDaemonOptions = {}) {
    this.daemonUrl = daemonUrl;
    this.listenAuthority = new URL(daemonUrl).host;
    this.configStore = configStore;
    const initialConfig = config ?? configStore?.readConfig() ?? null;
    this.config = PersistedCliConfigSchema.parse(initialConfig ?? createEmptyConfig());
    if (!initialConfig && configStore) this.config = configStore.update((current) => current ?? this.config);
    this.pendingPairings = new Map();
    this.awaitWaiters = new Set();
    this.activePairingId = null;
    this.leasePairingId = null;
    this.leaseExpiresAt = 0;
    this.requestTimeoutMs = requestTimeoutMs;
    this.heartbeatIntervalMs = heartbeatIntervalMs;

    this.uploadLimitBytes = uploadLimitBytes;
    this.wsMaxPayloadBytes = resolveEffectiveLimits(uploadLimitBytes).wsMaxPayloadBytes;
    this.logger = logger;

    if (this.requestTimeoutMs <= DEFAULT_CLIENT_TIMEOUT_MS) {
      this.logger.warn(
        { requestTimeoutMs: this.requestTimeoutMs, clientTimeoutDefaultMs: DEFAULT_CLIENT_TIMEOUT_MS },
        `bridge --request-timeout-ms (${this.requestTimeoutMs}) is not above the CLI client wait default (${DEFAULT_CLIENT_TIMEOUT_MS}ms); with this inverted ordering slow ops surface a spurious BRIDGE_TIMEOUT and non-keyed ops reach the may-have-committed window sooner (keyed idempotent retries still dedupe safely). Raise --request-timeout-ms above the client --timeout-ms.`
      );
    }
    this.sessionStore = new BridgeSessionStore({ onPendingChanged: () => this.touchHolds() });
    this.idempotencyCache = new IdempotencyCache({
      ...idempotencyCacheOptions,
      ttlMs: idempotencyCacheOptions.ttlMs ?? idempotencyTtlMs
    });
    this.approvalLinks = new ApprovalIdempotencyLinks(approvalLinkOptions);
    this.cachedWorldId = null;
    this.server = null;
    this.httpServer = null;
    this.connectionStates = new WeakMap();
    this.heartbeatTimer = null;
    this.daemonOperations = this.createDaemonOperations();
    this.instanceId = randomUUID();
    this.managed = managed;
    this.idleGraceMs = idleGraceMs;
    this.stateDir =
      stateDir === undefined ? (configStore ? dirname(configStore.getConfigPath()) : null) : stateDir;
    this.productVersion = productVersion;
    this.shutdownDrainMs = shutdownDrainMs;
    this.startedAt = Date.now();
    this.state = "running";
    this.stopReason = null;
    this.idleTimer = null;
    this.shutdownCancels = new Map();
    this.pendingApprovals = new Map();
    this.openBrowser = openBrowser ?? null;
    this.pairingAutoOpen = pairingAutoOpen;
    this.lastAutoOpenAt = -Infinity;
    this.pairingPageOpening = null;
    this.lastPairingPageOpen = null;
    this.pairingPage = null;
    this.bridgeVersionRefusal = null;
    this.stoppedResolvers = [];
    this.stopped = false;
  }

  async start() {
    if (this.server) {
      return;
    }

    const { host, port, path } = parseListenUrl(this.daemonUrl);

    const httpServer = createServer((request, response) => {
      request.on("error", () => response.destroy());
      this.handleHttpRequest(request, response).catch((error: unknown) => {
        this.logger.warn(
          { code: (error as { code?: string })?.code ?? null },
          "Daemon control request failed"
        );
        if (!response.headersSent) {
          const invalidTarget = (error as { code?: string })?.code === "ERR_INVALID_URL";
          sendHttpError(response, {
            status: invalidTarget ? 400 : 500,
            code: invalidTarget ? ERROR_CODES.INVALID_MESSAGE : ERROR_CODES.INTERNAL_ERROR,
            message: invalidTarget ? "Invalid request target" : "The daemon could not process the request"
          });
        } else {
          response.destroy();
        }
      });
    });
    const server = new WebSocketServer({ server: httpServer, path, maxPayload: this.wsMaxPayloadBytes });

    server.on("connection", (socket, request) => {
      if (request.headers.host !== this.listenAuthority) {
        socket.close(1008, "Invalid Host");
        return;
      }
      const origin = normalizeOrigin(request.headers.origin);

      this.connectionStates.set(socket, {
        authorizedCli: false,
        role: "unknown",
        origin,
        pairingId: null,
        isAlive: true
      });

      const firstMessageTimer = setTimeout(
        () => socket.close(1008, "First message timeout"),
        AUTH_FIRST_MESSAGE_TIMEOUT_MS
      );

      socket.on("pong", () => {
        const state = this.connectionStates.get(socket);
        if (state) {
          state.isAlive = true;
        }
      });

      socket.on("message", (data) => {
        void this.handleMessage(socket, normalizeIncomingData(data)).then(() => {
          if (this.connectionStates.get(socket)?.role !== "unknown") clearTimeout(firstMessageTimer);
          this.touchHolds();
        });
      });
      socket.on("close", (code) => {
        clearTimeout(firstMessageTimer);
        queueMicrotask(() => this.touchHolds());
        for (const [pairingCode, pending] of this.pendingPairings) {
          if (pending.socket === socket) this.pendingPairings.delete(pairingCode);
        }
        this.dropAwaitWaiters((waiter) => waiter.socket === socket);
        const state = this.connectionStates.get(socket);
        this.stampPairingLastSeen(state?.pairingId ?? null);
        if (code === 1000 && state?.pairingId && this.sessionStore.activeBridgeSocket === socket) {
          this.activePairingId = null;
          this.leasePairingId = null;
          this.leaseExpiresAt = 0;
        }
        if (code !== 1000 && state?.pairingId && this.sessionStore.activeBridgeSocket === socket) {
          this.leasePairingId = state.pairingId;
          this.leaseExpiresAt = Date.now() + BRIDGE_LEASE_MS;
          this.activePairingId = null;
        }
        if (state?.role === "bridge" && this.sessionStore.activeBridgeSocket === socket)
          this.bridgeVersionRefusal = null;
        this.tombstoneLostKeyedRequests(this.sessionStore.removeSocket(socket));
      });
    });

    await new Promise<void>((resolve, reject) => {
      const onError = (error: NodeJS.ErrnoException) => {
        httpServer.removeListener("listening", onListening);
        server.close();
        httpServer.close();
        reject(
          new DaemonTransportError(
            error.code === "EADDRINUSE" ? ERROR_CODES.DAEMON_PORT_OCCUPIED : ERROR_CODES.DAEMON_START_FAILED,
            `Could not listen at ${this.daemonUrl}: ${error.message}`,
            { reason: "listen_error", cause: error.code ?? null }
          )
        );
      };
      const onListening = () => {
        server.removeListener("error", onError);
        server.on("error", (error) => this.logger.error({ error }, "Daemon listener failed"));
        resolve();
      };
      server.once("error", onError);
      httpServer.once("listening", onListening);
      httpServer.listen(port, host);
    });

    const address = httpServer.address();
    if (address && typeof address !== "string") {
      const pathname = path ?? "/";
      const listenUrl = new URL(this.daemonUrl);
      listenUrl.port = String(address.port);
      this.listenAuthority = listenUrl.host;
      const runtimeHost = address.address.includes(":") ? `[${address.address}]` : address.address;
      this.daemonUrl = `ws://${runtimeHost}:${address.port}${pathname}`;
      this.pairingPage = createPairingPage({
        port: address.port,
        token: () => this.config.pairingConsoleToken,
        runOperation: (operation, params) => this.runDaemonOperation(operation, params)
      });
    }

    this.persistConfig({ daemonUrl: this.daemonUrl });

    this.server = server;
    this.httpServer = httpServer;
    this.startedAt = Date.now();

    this.heartbeatTimer = setInterval(() => {
      this.sweepHeartbeats(server);
    }, this.heartbeatIntervalMs);

    if (this.managed) {
      this.idleTimer = new IdleTimer({
        graceMs: this.idleGraceMs,
        holds: () => this.holdSummary(),
        onIdle: () => {
          const decision = this.requestShutdown({ mode: "idle" });
          if (!decision.ok) {
            this.logger.warn(
              { error: decision, retryInMs: IDLE_SHUTDOWN_RETRY_MS },
              "Idle shutdown was not accepted; the daemon keeps running and retries later"
            );
            this.idleTimer?.retryAfter(IDLE_SHUTDOWN_RETRY_MS);
          }
        }
      });
      this.idleTimer.reevaluate();
    }
  }

  sweepHeartbeats(server: WebSocketServer) {
    this.pollTrackedApprovals();
    for (const socket of server.clients) {
      const state = this.connectionStates.get(socket);
      if (!state) {
        continue;
      }

      if (!state.isAlive) {
        socket.terminate();
        continue;
      }

      state.isAlive = false;
      socket.ping();
    }
  }

  async stop() {
    if (!this.server) {
      return;
    }

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.idleTimer?.dispose();
    this.idleTimer = null;

    this.idempotencyCache.clear();
    this.approvalLinks.clear();
    this.cachedWorldId = null;

    this.dropAwaitWaiters(() => true);
    this.sessionStore.clearAllPending();
    this.pendingApprovals.clear();
    for (const entry of this.shutdownCancels.values()) entry.settle(false);
    this.shutdownCancels.clear();

    const server = this.server;
    const httpServer = this.httpServer!;
    this.server = null;
    this.httpServer = null;

    for (const client of server.clients) {
      client.close();
    }

    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });

    await new Promise<void>((resolve, reject) => {
      httpServer.close((error) => {
        if (error && (error as NodeJS.ErrnoException).code !== "ERR_SERVER_NOT_RUNNING") {
          reject(error);
          return;
        }
        resolve();
      });
      httpServer.closeAllConnections();
    });

    this.stopped = true;
    for (const resolve of this.stoppedResolvers.splice(0)) resolve();
  }

  whenStopped(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    return new Promise((resolve) => {
      this.stoppedResolvers.push(resolve);
    });
  }

  authorizedClientSockets(): WebSocket[] {
    const sockets: WebSocket[] = [];
    for (const client of this.server?.clients ?? []) {
      if (this.connectionStates.get(client)?.role === "cli") sockets.push(client);
    }
    return sockets;
  }

  pollTrackedApprovals() {
    const bridge = this.sessionStore.activeBridgeSocket;
    if (this.state !== "running" || !bridge || this.authorizedClientSockets().length > 0) return;
    const now = Date.now();
    for (const [approvalId, tracked] of this.pendingApprovals) {
      if (tracked.pollId !== null && now - tracked.polledAt < this.requestTimeoutMs) continue;
      tracked.pollId = `approval_${randomUUID()}`;
      tracked.polledAt = now;
      sendJson(bridge, {
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.COMMAND_REQUEST,
        id: tracked.pollId,
        command: APPROVAL_AWAIT_COMMAND,
        params: { approvalId, waitMs: 0 }
      });
    }
  }

  openApprovalIds(): string[] {
    return [...new Set([...this.pendingApprovals.keys(), ...this.approvalLinks.pendingApprovalIds()])];
  }

  holdSummary(): HoldSummary {
    this.idempotencyCache.prune();
    this.approvalLinks.prune();
    const expiries = [this.idempotencyCache.latestExpiresAt(), this.approvalLinks.latestExpiresAt()].filter(
      (value): value is number => value !== null
    );
    return {
      clients: this.authorizedClientSockets().length,
      pendingRequests: this.sessionStore.pendingRequests.size,
      pendingApprovals: this.openApprovalIds().length,
      protectedResults: this.idempotencyCache.size + this.approvalLinks.size,
      latestExpiresAt: expiries.length === 0 ? null : Math.max(...expiries)
    };
  }

  touchHolds() {
    if (this.state === "running") this.idleTimer?.reevaluate();
  }

  describe() {
    const holds = this.holdSummary();
    const session = this.sessionStore.activeSession;
    const exitAt = this.idleTimer?.exitAt ?? null;
    const refusal = this.config.pairings.some(
      (pairing) => pairing.pairingId === this.bridgeVersionRefusal?.pairingId
    )
      ? this.bridgeVersionRefusal
      : null;
    return {
      productVersion: this.productVersion,
      protocolVersion: PROTOCOL_VERSION,
      managed: this.managed,
      instanceId: this.instanceId,
      pid: process.pid,
      startedAt: new Date(this.startedAt).toISOString(),
      uptimeMs: Math.max(0, Date.now() - this.startedAt),
      daemonUrl: this.daemonUrl,
      state: this.state,
      ...(this.state === "stopping" && this.stopReason ? { stopReason: this.stopReason } : {}),
      clients: { authorized: holds.clients },
      bridge: {
        connected: this.sessionStore.hasActiveBridge(),
        worldId: session?.world.id ?? null,
        worldTitle: session?.world.title ?? null,
        ...(refusal ? { versionRefusal: refusal.refusal } : {})
      },
      requests: { pending: holds.pendingRequests },
      approvals: { pending: holds.pendingApprovals },
      protectedResults: {
        count: holds.protectedResults,
        latestExpiresAt: holds.latestExpiresAt === null ? null : new Date(holds.latestExpiresAt).toISOString()
      },
      idle: {
        graceMs: this.managed ? this.idleGraceMs : null,
        exitAt: exitAt === null ? null : new Date(exitAt).toISOString()
      }
    };
  }

  // The busy check, the shutdown record and the state flip run synchronously in one turn so that no
  // client registration or command can interleave between the decision and its persistence.
  requestShutdown({ mode }: { mode: DaemonShutdownMode }): DaemonShutdownDecision {
    const reason: DaemonStopReason =
      mode === "ifIdle" ? "replacement" : mode === "idle" ? "idle" : "explicit";
    if (this.state === "stopping") {
      return { ok: true, instanceId: this.instanceId, reason: this.stopReason ?? reason };
    }
    if (!this.server) {
      return {
        ok: false,
        status: 409,
        code: ERROR_CODES.DAEMON_UNAVAILABLE,
        message: "The daemon is not listening",
        details: { reason: "not_started" }
      };
    }
    if (mode === "ifIdle" || mode === "idle") {
      const holds = this.holdSummary();
      if (!holdsAreEmpty(holds)) {
        return {
          ok: false,
          status: 409,
          code: ERROR_CODES.DAEMON_BUSY,
          message:
            "The daemon still serves clients or protects results, so it was not stopped; wait for them to finish or request an explicit stop with `fvtt-world-cli bridge stop`",
          details: { holds: { ...holds, latestExpiresAt: holds.latestExpiresAt } }
        };
      }
    }
    if (this.stateDir === null) {
      return {
        ok: false,
        status: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message:
          "This daemon has no state directory to record its shutdown in, so a confirmed stop is not possible",
        details: { reason: "no_state_dir" }
      };
    }
    try {
      writeDaemonShutdownFact(this.stateDir, {
        instanceId: this.instanceId,
        reason,
        pid: process.pid,
        at: new Date().toISOString()
      });
    } catch (error) {
      return {
        ok: false,
        status: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: `The daemon could not record its shutdown in ${this.stateDir}, so the stop was not accepted: ${error instanceof Error ? error.message : String(error)}`,
        details: { reason: "shutdown_record_failed", stateDir: this.stateDir }
      };
    }
    this.state = "stopping";
    this.stopReason = reason;
    this.idleTimer?.dispose();
    this.idleTimer = null;
    void this.performShutdown(reason);
    return { ok: true, instanceId: this.instanceId, reason };
  }

  async performShutdown(reason: DaemonStopReason) {
    const unconfirmedApprovals = reason === "explicit" ? await this.drainForExplicitStop() : [];
    const abandonedRequests = this.sessionStore.pendingRequests.size;
    this.tombstoneLostKeyedRequests(this.sessionStore.failPendingForBridge(null, "daemon-stopping"));
    if (unconfirmedApprovals.length > 0 || abandonedRequests > 0) {
      this.logger.warn(
        { unconfirmedApprovals, abandonedRequests },
        "Stopping with pending GM decisions or in-flight requests whose outcome is indeterminate"
      );
    }
    const closeReason = createDaemonStopCloseReason({ instanceId: this.instanceId, reason });
    for (const socket of this.authorizedClientSockets()) {
      socket.close(DAEMON_STOP_CLOSE_CODE, closeReason);
    }
    await this.stop();
  }

  // In-flight requests can raise new GM decisions during the drain, so the set is re-read every pass.
  async drainForExplicitStop(): Promise<string[]> {
    const deadline = Date.now() + this.shutdownDrainMs;
    const requested = new Set<string>();
    const confirmed = new Set<string>();
    let settledCancels = 0;
    let wake: (() => void) | null = null;
    const notify = () => {
      wake?.();
      wake = null;
    };

    for (;;) {
      const bridge = this.sessionStore.activeBridgeSocket;
      const open = this.openApprovalIds().filter((approvalId) => !confirmed.has(approvalId));
      if (bridge) {
        for (const approvalId of open) {
          if (requested.has(approvalId)) continue;
          requested.add(approvalId);
          const requestId = `stop_${randomUUID()}`;
          this.shutdownCancels.set(requestId, {
            approvalId,
            settle: (outcome) => {
              if (outcome) confirmed.add(approvalId);
              settledCancels += 1;
              notify();
            }
          });
          sendJson(bridge, {
            protocolVersion: PROTOCOL_VERSION,
            type: MESSAGE_TYPES.COMMAND_REQUEST,
            id: requestId,
            command: APPROVAL_CANCEL_COMMAND,
            params: { approvalId }
          });
        }
      }
      const cancelsOutstanding = settledCancels < requested.size;
      const decisionsOpen = open.length > 0;
      if (this.sessionStore.pendingRequests.size === 0 && !cancelsOutstanding && !decisionsOpen) break;
      if (Date.now() >= deadline || !bridge) break;
      await new Promise<void>((resolve) => {
        wake = resolve;
        setTimeout(resolve, Math.min(50, Math.max(1, deadline - Date.now())));
      });
    }

    for (const entry of this.shutdownCancels.values()) entry.settle(false);
    this.shutdownCancels.clear();
    return this.openApprovalIds().filter((approvalId) => !confirmed.has(approvalId));
  }

  async handleHttpRequest(request: IncomingMessage, response: ServerResponse) {
    if (this.pairingPage && request.url?.startsWith(PAIRING_PATH_PREFIX)) {
      await this.pairingPage.handle(request, response);
      return;
    }
    if (request.headers.host !== this.listenAuthority) {
      sendHttpError(response, { status: 400, code: ERROR_CODES.INVALID_MESSAGE, message: "Invalid Host" });
      return;
    }
    if (request.headers.origin !== undefined) {
      sendHttpError(response, {
        status: 403,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Browser origins cannot use the daemon control routes"
      });
      return;
    }
    const url = new URL(request.url ?? "/", `http://${this.listenAuthority}`);
    const route = Object.values(DAEMON_HTTP_ROUTES).find((candidate) => candidate === url.pathname);
    if (!route) {
      sendHttpError(response, { status: 404, code: ERROR_CODES.INVALID_MESSAGE, message: "Unknown route" });
      return;
    }
    const expectedMethod = route === DAEMON_HTTP_ROUTES.INFO ? "GET" : "POST";
    if (request.method !== expectedMethod) {
      response.setHeader("allow", expectedMethod);
      sendHttpError(response, {
        status: 405,
        code: ERROR_CODES.INVALID_MESSAGE,
        message: `${route} accepts ${expectedMethod} only`
      });
      return;
    }
    const credential = readBearerCredential(request);
    if (credential === null || !equalSecret(credential, this.config.deviceCredential)) {
      response.setHeader("www-authenticate", "Bearer");
      sendHttpError(response, {
        status: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Invalid device-local client authentication"
      });
      return;
    }

    if (route === DAEMON_HTTP_ROUTES.INFO) {
      sendJsonResponse(response, 200, this.describe());
      return;
    }

    const body = await readJsonBody(request);
    if (!body.ok) {
      sendHttpError(response, body.error);
      return;
    }
    const validation = validateDaemonShutdownRequest(body.value);
    if (!validation.ok) {
      sendHttpError(response, {
        status: 400,
        code: ERROR_CODES.INVALID_PARAMS,
        message: "Invalid shutdown request",
        details: { errors: validation.errors }
      });
      return;
    }
    const { instanceId, mode } = body.value as { instanceId: string; mode: "ifIdle" | "explicit" };
    if (instanceId !== this.instanceId) {
      sendHttpError(response, {
        status: 409,
        code: ERROR_CODES.DAEMON_INSTANCE_CHANGED,
        message:
          "The shutdown request names a different daemon instance; read /daemon/info again before retrying",
        details: { requestedInstanceId: instanceId, instanceId: this.instanceId }
      });
      return;
    }
    if (!this.managed) {
      sendHttpError(response, {
        status: 403,
        code: ERROR_CODES.DAEMON_NOT_MANAGED,
        message:
          "This daemon was started with `fvtt-world-cli bridge serve` without --managed, so it only stops from its own terminal (Ctrl+C or a termination signal)",
        details: { instanceId: this.instanceId }
      });
      return;
    }
    const decision = this.requestShutdown({ mode });
    if (!decision.ok) {
      sendHttpError(response, decision);
      return;
    }
    sendJsonResponse(response, 202, { status: "stopping", instanceId: decision.instanceId });
  }

  getConnectionInfo() {
    return {
      daemonUrl: this.daemonUrl,
      bridge: this.sessionStore.getBridgeStatus()
    };
  }

  async handleMessage(socket: WebSocket, rawMessage: string) {
    const parsed = parseBridgeMessage(rawMessage);
    if (!parsed.ok) {
      this.logger.warn({ error: parsed.error }, "Rejecting invalid JSON bridge message");
      socket.close(1008, "Invalid JSON message");
      return;
    }

    const state = this.connectionStates.get(socket) ?? {
      authorizedCli: false,
      role: "unknown",
      origin: null,
      pairingId: null,
      isAlive: true
    };
    const message = parsed.value as Record<string, unknown>;

    const validationResult = validateTransportMessage(message);
    if (!validationResult.ok) {
      const rejection = (origin: ProtocolMismatchOrigin) =>
        message.protocolVersion !== undefined && message.protocolVersion !== PROTOCOL_VERSION
          ? getProtocolVersionError(String(message.protocolVersion), {
              ...origin,
              reporter: PROTOCOL_COMPONENTS.CLI_DAEMON
            })
          : createProtocolError({
              code: ERROR_CODES.INVALID_MESSAGE,
              message: "Invalid transport message",
              details: { errors: validationResult.errors }
            });
      if (state.role === "unknown" && message.type === MESSAGE_TYPES.CLIENT_HELLO) {
        sendJson(socket, {
          protocolVersion: PROTOCOL_VERSION,
          type: MESSAGE_TYPES.CLIENT_HELLO_ACK,
          ok: false,
          error: rejection(CLI_HELLO_ORIGIN)
        });
      } else if (state.role === "unknown" && message.type === MESSAGE_TYPES.PAIRING_REQUEST) {
        sendJson(socket, {
          protocolVersion: PROTOCOL_VERSION,
          type: MESSAGE_TYPES.PAIRING_RESULT,
          ok: false,
          error: rejection(MODULE_HELLO_ORIGIN)
        });
      } else if (state.role === "unknown" && message.type === MESSAGE_TYPES.BRIDGE_HELLO) {
        const error = rejection(MODULE_HELLO_ORIGIN);
        this.recordBridgeVersionRefusal(state, message, error);
        sendJson(socket, createBridgeHelloAck({ ok: false, error }));
      } else if (state.role === "cli" && message.type === MESSAGE_TYPES.COMMAND_REQUEST) {
        sendJson(
          socket,
          createErrorResponse({
            id: typeof message.id === "string" ? message.id : `invalid_${randomUUID()}`,
            error: rejection(CLI_COMMAND_ORIGIN)
          })
        );
        return;
      } else if (state.role === "cli" && message.type === MESSAGE_TYPES.DAEMON_REQUEST) {
        const id = typeof message.id === "string" && message.id ? message.id : `invalid_${randomUUID()}`;
        const operation =
          typeof message.operation === "string" && message.operation ? message.operation : "unknown";
        sendJson(
          socket,
          daemonEnvelope(
            MESSAGE_TYPES.DAEMON_RESPONSE,
            id,
            operation,
            false,
            undefined,
            rejection(CLI_CONTROL_ORIGIN)
          )
        );
        return;
      }
      socket.close(1008, "Invalid transport message");
      return;
    }

    if (state.role === "unknown" && message.type === MESSAGE_TYPES.CLIENT_HELLO) {
      if (this.state === "stopping") {
        sendJson(socket, {
          protocolVersion: PROTOCOL_VERSION,
          type: MESSAGE_TYPES.CLIENT_HELLO_ACK,
          ok: false,
          error: createProtocolError({
            code: ERROR_CODES.DAEMON_UNAVAILABLE,
            message: "The daemon is stopping and accepts no new clients",
            details: { reason: "stopping", instanceId: this.instanceId, stopReason: this.stopReason }
          })
        });
        socket.close(
          DAEMON_STOP_CLOSE_CODE,
          createDaemonStopCloseReason({ instanceId: this.instanceId, reason: this.stopReason ?? "explicit" })
        );
        return;
      }
      if (state.origin || !equalSecret(String(message.credential), this.config.deviceCredential)) {
        sendJson(socket, {
          protocolVersion: PROTOCOL_VERSION,
          type: MESSAGE_TYPES.CLIENT_HELLO_ACK,
          ok: false,
          error: createProtocolError({
            code: ERROR_CODES.UNAUTHORIZED,
            message: "Invalid device-local client authentication"
          })
        });
        socket.close(1008, "Unauthorized client");
        return;
      }
      state.authorizedCli = true;
      state.role = "cli";
      this.connectionStates.set(socket, state);
      sendJson(socket, { protocolVersion: PROTOCOL_VERSION, type: MESSAGE_TYPES.CLIENT_HELLO_ACK, ok: true });
      return;
    }

    if (state.role === "unknown" && message.type === MESSAGE_TYPES.PAIRING_REQUEST) {
      this.handlePairingRequest(socket, state, message);
      return;
    }

    if (state.role === "unknown" && message.type === MESSAGE_TYPES.BRIDGE_HELLO) {
      this.handleBridgeMessage(socket, message);
      return;
    }

    if (
      state.role === "cli" &&
      (message.type === MESSAGE_TYPES.COMMAND_REQUEST || message.type === MESSAGE_TYPES.DAEMON_REQUEST)
    ) {
      this.handleCliMessage(socket, state, message);
      return;
    }

    if (
      state.role === "bridge" &&
      (message.type === MESSAGE_TYPES.COMMAND_RESPONSE ||
        message.type === MESSAGE_TYPES.DAEMON_REQUEST ||
        message.type === MESSAGE_TYPES.BRIDGE_GOODBYE)
    ) {
      this.handleBridgeMessage(socket, message);
      return;
    }

    socket.close(1008, "Unsupported message type");
  }

  // Only a hello that proves a stored pairing is recorded: any local page can send a hello, and an
  // unauthenticated one must not steer the update guidance shown to the user.
  recordBridgeVersionRefusal(
    state: ConnectionState,
    message: Record<string, unknown>,
    error: { code: string; details?: Record<string, unknown> }
  ) {
    const details = error.details ?? {};
    const { expectedVersion, actualVersion, staleComponent } = details;
    if (
      error.code !== ERROR_CODES.UNSUPPORTED_PROTOCOL_VERSION ||
      typeof actualVersion !== "string" ||
      !REFUSED_VERSION.test(actualVersion) ||
      typeof expectedVersion !== "string" ||
      typeof staleComponent !== "string"
    ) {
      return;
    }
    const pairing = matchHelloPairing(this.config.pairings, state.origin, message);
    if (!pairing) return;
    this.bridgeVersionRefusal = {
      pairingId: pairing.pairingId,
      refusal: { at: new Date().toISOString(), expectedVersion, actualVersion, staleComponent }
    };
  }

  persistConfig(patch: Partial<DaemonOwnedConfig>) {
    const next = { ...this.config, ...patch };
    if (!this.configStore) {
      this.config = next;
      return;
    }
    try {
      this.config = this.configStore.update((current) => {
        const merged: Record<string, unknown> = { ...(current ?? next) };
        for (const key of DAEMON_OWNED_CONFIG_KEYS) {
          if (next[key] === undefined) delete merged[key];
          else merged[key] = next[key];
        }
        return merged;
      });
    } catch (error) {
      if (error instanceof CliConfigError) throw error;
      throw new CliConfigError(
        `Could not save the CLI config at ${this.configStore.getConfigPath()}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error }
      );
    }
  }

  handlePairingRequest(socket: WebSocket, state: ConnectionState, message: Record<string, unknown>) {
    const identity = message.identity as any;
    if (!state.origin || !identity.user.isGM) {
      sendJson(socket, {
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.PAIRING_RESULT,
        ok: false,
        error: createProtocolError({ code: ERROR_CODES.INVALID_MESSAGE, message: "Invalid pairing request" })
      });
      socket.close(1008, "Invalid pairing request");
      return;
    }
    for (const [code, pending] of this.pendingPairings) {
      if (pending.expiresAt <= Date.now()) this.pendingPairings.delete(code);
      else if (
        pending.origin === state.origin &&
        pending.identity.world.id === identity.world.id &&
        pending.identity.user.id === identity.user.id &&
        pending.identity.client.id === identity.client.id
      )
        this.pendingPairings.delete(code);
    }
    if (this.pendingPairings.size >= PAIRING_PENDING_MAX) {
      sendJson(socket, {
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.PAIRING_RESULT,
        ok: false,
        error: createProtocolError({
          code: ERROR_CODES.BRIDGE_BUSY,
          message: "Too many pending pairing requests"
        })
      });
      return;
    }
    const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    let code = "";
    do {
      code = Array.from(randomBytes(8), (byte) => alphabet[byte % alphabet.length]).join("");
    } while (this.pendingPairings.has(code));
    const expiresAt = Date.now() + PAIRING_REQUEST_TTL_MS;
    const entry = { code, socket, origin: state.origin, expiresAt, identity };
    this.pendingPairings.set(code, entry);
    state.role = "pairing";
    this.connectionStates.set(socket, state);
    sendJson(socket, {
      protocolVersion: PROTOCOL_VERSION,
      type: MESSAGE_TYPES.PAIRING_PENDING,
      code,
      expiresAt: new Date(expiresAt).toISOString()
    });
    const terminalWaiting = this.awaitWaiters.size > 0;
    this.resolveAwaitWaiters(entry);
    if (!terminalWaiting) this.autoOpenPairingPage();
  }

  publicPairing(entry: PersistedCliConfigV3["pairings"][number]) {
    const { credentialDigest: _credentialDigest, ...publicEntry } = entry;
    return { ...publicEntry, status: this.activePairingId === entry.pairingId ? "active" : "inactive" };
  }

  releaseActiveBridge(socket: WebSocket, closeCode: number, closeReason: string) {
    if (this.sessionStore.activeBridgeSocket !== socket) return;
    this.activePairingId = null;
    this.leasePairingId = null;
    this.leaseExpiresAt = 0;
    const state = this.connectionStates.get(socket);
    if (state) {
      // The stamp has to happen here, before pairingId is cleared: this method releases the slot
      // ahead of the close, so the socket's own close handler no longer knows which pairing it was.
      this.stampPairingLastSeen(state.pairingId);
      state.role = "unknown";
      state.pairingId = null;
    }
    this.tombstoneLostKeyedRequests(this.sessionStore.removeSocket(socket));
    socket.close(closeCode, closeReason);
  }

  stampPairingLastSeen(pairingId: string | null) {
    if (!pairingId) return;
    // Stamp only a record that still exists: a pairing deleted while its browser was connected must
    // not come back through that browser's own disconnect.
    if (!this.config.pairings.some((entry) => entry.pairingId === pairingId)) return;
    const lastSeenAt = new Date().toISOString();
    try {
      this.persistConfig({
        pairings: this.config.pairings.map((entry) =>
          entry.pairingId === pairingId ? { ...entry, lastSeenAt } : entry
        )
      });
    } catch (error) {
      this.logger.warn(
        { pairingId, ...describeFailure(error) },
        "The pairing last-seen time could not be saved"
      );
    }
  }

  findReplacedPairing(pending: PendingPairingEntry) {
    return this.config.pairings.find(
      (entry) =>
        entry.origin === pending.origin &&
        entry.worldId === pending.identity.world.id &&
        entry.userId === pending.identity.user.id &&
        entry.clientId === pending.identity.client.id
    );
  }

  describePendingPairing(entry: PendingPairingEntry) {
    const replaces = this.findReplacedPairing(entry);
    return {
      code: entry.code,
      expiresAt: new Date(entry.expiresAt).toISOString(),
      origin: entry.origin,
      worldId: entry.identity.world.id,
      worldTitle: entry.identity.world.title,
      userId: entry.identity.user.id,
      userName: entry.identity.user.name,
      clientId: entry.identity.client.id,
      label: entry.identity.client.label,
      moduleVersion: entry.identity.moduleVersion,
      originPaired: this.config.pairings.some((pairing) => pairing.origin === entry.origin),
      replaces: replaces
        ? {
            pairingId: replaces.pairingId,
            label: replaces.label,
            createdAt: replaces.createdAt,
            lastSeenAt: replaces.lastSeenAt
          }
        : null
    };
  }

  pairingPageUrl() {
    if (!this.config.pairingConsoleToken)
      this.persistConfig({ pairingConsoleToken: randomBytes(32).toString("base64url") });
    return `http://${new URL(this.daemonUrl).host}${PAIRING_PATH_PREFIX}${this.config.pairingConsoleToken}`;
  }

  openPairingPage(trigger: PairingPageOpenTrigger) {
    if (this.pairingPageOpening) return this.pairingPageOpening;
    const opening: Promise<PairingPageOpen> = this.attemptPairingPageOpen(trigger)
      .then((attempt) => {
        if (this.pairingPageOpening === opening) this.lastPairingPageOpen = attempt;
        return attempt;
      })
      .finally(() => {
        if (this.pairingPageOpening === opening) this.pairingPageOpening = null;
      });
    this.pairingPageOpening = opening;
    return opening;
  }

  async resolvePairingPageOpen(
    onLateFailure: (outcome: BrowserOpenFailure) => void
  ): Promise<BrowserOpenOutcome> {
    if (!this.openBrowser) return { opened: false, reason: "no_opener" };
    let url: string;
    try {
      url = this.pairingPageUrl();
    } catch {
      return { opened: false, reason: "config_error" };
    }
    try {
      return await this.openBrowser(url, onLateFailure);
    } catch {
      return { opened: false, reason: "opener_failed" };
    }
  }

  async attemptPairingPageOpen(trigger: PairingPageOpenTrigger): Promise<PairingPageOpen> {
    const at = new Date().toISOString();
    const record = (outcome: BrowserOpenOutcome): PairingPageOpen => {
      if (!outcome.opened) this.logger.warn({ trigger, ...outcome }, "The pairing page could not be opened");
      return { at, trigger, ...outcome };
    };
    let attempt: PairingPageOpen | undefined;
    attempt = record(
      await this.resolvePairingPageOpen((late) => {
        if (attempt && this.lastPairingPageOpen === attempt) this.lastPairingPageOpen = record(late);
      })
    );
    return attempt;
  }

  autoOpenPairingPage() {
    if (!this.pairingAutoOpen || !this.openBrowser) return;
    const now = Date.now();
    if (now - this.lastAutoOpenAt < PAIRING_AUTO_OPEN_INTERVAL_MS) return;
    this.lastAutoOpenAt = now;
    void this.openPairingPage("automatic");
  }

  runDaemonOperation(operation: PairingOperation, params: Record<string, unknown>) {
    return new Promise<PairingOperationOutcome>((resolve) => {
      this.invokeDaemonOperation(
        operation,
        params,
        (result) => resolve({ ok: true, result }),
        (code, message, details = {}) => resolve({ ok: false, error: { code, message, details } }),
        null
      );
    });
  }

  invokeDaemonOperation(
    operation: string,
    params: Record<string, unknown>,
    respond: DaemonOperationRespond,
    reject: DaemonOperationReject,
    socket: WebSocket | null
  ) {
    try {
      this.daemonOperations[operation](params, respond, reject, socket);
    } catch (error) {
      this.logger.warn(
        { operation, ...describeFailure(error) },
        "A control operation could not be completed"
      );
      if (error instanceof CliConfigError)
        reject(
          ERROR_CODES.INTERNAL_ERROR,
          "The local helper could not read or save its config file, so the operation changed nothing",
          { reason: "config_error" }
        );
      else reject(ERROR_CODES.INTERNAL_ERROR, "The local helper could not complete the operation");
    }
  }

  livePendingPairings() {
    return [...this.pendingPairings.values()].filter((entry) => entry.expiresAt > Date.now());
  }

  dropAwaitWaiters(matches: (waiter: AwaitWaiter) => boolean) {
    for (const waiter of this.awaitWaiters) {
      if (!matches(waiter)) continue;
      clearTimeout(waiter.timer);
      this.awaitWaiters.delete(waiter);
    }
  }

  resolveAwaitWaiters(entry: PendingPairingEntry) {
    for (const waiter of this.awaitWaiters) {
      clearTimeout(waiter.timer);
      this.awaitWaiters.delete(waiter);
      waiter.settle(entry);
    }
  }

  createDaemonOperations(): Record<string, DaemonOperationHandler> {
    const operations: Record<string, DaemonOperationHandler> = Object.create(null);

    operations["auth.status"] = (params, respond) => {
      respond({
        bridge: this.sessionStore.getBridgeStatus(),
        pairings: this.config.pairings.map((entry) => this.publicPairing(entry))
      });
    };

    operations["auth.pending"] = (params, respond) => {
      respond({
        pending: this.livePendingPairings().map((entry) => this.describePendingPairing(entry)),
        lastPageOpen: this.lastPairingPageOpen
      });
    };

    operations["auth.await"] = (params, respond, _reject, socket) => {
      const [earliest] = this.livePendingPairings();
      if (earliest) {
        respond({ request: this.describePendingPairing(earliest) });
        return;
      }
      const parkMs = Math.min(
        typeof params.timeoutMs === "number" ? params.timeoutMs : AUTH_AWAIT_PARK_CAP_MS,
        AUTH_AWAIT_PARK_CAP_MS
      );
      const waiter: AwaitWaiter = {
        socket,
        timer: setTimeout(() => {
          this.awaitWaiters.delete(waiter);
          respond({ request: null });
        }, parkMs),
        settle: (entry) => respond({ request: this.describePendingPairing(entry) })
      };
      this.awaitWaiters.add(waiter);
    };

    operations["auth.approve"] = (params, respond, reject) => {
      const live = this.livePendingPairings();
      const code = typeof params.code === "string" ? params.code : live.length === 1 ? live[0].code : null;
      if (!code) {
        reject(ERROR_CODES.INVALID_PARAMS, "A pairing code is required when multiple requests are pending", {
          candidates: live.map((entry) => entry.code)
        });
        return;
      }

      const pending = this.pendingPairings.get(code);
      if (!pending) {
        reject(ERROR_CODES.PAIRING_NOT_FOUND, "Pairing request not found");
        return;
      }
      if (pending.expiresAt <= Date.now()) {
        this.pendingPairings.delete(code);
        reject(ERROR_CODES.PAIRING_EXPIRED, "Pairing request expired");
        return;
      }

      const credential = randomBytes(32).toString("base64url");
      const now = new Date().toISOString();
      const existing = this.findReplacedPairing(pending);
      const pairingId = existing?.pairingId ?? randomUUID();
      const record = {
        pairingId,
        clientId: pending.identity.client.id,
        label: pending.identity.client.label,
        origin: pending.origin,
        worldId: pending.identity.world.id,
        worldTitle: pending.identity.world.title,
        userId: pending.identity.user.id,
        userName: pending.identity.user.name,
        createdAt: existing?.createdAt ?? now,
        lastSeenAt: now,
        credentialDigest: digestCredential(credential)
      };
      this.persistConfig({
        pairings: [...this.config.pairings.filter((entry) => entry.pairingId !== pairingId), record]
      });
      this.pendingPairings.delete(code);
      sendJson(pending.socket, {
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.PAIRING_RESULT,
        ok: true,
        pairingId,
        credential
      });
      respond({ pairing: this.publicPairing(record), replaced: existing !== undefined });
    };

    operations["auth.deny"] = (params, respond, reject) => {
      const code = String(params.code ?? "");
      const pending = this.pendingPairings.get(code);
      if (!pending) {
        reject(ERROR_CODES.PAIRING_NOT_FOUND, "Pairing request not found");
        return;
      }

      this.pendingPairings.delete(code);
      sendJson(pending.socket, {
        protocolVersion: PROTOCOL_VERSION,
        type: MESSAGE_TYPES.PAIRING_RESULT,
        ok: false,
        error: createProtocolError({ code: ERROR_CODES.UNAUTHORIZED, message: "Pairing denied" })
      });
      respond({ denied: true });
    };

    operations["auth.list"] = (params, respond) => {
      respond({ pairings: this.config.pairings.map((entry) => this.publicPairing(entry)) });
    };

    operations["auth.prune"] = (params, respond) => {
      const olderThanDays =
        typeof params.olderThanDays === "number" ? params.olderThanDays : AUTH_PRUNE_DEFAULT_DAYS;
      const cutoff = pairingPruneCutoffAt(olderThanDays);
      const leaseHolder =
        this.leasePairingId && Date.now() < this.leaseExpiresAt ? this.leasePairingId : null;
      const removed = this.config.pairings.filter(
        (entry) =>
          entry.pairingId !== this.activePairingId &&
          entry.pairingId !== leaseHolder &&
          Date.parse(entry.lastSeenAt) < cutoff
      );
      const pruned = removed.map((entry) => this.publicPairing(entry));
      if (removed.length > 0) {
        const removedIds = new Set(removed.map((entry) => entry.pairingId));
        this.persistConfig({
          pairings: this.config.pairings.filter((entry) => !removedIds.has(entry.pairingId))
        });
      }
      respond({ olderThanDays, pruned });
    };

    operations["auth.revoke"] = (params, respond, reject) => {
      const pairingId = String(params.pairingId);
      if (!this.config.pairings.some((entry) => entry.pairingId === pairingId)) {
        reject(ERROR_CODES.PAIRING_NOT_FOUND, "Pairing not found");
        return;
      }

      this.persistConfig({
        pairings: this.config.pairings.filter((entry) => entry.pairingId !== pairingId)
      });
      respond({ revoked: true, pairingId });
      if (this.activePairingId === pairingId && this.sessionStore.activeBridgeSocket) {
        this.releaseActiveBridge(this.sessionStore.activeBridgeSocket, 1008, "Pairing revoked");
      }
    };

    operations["auth.rotate-client"] = (params, respond) => {
      this.persistConfig({
        deviceCredential: randomBytes(32).toString("base64url"),
        pairingConsoleToken: undefined
      });
      this.pairingPageOpening = null;
      const rotatedSockets = this.authorizedClientSockets();
      respond({ rotated: true });
      setTimeout(() => {
        for (const client of rotatedSockets) client.close(1008, "Client credential rotated");
      }, 0);
    };

    operations["auth.open"] = (params, respond, reject) => {
      void this.openPairingPage("explicit").then((attempt) => {
        if (attempt.opened) {
          respond({ opened: true });
          return;
        }
        reject(
          ERROR_CODES.PAIRING_OPEN_FAILED,
          "The local helper could not open the pairing page in a browser; call it again to retry",
          { reason: attempt.reason, ...(attempt.cause === undefined ? {} : { cause: attempt.cause }) }
        );
      });
    };

    operations["bridge.release"] = (params, respond) => {
      this.leasePairingId = null;
      this.leaseExpiresAt = 0;
      const active = this.sessionStore.activeBridgeSocket;
      if (active) this.releaseActiveBridge(active, BRIDGE_RELEASE_CLOSE_CODE, BRIDGE_RELEASE_CLOSE_REASON);
      respond({ released: true });
    };

    return operations;
  }

  handleDaemonRequest(socket: WebSocket, message: Record<string, unknown>) {
    const id = typeof message.id === "string" ? message.id : randomUUID();
    const operation = String(message.operation);
    const params = (message.params ?? {}) as Record<string, unknown>;
    const respond = (result: unknown) =>
      sendJson(socket, daemonEnvelope(MESSAGE_TYPES.DAEMON_RESPONSE, id, operation, true, result));
    const reject = (code: string, text: string, details: Record<string, unknown> = {}) =>
      sendJson(
        socket,
        daemonEnvelope(
          MESSAGE_TYPES.DAEMON_RESPONSE,
          id,
          operation,
          false,
          undefined,
          createProtocolError({ code, message: text, details })
        )
      );

    if (!this.daemonOperations[operation]) {
      reject(ERROR_CODES.UNKNOWN_COMMAND, `Unknown daemon operation: ${String(operation)}`);
      return;
    }

    this.invokeDaemonOperation(operation, params, respond, reject, socket);
  }

  handleBridgeMessage(socket: WebSocket, message: Record<string, unknown>) {
    if (message.type === MESSAGE_TYPES.DAEMON_REQUEST) {
      const state = this.connectionStates.get(socket);
      const params = message.params as Record<string, unknown>;
      if (
        state?.role === "bridge" &&
        state.pairingId &&
        message.operation === "auth.revoke" &&
        params.pairingId === state.pairingId
      ) {
        this.handleDaemonRequest(socket, message);
      } else socket.close(1008, "Bridge control operation not allowed");
      return;
    }
    if (message.type === MESSAGE_TYPES.BRIDGE_GOODBYE) {
      const state = this.connectionStates.get(socket);
      if (
        state?.role === "bridge" &&
        state.pairingId === this.activePairingId &&
        this.sessionStore.activeBridgeSocket === socket
      ) {
        this.releaseActiveBridge(socket, 1000, "Bridge goodbye");
      } else {
        socket.close(1008, "Bridge goodbye not authorized");
      }
      return;
    }
    if (message.type === MESSAGE_TYPES.BRIDGE_HELLO) {
      const state = this.connectionStates.get(socket);
      const pairing = matchHelloPairing(this.config.pairings, state?.origin ?? null, message);
      const newSession = message.session as BridgeSessionInfo;
      if (!state || !pairing) {
        sendJson(
          socket,
          createBridgeHelloAck({
            ok: false,
            error: createProtocolError({
              code: ERROR_CODES.UNAUTHORIZED,
              message: "Bridge pairing credential or identity mismatch"
            })
          })
        );
        socket.close(1008, "Unauthorized bridge");
        return;
      }

      const leaseBusy =
        this.leasePairingId && this.leasePairingId !== pairing.pairingId && Date.now() < this.leaseExpiresAt;
      if ((this.activePairingId && this.activePairingId !== pairing.pairingId) || leaseBusy) {
        // The credential check above already passed, so this browser proved it is still in use even
        // though it never reaches the success stamp and its socket carries no pairing id to close on.
        this.stampPairingLastSeen(pairing.pairingId);
        sendJson(
          socket,
          createBridgeHelloAck({
            ok: false,
            error: createProtocolError({
              code: ERROR_CODES.BRIDGE_BUSY,
              message: "Another pairing owns the active bridge slot"
            })
          })
        );
        socket.close(1008, "Bridge busy");
        return;
      }
      this.activePairingId = pairing.pairingId;
      this.leasePairingId = null;
      state.role = "bridge";
      state.pairingId = pairing.pairingId;
      this.connectionStates.set(socket, state);
      this.stampPairingLastSeen(pairing.pairingId);

      const idempotencyScope = `${pairing.pairingId}:${pairing.origin}:${newSession.world.id}`;
      if (this.cachedWorldId !== null && this.cachedWorldId !== idempotencyScope) {
        this.idempotencyCache.clear();
        this.approvalLinks.clear();
        this.pendingApprovals.clear();
      }
      for (const tracked of this.pendingApprovals.values()) tracked.pollId = null;
      this.cachedWorldId = idempotencyScope;
      const { lostKeyedRequests } = this.sessionStore.registerBridge(socket, newSession);
      this.bridgeVersionRefusal = null;
      this.tombstoneLostKeyedRequests(lostKeyedRequests);
      sendJson(
        socket,
        createBridgeHelloAck({
          ok: true,
          limits: { uploadBytes: this.uploadLimitBytes, wsMaxPayloadBytes: this.wsMaxPayloadBytes }
        })
      );
      return;
    }

    if (!isCommandResponseEnvelope(message, ACCEPTED_BRIDGE_RESPONSE_TYPES)) {
      this.logger.warn({ message }, "Ignoring non-response message from bridge socket");
      return;
    }

    const shutdownCancel = this.shutdownCancels.get(message.id);
    if (shutdownCancel) {
      this.shutdownCancels.delete(message.id);
      const status = (message.result as { status?: unknown } | undefined)?.status;
      const confirmed = message.ok === true && (status === "cancelled" || status === "resolved");
      if (confirmed) {
        this.approvalLinks.settle(readApprovalSettlement(APPROVAL_CANCEL_COMMAND, message));
        this.pendingApprovals.delete(shutdownCancel.approvalId);
      }
      shutdownCancel.settle(confirmed);
      return;
    }

    const trackedPoll = [...this.pendingApprovals.values()].find((tracked) => tracked.pollId === message.id);
    if (trackedPoll && socket !== this.sessionStore.activeBridgeSocket) return;
    if (trackedPoll) trackedPoll.pollId = null;
    const {
      command: forwardedCommand,
      idempotency,
      worldId: matchedWorldId
    } = this.sessionStore.resolveResponse(message);
    const command = trackedPoll ? APPROVAL_AWAIT_COMMAND : forwardedCommand;
    const inScope =
      socket === this.sessionStore.activeBridgeSocket ||
      (matchedWorldId !== null && matchedWorldId === this.cachedWorldId);
    if (!inScope) {
      return;
    }

    this.trackApprovalOutcome(command, message);

    if (idempotency && message.ok === true) {
      this.idempotencyCache.storeIfAbsent(idempotency.key, idempotency.fingerprint, message);
      this.approvalLinks.release(idempotency.key);
      return;
    }

    if (idempotency) {
      const pendingApproval = readPendingApprovalDetails(message);
      if (pendingApproval) {
        this.approvalLinks.record({
          key: idempotency.key,
          fingerprint: idempotency.fingerprint,
          pendingResponse: message,
          ...pendingApproval
        });
        return;
      }
      this.approvalLinks.release(idempotency.key);
      return;
    }

    const settlement = readApprovalSettlement(command, message);
    const promoted = this.approvalLinks.settle(settlement);
    if (promoted && settlement.kind === "promote") {
      this.idempotencyCache.storeIfAbsent(promoted.key, promoted.fingerprint, settlement.response);
    }
  }

  trackApprovalOutcome(command: string | null, message: CommandResponseEnvelope) {
    const pendingApproval = readPendingApprovalDetails(message);
    if (pendingApproval) {
      this.pendingApprovals.set(pendingApproval.approvalId, {
        pollId: null,
        polledAt: 0
      });
      return;
    }
    const report = message.result as { approvalId?: string; status?: string } | undefined;
    if (command === APPROVAL_CANCEL_COMMAND && message.ok && report?.status === "executing") return;
    if (
      command === APPROVAL_CANCEL_COMMAND &&
      message.ok &&
      report?.status === "resolved" &&
      report.approvalId
    ) {
      this.pendingApprovals.delete(report.approvalId);
      return;
    }
    const settlement = readApprovalSettlement(command, message);
    if (settlement.kind !== "none") this.pendingApprovals.delete(settlement.approvalId);
  }

  tombstoneLostKeyedRequests(lostKeyedRequests: LostKeyedRequest[]) {
    for (const lost of lostKeyedRequests) {
      if (lost.worldId !== this.cachedWorldId) {
        this.approvalLinks.release(lost.key);
        continue;
      }
      if (this.idempotencyCache.lookup(lost.key, lost.fingerprint).status !== "miss") {
        this.approvalLinks.release(lost.key);
        continue;
      }
      this.approvalLinks.recordLostInFlight({
        key: lost.key,
        fingerprint: lost.fingerprint,
        retainMs: this.idempotencyCache.ttlMs
      });
    }
  }

  handleCliMessage(socket: WebSocket, state: ConnectionState, message: Record<string, unknown>) {
    const requestId = typeof message.id === "string" ? message.id : `invalid_${randomUUID()}`;

    if (!state.authorizedCli) {
      sendJson(
        socket,
        createErrorResponse({
          id: requestId,
          error: createProtocolError({
            code: ERROR_CODES.UNAUTHORIZED,
            message: "CLI credential is missing or invalid"
          })
        })
      );
      socket.close(1008, "Unauthorized CLI client");
      return;
    }

    if (message.type === MESSAGE_TYPES.DAEMON_REQUEST) {
      this.handleDaemonRequest(socket, message);
      return;
    }

    if (this.state === "stopping") {
      sendJson(
        socket,
        createErrorResponse({
          id: requestId,
          error: createProtocolError({
            code: ERROR_CODES.DAEMON_UNAVAILABLE,
            message: `The daemon is stopping and forwarded nothing for ${String(message.command)}; the world is unchanged by this request`,
            details: { reason: "stopping", instanceId: this.instanceId, stopReason: this.stopReason }
          })
        })
      );
      return;
    }

    const params = (message.params ?? {}) as Record<string, unknown>;
    const idempotencyKey = typeof params.idempotencyKey === "string" ? params.idempotencyKey : null;
    let idempotency: { key: string; fingerprint: string } | undefined;

    if (idempotencyKey && params.dryRun !== true) {
      const fingerprint = computeRequestFingerprint(String(message.command), params);
      const lookup = this.idempotencyCache.lookup(idempotencyKey, fingerprint);

      if (lookup.status === "hit") {
        sendJson(socket, { ...lookup.response, id: requestId });
        return;
      }

      if (lookup.status === "conflict") {
        sendJson(
          socket,
          idempotencyConflict(
            requestId,
            String(message.command),
            idempotencyKey,
            "resend the byte-identical original request to fetch its cached result"
          )
        );
        return;
      }

      const link = this.approvalLinks.lookup(idempotencyKey, fingerprint);

      if (link.status === "conflict") {
        sendJson(
          socket,
          idempotencyConflict(
            requestId,
            String(message.command),
            idempotencyKey,
            link.approvalId === null
              ? "verify world state and use a fresh idempotencyKey"
              : "resend the byte-identical original request to keep waiting on the approval it already created"
          )
        );
        return;
      }

      if (link.status === "lost-in-flight") {
        sendJson(
          socket,
          createErrorResponse({
            id: requestId,
            error: createProtocolError({
              code: ERROR_CODES.BRIDGE_DISCONNECTED,
              message: `Idempotency key "${idempotencyKey}" belongs to a ${message.command} request that was already forwarded to Foundry when the bridge session ended, so this daemon never learned whether it ran: it may have changed the world, and it may already be waiting on a GM approval that is still actionable. Read the documents that request would have written before anything else, report what you found, and send the command again only under a fresh idempotencyKey.`,
              details: {
                reason: "lost-in-flight",
                command: message.command,
                idempotencyKey
              }
            })
          })
        );
        return;
      }

      if (link.status === "pending") {
        sendJson(socket, {
          ...link.response,
          id: requestId,
          error: {
            ...link.response.error,
            details: { ...link.response.error?.details, createdForRequest: false }
          }
        });
        return;
      }

      if (link.status === "indeterminate") {
        sendJson(
          socket,
          createErrorResponse({
            id: requestId,
            error: createProtocolError({
              code: ERROR_CODES.APPROVAL_UNKNOWN,
              message: `Idempotency key "${idempotencyKey}" belongs to a ${message.command} request whose GM approval ended without a readable outcome, so this daemon cannot say whether it ran: it may never have started, or it may have completed and changed the world. Read the documents that request would have written before anything else, report what you found, and send the command again only under a fresh idempotencyKey.`,
              details: {
                command: message.command,
                idempotencyKey,
                approvalId: link.approvalId
              }
            })
          })
        );
        return;
      }

      if (this.cachedWorldId !== null) {
        const inFlight = this.sessionStore.findInFlight(this.cachedWorldId, idempotencyKey);
        if (inFlight) {
          if (inFlight.fingerprint === fingerprint) {
            const coalesced = this.sessionStore.addWaiter(inFlight.requestId, {
              clientSocket: socket,
              requestId
            });
            if (coalesced) {
              return;
            }
            // The in-flight entry vanished between findInFlight and addWaiter — fall
            // through and forward as a fresh request.
          } else {
            sendJson(
              socket,
              idempotencyConflict(
                requestId,
                String(message.command),
                idempotencyKey,
                "resend the byte-identical original request to coalesce onto the in-flight one",
                "is already in flight for"
              )
            );
            return;
          }
        }
      }

      if (this.cachedWorldId !== null) {
        const reserved = this.approvalLinks.reserve({
          key: idempotencyKey,
          fingerprint,
          retainMs: this.requestTimeoutMs + this.idempotencyCache.ttlMs
        });
        if (!reserved.ok && reserved.reason === "conflict") {
          sendJson(
            socket,
            idempotencyConflict(
              requestId,
              String(message.command),
              idempotencyKey,
              "resend the byte-identical original request to reuse the reservation it already holds",
              "is still reserved for"
            )
          );
          return;
        }

        if (!reserved.ok) {
          sendJson(
            socket,
            createErrorResponse({
              id: requestId,
              error: createProtocolError({
                code: ERROR_CODES.IDEMPOTENCY_STORE_FULL,
                message: `This daemon is holding its maximum of ${this.approvalLinks.maxEntries} indeterminate idempotency keys, so it cannot guarantee that a ${message.command} request forwarded under key "${idempotencyKey}" would stay deduplicated if the bridge session ended mid-flight; nothing was forwarded and the world is unchanged. Retry once earlier keys settle or their dedupe window expires.`,
                details: { command: message.command, idempotencyKey }
              })
            })
          );
          return;
        }
      }

      idempotency = { key: idempotencyKey, fingerprint };
    }

    const result = this.sessionStore.forwardRequest({
      request: message as unknown as CommandRequestEnvelope,
      clientSocket: socket,
      requestTimeoutMs: this.requestTimeoutMs,

      retentionMs: this.idempotencyCache.ttlMs,
      ...(idempotency ? { idempotency } : {}),

      ...(idempotency && this.cachedWorldId !== null ? { worldId: this.cachedWorldId } : {})
    });

    if (!result.ok) {
      if (idempotency) {
        this.approvalLinks.release(idempotency.key);
      }
      sendJson(
        socket,
        createErrorResponse({
          id: requestId,
          error: result.error
        })
      );
    }
  }
}

export function createBridgeDaemon(options?: BridgeDaemonOptions) {
  return new BridgeDaemon(options);
}
