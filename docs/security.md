# Security

`fvtt-world-cli` is a local administration tool. An authenticated caller acts with the connected
GM client's authority, limited by the commands, permissions, and file rules described here.

## Trust boundary

Requests travel through the authenticated loopback daemon to a Foundry GM browser. The daemon
routes requests; the bridge validates them and executes through Foundry's APIs as the connected GM.

The design assumes a trusted local machine and GM session. Processes running as the same OS user
may be able to read the CLI credential. A compromised GM browser or installed module is already
inside the trusted runtime.

Reads and search can expose any content the connected GM can see, including material hidden from
players. `scene snapshot` and `canvas capture` extend that to images: a snapshot draws hidden
tokens, disabled lights and secret doors, and a capture shows the GM's screen with the GM's
lighting and vision.

The `canvas` commands act on the GM client's screen: `canvas pan` scrolls and zooms it, and
`canvas view-scene` switches the scene it shows, while players' views stay put. A scene switch is
an ordinary Foundry scene switch in the GM client. It can save the GM's fog exploration for the
scene being left and announces the GM's new scene to the other clients. It also fires the
`canvasTearDown` and `canvasReady` hooks of installed modules and the viewed and unviewed events of
region behaviors, so GM-authored script or macro behaviors subscribed to those events run on a CLI
request.

## Authentication

- The daemon refuses non-loopback listen hosts and validates the exact configured HTTP Host.
  Loopback does not replace authentication.
- Local clients authenticate with a random credential stored in the per-user configuration.
  The daemon validates the first frame before assigning a socket's role.
- Each Origin/world/GM/browser pairing has its own bridge credential. The daemon stores only its
  SHA-256 digest; the clear credential stays in client-scoped Foundry storage. Credentials do not
  appear in URLs, command lines, or output.
- Browser sockets require a valid HTTP(S) Origin that matches the paired Origin exactly. The
  hello must also match the stored browser client id.
- The bridge requires GM authority. Losing that authority causes command rejection before
  dispatch and ends the connection.
- Another pairing cannot displace the active bridge. Only the authenticated active socket may
  release ownership or revoke its own pairing.
- The two process control routes, `/daemon/info` and `/daemon/shutdown`, require the same local
  client credential as a bearer token, the exact configured Host, and no browser Origin. They send
  no CORS headers, cap request bodies at 4 KiB, and validate every body against a closed schema.
  The client never places the credential in a URL and never follows a redirect with it. The
  routes only report and stop the local daemon process; they run no world command.
- The pairing approval page is reachable only through a secret path token, 32 random bytes stored
  as `pairingConsoleToken` in the per-user configuration. The token lets its holder list, approve,
  and deny pending pairing requests and nothing else: it is not a credential for the WebSocket
  endpoint, the process control routes, or any world command. The daemon compares it in constant
  time and answers a wrong token exactly like an unknown route. `auth rotate-client` discards it,
  so a leaked page address stops working together with the old CLI credential. A decision request
  that was already open during the rotation is checked again before it runs and fails too.
- The page token outlives a daemon restart, so a page loaded from one release could otherwise
  approve requests on the daemon of the next. Every page API call carries the protocol version of
  the daemon that served the page, and the daemon refuses any other version with
  `UNSUPPORTED_PROTOCOL_VERSION` until the page is reloaded.
- The page accepts only `127.0.0.1`, `localhost`, or `[::1]` with the daemon's port as `Host`, or
  without a port when the daemon listens on port 80. This blocks DNS rebinding. A decision request
  must come from the page's own origin or carry no `Origin`, and `Sec-Fetch-Site: cross-site` is
  refused, so another web page cannot approve a request even if it guesses a pending code.
  Decisions are limited to ten per minute per token.
