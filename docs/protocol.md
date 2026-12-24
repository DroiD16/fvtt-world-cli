# Protocol

This reference defines the integration contract between local clients, the daemon, and the
Foundry bridge. For CLI workflows, use [Commands](commands.md).

Exact command and frame schemas come from the [protocol registry](../packages/protocol/src/commands.js)
and [family schemas](../packages/protocol/src/schemas/). The [constants](../packages/protocol/src/constants.js)
define error codes, timeouts, and limits. Inspect the installed version with `commands --json` and
`schema <command>`; use `system info --json` for connected-runtime details.

## Versioning

The protocol version equals the product release version. Every transport message carries it, and all
components in one installation must match exactly. The daemon and Foundry module reject a mismatch
instead of negotiating a subset of the contract.

The one exception is the pair of [process control routes](#process-control-routes). They report
and stop the local daemon process, carry no protocol version, and keep one contract across
releases, so a newer CLI can inspect and replace an older daemon. They reach no world command.
The [pairing page routes](#pairing-page-routes) are not part of that exception: they belong to one
release, like the control operations they call, and their API calls carry the page's protocol
version.

## Transport model

The daemon listens on a loopback WebSocket endpoint. Credentials never appear in URLs. A local
client has no browser Origin and authenticates with `client.hello` as its first message. Browser
sockets require an exact HTTP(S) Origin and may only request pairing or a bridge session.

The daemon imposes a first-frame deadline and assigns no role before authentication succeeds.
Every message has a closed top-level schema. Malformed openings close immediately; later malformed
messages return `INVALID_MESSAGE` where possible. An authenticated local client may continue after
a correlated control-request error.

## Size limits

The upload limit and the transport frame limit are distinct: the first bounds raw upload content
and the raw size of a `file.read`, the second accounts for encoding and envelope overhead and is
never lower than what legitimate large read responses require. The daemon advertises its effective
limits during the handshake, and the bridge checks response size before sending, so an oversized
response, or one the browser cannot serialize, returns `PAYLOAD_TOO_LARGE` instead of destroying the
shared session. A persisted upload-limit change is applied to the transport only after the daemon
restarts.

## Pairing

Pairing is the one-time exchange that lets a GM browser become a bridge. Its guarantees:

- a pending request is bound to the socket that made it and disappears when that socket closes;
- pairing codes expire after a bounded interval;
- the daemon persists only a digest of the bridge credential; the clear credential is delivered
  exactly once, to the requesting socket, only after the digest has been persisted;
- approving the same Origin/world/user/client again re-pairs that client's existing profile by
  rotating its credential instead of accumulating duplicates;
- expiry, denial, socket close, and daemon shutdown end the pending attempt.

### Client identity

Pairing identity includes a `client` object with a persistent `id` and human-readable `label`.
Records are unique per Origin, world, user, and client id. Re-pairing one browser does not affect
another browser using the same GM account.

- `id` accepts 8 to 64 hexadecimal characters and dashes.
- `label` accepts 1 to 64 Unicode characters, excluding whitespace-only values, C0/C1 controls,
  zero-width characters, bidirectional controls, and Unicode tags.
- Labels need not be unique. Changing a stored label requires re-pairing.

The bridge hello carries `clientId`, `pairingId`, and `credential`. A client id mismatch returns
`UNAUTHORIZED`. The label is not resent; the stored pairing owns it.

## Daemon control

Authenticated local clients manage pairings and bridge ownership through closed control requests.
Responses repeat the correlation id and operation. The protocol package defines the operation
registry; the [command guide](commands.md#authorization-commands) covers operator use.

`auth.pending` returns `{ pending, lastPageOpen }`. Each pending entry carries `code`, `expiresAt`,
`origin`, `worldId`, `worldTitle`, `userId`, `userName`, `clientId`, `label`, `moduleVersion`,
`originPaired`, and `replaces`. `originPaired` is false when no stored pairing uses the request's
Origin. `replaces` is `null`, or `{ pairingId, label, createdAt, lastSeenAt }` of the stored
pairing that approving this request would re-pair. `lastPageOpen` is `null` until the daemon first
tries to open the pairing page, then `{ at, trigger, opened }` with `trigger` `automatic` or
`explicit`, plus `reason` and an optional `cause` when `opened` is false. `auth.approve` returns
`{ pairing, replaced }`, where `replaced` tells whether an existing profile was re-paired.

`auth.await` returns the earliest live pending request in the public `auth.pending` entry shape, without
credentials. With no pending request, it parks until one arrives or a bounded wait expires with an
empty result. `timeoutMs` can shorten but not exceed the daemon's poll cap. A new request answers
all parked waiters; socket closure removes that client's waiter. A request that answers at least
one parked waiter does not open the pairing page automatically; `auth.open` is unaffected.

`auth.prune` accepts a non-negative `olderThanDays`, defaulting to 30. It removes records older than
the cutoff according to `lastSeenAt`, excluding the active pairing and a live reconnect-lease
holder. Approval, authenticated hellos, and disconnects refresh this timestamp. A valid hello
rejected with `BRIDGE_BUSY` refreshes it; an unauthorized hello does not.

The result is `{ olderThanDays, pruned }`, with removed records in the public `auth.list` shape.
The daemon computes the set at execution time, so an earlier candidate list is advisory and can
omit a record that later crosses the cutoff.

`auth.open` takes empty params and asks the daemon to open the pairing page in the default
browser. It needs no bridge session. The daemon builds the page address itself, creating the page
token on first use, and never returns the address or token. Success is `{ opened: true }` and means
only that the system opener accepted the address. A failure is `PAIRING_OPEN_FAILED` with
`details.reason`: `no_opener` when the daemon was started without one, `config_error` when the
daemon could not read the config file or save a new page token to it, `opener_unavailable` when
the opener program could not start, or `opener_failed` when it exited with an error. `details.cause`
carries the error code or exit status when known. Concurrent calls share one opener attempt; an
explicit call is not subject to the automatic once-per-minute limit. The MCP `pairing_open` tool is a
thin adapter over this operation.

`auth.rotate-client` replaces the device credential and also discards the pairing page token. An
opener attempt still running at that moment no longer counts: the next `auth.open` starts a new
attempt with the new token, and the old attempt's result does not replace the new one in
`lastPageOpen`.

An operation that changes the config file saves the change before it takes effect. When the daemon
cannot read or save the file, for example because another process has held `config.json.lock` for
five seconds, the operation returns `INTERNAL_ERROR` with `details.reason: "config_error"` and
changes nothing. A failed `auth.rotate-client` leaves the old credential and page token valid, and
a failed `auth.revoke` or `auth.prune` keeps the pairings. Any other unexpected failure returns
`INTERNAL_ERROR` without that reason. The daemon keeps serving either way.

The active authenticated bridge may use only one control operation: revoking its own pairing.
It deletes its local credential only after a correlated successful revocation response. A failed
revocation retains the credential for retry.

### Process control routes

The daemon serves two HTTP routes on the same loopback address and port as the WebSocket
endpoint. Both require `Authorization: Bearer <deviceCredential>` (the same credential as
`client.hello`), the exact configured `Host`, and no `Origin` header; a request from a browser
context is refused and no CORS headers are ever sent. Bodies are limited to 4 KiB and validated
against closed schemas. The routes are not part of the command registry or of the WebSocket
control operations, and the daemon never follows them with any world command.

`GET /daemon/info` returns the daemon's product and protocol versions, `managed`, a random
`instanceId` chosen at start, `pid`, `startedAt`, `uptimeMs`, `daemonUrl`, `state`
(`running` or `stopping`, with `stopReason` while stopping), and counts of authorized clients,
the bridge session, pending requests, pending GM decisions, and protected results together with
the scheduled idle exit time. Reading it registers no client and does not move the idle exit.
`bridge.versionRefusal` appears after the daemon refused a GM client's hello for its protocol
version. It holds `at`, `expectedVersion`, `actualVersion`, and `staleComponent`, and it is
recorded only when the refused hello still matches a stored pairing, including its credential, so
an unpaired page cannot set it. A compatible bridge connecting or disconnecting clears it, and it
disappears with the pairing that sent the refused hello.

`POST /daemon/shutdown` takes `{ instanceId, mode }`. `mode` is `ifIdle` for an automatic
replacement, which the daemon refuses with `DAEMON_BUSY` while anything
[holds it](architecture.md#daemon-lifecycle), or `explicit` for a user's direct request. A stale
`instanceId` yields `DAEMON_INSTANCE_CHANGED`; a daemon started without `--managed` yields
`DAEMON_NOT_MANAGED`. The daemon checks its holds, records the shutdown, and flips to `stopping`
in one step, so a client that authenticates after the decision is turned away with
`DAEMON_UNAVAILABLE` and `details.reason: "stopping"`. The accepted response is HTTP 202 with
`{ status: "stopping", instanceId }`. Errors use `{ error: { code, message, details } }`.

Before closing authenticated local sockets, the daemon sends WebSocket close code 4003 with a
JSON reason `{ instanceId, reason }`, where `reason` is `explicit`, `replacement`, or `idle`. An
operator signal counts as `explicit`. Every connected local client receives it, not only the one
that asked. The GM socket closes as before, so the bridge's terminal-stop and reconnect behaviour
is unchanged. Alongside the close frame the daemon writes `daemon-shutdown.json` with the same
instance id and reason into its configuration directory before it confirms the stop; when the
record cannot be written, the stop is not accepted, and an operator signal in that state leaves
the daemon running with the cause on its output; only a repeated signal forces an exit, which
sends no close frame and leaves no record.

A client stopping a daemon waits until the instance no longer answers and the address is free;
the 202 alone is not a completed stop. Only a refused connection counts as a free address. A reset,
a timeout, a rejected credential, or an answer without the control contract keeps the wait going,
and every request and pause in that wait is bounded by the same deadline. If the address is still
bound when the deadline passes, the client reports `DAEMON_STOP_TIMEOUT` without signalling the
process; `details.lastInspection` carries the last answer it got, so a foreign listener and a
hung instance are told apart. A lost response is resolved by reading `/daemon/info` again; a stop
meant for one instance is never carried over to another, and a different instance answering at
the address, whether after the lost response or after the target left, yields
`DAEMON_INSTANCE_CHANGED` instead of a completed stop.

### Pairing page routes

The daemon serves the pairing approval page on the same HTTP server. Its routes live under
`/pair/<token>`, where the token is 32 random bytes in base64url stored as `pairingConsoleToken` in
the local config:

| Route | Effect |
|---|---|
| `GET /pair/<token>` | The self-contained approval page |
| `GET /pair/<token>/api/pending` | The `auth.pending` result |
| `POST /pair/<token>/api/approve` | `auth.approve` for the `{ code }` body |
| `POST /pair/<token>/api/deny` | `auth.deny` for the `{ code }` body |

`Host` must be `127.0.0.1`, `localhost`, or `[::1]` with the daemon's port; any other value gets
HTTP 400. A wrong or missing token answers every path under `/pair/` with the same HTTP 404 body
as an unknown route. The daemon checks the token again after reading a decision body, so a decision
sent before `auth.rotate-client` but finished after it gets the same 404.

The page embeds the protocol version of the daemon that served it and sends it in an
`X-Protocol-Version` header on every `/api/` call. A call with a missing or different version gets
HTTP 409 and `UNSUPPORTED_PROTOCOL_VERSION`, whose `details` carry `expectedVersion`,
`actualVersion` (`null` when the header is missing), and `staleComponent` and `handshake`, both
`unknown`. The page then stops and asks for a reload, which fetches the page of the running daemon.
The token check comes first, so a wrong token still gets the 404 above. The page route itself needs
no header.

A POST body is the closed `{ code }` object with an 8-character code, so an empty body cannot
approve a sole pending request. A POST with an `Origin` other than the page's own or with
`Sec-Fetch-Site: cross-site` gets HTTP 403 and `UNAUTHORIZED`. Ten decisions per minute are
allowed per token; more get HTTP 429 with `RATE_LIMITED`, whose `details` carry `limit` and
`windowMs`.
Operation failures return HTTP 409, or 400 for `INVALID_PARAMS`, in the `{ error }` shape. A
decision the daemon cannot save to its config file returns HTTP 500 with `INTERNAL_ERROR` and
`details.reason: "config_error"`; the request stays pending. Every
response carries `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`,
and `X-Content-Type-Options: nosniff`; the page adds a content security policy that allows only its
own inline script and style by hash and connections to its own origin. The token gives no access to
the process control routes, the WebSocket endpoint, or any world command.

## Bridge sessions

After Foundry is ready, the module presents its pairing identity, client identifier, world, user,
versions, and the command set it can execute; the daemon forwards only commands advertised by the
active session.

- Authentication or protocol-version rejection is terminal for that module load, so a persistent
  configuration problem does not become a reconnect loop.
- A session that completed its handshake and later loses transport reconnects with bounded
  exponential backoff.
- `BRIDGE_BUSY` is terminal for that client instance but preserves the stored credential; the
  operator releases the current owner and retries explicitly rather than pairing again.
- Only the exact active authenticated socket can release ownership with a goodbye.
- Another pairing cannot displace the active bridge. A same-pairing connection may take over;
  requests forwarded to the displaced socket then fail with indeterminate delivery.
- A clean goodbye releases ownership immediately. An abnormal close reserves it briefly for the
  same pairing. A daemon-initiated release clears ownership and stops automatic reconnects.
- If the connected user loses GM authority, the bridge answers the pending command with a
  correlated `PERMISSION_DENIED` without dispatching it, so the caller knows the rejected command
  started no mutation.

## Client-side status signal

The module emits `fvtt-world-cli.statusChanged` for macros and other modules in the GM client.
It fires when transport status or handshake acknowledgement changes and receives the same bridge
snapshot exposed by `system info`:

`status`, `url`, `helloAcknowledged`, `hasEstablishedSession`, `lastConnectedAt`,
`reconnectAttempts`, `terminalStopReason`, and `protocolVersionMismatch`.

Readiness requires both `status === "connected"` and `helloAcknowledged`. The socket opens before
the daemon acknowledges the handshake, and losing it clears the acknowledgement.
`protocolVersionMismatch` is normally `null`; on a mismatch it reports both versions and identifies
the older component as `module`, `cli-daemon`, or `unknown`.

This hook is local to the GM client. Credential changes do not trigger it, and it has no wire
protocol meaning.

## Commands and correlation

A request supplies a caller-chosen correlation id, a registered command name, and schema-validated
parameters. Responses repeat the id and carry either a result or an error. Validate both the
request envelope and command parameters against the protocol registry.

### Request and response example

After the local client has authenticated, it can send this request to the daemon. Replace
`<release-version>` with the installed protocol version. The active bridge must advertise the command.

```json
{
  "protocolVersion": "<release-version>",
  "type": "command.request",
  "id": "check-bridge",
  "command": "system.ping",
  "params": {}
}
```

A success response repeats the id and carries the result. This example omits the timestamp and
bridge-status fields inside `result`:

```json
{
  "protocolVersion": "<release-version>",
  "type": "command.response",
  "id": "check-bridge",
  "ok": true,
  "result": { "pong": true }
}
```

If no bridge is ready, the response instead carries an error. Message wording is illustrative:

```json
{
  "protocolVersion": "<release-version>",
  "type": "command.response",
  "id": "check-bridge",
  "ok": false,
  "error": {
    "code": "BRIDGE_NOT_READY",
    "message": "No Foundry bridge is connected."
  }
}
```

The protocol package exports `REQUEST_SCHEMA` and `COMMAND_RESPONSE_SCHEMA` for envelope validation.

## Result conventions

Document results use type-named keys and expose `id` as the public identifier. A source `_id`
mirror may accompany it. List responses use smaller projections than single-document reads;
filters apply before pagination. Previewed documents have no persistent identity, so an id
observed during a preview must not be reused.

Scene maps belong to levels. Pass `levels` on `scene.create` or write a level using
`scene.level.*`. Scene writes reject `background`, `fog.overlay` and `fog.exploration` with
`INVALID_PARAMS`. Use `fog.mode` to configure exploration.

A token's `level` takes one id. Other placeables take one id or an array in `levels` and return
an array. An empty array means all levels. Both fields accept string or integer ids and return
string ids. Use strings to preserve leading zeros and avoid rounding. Repeating the current
level assignment leaves it unchanged, even when the patch updates another field.

For tiles, ambient sounds, drawings and lights, Foundry converts numeric names to strings.
Detail, list and batch create or update results include the stored `name` for these documents.

`scene.snapshot` returns the rendered `levelId`, `layers`, `transform`, `view` and `image`.
`scene.thumbnail.generate` reports `thumb`, `storedPath`, `sizeBytes`, `outputWidth`,
`outputHeight` and `persisted` under `thumbnail`.

ActiveEffect details include the stored `start`, `duration`, `showIcon` and `system` fields.
The top-level `changes` array mirrors `system.changes` and defaults to `[]`. Effect lists count
the same entries in `changeCount`. Compendium reads with `include: ["effects"]` use the same
projection and leave the raw `document` unchanged.

World document reads carry `compendiumSource` and `duplicateSource`, hoisted from Foundry's
`_stats` and `null` when absent.

`include: ["prepared"]` adds `prepared.system`, the live `system` data after the game system
computed its derived values. Prepared values are derived: writing them back stores them as source.
Nested documents appear as `{ documentName, id, uuid }`, keyed collections as objects keyed by id
and sets as arrays. A field with no JSON form, or whose accessor throws, becomes
`{"$unserializable": "<reason>"}` and the rest of the value is still returned. A value a system
exposes only through a class getter outside its data model is absent. A value over the bridge's
size, node or depth limit, or one it cannot read at all, gives `prepared.system: null` and
`prepared.omitted` with a `reason` (`too-large` or `unreadable`) and, for `too-large`, the `limit`
and its `max`; the read itself still succeeds.

Broadcast actions report `dispatched` and target users rather than a confirmed player-side result.
The active/inactive split is included where knowable.

A setting value or macro return value node with no JSON form, such as a function, an own accessor
property or a circular reference, is replaced by `{"$unserializable": "<reason>"}` and listed with
its path in an `...Omissions` field. A value with omissions is incomplete; writing it back stores the
markers as data.

### Macro results

`macro.execute` returns the macro's value and observed chat messages. `chatCapture` describes the
observation: `captured` for all expected messages, `not-created` when a chat macro created none,
`partial` for incomplete capture, or `unknown` when the client could not observe the chat log.

`MACRO_TIMEOUT` is indeterminate because the macro keeps running. A thrown error can follow partial
effects, while a macro that catches its own errors may return normally. Consumers must verify
world state when the return value does not establish the effect.

### Setting results

Setting writes return the observed `value` and its `previous` value, as `game.settings.get`
returns them after the registered type's cast. Confirmation compares the JSON Foundry stores with
the JSON of the validated request; a different stored value, for example one rewritten by an
`onChange` callback, is a mismatch error with a `paths` entry for `value`. Writing an
already-stored value succeeds as unchanged without calling Foundry. `requiresReload: true`
indicates that the GM client needs a reload.

## Write confirmation

Document writes report success only after confirmation. Foundry can resolve a vetoed or invalid
write without throwing, and hooks can remove or rewrite part of a patch. Single and bulk updates
pass Foundry a private copy, then compare stored state with the original request.

Confirmation compares each requested leaf path that survives Foundry's cleaning with the stored
source. Foundry drops a key the document's schema does not declare without an error before that
comparison, so a write made only of undeclared keys reports success with nothing stored. A deletion (`-=key` or
Foundry 14's `ForcedDeletion`) is confirmed when the key is absent. A forced replacement (`==key`
or Foundry 14's `ForcedReplacement`) is confirmed when the whole stored value at that path equals the requested
value after Foundry's cleaning.

A valid patch whose requested state is already stored remains a successful no-op. A validation
failure recovered after an unwritten update returns `INVALID_PARAMS`. Unconfirmed, partial, or
indeterminate updates can return `INTERNAL_ERROR` with these details:

- `fields`: requested top-level fields whose state was not confirmed.
- `paths`: up to 20 entries `{ path, requested, stored }`, one per leaf path where the stored value
  differs from the request. `absent: "stored"` replaces `stored` when the key is missing from the
  stored source, and `absent: "requested"` replaces `requested` for a deletion that did not land.
  A long string, or an object or array whose JSON is long, is shortened to a window around the
  first differing character; `truncated` then carries `format` (`text` or `json`), `offset`, and
  the full `requestedLength` and `storedLength`. `pathsTruncated` counts the entries beyond 20.
- `partial: true`: stored data changed in a requested field, but the full requested state was
  not reached. A hook may have applied only part of a nested object or replaced a value.
- `changedFields`: requested top-level fields observed to change, including fields that changed
  only in part. This does not attribute the change to this request rather than a concurrent write.
- `appliedFields`: changed top-level fields whose requested state was confirmed. This can be empty
  even when `partial` is true.
- `indeterminate: true`: confirmation could not establish the outcome. Some or all of the write
  may have persisted. `changedFields` is `null` when the before/after comparison was unavailable.

When stored differs from requested, the message says that the bridge cannot verify whether Foundry
core, the game system or a module normalized the value, or whether a hook rewrote, dropped or vetoed
the change. A blocking module is listed as one possible cause, never as the diagnosis. Resending the
same patch does not change the result. Every confirmed write that can report a mismatch carries the
same `paths`, and so does a `dropped` bulk outcome when the stored state was compared.

Parent patches that create embedded entries without `_id`, such as new `behaviors` in
`scene.region.update`, return an indeterminate error after writing because parent update results
cannot confirm those creations. A retry may duplicate them. Read the embedded collection first,
or use a dedicated embedded create command. Dry runs can still preview these patches.

After partial or indeterminate errors, read stored state and submit only remaining changes as a
new operation with a fresh idempotency key if using one.

### Patch shape checks

Single updates, bulk updates, and dry runs reject invalid or discarded array values, top-level
dotted writes into array fields, and writes to legacy fields the running core moved, with
`INVALID_PARAMS` before mutation. Send whole arrays; ordinary dotted object-property writes remain
supported where the schema permits them. Other key spellings reach Foundry as written.

Errors identify the `field` and may include `arrayField`, `requested`, `stored`, or migration
destination details. Bulk failures add the entry's `index` and `id`; single failures use document
coordinates. These details describe a rejected patch, not a write result.

## Dry run

Mutation commands accept a dry-run request that passes through validation, resolution,
sanitization, permission checks, capability checks, and preparation, then returns before
persistence using the normal result shape with an explicit dry-run marker. Only values knowable
before execution are reported: random selection, rendering, hooks, and other execution-dependent
observations may be absent or explicitly unconfirmed. A successful preview reserves nothing; the
world can change between preview and commit.

A `create-many` preview carries `id: null` and, in families whose outcomes carry a name, the name
of each element's preview.

## Idempotency

An idempotency key identifies one logical request. Reusing it with another command or payload
returns `IDEMPOTENCY_KEY_CONFLICT`. The cache is bounded and temporary; it cannot guarantee exactly
once execution across state loss. Keys remain subject to the [delivery rules](#delivery-states-and-retries).

An idempotency key covers the request and its approval:

- After `APPROVAL_PENDING`, the daemon links the key to that approval. A byte-identical retry returns
  the same pending response. A different request with that key returns
  `IDEMPOTENCY_KEY_CONFLICT`.
- An approved outcome becomes the cached final response. A denial, timeout, or confirmed
  cancellation removes the link, so the same request can start a new approval.
- If the daemon cannot read the approval outcome, the key remains indeterminate and returns
  `APPROVAL_UNKNOWN` until expiry. Read world state before retrying under a fresh key.
- If a bridge session ends before the daemon receives the first response, the daemon retains the key
  as lost in flight. Reuse returns `BRIDGE_DISCONNECTED` with `reason: "lost-in-flight"`. Read world
  state, then use a fresh key if the operation still needs to run.
- The daemon reserves bounded space before forwarding a keyed request. If no slot is available, it
  returns `IDEMPOTENCY_STORE_FULL` before Foundry receives the request. Retry after earlier keys
  settle or expire.
- Daemon restart, world switch, pairing switch, and expiry clear runtime idempotency state. Cached
  successes may also be evicted. Later requests can then reach Foundry as new operations.

## Batch requests and bulk writes

[`exec --stdin`](commands.md#send-a-batch-of-commands) is a CLI wrapper over individual requests.
Its input ids and line indexes belong to CLI output, not the wire contract.

Bulk writes accept bounded arrays and prevalidate their elements. Persistence is not transactional;
results report `complete` and per-element `outcomes`, all of which the caller must inspect.

`scene.token.create-many` is the one sequential bulk write. It validates every element first and
writes nothing if one fails, then creates the tokens one at a time, so each is prepared against a
scene that already holds the tokens before it. It stops at the first element that fails. That
element reports `created` if its create call threw but the token was stored, `unknown` if the call
threw and no token was found, and `dropped` if its preparation failed or Foundry stored nothing
without an error; `failure` names its index. The elements after it report `notAttempted` and were
never sent. When no token was created, the request fails instead, with `details.index`.

`get-many` fails the request if any requested id cannot be read. `setting.get-many` is the exception;
it reports an unregistered key as `SETTING_NOT_FOUND` on that row without failing the whole request.

## Error model

Errors carry a stable `code`, a human-readable `message`, and optional `details`. Branch on codes
and documented detail fields, not message text. The [constants](../packages/protocol/src/constants.js)
export the code set. CLI exit codes are coarse classifications; the JSON error is authoritative.

Validation errors identify invalid parameters; nested lookup failures identify the failed level.
Approval and delivery errors need the [retry rules](#delivery-states-and-retries), since a failure
does not always mean that nothing ran.

`UNSUPPORTED_PROTOCOL_VERSION` details contain `expectedVersion`, `actualVersion`, `handshake`,
and `staleComponent`. The last field identifies the older component as `module`, `cli-daemon`,
or `unknown` when the peer or version ordering cannot be established.

Daemon lifecycle codes describe the local process rather than a command: `DAEMON_VERSION_MISMATCH`
(a daemon of another release answers the address; `details.replacement` says whether it was
replaced, refused, or could not be reached), `DAEMON_PORT_OCCUPIED` (something other than a daemon
listens there), `DAEMON_NOT_MANAGED`, `DAEMON_BUSY`, `DAEMON_INSTANCE_CHANGED`,
`DAEMON_START_FAILED` (start lock, shutdown record, or spawn problems, with `details.reason` and
the log path where one exists), and
`DAEMON_STOP_TIMEOUT`. A connection closed by a stopping daemon surfaces as `DAEMON_UNAVAILABLE`
with `details.daemonStop` carrying the instance id and reason from the close frame.
`PAIRING_OPEN_FAILED` reports that `auth.open` could not hand the pairing page to a browser.
`RATE_LIMITED` refuses a pairing page decision over the per-minute limit.

## Approval flow

A GM client's policy can hold an invocation for approval before dispatch. Pairing approval grants
a browser credential; command approval permits an invocation; confirmation checks a completed write.
See [Security](security.md#permissions-and-destructive-actions) for policy and review limits.

The wait has two phases because the decision can outlast a normal request timeout:

- The original request returns `APPROVAL_PENDING`. Its details contain `approvalId`, `expiresAt` in
  epoch milliseconds, and `command`. A consumer without approval support stops on this error. The CLI
  converts it into a blocking wait.
- `approval.await { approvalId, waitMs? }` asks for the current state. `waitMs` cannot exceed
  `APPROVAL_AWAIT_PARK_CAP_MS`. The result is either
  `{ approvalId, status: "pending", expiresAt? }` or
  `{ approvalId, status: "resolved", outcome, response? }`. Once execution starts, the approval can
  no longer expire.
- Terminal outcomes are `approved`, `denied`, `timeout`, and `cancelled`. An approved outcome carries
  the command response, including handler errors, and uses the approval identifier as its envelope
  `id`. The other outcomes mean the command did not run. The CLI reports them as `APPROVAL_DENIED`,
  `APPROVAL_TIMEOUT`, or `APPROVAL_CANCELLED`.
- The module retains terminal outcomes for bounded repeat reads. It may discard an outcome after a
  client has read it, but it does not discard an unread outcome to admit a new request. A later read
  of discarded state returns `APPROVAL_UNKNOWN`.
- `approval.cancel { approvalId }` returns `cancelled`, `executing`, `resolved`, or `unknown`. Only
  `cancelled` proves that the command will not run. Use `approval.await` after `resolved` to read the
  decision.
- `APPROVAL_QUEUE_FULL` means the module refused admission before display or execution. Its `reason`
  is `pending-count`, `pending-bytes`, or `retained-count`. The request is safe to retry after earlier
  approvals clear.
- `APPROVAL_UNKNOWN` means the caller cannot determine the outcome. The module can lose the
  approval on reload, session end or expiry. The CLI and MCP also report this code when a transport
  error prevents polling more than 30 seconds past the approval deadline. In that case
  `details.pollError` holds the transport error code. MCP keeps the continuation available for
  another `approval_await` within its retention window. Read world state before another write.
- For `macro.execute`, approval binds the body and type captured at admission. Drift or a missing
  capture prevents execution and returns `APPROVAL_STALE` in the approved outcome's `response`.
  Drift details include `macroId`, `requestedMacroId`, and `drifted`, which names `body`, `type`,
  `existence`, or `identity`. A missing capture returns details with `command` instead. Read the
  current macro before a fresh request, using a new idempotency key because the refusal can be
  cached. No new approval is created automatically.
- A dry run bypasses approval and reports `approvalRequired: true` when the real command would wait.
  The policy still refuses denied commands during a dry run.
- `policy.snapshot` reports `{ approve: [names], deny: [names] }`. The result is advisory because the
  policy can change before dispatch.

The module supplies each opaque `approvalId`; callers do not construct one. Approval request schemas
are closed. `approval.await`, `approval.cancel`, and `policy.snapshot` do not appear in `commands`,
MCP `command_list`, or bridge status. `schema <command>` still returns their schemas.
The bridge handshake advertises them because the daemon must forward them.

## Delivery states and retries

Retry safety is a function of whether the request reached Foundry:

| Condition | Forwarded to Foundry? | Retry meaning |
|---|---:|---|
| Client could not connect | No | Safe to retry after restoring the daemon |
| `BRIDGE_NOT_READY` | No | Safe to retry after a bridge connects |
| Response timeout after send | Possibly | May have committed; inspect state or reuse the same idempotency key |
| `BRIDGE_TIMEOUT` | Yes | May have committed; inspect state or reuse the same idempotency key while that bridge session lasts |
| `BRIDGE_DISCONNECTED` | Yes or in flight | May have committed; inspect state, then re-request under a fresh idempotency key |
| `COMMAND_DENIED` | Refused before dispatch | Not executed; the command is unavailable on that GM client |
| `APPROVAL_DENIED`, `APPROVAL_TIMEOUT`, `APPROVAL_CANCELLED` | Reached Foundry, never dispatched | Not executed; the same request is safe to send again |
| `APPROVAL_QUEUE_FULL` | Refused before admission | Not executed; safe to retry when the waiting decisions clear |
| `APPROVAL_STALE` | Allowed, refused before dispatch | Not executed; read the macro and request fresh approval with a new idempotency key if using one |
| `IDEMPOTENCY_STORE_FULL` | No | Not executed; safe to retry when earlier keys settle or expire |
| `APPROVAL_UNKNOWN` | Unknown | May have committed; inspect state, then re-request under a fresh idempotency key |
| Update error with `partial` or `indeterminate` details | Yes | Read stored state; send only remaining changes as a new operation |
| Structured command rejection | Resolved with an error | Correct according to the code |

The distinction between connection-phase and response-wait failures is carried in structured error
details. Default waits, forward timeouts, heartbeats, and backoff bounds are defined in the
protocol and CLI constants; runtime flags can override the client and daemon request timeouts.

## MCP adapter

MCP is an additional local stdio interface to the same daemon protocol. Its small tool catalog is
separate from the world-command registry. `command_read` and `command_write` accept a command name
and a parameter object, then restrict dispatch to discoverable commands. Internal approval and
policy operations remain available only to the server's dedicated adapters.
`command_read` rejects a command with any effect as `COMMAND_NOT_READ_ONLY` before dispatch.
A `command_list` query that matches no command adds a `hint` beside `commands`; CLI
`commands --query --json` adds the same `hint` beside `result`.
The exact registry schema remains available through `command_describe`.

Tool responses carry JSON text. Responses without an image also include matching
`structuredContent`. Protocol failures preserve the
original `code`, `message`, and `details`, and set MCP `isError`. The MCP adapter adds operation
identity, bounded waits, local save outcomes, and cached-result metadata without changing the
underlying mutation outcome.

When the MCP server launches, it connects to the daemon and starts a managed one if none is
running. It keeps the same address for command dispatch, status, stop and recovery. A status or
stop request that finds a different daemon instance reports `DAEMON_INSTANCE_CHANGED`.
After an unexpected disconnect, an unchanged stop record from before the connection does not
block recovery. A deliberate stop of the connected instance still prevents restart.

While the connection is being established, `bridge_status` reports
`daemon: {available: false, starting: true}`, or a `connectionError` with `details.starting`
when the daemon answered but the connection is being
remade. `command_list` and `command_describe` report the policy reason `starting`, and
`approval_await` keeps reporting `approval_pending`. `command_read`, `command_write`, `file_upload`,
`file_download`, `pairing_open`, `bridge_stop`, and `approval_cancel` return `DAEMON_UNAVAILABLE`
with `details.starting: true` and `details.delivery: not_sent`; nothing was sent. `result_fetch`,
`local_file_list`, and `workflow_guide` do not use the daemon.

`status: approval_pending` includes the known `approvalId`, expiry, and continuation tool.
An idempotency key is present only when supplied for the original operation. The status means
no final response is available; approval may already have been granted. Waiting deadlines do
not cancel the GM decision. File adapters retain process-local operation context and can return
a continuation id while saving locally, even if the managed read needed no approval.
`MCP_OPERATION_CONTEXT_LOST` reports that this context cannot be recovered after restart.
Local path failures use `LOCAL_PATH_NOT_ALLOWED`; a permitted local directory never broadens
Foundry's managed-file boundary.

Oversized results return a compact outcome summary and, when retained, a process-local `resultId`.
`result_fetch` accepts a JSON Pointer and byte offsets into the selected value's UTF-8 encoding.
It returns bounded fragments. Cache expiry, capacity limits, and unavailable continuation data
are retrieval limits, not evidence that the original command failed or can safely be replayed.

For `APPROVAL_PENDING`, `details.createdForRequest` identifies whether this request created the
pending operation. A cached or coalesced request reports false. MCP shutdown cancels only pending
operations marked true for its own calls. Retrying that pending key in the same MCP process retains
its existing ownership and original request identity; a retry in another process gains no ownership.
A missing marker grants no cancellation ownership.

The closed MCP response envelope has these top-level fields:

```json
{
  "operation": {"tool": "command_write", "command": "actor.update", "requestId": "...", "status": "succeeded", "outcome": "complete"},
  "data": {},
  "delivery": {"mode": "inline"}
}
```

`operation` retains known request, daemon and world identity and confirmation. Its status is
`succeeded`, `failed`, or `approval_pending`; settled outcomes distinguish `complete`, `partial`,
and `indeterminate`. An unknown action mutation or bulk element takes precedence over a partial
outcome. `FOG_RESET_UNCONFIRMED` also produces an `indeterminate` outcome because the reset was
dispatched without confirmation.
Known `mutation` and `reconciliation` markers remain in `operation` alongside any
`confirmation`. When the operation waited for a GM decision, `operation.approval` holds the
`approvalId` and, when known, the `outcome`: `approved`, `denied`, `timeout`, or `cancelled`.
It is present even when the decision arrived within the inline wait. Inline `data` contains the command result, or `error` with the full protocol
error. Cached delivery replaces `data` with `resultId`, UTF-8 `byteLength`, a text `preview`,
`incomplete`, and `nextOffset`. Delivery mode `unavailable` with `reason: RESULT_TOO_LARGE`
retains the operation outcome when its payload exceeds cache capacity. Cached data expires after
15 minutes and the process retains at most 50 results and 64 MiB.
`inlineResultBytes` bounds the serialized tool result, including its text copy, structured content,
and server identity metadata. It excludes the image block and outer JSON-RPC framing. The default is
32 KiB (32,768 bytes), and `mcp serve --inline-result-bytes` overrides it. The budget accounts
for both copies of the envelope even when the response omits `structuredContent`. Command data
fits inline at the default up to roughly 14 KiB.

For `scene.snapshot` and `canvas.capture`, MCP moves `image.dataUrl` into a second `content` block
of type `image`. It carries the MIME type in `mimeType` and the base64 body in `data`. The decoded
image can be up to 8 MiB. For `scene.thumbnail.generate`, MCP moves a non-null `thumbnail.thumb`
into the same kind of block. The thumbnail data URL can be up to 1 MiB. The JSON retains the
other fields, including the saved thumbnail path or the capture's `view` and `transform`.
The call that completes the operation returns the image, including an `approval_await` that
resumes it in the same process. Only the JSON goes into the result cache. An invalid or oversized
image produces `delivery.mode: unavailable` with `reason: MCP_INVALID_IMAGE`. MCP reserves
64 KiB of the SDK's 10 MiB stdio buffer for framing. If the serialized result with the base64
image exceeds the remaining space, MCP returns `delivery.mode: unavailable` with
`reason: MCP_IMAGE_TOO_LARGE` and a `hint` for reducing the capture size.

A delivery error after completion also returns `delivery.mode: unavailable`, with the delivery
error code in `reason`. It preserves the operation's status, outcome, correlation and confirmation;
it does not turn a saved download or completed world write into a failed operation. If the envelope
cannot fit the configured budget, file adapter `path` and `destinationPath` may be omitted and are
listed in `delivery.omittedOperationFields`. The original request id still identifies the operation.
Payload or delivery failure does not authorize replaying the command.

Before dispatch, MCP reserves enough room for the command's pending identity, including its
idempotency key, request UUID, approval id, expiry, and known daemon and world identity.
Downloads reserve their longer adapter continuation id. If the unavailable envelope cannot fit,
`MCP_RESULT_BUDGET_TOO_SMALL` returns `details.delivery: not_sent` and the configured
`inlineResultBytes`. Increase `--inline-result-bytes` before retrying. Admission preserves all
pending fields and uses the same file-path omission rule as delivery. The 1,024-byte minimum
does not guarantee that every command or key can be admitted.

Download continuation ids have the reserved `mcp-download-` prefix followed by a UUID. They are
valid only in their creating MCP process. Once a download finishes, it frees its slot and
discards the file content. The process keeps the last 100 download continuation results for
up to 15 minutes. Asking again returns the saved outcome without writing the file again.
After eviction or expiry, check the destination before starting a new download.
The local adapter codes are
`MCP_OPERATION_CONTEXT_LOST`, `MCP_OPERATION_LIMIT`, `MCP_LOCAL_WRITE_IN_PROGRESS`,
`LOCAL_FILE_EXISTS`, `LOCAL_PATH_CHANGED`, and `LOCAL_FILE_WRITE_FAILED`; they describe the entire
download, not the success of its managed read.
