import type { RegistrationContext } from "./shared.js";
import { bindProtocolCommand, remoteActions } from "./shared.js";
import { parseBoolean } from "../parse.js";

interface PauseGameOptions {
  paused: boolean;
}

export function registerGame({ program, dependencies }: RegistrationContext) {
  const remote = remoteActions(dependencies);
  const game = program.command("game").description("Foundry game-state commands");
  game.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.paused, .result.previousPaused and .result.changed (pause)."
  );
  bindProtocolCommand(game.command("pause"), "game.pause")
    .requiredOption("--paused <paused>", "Target pause state (true|false)", parseBoolean)
    .action(remote((options: PauseGameOptions) => ({ paused: options.paused })));
}