- The daemon serves the page, not Foundry. A Foundry page, or any other web page, that sends a
  pairing request learns its code. It cannot learn the page address, frame the page, or submit a
  decision. Approval therefore rests on the human, who approves only a request whose Foundry
  address and code match what their own Foundry shows. The page is the primary approval path for
  both the MCP-managed daemon and `bridge serve`. The terminal path, `auth pending` with
  `auth approve` or the waiting bare `auth`, is the fallback. While bare `auth` waits, a new
  request does not open the page automatically, because the human chose to answer in the
  terminal. `auth open` still opens it on demand.
- The page loads no external resource. Its content security policy allows only its own inline
  script and style by hash and requests to its own origin, forbids framing, and the responses
  send `Referrer-Policy: no-referrer` and `Cache-Control: no-store`. World titles, GM names,
  labels, and Origins reach the page as JSON and are inserted as text, never as markup.
- The daemon hands the page address to the system opener (`xdg-open`, `open`, or `cmd /c start`)
  as a process argument with its output discarded. Neither command results, MCP tool results,
  error details, nor daemon logs contain the address or token. The daemon writes no file with the
  address and no copy of the page; the token itself lives only in the config file.

Unpair deletes the browser's credential only after the daemon confirms revocation. *Forget local*
removes that local credential without revoking the daemon record. Local commands can revoke a
pairing or rotate the CLI credential; see [Authorization commands](commands.md#authorization-commands).

## Command boundary

The bridge accepts explicit, schema-validated commands advertised during the handshake. Document
mutations use Foundry Document APIs; action commands call fixed, reviewed methods. There is no
generic RPC, arbitrary JavaScript evaluation, or direct access to live world databases.
Compendium commands cannot edit packs; imports create world documents.

### Validation and protected metadata

Closed document schemas enumerate writable fields. Open schemas allow system and module data but
sanitize protected metadata on every write and preview. Identity, statistics, authorship, and raw
ownership cannot be set through ordinary content payloads. Foundry also applies its own DataModel
and permission checks.

### Document ownership

Dedicated `<family>.ownership.set` commands change supported default or per-user access levels.
Embedded documents often inherit access from their parent.

## Permissions and destructive actions

The GM browser assigns commands one of three modes: allow, approve, or deny. Its policy covers
reads, writes, bulk commands, and dry runs. Permissions belong to that browser profile; a second
paired browser can have a different policy.

By default, code execution, setting writes, and user role or permission changes are denied.
Destructive operations, GM-client reload, user creation, moving the GM client's view
(`canvas.pan`, `canvas.view-scene`), and setting Foundry's macro approver (`macro.approve`,
`macro.approve-many`) require approval. The Command permissions
window shows the full current policy. State checks and internal approval controls remain available;
daemon-side `auth` commands are outside this policy.

The module enforces command permissions at dispatch. An approved request passes the normal guards
again and cannot run if its command was changed to deny while waiting. A force flag acknowledges
a command's specific guard but does not bypass permissions, hooks, validation, or file containment.

