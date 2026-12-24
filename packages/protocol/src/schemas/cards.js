import { CARDS_PASS_MAX_IDS } from "../constants.js";
import { ownershipLevelSchema, ownershipSetSchema } from "./ownership-users.js";
import {
  closedObjectSchema,
  cmd,
  compendiumImportSchema,
  crudCommands,
  deepFreeze,
  dryRunProperty,
  folderFilteredListSchema,
  freeformObjectSchema,
  idempotencyKeyProperty,
  nameFilterProperty,
  nonEmptyStringSchema,
  paginationProperties,
  patchFrom
} from "./shared.js";

const cardsScopeProperties = { cardsId: nonEmptyStringSchema };

const cardFaceSchema = closedObjectSchema({
  name: { type: "string" },
  text: { type: "string" },
  img: { type: ["string", "null"], minLength: 1 }
});

const cardCreateSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    description: { type: "string" },
    type: nonEmptyStringSchema,
    system: freeformObjectSchema,
    suit: { type: "string" },
    value: { type: ["number", "null"] },
    back: cardFaceSchema,
    faces: { type: "array", items: cardFaceSchema },
    face: { type: ["integer", "null"], minimum: 0 },
    width: { type: ["integer", "null"], minimum: 1 },
    height: { type: ["integer", "null"], minimum: 1 },
    rotation: { type: "number", minimum: 0, exclusiveMaximum: 360 },
    sort: { type: "integer" },
    flags: freeformObjectSchema
  },
  ["name"]
);

const cardPatchSchema = patchFrom(cardCreateSchema, { omit: ["type"] });

const cardsDataSchema = closedObjectSchema(
  {
    name: nonEmptyStringSchema,
    type: { type: "string", enum: ["deck", "hand", "pile"] },
    description: { type: "string" },
    img: { type: ["string", "null"], minLength: 1 },
    system: freeformObjectSchema,
    width: { type: ["integer", "null"], minimum: 1 },
    height: { type: ["integer", "null"], minimum: 1 },
    rotation: { type: "number", minimum: 0, exclusiveMaximum: 360 },
    displayCount: { type: "boolean" },
    folder: { type: ["string", "null"], minLength: 1 },
    sort: { type: "integer" },
    flags: freeformObjectSchema,
    cards: { type: "array", items: cardCreateSchema }
  },
  ["name", "type"]
);

// Embedded card mutations go through cards.card.*, and Foundry forbids changing a stack's type.
const cardsPatchSchema = patchFrom(cardsDataSchema, { omit: ["type", "cards"] });

export const CARDS_DELETE_CHAT_STATUSES = deepFreeze(["dispatched", "unknown", "not-requested"]);

export const CARDS_RECALL_STATUSES = deepFreeze(["not-executed", "confirmed", "unconfirmed", "not-verified"]);

export const CARDS_RECALL_CONSEQUENCE_SCOPES = deepFreeze(["applied", "prospective", "unknown"]);

export const CARDS_DRAW_MODES = deepFreeze(["top", "bottom", "random"]);

export const CARDS_ACTION_CHAT_STATUSES = deepFreeze([
  "dispatched",
  "not-requested",
  "not-dispatched",
  "unknown"
]);

export const CARDS_ACTION_MUTATION_OUTCOMES = deepFreeze(["committed", "partial", "unknown", "not-executed"]);

export const CARDS_ACTION_RECONCILIATIONS = deepFreeze(["confirmed", "best-effort", "not-executed"]);

const cardsActionChatProperty = { chat: { type: "boolean" } };

const cardsMoveCountProperty = { count: { type: "integer", minimum: 1 } };

const cardsActionSchema = closedObjectSchema(
  {
    ...cardsScopeProperties,
    ...cardsActionChatProperty,
    ...dryRunProperty,
    ...idempotencyKeyProperty
  },
  ["cardsId"]
);

export const cardsCommands = {
  ...crudCommands("cards", {
    idKey: "cardsId",
    createSchema: cardsDataSchema,
    patchSchema: cardsPatchSchema,
    listSchema: folderFilteredListSchema,
    descriptions: {
      list: "List the card stacks with optional name and folder filters and pagination.",
      get: "Read one card stack with its cards.",
      "get-many": "Read several card stacks by id in one request.",
      create: "Create a card stack.",
      update: "Patch the stored fields of a card stack.",
      clone:
        "Duplicate a card stack; the copied cards get new ids and arrive undrawn while keeping their origin."
    }
  }),
  "cards.import-from-compendium": cmd(compendiumImportSchema(cardsPatchSchema), {
    description: "Import a card stack from a compendium pack into the world.",
    mutation: true
  }),
  "cards.delete": cmd(
    closedObjectSchema({ ...cardsScopeProperties, ...dryRunProperty, ...idempotencyKeyProperty }, [
      "cardsId"
    ]),
    {
      description: "Delete a card stack after Foundry recalls its cards to their origin stacks.",
      mutation: true
    }
  ),
  "cards.ownership.set": cmd(ownershipSetSchema("cardsId", { levelSchema: ownershipLevelSchema }), {
    description: "Set the default and per-user ownership levels of a card stack.",
    mutation: true
  }),
  "cards.shuffle": cmd(cardsActionSchema, {
    description: "Shuffle the cards of a stack.",
    mutation: true
  }),
  "cards.reset": cmd(cardsActionSchema, {
    description:
      "Recall a stack: a deck pulls its cards back from every other stack, a hand or pile returns its cards to their origin deck.",
    mutation: true
  }),
  "cards.deal": cmd(
    closedObjectSchema(
      {
        ...cardsScopeProperties,
        to: { type: "array", minItems: 1, items: nonEmptyStringSchema },
        ...cardsMoveCountProperty,
        how: { type: "string", enum: [...CARDS_DRAW_MODES] },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      ["cardsId", "to", "idempotencyKey"]
    ),
    { description: "Deal a number of cards from a stack into each destination stack.", mutation: true }
  ),
  "cards.draw": cmd(
    closedObjectSchema(
      {
        ...cardsScopeProperties,
        from: nonEmptyStringSchema,
        ...cardsMoveCountProperty,
        how: { type: "string", enum: [...CARDS_DRAW_MODES] },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      ["cardsId", "from", "idempotencyKey"]
    ),
    { description: "Draw cards from a source stack into the target stack.", mutation: true }
  ),
  "cards.pass": cmd(
    closedObjectSchema(
      {
        ...cardsScopeProperties,
        to: nonEmptyStringSchema,
        cardIds: {
          type: "array",
          minItems: 1,
          maxItems: CARDS_PASS_MAX_IDS,
          items: nonEmptyStringSchema
        },
        ...cardsActionChatProperty,
        ...dryRunProperty,
        ...idempotencyKeyProperty
      },
      ["cardsId", "to", "cardIds", "idempotencyKey"]
    ),
    {
      description: "Pass named cards from a stack to a destination stack without an availability check.",
      mutation: true
    }
  ),
  ...crudCommands("cards.card", {
    scopeProperties: cardsScopeProperties,
    idKey: "cardId",
    createSchema: cardCreateSchema,
    patchSchema: cardPatchSchema,
    listSchema: closedObjectSchema({
      ...cardsScopeProperties,
      ...nameFilterProperty,
      ...paginationProperties
    }),
    descriptions: {
      list: "List the cards of a stack.",
      get: "Read one card of a stack.",
      create: "Add a card to a stack.",
      update: "Patch the stored fields of a card.",
      clone: "Duplicate a card inside its stack, keeping its drawn state and origin.",
      delete: "Remove a card from a stack."
    }
  })
};
