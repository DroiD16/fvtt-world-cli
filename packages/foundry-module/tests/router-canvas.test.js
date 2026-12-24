import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createCommandRouter } from "../scripts/command-router.js";
import { RENDERED_IMAGE_MAX_BYTES } from "../scripts/generated/protocol.js";
import { createPermissiveSettings, createRequest, installFakeFoundry } from "./helpers/fake-foundry.js";

const globals = /** @type {any} */ (globalThis);

const routerFor = () => createCommandRouter({ bridgeClient: { getStatus: () => ({ status: "connected" }) } });

/** @param {number} bytes */
function base64DataUrl(bytes, mimeType = "image/webp") {
  return `data:${mimeType};base64,${"A".repeat(Math.ceil(bytes / 3) * 4)}`;
}

/**
 * A 2D context that records every drawing call with its arguments.
 * @param {{ width: number, height: number }} element
 */
function createRecordingContext(element) {
  /** @type {{ name: string, args: unknown[] }[]} */
  const calls = [];
  const context = new Proxy(
    { canvas: element },
    {
      get(target, property) {
        if (property in target) return target[property];
        return (...args) => {
          const call = { name: String(property), args };
          Object.defineProperty(call, "strokeStyle", { value: /** @type {any} */ (target).strokeStyle });
          calls.push(call);
        };
      },
      set(target, property, value) {
        target[property] = value;
        return true;
      }
    }
  );
  return { context, calls };
}

/**
 * @returns {{ canvases: any[], encoded: { value: string }, bitmaps: { close: import("vitest").Mock }[] }}
 */
function installImagePipeline() {
  /** @type {any[]} */
  const canvases = [];
  const encoded = { value: base64DataUrl(3000) };
  globals.document = {
    createElement: vi.fn((tag) => {
      expect(tag).toBe("canvas");
      const element = {
        width: 0,
        height: 0,
        toDataURL: vi.fn((type) => encoded.value.replace("image/webp", type))
      };
      const { context, calls } = createRecordingContext(element);
      element.getContext = () => context;
      element.calls = calls;
      canvases.push(element);
      return element;
    })
  };
  /** @type {{ close: import("vitest").Mock }[]} */
  const bitmaps = [];
  globals.createImageBitmap = vi.fn(async () => {
    const element = canvases[canvases.length - 1];
    const bitmap = { width: element?.width ?? 2, height: element?.height ?? 2, close: vi.fn() };
    bitmaps.push(bitmap);
    return bitmap;
  });
  return { canvases, encoded, bitmaps };
}

/** @param {any} scene */
function prepareSnapshotScene(scene) {
  scene.dimensions = { sceneRect: { x: 500, y: 300, width: 4000, height: 3000 }, distancePixels: 20 };
  scene.initialLevel = scene.levels.get("level-ground");
  scene.initialLevel.background.color = { css: "#202020" };
  scene.createThumbnail = vi.fn(async ({ width, height }) => ({
    thumb: base64DataUrl(1200, "image/png"),
    width: 4000,
    height: 3000,
    requested: { width, height }
  }));
  scene.update = vi.fn();
  scene.grid = { isGridless: true, isHexagonal: false, size: 100, sizeX: 100, sizeY: 100 };
  for (const collection of [
    scene.lights,
    scene.sounds,
    scene.notes,
    scene.drawings,
    scene.walls,
    scene.regions
  ]) {
    for (const entry of collection) entry.includedInLevel = () => true;
  }
  for (const token of scene.tokens) {
    token.includedInLevel = (id) => id === "level-ground";
    token.getSize = () => ({ width: (token.width ?? 1) * 100, height: (token.height ?? 1) * 100 });
  }
  return scene;
}

/** @param {boolean} noCanvas */
function setNoCanvas(noCanvas) {
  const permissive = createPermissiveSettings();
  globalThis.game.settings.get = vi.fn((namespace, key) =>
    namespace === "core" && key === "noCanvas" ? noCanvas : permissive.get(namespace, key)
  );
}

