import { MACRO_EXECUTE_TIMEOUT_DEFAULT_MS, MACRO_EXECUTE_TIMEOUT_MAX_MS } from "@fvtt-world-cli/protocol";

import { AWAIT_FLOOR_MARGIN_MS } from "./park-polling.js";

export function commandRunWaitMs(commandName: string, params: Record<string, unknown>): number | undefined {
  if (commandName !== "macro.execute") return undefined;
  const requested = params.timeoutMs;
  const macroTimeoutMs =
    typeof requested === "number" &&
    Number.isInteger(requested) &&
    requested >= 1 &&
    requested <= MACRO_EXECUTE_TIMEOUT_MAX_MS
      ? requested
      : MACRO_EXECUTE_TIMEOUT_DEFAULT_MS;
  return macroTimeoutMs + AWAIT_FLOOR_MARGIN_MS;
}
