import { SCENE_SNAPSHOT_DEFAULT_SIZE, SCENE_SNAPSHOT_LAYERS } from "@fvtt-world-cli/protocol";
import { Option } from "commander";

import {
  booleanField,
  createEffectClonePatch,
  createEffectCreateParams,
  createEffectUpdatePatch,
  createExecutableBehaviorCloneParams,
  createExecutableBehaviorCreateParams,
  createExecutableBehaviorUpdateParams,
  type ExecutableBehaviorFieldOptions,
  createItemCreateParams,
  createItemUpdateParams,
  createSceneCloneParams,
  createSceneCreateParams,
  createSceneDrawingCloneParams,
  createSceneDrawingCreateParams,
  createSceneDrawingUpdateParams,
  createSceneLevelCloneParams,
  createSceneLevelCreateParams,
  createSceneLevelUpdateParams,
  createSceneLightCloneParams,
  createSceneLightCreateParams,
  createSceneLightUpdateParams,
  createSceneNoteCloneParams,
  createSceneNoteCreateParams,
  createSceneNoteUpdateParams,
  createSceneRegionBehaviorCloneParams,
  createSceneRegionBehaviorCreateParams,
  createSceneRegionBehaviorUpdateParams,
  createSceneRegionCloneParams,
  createSceneRegionCreateParams,
  createSceneRegionUpdateParams,
  createSceneSoundCloneParams,
  createSceneSoundCreateParams,
  createSceneSoundUpdateParams,
  createSceneTemplateCloneParams,
  createSceneTemplateCreateParams,
  createSceneTemplateUpdateParams,
  createSceneTileCloneParams,
  createSceneTileCreateParams,
  createSceneTileUpdateParams,
  createSceneTokenCloneParams,
  createSceneTokenCreateParams,
  createSceneTokenUpdateParams,
  createSceneUpdateParams,
  createSceneWallCloneParams,
  createSceneWallCreateParams,
  createSceneWallUpdateParams,
  type EffectFieldOptions,
  jsonObjectField,
  numberField,
  optionalJsonObject,
  optionalPatch,
  type RegionBehaviorFieldOptions,
  type SceneFieldOptions,
  type SoundFieldOptions,
  stringField,
  type TileFieldOptions,
  tokenPlacementParams,
  type TokenFieldOptions,
  type TokenPlacementOptions
} from "../params.js";
import { executeRemoteCommand } from "../exec.js";
import {
  type ImageOutputOptions,
  addImageOutputOptions,
  imageRequestParams,
  saveResultImage
} from "../image-output.js";
import { parseCsvList, parseIdList, parseIncludeFor, parseNumber } from "../parse.js";
import {
  addEffectFieldOptions,
  addEmbeddedItemFieldOptions,
  addExecutableBehaviorFieldOptions,
  addRegionBehaviorFieldOptions,
  addItemGetIncludeOption,
  addReservedIncludeOption,
  addSceneFieldOptions,
  addSceneSoundFieldOptions,
  addTileFieldOptions,
  addTokenFieldOptions,
  addTokenPlacementOptions
} from "./field-options.js";
import {
  type NameFilterOptions,
  type PaginationOptions,
  type RegistrationContext,
  type StatusSetOptions,
  type WorldListOptions,
  addStatusSetOptions,
  addWorldListOptions,
  createSharedRegistrars,
  addIdempotencyKeyOption,
  addNameFilterOption,
  addPaginationOptions,
  nameFilterParams,
  paginationParams,
  bindProtocolCommand,
  statusSetParams,
  worldListParams,
  DELETE_RESULT_KEY_HELP
} from "./shared.js";
import { write } from "../deps.js";

interface SceneScopeOptions {
  sceneId: string;
}

interface SceneTokenScopeOptions extends SceneScopeOptions {
  tokenId: string;
}

interface SceneTokenItemScopeOptions extends SceneTokenScopeOptions {
  itemId: string;
}

interface SceneTokenItemEffectScopeOptions extends SceneTokenItemScopeOptions {
  effectId: string;
}

interface SceneTokenEffectScopeOptions extends SceneTokenScopeOptions {
  effectId: string;
}

interface SceneTileScopeOptions extends SceneScopeOptions {
  tileId: string;
}

interface SceneSoundScopeOptions extends SceneScopeOptions {
  soundId: string;
}

interface SceneWallScopeOptions extends SceneScopeOptions {
  wallId: string;
}

interface SceneLevelScopeOptions extends SceneScopeOptions {
  levelId: string;
}

interface SceneNoteScopeOptions extends SceneScopeOptions {
  noteId: string;
}

interface SceneDrawingScopeOptions extends SceneScopeOptions {
  drawingId: string;
}

interface SceneLightScopeOptions extends SceneScopeOptions {
  lightId: string;
}

interface SceneTemplateScopeOptions extends SceneScopeOptions {
  templateId: string;
}

interface SceneRegionScopeOptions extends SceneScopeOptions {
  regionId: string;
}

interface SceneRegionBehaviorScopeOptions extends SceneRegionScopeOptions {
  behaviorId: string;
}

interface TokenItemFieldOptions {
  img?: string;
  sort?: number;
  systemJson?: string;
}

interface GetManyScenesOptions {
  ids: string[];
}

interface UpdateSceneOptions extends SceneFieldOptions, SceneScopeOptions {
  patchJson?: string;
}

interface SceneSnapshotOptions extends ImageOutputOptions {
  sceneId: string;
  levelId?: string;
  layers?: string[] | false;
  tokenImages?: boolean;
}

interface CreateSceneOptions extends SceneFieldOptions {
  name: string;
  dataJson?: string;
}

interface CloneSceneOptions extends SceneFieldOptions, SceneScopeOptions {
  patchJson?: string;
}

interface DeleteSceneOptions extends SceneScopeOptions {
  force?: boolean;
}

interface PullUsersToSceneOptions extends SceneScopeOptions {
  userIds?: string[];
}

interface GenerateSceneThumbnailOptions extends SceneScopeOptions {
  width?: number;
  height?: number;
  includeThumb?: boolean;
}

interface ListSceneTokensOptions extends SceneScopeOptions, NameFilterOptions, PaginationOptions {
  include?: string[];
}

interface GetSceneTokenOptions extends SceneTokenScopeOptions {
  include?: string[];
}

interface CreateSceneTokenOptions extends TokenFieldOptions, TokenPlacementOptions, SceneScopeOptions {
  dataJson?: string;
}

interface SetSceneTokenStatusOptions extends SceneTokenScopeOptions, StatusSetOptions {}

interface UpdateSceneTokenOptions extends TokenFieldOptions, SceneTokenScopeOptions {
  patchJson?: string;
}

interface CloneSceneTokenOptions extends TokenFieldOptions, SceneTokenScopeOptions {
  patchJson?: string;
}

interface ListSceneTokenItemsOptions extends SceneTokenScopeOptions, NameFilterOptions, PaginationOptions {}

interface CreateSceneTokenItemOptions extends SceneTokenScopeOptions, TokenItemFieldOptions {
  name: string;
  type: string;
  dataJson?: string;
  include?: string[];
}

interface UpdateSceneTokenItemOptions extends SceneTokenItemScopeOptions, TokenItemFieldOptions {
  name?: string;
  patchJson?: string;
  include?: string[];
}

interface GetSceneTokenItemOptions extends SceneTokenItemScopeOptions {
  include?: string[];
}

interface CloneSceneTokenItemOptions extends SceneTokenItemScopeOptions, TokenItemFieldOptions {
  name?: string;
  patchJson?: string;
}

interface ListSceneTokenItemEffectsOptions
  extends SceneTokenItemScopeOptions, NameFilterOptions, PaginationOptions {}

interface CreateSceneTokenItemEffectOptions extends EffectFieldOptions, SceneTokenItemScopeOptions {}

interface UpdateSceneTokenItemEffectOptions extends EffectFieldOptions, SceneTokenItemEffectScopeOptions {}

interface CloneSceneTokenItemEffectOptions extends EffectFieldOptions, SceneTokenItemEffectScopeOptions {}

interface ListSceneTilesOptions extends SceneScopeOptions, PaginationOptions {}

interface CreateSceneTileOptions extends TileFieldOptions, SceneScopeOptions {
  dataJson?: string;
}

interface UpdateSceneTileOptions extends TileFieldOptions, SceneTileScopeOptions {
  patchJson?: string;
}

interface CloneSceneTileOptions extends TileFieldOptions, SceneTileScopeOptions {
  patchJson?: string;
}

