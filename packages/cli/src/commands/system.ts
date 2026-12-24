import type { RegistrationContext } from "./shared.js";
import { bindProtocolCommand, remoteActions } from "./shared.js";
import { parseIncludeFor } from "../parse.js";

interface SystemInfoOptions {
  include?: string[];
}

export function registerSystem({ program, dependencies }: RegistrationContext) {
  const remote = remoteActions(dependencies);
  const system = program.command("system").description("Foundry bridge system commands");
  system.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.pong + .result.bridge (ping); .result.foundry.* / .result.system.* / .result.world.* / .result.module.* / .result.moduleCount / .result.activeModuleCount / .result.modules[] (with --include modules) / .result.bridge.* / .result.limits.* (info)."
  );
  bindProtocolCommand(system.command("ping"), "system.ping").action(remote(() => ({})));
  bindProtocolCommand(system.command("info"), "system.info")
    .option(
      "--include <fields>",
      "Comma-separated extra fields (modules adds the installed module list)",
      parseIncludeFor("system.info")
    )
    .action(remote((options: SystemInfoOptions) => (options.include ? { include: options.include } : {})));
  bindProtocolCommand(system.command("reload"), "system.reload")
    .addHelpText(
      "after",
      "\nThe bridge drops and reconnects on its own; pair it with a setting whose row reports requiresReload." +
        "\nResult key (--json): .result.reloading."
    )
    .action(remote(() => ({})));
}
