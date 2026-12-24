import { ERROR_CODES } from "../generated/protocol.js";
import { serializeSound, serializeSoundSummary } from "../lib/serializers.js";
import { createScenePlaceableHandlers } from "./scene-placeables.js";

export function createSceneSoundHandlers() {
  return createScenePlaceableHandlers({
    type: "AmbientSound",
    notFoundCode: ERROR_CODES.SOUND_NOT_FOUND,
    serialize: serializeSound,
    serializeSummary: serializeSoundSummary
  });
}
