# Compatibility

The bridge supports Foundry VTT v13 and v14. Check your connected version with
`fvtt-world-cli system info --json`.

| Area | v13 | v14 | What to do |
|---|---|---|---|
| Measured templates | Available | Removed from core | Use `scene.template` commands on v13. They are unavailable on v14. |
| Scene maps | One map per scene: `background`, `backgroundColor`, `foreground`, `foregroundElevation` and `fog.overlay` on the scene | Each level has its own map; the scene has `levels` and `initialLevel` | On v14, set maps through `levels` in `scene.create` or with `scene.level` commands. The scene-level map fields, including `fog.overlay`, are refused on v14, and `scene.level`, `levels` and `initialLevel` are refused on v13. |
| Placeable levels | Placeables have no level fields | A token sits on one `level`; tiles, walls, lights, sounds, notes, drawings and regions have a `levels` list, where an empty list means every level | On v14, read `level` or `levels` from placeable results to see what a level holds before deleting it. Placeable writes that set `level` or `levels` are refused on v13. |
| Scene thumbnail rendering | Renders the scene | Renders the scene's initial level by default | On v14, expect the initial level in the thumbnail. Check the returned dimensions and image. |
| Scene thumbnail files | Uses a stable scene-based filename | Uses a filename based on the image content | Use the returned path. On v14, a changed image can leave an older thumbnail file behind. |
| User permission names | `TEMPLATE_CREATE` | `REGION_CREATE` | Use the permission keys reported by the connected Foundry version when calling `user.permissions.set`. |

Scene placeable fields and available region behavior types also differ. Read the target document
before preparing a patch; valid data from one version is not automatically valid on the other.

## Agent apps

Each cell records whether the path was checked with a real app on that operating system: *works*,
*does not work* (checked and failed), or *not verified*. A cell changes only after a check with a
released artifact, and a successful installation alone does not count as a checked workflow. No
agent app has been checked with this release yet.

| App and path | Windows | macOS |
|---|---|---|
| Claude Desktop, Chat tab, extension | Not verified | Not verified |
| Claude Desktop, Code tab, extension | Not verified | Not verified |
| Claude Desktop, Cowork tab, extension | Not verified | Not verified |
| Codex app, `mcp serve` through npx | Not verified | Not verified |

Anthropic's [Cowork architecture overview](https://support.claude.com/en/articles/14479288-claude-cowork-architecture-overview)
says that a local Cowork session runs local plugin MCP servers on the device, that the Desktop
setting which blocks MCPB extension servers also applies to local sessions, and that local MCP
servers don't run in cloud sessions. The Cowork row is therefore expected to depend on the session
type. Whether this extension reaches a local Cowork session has not been checked.

LM Studio, Jan, Cherry Studio, 5ire, AnythingLLM, Raycast (macOS only), and Perplexity (macOS
only) accept a local stdio server and are candidates for `npx -y fvtt-world-cli@latest mcp serve`.
None of them has been verified.

[Claude Desktop on Linux](https://code.claude.com/docs/en/desktop-linux) is in beta for Ubuntu 22.04
or later and Debian 12 or later, with the Chat, Cowork and Code tabs. The
[ChatGPT desktop app for Linux](https://learn.chatgpt.com/docs/linux/linux-app), which works with
Codex, is in preview. Neither page mentions local MCP servers or extensions on Linux, and this
release has not been checked in either app. The extension manifest declares only the Windows
and macOS platforms, so this release offers no extension for Linux. Whether the Claude Desktop
beta on Linux accepts a local stdio server has not been checked. Terminal agents on Linux use the
CLI and its skill.

The CLI path has no app-specific parts. The repository's live smoke runs the CLI and the MCP
server against both supported Foundry versions on Linux; that exercises the commands, not any
agent app.

## When an operation is unavailable

`UNSUPPORTED_OPERATION` means the connected Foundry runtime cannot perform the requested operation.
Repeating the same request will not fix it. Choose a supported operation or use a compatible runtime.
