import { COMMAND_DEFINITIONS, COMMAND_NAMES, getCommandDefinition } from "./commands.js";
import { deepFreeze } from "./schemas/shared.js";

/** @param {string} name */
export function familyOf(name) {
  const separator = name.indexOf(".");
  return separator === -1 ? name : name.slice(0, separator);
}

export const COMMAND_FAMILIES = deepFreeze([...new Set(COMMAND_NAMES.map((name) => familyOf(name)))]);

/** @param {string} name */
export function getCommandDescription(name) {
  return getCommandDefinition(name)?.description ?? null;
}

/** @param {string} name */
export function isMutationCommand(name) {
  return getCommandDefinition(name)?.mutation === true;
}

/** @param {string} name */
export function hasSideEffect(name) {
  const definition = getCommandDefinition(name);
  return definition !== null && (definition.mutation === true || definition.sideEffect === true);
}

/** @param {string} name */
export function isReadOnlyCommand(name) {
  return getCommandDefinition(name) !== null && !hasSideEffect(name);
}

/** @param {string} name */
export function supportsDryRun(name) {
  return Object.hasOwn(getCommandDefinition(name)?.paramsSchema?.properties ?? {}, "dryRun");
}

/** @param {string} name */
export function getCommandMetadata(name) {
  const definition = getCommandDefinition(name);
  if (definition === null) return null;
  return {
    command: name,
    family: familyOf(name),
    description: definition.description,
    mutation: definition.mutation === true,
    sideEffect: definition.sideEffect === true,
    readOnly: isReadOnlyCommand(name),
    dryRun: supportsDryRun(name),
    discoverable: definition.discovery !== false
  };
}

export const READ_ONLY_COMMANDS = deepFreeze(COMMAND_NAMES.filter((name) => isReadOnlyCommand(name)));

export const SIDE_EFFECT_COMMANDS = deepFreeze(
  COMMAND_NAMES.filter((name) => COMMAND_DEFINITIONS[name].sideEffect === true)
);