afterEach(() => {
  delete globals.document;
  delete globals.createImageBitmap;
  delete globals.canvas;
});

describe("scene.snapshot", () => {
  /** @type {ReturnType<typeof installImagePipeline>} */
  let pipeline;
  /** @type {any} */
  let scene;

  beforeEach(() => {
    installFakeFoundry();
    pipeline = installImagePipeline();
    scene = prepareSnapshotScene(globalThis.game.scenes.get("scene-1"));
  });

  it("renders at the scene's aspect ratio and maps scene coordinates onto the image", async () => {
    const response = await routerFor().route(createRequest("scene.snapshot", { sceneId: "scene-1" }));

    expect(response.ok).toBe(true);
    expect(scene.createThumbnail).toHaveBeenCalledWith({
      width: 1024,
      height: 768,
      format: "image/png",
      level: "level-ground"
    });
    const { transform, view, image } = response.result;
    expect(transform.scale).toBeCloseTo(0.256);
    const toPixel = (/** @type {number} */ x, /** @type {number} */ y) => [
      x * transform.scale + transform.offsetX,
      y * transform.scale + transform.offsetY
    ];
    expect(toPixel(500, 300)[0]).toBeCloseTo(0);
    expect(toPixel(500, 300)[1]).toBeCloseTo(0);
    expect(toPixel(4500, 3300)[0]).toBeCloseTo(1024);
    expect(toPixel(4500, 3300)[1]).toBeCloseTo(768);
    expect(view.x).toBeCloseTo(500);
    expect(view.y).toBeCloseTo(300);
    expect(view.width).toBeCloseTo(4000);
    expect(view.height).toBeCloseTo(3000);
    expect(image).toMatchObject({ mimeType: "image/webp", width: 1024, height: 768, sizeBytes: 3000 });
    expect(image.dataUrl.startsWith("data:image/webp;base64,")).toBe(true);
    expect(response.result.levelId).toBe("level-ground");
    expect(scene.update).not.toHaveBeenCalled();
    expect(pipeline.bitmaps.map((bitmap) => bitmap.close.mock.calls.length)).toEqual([1]);
  });

  it("releases the decoded background when composing the image fails", async () => {
    globals.document.createElement = vi.fn(() => ({ getContext: () => null }));

    const response = await routerFor().route(createRequest("scene.snapshot", { sceneId: "scene-1" }));

    expect(response.error.code).toBe("BRIDGE_NOT_READY");
    expect(pipeline.bitmaps.map((bitmap) => bitmap.close.mock.calls.length)).toEqual([1]);
  });

  it("fits a portrait scene's long side to the requested size", async () => {
    scene.dimensions.sceneRect = { x: 0, y: 0, width: 1000, height: 2000 };
    scene.createThumbnail = vi.fn(async () => ({ thumb: base64DataUrl(300), width: 1000, height: 2000 }));

    const response = await routerFor().route(
      createRequest("scene.snapshot", { sceneId: "scene-1", size: 400, format: "png" })
    );

    expect(scene.createThumbnail).toHaveBeenCalledWith({
      width: 200,
      height: 400,
      format: "image/png",
      level: "level-ground"
    });
    expect(response.result.image).toMatchObject({ width: 200, height: 400, mimeType: "image/png" });
    expect(response.result.transform.scale).toBeCloseTo(0.2);
  });

  it("draws the overlays from document data at the mapped coordinates", async () => {
    const response = await routerFor().route(createRequest("scene.snapshot", { sceneId: "scene-1" }));

    expect(response.result.layers).toEqual([
      "grid",
      "regions",
      "drawings",
      "walls",
      "lights",
      "sounds",
      "notes",
      "tokens"
    ]);
    const calls = pipeline.canvases[0].calls;
    const { scale, offsetX, offsetY } = response.result.transform;
    const moveTos = calls.filter((call) => call.name === "moveTo").map((call) => call.args);
    expect(moveTos).toContainEqual([0 * scale + offsetX, 0 * scale + offsetY]);
    const arcs = calls.filter((call) => call.name === "arc").map((call) => call.args);
    expect(arcs).toContainEqual([
      250 * scale + offsetX,
      250 * scale + offsetY,
      40 * 20 * scale,
      0,
      Math.PI * 2
    ]);
    const labels = calls.filter((call) => call.name === "fillText").map((call) => call.args[0]);
    expect(labels).toEqual(expect.arrayContaining(["Valeros Token", "Quest giver", "Danger zone"]));
  });

  it("draws a square grid as lines through the cell corners", async () => {
    scene.grid = {
      isGridless: false,
      isSquare: true,
      getOffsetRange: () => [3, 5, 5, 8],
      getTopLeftPoint: ({ i, j }) => ({ x: j * 100, y: i * 100 })
    };

    const response = await routerFor().route(
      createRequest("scene.snapshot", { sceneId: "scene-1", layers: ["grid"] })
    );

    const { scale, offsetX, offsetY } = response.result.transform;
    const moveTos = pipeline.canvases[0].calls
      .filter((call) => call.name === "moveTo")
      .map((call) => call.args);
    expect(moveTos).toEqual([
      ...[5, 6, 7, 8].map((j) => [j * 100 * scale + offsetX, 300 * scale + offsetY]),
      ...[3, 4, 5].map((i) => [500 * scale + offsetX, i * 100 * scale + offsetY])
    ]);
  });

  it("draws a hexagonal grid as one closed outline per cell", async () => {
    const getVertices = vi.fn(({ i, j }) =>
      Array.from({ length: 6 }, (_, k) => ({ x: j * 100 + 50 * Math.cos(k), y: i * 100 + 50 * Math.sin(k) }))
    );
    scene.grid = { isGridless: false, isSquare: false, getOffsetRange: () => [0, 0, 2, 3], getVertices };

    await routerFor().route(createRequest("scene.snapshot", { sceneId: "scene-1", layers: ["grid"] }));

    const calls = pipeline.canvases[0].calls;
    expect(getVertices).toHaveBeenCalledTimes(6);
    expect(calls.filter((call) => call.name === "closePath")).toHaveLength(6);
    expect(calls.filter((call) => call.name === "lineTo")).toHaveLength(6 * 5);
  });

  it("draws a directional light as a cone facing its rotation", async () => {
    const light = scene.lights.get("light-torch");
    light.config = { dim: 40, bright: 20, angle: 90 };
    light.rotation = 0;

    const response = await routerFor().route(
      createRequest("scene.snapshot", { sceneId: "scene-1", layers: ["lights"] })
    );

    const { scale, offsetX, offsetY } = response.result.transform;
    const cones = pipeline.canvases[0].calls.filter((call) => call.name === "arc" && call.args[3] !== 0);
    expect(cones.map((call) => call.args)).toEqual([
      [250 * scale + offsetX, 250 * scale + offsetY, 40 * 20 * scale, Math.PI / 4, (3 * Math.PI) / 4],
      [250 * scale + offsetX, 250 * scale + offsetY, 20 * 20 * scale, Math.PI / 4, (3 * Math.PI) / 4]
    ]);
  });

  it("marks a wall whose light restriction differs from its sight restriction, in either direction", async () => {
    const senses = { move: 20, sight: 0, light: 0, sound: 0 };
    Object.assign(scene.walls.get("wall-plain"), senses, { sight: 20 });
    Object.assign(scene.walls.get("wall-door"), senses, { door: 0, light: 20 });
    Object.assign(scene.walls.get("wall-secret"), senses, { door: 0 });

    await routerFor().route(createRequest("scene.snapshot", { sceneId: "scene-1", layers: ["walls"] }));

    const lightMarks = pipeline.canvases[0].calls
      .filter((call) => call.name === "stroke")
      .map((call) => /** @type {any} */ (call).strokeStyle)
      .filter((style) => style === "#ffe14a" || style === "#ff5fa2");
    expect(lightMarks).toEqual(["#ffe14a", "#ff5fa2"]);
  });

  it("marks sound where the wall color does not already tell it", async () => {
    const blocking = { move: 20, sight: 20, light: 20, sound: 20 };
    Object.assign(scene.walls.get("wall-plain"), blocking, { sound: 0 });
    Object.assign(scene.walls.get("wall-door"), blocking, { door: 0 });
    Object.assign(scene.walls.get("wall-secret"), blocking, { door: 1, ds: 0 });
    scene.walls.set({
      id: "wall-ethereal",
      includedInLevel: () => true,
      c: [0, 200, 100, 200],
      move: 0,
      sight: 0,
      light: 0,
      sound: 0
    });

    const response = await routerFor().route(
      createRequest("scene.snapshot", { sceneId: "scene-1", layers: ["walls"] })
    );

    const { scale, offsetX, offsetY } = response.result.transform;
    const calls = pipeline.canvases[0].calls;
    const marks = calls
      .map((call, index) => ({ ...call, next: calls[index + 1]?.name }))
      .filter((call) => call.name === "arc");
    expect(marks.map((mark) => [mark.args[0], mark.args[1], mark.next])).toEqual([
      [expect.closeTo(25 * scale + offsetX), expect.closeTo(offsetY), "stroke"],
      [expect.closeTo(100 * scale + offsetX), expect.closeTo(25 * scale + offsetY), "fill"],
      [expect.closeTo(25 * scale + offsetX), expect.closeTo(200 * scale + offsetY), "stroke"]
    ]);
  });

  it.each([
    [0, false],
    [1, true]
  ])("closes a polygon drawing's outline only when it is filled (fillType %i)", async (fillType, closed) => {
    const drawing = Array.from(scene.drawings)[0];
    Object.assign(drawing, {
      x: 0,
      y: 0,
      rotation: 0,
      fillType,
      shape: { type: "p", width: 100, height: 100, points: [0, 0, 100, 0, 100, 100] }
    });

    await routerFor().route(createRequest("scene.snapshot", { sceneId: "scene-1", layers: ["drawings"] }));

    const calls = pipeline.canvases[0].calls.map((call) => call.name);
    const start = calls.indexOf("moveTo");
    const outline = calls.slice(start, calls.indexOf("stroke", start));
    expect(outline.filter((name) => name === "lineTo")).toHaveLength(2);
    expect(outline.includes("closePath")).toBe(closed);
  });

  describe("token images", () => {
    /** @type {any[]} */
    let images;
    /** @type {(image: any) => Promise<void>} */
    let decode;

    beforeEach(() => {
      images = [];
      globals.Image = class {
        constructor() {
          this.src = "";
          images.push(this);
        }
        decode() {
          return decode(this);
        }
      };
    });

    afterEach(() => {
      delete globals.Image;
      vi.useRealTimers();
    });

    const snapshotTokens = () =>
      routerFor().route(
        createRequest("scene.snapshot", { sceneId: "scene-1", layers: ["tokens"], tokenImages: true })
      );
    const drawnImages = () =>
      pipeline.canvases[0].calls.filter((call) => call.name === "drawImage" && images.includes(call.args[0]));

    it("draws each token's decoded image inside its box", async () => {
      decode = async () => {};

      const response = await snapshotTokens();

      expect(response.ok).toBe(true);
      expect(images.map((image) => image.src)).toEqual(["tokens/valeros.webp"]);
      const { scale, offsetX, offsetY } = response.result.transform;
      expect(drawnImages().map((call) => call.args.slice(1))).toEqual([
        [100 * scale + offsetX, 120 * scale + offsetY, 100 * scale, 100 * scale]
      ]);
      expect(pipeline.canvases[0].calls.filter((call) => call.name === "strokeRect")).toHaveLength(2);
    });

    it("keeps the plain box for an image that fails to decode", async () => {
      decode = async () => {
        throw new Error("decode failed");
      };

      const response = await snapshotTokens();

      expect(response.ok).toBe(true);
      expect(drawnImages()).toEqual([]);
      expect(images[0].src).toBe("");
      expect(pipeline.canvases[0].calls.filter((call) => call.name === "strokeRect")).toHaveLength(2);
    });

    it("keeps the plain box for an image that does not load in time", async () => {
      vi.useFakeTimers();
      decode = () => new Promise(() => {});

      const pending = snapshotTokens();
      await vi.advanceTimersByTimeAsync(5_000);
      const response = await pending;

      expect(response.ok).toBe(true);
      expect(drawnImages()).toEqual([]);
      expect(images[0].src).toBe("");
    });
  });

  it("draws nothing over the rendered background when no layer is requested", async () => {
    const response = await routerFor().route(
      createRequest("scene.snapshot", { sceneId: "scene-1", layers: [] })
    );

    expect(response.result.layers).toEqual([]);
    expect(pipeline.canvases[0].calls.map((call) => call.name)).toEqual(["fillRect", "drawImage"]);
  });

  it("renders a named level and refuses one the scene does not have", async () => {
    const named = await routerFor().route(
      createRequest("scene.snapshot", { sceneId: "scene-1", levelId: "level-upper" })
    );
    const missing = await routerFor().route(
      createRequest("scene.snapshot", { sceneId: "scene-1", levelId: "level-gone" })
    );

    expect(named.result.levelId).toBe("level-upper");
    const labels = pipeline.canvases[0].calls
      .filter((call) => call.name === "fillText")
      .map((call) => call.args[0]);
    expect(labels).toContain("Quest giver");
    expect(labels).not.toContain("Valeros Token");
    expect(missing.ok).toBe(false);
    expect(missing.error.code).toBe("LEVEL_NOT_FOUND");
    expect(missing.error.details.levelIds).toEqual(["level-ground", "level-upper"]);
  });

  it("refuses to render with the canvas disabled", async () => {
    setNoCanvas(true);

    const response = await routerFor().route(createRequest("scene.snapshot", { sceneId: "scene-1" }));

    expect(response.error.code).toBe("UNSUPPORTED_OPERATION");
    expect(response.error.details.setting).toBe("core.noCanvas");
    expect(scene.createThumbnail).not.toHaveBeenCalled();
  });

  it("refuses an image above the rendered-image byte limit", async () => {
    pipeline.encoded.value = base64DataUrl(RENDERED_IMAGE_MAX_BYTES + 3);

    const response = await routerFor().route(createRequest("scene.snapshot", { sceneId: "scene-1" }));

    expect(response.error.code).toBe("PAYLOAD_TOO_LARGE");
    expect(response.error.details).toMatchObject({
      limit: "image-bytes",
      limitBytes: RENDERED_IMAGE_MAX_BYTES
    });
  });
});

