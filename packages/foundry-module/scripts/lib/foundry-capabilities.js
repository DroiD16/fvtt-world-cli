/** @returns {number | null} */
export function getFoundryGeneration() {
  const generation = globalThis.game?.release?.generation;
  return typeof generation === "number" ? generation : null;
}

export function hasSceneLevels() {
  const generation = getFoundryGeneration();
  return generation !== null && generation >= 14;
}

export function hasMacroApproval() {
  return (
    typeof globalThis.CONST?.MACRO_APPROVAL_REQUIRED === "string" &&
    globalThis.game?.macros?.documentClass?.schema?.has?.("approver") === true
  );
}
