import type { RegistrationContext } from "./shared.js";
import { bindProtocolCommand } from "./shared.js";
import { executeRemoteCommand } from "../exec.js";
import { parseBoolean } from "../parse.js";

interface PauseGameOptions {
  paused: boolean;
}

export function registerGame({ program, dependencies }: RegistrationContext) {
  const game = program.command("game").description("Foundry game-state commands");
  game.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.paused, .result.previousPaused and .result.changed (pause)."
  );
  bindProtocolCommand(game.command("pause"), "game.pause")
    .requiredOption("--paused <paused>", "Target pause state (true|false)", parseBoolean)
    .action(async function pauseGame(options: PauseGameOptions) {
      await executeRemoteCommand({
        commandName: "game.pause",
        params: { paused: options.paused },
        command: this,
        dependencies
      });
    });
}
