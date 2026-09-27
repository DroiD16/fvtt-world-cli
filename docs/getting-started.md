# Getting started

## Before you begin

You need Foundry VTT v13 or v14 and a GM account in the target world. The agent app and the GM
browser run on the same computer. The Foundry server can be hosted elsewhere; the bridge runs in
your browser.

The Foundry module is the one piece installed outside the agent app. In Foundry's *Install Module*
dialog, paste this manifest URL:

```
https://github.com/DroiD16/fvtt-world-cli/releases/latest/download/module.json
```

Enable *World CLI for Foundry VTT* in the target world. The module and the agent-side component
must come from the same release. If either was already installed, [Updating](#updating) explains
how to bring them into sync.

Each kind of agent app has one recommended path:

| Agent app | Path |
|---|---|
| Claude Desktop on Windows or macOS | [The Claude Desktop extension](#claude-desktop) |
| Codex app and other apps with a form for a local stdio MCP server | [`mcp serve` through npx](#codex-app-and-other-stdio-apps) |
| Claude Code, Codex CLI, and other terminal agents | [The CLI and its skill](#terminal-agents) |

None of these apps has been verified with this release yet; [Compatibility](compatibility.md#agent-apps)
records what has been checked.

## Claude Desktop

The extension is the file `fvtt-world-cli.mcpb`, attached to every
[release](https://github.com/DroiD16/fvtt-world-cli/releases/latest). It contains the MCP server,
the local helper (the daemon), and their dependencies, and runs on the Node.js that Claude Desktop
provides for extensions. Node.js, npm, and a terminal are not needed. The extension's manifest
declares Windows and macOS only, so this release offers no extension for Claude Desktop on Linux.
Whether the Claude Desktop beta for Linux accepts a local stdio server has not been checked;
[Compatibility](compatibility.md#agent-apps) records what is known.

Claude Desktop's documentation describes the installation of a local extension: *Settings →
Extensions → Advanced settings → Install Extension…*, then the file and the app's prompts. This
release does not sign the extension. What Claude Desktop shows for an unsigned extension has not
been recorded yet.

The extension has one setting, *File folders*. The folders chosen there are the only local places
the agent can list, upload from, and download into. With no folders, the local file tools do not
appear. The server reads the folders when it starts, so a changed setting takes effect the next
time the extension's server starts. Whether Claude Desktop restarts the server by itself after a
settings change has not been checked yet.

The extension's server starts the daemon when Claude Desktop starts the server. Whether that
happens when Claude Desktop opens or at the first tool call has not been checked yet. A Foundry
world that opens while the daemon runs connects by itself. When the world was open first, the
bridge has already given up on the missing daemon; the agent then reports that the bridge is not
connected and asks for *Connect* in the *World CLI* group of the scene controls or in the
Authorization window. The first connection from a browser needs [pairing](#pair-the-foundry-gm-client).

Installing a newer `fvtt-world-cli.mcpb` the same way is expected to update the extension; this
has not been checked in Claude Desktop yet. A new version first asks an idle daemon of the old
release to stop and then starts its own. A daemon still serving another client stays up, and the
agent reports the version mismatch. The extension does not retry on its own, so it connects only
after that other client has closed and the extension's server starts again. An open world
reconnects with *Connect* after the replacement. The configuration and pairings live outside the
extension's files. Removing the extension should therefore leave them in place, so that a later
installation or the CLI works without pairing again; Claude Desktop's removal has not been
checked yet. [Removing the local state](#removing-the-local-state) covers the cleanup commands.

## Codex app and other stdio apps

This path needs Node.js 20 or newer, installed once. In the app's MCP server settings, the server
type is stdio, the command is `npx`, and the arguments are entered separately:

```text
-y
fvtt-world-cli@latest
mcp
serve
```

With `@latest`, npx asks npm for the newest published release each time the app starts the
connection. How quickly a cached older copy gives way to a new release has not been checked yet.
The first connection downloads the package, which can take longer than later ones.

The server starts or reuses the local daemon. When the world opens while the daemon runs, the
bridge connects by itself; when the world was open first, the agent asks for *Connect* in the
*World CLI* scene controls or in Authorization once the daemon runs. The first connection from a
browser needs [pairing](#pair-the-foundry-gm-client).

Local file listing and transfer need allowed folders. Each folder is two more arguments,
`--allow-dir` and the folder path, repeated per folder; a path with spaces or Unicode stays one
argument. Restarting the MCP connection applies a change of folders or a package upgrade. With
no allowed folders, the file tools are absent. [MCP access](commands.md#mcp-access) describes the
tools and their results.

## Terminal agents

Claude Code, Codex CLI, and other agents with a shell use the CLI directly. The CLI needs Node.js
20 or newer and runs on the machine where you use your agent and GM browser:

```bash
npm install -g fvtt-world-cli
```

The daemon starts with:

```bash
fvtt-world-cli bridge serve
```

The daemon connects the CLI to your GM browser. By default it listens on
`ws://127.0.0.1:47833` and stays running in this terminal for as long as you use the tool, so the
remaining commands go to a second terminal.

With the daemon running, open the world in your GM browser. If the world was already open when
you started the daemon, choose *Connect* in the World CLI scene controls or reload the client.

The packaged skill gives the agent its operating instructions:

```bash
fvtt-world-cli skill install
```

[Agent skill](skill.md) explains installation options and updates. For manual use, start with the
[common workflows](commands.md#common-workflows).

Codex CLI runs commands in a sandbox. Its `workspace-write` mode blocks network connections by
default, and that includes the loopback connection from the CLI to the daemon, so CLI commands
fail there until the `[sandbox_workspace_write]` table of Codex's `config.toml` sets
`network_access = true`.

## Pair the Foundry GM client

Open *Authorization* from the *World CLI* group in the left scene controls. The same window is
available through Configure Settings → Module Settings → World CLI for Foundry VTT.

![The module settings](images/module-settings.png)

Enter a *Browser label* that you will recognize later, then choose *Pair*. Foundry shows a
pairing code, and the daemon opens its pairing approval page in your default browser.

![The Authorization window before pairing](images/authorization-window.png)

The daemon on this computer serves that page, not Foundry. The Foundry page that asked to pair
cannot learn the page's address, show the page inside itself, or approve on it. Any web page can
send a pairing request, so a request deserves approval only when its Foundry address and code
match what your Foundry shows.

The page lists the request with its code, world, GM, browser label, client id, and Foundry address.
Check that the code matches the one Foundry shows, that the Foundry address is the one you open
Foundry at, and that the rest describes the browser you just paired, then choose *Approve*. The
page works only while the daemon runs, and its address is private to this computer. It is the main
way to approve pairing, whichever path started the daemon.

If the tab did not appear or you closed it, the page opens again on request: in an MCP app the
agent calls `pairing_open`, and in a terminal `fvtt-world-cli auth open` does the same. The agent
can open the page but cannot approve anything itself.

The terminal is the fallback for the CLI path. `fvtt-world-cli auth pending` lists waiting requests
and `fvtt-world-cli auth approve <code>` approves one. To wait for a request in the terminal
instead, run this in your second terminal before choosing *Pair*:

```bash
fvtt-world-cli auth
```

While this command waits, the daemon does not open the approval page for the request, because the
terminal answers it. `fvtt-world-cli auth open` still opens the page on demand. The command shows
the requesting origin, world, GM, browser label, and client id. Check that these match the browser
you just paired. At `Approve pairing request <code>? [y/N]`, type `y` and press Enter to approve.
Any other answer denies the request.

Pairing is saved for this browser, world, and GM; you do not repeat it on each use.

## Check the connection

After pairing approval, the *World CLI* icon in the scene controls turns green. Open *Bridge status*
from the same group to see the connection details. No reload is needed after pairing. In an MCP
app, the agent's `bridge_status` call reports the connected world.

On later runs, a world that opens while the daemon runs reconnects by itself, unless *Connect
automatically* is disabled in the module settings. The daemon runs once `bridge serve` or the MCP
server of an agent app has started it.

## Updating

The agent-side component and the Foundry module update to the same release. Components from
different releases refuse to connect, even when their command lists look the same.

- Foundry module: *World CLI for Foundry VTT* updates from Foundry's module management screen,
  followed by a reload of the GM client.
- Claude Desktop: a newer `fvtt-world-cli.mcpb` is expected to install over the old one; this has
  not been checked in Claude Desktop yet. [Claude Desktop](#claude-desktop) describes how the new
  version takes over from a running daemon.
- `mcp serve` through npx: `@latest` resolves the new release when the app restarts the MCP
  connection. An MCP process that is already running keeps its old version until then.
- CLI: `npm install -g fvtt-world-cli@latest` installs the new release while the daemon is
  stopped. Ctrl+C stops the daemon in its terminal, and `fvtt-world-cli bridge serve` then starts
  the new version.

After both sides match, *Connect* or a reload of the GM client brings the bridge back, and the
*World CLI* icon turns green. Existing browser pairings remain valid.

## Removing the local state

Pairings, the device credential, and the approval page token live in one per-user configuration
file that the CLI, `mcp serve`, and the Claude Desktop extension share. If set, `XDG_CONFIG_HOME`
places it at `$XDG_CONFIG_HOME/fvtt-world-cli/config.json` on every platform. Otherwise:

- Linux: `~/.config/fvtt-world-cli/config.json`.
- macOS: `~/Library/Application Support/fvtt-world-cli/config.json`.
- Windows: `%APPDATA%\fvtt-world-cli\config.json`.

Each process reads `XDG_CONFIG_HOME` from its own environment. The CLI and an agent app use the
same file only when both resolve to the same directory.

Removing the npm package leaves this file alone. Removing the extension is expected to leave it
too; Claude Desktop's removal has not been checked yet. A managed daemon still running
at that moment exits by itself after its idle grace, 10 minutes by default, once no client,
request, or protected result holds it; an open GM browser does not keep it alive.

The daemon, not the CLI, changes pairings in the file, so the `auth` commands need a running
daemon and otherwise fail with `DAEMON_UNAVAILABLE`. The extension and `mcp serve` start one when
their server starts and start it again after an unexpected exit, but not after a daemon was stopped
on purpose. `fvtt-world-cli bridge serve` in a second terminal starts one when none runs.
`fvtt-world-cli auth list` shows the pairings and their ids,
`fvtt-world-cli auth revoke <pairingId>` deletes one, and `fvtt-world-cli auth prune` deletes
pairings idle for 30 days or a chosen number of days. Without the CLI installed,
`npx -y fvtt-world-cli@<version>` runs each of these commands, `bridge serve` included. The daemon
refuses `auth` commands from another release with `UNSUPPORTED_PROTOCOL_VERSION`, so for them
`<version>` is the release of the running daemon. `bridge status` shows that version, also for a
daemon of another release. Deleting the
`fvtt-world-cli` configuration directory needs no daemon. It removes everything, and every
browser then pairs again. The browser side keeps its credential until *Forget local* in the
Authorization window removes it.

## Troubleshooting

Open *Bridge status* first. It shows the daemon URL, connection state, and the reason for a stop.

| What you see | What to do |
|---|---|
| The daemon was unavailable when the world loaded | Start the daemon, or let the agent app start it by connecting to its MCP server, then choose *Connect* or reload the GM client. |
| The pairing approval page did not open | In an MCP app, ask the agent to open it again; it calls `pairing_open`. In a terminal, run `fvtt-world-cli auth open`. If it reports `PAIRING_OPEN_FAILED`, its reason names the cause. `config_error` means the daemon could not read or save its config file; when the file cannot be read, `fvtt-world-cli config get` shows the parse error. The other reasons mean the system has no working browser opener; approve with `fvtt-world-cli auth` in the terminal instead. |
| The pairing page says the local helper could not read or save its config file | The request stays pending and nothing was paired. When the file cannot be read, `fvtt-world-cli config get` shows the parse error. Fix or restore the file, then approve again on the page. |
| The pairing page says its link is no longer valid | `auth rotate-client` replaced the page token. Run `fvtt-world-cli auth open` for a fresh page. A page that keeps waiting for the local helper means the daemon is not running. |
| `BRIDGE_BUSY` | Another paired browser holds the connection. Choose *Disconnect* there, then *Connect* in the browser you want to use. Keep the existing pairing. |
| A protocol-version mismatch | Follow [Updating](#updating). The status window identifies the component that needs an update when it can compare the versions. |
| The daemon URL does not match | Set the module's *Daemon URL* to the address printed by `bridge serve`. The defaults already match. |
| *Connect automatically* is disabled | Choose *Connect*, or enable that setting for future world loads. |
| A command waits for GM approval | Answer the Command Approval window in Foundry. The command continues after approval. |
| Unpair cannot reach the daemon | Restore the daemon and retry. *Forget local* removes only the browser's credential; the daemon profile remains until `auth revoke <pairingId>` succeeds. |

If the active browser is unavailable, `fvtt-world-cli bridge release` frees its slot. The released
browser stays stopped until its operator chooses *Connect*.

For pairing management, scripted approval, and profile removal, see
[Authorization commands](commands.md#authorization-commands).
