import { BATCH_GET_MAX_IDS, BATCH_WRITE_MAX_ITEMS } from "../constants.js";

/**
 * @param {Record<string, any>} paramsSchema
 * @param {{ description: string, mutation?: boolean, discovery?: boolean, sideEffect?: boolean }} options
 */
export function cmd(paramsSchema, { description, mutation = false, discovery = true, sideEffect = false }) {
  if (typeof description !== "string" || description.trim().length === 0) {
    throw new Error("Every command definition needs a description");
  }
  if (mutation && sideEffect) {
    throw new Error(
      "A mutation already implies an effect: sideEffect is only stored on non-mutating commands"
    );
  }
  return {
    description,
    mutation,
    ...(sideEffect ? { sideEffect: true } : {}),
    ...(discovery ? {} : { discovery: false }),
    paramsSchema
  };
}

/**
 * @template T
 * @param {Record<string, T>[]} families
 * @returns {Record<string, T>}
 */
export function mergeCommandFamilies(families) {
  const merged = {};
  for (const family of families) {
    for (const [name, definition] of Object.entries(family)) {
      if (Object.hasOwn(merged, name)) throw new Error(`Duplicate command definition: ${name}`);
      merged[name] = definition;
    }
  }
  return merged;
}

const deepFrozen = new WeakSet();

/**
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function deepFreeze(value) {
  if (value === null || typeof value !== "object" || deepFrozen.has(value)) return value;
  deepFrozen.add(value);
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return Object.freeze(value);
}

/**
 * @param {{ properties: Record<string, object> }} createSchema
 * @param {{ omit?: string[], prepend?: Record<string, object> }} [options]
 */
export const patchFrom = (createSchema, { omit = [], prepend = {} } = {}) => ({
  type: "object",
  required: [],
  properties: {
    ...prepend,
    ...Object.fromEntries(Object.entries(createSchema.properties).filter(([field]) => !omit.includes(field)))
  },
  additionalProperties: false,
  minProperties: 1
});

export const nonEmptyStringSchema = { type: "string", minLength: 1 };

export function closedObjectSchema(properties, required = []) {
  return {
    type: "object",
    required,
    properties,
    additionalProperties: false
  };
}

export function openPayloadSchema(properties) {
  return {
    type: "object",
    required: [],
    properties,
    additionalProperties: true,
    minProperties: 1
  };
}

export const emptyObjectSchema = closedObjectSchema({});

export const paginationProperties = {
  limit: { type: "integer", minimum: 1 },
  offset: { type: "integer", minimum: 0 }
};

export const paginatedListSchema = closedObjectSchema({ ...paginationProperties });

export const nameFilterProperty = {
  name: nonEmptyStringSchema
};

export const nameFilteredListSchema = closedObjectSchema({ ...nameFilterProperty, ...paginationProperties });

export const folderFilteredListSchema = closedObjectSchema({
  ...nameFilterProperty,
  folder: nonEmptyStringSchema,
  ...paginationProperties
});

export const statusSetProperties = {
  statusId: { type: "string", minLength: 1 },
  active: { type: "boolean" },
  overlay: { type: "boolean" }
};

export const dryRunProperty = {
  dryRun: { type: "boolean" }
};

export const includeProperty = {
  include: { type: "array", items: { type: "string", enum: ["flags", "effects"] } }
};

export const itemGetIncludeProperty = {
  include: { type: "array", items: { type: "string", enum: ["flags", "effects", "prepared"] } }
};

export const actorIncludeProperty = {
  include: {
    type: "array",
    items: { type: "string", enum: ["flags", "effects", "items", "items.flags", "items.effects", "prepared"] }
  }
};

export const batchIdsProperty = {
  ids: {
    type: "array",
    minItems: 1,
    maxItems: BATCH_GET_MAX_IDS,
    items: { type: "string", minLength: 1 }
  }
};

export const tokenIncludeProperty = {
  include: { type: "array", items: { type: "string", enum: ["prepared", "delta"] } }
};

export const tokenDeltaIncludeProperty = {
  include: { type: "array", items: { type: "string", enum: ["delta"] } }
};

