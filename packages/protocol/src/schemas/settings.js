import { BATCH_WRITE_MAX_ITEMS } from "../constants.js";
import { batchIdsProperty, cmd, dryRunProperty, nameFilterProperty, paginationProperties } from "./shared.js";

const settingListSchema = {
  type: "object",
  required: [],
  properties: { ...nameFilterProperty, ...paginationProperties },
  additionalProperties: false
};

const settingKeyProperties = {
  namespace: { type: "string", minLength: 1 },
  key: { type: "string", minLength: 1 }
};

const settingGetSchema = {
  type: "object",
  required: ["namespace", "key"],
  properties: { ...settingKeyProperties },
  additionalProperties: false
};

const settingWriteItemSchema = {
  type: "object",
  required: ["namespace", "key", "value"],
  properties: {
    ...settingKeyProperties,
    value: {}
  },
  additionalProperties: false
};

export const settingCommands = {
  "setting.list": cmd(settingListSchema, {
    description: "List the registered world settings and their values."
  }),
  "setting.get": cmd(settingGetSchema, { description: "Read one world setting by namespace and key." }),
  "setting.get-many": cmd(
    {
      type: "object",
      required: ["ids"],
      properties: { ...batchIdsProperty },
      additionalProperties: false
    },
    { description: "Read several settings in one request, reporting unknown ids per element." }
  ),
  "setting.set": cmd(
    {
      type: "object",
      required: ["namespace", "key", "value"],
      properties: {
        ...settingWriteItemSchema.properties,
        ...dryRunProperty
      },
      additionalProperties: false
    },
    { description: "Write one registered setting.", mutation: true }
  ),
  "setting.set-many": cmd(
    {
      type: "object",
      required: ["items"],
      properties: {
        items: {
          type: "array",
          minItems: 1,
          maxItems: BATCH_WRITE_MAX_ITEMS,
          items: settingWriteItemSchema
        },
        ...dryRunProperty
      },
      additionalProperties: false
    },
    {
      description:
        "Write several registered settings in one request, stopping at the first element Foundry refuses.",
      mutation: true
    }
  )
};
