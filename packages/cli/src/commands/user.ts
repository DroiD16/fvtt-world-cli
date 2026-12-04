import { Option } from "commander";

import { createUserCreateParams, createUserUpdateParams, type UserFieldOptions } from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import { parseUserPermissions, parseUserRole } from "../parse.js";
import { addUserFieldOptions } from "./field-options.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  addIdempotencyKeyOption,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand
} from "./shared.js";

interface UserScopeOptions {
  userId: string;
}

interface ListUsersOptions extends NameFilterOptions, PaginationOptions {}

interface CreateUserOptions extends UserFieldOptions {
  name: string;
  role?: number;
}

interface UpdateUserOptions extends UserFieldOptions, UserScopeOptions {
  name?: string;
}

interface SetUserRoleOptions extends UserScopeOptions {
  role: number;
}

interface SetUserPermissionsOptions extends UserScopeOptions {
  permissionsJson: Record<string, unknown>;
}

export function registerUser({ program, dependencies }: RegistrationContext) {
  const user = program.command("user").description("Foundry user commands");
  user.addHelpText(
    "afterAll",
    [
      "",
      "Result key (--json): .result.user (get, create, update) / .result.users[] (list). `delete`,",
      "`role set` and `permissions set` return their fields directly on .result."
    ].join("\n")
  );
  user.addHelpText(
    "after",
    [
      "",
      "No user command accepts a password: Foundry sends passwords in the clear and hashes them",
      "server-side, so account credentials stay outside the bridge. Neither `role set` nor `delete`",
      "accepts the GM user the bridge itself runs through — the agent cannot demote or remove its",
      "own account.",
      "Roles are integers: 1=player, 2=trusted player, 3=assistant GM, 4=gamemaster."
    ].join("\n")
  );
  addNameFilterOption(addPaginationOptions(bindProtocolCommand(user.command("list"), "user.list"))).action(
    async function listUsers(options: ListUsersOptions) {
      await executeRemoteCommand({
        commandName: "user.list",
        params: { ...nameFilterParams(options), ...paginationParams(options) },
        command: this,
        dependencies
      });
    }
  );
  bindProtocolCommand(user.command("get"), "user.get")
    .requiredOption("--user-id <userId>", "User id")
    .action(async function getUser(options: UserScopeOptions) {
      await executeRemoteCommand({
        commandName: "user.get",
        params: { userId: options.userId },
        command: this,
        dependencies
      });
    });
  addUserFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(user.command("create"), "user.create"))
      .requiredOption("--name <name>", "User name")
      .addOption(
        new Option(
          "--role <role>",
          "Role for the new user (1=player, 2=trusted player, 3=assistant GM, 4=gamemaster; default player)"
        ).argParser(parseUserRole)
      ),
    "create"
  )
    .option("--data-json <json>", "Extra user fields (e.g. flags) as a JSON object (merged last)")
    .action(async function createUser(options: CreateUserOptions) {
      await executeRemoteCommand({
        commandName: "user.create",
        params: createUserCreateParams(options),
        command: this,
        dependencies
      });
    });
  addUserFieldOptions(
    bindProtocolCommand(user.command("update"), "user.update")
      .requiredOption("--user-id <userId>", "User id")
      .option("--name <name>", "New user name"),
    "update"
  )
    .option("--patch-json <json>", "Extra user patch fields (e.g. flags) as a JSON object (merged last)")
    .action(async function updateUser(options: UpdateUserOptions) {
      await executeRemoteCommand({
        commandName: "user.update",
        params: createUserUpdateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(user.command("delete"), "user.delete")
    .requiredOption("--user-id <userId>", "User id")
    .action(async function deleteUser(options: UserScopeOptions) {
      await executeRemoteCommand({
        commandName: "user.delete",
        params: { userId: options.userId },
        command: this,
        dependencies
      });
    });
  const userRole = user.command("role").description("User role (which capabilities the role grants)");
  bindProtocolCommand(userRole.command("set"), "user.role.set")
    .requiredOption("--user-id <userId>", "User id")
    .requiredOption(
      "--role <role>",
      "New role (1=player, 2=trusted player, 3=assistant GM, 4=gamemaster)",
      parseUserRole
    )
    .action(async function setUserRole(options: SetUserRoleOptions) {
      await executeRemoteCommand({
        commandName: "user.role.set",
        params: { userId: options.userId, role: options.role },
        command: this,
        dependencies
      });
    });
  const userPermissions = user
    .command("permissions")
    .description("Per-user permission overrides on top of the role defaults");
  bindProtocolCommand(userPermissions.command("set"), "user.permissions.set")
    .requiredOption("--user-id <userId>", "User id")
    .requiredOption(
      "--permissions-json <json>",
      'Overrides as a JSON object, e.g. {"FILES_UPLOAD":true,"MACRO_SCRIPT":false,"BROADCAST_AUDIO":null} — true grants, false revokes, null drops the override so the role default applies again. Names are validated against the installed Foundry version.',
      parseUserPermissions
    )
    .action(async function setUserPermissions(options: SetUserPermissionsOptions) {
      await executeRemoteCommand({
        commandName: "user.permissions.set",
        params: { userId: options.userId, permissions: options.permissionsJson },
        command: this,
        dependencies
      });
    });
}
