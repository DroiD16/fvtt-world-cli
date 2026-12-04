# Commands

`fvtt-world-cli` and its short alias `worldctl` accept the same commands. World operations require
a running daemon and an open, paired GM session; see [Getting started](getting-started.md).

## Finding the right command

```bash
fvtt-world-cli commands --json
fvtt-world-cli commands --query "move file" --json
fvtt-world-cli schema actor.update
fvtt-world-cli actor update --help
```

`commands` lists available operations, `schema` shows accepted protocol parameters, and `--help`
shows CLI flags. Protocol names use dots; CLI commands use spaces. For example, `scene.token.get`
becomes `scene token get`. Nested commands require the parent IDs as well as the target's ID.

`commands --query` keeps the commands whose name, description, or parameter names contain every
word, with name matches first. `--family` limits the list to one family, such as `actor`. MCP
`command_list` takes the same `family` and `query` filters.

With a bridge connected, discovery omits denied commands and marks approval requirements with
`approval: true`. If the daemon or bridge is unavailable, it returns the static registry with
`policy.applied: false`; `policy` sits at the top level of the response, beside `result`.
Authentication and protocol errors do not trigger that fallback. `schema` and `--help` always
describe the static registry, including denied commands.

## Capability map

Use these families to narrow your search, then check their help for supported operations.

| Task | Command families |
|---|---|
| Edit world content | `actor`, `item`, `journal`, `scene`, `macro`, `playlist`, `table`, `cards` |
| Edit embedded content | Nested families such as `actor.item`, `journal.page`, `playlist.sound`, `table.result`, and `*.effect` |
| Edit scene placeables | `scene.token`, `scene.wall`, `scene.region`, and related families |
| Edit scene levels (v14) | `scene.level` |
| Manage encounters | `combat`, `combat.combatant`, `combat.group` |
| Organize content and access | `folder`, `*.ownership.set`, `user` |
| Manage chat and settings | `chat`, `setting` |
| Find content, references, or missing assets | `world.search`, `world.references`, `world.audit-files` |
| Read a document from its UUID | `document get --uuid` |
| Read packs or import world documents | `compendium`, supported `*.import-from-compendium` commands |
| Manage assets | `file` |
| Control playback and gameplay | Actions within `playlist`, `table`, `cards`, `combat`, `scene`, and `game` |
| Show content to players | `scene pull-users`, `journal show`, `image show` |
| Look at a scene or the GM's screen | `scene snapshot`, `canvas capture`, `canvas pan`, `canvas view-scene` |
| Inspect the connection | `system info`, `system ping` |

## Common workflows

### Find, inspect, update, verify

Check the connected world before making changes:

```bash
fvtt-world-cli system info --json
fvtt-world-cli actor list --name "Goblin" --json
fvtt-world-cli actor get --actor-id <id> --json
fvtt-world-cli --dry-run actor update --actor-id <id> --name "Goblin Scout" --json
fvtt-world-cli actor update --actor-id <id> --name "Goblin Scout" --json
fvtt-world-cli actor get --actor-id <id> --json
```

### Work with an embedded document

Supply the complete parent ID chain. Read the parent to find missing IDs:

```bash
fvtt-world-cli scene token list --scene-id <sceneId> --json
fvtt-world-cli scene token get --scene-id <sceneId> --token-id <tokenId> --json
```

### Build a scene with levels

On Foundry v14 a scene's maps live on its levels. Pass the levels when you create the scene:

```bash
fvtt-world-cli scene create --name "Tower" --json \
  --data-json '{"levels":[{"name":"Ground","background":{"src":"worlds/<worldId>/maps/ground.webp"}},
                          {"name":"Roof","elevation":{"bottom":20,"top":40}}]}'
fvtt-world-cli scene level list --scene-id <sceneId> --json
fvtt-world-cli scene level update --scene-id <sceneId> --level-id <levelId> \
  --patch-json '{"foreground":{"src":"worlds/<worldId>/maps/roof.webp"}}' --json
```