/**
 * @param {{ sceneId?: string | null, level?: string | null, loading?: boolean }} [options]
 */
function installGmCanvas({ sceneId = "scene-1", level = null, loading = false } = {}) {
  const frame = { width: 3200, height: 1800 };
  const order = [];
  const board = {
    ready: sceneId !== null,
    loading,
    scene: sceneId ? { id: sceneId } : null,
    level: level ? { id: level } : undefined,
    screenDimensions: [1600, 900],
    dimensions: { sceneRect: { x: 500, y: 300, width: 4000, height: 3000 } },
    stage: { pivot: { x: 2000, y: 1500 }, scale: { x: 0.5 } },
    canvasCoordinatesFromClient: ({ x, y }) => ({
      x: board.stage.pivot.x + (x - 800) / board.stage.scale.x,
      y: board.stage.pivot.y + (y - 450) / board.stage.scale.x
    }),
    pan: vi.fn(({ x, y, scale }) => {
      if (Number.isFinite(x)) board.stage.pivot.x = x;
      if (Number.isFinite(y)) board.stage.pivot.y = y;
      if (Number.isFinite(scale)) board.stage.scale.x = Math.min(scale, 3);
    }),
    app: {
      stage: { stage: true },
      renderer: {
        render: vi.fn(() => order.push("render")),
        extract: {
          canvas: vi.fn(() => {
            order.push("extract");
            return frame;
          })
        }
      }
    }
  };
  globals.canvas = board;
  return { board, frame, order };
}

