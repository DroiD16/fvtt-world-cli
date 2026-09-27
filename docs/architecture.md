# Architecture

The `fvtt-world-cli` monorepo contains a CLI, a local daemon, a shared protocol, and a Foundry
module. Keeping them together lets their contracts change in one release.

## Runtime roles

| Component | Owns |
|---|---|
| `packages/cli` | Command parsing, local configuration and validation, transport, discovery, and output |
| Daemon, within `packages/cli` | Loopback listener, authentication, pairings, the active bridge, request routing, timeouts, idempotency coordination, and its own process lifecycle |
| `packages/protocol` | Command registry, request and transport schemas, mutation classification, error codes, and shared constants |
| `packages/foundry-module` | GM checks, command permissions and approval, document validation, capability adapters, execution, serialization, and write confirmation |

The daemon routes requests without interpreting Foundry document payloads. The module ships
browser-compatible JavaScript with a generated mirror of the protocol package.

## Core assumption

An authenticated GM client is open in the target world. The bridge acts through that client's
runtime and authority, using Foundry's document lifecycle, permissions, validation, and hooks.
Installed systems and modules remain part of the execution environment.

## Request flow

```text
CLI invocation
  -> parse flags and validate request schema
  -> authenticate to local daemon
  -> forward to the active bridge
  -> validate, authorize, sanitize, and capability-check
  -> prepare preview or execute through a Foundry API
  -> confirm and serialize the result, or return a structured error
  -> relay by request ID and render output
```

The bridge advertises its commands during the handshake. The daemon forwards only advertised
commands. A command that requires GM approval waits before execution and passes through the
guards again after approval. The protocol registry supplies every command's default permission.

## Validation and command design

CLI validation gives early feedback. The bridge repeats it because transport input is untrusted
and only the live runtime can check Foundry capabilities and document state.

Closed schemas enumerate writable fields. Open schemas allow system and module data but use
shared sanitization before validation, preview, or execution. Foundry DataModels validate the
system-specific and version-specific values.

Each command has an explicit schema and handler. Document handlers call Foundry document methods;
action handlers call a fixed, reviewed Foundry method. Related operations reuse preparation,
guards, serialization, and bulk helpers so a preview or bulk write cannot bypass a single
command's restrictions.

## Mutation model

A dry run performs the same preparation and guards as a real command, then stops before
persistence. It reserves no state. The Foundry UI, systems, modules, and other clients remain
concurrent writers, and bulk calls are not transactions.

