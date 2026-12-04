# Agent workflow

Use this workflow when reading or editing a live Foundry world. The command registry and each
command's schema are authoritative. World state can change between requests through users,
systems, modules, and hooks.

Work through the fvtt-world-cli MCP tools when they are connected and available; otherwise use the
CLI with the packaged skill. When the CLI is blocked, for example by a missing shell, a sandbox that
closes the loopback connection to the daemon, or a prompt to approve every command, suggest
connecting the MCP server, which `fvtt-world-cli mcp serve` runs over stdio, for example with the
entry `{ "command": "fvtt-world-cli", "args": ["mcp", "serve"] }`.

## discovery

Check the bridge status and confirm the intended world and GM before work. Discover the command,
inspect its request schema, and check the current world policy before dispatch. A static catalog
without a connected bridge does not establish permission. A denied command is unavailable; report
that the GM must enable it in Command permissions. Report a command absent from the unfiltered
catalog the same way; a search or family filter that misses the command is not absence, so search
with other words or list the family. Do not seek another command with the same effect.

Use typed commands through the bridge. Leave live world files and browser UI untouched. Ordinary
payloads reject raw ownership; use dedicated ownership commands. Executable region behaviors,
protected module settings, and compendium editing remain outside the supported write paths.

When the command name is unknown, search the catalog with words. A command matches when every word
occurs in its name, description, or a parameter name; name matches come first.

CLI example: `commands --query "move file" --json`, then `schema <command>` and
`<command path> --help`.
MCP example: `command_list` with `{"query":"move file"}`, then `command_describe`. Use
`command_read` only for read-only commands, and `command_write` for mutations and other effects,
including shows, reloads, and GM view changes.

## targets

Locate targets with the narrowest query. Use a family list with a name filter when the family is
known, world search otherwise, and a compendium index for one pack. Page until `hasMore` is false
when the task requires the complete set. List rows are discovery projections, not write payloads.
For a UUID, `document.resolve` returns the get `command` and its `params`; run that command (CLI
`document get --uuid`).

Read each complete target before editing. Address documents by id because names are not unique.
Keep the complete parent chain for embedded ids, such as actor, item, and effect. Actor reads
report `itemCount` in place of owned items; request `include: ["items"]` (CLI `--include items`)
when the task needs them, or read them through the `actor.item` commands. Scene reads report
`counts` per placeable type; read placeables with the `scene.<type>.list` commands. Stored `system`
holds authored inputs only; computed game values, such as armor class or a save DC, are under
`prepared.system` with `include: ["prepared"]` on `actor.get`, `actor.item.get`, or
`scene.token.item.get`.

A token created from an actor takes `actorLink` from the actor's prototype token; on a linked token,
token item and effect writes change the world actor. An unlinked token keeps its own overrides,
which edits to its world actor never reach. Before editing an actor that has placed tokens, read
those tokens with `include: ["delta", "prepared"]` and tell the user which tokens the edit will not
change.

## preview

Build the smallest schema-valid patch. Nested objects merge recursively; plain arrays replace
wholesale; dotted paths reach only permitted fields. `{"-=key": null}` deletes a permitted key, and
`{"==key": value}` replaces its whole value instead of merging. Preserve unrelated
array entries and extensible system or flags data. A read result can contain derived and read-only
fields; copy only fields the write schema accepts.

Preview each nontrivial mutation when its schema supports dry run. Preview performs the same
validation, sanitization, permission, capability, and security checks, then stops before mutation.
Inspect both success and `dryRun: true`. It reserves nothing and reports only knowable outcomes.
Approval does not hold a preview, but denial still applies. `approvalRequired: true` means execution
will wait for the GM.

Before deleting or relinking a document, run `world.references` with its UUID and tell the user
which stored references will point at nothing.

CLI example: global `--dry-run`. MCP example: `params.dryRun: true` where accepted by the schema.

