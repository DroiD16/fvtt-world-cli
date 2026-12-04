import {
  COMMAND_DEFINITIONS,
  COMMAND_NAMES,
  DISCOVERABLE_COMMAND_NAMES,
  getCommandDefinition
} from "./commands.js";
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

export const COMMAND_QUERY_MISS_HINT =
  "No command matched every word of the query. Try fewer or different words, or list one family.";

/**
 * @param {{ family?: string, query?: string }} filters
 * @returns {string[] | null}
 */
export function findCommands({ family, query }) {
  const names = DISCOVERABLE_COMMAND_NAMES.filter((name) => !family || name.startsWith(`${family}.`));
  if (query === undefined) return names;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  return names
    .flatMap((name, index) => {
      const { description, paramsSchema } = COMMAND_DEFINITIONS[name];
      const fields = [
        name.toLowerCase(),
        description.toLowerCase(),
        Object.keys(paramsSchema.properties)
          .map((key) => key.toLowerCase())
          .join(" ")
      ];
      const tiers = [0, 0, 0];
      for (const word of words) {
        const tier = fields.findIndex((field) => field.includes(word));
        if (tier === -1) return [];
        tiers[tier] += 1;
      }
      return [{ name, index, tiers }];
    })
    .sort((a, b) => b.tiers[0] - a.tiers[0] || b.tiers[1] - a.tiers[1] || a.index - b.index)
    .map((match) => match.name);
}