Write handlers confirm stored state before reporting success, since Foundry can veto or modify a
request without throwing. A valid no-op succeeds; a partial or unprovable write returns an error.
[Write confirmation](protocol.md#write-confirmation) defines how the original request is preserved
and compared with the result.

## Serialization

Reads return authored state from Foundry document sources. Derived runtime values require explicit
projections and are identified as derived. Lists use smaller projections than single-document
reads to keep collection responses bounded.

Results expose selected fields, so an extensible write may accept system or module data that a
read does not echo field-for-field.

## Session lifecycle

The daemon routes commands through one active GM browser, which determines their world and
permissions. Pairing and connection management use separate daemon controls so they remain
available without that browser.

The browser owns command approvals; the daemon owns request routing and idempotency coordination.
Both keep temporary state. [Protocol](protocol.md#bridge-sessions) defines ownership, reconnects,
and failure handling, plus the module's [local status hook](protocol.md#client-side-status-signal).

## Daemon lifecycle

One daemon serves every local client on the machine, whoever started it. `bridge serve` runs it
for a terminal session. A client that needs the daemon without a terminal starts it with
`--managed` through the CLI package's lifecycle code, which is internal to this repository and not a
published library. `ensureDaemon` takes a start lock in
the configuration directory, creates the configuration if needed, probes the address with the
client handshake, and either reuses a compatible daemon, replaces an idle managed daemon of another
release, or spawns a detached one that logs to `logs/daemon.log`. Two programs starting at once
therefore end up with one credential and one daemon.

A managed daemon keeps running while an authenticated client socket, a pending request, an open GM
decision, or a protected result holds it, and leaves after an idle grace once none does. The
program that started it has no special claim on its lifetime, and a client that exits does not
stop it; the daemon notices the closed socket and re-evaluates. A request that Foundry may still
be executing and a GM decision that is still open keep their hold after the client that raised them
disconnects, so a crashed client cannot let the daemon exit or be replaced under running work; the
request hold ends with the response or request timeout. Approval holds have no execution deadline.
The existing heartbeat polls their outcomes after a client leaves, releasing them when the bridge
reports a terminal or unknown outcome. A bridge disconnect preserves these holds for reconnect;
changing the pairing or world clears the old scope. If the bridge never returns, an explicit stop
is needed. Unknown outcomes and lost scopes remain indeterminate. A connected GM browser
is not a user of the daemon, so an idle exit can close a live bridge; the GM reconnects with
*Connect* after the next start.

Process control is deliberately independent of the world-command protocol. The two HTTP routes
and the stop close frame keep one contract across releases, because their job is to let a newer
component inspect and retire an older daemon. World commands and the WebSocket control operations
stay in lockstep, so a replaced daemon is gone before the new release starts serving.

## Pairing without a terminal

Pairing approval is a human decision, and the audience of the MCP server has no terminal to run
`auth` in. The daemon therefore serves a small approval page on its own loopback port and opens it
in the default browser when Foundry sends a pairing request. The page calls the same
`auth.pending`, `auth.approve`, and `auth.deny` operations as the CLI, so both paths share one set
of pairing rules. A secret path token from the per-user config replaces the device credential for
the page: a browser cannot send a bearer header on a link, and the token grants only pairing
decisions. Agents reopen the page through `auth.open`; the daemon builds the address itself, so an
agent never sees it and cannot approve through the page on the human's behalf. Automatic opening
happens at most once a minute, and nothing reopens the page without a new pairing request or an
explicit call.
The page is the primary path for `bridge serve` as well, with the terminal commands as the
fallback. A request that a waiting bare `auth` answers opens no page, so the human who chose the
terminal is not asked twice.

The bridge does not poll for a late daemon. When Foundry loaded the world before the daemon ran,
the bridge stops and the module tells the GM to choose *Connect*. A background retry would leave a
minute of uncertainty and could attach whichever of two open GM browsers retried first.

## Compatibility strategy

Narrow adapters handle differences between supported Foundry versions. Unsupported operations
return `UNSUPPORTED_OPERATION`. The CLI, daemon, and module must share the same release version.

Mocks check contracts and edge cases. Only the [live smoke workflow](../scripts/live-smoke.mjs)
establishes which operations were exercised against Foundry. See
[Foundry compatibility](compatibility.md) for differences users need to act on.

## MCP server

`packages/mcp-server` exposes a compact tool catalog over stdio. It imports daemon configuration,
transport, approval waiting, and lifecycle helpers from the CLI package through an internal barrel,
`packages/cli/src/lib.ts`, and bundles them at build time; the barrel is not a published entry. The
CLI uses those same modules directly. Each MCP connection has its own server process, while the authenticated
local daemon is shared. World execution still passes through the GM bridge and Foundry APIs.

MCP initializes independently of daemon readiness and maintains a daemon connection for its
lifetime. Dedicated adapters handle policy snapshots, approval continuations, local file access,
and bounded result caching. World command names and schemas come from the protocol registry.
The workflow guide is shared with the installed CLI skill.

The library barrel never imports Commander. Build order is protocol, MCP server, then CLI
application. Build-time workspace dependencies are bundled, so the installed CLI does not need a
separately published MCP package, and the barrel always resolves to its source inside the
repository. stdout carries MCP messages and diagnostics use stderr.

The server ships in two forms that share this code. `mcp serve` runs inside the npm package and
starts a managed daemon as `bridge serve --managed` from the same executable. The Claude Desktop
extension, `fvtt-world-cli.mcpb`, is one ESM file built from its own entry,
`packages/mcp-server/src/mcpb-entry.ts`, which always starts the server. Every module inlined into the bundle shares the bundle's
`import.meta.url`, so the stdio entry's check for being launched directly would also match there
and start a second server on the same stdin. The build defines `FVTT_WORLD_CLI_MCPB_ENTRY` to turn
that check off inside the bundle; source runs keep it. The bundle inlines every dependency,
including the daemon, pino, and ws; a `createRequire` banner lets their CommonJS code load
inside the ESM bundle, and the build fails if Commander or any import other than a Node.js
built-in remains. That file starts its managed daemon by running itself with `daemon --managed`,
so the extension needs neither npm nor the CLI. A `package.json` at the bundle root declares the
ES module type, without which Node.js 20.0 refuses to load the file, and supplies the product
version that the daemon reports. Both forms use the same per-user configuration,
lock, and lifecycle rules, so a daemon started by one serves the other when their releases match.

The extension manifest passes the *File folders* setting after a final `--allow-dirs` argument,
one folder per argument. The setting defaults to an empty list, because MCPB's reference configuration code keeps an
unset optional placeholder as literal text; an empty list reaches the server as no folders.
The release workflow builds the extension together with the module archive and npm package, checks
that the packed manifest carries the release version, and attaches it to the GitHub release.
The extension's files hold no configuration, pairings, or logs, so updating or removing the
extension is expected to leave those in place. How Claude Desktop updates and removes an
extension has not been checked yet. A daemon that is still running follows the idle and
replacement rules above.
