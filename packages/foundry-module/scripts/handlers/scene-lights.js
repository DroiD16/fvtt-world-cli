import { ERROR_CODES } from "../generated/protocol.js";
import { placeableName, serializeAmbientLight, serializeAmbientLightSummary } from "../lib/serializers.js";
import { createScenePlaceableHandlers } from "./scene-placeables.js";

export function createSceneLightHandlers() {
  return createScenePlaceableHandlers({
    type: "AmbientLight",
    notFoundCode: ERROR_CODES.LIGHT_NOT_FOUND,
    serialize: serializeAmbientLight,
    serializeSummary: serializeAmbientLightSummary,
    summarize: (document) => ({ name: placeableName(document) })
  });
}
