# Changelog

All notable user-visible changes to fvtt-world-cli will be recorded in this file.

## [2.0.1] - 2026-12-24

This maintenance release removes support for Foundry VTT v13 and simplifies the codebase for v14.

If you're still using Foundry VTT v13, stay on version 2.0.0.

## [2.0.0] - 2026-12-24

### MCP support

- You can now connect your AI agent to Foundry through MCP. The server comes with the npm package
  and starts the local daemon for you. No separate terminal is needed.
- Agents can see scene snapshots, canvas captures, and thumbnails directly in the conversation.
- Agents can work with large results in smaller pieces and wait for GM approval without repeating
  a command.
- You choose which local folders the agent can access through MCP. Local file access is off by
  default.

### Improvements

- You can approve browser pairing on a local page that opens automatically. Terminal pairing is
  still available.
- Agents can search for commands by name, description, or parameter through both MCP and the CLI.
- You can check the running daemon's status and stop a managed daemon with `bridge status` and
  `bridge stop`.

### Updating

- **Breaking change.** The CLI and MCP server require Node.js 22.12.0 or newer. If you use an
  older version, update Node.js on the computer that runs your agent before installing 2.0.0.
- Update both the Foundry module and the npm package to 2.0.0. Restart the daemon and reload your
  Foundry client. Existing browser pairings remain valid.
- You can continue using the CLI without setting up MCP.

### Foundry compatibility

With MCP support now in place, all the core features we planned for World CLI are available on
both Foundry VTT v13 and v14.

To simplify the codebase and make future development easier, we're retiring support for Foundry
VTT v13 after this release.

**2.0.0 is the last release to support v13.** You can continue using it with both the CLI and MCP
for as long as you stay on v13.

## [1.5.1] - 2026-12-01

### New

- Agents can approve script macros that Foundry 14.371 holds until a Gamemaster approves them,
  one at a time or many at once. The approval window shows the GM each macro's author and its
  full code, and nothing is approved until the GM allows it.
- Macro reads show who wrote a macro and whether Foundry counts it as approved.

### Improvements

- When Foundry refuses to run a macro that is waiting for approval, the agent is told so and how to
  get it approved. Before, it was told it lacked ownership of the macro.
- The approval window shows a macro's whole code. Before, the code could shrink to a thin strip.
- The CLI install is smaller, 8 MB instead of 20 MB, and no longer warns about a blocked esbuild
  install script.

### Compatibility

- Macro approval needs Foundry 14.371 or later. On earlier versions the approve commands report
  that they are not supported, and everything else works as before.

## [1.5.0] - 2026-11-23

### New

- Agents can turn status effects such as prone on and off for actors and tokens.
- You can give an agent a document's UUID, copied from Foundry or from a link, and it opens that
  document directly. Compendium entries work too.
- Agents can list the documents in one folder, and the actors of one type.
- Agents can check a file's size.
- A user's access to a document can be reset to the document's default, like "Default" in Foundry's
  ownership dialog.

### Improvements

- Items added to an actor or imported from a compendium keep their effects linked, so dnd5e
  activities that apply effects keep working.
- Copies behave like Foundry's Duplicate: a copied playlist does not start playing, and copied
  drawings and notes keep their author.
- Agents see all of a token's or tile's settings when they read it, such as whether a token shows
  its name and bars.
- Agents find their way around command results with fewer retries.
- Long-running macros no longer stop at the CLI's default wait.
- Reading a file that is not text as text gives a clear error instead of garbled content.

### Changed behavior

- Documents imported from a compendium keep their id and their player permissions, as in Foundry 14.
  Links between imported scenes, journals and actors keep working. Before, an imported copy got a
  new id and only the GM could see it.
- File info no longer includes `size`, which was always empty. `file size` returns it.

### Known limitations

- With dnd5e 6 on Foundry 14, turning exhaustion off raises its level instead, because that is how
  dnd5e's own toggle works. The agent is told to check the result.
- Macros that run longer than about two minutes time out.

## [1.4.0] - 2026-11-13

### New

- Agents can look at a scene. `scene snapshot` returns an image of any scene with its walls, doors,
  lights, sounds, tokens, regions, drawings, templates, notes and grid drawn over the map. It
  changes nothing in the world, and the CLI saves the image to a file.
- `canvas capture` saves what the GM currently sees, with lighting and vision. `canvas pan` and
  `canvas view-scene` move the GM's view or switch the GM to another scene without activating it
  for players. These two need GM approval by default.
- Tokens can be placed by their center and snapped to the grid, the way a dropped token lands.
- Token create, update and clone results can show what the token overrides from its actor, also in
  dry runs.
- Item reads with `--include prepared` show each activity's attack bonus, damage and save DC.

### Improvements

- Actor reads with `--include prepared` return the values the game system computes, such as
  proficiency bonus, armor class, skill totals and XP. Before, many of them came back as `null`.
