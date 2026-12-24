import { ERROR_CODES } from "../generated/protocol.js";
import { createBridgeError } from "./errors.js";

/** @typedef {{ found: boolean, type: string | null, command: string | null }} MacroContent */
/** @typedef {{ name: string | null, author: string | null, authorName: string | null, authorRole: number | null }} MacroAuthorship */
/** @typedef {MacroContent & { macroId: string | null }} MacroApprovalBinding */
/** @typedef {MacroApprovalBinding & MacroAuthorship} MacroReviewBinding */
/** @typedef {{ macros: MacroReviewBinding[] }} MacroReviewManyBinding */

/**
 * @param {unknown} macroId
 * @returns {any}
 */
function readMacro(macroId) {
  if (typeof macroId !== "string") {
    return null;
  }

  try {
    return globalThis.game?.macros?.get?.(macroId) ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {any} macro
 * @returns {MacroContent}
 */
function readMacroContent(macro) {
  if (macro === null) {
    return { found: false, type: null, command: null };
  }

  return {
    found: true,
    type: typeof macro.type === "string" ? macro.type : null,
    command: typeof macro.command === "string" ? macro.command : null
  };
}

/**
 * @param {any} macro
 * @returns {MacroAuthorship}
 */
function readMacroAuthorship(macro) {
  const stored = macro?._source?.author ?? macro?.author?.id ?? macro?.author ?? null;
  const author = typeof stored === "string" ? stored : null;
  /** @type {{name?: string, role?: number} | null} */
  let user = null;
  try {
    user = author === null ? null : (globalThis.game?.users?.get?.(author) ?? null);
  } catch {
    user = null;
  }

  return {
    name: typeof macro?.name === "string" ? macro.name : null,
    author,
    authorName: typeof user?.name === "string" ? user.name : null,
    authorRole: typeof user?.role === "number" ? user.role : null
  };
}

/**
 * @param {unknown} macroId
 * @returns {MacroReviewBinding}
 */
function captureMacroReview(macroId) {
  const macro = readMacro(macroId);
  return {
    macroId: typeof macroId === "string" ? macroId : null,
    ...readMacroContent(macro),
    ...readMacroAuthorship(macro)
  };
}

/**
 * @param {MacroContent} binding
 * @param {MacroContent} current
 * @returns {string[]}
 */
function macroContentDrift(binding, current) {
  if (current.found !== binding.found) return ["existence"];
  const drifted = [];
  if (current.type !== binding.type) drifted.push("type");
  if (current.command !== binding.command) drifted.push("body");
  return drifted;
}

/**
 * @param {MacroReviewBinding | undefined} binding
 * @param {unknown} requested
 * @returns {string[]}
 */
function macroReviewDrift(binding, requested) {
  const macroId = typeof requested === "string" ? requested : null;
  if (!binding || binding.macroId !== macroId) return ["identity"];
  const macro = readMacro(macroId);
  const drifted = macroContentDrift(binding, readMacroContent(macro));
  if (macro !== null && readMacroAuthorship(macro).author !== binding.author) drifted.push("author");
  return drifted;
}

/**
 * @param {object} args
 * @param {string} args.command
 * @param {string} args.untouched
 * @param {string | null} args.macroId
 * @param {unknown} args.requestedMacroId
 * @param {string[]} args.drifted
 * @param {Record<string, unknown>} [args.coordinates]
 */
function createMacroDriftError({ command, untouched, macroId, requestedMacroId, drifted, coordinates = {} }) {
  return createBridgeError(
    ERROR_CODES.APPROVAL_STALE,
    `Macro ${macroId} is no longer the macro the GM approved: its ${drifted.join(", ")} changed between ` +
      `the moment the approval request captured the macro for display and the moment the GM allowed it. ` +
      `An approval covers exactly the content captured for the GM's window, so the allowed ${command} was refused and ` +
      `${untouched}. This refusal is terminal for this invocation and is not retried by the bridge: ` +
      `read the macro with macro.get to see what it holds now, then re-send ${command} to request a ` +
      `fresh approval of the current content`,
    {
      macroId,
      requestedMacroId: typeof requestedMacroId === "string" ? requestedMacroId : null,
      drifted,
      ...coordinates
    }
  );
}

const BINDING_DEFINITIONS = Object.freeze({
  "macro.execute": {
    /** @param {any} params */
    capture(params) {
      const macroId = typeof params?.macroId === "string" ? params.macroId : null;
      return { macroId, ...readMacroContent(readMacro(macroId)) };
    },

    /**
     * @param {any} params
     * @param {MacroApprovalBinding} binding
     */
    assertFresh(params, binding) {
      const macroId = typeof params?.macroId === "string" ? params.macroId : null;
      const drifted =
        binding.macroId !== macroId
          ? ["identity"]
          : macroContentDrift(binding, readMacroContent(readMacro(macroId)));
      if (drifted.length === 0) {
        return;
      }

      throw createMacroDriftError({
        command: "macro.execute",
        untouched: "NOTHING was executed",
        macroId: binding.macroId,
        requestedMacroId: macroId,
        drifted
      });
    }
  },

  "macro.approve": {
    /** @param {any} params */
    capture(params) {
      return captureMacroReview(params?.macroId);
    },

    /**
     * @param {any} params
     * @param {MacroReviewBinding} binding
     */
    assertFresh(params, binding) {
      const drifted = macroReviewDrift(binding, params?.macroId);
      if (drifted.length === 0) {
        return;
      }

      throw createMacroDriftError({
        command: "macro.approve",
        untouched: "NOTHING was written",
        macroId: binding.macroId,
        requestedMacroId: params?.macroId,
        drifted
      });
    }
  },

  "macro.approve-many": {
    /** @param {any} params */
    capture(params) {
      const ids = Array.isArray(params?.ids) ? params.ids : [];
      return { macros: ids.map((/** @type {unknown} */ id) => captureMacroReview(id)) };
    },

    /**
     * @param {any} params
     * @param {MacroReviewManyBinding} binding
     */
    assertFresh(params, binding) {
      const ids = Array.isArray(params?.ids) ? params.ids : [];
      const captured = Array.isArray(binding.macros) ? binding.macros : [];
      for (let index = 0; index < Math.max(ids.length, captured.length); index += 1) {
        const drifted = macroReviewDrift(captured[index], ids[index]);
        if (drifted.length === 0) {
          continue;
        }

        throw createMacroDriftError({
          command: "macro.approve-many",
          untouched: "NOTHING was written, for any macro of the call",
          macroId: captured[index]?.macroId ?? null,
          requestedMacroId: ids[index],
          drifted,
          coordinates: { index }
        });
      }
    }
  }
});

/**
 * @param {string} command
 * @param {unknown} params
 * @returns {unknown}
 */
export function captureApprovalBinding(command, params) {
  const definition = Object.hasOwn(BINDING_DEFINITIONS, command)
    ? BINDING_DEFINITIONS[/** @type {keyof typeof BINDING_DEFINITIONS} */ (command)]
    : null;
  return definition === null ? null : definition.capture(params);
}

/**
 * @param {string} command
 * @param {unknown} params
 * @param {unknown} binding
 */
export function assertApprovalBindingFresh(command, params, binding) {
  const definition = Object.hasOwn(BINDING_DEFINITIONS, command)
    ? BINDING_DEFINITIONS[/** @type {keyof typeof BINDING_DEFINITIONS} */ (command)]
    : null;
  if (definition === null) {
    return;
  }

  if (binding === null || typeof binding !== "object") {
    throw createBridgeError(
      ERROR_CODES.APPROVAL_STALE,
      `Command ${command} was allowed, but the bridge holds no record of the content the GM was shown for ` +
        `this approval, so it cannot prove the decision covers the current state. The allowed execution was ` +
        `refused and NOTHING was executed. Re-send the command to request a fresh approval`,
      { command }
    );
  }

  definition.assertFresh(params, /** @type {any} */ (binding));
}
