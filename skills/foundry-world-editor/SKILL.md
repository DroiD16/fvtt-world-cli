---
name: foundry-world-editor
description: Use for live Foundry VTT reads or edits, or work with fvtt-world-cli, worldctl, the bridge, or daemon.
---

# Foundry World Editor

Use `fvtt-world-cli` for typed commands through the local authenticated daemon and the open GM
bridge. Pass `--json` on automated CLI calls. Confirm the intended world, discover the command and
schema, read targets by id, preview nontrivial writes, and verify with fresh reads. A denied command
is unavailable; report it instead of seeking an equivalent bypass. Keep world edits in Foundry's
Document APIs through fvtt-world-cli.

## Interface

- Use the fvtt-world-cli MCP tools when they are connected and available, with `workflow_guide`
  for the shared workflow.
- Use the CLI as described here when those MCP tools are absent.
- Check the Foundry version before installing or updating the CLI. On Foundry v13, keep the
  module at 2.0.0 and run `npm install -g fvtt-world-cli@2.0.0`. On v14, run
  `npm install -g fvtt-world-cli`. Both require Node.js 22.12.0 or newer. Install the skill with
  `fvtt-world-cli skill install`. Run these commands when the user confirms or ask the user to
  run them.
- Suggest connecting the MCP server when CLI work is blocked: no shell, a sandbox closing the
  loopback connection to the daemon, or approval prompts on every command. The server runs as
  `fvtt-world-cli mcp serve` over stdio with the entry
  `{ "command": "fvtt-world-cli", "args": ["mcp", "serve"] }`.

## Workflow

Before world work, load the shared workflow:

```bash
fvtt-world-cli docs agent-workflow
```

Follow it for every world task.

## Health check

Confirm the runtime before planning any work:

```bash
fvtt-world-cli system info --json
```

Proceed only when `.result.bridge.status` is `connected`, and verify the reported world and GM are
the intended targets. When the task depends on installed modules or their versions,
`system info --include modules` lists them with versions and active state. If `system info`
answers at all, a daemon is running; use it. Start `fvtt-world-cli bridge serve` only when the
daemon is unreachable, as a persistent background process (it does not daemonize itself), and
leave it running for the whole session. If no bridge connects, a GM must have the target world
open in a browser with the `fvtt-world-cli` module enabled and paired.

Pairing approval belongs to the human. Ask the GM to choose Pair in Module Settings →
Authorization with a recognizable `Browser label`. Run `fvtt-world-cli auth pending` and present
each request's Origin, world, GM, browser label, and client id. Ask the human to approve on the
pairing approval page only the request whose Origin is their Foundry address and whose code matches
the one Foundry shows; if no page appeared, run `fvtt-world-cli auth open`. Never read, click, or
automate that page, even when asked; `auth open` is the only page action you take. When the page is
unavailable, give the human `fvtt-world-cli auth approve <code>` for their own terminal. Run
`fvtt-world-cli auth approve <code> --yes` yourself only when the human explicitly asks, and only
for the request whose Origin, world, and GM they confirmed. Leave bare `fvtt-world-cli auth` to the
human. Tell requests with equal or empty labels apart by client id.

`BRIDGE_NOT_READY` means no GM client is connected yet, or the connected one is not ready for this
command; follow its message. If it persists, run `fvtt-world-cli bridge status --json`; a
`result.daemon.bridge.versionRefusal` means the daemon refused the module's release, so handle its
`staleComponent` as for `UNSUPPORTED_PROTOCOL_VERSION` below. `BRIDGE_BUSY` means another paired browser holds the active bridge slot: clear it with
`fvtt-world-cli bridge release` and have the GM choose Connect in the module's Authorization
window or World CLI scene-controls group. Keep the existing pairing.

`UNSUPPORTED_PROTOCOL_VERSION` means the installed components come from different releases. Read
`details.staleComponent`. Update the Foundry module for `module`. Update the CLI and restart the
daemon for `cli-daemon`. Compare the reported versions for `unknown`.

## CLI

Run `fvtt-world-cli commands --json`; continue only when top-level `policy.applied` is true and the
command is listed. When the name is unknown, run `commands --query "<words>" --json`; on a miss, try
other words or `--family` before treating the command as absent. Read `schema <command>`, then
`<command path> --help` for flags and the result key. Dotted names map to spaced subcommands
(`actor.item.update` → `actor item update`). Read a UUID with `document get --uuid <uuid>`.

Preview with global `--dry-run`. Pass `--idempotency-key <key>` where the schema accepts it. Warn
the user before a command marked `approval: true` in `commands --json`; a waiting command prints to
stderr. Responses are `{ok, result}` or `{ok: false, error: {code, details}}`; branch on
`error.code`, not the message. Documents sit under a command-specific key in `result`.

```bash
fvtt-world-cli actor list --name "Goblin" --limit 10 --json
fvtt-world-cli actor get --actor-id <id> --json
fvtt-world-cli --dry-run actor update --actor-id <id> --name "Goblin Scout" --json
fvtt-world-cli actor update --actor-id <id> --name "Goblin Scout" --json
fvtt-world-cli actor get --actor-id <id> --json
```

Run `scene snapshot` and `canvas capture` as single calls with `--out <file>.png`, then open the
image. `fvtt-world-cli docs` lists packaged references and `docs <name>` prints one; the registry
and schemas outrank prose.