Denial, expiry, or confirmed cancellation prevents execution. Approval does not lock world state,
and the browser stores decisions only in memory. A disconnected caller's request can remain
actionable until a decision or expiry. Choose an approval timeout that gives the GM enough time
without leaving forgotten requests open. See [Approval flow](protocol.md#approval-flow) for
cancellation and lost-state handling.

### What the approval window shows

The GM-only window shows the command, targets, parameters, and remaining time. Binary uploads
appear by size. Text over 16,384 characters is replaced by its character count, including the body
`macro.execute` would run. Inspect such a body in Foundry's macro editor before approving.
`macro.approve` and `macro.approve-many` show every macro body in full, whatever its length.
Proposed `macro.create` or `macro.update` content may not exist there yet; inspect it separately
or decline if the window does not show enough to review.

The request carries no caller identity. The GM approves the displayed invocation, but the window
cannot identify the local person or process that requested it.
Reading or cancelling a decision requires its opaque approval identifier.

## Executable content

Code execution requires the GM to enable dedicated commands. Ordinary document writes store macro
bodies without executing them and reject core executable region behavior types.

### World macros

`macro.execute` runs a stored world macro and is denied by default. Approve mode lets the GM review
each invocation within the window's [text display limit](#what-the-approval-window-shows).

The module captures the macro body and type when approval is requested. The window shows that
capture, and execution checks it against the stored macro immediately before dispatch. An edit,
deletion, or missing capture returns `APPROVAL_STALE` without running the macro. Read the current
macro before requesting fresh approval; follow the [retry rules](protocol.md#delivery-states-and-retries).

Enabling execution also permits a caller to create a macro, execute it, then delete it. To restrict
execution to vetted macros, set `macro.create` and `macro.update` to approve or deny as well.

A macro timeout does not stop the macro. A thrown error does not undo earlier changes, and a
macro that catches its errors may return normally. Verify effects before retrying.

### Executable region behaviors

Ordinary behavior writes, including behaviors nested inside a region, reject core executable
types. The separate `scene.region.behavior.executable` commands are denied by default and accept
only `executeMacro` with an existing world macro. The approval window shows the macro reference,
events, and whether it runs for everyone. Payload guards reject ambiguous representations of
those fields so validation and review refer to the same values.

These behaviors run on future region events. With `everyone: true`, the macro runs on every
connected client. Approval authorizes that reference and its future triggers, with no new decision
for each event. It does not freeze the macro body.

`executeScript` is unsupported on every route because Foundry executes it in player browsers
without a per-user execution check.

### Existing Foundry automation

Systems and modules can interpret ActiveEffects, register behavior types, and attach hooks to
ordinary document changes. Typed actions such as combat transitions, table draws, and card deals
can trigger existing automation and secondary writes. The bridge cannot classify or undo every
side effect of trusted Foundry code. This also applies to content imported from compendiums.

## Settings

Setting writes can change security, loaded modules, or runtime behavior and invoke callbacks.
Approval shows the stored and proposed values.

Writes to this module's own namespace are forbidden, including in dry runs and bulk operations.
A command therefore cannot enable itself, change its approval timeout, or overwrite credentials.
A GM changes these settings in Foundry, separately for each browser profile.

Reads redact this module's secret-bearing settings. Non-secret permission settings remain readable.

## Users

- Passwords and password salts cannot be read or written. Change passwords in Foundry's UI.
- Creating a user can grant any role up to the caller's own, including GM. Review the role shown
  in the approval window; set `user.create` to deny if automation should not create accounts.
- The account holding the bridge cannot delete itself or change its own role or permissions.
  Other GM accounts do not have this bridge-specific protection.
- Foundry also prevents raising a role above the caller's and demoting or deleting the last GM.

## File write boundary

File commands use Foundry's managed `data` source. Reads may address managed assets; writes stay
under the active world's `worlds/<worldId>/` tree and exclude `world.json`, `data/**`, and `packs/**`.

Containment checks run before payload decoding and capability dispatch. They examine path segments
and their percent-decoded forms, rejecting traversal, encoded separators, absolute host paths, and
sibling-prefix tricks. Managed local paths used by `image show` follow the same normalization rules.

The CLI may read an explicitly supplied local upload source. It sends bytes and a managed-data
relative destination; the module cannot read arbitrary operator-machine files. File mutations do
not rewrite document references. Reference changes require a separate document command.

`image show` also accepts off-host HTTP(S) URLs. These make the targeted players' browsers fetch
and display the remote image; they are outside the managed-file boundary.

## Daemon lifecycle

A daemon accepts a stop over its control route only when it was started with `--managed`, and an
automatic replacement only when nothing holds it; a daemon serving other clients or protecting
results stays up and the caller gets `DAEMON_BUSY`. Replacement also requires a successful
authentication and the expected control contract, so a daemon from another configuration, a
release without the routes, or a non-managed one is left alone. Neither the CLI nor the library
ever ends a process by pid: an unresponsive daemon yields a diagnostic and is handled with the
operating system's tools.

The configuration directory holds two locks: the start lock `daemon.lock` and the config lock
`config.json.lock`. Both record the holder's pid and a random token and are published with a hard
link, so a crash never leaves an empty lock behind. Both follow one reclaim rule. A lock is
reclaimed only when its record is readable and the recorded process is gone. Reclaimers take turns
through a guard directory beside the lock (`daemon.lock.reclaim` or `config.json.lock.reclaim`) and
re-read the record before removing it, so a lock that another process published in the meantime
survives. A lock without a readable record, and a guard left behind by an interrupted reclaim, are
never removed automatically; the waiting process fails and its message names what it found. A
holder removes only its own lock.

The start lock keeps two concurrent starts from creating two credentials or two daemons. It is
reclaimed only once it is also older than a minute, and a start that waits too long fails with
`DAEMON_START_FAILED`.

Every writer of the configuration file, the daemon included, reads it, applies its change, and
saves it while holding the config lock. A credential rotation in the daemon and a
`config set-upload-limit` or skill install in another process therefore cannot overwrite each
other, and a stale copy cannot bring back a rotated credential or page token. The config lock's age
plays no part: a writer waits while the recorded process is alive, however long it has held the
lock, and fails after five seconds with a message naming the lock. A file system that refuses the
hard link fails the write at once with that error. When a writer's removal of its own lock fails,
the lock is reclaimed by the same process's next write or once the process exits.

The daemon changes its in-memory credentials and pairings only after the config file has saved
them. A rotation, revocation, prune, or approval that cannot be saved fails with `INTERNAL_ERROR`
and leaves both the file and the running daemon as they were. The old credential keeps working
after a failed rotation, and a revocation the daemon reported cannot be undone by a restart.

The shutdown record `daemon-shutdown.json` names the stopped instance and the reason so that a
client which missed the close frame does not restart a daemon the user stopped on purpose. A record
that names another instance, or one that cannot be parsed, gives such a client a diagnostic instead
of a new daemon; only a missing record leaves a fresh start open. A daemon that cannot write the
record refuses a requested stop and keeps running after an operator signal, naming the cause; a
second signal forces an exit without a record or a stop notice. The detached daemon's `logs/daemon.log` contains what the daemon prints,
never a credential. Processes of the same OS user can read all of these files, as they can read
the configuration.

## Local image files

`scene snapshot` and `canvas capture` are the only world commands that save their result to a file
on the machine running the CLI. With `--out`, the CLI writes the image to that path with the
permissions of the user who runs it. Without `--out`, it writes into one directory under the system
temp directory: `fvtt-world-cli-<uid>` on Linux and macOS, and `fvtt-world-cli` on Windows, where
the temp directory already belongs to one user. On Linux and macOS the CLI creates the directory with mode 700 and
refuses to write into it when it is a symlink, belongs to another user, or is open to other users.

The file name is the command name plus the scene id and, on v14, the level id. An id that is not 1
to 32 letters and digits is left out of the name, so a value returned by the bridge cannot move the
write out of that directory. A new image replaces the previous image of the same command, scene
and level, so the directory keeps one file per view.

## Availability and resource limits

The daemon and module bound uploads, transport frames, search work, batches, and approval queues.
Oversized requests return structured errors where possible.

These limits do not prevent an authorized caller from exhausting browser resources through many
expensive operations. The tool assumes cooperative local automation.

## Known risks

- A stolen CLI credential permits use of the active bridge. A stolen bridge credential permits
  authentication with the matching pairing identity and Origin.
- A local process can forge a pairing request's Origin, browser id, and label. Bare `auth` offers
  the earliest pending request, which may precede the operator's own request. Check the displayed
  identity before answering; approval applies only to the request shown.
- The system opener passes the page address to the browser on its command line, where other
  processes of the same OS user can read it while the browser starts. Such a process can already
  read the config file that holds the token.
- The browser keeps the page address in its history and session state, and a browser sync service
  may copy it elsewhere. The address works only against this machine's loopback daemon, and
  `auth rotate-client` invalidates it.
- The daemon accepts a pairing request from any HTTP(S) Origin, and browsers apply no CORS check
  to WebSocket connections. Any web page open in a browser on this machine can therefore send
  pairing requests, and each one can make the daemon open the approval page, at most once a minute.
  The requesting page receives the pairing code too, so a page that imitates Foundry can show the
  same code the approval page lists. If the GM approves such a request, that page becomes the
  bridge and receives agent commands and uploaded file content.
- A web page cannot choose the Origin its browser sends, so the Foundry address on the approval
  page tells the GM's Foundry apart from another page; the code alone does not. The page marks a
  request whose Origin no stored pairing uses, which covers every request before the first
  pairing. A local process can forge the Origin as well, but it can already read the config file.
- World titles and GM names arrive in unauthenticated pairing requests without terminal-escape
  restrictions. The CLI prints them as raw text in prompts and profile listings, including
  `auth prune`. A forged value can redraw identity lines, and a stored value can do so again later.

## Reporting a vulnerability

Suspected vulnerabilities are best reported privately through GitHub security advisories:
<https://github.com/DroiD16/fvtt-world-cli/security/advisories/new>. A private report leaves time
to publish a fix before the details are public, so the issue tracker is the wrong place for one.
Fixes land in the latest release; earlier releases are not patched separately.

## MCP and local files

The MCP server uses local stdio and the authenticated daemon client. stdout belongs exclusively to
MCP; diagnostics go to stderr. The host's tool permission prompts do not replace command policy
or Foundry's GM approval decisions. Public command dispatch excludes internal approval and policy
operations. Pairing approval remains a human decision. The agent can ask the daemon to open the
pairing page with `pairing_open`, but no tool accepts a pairing code or approves a request, and
neither the page address nor its token reaches the agent.

Local file tools require an explicit nonempty list of allowed directories. Launch flags override
the optional `fileSourceDirectories` config array. Listing is shallow and bounded. Transfers check
canonical containment, symlinks, and opened files; a path inside an allowed directory cannot use a
link to escape it. These checks apply again when a delayed download saves its result. Local file
permissions do not expand the managed Foundry data boundary or bypass `file.read` policy.

Pending downloads and cached results belong to the MCP process. Restart can lose this state while
a world operation has already succeeded. Retrieval failure must not silently replay a write or a
managed read. Explicit daemon stop suppresses background restart by the existing MCP process.

Download creation uses exclusive file creation followed by parent and target revalidation before
writing content. A concurrent replacement of the destination parent can still leave an empty
file outside the allowed directory. The server writes no downloaded content there and does not
attempt cleanup of an arbitrary external path. Existing destination files are not overwritten.

### Claude Desktop extension

The extension runs its server and its managed daemon as processes of the signed-in user, with
the same trust boundary as `mcp serve`: loopback transport, the device credential from the
per-user configuration, the world's command policy, and GM approval. The *File folders* setting
is the only source of allowed directories for the extension; with no folders, the local file
tools are not registered. Tool permissions that Claude Desktop remembers, such as *Always allow*,
cover calling a tool and never replace the command policy or a GM decision in Foundry.

This release does not sign the extension. Its integrity rests on downloading
`fvtt-world-cli.mcpb` from the project's GitHub releases, and Claude Desktop cannot attest who
built the file. Signing is planned as a separate step once the extension has been checked on real
installations.

The extension's files hold no local state. The configuration, the device credential, the pairing
page token, the pairings, and `logs/daemon.log` live in the per-user configuration directory,
shared with the CLI and `mcp serve`. Updating or removing the extension is therefore expected to
leave them in place, so a reinstall reuses the existing pairings; how Claude Desktop updates and
removes an extension has not been checked yet. A daemon that was running exits after its idle
grace once nothing holds it, and a newer release replaces an idle one of an older release under
the rules in [Daemon lifecycle](#daemon-lifecycle). Cleanup is manual. The daemon performs
`auth list`, `auth revoke <pairingId>`, and `auth prune`, so these commands work only while a
daemon runs; deleting the configuration directory removes all local state without one.
[Getting started](getting-started.md#removing-the-local-state) lists the paths and how to run a
daemon for cleanup.