- Tokens created in one batch get numbers the way Foundry gives them, (1), (2), (3), instead of all
  getting (1). New tokens sit above the tokens already on the scene.
- Data copied out of Foundry can be written back when it has empty fields that Foundry allows, such
  as a drawing without a texture or an actor without an image.
- Dry runs of `create-many` show the name each new document would get.
- `scene thumbnail generate` reports the real size of the image it wrote.

### Changes that affect scripts

- A token created from an actor is now linked or unlinked as the actor's prototype token says. On a
  linked token, item and effect writes change the world actor. `--unlinked` gives the old result.
- `scene token create-many` creates tokens one at a time. A batch that fails part way keeps the
  tokens it already created and reports the rest as `notAttempted`.
- `prepared.system` has a new shape. JSON fields arrive parsed, references to other documents
  arrive as `{documentName, id, uuid}`, and a value over the size limit comes back as `null` with
  an `omitted` reason.

### Known limitations

- On Foundry 13, batch numbering is right only when the target scene is the one the GM is viewing.
- On Foundry 13, a snapshot of a scene without a background image can miss tiles. The result then
  carries `partialRender: true`.
- The global `--dry-run` flag does not stop `canvas pan` and `canvas view-scene`. They move the
  view.

## [1.3.0] - 2026-11-12

### New

- Journal pages have their own commands to list, read, create, edit and delete one page at a
  time. Listing pages no longer returns every page body.
- `world references` shows every place in the world that points at a document, so you can check
  before a delete or relink. It covers UUIDs and content links, token actors and other id fields,
  module flags, folders, world and user settings, hotbar slots, and relative links between journal
  pages and roll table results. It also finds an actor's tokens across all scenes. Chat messages
  are searched only on request.
- Actor items can be created, updated and deleted in bulk.
- Every `clone` command accepts `--patch-json` to change fields of the copy.

### Improvements

- `file read` handles files up to the transfer limit (100 MiB by default) instead of 1 MiB.
- A setting value or macro result with a part that has no JSON form, such as a getter or a
  circular reference, now comes back with that part marked and listed. Before, the whole read
  failed.
- Documents that hold a stored Foundry 14 delete or replace operator can be read again.
- Clearer errors for dotted patch keys, uploads the server rejects, and creates that Foundry
  silently drops.
- The agent skill tells agents to reuse a running daemon and to check references before deleting
  a document.

### Changes that affect scripts

- Colours in `--include prepared` reads are `#rrggbb` strings, the form Foundry stores, instead of
  numbers.
- The `SETTING_VALUE_NOT_SERIALIZABLE` error code is removed. Setting reads return a partial value
  instead.

## [1.2.1] - 2026-11-09

- When Foundry stores something other than what was requested, the error now shows both values for
  each field and no longer tells you to disable modules.
- Fixed false "not updated" errors when deleting or replacing fields.
- Setting changes that Foundry or a module altered are now reported instead of passing as success.
- You can see what an unlinked token overrides from its actor and make it follow the actor again.
- Several compendium entries can be read in one call, and reads show where a document was imported
  or duplicated from.

## [1.2.0] - 2026-11-03

Foundry v14 moved scene maps onto levels, and until now a scene created through the CLI there could
not get a map at all. This release adds levels, and common commands return less by default so they
take up less of an agent's context.

### Scene levels on Foundry v14

- A scene can be created together with its levels and their maps, and the new `scene level`
  commands manage the levels of an existing scene.
- Scene results show the levels. Tokens, tiles, walls and other placeables show which levels they
  are on.
- Deleting a level also deletes the tokens and other content that exist only on it. A dry run does
  not list them, so check the scene first.
- The file audit checks the maps of every level.

### Other changes

- Scenes can be put into folders. On v13 the scene background accepts the anchor, fit and alpha
  threshold options.
- `system info` and actor reads leave out optional details by default, which keeps them small. The
  module list and an actor's items come on request with `--include modules` and `--include items`.
- A GM can turn off the warning shown when the daemon is unavailable at world load. A manual
  Connect still warns.

### Fixes

- The daemon no longer overwrites config changes the CLI made while it was running, and saving the
  config no longer brings back an old credential.
- When another program answers on the daemon's address, the CLI says so instead of asking you to
  pair again.
- If the daemon was not running when the world loaded, Foundry now tells the GM to click Connect
  once it is, instead of reloading.

### Before updating

- Update the CLI and the Foundry module together. 1.2.0 refuses to connect to components from
  other releases.
- Scripts that read the following need adjusting:
  - the command list from `system info`, now available from `commands`;
  - actor `items`, now replaced by `itemCount` unless items are requested;
  - on v14, the scene-wide map fields, which have moved into `levels`.
- In `--json` mode, a refused `auth` or `bridge release` now exits with a non-zero code.

## [1.1.2] - 2026-09-07

- Improved result reporting for partially successful changes.
- Fixed incorrect updates of single list elements.
- Fixed macro execution approval: a macro changed after approval no longer runs.
- Documentation was updated for readability.