export const compendiumIncludeProperty = {
  include: { type: "array", items: { type: "string", enum: ["effects"] } }
};

export const userIdsProperty = {
  userIds: { type: "array", items: { type: "string", minLength: 1 }, minItems: 1 }
};

export const idempotencyKeyProperty = {
  idempotencyKey: { type: "string", minLength: 1 }
};

function batchCreateManyProperties(itemSchema) {
  return {
    data: {
      type: "array",
      minItems: 1,
      maxItems: BATCH_WRITE_MAX_ITEMS,
      items: itemSchema
    }
  };
}

function batchUpdateManyProperties(patchSchema) {
  return {
    patches: {
      type: "array",
      minItems: 1,
      maxItems: BATCH_WRITE_MAX_ITEMS,
      items: {
        type: "object",
        required: ["id", "patch"],
        properties: {
          id: { type: "string", minLength: 1 },
          patch: patchSchema
        },
        additionalProperties: false
      }
    }
  };
}

export const batchWriteIdsProperty = {
  ids: {
    type: "array",
    minItems: 1,
    maxItems: BATCH_WRITE_MAX_ITEMS,
    items: { type: "string", minLength: 1 }
  }
};

const BATCH_VERB_DESCRIPTIONS = {
  "create-many": (noun) =>
    `Create several ${noun} documents in one request and report each element's outcome.`,
  "update-many": (noun) =>
    `Patch several ${noun} documents in one request and report each element's outcome.`,
  "delete-many": (noun) =>
    `Delete several ${noun} documents in one request and report each element's outcome.`
};

/**
 * @param {string} prefix
 * @param {{ noun: string, scopeProperties: Record<string, object>, createSchema?: object, patchSchema?: object, verbs?: string[], extraProperties?: Record<string, Record<string, object>> }} config
 */
export function batchWriteCommands(
  prefix,
  {
    noun,
    scopeProperties,
    createSchema,
    patchSchema,
    verbs = ["create-many", "update-many", "delete-many"],
    extraProperties = {}
  }
) {
  const scopeKeys = Object.keys(scopeProperties);
  const build = (suffix, required, properties) =>
    cmd(
      {
        type: "object",
        required: [...scopeKeys, required],
        properties: {
          ...scopeProperties,
          ...properties,
          ...(extraProperties[suffix] ?? {}),
          ...dryRunProperty,
          ...idempotencyKeyProperty
        },
        additionalProperties: false
      },
      { description: BATCH_VERB_DESCRIPTIONS[suffix](noun), mutation: true }
    );

  const builders = {
    "create-many": () => {
      if (!createSchema) {
        throw new Error(
          `${prefix}.create-many needs a createSchema: without it every element is unvalidated`
        );
      }
      return build("create-many", "data", batchCreateManyProperties(createSchema));
    },
    "update-many": () => {
      if (!patchSchema) {
        throw new Error(`${prefix}.update-many needs a patchSchema: without it no element patch is accepted`);
      }
      return build("update-many", "patches", batchUpdateManyProperties(patchSchema));
    },
    "delete-many": () => build("delete-many", "ids", batchWriteIdsProperty)
  };

  return Object.fromEntries(verbs.map((suffix) => [`${prefix}.${suffix}`, builders[suffix]()]));
}

/**
 * @param {string} prefix
 * @param {{
 *   scopeProperties?: Record<string, object>,
 *   idKey?: string,
 *   createSchema?: object,
 *   patchSchema?: object,
 *   clonePatchSchema?: object,
 *   listSchema?: object,
 *   listExtra?: Record<string, object>,
 *   listAfter?: Record<string, object>,
 *   getExtra?: Record<string, object>,
 *   getManyExtra?: Record<string, object>,
 *   createExtra?: Record<string, object>,
 *   createAfter?: Record<string, object>,
 *   updateExtra?: Record<string, object>,
 *   updateAfter?: Record<string, object>,
 *   deleteExtra?: Record<string, object>,
 *   cloneExtra?: Record<string, object>,
 *   descriptions: Partial<Record<"list" | "get" | "get-many" | "create" | "update" | "delete" | "clone", string>>
 * }} config
 */
