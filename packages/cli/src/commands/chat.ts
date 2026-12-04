import { Option } from "commander";

import { createChatCreateParams } from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import { parseBoolean, parseNumber, parseWhisperIds } from "../parse.js";
import {
  type PaginationOptions,
  type RegistrationContext,
  addIdempotencyKeyOption,
  addPaginationOptions,
  paginationParams,
  bindProtocolCommand,
  DELETE_RESULT_KEY_HELP
} from "./shared.js";
import { write } from "../deps.js";

interface ChatMessageScopeOptions {
  messageId: string;
}

interface CreateChatOptions {
  content?: string;
  whisper?: string[];
  roll?: string;
  flavor?: string;
  blind?: boolean;
  style?: number;
  sound?: string;
  speakerJson?: string;
  alias?: string;
}

export function registerChat({ program, dependencies }: RegistrationContext) {
  const chat = program.command("chat").description("Foundry chat message commands");
  chat.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.message (single/write) / .result.messages[] (list)."
  );

  addPaginationOptions(bindProtocolCommand(chat.command("list"), "chat.list")).action(async function listChat(
    options: PaginationOptions
  ) {
    await executeRemoteCommand({
      commandName: "chat.list",
      params: { ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(chat.command("get"), "chat.get")
    .requiredOption("--message-id <messageId>", "Chat message id")
    .action(async function getChat(options: ChatMessageScopeOptions) {
      await executeRemoteCommand({
        commandName: "chat.get",
        params: { messageId: options.messageId },
        command: this,
        dependencies
      });
    });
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
    .action(async function createChatCommand(options: CreateChatOptions) {
      await executeRemoteCommand({
        commandName: "chat.create",
        params: createChatCreateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(chat.command("flush"), "chat.flush")
    .addHelpText(
      "after",
      "\nThe deletion is irreversible. --dry-run reports the message count without deleting anything." +
        "\nResult key (--json): .result.deleted (the count), .result.count and .result.remaining."
    )
    .action(async function flushChat() {
      await executeRemoteCommand({
        commandName: "chat.flush",
        params: {},
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(chat.command("delete"), "chat.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--message-id <messageId>", "Chat message id")
    .action(async function deleteChat(options: ChatMessageScopeOptions) {
      await executeRemoteCommand({
        commandName: "chat.delete",
        params: { messageId: options.messageId },
        command: this,
        dependencies
      });
    });
}
