# Compatibility

The bridge requires Foundry VTT v14. Run `fvtt-world-cli system info --json` to check the
connected build. The CLI, MCP server, daemon and Foundry module must all come from the same
World CLI release.

## Foundry capabilities

- `macro.approve` and `macro.approve-many` require Foundry 14.371 or later. Earlier builds lack
  the macro approval API.
- Read a document before editing it. Game systems and modules can change the available fields
  and region behavior types.
- Foundry accepts the update keys `-=key` for deletion and `==key` for forced replacement.
  It logs a deprecation warning in the GM browser console for each key. The bridge passes them
  through unchanged.

## Operating systems

The live smoke tests run the CLI and MCP server on Linux. They connect directly to the MCP
server over stdio. Agent apps, Windows and macOS have not been verified.

## When an operation is unavailable

`UNSUPPORTED_OPERATION` means the connected Foundry runtime cannot perform the requested operation.
Repeating the same request will not fix it. Choose a supported operation or use a compatible runtime.