export function crudCommands(
  prefix,
  {
    scopeProperties = emptyScopeProperties,
    idKey,
    createSchema,
    patchSchema,
    clonePatchSchema = patchSchema,
    listSchema,
    listExtra = {},
    listAfter = {},
    getExtra = {},
    getManyExtra = {},
    createExtra = {},
    createAfter = {},
    updateExtra = {},
    updateAfter = {},
    deleteExtra = {},
    cloneExtra = {},
    descriptions
  }
) {
  const scopeKeys = Object.keys(scopeProperties);
  const idProperty = idKey ? { [idKey]: nonEmptyStringSchema } : {};
  const targetKeys = idKey ? [...scopeKeys, idKey] : scopeKeys;

  const builders = {
    list: (description) =>
      cmd(
        listSchema ??
          closedObjectSchema(
            { ...scopeProperties, ...listExtra, ...paginationProperties, ...listAfter },
            scopeKeys
          ),
        { description }
      ),
    get: (description) =>
      cmd(closedObjectSchema({ ...scopeProperties, ...idProperty, ...getExtra }, targetKeys), {
        description
      }),
    "get-many": (description) =>
      cmd(closedObjectSchema({ ...batchIdsProperty, ...getManyExtra }, ["ids"]), { description }),
    create: (description) =>
      cmd(
        closedObjectSchema(
          {
            ...scopeProperties,
            data: createSchema,
            ...createExtra,
            ...dryRunProperty,
            ...idempotencyKeyProperty,
            ...createAfter
          },
          [...scopeKeys, "data"]
        ),
        { description, mutation: true }
      ),
    update: (description) =>
      cmd(
        closedObjectSchema(
          {
            ...scopeProperties,
            ...idProperty,
            patch: patchSchema,
            ...updateExtra,
            ...dryRunProperty,
            ...updateAfter
          },
          [...targetKeys, "patch"]
        ),
        { description, mutation: true }
      ),
    delete: (description) =>
      cmd(
        closedObjectSchema(
          { ...scopeProperties, ...idProperty, ...deleteExtra, ...dryRunProperty },
          targetKeys
        ),
        { description, mutation: true }
      ),
    clone: (description) =>
      cmd(
        closedObjectSchema(
          {
            ...scopeProperties,
            ...idProperty,
            patch: clonePatchSchema,
            ...cloneExtra,
            ...dryRunProperty,
            ...idempotencyKeyProperty
          },
          targetKeys
        ),
        { description, mutation: true }
      )
  };

  return Object.fromEntries(
    Object.entries(descriptions).map(([verb, description]) => [
      `${prefix}.${verb}`,
      builders[verb](description)
    ])
  );
}

export const sceneScopeProperties = { sceneId: nonEmptyStringSchema };

export const emptyScopeProperties = {};

export const actorScopeProperties = { actorId: nonEmptyStringSchema };

export const itemScopeProperties = { itemId: nonEmptyStringSchema };

export const actorItemScopeProperties = {
  actorId: nonEmptyStringSchema,
  itemId: nonEmptyStringSchema
};

export const sceneTokenScopeProperties = {
  sceneId: nonEmptyStringSchema,
  tokenId: nonEmptyStringSchema
};

export const sceneTokenItemScopeProperties = {
  sceneId: nonEmptyStringSchema,
  tokenId: nonEmptyStringSchema,
  itemId: nonEmptyStringSchema
};

export const nullableStringSchema = {
  type: ["string", "null"]
};

export const freeformObjectSchema = {
  type: "object",
  required: [],
  properties: {},
  additionalProperties: true
};

export function compendiumImportSchema(patchSchema) {
  return {
    type: "object",
    required: ["pack", "entryId"],
    properties: {
      pack: { type: "string", minLength: 1 },
      entryId: { type: "string", minLength: 1 },
      folder: nullableStringSchema,
      patch: patchSchema,
      ...dryRunProperty,
      ...idempotencyKeyProperty
    },
    additionalProperties: false
  };
}