The first supplied level becomes the initial one. To start players on another level, run `scene
update --scene-id <sceneId> --initial-level <levelId>`; `--patch-json '{"initialLevel":null}'` goes
back to the first level. A scene keeps at least one level, so `scene level delete` and `delete-many`
refuse to remove the last one.

Deleting a level also deletes its tokens and every placeable that exists only on that level. A dry
run does not list them, so read the scene's placeables before deleting a level.

[Compatibility](compatibility.md) lists the scene map fields each Foundry version accepts.

### Look at a scene

```bash
fvtt-world-cli scene snapshot --scene-id <sceneId> --out scene.png --json
fvtt-world-cli canvas view-scene --scene-id <sceneId> --json
fvtt-world-cli canvas pan --fit --json
fvtt-world-cli canvas capture --out view.png --json
```

`scene snapshot` draws the scene's walls, lights, sounds, tokens, regions, drawings, notes and grid
over the background and tiles Foundry renders. It works from document data and changes nothing.
Foundry computes light, darkness and vision only for what the GM client shows, so `canvas capture`
saves that screen instead, and `canvas view-scene` and `canvas pan` move it first. A scene switch
has the side effects listed under [Trust boundary](security.md#trust-boundary). Both image commands
save the image to a local file and report its path.

### Send a batch of commands

Save these lines as `requests.ndjson`:

```jsonl
{"id":"check-bridge","command":"system.ping","params":{}}
{"id":"inspect-world","command":"system.info","params":{}}
```

```bash
fvtt-world-cli exec --stdin < requests.ndjson
```

Requests run in order. Output is NDJSON, with the supplied `id` and zero-based line `index` on each
response. Failures do not stop later requests unless you pass `--stop-on-error`; any failure makes
the process exit non-zero.

## Shared command behavior

### Command permissions and approval

Set allow, approve, or deny under Configure Settings → Module Settings → World CLI → Command
permissions. The policy belongs to the browser profile holding the bridge. The window shows every
command, including those hidden from CLI discovery. See [Security](security.md#permissions-and-destructive-actions)
for default permissions and review limits.

When approval is required, the CLI waits for the GM to answer Foundry's Command Approval window.
Its waiting message goes to stderr, leaving stdout for JSON results.
The *Approval timeout (minutes)* setting controls the deadline.

Ctrl+C requests cancellation. Only `APPROVAL_CANCELLED` proves it succeeded. If execution has
started or cancellation cannot be confirmed, inspect world state before retrying.
[Protocol](protocol.md#delivery-states-and-retries) lists the outcomes and safe next actions.

#### Commands that are off by default

These commands ship with the deny behavior: hidden from discovery and refused, even as dry runs,
until a GM enables them in the Command permissions window. Each one executes code, changes who can
do what, or persists outside the world's own data. Approve is the middle ground: a GM who wants to
review every macro body before it runs sets `macro.execute` to approve rather than allow.

- `macro.execute`
- `setting.set`
- `setting.set-many`
- `user.role.set`
- `user.permissions.set`
- `scene.region.behavior.executable.create`
- `scene.region.behavior.executable.update`
- `scene.region.behavior.executable.clone`

### JSON output

Use `--json` for automation. World commands return `ok: true` with `result`, or `ok: false` with
an `error` containing a code, message, and optional details. Failures exit non-zero. Branch on
`error.code`, not the message text. See the [response examples](protocol.md#request-and-response-example).

Results use command-specific keys such as `actor`, `items`, or `outcomes`; each command's help names
its key. Use returned document `id` fields to address later commands.

### Reading collections and documents

Paginated commands accept `--limit` and `--offset`. Continue until the response's `hasMore` is false;
`total` describes the matching collection. Supported filters apply before pagination.

List rows contain fewer fields than `get` results. Read the target with `get` before preparing an
update. Reads return authored state; some commands accept `include` options for derived or expensive
data. Check the command's help for available projections and filters.

Actor results carry `itemCount` in place of the owned items; `actor get` and `actor get-many`
return the items with `--include items`. `system info --include modules` lists installed modules.

### Updates and merge semantics

Use JSON flags such as `--data-json` and `--patch-json` for structured values. Updates are patches:

- Nested objects merge recursively.
- Ordinary arrays replace as a whole.
- Dotted paths target object properties where permitted; a top-level dotted write into an array
  field, such as `c.0`, is refused.
- Foundry's operator keys work at any permitted nested level: `{"-=key": null}` deletes the key,
  and `{"==key": value}` replaces the key's whole value instead of merging into it.
- Embedded collections follow their family's Foundry semantics.

Read arrays before editing and preserve unchanged values. For a wall's `c` field, send the complete
`[x1, y1, x2, y2]`, not `c.0`. Array writes that Foundry would discard return `INVALID_PARAMS`
before mutation, including in bulk writes and dry runs. Correct the fields identified by the error.

Prefer dedicated commands for creating embedded documents. A parent update that adds entries
without `_id`, such as new `behaviors` in `scene.region.update`, can create them but return an
indeterminate error. Inspect the collection before retrying to avoid duplicates.

### Dry run

The global `--dry-run` flag validates and prepares a mutation without writing. Results include
`dryRun: true`. A preview cannot predict execution-dependent effects or reserve world state.

Previews skip approval and report `approvalRequired: true` if the real command would wait.
Denied commands remain denied in previews.

### Failures and retries

A timeout or disconnect can happen after a write commits. An update error with `details.partial`
or `details.indeterminate` can also mean that some changes persisted. Read affected state before
retrying and send only what remains to be done.

An update whose stored state differs from the request fails with `INTERNAL_ERROR`, and
`details.paths` lists the differing paths with the requested and the stored value. Foundry core, the
game system or a module may have changed the value; Foundry stores a raw `&` in rich text as
`&amp;`, for example. The bridge cannot tell which, so the caller judges from the values. Sending
the same patch again stores the same result.

An idempotency key identifies one logical request and can prevent duplicate effects while its
cached state survives. Reuse it only for the same request; a corrected or remaining patch is a
new operation and needs a fresh key. Follow the [delivery rules](protocol.md#delivery-states-and-retries)
when a connection fails, since some failures also lose the cached state.

Bulk writes are not transactions. Inspect `complete` and every entry in `outcomes` before deciding
what to retry.

### Actions

`scene pull-users`, `journal show`, and `image show` target every connected player when
`--user-ids` is omitted. Supply a non-empty list to select players. Their results confirm dispatch,
not that a player saw the content.

`macro execute` can leave effects behind after an error, and `MACRO_TIMEOUT` does not stop the
macro. Verify affected state before retrying. See [Executable content](security.md#executable-content)
before enabling macro execution or executable region behaviors.

### File paths

File commands use Foundry's managed `data` source. Writes belong under `worlds/<worldId>/` and
exclude the world's manifest, databases, and packs. Supply literal paths, without pre-encoding
filename characters. Change document references separately after a file operation.
See [File write boundary](security.md#file-write-boundary) for the exact restrictions.

## Authorization commands

These commands require the daemon but no open Foundry browser. Prefix the commands below with
`fvtt-world-cli`.

### Wait for pairing

`auth` waits for the earliest pending pairing request and displays its identity. Start it before
or after clicking *Pair* in Foundry. `y` or `yes` approves; any other answer denies that request.
Ctrl+C or ended input during the prompt leaves it pending.

The wait has no overall deadline; `--timeout-ms` does not set one. If the daemon becomes unavailable,
restart `auth` after restoring it. Bare `auth` requires an interactive terminal. Scripts should
inspect `auth pending`, then use `auth approve <code> --yes` for the selected request.

### Manage pairings and connections

| Command | Effect |
|---|---|
| `auth status` | Show bridge state, the commands the connected bridge advertised, and public profile metadata |
| `auth pending` | List pending codes, expiry, and browser/world/GM identity |
| `auth approve [code] [--yes]` | Approve a selected request; omit the code only when exactly one is pending |
| `auth deny <code>` | Reject a pending request |
| `auth open` | Open the local pairing approval page in the default browser |
| `auth list` | List paired browsers and their last-seen times |
| `auth prune [--older-than <days>] [--yes]` | Remove idle pairings, defaulting to 30 days |
| `auth revoke <pairingId>` | Delete a pairing and disconnect it if active |
| `auth rotate-client --yes` | Replace the local CLI credential and close local-client sockets; browser pairings remain valid |
| `bridge release` | Free the active slot or reconnect lease without deleting its pairing |

Interactive `auth approve` always acts on the request it displayed. If that request expires,
it fails without choosing another. A negative answer leaves the request pending, unlike bare
`auth`, which denies it. Scripts must pass `--yes`.

Browser labels need not be unique; use client ids to distinguish them. To rename a browser,
unpair and pair again. *Disconnect* preserves its pairing. *Unpair* revokes it, while *Forget local*
only deletes the browser's credential. After `bridge release`, the released browser stays stopped
until its operator chooses *Connect*.

`auth approve`, `auth prune`, `auth revoke`, and `auth rotate-client` save the config file before
they take effect. If the daemon cannot save it, for example because another process has held
`config.json.lock` for five seconds, the command fails with `INTERNAL_ERROR` and changes nothing.
After a failed rotation the old credential still works, so the command can be run again.

### Pairing approval page

The daemon also serves a pairing approval page on its own loopback address. The page lists each
pending request with its code, world, GM, browser label, client id, Foundry address, and expiry,
and has *Approve* and *Deny* buttons. A request from a browser that is already paired says that
approving it replaces that pairing. A request from a Foundry address that no stored pairing uses
carries a warning. Any web page can send a pairing request and see its code, so on a first pairing
the address, not the code alone, tells the GM's Foundry apart from another page. An expired
request, or one that the same browser replaced with a newer request, fails on the page with its
error code instead of reporting success.

When Foundry sends a pairing request, the daemon opens the page in the default browser through
`xdg-open`, `open`, or `cmd /c start`. It does this at most once per minute, so a burst of requests
opens one tab. `bridge serve --no-auto-open-pairing` or `"pairingAutoOpen": false` in the config file
turns this off. A request that arrives while bare `auth` is waiting does not open the page, because
the terminal is already answering it. `auth open` opens the page on request at any time, including while no request is
pending; it ignores the once-per-minute limit, and concurrent calls share one opener attempt.
Success means the system opener accepted the address. It does not prove that a tab is visible.
When the opener is missing or fails, or the daemon cannot save the page token to the config file,
the command reports `PAIRING_OPEN_FAILED` with a `reason`.

The page address contains a secret token from the local config file. Neither command output nor
logs include it. `auth rotate-client` discards the token, which cuts off any page that is still
open; the next opening creates a new one.

### Pruning idle pairings

`auth prune` uses `lastSeenAt` to find idle pairings and protects the active bridge and any holder
of a reconnect lease. Interactive use lists candidates and asks once before removal. The daemon
recomputes candidates when the command runs, so a pairing that crosses the cutoff while the
prompt waits can be removed even if it was not listed. Use `auth revoke <pairingId>` to remove
only a specific profile.

There is no dry run. `--older-than 0` selects all idle pairings, subject to active-bridge and
lease protection. An empty initial listing skips the prompt but still runs the prune operation.
For scripts and JSON output, pass `--yes` to skip the listing and prompt.

## Daemon lifecycle

`bridge serve` runs the daemon in the foreground until Ctrl+C or a termination signal. It never
exits on its own and refuses stop requests from other processes, so a daemon started this way
belongs to the terminal that started it.

`bridge serve --managed` is the form that other programs start on the user's behalf. A managed
daemon accepts authenticated stop requests over its control routes and exits by itself once nobody
uses it. Four things count as use: an authenticated local client socket, a request waiting for
Foundry, a GM decision that a client is waiting on, and a result kept for idempotent retries. A
connected GM browser alone does not. When the last of these is gone, the daemon waits one idle
grace, ten minutes by default, checks again, and exits. `--idle-minutes <n>` sets the grace for one
run; the `daemonIdleGraceMs` config key sets it for every managed run. Retry results live for their
own retention, so the exit can come up to retention plus grace after the last operation. An idle
exit closes the bridge; the next daemon start needs *Connect* in the GM client, as after any other
daemon restart.

| Command | Effect |
|---|---|
| `bridge status [--json]` | Report the running daemon: version, instance id, pid, uptime, clients, bridge session, pending work, and the idle exit time |
| `bridge stop [--json]` | Ask a managed daemon to stop and wait until its address is free |

`bridge serve` also accepts `--no-auto-open-pairing`, which keeps the daemon from opening the
[pairing approval page](#pairing-approval-page) when Foundry asks to pair.

Both commands use the daemon's HTTP control routes, which keep the same contract across releases.
`bridge status` therefore also reports a daemon from another release and marks it incompatible,
where world commands would only get `UNSUPPORTED_PROTOCOL_VERSION`. Against a daemon started
without `--managed`, `bridge stop` fails with `DAEMON_NOT_MANAGED` and leaves it running. An
explicit stop cancels GM decisions that are still open, gives in-flight requests a few seconds to
finish, and then reports any it could not settle as indeterminate. A daemon that accepted the stop
but kept its address past the wait yields `DAEMON_STOP_TIMEOUT`, as does an address where something
else keeps answering; the error names the last answer it saw. When a different daemon instance takes
the address before it is free, the command reports `DAEMON_INSTANCE_CHANGED` rather than a
completed stop, and it never asks that newcomer to stop. The CLI never kills a process by pid, so
a hung daemon is ended with the operating system's tools.

Every stop, including Ctrl+C, tells connected local clients why the daemon left: `explicit` for a
requested stop or an operator signal, `idle` for an idle exit, and `replacement` when a newer
release replaced an idle managed daemon of an older one. A daemon that cannot write its shutdown
record refuses a requested stop; on Ctrl+C it keeps running and prints the cause, and a second
Ctrl+C forces an exit that leaves no record and sends no stop notice.

## Local configuration

`config get` shows the config path and non-secret settings. `config set-upload-limit <size>`
changes the raw byte limit for uploads and file reads; it takes effect after a daemon restart. `daemonIdleGraceMs`,
`fileSourceDirectories`, and `pairingAutoOpen` have no dedicated commands and are edited in the
config file. `pairingAutoOpen: false` stops the daemon from opening the pairing page on its own.
The daemon reads `pairingAutoOpen` only when it starts, so a running daemon, including one that
`mcp serve` started, keeps its old setting until it restarts. `config get` shows the stored value.
The daemon adds `pairingConsoleToken`, the secret of the pairing page address, the first time it
opens that page; `config get` does not show it.
`fileSourceDirectories` is an array of directory path strings used by `mcp serve` when no
`--allow-dir` flags are supplied.

If set, `XDG_CONFIG_HOME` places configuration under `$XDG_CONFIG_HOME/fvtt-world-cli`. Otherwise:

- Linux: `~/.config/fvtt-world-cli`.
- macOS: `~/Library/Application Support/fvtt-world-cli`.
- Windows: `%APPDATA%\fvtt-world-cli`.

The same directory holds the daemon's lifecycle files: `daemon.lock` while a start is in progress
(with a short-lived `daemon.lock.reclaim` directory while a stale lock is being reclaimed),
`daemon-shutdown.json` with the instance id and reason of the last stop, and `logs/daemon.log` for
a daemon started by another program. `config.json.lock` exists only while a process saves the
config (with a short-lived `config.json.lock.reclaim` directory while an abandoned lock is being
reclaimed). None of them contains a credential.

## MCP access

`fvtt-world-cli mcp serve` serves MCP over stdio and starts or reuses the local managed daemon.
The MCP process holds its daemon connection until the host disconnects. Logs use stderr; stdout
contains only MCP messages. A stdio client starts it with an entry such as
`{ "command": "fvtt-world-cli", "args": ["mcp", "serve"] }`. Restart the connection after
upgrading so the process loads the new package. The Foundry module and daemon must match the
client release. [Getting started](getting-started.md#how-the-agent-reaches-foundry) describes when
an agent works through MCP and when through the CLI.

`--allow-dir <path>` is repeatable and grants local file access beneath each selected directory.
Explicit flags replace the optional `fileSourceDirectories` array in the version 3 local config.
No directories means no local listing, upload, or download tools. Paths containing spaces or
Unicode stay single arguments. `--inline-result-bytes <bytes>` sets the inline response budget,
32 KiB (32,768 bytes) by default; `--idle-minutes <minutes>` sets the managed daemon's idle grace
when starting it.

The tools are:

| Tool | Use |
|---|---|
| `bridge_status` | Inspect daemon, world readiness, policy availability, and allowed local directories |
| `command_list({family?, query?})` | Discover or search commands and their current policy when a bridge is connected |
| `command_describe({name})` | Read the exact registry request schema and command metadata |
| `command_read({name, params})` | Run a discoverable read-only command |
| `command_write({name, params})` | Run a discoverable mutation or other effect |
| `approval_await({approvalId, waitMs?})` | Continue a pending operation, including a local download save |
| `approval_cancel({approvalId})` | Request cancellation and inspect the resulting state |
| `result_fetch({resultId, pointer?, offset?, length?})` | Read a bounded UTF-8 fragment of a cached result |
| `workflow_guide({section?})` | List or read sections of the shared agent workflow |
| `pairing_open` | Ask the daemon to open the human's pairing approval page in the browser |
| `bridge_stop` | Stop the daemon only on the user's explicit request |
| `local_file_list({directory?, cursor?, limit?})` | List allowed roots or one directory, without recursion |
| `file_upload` | Upload a permitted local source into Foundry's managed world tree |
| `file_download` | Read a permitted managed asset and save to a permitted local destination |

The three local file tools appear only when directories are configured. Listing defaults to 100
entries, allows at most 200, and also obeys the inline byte limit. Continue with `nextCursor`;
restart listing if the cursor is no longer valid. Use the returned exact path for transfer.

Command parameters pass through the ordinary protocol validation and world policy. Consult
`command_describe` before sending `dryRun` or `idempotencyKey`; not all effects support them.
A host's remembered permission for an MCP tool does not override the world's command policy.
The catalog can show denied commands so an agent can explain why they cannot run.

A response with `status: approval_pending` has no final outcome yet. Continue with the returned
approval or operation id. The operation may already be executing; do not resend it because the
inline wait ended. A download finishes only after the local save. After an MCP restart, a lost
continuation returns `MCP_OPERATION_CONTEXT_LOST`; inspect the destination before starting over.
`FOG_RESET_UNCONFIRMED` retains an `indeterminate` outcome; read the scene's fog state before retrying.

Large responses provide a summary and `resultId`. Fetch only the fields or fragments needed.
Cache eviction, expiry or delivery failure does not undo a successful world write or local download
and must not trigger its replay. When delivery is unavailable, use the retained operation status,
outcome and request identity. A small byte budget may omit file paths from the operation summary;
`delivery.omittedOperationFields` names those omissions.
Before dispatch, the server checks that the budget can retain a pending approval's identity,
including any idempotency key. `MCP_RESULT_BUDGET_TOO_SMALL` means nothing was sent; increase
`--inline-result-bytes` and reconnect. The 1,024-byte minimum cannot fit every command's identity.
The shared [agent workflow](agent-workflow.md) describes targeting, previews, retries, and verification.

When readiness fails, follow `bridge_status.userGuidance`. Confirm that the module is enabled in
the intended world and ask the GM to connect the bridge. An explicitly stopped daemon requires
restarting the MCP connection. A call that ends its wait while the daemon is still starting returns
`details.starting: true`; nothing was sent, and the request can be repeated. `bridge_status` shows
this as `daemon.starting`, `command_list` and `command_describe` show the policy reason `starting`,
and `approval_await` keeps returning `approval_pending`. Pairing approval belongs to the human;
agents can request opening the page but cannot approve it. The daemon opens
the [pairing approval page](#pairing-approval-page) when Foundry sends a request; `pairing_open`
opens it again when the tab did not appear or was closed. `bridge_status` reports waiting requests
without their codes, together with the outcome of the last attempt to open the page.
