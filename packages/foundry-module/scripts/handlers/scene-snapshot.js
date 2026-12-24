import { SCENE_SNAPSHOT_DEFAULT_SIZE, SCENE_SNAPSHOT_LAYERS } from "../generated/protocol.js";
import {
  assertThumbnailSupported,
  createImageCanvas,
  decodeDataUrlImage,
  encodeRenderedImage,
  fitLongSide,
  renderSceneThumbnail
} from "../lib/canvas.js";
import { getSceneById } from "../lib/game-collections.js";
import { resolveSceneLevel } from "../lib/scene-embedded.js";
import { drawSnapshotOverlays } from "../lib/snapshot-overlays.js";

/**
 * @param {{ x: number, y: number, width: number, height: number }} rect
 * @param {number} width
 * @param {number} height
 */
function fitTransform(rect, width, height) {
  const scale = Math.min(width / rect.width, height / rect.height);
  return {
    scale,
    offsetX: (width - rect.width * scale) / 2 - rect.x * scale,
    offsetY: (height - rect.height * scale) / 2 - rect.y * scale
  };
}

export function createSceneSnapshotHandlers() {
  return {
    async "scene.snapshot"(params) {
      const scene = getSceneById(params.sceneId);
      const level = resolveSceneLevel(scene, params.levelId);
      const layers = SCENE_SNAPSHOT_LAYERS.filter(
        (layer) => params.layers === undefined || params.layers.includes(layer)
      );
      assertThumbnailSupported(scene, "scene.snapshot");

      const rect = scene.dimensions.sceneRect;
      const { width, height } = fitLongSide(
        params.size ?? SCENE_SNAPSHOT_DEFAULT_SIZE,
        rect.width,
        rect.height
      );
      const transform = fitTransform(rect, width, height);
      const thumb = await renderSceneThumbnail(scene, {
        width,
        height,
        format: "image/png",
        level: level.id
      });
      const background = await decodeDataUrlImage(thumb);
      try {
        const { element, context } = createImageCanvas(width, height);
        context.fillStyle = String(level.background?.color?.css ?? "#000000");
        context.fillRect(0, 0, width, height);
        context.drawImage(background, 0, 0, width, height);

        await drawSnapshotOverlays(context, scene, {
          layers,
          level,
          transform,
          tokenImages: params.tokenImages === true
        });

        return {
          sceneId: scene.id,
          levelId: level.id,
          layers,
          image: encodeRenderedImage(element, params.format ?? "webp", {
            sceneId: scene.id,
            size: Math.max(width, height)
          }),
          view: {
            x: -transform.offsetX / transform.scale,
            y: -transform.offsetY / transform.scale,
            width: width / transform.scale,
            height: height / transform.scale
          },
          transform
        };
      } finally {
        background.close();
      }
    }
  };
}
