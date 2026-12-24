import { ERROR_CODES } from "../generated/protocol.js";
import {
  cloneEmbeddedItem,
  createEmbeddedItem,
  deleteEmbeddedItem,
  getEmbeddedItem,
  getSceneTokenActor,
  importActorItemFromCompendium,
  prepareEmbeddedItemCreateData,
  prepareEmbeddedItemUpdateData,
  previewPreparedEmbeddedItemCreate,
  updateEmbeddedItem
} from "../lib/embedded-items.js";
import { getActorById } from "../lib/game-collections.js";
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
  filterByName,
  paginate,
  serializeItem,
  serializeItemSummary,
  worldDocumentName
} from "../lib/serializers.js";

/**
 * @typedef {object} ItemOwner
 * @property {any} actor
 * @property {Record<string, unknown>} scope
 * @property {Record<string, unknown>} [link]
 * @property {Record<string, unknown>} [writeNotes]
 */

/** @param {any} document */
const summarizeItem = (document) => ({ name: document ? worldDocumentName(document) : null });

/** @param {{ prefix: string, resolve: (params: Record<string, any>) => ItemOwner }} config */
function createItemFamilyHandlers({ prefix, resolve }) {
  /**
   * @param {ItemOwner} target
   * @param {Record<string, any>} params
   * @param {Record<string, unknown>} body
   */
  const writeResult = ({ scope, link, writeNotes }, params, body) => {
    const result = { ...scope, ...link, ...writeNotes, ...body };
    return isDryRun(params) ? dryRunResponse(result) : result;
  };

  return {
    async [`${prefix}.list`](params) {
      const { actor, scope, link } = resolve(params);
      const items = filterByName(Array.from(actor.items ?? []), params.name);
      const { page, total, hasMore } = paginate(items, params);
      return {
        ...scope,
        ...link,
        items: page.map((item) => serializeItemSummary(item, { include: params.include })),
        total,
        hasMore
      };
    },

    async [`${prefix}.get`](params) {
      const { actor, scope, link } = resolve(params);
      const item = getEmbeddedItem(actor, params.itemId, scope);
      return { ...scope, ...link, item: serializeItem(item, { include: params.include }) };
    },

    async [`${prefix}.create`](params) {
      const owner = resolve(params);
      const item = await createEmbeddedItem(owner.actor, params.data, { dryRun: isDryRun(params) });
      return writeResult(owner, params, { item: serializeItem(item, { include: params.include }) });
    },

    async [`${prefix}.update`](params) {
      const owner = resolve(params);
      const item = await updateEmbeddedItem(owner.actor, params.itemId, params.patch, owner.scope, {
        dryRun: isDryRun(params)
      });
      return writeResult(owner, params, { item: serializeItem(item, { include: params.include }) });
    },

    async [`${prefix}.clone`](params) {
      const owner = resolve(params);
      const clone = await cloneEmbeddedItem(owner.actor, params.itemId, params.patch, owner.scope, {
        dryRun: isDryRun(params)
      });
      return writeResult(owner, params, { item: serializeItem(clone) });
    },

    async [`${prefix}.delete`](params) {
      const owner = resolve(params);
      await deleteEmbeddedItem(owner.actor, params.itemId, owner.scope, { dryRun: isDryRun(params) });
      return writeResult(owner, params, { id: params.itemId, deleted: !isDryRun(params) });
    }
  };
}

const ACTOR_ITEMS = {
  prefix: "actor.item",
  resolve: (/** @type {Record<string, any>} */ { actorId }) => ({
    actor: getActorById(actorId),
    scope: { actorId }
  })
};

const SCENE_TOKEN_ITEMS = {
  prefix: "scene.token.item",
  resolve: (/** @type {Record<string, any>} */ { sceneId, tokenId }) => {
    const { actor, actorLink } = getSceneTokenActor(sceneId, tokenId);
    return {
      actor,
      scope: { sceneId, tokenId },
      link: { actorLink },
      writeNotes: { mutatesWorldActor: actorLink }
    };
  }
};

export function createEmbeddedItemHandlers() {
  return {
    ...createItemFamilyHandlers(ACTOR_ITEMS),
    ...createItemFamilyHandlers(SCENE_TOKEN_ITEMS),

    async "actor.item.import-from-compendium"(params) {
      const item = await importActorItemFromCompendium(
        getActorById(params.actorId),
        params.pack,
        params.entryId,
        params.patch,
        { dryRun: isDryRun(params) }
      );
      const result = { actorId: params.actorId, item: serializeItem(item, { include: params.include }) };
      return isDryRun(params) ? dryRunResponse(result) : result;
    },

    async "actor.item.create-many"(params) {
      const command = "actor.item.create-many";
      const actor = getActorById(params.actorId);
      const result = await executeBatchCreate({
        command,
        items: params.data,
        dryRun: isDryRun(params),
        prepare: prepareEmbeddedItemCreateData,
        preview: (preparedCopy) => previewPreparedEmbeddedItemCreate(actor, preparedCopy),
        isIdTaken: (id) => Boolean(actor.items?.get?.(id)),
        create: (payloads) => createEmbeddedMany(actor, "Item", payloads),
        readBack: (id) => actor.items?.get?.(id) ?? null,
        summarize: summarizeItem
      });
      return { actorId: params.actorId, ...result };
    },

    async "actor.item.update-many"(params) {
      const command = "actor.item.update-many";
      const actor = getActorById(params.actorId);
      const result = await executeBatchUpdate({
        command,
        patches: params.patches,
        dryRun: isDryRun(params),
        resolve: (id, index) => {
          const item = actor.items?.get?.(id) ?? null;
          if (!item) {
            throw createBridgeError(
              ERROR_CODES.ITEM_NOT_FOUND,
              `${command} element ${index} names item ${id}, which was not found on actor ${params.actorId}; use actor.item.list to find valid ids. Nothing was written.`,
              { actorId: params.actorId, itemId: id, index }
            );
          }
          return item;
        },
        prepare: prepareEmbeddedItemUpdateData,
        diff: computeDocumentUpdateDiff,
        mergePreview: previewDocumentUpdate,
        update: (entries) => updateEmbeddedMany(actor, "Item", entries),
        summarize: summarizeItem
      });
      return { actorId: params.actorId, ...result };
    },

    async "actor.item.delete-many"(params) {
      const actor = getActorById(params.actorId);
      const result = await executeBatchDelete({
        command: "actor.item.delete-many",
        ids: params.ids,
        dryRun: isDryRun(params),
        resolve: (id) => actor.items?.get?.(id) ?? null,
        remove: (ids) => deleteEmbeddedMany(actor, "Item", ids),
        exists: (id) => Boolean(actor.items?.get?.(id))
      });
      return { actorId: params.actorId, ...result };
    }
  };
}
