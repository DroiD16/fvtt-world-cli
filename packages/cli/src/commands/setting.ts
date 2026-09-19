import { Option } from "commander";

import { createSettingSetParams, resolveSettingItems } from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import { parseIdList, parseJsonValue, parseSettingItems } from "../parse.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand
} from "./shared.js";

interface SettingScopeOptions {
  namespace: string;
  key: string;
}

interface ListSettingsOptions extends NameFilterOptions, PaginationOptions {}

interface GetManySettingsOptions {
  ids: string[];
}

interface SetSettingOptions extends SettingScopeOptions {
  valueJson: unknown;
}

interface SetManySettingsOptions {
  itemsJson?: Record<string, unknown>[];
  itemsStdin?: boolean;
}

export function registerSetting({ program, dependencies }: RegistrationContext) {
  const setting = program.command("setting").description("Foundry game settings");
  setting.addHelpText(
    "after",
    [
      "",
      "Result key (--json): .result.settings[] (list, metadata only; get-many, metadata + value) /",
      ".result.setting (get, metadata + value). A write returns the row's fields directly on .result",
      "(namespace, key, scope, previous, value, requiresReload, changed) — set-many returns .result.outcomes[].",
      "",
      "Only settings REGISTERED IN THIS SESSION are visible: a value still stored in the world by a",
      "disabled/uninstalled module has no registration and reports SETTING_NOT_FOUND.",
      "`--name` matches the namespace, the key, the raw registration name AND the localized label.",
      "Scope caveats: a `client`-scope value is this GM CLIENT's localStorage value, and a `user`-scope",
      "value is resolved for the CURRENT GM USER — neither is ever another player's value.",
      "",
      "`set`/`set-many` always refuse the `fvtt-world-cli` namespace, so the bridge's own",
      "authorization settings stay beyond the CLI's reach. A write whose row reports",
      "requiresReload:true needs `system reload`",
      "(or a manual browser reload) before Foundry acts on it."
    ].join("\n")
  );
  addNameFilterOption(
    addPaginationOptions(bindProtocolCommand(setting.command("list"), "setting.list"))
  ).action(async function listSettings(options: ListSettingsOptions) {
    await executeRemoteCommand({
      commandName: "setting.list",
      params: { ...nameFilterParams(options), ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(setting.command("get"), "setting.get")
    .requiredOption("--namespace <namespace>", 'Setting namespace (e.g. "core" or a module id)')
    .requiredOption("--key <key>", "Setting key within the namespace")
    .action(async function getSetting(options: SettingScopeOptions) {
      await executeRemoteCommand({
        commandName: "setting.get",
        params: { namespace: options.namespace, key: options.key },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(setting.command("get-many"), "setting.get-many")
    .requiredOption(
      "--ids <list>",
      'Comma-separated setting ids in "namespace.key" form (e.g. core.chatBubbles,my-module.apiKey)',
      parseIdList
    )
    .action(async function getManySettings(options: GetManySettingsOptions) {
      await executeRemoteCommand({
        commandName: "setting.get-many",
        params: { ids: options.ids },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(setting.command("set"), "setting.set")
    .requiredOption("--namespace <namespace>", 'Setting namespace (e.g. "core" or a module id)')
    .requiredOption("--key <key>", "Setting key within the namespace")
    .requiredOption(
      "--value-json <json>",
      'New value as a JSON literal — true, 42, "text", [..] or {..}; a quoted string stays distinct from a boolean or a number',
      (value: string) => parseJsonValue(value, "--value-json")
    )
    .action(async function setSetting(options: SetSettingOptions) {
      await executeRemoteCommand({
        commandName: "setting.set",
        params: createSettingSetParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(setting.command("set-many"), "setting.set-many")
    .addOption(
      new Option(
        "--items-json <json>",
        'Setting writes as a JSON ARRAY of {"namespace","key","value"} objects'
      ).argParser((value: string) => parseSettingItems(value, "--items-json"))
    )
    .addOption(new Option("--items-stdin", "Read that JSON array from stdin instead").conflicts("itemsJson"))
    .action(async function setManySettings(options: SetManySettingsOptions) {
      const items = await resolveSettingItems(options, dependencies);
      await executeRemoteCommand({
        commandName: "setting.set-many",
        params: { items },
        command: this,
        dependencies
      });
    });
}
