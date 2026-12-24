import { ERROR_CODES } from "../generated/protocol.js";
import {
  cloneEmbeddedEffect,
  createEmbeddedEffect,
  deleteEmbeddedEffect,
  getEmbeddedEffect,
  getEmbeddedEffectCollection,
  getEmbeddedEffectDocumentClass,
  prepareEmbeddedEffectCreateData,
  prepareEmbeddedEffectUpdateData,
  previewPreparedEmbeddedEffectCreate,
  updateEmbeddedEffect
} from "../lib/effects.js";
import { getActorItemById, getEmbeddedItem, getSceneTokenActor } from "../lib/embedded-items.js";
import { getActorById, getItemById } from "../lib/game-collections.js";
import {
  computeDocumentUpdateDiff,
  createEmbeddedMany,
  deleteEmbeddedMany,
  previewDocumentUpdate,
  updateEmbeddedMany
} from "../lib/world-docs.js";
import { executeBatchCreate, executeBatchDelete, executeBatchUpdate } from "../lib/batch-write.js";
import { createBridgeError } from "../lib/errors.js";
import { dryRunResponse, isDryRun } from "../lib/dry-run.js";
import {
  effectName,
  filterByName,
  paginate,
  serializeActiveEffect,
  serializeActiveEffectSummary,
  serializeAppliedEffectSummary
} from "../lib/serializers.js";

/**
 * @typedef {object} EffectParent
 * @property {any} parent
 * @property {Record<string, unknown>} scope
 * @property {Record<string, unknown>} [link]
 * @property {Record<string, unknown>} [writeNotes]
 * @property {Record<string, unknown>} [durability]
 */

/** @param {any} document */
const summarize = (document) => ({ name: document ? effectName(document) : null });

/** @param {{ prefix: string, resolve: (params: Record<string, any>) => EffectParent }} config */
function createEffectFamilyHandlers({ prefix, resolve }) {
  const createCommand = `${prefix}.create-many`;
  const updateCommand = `${prefix}.update-many`;
  const deleteCommand = `${prefix}.delete-many`;

  /**
   * @param {EffectParent} target
   * @param {Record<string, unknown>} body
   */
  const writeResult = ({ scope, link, writeNotes, durability }, body) => ({
    ...scope,
    ...link,
    ...writeNotes,
    ...durability,
    ...body
  });

  return {
    async [`${prefix}.list`](params) {
      const { parent, scope, link } = resolve(params);
      const effects = filterByName(Array.from(parent.effects ?? []), params.name);
      const { page, total, hasMore } = paginate(effects, params);
      return { ...scope, ...link, effects: page.map(serializeActiveEffectSummary), total, hasMore };
    },

    async [`${prefix}.get`](params) {
      const { parent, scope, link } = resolve(params);
      const effect = getEmbeddedEffect(parent, params.effectId, scope);
      return { ...scope, ...link, effect: serializeActiveEffect(effect) };
    },

    async [`${prefix}.create`](params) {
      const target = resolve(params);
      const effect = await createEmbeddedEffect(target.parent, params.data, { dryRun: isDryRun(params) });
      const result = writeResult(target, { effect: serializeActiveEffect(effect) });
      return isDryRun(params) ? dryRunResponse(result) : result;
    },

    async [`${prefix}.update`](params) {
      const target = resolve(params);
      const effect = await updateEmbeddedEffect(target.parent, params.effectId, params.patch, target.scope, {
        dryRun: isDryRun(params)
      });
      const result = writeResult(target, { effect: serializeActiveEffect(effect) });
      return isDryRun(params) ? dryRunResponse(result) : result;
    },

    async [`${prefix}.clone`](params) {
      const target = resolve(params);
      const clone = await cloneEmbeddedEffect(target.parent, params.effectId, params.patch, target.scope, {
        dryRun: isDryRun(params)
      });
      const result = writeResult(target, { effect: serializeActiveEffect(clone) });
      return isDryRun(params) ? dryRunResponse(result) : result;
    },

    async [`${prefix}.delete`](params) {
      const { parent, scope, link, writeNotes } = resolve(params);
      await deleteEmbeddedEffect(parent, params.effectId, scope, { dryRun: isDryRun(params) });
      const result = { ...scope, ...link, ...writeNotes, id: params.effectId, deleted: !isDryRun(params) };
      return isDryRun(params) ? dryRunResponse(result) : result;
    },

    async [createCommand](params) {
      const target = resolve(params);
      const { parent } = target;
      const collection = getEmbeddedEffectCollection(parent);
      const result = await executeBatchCreate({
        command: createCommand,
        items: params.data,
        dryRun: isDryRun(params),
        prepare: (data) => prepareEmbeddedEffectCreateData(parent, data),
        preview: (preparedCopy) => previewPreparedEmbeddedEffectCreate(parent, preparedCopy),
        isIdTaken: (id) => Boolean(collection?.get?.(id)),
        create: (payloads) => createEmbeddedMany(parent, "ActiveEffect", payloads),
        readBack: (id) => collection?.get?.(id) ?? null,
        summarize
      });
      return writeResult(target, result);
    },

    async [updateCommand](params) {
      const target = resolve(params);
      const { parent, scope } = target;
      const collection = getEmbeddedEffectCollection(parent);
      const result = await executeBatchUpdate({
        command: updateCommand,
        patches: params.patches,
        dryRun: isDryRun(params),
        resolve: (id, index) => {
          const document = collection?.get?.(id) ?? null;
          if (!document) {
            throw createBridgeError(
              ERROR_CODES.EFFECT_NOT_FOUND,
              `${updateCommand} element ${index} names effect ${id}, which was not found on the target parent; use ${prefix}.list to find valid ids. Nothing was written.`,
              { ...scope, effectId: id, index }
            );
          }
          return document;
        },
        prepare: (patch) => prepareEmbeddedEffectUpdateData(parent, patch),
        documentClass: getEmbeddedEffectDocumentClass(parent),
        diff: computeDocumentUpdateDiff,
        mergePreview: previewDocumentUpdate,
        update: (entries) => updateEmbeddedMany(parent, "ActiveEffect", entries),
        summarize
      });
      return writeResult(target, result);
    },

    async [deleteCommand](params) {
      const target = resolve(params);
      const { parent } = target;
      const collection = getEmbeddedEffectCollection(parent);
      const result = await executeBatchDelete({
        command: deleteCommand,
        ids: params.ids,
        dryRun: isDryRun(params),
        resolve: (id) => collection?.get?.(id) ?? null,
        remove: (ids) => deleteEmbeddedMany(parent, "ActiveEffect", ids),
        exists: (id) => Boolean(collection?.get?.(id))
      });
      return writeResult(target, result);
    }
  };
}

