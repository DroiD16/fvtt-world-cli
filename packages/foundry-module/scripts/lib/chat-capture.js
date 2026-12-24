/**
 * @typedef {object} ChatCapture
 * @property {boolean} available
 * @property {() => string[]} stop
 */

/**
 * @param {any} message
 * @param {string} scope
 * @param {string} key
 * @returns {any}
 */
function readFlag(message, scope, key) {
  if (typeof message?.getFlag === "function") {
    return message.getFlag(scope, key) ?? null;
  }
  return message?.flags?.[scope]?.[key] ?? null;
}

/** @returns {(createdByUserId?: string) => boolean} */
function currentUserFilter() {
  const userId = globalThis.game?.user?.id ?? null;
  return (createdByUserId) => !userId || !createdByUserId || createdByUserId === userId;
}

/**
 * @param {(message: any, createdByUserId?: string) => boolean} matches
 * @returns {ChatCapture}
 */
function startChatCapture(matches) {
  const hooks = globalThis.Hooks;
  if (!hooks || typeof hooks.on !== "function" || typeof hooks.off !== "function") {
    return { available: false, stop: () => [] };
  }

  /** @type {Set<string>} */
  const ids = new Set();
  const handler = (message, _options, createdByUserId) => {
    if (!matches(message, createdByUserId)) return;
    const id = message?.id ?? message?._id ?? null;
    if (typeof id === "string" && id !== "") ids.add(id);
  };

  hooks.on("createChatMessage", handler);
  let stopped = false;
  return {
    available: true,
    stop() {
      if (!stopped) {
        stopped = true;
        hooks.off("createChatMessage", handler);
      }
      return [...ids];
    }
  };
}

/**
 * @param {string} tableId
 * @returns {ChatCapture}
 */
export function startRollTableChatCapture(tableId) {
  const isOwn = currentUserFilter();
  return startChatCapture(
    (message, createdByUserId) => isOwn(createdByUserId) && readFlag(message, "core", "RollTable") === tableId
  );
}

export const BRIDGE_FLAG_SCOPE = "fvtt-world-cli";

/** @returns {string} */
export function newBridgeCorrelationId() {
  const uuid = globalThis.crypto?.randomUUID;
  if (typeof uuid === "function") return globalThis.crypto.randomUUID();
  return `corr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * @param {string} correlationId
 * @returns {ChatCapture}
 */
export function startCombatInitiativeChatCapture(correlationId) {
  return startChatCapture(
    (message) => readFlag(message, BRIDGE_FLAG_SCOPE, "correlationId") === correlationId
  );
}

/**
 * A macro writes no bridge flag on the messages it creates, so the only correlation available is the
 * window of the awaited call and the authoring user.
 * @returns {ChatCapture}
 */
export function startAuthoredChatCapture() {
  const isOwn = currentUserFilter();
  return startChatCapture((_message, createdByUserId) => isOwn(createdByUserId));
}

/**
 * @param {object} options
 * @param {number} options.expectedCount
 * @param {string[]} options.ids
 * @returns {string[]}
 */
export function selectReportedChatIds({ expectedCount, ids }) {
  return ids.length > expectedCount ? [] : [...ids];
}

/**
 * @param {object} options
 * @param {boolean} options.requested
 * @param {boolean} options.available
 * @param {number} options.expectedCount
 * @param {string[]} options.ids
 * @returns {"captured"|"partial"|"not-created"|"not-requested"|"unknown"}
 */
export function deriveChatCaptureStatus({ requested, available, expectedCount, ids }) {
  if (!requested) return "not-requested";

  if (!available) return "unknown";
  if (ids.length >= expectedCount) {
    return "captured";
  }
  return ids.length > 0 ? "partial" : "not-created";
}