## [1.1.1] - 2026-09-02

- Skill updates work again. The refresh used to run from an npm install script, and npm
  blocks those by default, so it never ran. Now the daemon refreshes installed copies of
  the `foundry-world-editor` skill when it starts.
- If no copy of the skill is installed, the daemon says so and prints the install command.

## [1.1.0] - 2026-09-01

This release puts the GM in charge of what an agent may do. Every command now runs under a
per-command permission policy with an approval flow inside Foundry. The new commands can execute
macros, write settings, manage users, and push content to players, so they ship disabled or behind
approval until a human turns them on.

### Command permissions and GM approval

- Every command has one of three behaviors in the GM client that holds the bridge: allow, approve,
  or deny. The GM edits them in the new Command permissions window under Module Settings. The
  policy belongs to that browser profile, so different machines can hold different policies.
- A command set to approve holds until the GM decides. Foundry opens a Command Approval window
  with the command, the documents it would touch, and the values it would write, and plays a
  notification sound. The sound and the approval timeout are settings.
- Command discovery now describes what the connected GM client will actually run. The listing
  hides denied commands and marks approval waits in both plain and JSON output. A denied command
  refuses to run even as a dry run.
- The default policy sorts commands by what a mistake would cost. Reads and ordinary edits run on
  their own. Destructive commands, such as deleting documents, moving files, and resetting scene
  fog, wait for approval, so after the update a script can no longer delete content without a GM
  saying yes. The new high-risk commands are denied until a GM enables them.

### New commands

- `macro execute` runs a world macro with named arguments and a bounded timeout, then reports the
  return value and the chat messages the run created. A script macro that throws fails the
  command, and the error names what the macro raised. Off by default.
- `setting set` and `setting set-many` write world settings and report the value Foundry actually
  stored. `setting get-many` batch-reads settings and flags unknown keys per row. Writes are off
  by default.
- `user create`, `user update`, `user delete`, `user role set`, and `user permissions set` manage
  users from the CLI. Role and permission changes are off by default. Creating a user asks for
  approval.
- `scene region behavior executable create`, `update`, and `clone` author executeMacro region
  behaviors through a dedicated family with its own payload guards. Off by default.
- Player-facing actions: `scene activate`, `scene pull-users`, `journal show`, `image show`,
  `game pause`, `system reload`, and `chat flush`. A broadcast aimed at specific users reports who
  was offline. `system reload` and `chat flush` ask for approval by default.

### Security

- Managed file path checks now reject percent-encoded traversal. An encoded `..` segment or an
  encoded path separator inside a segment used to survive until after the boundary check.

### Fixes and other changes

- The CLI on your machine and the Foundry module now work only as a matched pair from the same
  release. A mixed pair refuses to connect, and the error says which side is behind, so update
  both together.
- The packaged `foundry-world-editor` Agent Skill is updated for the permission and approval flow
  and the new commands.
- Retries are more careful: when the bridge cannot prove a retry is the same request it already
  handled, it refuses it rather than risk running the command twice.
- A managed file listing no longer fails on an entry it cannot represent, and it names the managed
  data root it addresses.
- Only GM users see the module's settings.

## [1.0.0] - 2026-08-18

The first public release. fvtt-world-cli connects an AI agent to a live Foundry VTT world: a local
CLI, an authenticated daemon, and a bridge module that perform every change through Foundry's own
APIs, exactly as a GM would in the UI — no browser automation, no editing world files on disk.

### World editing

- The everyday GM surface is covered: actors and their inventories, items, journals, scenes down to
  individual tokens, walls, lights, and regions, roll tables, playlists, card stacks, combat
  encounters, chat, macros, folders, and active effects.
- Content can be searched across the world and compendiums, imported from compendium packs, and
  organized into folders; ownership changes go through dedicated GM-gated commands.
- Managed world assets can be inspected, uploaded, and audited for broken references, within a
  strict per-world file boundary.

### Built for agents

- Structured JSON output, runtime schema discovery, and a global `--dry-run` preview make the
  command surface safe to automate.
- The packaged `foundry-world-editor` Agent Skill teaches Claude Code, Codex, and other compatible
  agents to drive the CLI; `fvtt-world-cli skill install` manages it and updates keep it current.
- The full documentation ships inside the package and prints via `fvtt-world-cli docs`, so the
  installed CLI is self-describing offline.

### Safety

- Everything stays on your machine: the daemon accepts loopback connections only, and every browser
  pairs once through an explicit approval at the terminal.
- Foundry remains the authority: changes run through its Document APIs and validation under the
  GM's permissions, and there is no arbitrary-code execution path.
- File writes are confined to the active world's managed assets and always exclude its manifest,
  databases, and compendium packs.

### Compatibility

- Supported and verified on Foundry VTT v13 and v14. Version-dependent behavior is capability-gated
  and reported per command.
