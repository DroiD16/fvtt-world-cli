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
- Install a missing CLI with `npm install -g fvtt-world-cli` (Node.js 20+), then run
  `fvtt-world-cli skill install`: yourself, after the user confirms, or by asking the user.
- Suggest connecting the MCP server when CLI work is blocked: no shell, a sandbox closing the
  loopback connection to the daemon, or approval prompts on every command. The server runs as
  `fvtt-world-cli mcp serve` over stdio, for example with the entry
  `{ "command": "fvtt-world-cli", "args": ["mcp", "serve"] }`.

## Workflow

Before world work, load the shared workflow:

```bash
fvtt-world-cli docs agent-workflow
```

Follow its discovery, targets, preview, execute, verify, errors, approval, bulk, files, and
large-results sections as applicable. The document ships with the CLI, so an independently
installed skill can load it without a repository checkout.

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

Pairing is a first-run trust decision that belongs to the human: ask the GM to open Module Settings
→ Authorization, name the browser in the `Browser label` field, and choose Pair. Choosing Pair makes
the daemon open its pairing approval page in the GM's browser. Run `fvtt-world-cli auth pending`,
present the listed Origin, world, GM, browser label, and client id, and recommend that the human
approve the request they expect on the pairing approval page the daemon opened; if no page appeared,
run `fvtt-world-cli auth open` and tell the GM to look for it. When the page is unavailable, the
fallback is `fvtt-world-cli auth approve <code>` at the human's own terminal, which shows the
request's identity and asks for pairing approval. Never open, read, click, or automate the pairing
approval page yourself with browser tools or any other means, even when asked; the only page action
you take is `fvtt-world-cli auth open`. Run
`fvtt-world-cli auth approve <code> --yes` yourself only when the human explicitly asks you to, and
only for the request whose Origin, world, and GM they confirmed: `--yes` prints no identity and
skips the pairing approval prompt. Leave bare `fvtt-world-cli auth` to the GM at their own terminal:
it is the human's one-command pairing wait, it blocks until a request arrives or Ctrl+C ends it, it refuses
`--json`, and while it waits the page does not open on its own. A pairing belongs to one browser, so
the same GM on the same world can hold several records, and the label is chosen in the browser and
fixed once paired. Labels are not unique and can render as nothing, so the client id is what tells
concurrent requests apart and confirms that a re-pair replaces the record you meant; on a first pair
it is newly minted, with nothing to match it against.

`BRIDGE_NOT_READY` means the daemon is reachable but no GM client is connected yet. `BRIDGE_BUSY`
means another paired browser holds the active bridge slot: clear it with
`fvtt-world-cli bridge release` and have the GM choose Connect in the module's Authorization
window or World CLI scene-controls group. Keep the existing pairing.

`UNSUPPORTED_PROTOCOL_VERSION` means the installed components come from different releases. Read
`details.staleComponent`. Update the Foundry module for `module`. Update the CLI and restart the
daemon for `cli-daemon`. Compare the reported versions for `unknown`.

## CLI discovery and dispatch

Run `fvtt-world-cli commands --json` and continue only when `policy.applied` (top level, beside
`result`) is true and the required command is present. If false, the output is the static registry
and does not establish permission. When the command name is unknown, search with
`commands --query "<words>" --json`; when a search misses, try other words or `--family` before
treating the command as absent. `schema <command>` gives request fields; `<command path> --help`
maps them to flags and names the result key. Dotted names map to spaced subcommands, such as
`actor.item.update` to `actor item update`. `document get --uuid <uuid>` reads a document by UUID.

Use global `--dry-run` for supported previews, and `--idempotency-key <stable-key>` where the
schema accepts it. Warn the user before a command marked `approval: true`. Check stderr for a
waiting message before diagnosing a hung command. Use the shared workflow's retry classification
after response loss; waiting or a transport failure alone never justifies resending a mutation.

```bash
fvtt-world-cli actor list --name "Goblin" --limit 10 --json
fvtt-world-cli actor get --actor-id <id> --json
fvtt-world-cli --dry-run actor update --actor-id <id> --name "Goblin Scout" --json
fvtt-world-cli actor update --actor-id <id> --name "Goblin Scout" --json
fvtt-world-cli actor get --actor-id <id> --json
```

## CLI results and context

Responses use `{ok: true, result}` or `{ok: false, error: {code, message, details}}`, alongside
`protocolVersion`, `type`, and correlation `id` (echoing your `id` in `exec --stdin` batches).
Branch on `error.code`, never message prose. Documents sit under command-specific type keys
inside `result`, such as `actor` or `actors`. Use public `id`; a `_id` mirror may accompany it.

Filter and page on the server, project with targeted `jq` expressions, and use bounded `get-many`
requests. `exec --stdin` accepts independent NDJSON requests and emits one response per request;
judge each separately. Request derived fields only when needed. Actor reads return `itemCount`
in place of owned items; add `--include items` when the task needs them, or use
`actor item list` and `actor item get`. Computed game values are in `.prepared.system` with
`--include prepared` on `actor get`, `actor item get`, or `scene token item get`.

`scene snapshot` and `canvas capture` save the image to a file and report its path; pass
`--out <file>.png` and open the image. Run them as single CLI calls: inside `exec --stdin` their
responses carry the image as an inline base64 data URL of up to 8 MiB.

`fvtt-world-cli docs` lists packaged references. Use `docs commands` for command workflows,
`docs protocol` for delivery and error semantics, `docs security` for trust boundaries,
`docs compatibility` for Foundry differences, and `docs getting-started` for setup.
The runtime registry and schemas outrank prose.
