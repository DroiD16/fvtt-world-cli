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

Enable *World CLI for Foundry VTT* in the target world. The module and the npm package
must come from the same release. If either was already installed, [Updating](#updating) explains
how to bring them into sync.

## Install the package and the skill

Everything outside Foundry comes from the npm package `fvtt-world-cli`. It needs Node.js 20 or
newer on the computer where the agent app and the GM browser run:

```bash
npm install -g fvtt-world-cli
fvtt-world-cli skill install
```

The package carries the CLI, the MCP server, the local helper (the daemon), and the skill, so they
share one version. An agent with a shell can run these commands itself, directly or after you
confirm; otherwise it asks you to run them. [Agent skill](skill.md) explains installation options.

## How the agent reaches Foundry

The agent works through MCP tools or through the CLI. Both go through the same daemon, command
permissions, and checks, and the choice follows one rule in every agent app:

1. When the fvtt-world-cli MCP tools are connected and available, the agent uses them.
2. Otherwise the agent runs the CLI, guided by the skill.
3. When the CLI is blocked, for example because the app has no shell, its sandbox blocks the
   loopback connection to the daemon, or it asks to approve every command, the agent can suggest
   connecting the MCP server and explain how.

## Connect an MCP app

Any app that starts a local stdio MCP server uses one entry:

```json
{ "command": "fvtt-world-cli", "args": ["mcp", "serve"] }
```

Apps store this entry in different formats; the agent can translate it for its own app or tell you
where it goes. The entry runs the installed binary, so updating the npm package updates the MCP
server too. Desktop apps and Node.js installed through nvm often lack `fvtt-world-cli` on the app's
`PATH`. In that case `command` takes the absolute path that `which fvtt-world-cli` prints
(`where fvtt-world-cli` on Windows).

The server starts or reuses the local daemon. A Foundry world that opens while the daemon runs
connects by itself. When the world was open first, the bridge has already given up on the missing
daemon; the agent then reports that the bridge is not connected and asks for *Connect* in the
*World CLI* group of the scene controls or in the Authorization window. The first connection from a
browser needs [pairing](#pair-the-foundry-gm-client).

Local file listing and transfer need allowed folders. Each folder is two more arguments,
`--allow-dir` and the folder path, repeated per folder; a path with spaces or Unicode stays one
argument. Without `--allow-dir`, the `fileSourceDirectories` array in the
[configuration file](#removing-the-local-state) supplies the folders. Restarting the MCP connection
applies a change of folders or a package upgrade. With no allowed folders, the file tools are
absent. [MCP access](commands.md#mcp-access) describes the tools and their results.

## Use the CLI

The daemon starts with:

```bash
fvtt-world-cli bridge serve
```

The daemon connects the CLI to your GM browser. By default it listens on
`ws://127.0.0.1:47833` and stays running in this terminal for as long as you use the tool, so the
remaining commands go to a second terminal.

With the daemon running, open the world in your GM browser. If the world was already open when
you started the daemon, choose *Connect* in the World CLI scene controls or reload the client.

For manual use, start with the [common workflows](commands.md#common-workflows).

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

The npm package and the Foundry module update to the same release. Components from
different releases refuse to connect, even when their command lists look the same.

- Foundry module: *World CLI for Foundry VTT* updates from Foundry's module management screen,
  followed by a reload of the GM client.
- npm package: `npm install -g fvtt-world-cli@latest` installs the new release of the CLI, the MCP
  server, and the skill while the daemon is stopped. Ctrl+C stops the daemon in its terminal, and
  `fvtt-world-cli bridge serve` then starts the new version. At startup the daemon refreshes
  unmodified skill copies; [Agent skill](skill.md#staying-up-to-date) covers the rest.
- MCP app: restarting the MCP connection starts the new server. It first asks an idle managed
  daemon of the old release to stop and then starts its own. A daemon still serving another client
  stays up, and the agent reports the version mismatch until that client has closed and the
  connection restarts again.

After both sides match, *Connect* or a reload of the GM client brings the bridge back, and the
*World CLI* icon turns green. Existing browser pairings remain valid.

## Removing the local state

Pairings, the device credential, and the approval page token live in one per-user configuration
file that the CLI and `mcp serve` share. If set, `XDG_CONFIG_HOME`
places it at `$XDG_CONFIG_HOME/fvtt-world-cli/config.json` on every platform. Otherwise:

- Linux: `~/.config/fvtt-world-cli/config.json`.
- macOS: `~/Library/Application Support/fvtt-world-cli/config.json`.
- Windows: `%APPDATA%\fvtt-world-cli\config.json`.

Each process reads `XDG_CONFIG_HOME` from its own environment. The CLI and an agent app use the
same file only when both resolve to the same directory.

Removing the npm package or the MCP entry leaves this file alone. A managed daemon still running
at that moment exits by itself after its idle grace, 10 minutes by default, once no client,
request, or protected result holds it; an open GM browser does not keep it alive.

The daemon, not the CLI, changes pairings in the file, so the `auth` commands need a running
daemon and otherwise fail with `DAEMON_UNAVAILABLE`. `mcp serve` starts one when its server
starts and starts it again after an unexpected exit, but not after a daemon was stopped
on purpose. `fvtt-world-cli bridge serve` in a second terminal starts one when none runs.
`fvtt-world-cli auth list` shows the pairings and their ids,
`fvtt-world-cli auth revoke <pairingId>` deletes one, and `fvtt-world-cli auth prune` deletes
pairings idle for 30 days or a chosen number of days. The daemon refuses `auth` commands from
another release with `UNSUPPORTED_PROTOCOL_VERSION`; `bridge status` shows the running daemon's
version, also for a daemon of another release. Deleting the `fvtt-world-cli` configuration directory needs no daemon. It removes everything, and every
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
