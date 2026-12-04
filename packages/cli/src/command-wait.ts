import { MACRO_EXECUTE_TIMEOUT_DEFAULT_MS } from "@fvtt-world-cli/protocol";

import { AWAIT_FLOOR_MARGIN_MS } from "./park-polling.js";

export function commandRunWaitMs(commandName: string, params: Record<string, unknown>): number | undefined {
  if (commandName !== "macro.execute") return undefined;
  const macroTimeoutMs =
    typeof params.timeoutMs === "number" ? params.timeoutMs : MACRO_EXECUTE_TIMEOUT_DEFAULT_MS;
  return macroTimeoutMs + AWAIT_FLOOR_MARGIN_MS;
}