On Foundry v14, scene maps live on levels: pass `levels` in `scene.create`, then use
`scene.level.*`. Level ids in a preview are provisional. Deleting a level also deletes its tokens
and every placeable only on that level, and the preview does not list them: read the scene's
placeables (token `level`, others' `levels`) and tell the user what the delete removes before
running it.

## execute

Send the reviewed content. Use one stable idempotency key per logical operation when the command
supports it, particularly for creates, clones, imports, uploads, and actions. An effect does not
imply support for dry run or idempotency. Inspect the schema first.

Read the complete result and branch on structured codes and fields. Command success means Foundry
accepted the state that the command confirms; interpret each confirmation field literally.

To make a script macro with `foundryApproved: false` runnable, use `macro.approve`; never copy its
command into a new macro. Turn a status effect such as `prone` on or off with `actor.status.set` or
`scene.token.status.set`, not by creating an effect. `scene.thumbnail.generate` only sets a scene's
thumbnail; each call rewrites `thumb` and leaves an image file in the world. `canvas.view-scene`
and `canvas.pan` move the screen of a GM who may be working in it; restore the view afterwards from
`previousSceneId` and `previous`.

## verify

Verify changes with fresh reads, especially for open schemas, bulk operations, and actions.
Values requested through include flags may be derived or version-dependent; write them only when
explicitly accepted by the update schema. Where the interface saves images (CLI `--out`), check
placed or moved placeables with `scene.snapshot` and look at the image: it draws the scene's
documents over the map and writes nothing. To judge lighting or vision, use `canvas.capture`, which
captures the GM client's view. Over MCP, verify placement with reads.

Macros can change state before throwing. A macro that catches its errors can return null without
proving success. Verify its effects; a macro timeout is indeterminate and it may still be running.
A call cannot wait past the daemon's forward timeout (120 s by default); a macro still running then
ends in an indeterminate timeout.
A setting with `requiresReload: true` needs a GM-client reload. `system.reload` drops the bridge
and may lose its own response. Reconnect and inspect readiness instead of repeating the reload.

## errors

Classify failures before retrying. Fix usage and validation errors before a new request. Permission,
safety, and capability errors require a changed operation or runtime. A protected setting rejection
is final. `COMMAND_DENIED` means nothing ran and the command is unavailable.

Connection refusal, `BRIDGE_NOT_READY`, and `IDEMPOTENCY_STORE_FULL` mean Foundry received nothing.
After restoring readiness or allowing earlier keys to settle, reuse the request and key.
`BRIDGE_TIMEOUT` and response loss after send leave delivery unresolved. Read world state first;
reuse the key only while the bridge session that received it remains connected.
`BRIDGE_DISCONNECTED` is indeterminate. Read world state and use a fresh key if work remains.

`APPROVAL_DENIED`, `APPROVAL_TIMEOUT`, and `APPROVAL_CANCELLED` mean nothing ran. Report the
outcome and wait for direction. `APPROVAL_QUEUE_FULL` can clear after earlier decisions settle.
`APPROVAL_STALE` means a macro shown for `macro.execute`, `macro.approve`, or `macro.approve-many`
changed or disappeared after review, and nothing ran. Read it again and re-send the command only if
its current content still matches the task.
`APPROVAL_UNKNOWN` and unconfirmed cancellation are indeterminate. Inspect affected documents
before deciding whether a new operation with a fresh key is needed.

For `INTERNAL_ERROR` with `partial: true` or `indeterminate: true`, read affected state before
retrying. `changedFields` lists top-level fields observed to change, not fully applied nested
values. An indeterminate embedded creation may already exist. Send only remaining changes as a
new operation. Correct a structured Foundry rejection and submit corrected content as a new operation.

An update `INTERNAL_ERROR` with `details.paths` is a stored-vs-requested mismatch. Compare
`requested` and `stored` for each path. A representation-only difference, such as HTML escaping or
whitespace, can be accepted as done; report any other difference. The same patch stores the same
result, so the next request is a different patch or none.

On version mismatch, compare the reported component versions, update the older installation, and
restart the affected clients. All components must come from the same release.

## approval

Warn the user when execution requires a GM decision. The world policy is the permission boundary;
an MCP host's remembered tool permission does not override it. Pairing approval establishes
browser identity and is recommended to stay with the human, primarily on the local pairing approval
page. When a Foundry browser asks to pair, the daemon normally opens that page for the human, unless
a terminal wait (bare `fvtt-world-cli auth`) is already answering the request, automatic opening is
disabled, or the page already opened on its own within the last minute. If the human reports that no
page appeared or it was closed, open it again: MCP `pairing_open`, CLI `auth open`. The call returns
no page address. An agent never operates the approval page in a browser; `pairing_open` and
`auth open` only open it for the human. MCP has no pairing approval tool, and `bridge_status` lists
pending requests without their codes. When the page is unavailable, the CLI is the fallback: an
agent presents the pending request and approves it only when the human explicitly asks.

A bounded wait can end before the operation finishes. MCP `approval_pending` means no final
response is available, not that execution has not started. Continue with `approval_await` and the
returned id. A local deadline does not cancel the GM decision or justify resending the command.
`approval_cancel` requests cancellation; inspect its outcome before assuming nothing ran.

For a pending file download, keep the original operation or continuation id. Completion includes
the local save. After MCP restart, `MCP_OPERATION_CONTEXT_LOST` means local download continuation
cannot resume. Inspect the destination and make an explicit new download only if still needed.
CLI waits appear on stderr; inspect them before diagnosing a hung command.

## bulk

Bulk creates, updates, and deletes reuse single-command guards but are not transactions. Check
`complete` and every entry in `outcomes`. Persisted changes, unchanged entries, already deleted
entries, dropped entries, unknown outcomes, and entries never sent (`notAttempted`) have different
meanings. Retry only the work still
needed after inspection. Prefer one suitable bulk command when it reduces repeated approvals.

Actions call fixed Foundry methods and can trigger hooks, chat messages, and system automation.
Inspect their schemas and preview when supported. Their confirmation fields describe the action,
not necessarily an ordinary document update.

## files

Foundry file commands use the managed data source. Writes stay in the active world's allowed tree;
world metadata, database files, and packs remain protected. File operations never rewrite document
references. Upload or move the asset, use the normalized returned path in explicit document updates,
verify references, and only then delete the old file. File auditing finds missing references, not
unreferenced assets to delete.

MCP local access requires configured allowed directories. With no directories, local listing,
upload, and download tools are absent. Configure directories and restart the MCP connection.
Use `local_file_list` to find exact paths instead of asking the user to guess filenames. Listing
is shallow and paginated; continue with `nextCursor`. A changed or expired cursor requires a fresh
listing. Files can change between listing and use. Symlinks cannot grant access outside allowed roots.

MCP upload reads a permitted local source and submits the ordinary managed upload command.
Download uses the ordinary managed read command, including its denial and approval policy, then
saves to a permitted local destination. Inspect the final save outcome separately from remote read
success. Retrying a local save must not silently repeat the world operation.

## large-results

Keep context bounded with server-side filters, small pages, requested fields, and bounded id sets.
Never dump a whole world, search index, or binary file into context.

MCP can return a compact summary and `resultId` instead of the complete result. Use `result_fetch`
with a JSON Pointer to the needed value, and UTF-8 byte offsets and lengths for bounded fragments.
The cache is process-local, expires, and has size limits. A missing cached result does not undo a
successful write. Recover information with reads; never repeat a mutation just to refill the cache.
A result too large to cache still preserves the reported outcome and its limitations.

`scene.snapshot` and `canvas.capture` return the image as a base64 data URL of up to 8 MiB in
`image.dataUrl`. The CLI saves it to a file. Over MCP the image is not viewable: do not fetch
`image.dataUrl`; fetch only the other fields of the cached result by JSON Pointer.

CLI examples: targeted `jq` projections, filtered `list`, bounded `get-many`, and independent
`exec --stdin` NDJSON requests. Judge each batch response separately.