describe("canvas.capture", () => {
  /** @type {ReturnType<typeof installImagePipeline>} */
  let pipeline;

  beforeEach(() => {
    installFakeFoundry();
    pipeline = installImagePipeline();
  });

  it("reads the frame right after rendering it and maps the visible rectangle onto the image", async () => {
    const { order, frame } = installGmCanvas();

    const response = await routerFor().route(createRequest("canvas.capture", {}));

    expect(response.ok).toBe(true);
    expect(order).toEqual(["render", "extract"]);
    expect(pipeline.canvases[0].calls).toEqual([{ name: "drawImage", args: [frame, 0, 0, 1600, 900] }]);
    expect(response.result).toMatchObject({
      sceneId: "scene-1",
      levelId: null,
      position: { x: 2000, y: 1500, scale: 0.5 },
      view: { x: 400, y: 600, width: 3200, height: 1800 },
      transform: { scale: 0.5, offsetX: -200, offsetY: -300 }
    });
    expect(response.result.image).toMatchObject({ width: 1600, height: 900, mimeType: "image/webp" });
  });

  it("keeps a large screen's capture within the long-side limit by default", async () => {
    const { board } = installGmCanvas();
    board.screenDimensions = [3840, 2160];

    const response = await routerFor().route(createRequest("canvas.capture", {}));

    expect(response.result.image).toMatchObject({ width: 2048, height: 1152 });
  });

  it("scales the image to the requested long side", async () => {
    installGmCanvas();

    const response = await routerFor().route(createRequest("canvas.capture", { size: 800, format: "png" }));

    expect(response.result.image).toMatchObject({ width: 800, height: 450, mimeType: "image/png" });
    expect(response.result.transform).toEqual({ scale: 0.25, offsetX: -100, offsetY: -150 });
  });

  it("reports a GM client that views no scene, one still loading, and a disabled canvas", async () => {
    installGmCanvas({ sceneId: null });
    const none = await routerFor().route(createRequest("canvas.capture", {}));
    installGmCanvas({ loading: true });
    const loading = await routerFor().route(createRequest("canvas.capture", {}));
    installGmCanvas();
    setNoCanvas(true);
    const disabled = await routerFor().route(createRequest("canvas.capture", {}));

    expect(none.error.code).toBe("SCENE_NOT_VIEWED");
    expect(loading.error.code).toBe("BRIDGE_NOT_READY");
    expect(disabled.error.code).toBe("UNSUPPORTED_OPERATION");
  });
});

