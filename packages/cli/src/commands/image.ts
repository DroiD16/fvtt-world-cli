import type { RegistrationContext } from "./shared.js";
import { bindProtocolCommand } from "./shared.js";
import { executeRemoteCommand } from "../exec.js";
import { parseCsvList } from "../parse.js";

interface ShowImageOptions {
  src: string;
  title?: string;
  userIds?: string[];
}

export function registerImage({ program, dependencies }: RegistrationContext) {
  const image = program.command("image").description("Foundry image popout commands");
  image.addHelpText(
    "afterAll",
    [
      "",
      "Result key (--json): .result.src, .result.title, .result.userIds, .result.activeUserIds,",
      ".result.inactiveUserIds and .result.dispatched (show)."
    ].join("\n")
  );
  image.addHelpText(
    "after",
    [
      "",
      "`--src` takes a path inside Foundry's managed `data` source (e.g. worlds/<worldId>/art/map.webp)",
      "or an http(s) URL. A host filesystem path is refused. Showing an image is a broadcast, not a",
      "mutation: nothing is written and nothing can be confirmed afterwards."
    ].join("\n")
  );
  bindProtocolCommand(image.command("show"), "image.show")
    .requiredOption("--src <src>", "Managed data-relative image path or http(s) URL")
    .option("--title <title>", "Window title (default: derived by Foundry from the source)")
    .option(
      "--user-ids <list>",
      "Comma-separated user ids to show it to (default: every user); offline users are reported as skipped",
      (value: string) => parseCsvList(value, "--user-ids")
    )
    .action(async function showImage(options: ShowImageOptions) {
      await executeRemoteCommand({
        commandName: "image.show",
        params: {
          src: options.src,
          ...(options.title !== undefined ? { title: options.title } : {}),
          ...(options.userIds ? { userIds: options.userIds } : {})
        },
        command: this,
        dependencies
      });
    });
}
