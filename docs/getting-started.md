# Getting started

## Before you begin

You need Node.js 20 or newer, Foundry VTT v13 or v14, and a GM account in the target world.
Install the CLI on the machine where you use your AI agent and GM browser. The Foundry server
can be hosted elsewhere; the bridge runs in your browser.

Install the CLI:

```bash
npm install -g fvtt-world-cli
```

In Foundry's *Install Module* dialog, paste this manifest URL:

```
https://github.com/DroiD16/fvtt-world-cli/releases/latest/download/module.json
```

Enable *World CLI for Foundry VTT* in the target world. The CLI and module must come from the
same release. If either was already installed, follow [Updating](#updating) to bring them into sync.

## 1. Start the daemon

```bash
fvtt-world-cli bridge serve
```

The daemon connects the CLI to your GM browser. By default it listens on
`ws://127.0.0.1:47833` and stays running in this terminal for as long as you use the tool.
Keep the terminal open and use a second terminal for the remaining commands.

With the daemon running, open the world in your GM browser. If the world was already open when
you started the daemon, choose *Connect* in the World CLI scene controls or reload the client.

## 2. Pair the Foundry GM client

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
Foundry at, and that the rest describes the browser you just paired, then choose *Approve*. If the
tab did not appear or you closed it, `fvtt-world-cli auth open` opens it again. The page works only
while the daemon runs, and its address is private to this computer. It is the main way to approve
pairing, whether the daemon runs under `bridge serve` or was started by the MCP server.

The terminal is the fallback. `fvtt-world-cli auth pending` lists waiting requests and
`fvtt-world-cli auth approve <code>` approves one. To wait for a request in the terminal instead,
run this in your second terminal before choosing *Pair*:

```bash
fvtt-world-cli auth
```

While this command waits, the daemon does not open the approval page for the request, because the
terminal answers it. `fvtt-world-cli auth open` still opens the page on demand. The command shows
the requesting origin, world, GM, browser label, and client id. Check that these match the browser
you just paired. At `Approve pairing request <code>? [y/N]`, type `y` and press Enter to approve.
Any other answer denies the request.

Pairing is saved for this browser, world, and GM; you do not repeat it on each use.

## 3. Check the connection

After pairing approval, the *World CLI* icon in the scene controls turns green. Open *Bridge status*
from the same group to see the connection details. No reload is needed after pairing.

On later runs, start the daemon before opening the world. The browser reconnects automatically
unless you disable *Connect automatically* in the module settings.

## Start working

To give your AI agent the operating instructions, install the packaged skill:

```bash
fvtt-world-cli skill install
```

[Agent skill](skill.md) explains installation options and updates. For manual use, start with the
[common workflows](commands.md#common-workflows).

## Updating

Update the CLI and Foundry module to the same release. Components from different releases refuse
to connect, even when their command lists look the same.

1. Stop the daemon with Ctrl+C in its terminal.
2. Update the CLI:

   ```bash
   npm install -g fvtt-world-cli@latest
   ```

3. Update *World CLI for Foundry VTT* in Foundry's module management screen.
4. Start `fvtt-world-cli bridge serve` again, then open or reload the GM client.
5. Check that the *World CLI* icon is green.

Existing browser pairings remain valid.

## Troubleshooting

Open *Bridge status* first. It shows the daemon URL, connection state, and the reason for a stop.

| What you see | What to do |
|---|---|
| The daemon was unavailable when the world loaded | Start the daemon, then choose *Connect* or reload the GM client. |
| The pairing approval page did not open | Run `fvtt-world-cli auth open`. If it reports `PAIRING_OPEN_FAILED`, its reason names the cause. `config_error` means the daemon could not read or save its config file; when the file cannot be read, `fvtt-world-cli config get` shows the parse error. The other reasons mean the system has no working browser opener; approve with `fvtt-world-cli auth` in the terminal instead. |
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

## Connect a stdio MCP client

Install Node.js 20 or later. In the client's MCP server settings, choose stdio, set the command to
`npx`, and enter these arguments separately:

```text
-y
fvtt-world-cli@latest
mcp
serve
```

The server starts or reuses the local daemon. Keep the target world open as GM with the matching
Foundry module enabled. Ask the agent to check `bridge_status` and follow its readiness guidance.
Pairing works without a terminal. When you choose *Pair* in Foundry's Authorization window, the
daemon opens the [pairing approval page](#2-pair-the-foundry-gm-client) in your default browser.
The daemon serves that page, not Foundry; approve the request there after checking that its code
matches the one Foundry shows and that its Foundry address is yours. If the page did not open or you closed it, ask the agent to open it again; the agent calls `pairing_open` but cannot approve anything itself.
If the world was open before the MCP server started the daemon, choose *Connect* in the World CLI
scene controls or in Authorization once the agent reports that the daemon is running.

To enable local file listing and transfer, append `--allow-dir` and the chosen directory path as
two arguments. Repeat for each directory. Keep a path with spaces or Unicode in one argument.
Restart the MCP connection after changing directories or upgrading the package. With no allowed
directories, file tools are absent. See [MCP commands](commands.md#mcp-access) for tools and results.
