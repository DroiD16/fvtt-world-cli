import { ERROR_CODES } from "../generated/protocol.js";
import { assertSceneTemplatesSupported } from "../lib/scene-embedded.js";
import { serializeMeasuredTemplate, serializeMeasuredTemplateSummary } from "../lib/serializers.js";
import { createScenePlaceableHandlers } from "./scene-placeables.js";

export function createSceneTemplateHandlers() {
  return createScenePlaceableHandlers({
    type: "MeasuredTemplate",
    notFoundCode: ERROR_CODES.TEMPLATE_NOT_FOUND,
    serialize: serializeMeasuredTemplate,
    serializeSummary: serializeMeasuredTemplateSummary,
    assertSupported: assertSceneTemplatesSupported
  });
}
