import { cmd, emptyObjectSchema } from "./shared.js";

export const systemCommands = {
  "system.ping": cmd(emptyObjectSchema, {
    description: "Check that the daemon and the connected GM client answer."
  }),
  "system.info": cmd(
    {
      type: "object",
      required: [],
      properties: {
        include: { type: "array", items: { type: "string", enum: ["modules"] } }
      },
      additionalProperties: false
    },
    {
      description:
        "Report the connected Foundry runtime, world, GM user, bridge state, effective limits, and module counts."
    }
  ),
  "system.reload": cmd(emptyObjectSchema, {
    description: "Reload the connected GM client, which drops the bridge until that client reconnects.",
    sideEffect: true
  })
};
