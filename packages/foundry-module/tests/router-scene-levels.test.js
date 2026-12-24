import { beforeEach, describe, expect, it } from "vitest";

import { createCommandRouter } from "../scripts/command-router.js";
import { createDocument, createRequest, installFakeFoundry } from "./helpers/fake-foundry.js";

function router() {
  return createCommandRouter({ bridgeClient: { getStatus: () => ({ status: "connected" }) } });
}

function scene() {
  return globalThis.game.scenes.get("scene-1");
}

describe("scene levels", () => {
  beforeEach(() => {
    installFakeFoundry();
  });

  describe("scene results", () => {
    it("list levels in stored order and keep map fields on their level", async () => {
      const response = await router().route(createRequest("scene.get", { sceneId: "scene-1" }));
      const result = response.result.scene;

      expect(result.levels.map((level) => [level.id, level.name])).toEqual([
        ["level-ground", "Ground Floor"],
        ["level-upper", "Upper Floor"]
      ]);
      expect(result.levels[0].background).toEqual({ src: "worlds/world-1/maps/dungeon.webp" });
      expect(result.initialLevel).toBeNull();
      for (const field of ["background", "backgroundColor", "foreground", "foregroundElevation"]) {
        expect(result, field).not.toHaveProperty(field);
      }
    });

    it.each([
      ["a real write", { default: 2 }],
      ["a dry run", { users: { "player-1": 3 }, dryRun: true }]
    ])("carry the levels next to initialLevel in scene.ownership.set for %s", async (_mode, params) => {
      const response = await router().route(
        createRequest("scene.ownership.set", { sceneId: "scene-1", ...params })
      );

      expect(response.ok, JSON.stringify(response.error ?? {})).toBe(true);
      expect(response.result.scene.initialLevel).toBeNull();
      expect(response.result.scene.levels.map((level) => level.id)).toEqual(["level-ground", "level-upper"]);
    });

    it("leave levels out of scene.list rows", async () => {
      const response = await router().route(createRequest("scene.list", {}));
      expect(response.result.scenes[0]).not.toHaveProperty("levels");
    });
  });

  describe("scene.create with levels", () => {
    it("canonicalizes each level's image paths and returns the created levels", async () => {
      const response = await router().route(
        createRequest("scene.create", {
          data: {
            name: "Tower",
            levels: [
              { name: "Ground", background: { src: "worlds/world-1/maps/ground floor.webp" } },
              {
                name: "Roof",
                foreground: { src: "worlds/world-1/maps/roof top.webp" },
                fog: { src: "worlds/world-1/fog 1.webp" }
              }
            ]
          }
        })
      );

      expect(response.ok, JSON.stringify(response.error ?? null)).toBe(true);
      const sent = globalThis.Scene.create.mock.calls.at(-1)[0].levels;
      expect(sent[0].background.src).toBe("worlds/world-1/maps/ground%20floor.webp");
      expect(sent[1].foreground.src).toBe("worlds/world-1/maps/roof%20top.webp");
      expect(sent[1].fog.src).toBe("worlds/world-1/fog%201.webp");
      expect(response.result.scene.levels.map((level) => level.name)).toEqual(["Ground", "Roof"]);
    });

    it("reports an error when the created scene holds a different number of levels", async () => {
      globalThis.Scene.create.mockImplementationOnce(async (data) =>
        createDocument("scene-short", { ...data, levels: data.levels.slice(0, 1) })
      );

      const response = await router().route(
        createRequest("scene.create", {
          data: { name: "Tower", levels: [{ name: "Ground" }, { name: "Roof" }] }
        })
      );

      expect(response.error.code).toBe("INTERNAL_ERROR");
      expect(response.error.details).toMatchObject({ sceneId: "scene-short", requested: 2, created: 1 });
    });

    it("previews the levels without creating the scene", async () => {
      const response = await router().route(
        createRequest("scene.create", { data: { name: "Tower", levels: [{ name: "Ground" }] }, dryRun: true })
      );

      expect(response.result.dryRun).toBe(true);
      expect(response.result.scene.levels.map((level) => level.name)).toEqual(["Ground"]);
      expect(globalThis.Scene.create).not.toHaveBeenCalled();
    });
  });

  describe("initialLevel on existing scenes", () => {
    it("accepts a level of the scene and null on update and clone", async () => {
      for (const command of ["scene.update", "scene.clone"]) {
        for (const initialLevel of ["level-upper", null]) {
          const response = await router().route(
            createRequest(command, { sceneId: "scene-1", patch: { initialLevel } })
          );
          expect(response.ok, JSON.stringify(response.error ?? null)).toBe(true);
          expect(response.result.scene.initialLevel).toBe(initialLevel);
          expect(response.result.scene.levels.map((level) => level.id)).toEqual([
            "level-ground",
            "level-upper"
          ]);
        }
      }
    });

    it("refuses an unknown level on update and clone, real and dry-run", async () => {
      for (const command of ["scene.update", "scene.clone"]) {
        for (const extra of [{}, { dryRun: true }]) {
          const response = await router().route(
            createRequest(command, { sceneId: "scene-1", patch: { initialLevel: "level-gone" }, ...extra })
          );
          expect(response.error.code, command).toBe("LEVEL_NOT_FOUND");
          expect(response.error.details).toEqual({ sceneId: "scene-1", levelId: "level-gone" });
        }
      }
      expect(scene().update).not.toHaveBeenCalled();
      expect(scene().clone).not.toHaveBeenCalled();
    });

    it("checks a compendium import against the levels of the packed scene", async () => {
      const importParams = { pack: "world.test-scene-pack", entryId: "scn-src" };

      const unknown = await router().route(
        createRequest("scene.import-from-compendium", {
          ...importParams,
          patch: { initialLevel: "level-gone" }
        })
      );
      expect(unknown.error.code).toBe("LEVEL_NOT_FOUND");
      expect(unknown.error.details).toEqual({ ...importParams, levelId: "level-gone" });

      for (const initialLevel of ["lvl-src-1", null]) {
        const response = await router().route(
          createRequest("scene.import-from-compendium", {
            ...importParams,
            patch: { initialLevel },
            dryRun: true
          })
        );
        expect(response.ok, JSON.stringify(response.error ?? null)).toBe(true);
      }
      expect(globalThis.Scene.create).not.toHaveBeenCalled();

      const imported = await router().route(
        createRequest("scene.import-from-compendium", {
          ...importParams,
          patch: { initialLevel: "lvl-src-1" }
        })
      );
      expect(imported.ok, JSON.stringify(imported.error ?? null)).toBe(true);
      expect(imported.result.scene.levels.map((level) => level.id)).toEqual(["lvl-src-1"]);
    });
  });

  describe("scene.level commands", () => {
    it("lists level summaries and reports a missing level", async () => {
      const list = await router().route(createRequest("scene.level.list", { sceneId: "scene-1" }));
      expect(list.result.levels[0]).toEqual({
        id: "level-ground",
        _id: "level-ground",
        name: "Ground Floor",
        elevation: { bottom: 0, top: 20 },
        sort: 0
      });

      const missing = await router().route(
        createRequest("scene.level.get", { sceneId: "scene-1", levelId: "level-gone" })
      );
      expect(missing.error.code).toBe("LEVEL_NOT_FOUND");
      expect(missing.error.message).toContain("scene.level.list");
    });

    it("creates and updates a level with canonical image paths", async () => {
      const created = await router().route(
        createRequest("scene.level.create", {
          sceneId: "scene-1",
          data: { name: "Attic", background: { src: "worlds/world-1/maps/attic 1.webp" } }
        })
      );
      expect(created.ok, JSON.stringify(created.error ?? null)).toBe(true);
      expect(created.result.level.background.src).toBe("worlds/world-1/maps/attic%201.webp");

      const updated = await router().route(
        createRequest("scene.level.update", {
          sceneId: "scene-1",
          levelId: "level-upper",
          patch: { foreground: { src: "worlds/world-1/maps/upper fg.webp" } }
        })
      );
      expect(updated.ok, JSON.stringify(updated.error ?? null)).toBe(true);
      expect(updated.result.level.foreground.src).toBe("worlds/world-1/maps/upper%20fg.webp");
    });

    it("refuses to delete the last remaining level, real and dry-run", async () => {
      const first = await router().route(
        createRequest("scene.level.delete", { sceneId: "scene-1", levelId: "level-ground" })
      );
      expect(first.ok).toBe(true);

      for (const extra of [{}, { dryRun: true }]) {
        const response = await router().route(
          createRequest("scene.level.delete", { sceneId: "scene-1", levelId: "level-upper", ...extra })
        );
        expect(response.error.code).toBe("DELETE_FORBIDDEN");
        expect(response.error.details).toEqual({ sceneId: "scene-1", levelIds: ["level-upper"] });
      }
      expect(scene().levels.get("level-upper")).toBeTruthy();
    });

    it("refuses a batch that would delete every level, counting only distinct existing ids", async () => {
      for (const ids of [
        ["level-ground", "level-upper"],
        ["level-gone", "level-ground", "level-upper"]
      ]) {
        for (const extra of [{}, { dryRun: true }]) {
          const response = await router().route(
            createRequest("scene.level.delete-many", { sceneId: "scene-1", ids, ...extra })
          );
          expect(response.error?.code, JSON.stringify(ids)).toBe("DELETE_FORBIDDEN");
          expect(response.error.details.levelIds).toEqual(["level-ground", "level-upper"]);
        }
      }
      expect(scene().deleteEmbeddedDocuments).not.toHaveBeenCalled();

      const duplicate = await router().route(
        createRequest("scene.level.delete-many", {
          sceneId: "scene-1",
          ids: ["level-ground", "level-ground"]
        })
      );
      expect(duplicate.error.code).toBe("INVALID_PARAMS");

      const partial = await router().route(
        createRequest("scene.level.delete-many", { sceneId: "scene-1", ids: ["level-gone", "level-ground"] })
      );
      expect(partial.result.outcomes.map((outcome) => outcome.status)).toEqual(["alreadyDeleted", "deleted"]);
      expect(scene().levels.size).toBe(1);
    });
  });
});