/** @param {{ prefix: string, resolve: (params: Record<string, any>) => EffectParent }} config */
function createAppliedEffectHandler({ prefix, resolve }) {
  return {
    async [`${prefix}.applied`](params) {
      const { parent: actor, scope, link } = resolve(params);
      const all = Array.from(actor.allApplicableEffects?.() ?? actor.appliedEffects ?? actor.effects ?? []);
      const { page, total, hasMore } = paginate(all, params);
      return { ...scope, ...link, effects: page.map(serializeAppliedEffectSummary), total, hasMore };
    }
  };
}

function tokenItemEffectDurability(actorLink) {
  if (actorLink) {
    return { nonDurable: false };
  }
  return {
    nonDurable: true,
    warning:
      "Item-parented ActiveEffects on an unlinked token are NOT durable: they are dropped by any later mutation of the shared world actor (a Foundry ActorDelta limitation) — use scene.token.effect.* for durable token-local effects, or a linked token."
  };
}

const ACTOR_EFFECTS = {
  prefix: "actor.effect",
  resolve: (/** @type {Record<string, any>} */ { actorId }) => ({
    parent: getActorById(actorId),
    scope: { actorId }
  })
};

const ITEM_EFFECTS = {
  prefix: "item.effect",
  resolve: (/** @type {Record<string, any>} */ { itemId }) => ({
    parent: getItemById(itemId),
    scope: { itemId }
  })
};

const ACTOR_ITEM_EFFECTS = {
  prefix: "actor.item.effect",
  resolve: (/** @type {Record<string, any>} */ { actorId, itemId }) => ({
    parent: getActorItemById(actorId, itemId),
    scope: { actorId, itemId }
  })
};

const SCENE_TOKEN_EFFECTS = {
  prefix: "scene.token.effect",
  resolve: (/** @type {Record<string, any>} */ { sceneId, tokenId }) => {
    const { actor, actorLink } = getSceneTokenActor(sceneId, tokenId);
    return {
      parent: actor,
      scope: { sceneId, tokenId },
      link: { actorLink },
      writeNotes: { mutatesWorldActor: actorLink }
    };
  }
};

const SCENE_TOKEN_ITEM_EFFECTS = {
  prefix: "scene.token.item.effect",
  resolve: (/** @type {Record<string, any>} */ { sceneId, tokenId, itemId }) => {
    const { actor, actorLink } = getSceneTokenActor(sceneId, tokenId);
    return {
      parent: getEmbeddedItem(actor, itemId, { sceneId, tokenId }),
      scope: { sceneId, tokenId, itemId },
      link: { actorLink },
      writeNotes: { mutatesWorldActor: actorLink },
      durability: tokenItemEffectDurability(actorLink)
    };
  }
};

export function createEffectHandlers() {
  return {
    ...createEffectFamilyHandlers(ACTOR_EFFECTS),
    ...createAppliedEffectHandler(ACTOR_EFFECTS),
    ...createEffectFamilyHandlers(ITEM_EFFECTS),
    ...createEffectFamilyHandlers(ACTOR_ITEM_EFFECTS),
    ...createEffectFamilyHandlers(SCENE_TOKEN_EFFECTS),
    ...createAppliedEffectHandler(SCENE_TOKEN_EFFECTS),
    ...createEffectFamilyHandlers(SCENE_TOKEN_ITEM_EFFECTS)
  };
}
