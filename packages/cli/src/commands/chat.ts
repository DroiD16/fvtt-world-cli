import { Option } from "commander";

import { createChatCreateParams } from "../params.js";
import { parseBoolean, parseNumber, parseWhisperIds } from "../parse.js";
import {
  type PaginationOptions,
  type RegistrationContext,
  addIdempotencyKeyOption,
  addPaginationOptions,
  paginationParams,
  bindProtocolCommand,
  DELETE_RESULT_KEY_HELP,
  remoteActions
} from "./shared.js";

interface ChatMessageScopeOptions {
  messageId: string;
}

export function registerChat({ program, dependencies }: RegistrationContext) {
  const remote = remoteActions(dependencies);
  const chat = program.command("chat").description("Foundry chat message commands");
  chat.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.message (single/write) / .result.messages[] (list)."
  );

  addPaginationOptions(bindProtocolCommand(chat.command("list"), "chat.list")).action(
    remote((options: PaginationOptions) => ({ ...paginationParams(options) }))
  );
  bindProtocolCommand(chat.command("get"), "chat.get")
    .requiredOption("--message-id <messageId>", "Chat message id")
    .action(remote((options: ChatMessageScopeOptions) => ({ messageId: options.messageId })));
  addIdempotencyKeyOption(bindProtocolCommand(chat.command("create"), "chat.create"))
    .option("--content <content>", "Message text/HTML")
    .option("--whisper <userIds>", "Comma-separated user ids to whisper to (raw ids)", parseWhisperIds)
    .option("--roll <formula>", "Dice/roll formula (e.g. 2d6+3) evaluated via the Roll API")
    .option("--flavor <flavor>", "Flavor text")
    .addOption(new Option("--blind <blind>", "Blind roll/whisper").argParser(parseBoolean))
    .addOption(
      new Option("--style <style>", "Message style number (advanced; Foundry validates)").argParser(
        parseNumber
      )
    )
    .option("--sound <sound>", "Sound file path to play with the message")
    .option("--speaker-json <json>", "Speaker object as JSON (scene/actor/token/alias)")
    .option("--alias <alias>", "Convenience: sets speaker.alias")
    .action(remote(createChatCreateParams));
  bindProtocolCommand(chat.command("flush"), "chat.flush")
    .addHelpText(
      "after",
      "\nThe deletion is irreversible. --dry-run reports the message count without deleting anything." +
        "\nResult key (--json): .result.deleted (the count), .result.count and .result.remaining."
    )
    .action(remote(() => ({})));
  bindProtocolCommand(chat.command("delete"), "chat.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--message-id <messageId>", "Chat message id")
    .action(remote((options: ChatMessageScopeOptions) => ({ messageId: options.messageId })));
}
