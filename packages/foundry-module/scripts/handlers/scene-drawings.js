import { ERROR_CODES } from "../generated/protocol.js";
import { placeableName, serializeDrawing, serializeDrawingSummary } from "../lib/serializers.js";
import { createScenePlaceableHandlers } from "./scene-placeables.js";

export function createSceneDrawingHandlers() {
  return createScenePlaceableHandlers({
    type: "Drawing",
    notFoundCode: ERROR_CODES.DRAWING_NOT_FOUND,
    serialize: serializeDrawing,
    serializeSummary: serializeDrawingSummary,
    summarize: (document) => ({ name: placeableName(document) })
  });
}