interface ListSceneSoundsOptions extends SceneScopeOptions, PaginationOptions {}

interface CreateSceneSoundOptions extends SoundFieldOptions, SceneScopeOptions {
  dataJson?: string;
}

interface UpdateSceneSoundOptions extends SoundFieldOptions, SceneSoundScopeOptions {
  patchJson?: string;
}

interface CloneSceneSoundOptions extends SoundFieldOptions, SceneSoundScopeOptions {
  patchJson?: string;
}

interface ListSceneWallsOptions extends SceneScopeOptions, PaginationOptions {
  door?: boolean;
}

interface CreateSceneWallOptions extends SceneScopeOptions {
  dataJson?: string;
}

interface UpdateSceneWallOptions extends SceneWallScopeOptions {
  patchJson?: string;
}

interface CloneSceneWallOptions extends SceneWallScopeOptions {
  patchJson?: string;
}

interface ListSceneLevelsOptions extends SceneScopeOptions, PaginationOptions {}

interface CreateSceneLevelOptions extends SceneScopeOptions {
  dataJson?: string;
}

interface UpdateSceneLevelOptions extends SceneLevelScopeOptions {
  patchJson?: string;
}

interface CloneSceneLevelOptions extends SceneLevelScopeOptions {
  patchJson?: string;
}

interface ListSceneNotesOptions extends SceneScopeOptions, PaginationOptions {}

interface CreateSceneNoteOptions extends SceneScopeOptions {
  dataJson?: string;
}

interface UpdateSceneNoteOptions extends SceneNoteScopeOptions {
  patchJson?: string;
}

interface CloneSceneNoteOptions extends SceneNoteScopeOptions {
  patchJson?: string;
}

interface ListSceneDrawingsOptions extends SceneScopeOptions, PaginationOptions {}

interface CreateSceneDrawingOptions extends SceneScopeOptions {
  dataJson?: string;
}

interface UpdateSceneDrawingOptions extends SceneDrawingScopeOptions {
  patchJson?: string;
}

interface CloneSceneDrawingOptions extends SceneDrawingScopeOptions {
  patchJson?: string;
}

interface ListSceneLightsOptions extends SceneScopeOptions, PaginationOptions {}

interface CreateSceneLightOptions extends SceneScopeOptions {
  dataJson?: string;
}

interface UpdateSceneLightOptions extends SceneLightScopeOptions {
  patchJson?: string;
}

interface CloneSceneLightOptions extends SceneLightScopeOptions {
  patchJson?: string;
}

interface ListSceneTemplatesOptions extends SceneScopeOptions, PaginationOptions {}

interface CreateSceneTemplateOptions extends SceneScopeOptions {
  dataJson?: string;
}

interface UpdateSceneTemplateOptions extends SceneTemplateScopeOptions {
  patchJson?: string;
}

interface CloneSceneTemplateOptions extends SceneTemplateScopeOptions {
  patchJson?: string;
}

interface ListSceneRegionsOptions extends SceneScopeOptions, NameFilterOptions, PaginationOptions {}

interface CreateSceneRegionOptions extends SceneScopeOptions {
  dataJson?: string;
}

interface UpdateSceneRegionOptions extends SceneRegionScopeOptions {
  patchJson?: string;
}

interface CloneSceneRegionOptions extends SceneRegionScopeOptions {
  patchJson?: string;
}

interface ListSceneRegionBehaviorsOptions
  extends SceneRegionScopeOptions, NameFilterOptions, PaginationOptions {}

interface CreateSceneRegionBehaviorOptions extends RegionBehaviorFieldOptions, SceneRegionScopeOptions {
  type: string;
  dataJson?: string;
}

interface UpdateSceneRegionBehaviorOptions
  extends RegionBehaviorFieldOptions, SceneRegionBehaviorScopeOptions {
  patchJson?: string;
}

interface CloneSceneRegionBehaviorOptions
  extends RegionBehaviorFieldOptions, SceneRegionBehaviorScopeOptions {
  patchJson?: string;
}

interface CreateExecutableBehaviorOptions extends ExecutableBehaviorFieldOptions, SceneRegionScopeOptions {
  dataJson?: string;
}

interface UpdateExecutableBehaviorOptions
  extends ExecutableBehaviorFieldOptions, SceneRegionBehaviorScopeOptions {
  patchJson?: string;
}

interface CloneExecutableBehaviorOptions
  extends ExecutableBehaviorFieldOptions, SceneRegionBehaviorScopeOptions {
  patchJson?: string;
}

interface ListSceneTokenEffectsOptions extends SceneTokenScopeOptions, NameFilterOptions, PaginationOptions {}

interface ListAppliedSceneTokenEffectsOptions extends SceneTokenScopeOptions, PaginationOptions {}

interface CreateSceneTokenEffectOptions extends EffectFieldOptions, SceneTokenScopeOptions {}

interface UpdateSceneTokenEffectOptions extends EffectFieldOptions, SceneTokenEffectScopeOptions {}

interface CloneSceneTokenEffectOptions extends EffectFieldOptions, SceneTokenEffectScopeOptions {}