describe("canvas.pan", () => {
  beforeEach(() => {
    installFakeFoundry();
  });

  it("pans to a position and reports the one Foundry applied with the previous one", async () => {
    const { board } = installGmCanvas();

    const response = await routerFor().route(createRequest("canvas.pan", { x: 1000, y: 800, scale: 5 }));

    expect(board.pan).toHaveBeenCalledWith({ x: 1000, y: 800, scale: 5 });
    expect(response.result).toMatchObject({
      sceneId: "scene-1",
      previous: { x: 2000, y: 1500, scale: 0.5 },
      position: { x: 1000, y: 800, scale: 3 }
    });
  });

  it("fits the whole scene rectangle on screen", async () => {
    const { board } = installGmCanvas();

    await routerFor().route(createRequest("canvas.pan", { fit: true }));

    expect(board.pan).toHaveBeenCalledWith({ x: 2500, y: 1800, scale: 0.3 });
  });

  it("refuses fit together with a position before the policy gate and leaves the view alone", async () => {
    const { board } = installGmCanvas();
    const permissive = createPermissiveSettings();
    globalThis.game.settings.get = vi.fn((namespace, key) =>
      key === "commandPolicy" ? { version: 1, overrides: {} } : permissive.get(namespace, key)
    );
    const held = await routerFor().route(createRequest("canvas.pan", { fit: true }));

    const response = await routerFor().route(createRequest("canvas.pan", { fit: true, scale: 2 }));

    expect(held.error.code).toMatch(/^APPROVAL_/);
    expect(response.error.code).toBe("INVALID_PARAMS");
    expect(board.pan).not.toHaveBeenCalled();
  });
});

