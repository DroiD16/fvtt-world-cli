import { ERROR_CODES } from "../generated/protocol.js";
import { serializeTile, serializeTileSummary } from "../lib/serializers.js";
import { createScenePlaceableHandlers } from "./scene-placeables.js";

export function createSceneTileHandlers() {
  return createScenePlaceableHandlers({
    type: "Tile",
    notFoundCode: ERROR_CODES.TILE_NOT_FOUND,
    serialize: serializeTile,
    serializeSummary: serializeTileSummary
  });
}