export function registerScene({ program, dependencies }: RegistrationContext) {
  const { registerOwnershipSet, registerCompendiumImport, registerBatchWriteCommands } =
    createSharedRegistrars(dependencies);
  const scene = program.command("scene").description("Foundry scene commands");
  scene.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.scene (single/write) / .result.scenes[] (list, get-many); get and get-many carry counts (placeables per type), and scene <type> list reads the placeables. Placeables nest under .result.<type> / .result.<type>s[] (e.g. .result.token, .result.walls[]) with .result.sceneId; a token's items and effects at .result.item / .result.items[] and .result.effect / .result.effects[]."
  );
  registerOwnershipSet(scene, {
    idFlag: "--scene-id <sceneId>",
    idKey: "sceneId",
    commandName: "scene.ownership.set",
    noun: "scene"
  });
  addWorldListOptions(bindProtocolCommand(scene.command("list"), "scene.list")).action(
    async function listScenes(options: WorldListOptions) {
      await executeRemoteCommand({
        commandName: "scene.list",
        params: worldListParams(options),
        command: this,
        dependencies
      });
    }
  );
  bindProtocolCommand(scene.command("get"), "scene.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .action(async function getScene(options: SceneScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.get",
        params: { sceneId: options.sceneId },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(scene.command("get-many"), "scene.get-many")
    .requiredOption("--ids <list>", "Comma-separated scene ids (atomic: all must exist)", parseIdList)
    .action(async function getManyScenes(options: GetManyScenesOptions) {
      await executeRemoteCommand({
        commandName: "scene.get-many",
        params: { ids: options.ids },
        command: this,
        dependencies
      });
    });
  addSceneFieldOptions(
    bindProtocolCommand(scene.command("update"), "scene.update")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .option("--name <name>", "New scene name"),
    "update"
  )
    .option("--patch-json <json>", "Extra scene patch fields (e.g. flags) as a JSON object (merged last)")
    .action(async function updateScene(options: UpdateSceneOptions) {
      await executeRemoteCommand({
        commandName: "scene.update",
        params: createSceneUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addSceneFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(scene.command("create"), "scene.create")).requiredOption(
      "--name <name>",
      "Scene name"
    ),
    "create"
  )
    .option("--data-json <json>", "Extra scene fields (e.g. flags) as a JSON object (merged last)")
    .action(async function createSceneCommand(options: CreateSceneOptions) {
      await executeRemoteCommand({
        commandName: "scene.create",
        params: createSceneCreateParams(options),
        command: this,
        dependencies
      });
    });
  addSceneFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(scene.command("clone"), "scene.clone"))
      .requiredOption("--scene-id <sceneId>", "Source scene id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneScene(options: CloneSceneOptions) {
      await executeRemoteCommand({
        commandName: "scene.clone",
        params: createSceneCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(scene.command("delete"), "scene.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .option("--force", "Allow deleting the active scene")
    .action(async function deleteScene(options: DeleteSceneOptions) {
      await executeRemoteCommand({
        commandName: "scene.delete",
        params: { sceneId: options.sceneId, ...(options.force ? { force: true } : {}) },
        command: this,
        dependencies
      });
    });

  bindProtocolCommand(scene.command("activate"), "scene.activate")
    .addHelpText("after", "\nA scene that is already active reports changed:false.")
    .addHelpText(
      "after",
      "\nResult key (--json): .result.sceneId, .result.active, .result.wasActive and .result.changed."
    )
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .action(async function activateScene(options: SceneScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.activate",
        params: { sceneId: options.sceneId },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(scene.command("pull-users"), "scene.pull-users")
    .addHelpText(
      "after",
      "\nA broadcast, not a mutation: only users online now are reached, and nothing can be confirmed afterwards."
    )
    .addHelpText(
      "after",
      "\nResult key (--json): .result.sceneId, .result.userIds, .result.skippedUserIds and .result.dispatched."
    )
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .option(
      "--user-ids <list>",
      "Comma-separated user ids to pull (default: every online user); offline users are reported as skipped",
      (value: string) => parseCsvList(value, "--user-ids")
    )
    .action(async function pullUsersToScene(options: PullUsersToSceneOptions) {
      await executeRemoteCommand({
        commandName: "scene.pull-users",
        params: {
          sceneId: options.sceneId,
          ...(options.userIds ? { userIds: options.userIds } : {})
        },
        command: this,
        dependencies
      });
    });

  const sceneThumbnail = scene.command("thumbnail").description("Scene thumbnail commands");
  bindProtocolCommand(sceneThumbnail.command("generate"), "scene.thumbnail.generate")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .addOption(
      new Option("--width <width>", "Thumbnail width in px (16–1024, default 300)").argParser(parseNumber)
    )
    .addOption(
      new Option("--height <height>", "Thumbnail height in px (16–1024, default 100)").argParser(parseNumber)
    )
    .option(
      "--include-thumb",
      "Include the generated base64 data URL in the response (read it with --json; the SCENE stores the extracted asset path, reported as .thumbnail.storedPath)"
    )
    .addHelpText(
      "after",
      "\nResult key (--json): .result.thumbnail; the stored asset path is .result.thumbnail.storedPath, and .thumbnail.thumb (the generated data URL) comes only with --include-thumb." +
        "\n.thumbnail.outputWidth and .outputHeight are read from the rendered image itself. They can exceed" +
        "\n--width and --height: Foundry renders at the GM client's pixel ratio when its core setting for" +
        "\npixel-ratio resolution scaling is on. A dry run reports them as null."
    )
    .action(async function generateSceneThumbnail(options: GenerateSceneThumbnailOptions) {
      await executeRemoteCommand({
        commandName: "scene.thumbnail.generate",
        params: {
          sceneId: options.sceneId,
          ...(options.width === undefined ? {} : { width: options.width }),
          ...(options.height === undefined ? {} : { height: options.height }),
          ...(options.includeThumb ? { includeThumb: true } : {})
        },
        command: this,
        dependencies
      });
    });

  addImageOutputOptions(
    bindProtocolCommand(scene.command("snapshot"), "scene.snapshot")
      .addHelpText("after", "\nThe render changes nothing in the world.")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .option("--level-id <levelId>", "Level to render (Foundry v14; default: the scene's initial level)"),
    String(SCENE_SNAPSHOT_DEFAULT_SIZE)
  )
    .addOption(
      new Option(
        "--layers <list>",
        `Comma-separated overlays to draw: ${SCENE_SNAPSHOT_LAYERS.map((layer) =>
          layer === "templates" ? `${layer} (v13)` : layer
        ).join(", ")} (default: all)`
      ).argParser((value: string) => parseCsvList(value, "--layers"))
    )
    .option("--no-layers", "Draw no overlays: only the background and tiles Foundry renders")
    .option("--token-images", "Draw each token's image inside its box")
    .addHelpText(
      "after",
      [
        "",
        "The background and visible tiles are rendered by Foundry; the overlays are drawn from document",
        "data, not from Foundry's lighting or vision (canvas capture shows those). Nothing is written to",
        "the world or to Foundry's data. On v13, for a scene without a background image, Foundry fits its",
        "render to the tiles it drew, so tiles can come out cropped or missing; the result then reports",
        "partialRender: true, and the grid and overlays still cover the whole scene.",
        "",
        "Walls: white blocks movement and sight, grey dashed does not block movement, cyan blocks movement",
        "but not sight, yellow-green limits sight, orange blocks sight by proximity or distance. A thin",
        "yellow dotted center line marks a wall that blocks sight but lets light through, a pink one a wall",
        "that lets sight through but restricts light. A teal dot a quarter of the way along a wall marks a",
        "sound restriction that differs from its sight restriction: filled when the wall restricts sound,",
        "hollow when sound passes. Doors and walls that do not block movement, whose color does not show",
        "sight, always carry the dot. Doors carry a square: blue closed, purple secret, green dashed open,",
        "red locked. A one-way wall carries a tick on the side its `dir` names.",
        "",
        "Lights: dashed ring at the dim radius, solid ring at the bright radius, drawn as cones for a",
        "directional light, in the light's color (purple for darkness, grey with a cross when hidden).",
        "Sounds: teal dotted ring at the radius.",
        "Tokens: box sized as Foundry sizes the token and colored by disposition (green friendly, yellow",
        "neutral, red hostile, purple secret), dashed and marked (hidden) when hidden. Token images that",
        "do not load within a few seconds leave the plain box. Templates (v13): the shape in the template's",
        "fill and border colors, with flat or round cones as the core cone template setting selects. With",
        "the core grid-based templates setting on, Foundry fits templates to grid cells; the snapshot still",
        "draws the plain shape.",
        "",
        "Result key (--json): .result.image {path, mimeType, width, height, sizeBytes},",
        ".result.transform {scale, offsetX, offsetY} (image pixel = coordinate * scale + offset),",
        ".result.view {x, y, width, height} (the canvas rectangle the image covers), .result.layers,",
        ".result.levelId (v14), .result.partialRender (true when Foundry v13 drew only part of the tiles)."
      ].join("\n")
    )
    .action(async function snapshotScene(options: SceneSnapshotOptions) {
      await executeRemoteCommand({
        commandName: "scene.snapshot",
        params: {
          sceneId: options.sceneId,
          ...stringField("levelId", options.levelId),
          ...imageRequestParams(options),
          ...(options.layers === false ? { layers: [] } : options.layers ? { layers: options.layers } : {}),
          ...booleanField("tokenImages", options.tokenImages)
        },
        command: this,
        dependencies,
        prepareResult: saveResultImage("snapshot", options.out)
      });
    });

  const sceneFog = scene.command("fog").description("Scene fog of war commands");
  bindProtocolCommand(sceneFog.command("reset"), "scene.fog.reset")
    .requiredOption("--scene-id <sceneId>", "Scene id (must be the scene the GM client is viewing)")
    .addHelpText(
      "after",
      "\nResult key (--json): .result.clearedCount and .result.confirmation (observed, nothing-to-observe or not-dispatched); reset:true alone does not prove an observed reset."
    )
    .action(async function resetSceneFog(options: SceneScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.fog.reset",
        params: { sceneId: options.sceneId },
        command: this,
        dependencies
      });
    });

  const sceneToken = scene.command("token").description("Scene-embedded token commands");
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(sceneToken.command("list"), "scene.token.list").requiredOption(
        "--scene-id <sceneId>",
        "Scene id"
      )
    )
  )
    .option(
      "--include <fields>",
      "Comma-separated extra fields to include (allowed: delta — a derived per-token summary of the token-level overrides, null when there are none)",
      parseIncludeFor("scene.token.list")
    )
    .addHelpText(
      "after",
      "\nThe tokens of one actor across all scenes: world references --uuid Actor.<actorId> --scope scene"
    )
    .action(async function listSceneTokens(options: ListSceneTokensOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.list",
        params: {
          sceneId: options.sceneId,
          ...nameFilterParams(options),
          ...paginationParams(options),
          ...(options.include ? { include: options.include } : {})
        },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneToken.command("get"), "scene.token.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--token-id <tokenId>", "Token id")
    .option(
      "--include <fields>",
      "Comma-separated extra fields to include (allowed: prepared — the token's vision, light and its actor's system data with the derived values the system computed; delta — the stored ActorDelta source, null for a linked token or when none is stored)",
      parseIncludeFor("scene.token.get")
    )
    .action(async function getSceneToken(options: GetSceneTokenOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.get",
        params: {
          sceneId: options.sceneId,
          tokenId: options.tokenId,
          ...(options.include ? { include: options.include } : {})
        },
        command: this,
        dependencies
      });
    });
  addTokenPlacementOptions(
    addTokenFieldOptions(
      addIdempotencyKeyOption(bindProtocolCommand(sceneToken.command("create"), "scene.token.create"))
        .requiredOption("--scene-id <sceneId>", "Scene id")
        .option("--actor-id <actorId>", "Create the token from this actor's prototype token"),
      "create"
    )
  )
    .option("--data-json <json>", "Full/extra token data as a JSON object (merged last)")
    .action(async function createSceneToken(options: CreateSceneTokenOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.create",
        params: createSceneTokenCreateParams(options),
        command: this,
        dependencies
      });
    });
  addTokenFieldOptions(
    bindProtocolCommand(sceneToken.command("update"), "scene.token.update")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id"),
    "update"
  )
    .option("--patch-json <json>", "Full/extra token patch as a JSON object (merged last)")
    .addHelpText(
      "after",
      '\nA patch with "delta": {"items": []} keeps the token\'s item overrides. scene token restore-delta drops every token override; scene token item update/delete changes single items.'
    )
    .action(async function updateSceneToken(options: UpdateSceneTokenOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.update",
        params: createSceneTokenUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addTokenFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(sceneToken.command("clone"), "scene.token.clone"))
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Source token id"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneSceneToken(options: CloneSceneTokenOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.clone",
        params: createSceneTokenCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneToken.command("delete"), "scene.token.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--token-id <tokenId>", "Token id")
    .action(async function deleteSceneToken(options: SceneTokenScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.delete",
        params: { sceneId: options.sceneId, tokenId: options.tokenId },
        command: this,
        dependencies
      });
    });

  bindProtocolCommand(sceneToken.command("restore-delta"), "scene.token.restore-delta")
    .addHelpText(
      "after",
      "\nThe overrides it discards include items, effects, system data and name." +
        "\nResult key (--json): .result.sceneId, .result.tokenId, .result.changed and .result.discarded."
    )
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--token-id <tokenId>", "Unlinked token id")
    .action(async function restoreSceneTokenDelta(options: SceneTokenScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.restore-delta",
        params: { sceneId: options.sceneId, tokenId: options.tokenId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneToken, {
    prefix: "scene.token",
    noun: "token",
    dataHelp:
      'Token data as a JSON ARRAY of objects (each may carry actorId, e.g. [{"actorId":"…","x":0,"y":0}])',
    createExtras: {
      helpText:
        "\nTokens are created one Foundry create per token, in order; nothing is written if any element is invalid, and the batch stops after the first token that fails to prepare, whose create call throws, or that Foundry does not store.",
      addOptions: addTokenPlacementOptions,
      params: tokenPlacementParams
    }
  });

  const sceneTokenItem = sceneToken
    .command("item")
    .description("Items on a scene token's effective actor (delta for unlinked tokens)");
  const sceneTokenItemList = bindProtocolCommand(sceneTokenItem.command("list"), "scene.token.item.list")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--token-id <tokenId>", "Token id");
  addNameFilterOption(addPaginationOptions(sceneTokenItemList)).action(async function listSceneTokenItems(
    options: ListSceneTokenItemsOptions
  ) {
    await executeRemoteCommand({
      commandName: "scene.token.item.list",
      params: {
        sceneId: options.sceneId,
        tokenId: options.tokenId,
        ...nameFilterParams(options),
        ...paginationParams(options)
      },
      command: this,
      dependencies
    });
  });
  addItemGetIncludeOption(
    bindProtocolCommand(sceneTokenItem.command("get"), "scene.token.item.get")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id")
      .requiredOption("--item-id <itemId>", "Item id")
  ).action(async function getSceneTokenItem(options: GetSceneTokenItemOptions) {
    await executeRemoteCommand({
      commandName: "scene.token.item.get",
      params: {
        sceneId: options.sceneId,
        tokenId: options.tokenId,
        itemId: options.itemId,
        ...(options.include ? { include: options.include } : {})
      },
      command: this,
      dependencies
    });
  });
  addReservedIncludeOption(
    addEmbeddedItemFieldOptions(
      addIdempotencyKeyOption(
        bindProtocolCommand(sceneTokenItem.command("create"), "scene.token.item.create")
      )
        .requiredOption("--scene-id <sceneId>", "Scene id")
        .requiredOption("--token-id <tokenId>", "Token id")
        .requiredOption("--name <name>", "Item name")
        .requiredOption("--type <type>", "Item type"),
      "create"
    ).option("--data-json <json>", "Extra item fields (e.g. flags, effects) as a JSON object (merged last)"),
    "in the result"
  ).action(async function createSceneTokenItem(options: CreateSceneTokenItemOptions) {
    await executeRemoteCommand({
      commandName: "scene.token.item.create",
      params: {
        sceneId: options.sceneId,
        tokenId: options.tokenId,
        ...createItemCreateParams(options)
      },
      command: this,
      dependencies
    });
  });
  addReservedIncludeOption(
    addEmbeddedItemFieldOptions(
      bindProtocolCommand(sceneTokenItem.command("update"), "scene.token.item.update")
        .requiredOption("--scene-id <sceneId>", "Scene id")
        .requiredOption("--token-id <tokenId>", "Token id")
        .requiredOption("--item-id <itemId>", "Item id")
        .option("--name <name>", "New item name"),
      "update"
    ).option("--patch-json <json>", "Extra item patch fields (e.g. flags) as a JSON object (merged last)"),
    "in the result"
  ).action(async function updateSceneTokenItem(options: UpdateSceneTokenItemOptions) {
    await executeRemoteCommand({
      commandName: "scene.token.item.update",
      params: {
        sceneId: options.sceneId,
        tokenId: options.tokenId,
        ...createItemUpdateParams(options)
      },
      command: this,
      dependencies
    });
  });
  addEmbeddedItemFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(sceneTokenItem.command("clone"), "scene.token.item.clone"))
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id")
      .requiredOption("--item-id <itemId>", "Source item id")
      .option("--name <name>", "Name override for the clone"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneSceneTokenItem(options: CloneSceneTokenItemOptions) {
      const patch = {
        ...stringField("name", options.name),
        ...stringField("img", options.img),
        ...numberField("sort", options.sort),
        ...jsonObjectField("system", options.systemJson, "--system-json"),
        ...(optionalJsonObject(options.patchJson, "--patch-json") ?? {})
      };
      await executeRemoteCommand({
        commandName: "scene.token.item.clone",
        params: {
          sceneId: options.sceneId,
          tokenId: options.tokenId,
          itemId: options.itemId,
          ...optionalPatch(patch)
        },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneTokenItem.command("delete"), "scene.token.item.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--token-id <tokenId>", "Token id")
    .requiredOption("--item-id <itemId>", "Item id")
    .action(async function deleteSceneTokenItem(options: SceneTokenItemScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.item.delete",
        params: { sceneId: options.sceneId, tokenId: options.tokenId, itemId: options.itemId },
        command: this,
        dependencies
      });
    });

  const sceneTokenItemEffect = sceneTokenItem
    .command("effect")
    .description(
      "ActiveEffects on an item on a placed token (deepest scene nesting → protocol scene.token.item.effect.*)"
    );

  registerBatchWriteCommands(sceneTokenItemEffect, {
    prefix: "scene.token.item.effect",
    noun: "effect",
    scope: "sceneTokenItem"
  });
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(sceneTokenItemEffect.command("list"), "scene.token.item.effect.list")
        .requiredOption("--scene-id <sceneId>", "Scene id")
        .requiredOption("--token-id <tokenId>", "Token id")
        .requiredOption("--item-id <itemId>", "Item id")
    )
  ).action(async function listSceneTokenItemEffects(options: ListSceneTokenItemEffectsOptions) {
    await executeRemoteCommand({
      commandName: "scene.token.item.effect.list",
      params: {
        sceneId: options.sceneId,
        tokenId: options.tokenId,
        itemId: options.itemId,
        ...nameFilterParams(options),
        ...paginationParams(options)
      },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneTokenItemEffect.command("get"), "scene.token.item.effect.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--token-id <tokenId>", "Token id")
    .requiredOption("--item-id <itemId>", "Item id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function getSceneTokenItemEffect(options: SceneTokenItemEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.item.effect.get",
        params: {
          sceneId: options.sceneId,
          tokenId: options.tokenId,
          itemId: options.itemId,
          effectId: options.effectId
        },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(sceneTokenItemEffect.command("create"), "scene.token.item.effect.create")
    )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id")
      .requiredOption("--item-id <itemId>", "Item id"),
    "create"
  )
    .option("--data-json <json>", "Effect payload as JSON object (merged last, overrides typed flags)")
    .action(async function createSceneTokenItemEffect(options: CreateSceneTokenItemEffectOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.item.effect.create",
        params: {
          sceneId: options.sceneId,
          tokenId: options.tokenId,
          itemId: options.itemId,
          ...createEffectCreateParams(options)
        },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    bindProtocolCommand(sceneTokenItemEffect.command("update"), "scene.token.item.effect.update")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id")
      .requiredOption("--item-id <itemId>", "Item id")
      .requiredOption("--effect-id <effectId>", "Effect id"),
    "update"
  )
    .option("--patch-json <json>", "Effect patch as JSON object (merged last, overrides typed flags)")
    .action(async function updateSceneTokenItemEffect(options: UpdateSceneTokenItemEffectOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.item.effect.update",
        params: {
          sceneId: options.sceneId,
          tokenId: options.tokenId,
          itemId: options.itemId,
          effectId: options.effectId,
          patch: createEffectUpdatePatch(options)
        },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(sceneTokenItemEffect.command("clone"), "scene.token.item.effect.clone")
    )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id")
      .requiredOption("--item-id <itemId>", "Item id")
      .requiredOption("--effect-id <effectId>", "Source effect id"),
    "clone"
  )
    .option("--patch-json <json>", "Effect override as JSON object (merged last, overrides typed flags)")
    .action(async function cloneSceneTokenItemEffect(options: CloneSceneTokenItemEffectOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.item.effect.clone",
        params: {
          sceneId: options.sceneId,
          tokenId: options.tokenId,
          itemId: options.itemId,
          effectId: options.effectId,
          ...createEffectClonePatch(options)
        },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneTokenItemEffect.command("delete"), "scene.token.item.effect.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--token-id <tokenId>", "Token id")
    .requiredOption("--item-id <itemId>", "Item id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function deleteSceneTokenItemEffect(options: SceneTokenItemEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.item.effect.delete",
        params: {
          sceneId: options.sceneId,
          tokenId: options.tokenId,
          itemId: options.itemId,
          effectId: options.effectId
        },
        command: this,
        dependencies
      });
    });

  const sceneTile = scene.command("tile").description("Scene-embedded tile commands");
  addPaginationOptions(
    bindProtocolCommand(sceneTile.command("list"), "scene.tile.list").requiredOption(
      "--scene-id <sceneId>",
      "Scene id"
    )
  ).action(async function listSceneTiles(options: ListSceneTilesOptions) {
    await executeRemoteCommand({
      commandName: "scene.tile.list",
      params: { sceneId: options.sceneId, ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneTile.command("get"), "scene.tile.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--tile-id <tileId>", "Tile id")
    .action(async function getSceneTile(options: SceneTileScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.tile.get",
        params: { sceneId: options.sceneId, tileId: options.tileId },
        command: this,
        dependencies
      });
    });
  addTileFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(sceneTile.command("create"), "scene.tile.create")
    ).requiredOption("--scene-id <sceneId>", "Scene id"),
    "create"
  )
    .option("--data-json <json>", "Full/extra tile data as a JSON object (e.g. texture; merged last)")
    .action(async function createSceneTile(options: CreateSceneTileOptions) {
      await executeRemoteCommand({
        commandName: "scene.tile.create",
        params: createSceneTileCreateParams(options),
        command: this,
        dependencies
      });
    });
  addTileFieldOptions(
    bindProtocolCommand(sceneTile.command("update"), "scene.tile.update")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--tile-id <tileId>", "Tile id"),
    "update"
  )
    .option("--patch-json <json>", "Full/extra tile patch as a JSON object (merged last)")
    .action(async function updateSceneTile(options: UpdateSceneTileOptions) {
      await executeRemoteCommand({
        commandName: "scene.tile.update",
        params: createSceneTileUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addTileFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(sceneTile.command("clone"), "scene.tile.clone"))
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--tile-id <tileId>", "Source tile id"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneSceneTile(options: CloneSceneTileOptions) {
      await executeRemoteCommand({
        commandName: "scene.tile.clone",
        params: createSceneTileCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneTile.command("delete"), "scene.tile.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--tile-id <tileId>", "Tile id")
    .action(async function deleteSceneTile(options: SceneTileScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.tile.delete",
        params: { sceneId: options.sceneId, tileId: options.tileId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneTile, { prefix: "scene.tile", noun: "tile" });

  const sceneSound = scene.command("sound").description("Scene-embedded ambient sound commands");
  addPaginationOptions(
    bindProtocolCommand(sceneSound.command("list"), "scene.sound.list").requiredOption(
      "--scene-id <sceneId>",
      "Scene id"
    )
  ).action(async function listSceneSounds(options: ListSceneSoundsOptions) {
    await executeRemoteCommand({
      commandName: "scene.sound.list",
      params: { sceneId: options.sceneId, ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneSound.command("get"), "scene.sound.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(async function getSceneSound(options: SceneSoundScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.sound.get",
        params: { sceneId: options.sceneId, soundId: options.soundId },
        command: this,
        dependencies
      });
    });
  addSceneSoundFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(sceneSound.command("create"), "scene.sound.create")
    ).requiredOption("--scene-id <sceneId>", "Scene id"),
    "create"
  )
    .option("--data-json <json>", "Full/extra sound data as a JSON object (merged last)")
    .action(async function createSceneSound(options: CreateSceneSoundOptions) {
      await executeRemoteCommand({
        commandName: "scene.sound.create",
        params: createSceneSoundCreateParams(options),
        command: this,
        dependencies
      });
    });
  addSceneSoundFieldOptions(
    bindProtocolCommand(sceneSound.command("update"), "scene.sound.update")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--sound-id <soundId>", "Sound id"),
    "update"
  )
    .option("--patch-json <json>", "Full/extra sound patch as a JSON object (merged last)")
    .action(async function updateSceneSound(options: UpdateSceneSoundOptions) {
      await executeRemoteCommand({
        commandName: "scene.sound.update",
        params: createSceneSoundUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addSceneSoundFieldOptions(
    addIdempotencyKeyOption(bindProtocolCommand(sceneSound.command("clone"), "scene.sound.clone"))
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--sound-id <soundId>", "Source sound id"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneSceneSound(options: CloneSceneSoundOptions) {
      await executeRemoteCommand({
        commandName: "scene.sound.clone",
        params: createSceneSoundCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneSound.command("delete"), "scene.sound.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--sound-id <soundId>", "Sound id")
    .action(async function deleteSceneSound(options: SceneSoundScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.sound.delete",
        params: { sceneId: options.sceneId, soundId: options.soundId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneSound, { prefix: "scene.sound", noun: "sound" });

  const sceneWall = scene.command("wall").description("Scene-embedded wall commands");
  addPaginationOptions(
    bindProtocolCommand(sceneWall.command("list"), "scene.wall.list").requiredOption(
      "--scene-id <sceneId>",
      "Scene id"
    )
  )
    .addOption(new Option("--door", "Return only doors and secret doors (door > 0)"))
    .action(async function listSceneWalls(options: ListSceneWallsOptions) {
      await executeRemoteCommand({
        commandName: "scene.wall.list",
        params: {
          sceneId: options.sceneId,
          ...(options.door ? { door: true } : {}),
          ...paginationParams(options)
        },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneWall.command("get"), "scene.wall.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--wall-id <wallId>", "Wall id")
    .action(async function getSceneWall(options: SceneWallScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.wall.get",
        params: { sceneId: options.sceneId, wallId: options.wallId },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneWall.command("create"), "scene.wall.create"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .option("--data-json <json>", "Wall data as a JSON object (e.g. c/door/ds/doorSound)")
    .action(async function createSceneWall(options: CreateSceneWallOptions) {
      await executeRemoteCommand({
        commandName: "scene.wall.create",
        params: createSceneWallCreateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneWall.command("update"), "scene.wall.update")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--wall-id <wallId>", "Wall id")
    .option("--patch-json <json>", "Wall patch as a JSON object (e.g. doorSound/ds)")
    .action(async function updateSceneWall(options: UpdateSceneWallOptions) {
      await executeRemoteCommand({
        commandName: "scene.wall.update",
        params: createSceneWallUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneWall.command("clone"), "scene.wall.clone"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--wall-id <wallId>", "Source wall id")
    .option("--patch-json <json>", "Override fields for the clone as a JSON object")
    .action(async function cloneSceneWall(options: CloneSceneWallOptions) {
      await executeRemoteCommand({
        commandName: "scene.wall.clone",
        params: createSceneWallCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneWall.command("delete"), "scene.wall.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--wall-id <wallId>", "Wall id")
    .action(async function deleteSceneWall(options: SceneWallScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.wall.delete",
        params: { sceneId: options.sceneId, wallId: options.wallId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneWall, { prefix: "scene.wall", noun: "wall" });

  const sceneLevel = scene.command("level").description("Scene level commands (Foundry v14)");
  addPaginationOptions(
    bindProtocolCommand(sceneLevel.command("list"), "scene.level.list").requiredOption(
      "--scene-id <sceneId>",
      "Scene id"
    )
  ).action(async function listSceneLevels(options: ListSceneLevelsOptions) {
    await executeRemoteCommand({
      commandName: "scene.level.list",
      params: { sceneId: options.sceneId, ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneLevel.command("get"), "scene.level.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--level-id <levelId>", "Level id")
    .action(async function getSceneLevel(options: SceneLevelScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.level.get",
        params: { sceneId: options.sceneId, levelId: options.levelId },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneLevel.command("create"), "scene.level.create"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .option("--data-json <json>", "Level data as a JSON object (name is required; e.g. elevation/background)")
    .action(async function createSceneLevel(options: CreateSceneLevelOptions) {
      await executeRemoteCommand({
        commandName: "scene.level.create",
        params: createSceneLevelCreateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneLevel.command("update"), "scene.level.update")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--level-id <levelId>", "Level id")
    .option("--patch-json <json>", "Level patch as a JSON object (e.g. background/foreground/elevation)")
    .action(async function updateSceneLevel(options: UpdateSceneLevelOptions) {
      await executeRemoteCommand({
        commandName: "scene.level.update",
        params: createSceneLevelUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneLevel.command("clone"), "scene.level.clone"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--level-id <levelId>", "Source level id")
    .option("--patch-json <json>", "Override fields for the clone as a JSON object")
    .action(async function cloneSceneLevel(options: CloneSceneLevelOptions) {
      await executeRemoteCommand({
        commandName: "scene.level.clone",
        params: createSceneLevelCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneLevel.command("delete"), "scene.level.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--level-id <levelId>", "Level id")
    .action(async function deleteSceneLevel(options: SceneLevelScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.level.delete",
        params: { sceneId: options.sceneId, levelId: options.levelId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneLevel, { prefix: "scene.level", noun: "level" });

  const sceneNote = scene.command("note").description("Scene-embedded note (map pin) commands");
  addPaginationOptions(
    bindProtocolCommand(sceneNote.command("list"), "scene.note.list").requiredOption(
      "--scene-id <sceneId>",
      "Scene id"
    )
  ).action(async function listSceneNotes(options: ListSceneNotesOptions) {
    await executeRemoteCommand({
      commandName: "scene.note.list",
      params: { sceneId: options.sceneId, ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneNote.command("get"), "scene.note.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--note-id <noteId>", "Note id")
    .action(async function getSceneNote(options: SceneNoteScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.note.get",
        params: { sceneId: options.sceneId, noteId: options.noteId },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneNote.command("create"), "scene.note.create"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .option("--data-json <json>", "Note data as a JSON object (e.g. entryId/x/y/text/texture)")
    .action(async function createSceneNote(options: CreateSceneNoteOptions) {
      await executeRemoteCommand({
        commandName: "scene.note.create",
        params: createSceneNoteCreateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneNote.command("update"), "scene.note.update")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--note-id <noteId>", "Note id")
    .option("--patch-json <json>", "Note patch as a JSON object (e.g. texture.src/text)")
    .action(async function updateSceneNote(options: UpdateSceneNoteOptions) {
      await executeRemoteCommand({
        commandName: "scene.note.update",
        params: createSceneNoteUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneNote.command("clone"), "scene.note.clone"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--note-id <noteId>", "Source note id")
    .option("--patch-json <json>", "Override fields for the clone as a JSON object")
    .action(async function cloneSceneNote(options: CloneSceneNoteOptions) {
      await executeRemoteCommand({
        commandName: "scene.note.clone",
        params: createSceneNoteCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneNote.command("delete"), "scene.note.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--note-id <noteId>", "Note id")
    .action(async function deleteSceneNote(options: SceneNoteScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.note.delete",
        params: { sceneId: options.sceneId, noteId: options.noteId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneNote, { prefix: "scene.note", noun: "note" });

  const sceneDrawing = scene.command("drawing").description("Scene-embedded drawing commands");
  addPaginationOptions(
    bindProtocolCommand(sceneDrawing.command("list"), "scene.drawing.list").requiredOption(
      "--scene-id <sceneId>",
      "Scene id"
    )
  ).action(async function listSceneDrawings(options: ListSceneDrawingsOptions) {
    await executeRemoteCommand({
      commandName: "scene.drawing.list",
      params: { sceneId: options.sceneId, ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneDrawing.command("get"), "scene.drawing.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--drawing-id <drawingId>", "Drawing id")
    .action(async function getSceneDrawing(options: SceneDrawingScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.drawing.get",
        params: { sceneId: options.sceneId, drawingId: options.drawingId },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneDrawing.command("create"), "scene.drawing.create"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .option("--data-json <json>", "Drawing data as a JSON object (e.g. shape/text/x/y)")
    .action(async function createSceneDrawing(options: CreateSceneDrawingOptions) {
      await executeRemoteCommand({
        commandName: "scene.drawing.create",
        params: createSceneDrawingCreateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneDrawing.command("update"), "scene.drawing.update")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--drawing-id <drawingId>", "Drawing id")
    .option("--patch-json <json>", "Drawing patch as a JSON object (e.g. text/hidden)")
    .action(async function updateSceneDrawing(options: UpdateSceneDrawingOptions) {
      await executeRemoteCommand({
        commandName: "scene.drawing.update",
        params: createSceneDrawingUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneDrawing.command("clone"), "scene.drawing.clone"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--drawing-id <drawingId>", "Source drawing id")
    .option("--patch-json <json>", "Override fields for the clone as a JSON object")
    .action(async function cloneSceneDrawing(options: CloneSceneDrawingOptions) {
      await executeRemoteCommand({
        commandName: "scene.drawing.clone",
        params: createSceneDrawingCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneDrawing.command("delete"), "scene.drawing.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--drawing-id <drawingId>", "Drawing id")
    .action(async function deleteSceneDrawing(options: SceneDrawingScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.drawing.delete",
        params: { sceneId: options.sceneId, drawingId: options.drawingId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneDrawing, {
    prefix: "scene.drawing",
    noun: "drawing",
    dataHelp:
      'Drawing data as a JSON ARRAY of objects (e.g. [{"shape":{"type":"r","width":100,"height":50},"x":0,"y":0}])'
  });

  const sceneLight = scene.command("light").description("Scene-embedded ambient light commands");
  addPaginationOptions(
    bindProtocolCommand(sceneLight.command("list"), "scene.light.list").requiredOption(
      "--scene-id <sceneId>",
      "Scene id"
    )
  ).action(async function listSceneLights(options: ListSceneLightsOptions) {
    await executeRemoteCommand({
      commandName: "scene.light.list",
      params: { sceneId: options.sceneId, ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneLight.command("get"), "scene.light.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--light-id <lightId>", "Light id")
    .action(async function getSceneLight(options: SceneLightScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.light.get",
        params: { sceneId: options.sceneId, lightId: options.lightId },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneLight.command("create"), "scene.light.create"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .option("--data-json <json>", "Light data as a JSON object (e.g. x/y/config.dim/config.bright)")
    .action(async function createSceneLight(options: CreateSceneLightOptions) {
      await executeRemoteCommand({
        commandName: "scene.light.create",
        params: createSceneLightCreateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneLight.command("update"), "scene.light.update")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--light-id <lightId>", "Light id")
    .option("--patch-json <json>", "Light patch as a JSON object (e.g. config.dim/hidden)")
    .action(async function updateSceneLight(options: UpdateSceneLightOptions) {
      await executeRemoteCommand({
        commandName: "scene.light.update",
        params: createSceneLightUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneLight.command("clone"), "scene.light.clone"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--light-id <lightId>", "Source light id")
    .option("--patch-json <json>", "Override fields for the clone as a JSON object")
    .action(async function cloneSceneLight(options: CloneSceneLightOptions) {
      await executeRemoteCommand({
        commandName: "scene.light.clone",
        params: createSceneLightCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneLight.command("delete"), "scene.light.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--light-id <lightId>", "Light id")
    .action(async function deleteSceneLight(options: SceneLightScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.light.delete",
        params: { sceneId: options.sceneId, lightId: options.lightId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneLight, { prefix: "scene.light", noun: "light" });

  const sceneTemplate = scene.command("template").description("Scene-embedded measured template commands");
  addPaginationOptions(
    bindProtocolCommand(sceneTemplate.command("list"), "scene.template.list").requiredOption(
      "--scene-id <sceneId>",
      "Scene id"
    )
  ).action(async function listSceneTemplates(options: ListSceneTemplatesOptions) {
    await executeRemoteCommand({
      commandName: "scene.template.list",
      params: { sceneId: options.sceneId, ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneTemplate.command("get"), "scene.template.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--template-id <templateId>", "Template id")
    .action(async function getSceneTemplate(options: SceneTemplateScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.template.get",
        params: { sceneId: options.sceneId, templateId: options.templateId },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneTemplate.command("create"), "scene.template.create"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .option("--data-json <json>", "Template data as a JSON object (e.g. t/x/y/distance)")
    .action(async function createSceneTemplate(options: CreateSceneTemplateOptions) {
      await executeRemoteCommand({
        commandName: "scene.template.create",
        params: createSceneTemplateCreateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneTemplate.command("update"), "scene.template.update")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--template-id <templateId>", "Template id")
    .option("--patch-json <json>", "Template patch as a JSON object (e.g. distance/hidden)")
    .action(async function updateSceneTemplate(options: UpdateSceneTemplateOptions) {
      await executeRemoteCommand({
        commandName: "scene.template.update",
        params: createSceneTemplateUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneTemplate.command("clone"), "scene.template.clone"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--template-id <templateId>", "Source template id")
    .option("--patch-json <json>", "Override fields for the clone as a JSON object")
    .action(async function cloneSceneTemplate(options: CloneSceneTemplateOptions) {
      await executeRemoteCommand({
        commandName: "scene.template.clone",
        params: createSceneTemplateCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneTemplate.command("delete"), "scene.template.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--template-id <templateId>", "Template id")
    .action(async function deleteSceneTemplate(options: SceneTemplateScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.template.delete",
        params: { sceneId: options.sceneId, templateId: options.templateId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneTemplate, { prefix: "scene.template", noun: "template" });

  const sceneRegion = scene.command("region").description("Scene-embedded region commands");
  sceneRegion.addHelpText(
    "after",
    '\n`behaviors` must be the plain `behaviors` key carrying an ARRAY in --data-json/--patch-json. Dotted keys ("behaviors.0.type") and Foundry\'s operator spellings ("==behaviors"/"-=behaviors") are refused with INVALID_PARAMS: a dotted key APPENDS a brand-new behavior instead of editing the row it names (or silently changes nothing), and both bypass the guard that refuses code-executing behavior types.' +
      "\nTo edit or remove ONE behavior use `scene region behavior update` / `scene region behavior delete`; the inline array replaces the whole collection."
  );
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(sceneRegion.command("list"), "scene.region.list").requiredOption(
        "--scene-id <sceneId>",
        "Scene id"
      )
    )
  ).action(async function listSceneRegions(options: ListSceneRegionsOptions) {
    await executeRemoteCommand({
      commandName: "scene.region.list",
      params: { sceneId: options.sceneId, ...nameFilterParams(options), ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneRegion.command("get"), "scene.region.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--region-id <regionId>", "Region id")
    .action(async function getSceneRegion(options: SceneRegionScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.get",
        params: { sceneId: options.sceneId, regionId: options.regionId },
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneRegion.command("create"), "scene.region.create"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .option("--data-json <json>", "Region data as a JSON object (e.g. name/shapes/behaviors)")
    .action(async function createSceneRegion(options: CreateSceneRegionOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.create",
        params: createSceneRegionCreateParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneRegion.command("update"), "scene.region.update")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--region-id <regionId>", "Region id")
    .option("--patch-json <json>", "Region patch as a JSON object (e.g. name/color/visibility)")
    .action(async function updateSceneRegion(options: UpdateSceneRegionOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.update",
        params: createSceneRegionUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addIdempotencyKeyOption(bindProtocolCommand(sceneRegion.command("clone"), "scene.region.clone"))
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--region-id <regionId>", "Source region id")
    .option("--patch-json <json>", "Override fields for the clone as a JSON object")
    .action(async function cloneSceneRegion(options: CloneSceneRegionOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.clone",
        params: createSceneRegionCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneRegion.command("delete"), "scene.region.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--region-id <regionId>", "Region id")
    .action(async function deleteSceneRegion(options: SceneRegionScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.delete",
        params: { sceneId: options.sceneId, regionId: options.regionId },
        command: this,
        dependencies
      });
    });

  registerBatchWriteCommands(sceneRegion, {
    prefix: "scene.region",
    noun: "region",
    dataHelp: 'Region data as a JSON ARRAY of objects (e.g. [{"name":"Lava","shapes":[…]}])'
  });

  const sceneRegionBehavior = sceneRegion
    .command("behavior")
    .description("Region-embedded behavior commands (what a region DOES when it fires)");
  sceneRegionBehavior.addHelpText(
    "afterAll",
    "\nResult key (--json): .result.behavior (single/write) / .result.behaviors[] (list), with .result.sceneId and .result.regionId alongside."
  );
  sceneRegionBehavior.addHelpText(
    "after",
    '\nA behavior name may legitimately be BLANK (Foundry then displays the localized type label): pass --name "" to author one; the CLI prints it as (blank).' +
      "\n--type is CREATE-ONLY, so update/clone have no --type. If a --patch-json carries a `type` key it is refused even when it restates the current type: drop the key and resend (an unchanged type is a no-op for Foundry). On this family changing a behavior's type is impossible — for that, create the new behavior and delete the old one." +
      "\nThe code-executing types executeScript and executeMacro are REFUSED on THIS family whenever you supply them, and every patch on an existing one is refused too (even --disabled). executeScript is refused everywhere — it runs its source in every connected player's browser. For executeMacro use `scene region behavior executable`; delete removes either type." +
      "\nclone with NO patch flags IS allowed on any behavior — note that cloning a code-executing one mints a NEW self-arming auto-trigger, so audit the region afterwards."
  );
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(sceneRegionBehavior.command("list"), "scene.region.behavior.list")
        .requiredOption("--scene-id <sceneId>", "Scene id")
        .requiredOption("--region-id <regionId>", "Region id")
    )
  ).action(async function listSceneRegionBehaviors(options: ListSceneRegionBehaviorsOptions) {
    await executeRemoteCommand({
      commandName: "scene.region.behavior.list",
      params: {
        sceneId: options.sceneId,
        regionId: options.regionId,
        ...nameFilterParams(options),
        ...paginationParams(options)
      },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneRegionBehavior.command("get"), "scene.region.behavior.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--region-id <regionId>", "Region id")
    .requiredOption("--behavior-id <behaviorId>", "Behavior id")
    .action(async function getSceneRegionBehavior(options: SceneRegionBehaviorScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.behavior.get",
        params: { sceneId: options.sceneId, regionId: options.regionId, behaviorId: options.behaviorId },
        command: this,
        dependencies
      });
    });
  addRegionBehaviorFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(sceneRegionBehavior.command("create"), "scene.region.behavior.create")
    )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--region-id <regionId>", "Region id")
      // REQUIRED: Foundry throws on an omitted/blank/unregistered behavior type (measured on both
      // installs). Not an enum here — the core type list differs by version and a system/module may
      // register more, so the installed core decides what validates.
      .requiredOption(
        "--type <type>",
        "Behavior type, e.g. pauseGame / adjustDarknessLevel / teleportToken (executeScript and executeMacro are refused)"
      ),
    "create"
  )
    .option("--data-json <json>", "Full/extra behavior data as a JSON object (merged last)")
    .action(async function createSceneRegionBehavior(options: CreateSceneRegionBehaviorOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.behavior.create",
        params: createSceneRegionBehaviorCreateParams(options),
        command: this,
        dependencies
      });
    });
  addRegionBehaviorFieldOptions(
    bindProtocolCommand(sceneRegionBehavior.command("update"), "scene.region.behavior.update")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--region-id <regionId>", "Region id")
      .requiredOption("--behavior-id <behaviorId>", "Behavior id"),
    "update"
  )
    .option("--patch-json <json>", "Full/extra behavior patch as a JSON object (merged last)")
    .action(async function updateSceneRegionBehavior(options: UpdateSceneRegionBehaviorOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.behavior.update",
        params: createSceneRegionBehaviorUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addRegionBehaviorFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(sceneRegionBehavior.command("clone"), "scene.region.behavior.clone")
    )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--region-id <regionId>", "Region id")
      .requiredOption("--behavior-id <behaviorId>", "Source behavior id"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneSceneRegionBehavior(options: CloneSceneRegionBehaviorOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.behavior.clone",
        params: createSceneRegionBehaviorCloneParams(options),
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneRegionBehavior.command("delete"), "scene.region.behavior.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--region-id <regionId>", "Region id")
    .requiredOption("--behavior-id <behaviorId>", "Behavior id")
    .action(async function deleteSceneRegionBehavior(options: SceneRegionBehaviorScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.behavior.delete",
        params: { sceneId: options.sceneId, regionId: options.regionId, behaviorId: options.behaviorId },
        command: this,
        dependencies
      });
    });

  const executableBehavior = sceneRegionBehavior
    .command("executable")
    .description("Region behaviors that RUN A MACRO when the region fires");
  executableBehavior.addHelpText(
    "after",
    "\nResult key (--json): .result.behavior, with .result.sceneId and .result.regionId alongside — the same shape the ordinary behavior verbs return." +
      "\nThese three verbs are the only route to an executeMacro behavior. The type is fixed: there is no --type, and the behavior cannot be turned into another type later." +
      "\n--macro-uuid must name a macro in THIS world (e.g. Macro.abc123); a compendium macro or a missing uuid is refused, so the behavior never arms a trigger that points at nothing." +
      "\n--events decides WHEN the macro runs (e.g. tokenEnter), and --everyone true runs it in EVERY connected client instead of one elected executor — read it as: every player's browser executes that macro." +
      "\nclone with no patch flags mints a second armed trigger on the same region; audit the region afterwards."
  );
  addExecutableBehaviorFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(executableBehavior.command("create"), "scene.region.behavior.executable.create")
    )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--region-id <regionId>", "Region id"),
    "create"
  )
    .option("--data-json <json>", "Full/extra behavior data as a JSON object (merged last)")
    .action(async function createExecutableBehavior(options: CreateExecutableBehaviorOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.behavior.executable.create",
        params: createExecutableBehaviorCreateParams(options),
        command: this,
        dependencies
      });
    });
  addExecutableBehaviorFieldOptions(
    bindProtocolCommand(executableBehavior.command("update"), "scene.region.behavior.executable.update")
      .addHelpText(
        "after",
        "\nThis is the only route that edits an executeMacro behavior; the ordinary behavior update refuses it."
      )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--region-id <regionId>", "Region id")
      .requiredOption("--behavior-id <behaviorId>", "Behavior id"),
    "update"
  )
    .option("--patch-json <json>", "Full/extra behavior patch as a JSON object (merged last)")
    .action(async function updateExecutableBehavior(options: UpdateExecutableBehaviorOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.behavior.executable.update",
        params: createExecutableBehaviorUpdateParams(options),
        command: this,
        dependencies
      });
    });
  addExecutableBehaviorFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(
        executableBehavior.command("clone"),
        "scene.region.behavior.executable.clone"
      ).addHelpText("after", "\nThe copy is a second armed trigger.")
    )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--region-id <regionId>", "Region id")
      .requiredOption("--behavior-id <behaviorId>", "Source behavior id"),
    "clone"
  )
    .option("--patch-json <json>", "Override fields for the clone as a JSON object (merged last)")
    .action(async function cloneExecutableBehavior(options: CloneExecutableBehaviorOptions) {
      await executeRemoteCommand({
        commandName: "scene.region.behavior.executable.clone",
        params: createExecutableBehaviorCloneParams(options),
        command: this,
        dependencies
      });
    });

  registerCompendiumImport(scene, {
    commandName: "scene.import-from-compendium",
    noun: "scene",
    packExample: "dnd5e.scenes"
  });

  addStatusSetOptions(
    bindProtocolCommand(
      sceneToken
        .command("status")
        .description("Placed-token status effects (conditions) on the token's actor")
        .command("set"),
      "scene.token.status.set"
    )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id")
  ).action(async function setTokenStatus(options: SetSceneTokenStatusOptions) {
    await executeRemoteCommand({
      commandName: "scene.token.status.set",
      params: { sceneId: options.sceneId, tokenId: options.tokenId, ...statusSetParams(options) },
      command: this,
      dependencies
    });
  });

  const sceneTokenEffect = sceneToken
    .command("effect")
    .description("Placed-token ActiveEffect commands (protocol scene.token.effect.*)");

  registerBatchWriteCommands(sceneTokenEffect, {
    prefix: "scene.token.effect",
    noun: "effect",
    scope: "sceneToken"
  });
  addNameFilterOption(
    addPaginationOptions(
      bindProtocolCommand(sceneTokenEffect.command("list"), "scene.token.effect.list")
        .requiredOption("--scene-id <sceneId>", "Scene id")
        .requiredOption("--token-id <tokenId>", "Token id")
    )
  ).action(async function listSceneTokenEffects(options: ListSceneTokenEffectsOptions) {
    await executeRemoteCommand({
      commandName: "scene.token.effect.list",
      params: {
        sceneId: options.sceneId,
        tokenId: options.tokenId,
        ...nameFilterParams(options),
        ...paginationParams(options)
      },
      command: this,
      dependencies
    });
  });
  addPaginationOptions(
    bindProtocolCommand(sceneTokenEffect.command("applied"), "scene.token.effect.applied")
      .addHelpText("after", "\nResult key (--json): .result.effects[] (+ .result.actorLink, total/hasMore).")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id")
  ).action(async function listAppliedSceneTokenEffects(options: ListAppliedSceneTokenEffectsOptions) {
    await executeRemoteCommand({
      commandName: "scene.token.effect.applied",
      params: { sceneId: options.sceneId, tokenId: options.tokenId, ...paginationParams(options) },
      command: this,
      dependencies
    });
  });
  bindProtocolCommand(sceneTokenEffect.command("get"), "scene.token.effect.get")
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--token-id <tokenId>", "Token id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function getSceneTokenEffect(options: SceneTokenEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.effect.get",
        params: { sceneId: options.sceneId, tokenId: options.tokenId, effectId: options.effectId },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(sceneTokenEffect.command("create"), "scene.token.effect.create")
    )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id"),
    "create"
  )
    .option("--data-json <json>", "Effect payload as JSON object (merged last, overrides typed flags)")
    .action(async function createSceneTokenEffect(options: CreateSceneTokenEffectOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.effect.create",
        params: { sceneId: options.sceneId, tokenId: options.tokenId, ...createEffectCreateParams(options) },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    bindProtocolCommand(sceneTokenEffect.command("update"), "scene.token.effect.update")
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id")
      .requiredOption("--effect-id <effectId>", "Effect id"),
    "update"
  )
    .option("--patch-json <json>", "Effect patch as JSON object (merged last, overrides typed flags)")
    .action(async function updateSceneTokenEffect(options: UpdateSceneTokenEffectOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.effect.update",
        params: {
          sceneId: options.sceneId,
          tokenId: options.tokenId,
          effectId: options.effectId,
          patch: createEffectUpdatePatch(options)
        },
        command: this,
        dependencies
      });
    });
  addEffectFieldOptions(
    addIdempotencyKeyOption(
      bindProtocolCommand(sceneTokenEffect.command("clone"), "scene.token.effect.clone")
    )
      .requiredOption("--scene-id <sceneId>", "Scene id")
      .requiredOption("--token-id <tokenId>", "Token id")
      .requiredOption("--effect-id <effectId>", "Source effect id"),
    "clone"
  )
    .option("--patch-json <json>", "Effect override as JSON object (merged last, overrides typed flags)")
    .action(async function cloneSceneTokenEffect(options: CloneSceneTokenEffectOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.effect.clone",
        params: {
          sceneId: options.sceneId,
          tokenId: options.tokenId,
          effectId: options.effectId,
          ...createEffectClonePatch(options)
        },
        command: this,
        dependencies
      });
    });
  bindProtocolCommand(sceneTokenEffect.command("delete"), "scene.token.effect.delete")
    .addHelpText("after", DELETE_RESULT_KEY_HELP)
    .requiredOption("--scene-id <sceneId>", "Scene id")
    .requiredOption("--token-id <tokenId>", "Token id")
    .requiredOption("--effect-id <effectId>", "Effect id")
    .action(async function deleteSceneTokenEffect(options: SceneTokenEffectScopeOptions) {
      await executeRemoteCommand({
        commandName: "scene.token.effect.delete",
        params: { sceneId: options.sceneId, tokenId: options.tokenId, effectId: options.effectId },
        command: this,
        dependencies
      });
    });
}
