import { ERROR_CODES } from "../generated/protocol.js";
import { serializeWall, serializeWallSummary } from "../lib/serializers.js";
import { createScenePlaceableHandlers } from "./scene-placeables.js";

export function createSceneWallHandlers() {
  return createScenePlaceableHandlers({
    type: "Wall",
    notFoundCode: ERROR_CODES.WALL_NOT_FOUND,
    serialize: serializeWall,
    serializeSummary: serializeWallSummary,
    listFilter: (walls, params) =>
      params.door === true ? walls.filter((wall) => Number(wall.door ?? 0) > 0) : walls
  });
}
