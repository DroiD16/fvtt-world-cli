import {
  closedObjectSchema,
  cmd,
  crudCommands,
  deepFreeze,
  dryRunProperty,
  freeformObjectSchema,
  idempotencyKeyProperty,
  nonEmptyStringSchema,
  paginatedListSchema,
  patchFrom
} from "./shared.js";

const combatScopeProperties = { combatId: nonEmptyStringSchema };

const combatDataSchema = closedObjectSchema({
  name: { type: "string" },
  type: nonEmptyStringSchema,
  system: freeformObjectSchema,
  scene: { type: ["string", "null"], minLength: 1 },
  sort: { type: "integer" },
  flags: freeformObjectSchema
});

const combatPatchSchema = patchFrom(combatDataSchema, { omit: ["type"] });

const combatExpectedStateProperties = {
  expectedRound: { type: "integer", minimum: 0 },
  expectedTurn: { type: ["integer", "null"], minimum: 0 }
};

export const COMBAT_TRANSITIONS = deepFreeze(["none", "turn", "round"]);

export const COMBAT_MUTATION_OUTCOMES = deepFreeze(["committed", "unknown", "not-executed"]);

export const COMBAT_ROLL_MODES = deepFreeze(["public", "gm", "blind", "self"]);

export const COMBAT_INITIATIVE_SELECTIONS = deepFreeze(["all", "npc"]);

export const COMBAT_INITIATIVE_MODES = deepFreeze(["ids", ...COMBAT_INITIATIVE_SELECTIONS]);

const combatAdvanceSchema = closedObjectSchema(
  {
    ...combatScopeProperties,
    ...combatExpectedStateProperties,
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  ["combatId", "idempotencyKey"]
);

const combatActionSchema = closedObjectSchema(
  { ...combatScopeProperties, ...dryRunProperty, ...idempotencyKeyProperty },
  ["combatId"]
);

const combatRollInitiativeSchema = closedObjectSchema(
  {
    ...combatScopeProperties,
    combatantIds: { type: "array", minItems: 1, items: nonEmptyStringSchema },
    select: { type: "string", enum: [...COMBAT_INITIATIVE_SELECTIONS] },
    formula: nonEmptyStringSchema,
    rollMode: { type: "string", enum: [...COMBAT_ROLL_MODES] },
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  ["combatId", "idempotencyKey"]
);

const combatSetInitiativeSchema = closedObjectSchema(
  {
    ...combatScopeProperties,
    combatantId: nonEmptyStringSchema,
    initiative: { type: ["number", "null"] },
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  ["combatId", "combatantId", "initiative"]
);

const combatantCreateSchema = closedObjectSchema({
  type: nonEmptyStringSchema,
  system: freeformObjectSchema,
  actorId: { type: ["string", "null"], minLength: 1 },
  tokenId: { type: ["string", "null"], minLength: 1 },
  sceneId: { type: ["string", "null"], minLength: 1 },
  name: { type: "string" },
  img: { type: ["string", "null"], minLength: 1 },
  initiative: { type: ["number", "null"] },
  hidden: { type: "boolean" },
  defeated: { type: "boolean" },
  group: { type: ["string", "null"], minLength: 1 },
  roundJoined: { type: "integer", minimum: 1 },
  flags: freeformObjectSchema
});

const combatantPatchSchema = patchFrom(combatantCreateSchema, { omit: ["type", "initiative"] });

const combatantGroupCreateSchema = closedObjectSchema({
  type: nonEmptyStringSchema,
  system: freeformObjectSchema,
  name: { type: "string" },
  img: { type: ["string", "null"], minLength: 1 },
  initiative: { type: ["number", "null"] },
  flags: freeformObjectSchema
});

const combatantGroupPatchSchema = patchFrom(combatantGroupCreateSchema, { omit: ["type"] });

export const combatCommands = {
  ...crudCommands("combat", {
    idKey: "combatId",
    createSchema: combatDataSchema,
    patchSchema: combatPatchSchema,
    listSchema: paginatedListSchema,
    descriptions: {
      list: "List the combat encounters of the world.",
      get: "Read one combat encounter with its combatants.",
      create: "Create a combat encounter.",
      update: "Patch the stored fields of a combat encounter.",
      delete: "Delete a combat encounter."
    }
  }),
  "combat.start": cmd(combatActionSchema, {
    description: "Begin an encounter at round 1, turn 0.",
    mutation: true
  }),
  "combat.activate": cmd(combatActionSchema, {
    description: "Make an encounter the world's active one, deactivating every other active encounter.",
    mutation: true
  }),
  "combat.next-turn": cmd(combatAdvanceSchema, {
    description:
      "Advance a combat encounter to the next turn, rolling into the next round at the end of the order.",
    mutation: true
  }),
  "combat.previous-turn": cmd(combatAdvanceSchema, {
    description:
      "Rewind a combat encounter to the previous turn, which at turn 0 rewinds the round and at round 1 unstarts the encounter.",
    mutation: true
  }),
  "combat.next-round": cmd(combatAdvanceSchema, {
    description: "Advance a combat encounter to the next round.",
    mutation: true
  }),
  "combat.previous-round": cmd(combatAdvanceSchema, {
    description: "Rewind a combat encounter to the previous round, which at round 1 unstarts the encounter.",
    mutation: true
  }),
  "combat.reset-initiative": cmd(combatActionSchema, {
    description: "Clear the initiative of every combatant in an encounter.",
    mutation: true
  }),
  "combat.roll-initiative": cmd(combatRollInitiativeSchema, {
    description: "Roll initiative for all, NPC-only, or selected combatants through Foundry's own rolls.",
    mutation: true
  }),
  "combat.set-initiative": cmd(combatSetInitiativeSchema, {
    description: "Assign an initiative value to one combatant without rolling or chat.",
    mutation: true
  }),
  ...crudCommands("combat.combatant", {
    scopeProperties: combatScopeProperties,
    idKey: "combatantId",
    createSchema: combatantCreateSchema,
    patchSchema: combatantPatchSchema,
    descriptions: {
      list: "List the combatants of an encounter.",
      get: "Read one combatant of an encounter.",
      create: "Add a combatant to an encounter.",
      update: "Patch the stored fields of a combatant.",
      delete: "Remove a combatant from an encounter."
    }
  }),
  ...crudCommands("combat.group", {
    scopeProperties: combatScopeProperties,
    idKey: "groupId",
    createSchema: combatantGroupCreateSchema,
    patchSchema: combatantGroupPatchSchema,
    descriptions: {
      list: "List the combatant groups of an encounter.",
      get: "Read one combatant group of an encounter.",
      create: "Create a combatant group in an encounter.",
      update: "Patch the stored fields of a combatant group.",
      delete: "Delete a combatant group of an encounter."
    }
  })
};
