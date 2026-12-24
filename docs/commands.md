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
| Edit scene levels | `scene.level` |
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

### Edit an effect

Read the effect first. Changes live in `system.changes`, and each change has a string `type`
such as `add`. To edit the list, send the complete updated array in `system.changes`. The
top-level `changes` field in the result mirrors that list.

### Build a scene with levels

Each level has its own map. Pass the levels when you create the scene.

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

Set `background.src`, `background.color`, `foreground.src` and `fog.src` on the level. On the scene,
set `fog.mode` to control exploration. In `fog.colors`, Foundry accepts hex strings, numeric colors
and RGB arrays such as `[1, 0, 0]`. To clear the reset timestamp, pass `--patch-json '{"fog":{"-=reset":null}}'`.

Deleting a level also deletes its tokens and every placeable that exists only on that level. A dry
run does not list them. Before deleting, check each token's `level` and the other placeables'
`levels`. Set `level` to one id. For `levels`, pass one id or an array of ids. Both fields accept
string or integer ids. An empty `levels` array makes the placeable appear on every level.

### Look at a scene

```bash
fvtt-world-cli scene snapshot --scene-id <sceneId> --out scene.png --json
fvtt-world-cli canvas view-scene --scene-id <sceneId> --json
fvtt-world-cli canvas pan --fit --json
fvtt-world-cli canvas capture --out view.png --json
```

`scene snapshot` renders the initial level unless you pass `--level-id`. It draws the level's
walls, lights, sounds, tokens, regions, drawings, notes and grid
over the background and tiles Foundry renders. It works from document data and changes nothing.
Foundry computes light, darkness and vision only for what the GM client shows, so `canvas capture`
saves that screen instead, and `canvas view-scene` and `canvas pan` move it first. A scene switch
has the side effects listed under [Trust boundary](security.md#trust-boundary). Both image commands
save the image to a local file and report its path.

`scene thumbnail generate` uses the initial level. Foundry names the saved file by its contents.
Use the returned path. A changed image can leave the previous file behind.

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
the wait ends, and `auth` can be started again once the daemon is back. Bare `auth` requires an
interactive terminal; a script reads `auth pending` and then runs `auth approve <code> --yes` for
the selected request.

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
`auth`, which denies it. Without an interactive terminal, `auth approve` requires `--yes`.

Browser labels need not be unique; use client ids to distinguish them. To rename a browser,
unpair and pair again. *Disconnect* preserves its pairing. *Unpair* revokes it, while *Forget local*
only deletes the browser's credential. After `bridge release`, the released browser stays stopped
until its operator chooses *Connect*.

### Pairing approval page

The daemon also serves a pairing approval page on its own loopback address, with *Approve* and
*Deny* for each pending request. [Pair the Foundry GM client](getting-started.md#pair-the-foundry-gm-client)
walks through it, and [Known risks](security.md#known-risks) explains why the Foundry address, not
the code alone, identifies the GM's Foundry.

When Foundry sends a pairing request, the daemon opens the page in the default browser, at most
once a minute; a request that a waiting bare `auth` answers opens no page.
`bridge serve --no-auto-open-pairing` or `"pairingAutoOpen": false` turns this off; `auth open`
opens it at any time.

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
daemon accepts authenticated stop requests over its control routes and exits by itself once
nothing [holds it](architecture.md#daemon-lifecycle) for one idle grace, ten minutes by default. A
connected GM browser alone does not hold it. `--idle-minutes <n>` sets the grace for one run; the
`daemonIdleGraceMs` config key sets it for every managed run. An idle exit closes the bridge; the
next daemon start needs *Connect* in the GM client, as after any other daemon restart.

| Command | Effect |
|---|---|
| `bridge status [--json]` | Report the running daemon: version, instance id, pid, uptime, clients, bridge session, pending work, and the idle exit time |
| `bridge stop [--json]` | Ask a managed daemon to stop and wait until its address is free |

Both commands use the daemon's HTTP control routes, which keep one contract across releases, so
`bridge status` also reports a daemon from another release. `bridge stop` stops only a managed
daemon. It cancels open GM decisions, gives in-flight requests a few seconds to finish, and reports
any it could not settle as indeterminate; [Protocol](protocol.md#process-control-routes) lists its
outcomes.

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

The same directory holds the daemon's start lock, last shutdown record, and `logs/daemon.log`;
none contains a credential.

## MCP access

`fvtt-world-cli mcp serve` serves MCP over stdio and starts or reuses the local managed daemon.
The MCP process holds its daemon connection until the host disconnects. Restarting the connection
after an upgrade loads the new package. The Foundry module and daemon must match the client
release. [Connect an MCP app](getting-started.md#connect-an-mcp-app) shows the client entry.

`--allow-dir <path>` is repeatable and grants local file access beneath each selected directory.
Each path must contain a non-whitespace character. Explicit flags replace the optional
`fileSourceDirectories` array in the local config. No directories means no local listing, upload,
or download tools. `--inline-result-bytes <bytes>` sets
the inline JSON budget, 32 KiB by default. `--idle-minutes <minutes>` sets the
managed daemon's idle grace when starting it.

`scene.snapshot` and `canvas.capture` return an MCP image block alongside the JSON metadata.
`scene.thumbnail.generate` includes the image when you set `includeThumb: true` on a real write.
Read the metadata from the first text block of an image response. These images have separate
[size limits](protocol.md#mcp-adapter) and need no local directory. If a capture returns
`MCP_IMAGE_TOO_LARGE`, reduce `size` or request WebP.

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

The three local file tools appear only when directories are configured. Tool calls go through
the same validation and world command policy as the CLI; a host's remembered tool permission does
not override that policy. Results that exceed the inline budget return a summary and `resultId`
for `result_fetch`. [Protocol](protocol.md#mcp-adapter) defines the response envelope, pending
operations, and error codes; [Agent workflow](agent-workflow.md) describes how agents use them.
Pairing approval stays with the human: `pairing_open` reopens the
[pairing approval page](#pairing-approval-page) and no tool approves a request.