describe("canvas.view-scene", () => {
  beforeEach(() => {
    installFakeFoundry();
  });

  it("switches the GM client to the scene and reports the one it left", async () => {
    const { board } = installGmCanvas({ sceneId: "scene-other" });
    const scene = globalThis.game.scenes.get("scene-1");
    scene.view = vi.fn(async () => {
      board.scene = { id: "scene-1" };
    });

    const response = await routerFor().route(createRequest("canvas.view-scene", { sceneId: "scene-1" }));

    expect(scene.view).toHaveBeenCalledWith();
    expect(response.result).toEqual({
      sceneId: "scene-1",
      levelId: null,
      previousSceneId: "scene-other",
      previousLevelId: null,
      changed: true
    });
  });

  it("leaves an already viewed scene alone", async () => {
    installGmCanvas();
    const scene = globalThis.game.scenes.get("scene-1");
    scene.view = vi.fn();

    const response = await routerFor().route(createRequest("canvas.view-scene", { sceneId: "scene-1" }));

    expect(scene.view).not.toHaveBeenCalled();
    expect(response.result.changed).toBe(false);
  });

  it("switches to a named level", async () => {
    const { board } = installGmCanvas({ level: "level-ground" });
    const scene = globalThis.game.scenes.get("scene-1");
    scene.view = vi.fn(async ({ level }) => {
      board.level = { id: level };
    });

    const response = await routerFor().route(
      createRequest("canvas.view-scene", { sceneId: "scene-1", levelId: "level-upper" })
    );

    expect(scene.view).toHaveBeenCalledWith({ level: "level-upper" });
    expect(response.result).toMatchObject({
      levelId: "level-upper",
      previousLevelId: "level-ground",
      changed: true
    });
  });

  it("reports a switch Foundry skipped", async () => {
    installGmCanvas({ sceneId: "scene-other" });
    const scene = globalThis.game.scenes.get("scene-1");
    scene.view = vi.fn(async () => {});

    const response = await routerFor().route(createRequest("canvas.view-scene", { sceneId: "scene-1" }));

    expect(response.error.code).toBe("BRIDGE_NOT_READY");
    expect(response.error.details).toMatchObject({ sceneId: "scene-1", viewedSceneId: "scene-other" });
  });

  it("reports a switch whose canvas did not finish drawing", async () => {
    const { board } = installGmCanvas({ sceneId: "scene-other" });
    const scene = globalThis.game.scenes.get("scene-1");
    scene.view = vi.fn(async () => {
      board.scene = { id: "scene-1" };
      board.ready = false;
    });

    const response = await routerFor().route(createRequest("canvas.view-scene", { sceneId: "scene-1" }));

    expect(response.error.code).toBe("BRIDGE_NOT_READY");
    expect(response.error.details).toMatchObject({
      sceneId: "scene-1",
      viewedSceneId: "scene-1",
      ready: false
    });
  });

  it("reports an already selected scene whose canvas is not ready", async () => {
    const { board } = installGmCanvas();
    board.ready = false;
    const scene = globalThis.game.scenes.get("scene-1");
    scene.view = vi.fn();

    const response = await routerFor().route(createRequest("canvas.view-scene", { sceneId: "scene-1" }));

    expect(scene.view).not.toHaveBeenCalled();
    expect(response.error.code).toBe("BRIDGE_NOT_READY");
    expect(response.error.details).toMatchObject({ viewedSceneId: "scene-1", ready: false });
  });
});
