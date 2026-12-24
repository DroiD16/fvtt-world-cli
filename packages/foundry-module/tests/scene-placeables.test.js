import { beforeEach, describe, expect, it } from "vitest";
import { COMMAND_NAMES } from "../scripts/generated/protocol.js";
import { installFakeFoundry } from "./helpers/fake-foundry.js";
import { STANDARD_SCENE_PLACEABLE_FACTORIES } from "../scripts/handlers/scene-placeables.js";
import { createSceneRegionHandlers } from "../scripts/handlers/scene-regions.js";
import { createSceneTokenHandlers } from "../scripts/handlers/scene-tokens.js";

const FAMILY_FACTORIES = {
  ...STANDARD_SCENE_PLACEABLE_FACTORIES,
  "scene.region": createSceneRegionHandlers,
  "scene.token": createSceneTokenHandlers
};

const BATCH_CREATE_SUFFIX = ".create-many";

const registryPlaceablePrefixes = /** @type {string[]} */ (
  COMMAND_NAMES.filter((name) => name.endsWith(BATCH_CREATE_SUFFIX))
    .map((name) => name.slice(0, -BATCH_CREATE_SUFFIX.length))
    .filter((prefix) => prefix.startsWith("scene.") && prefix.split(".").length === 2)
    .sort()
);

function directVerbs(names, prefix) {
  return names
    .filter((name) => name.startsWith(`${prefix}.`) && !name.slice(prefix.length + 1).includes("."))
    .sort();
}

describe("scene placeable handler factory", () => {
  it("covers every scene placeable family the protocol registry declares", () => {
    expect(registryPlaceablePrefixes).toEqual(Object.keys(FAMILY_FACTORIES).sort());
  });

  it.each(registryPlaceablePrefixes)("registers exactly the verbs %s declares", (prefix) => {
    const handlers = FAMILY_FACTORIES[prefix]();
    expect(directVerbs(Object.keys(handlers), prefix)).toEqual(directVerbs(COMMAND_NAMES, prefix));
  });

  it.each(["update", "clone"])("keeps the %s preview if the source tile disappears", async (verb) => {
    installFakeFoundry();
    const preview = FAMILY_FACTORIES["scene.tile"]()[`scene.tile.${verb}`]({
      sceneId: "scene-1",
      tileId: "tile-a",
      patch: { x: 500 },
      dryRun: true
    });
    globalThis.game.scenes.get("scene-1").tiles.delete("tile-a");
    await expect(preview).resolves.toMatchObject({ dryRun: true, tile: { x: 500 } });
  });
});

describe("scene placeable capability gate", () => {
  beforeEach(() => {
    installFakeFoundry();
    const scene = /** @type {any} */ (globalThis.game.scenes.get("scene-1"));
    delete scene.templates;
  });

  it.each([
    [
      "scene.template.update",
      { sceneId: "scene-1", templateId: "template-fireball", patch: { distance: 9 } }
    ],
    ["scene.template.clone", { sceneId: "scene-1", templateId: "template-fireball", patch: {} }],
    ["scene.template.delete", { sceneId: "scene-1", templateId: "template-fireball" }]
  ])("refuses %s when the Scene schema has no templates collection", async (command, params) => {
    const handlers = FAMILY_FACTORIES["scene.template"]();
    await expect(handlers[command](params)).rejects.toMatchObject({ code: "UNSUPPORTED_OPERATION" });
  });
});
