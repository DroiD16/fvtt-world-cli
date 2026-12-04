import { renderProvenanceLines, renderOwnershipLines } from "./common.js";
import { renderOmissionLines } from "./settings.js";

const CHAT_CAPTURE_NOTES: Record<string, string> = {
  captured: "captured (every message the macro created while the bridge waited)",
  partial: "partial (fewer messages than this macro was expected to create)",
  "not-created": "not-created (the macro created no chat message while the bridge waited)",
  unknown: "unknown (the macro may have created messages this call could not observe)"
};

export function renderMacroExecuteResult(result: any) {
  if (result?.dryRun) {
    return [
      `[dry-run] would execute macro ${result?.macroId}`,
      `type: ${result?.type ?? "(unknown)"}`,
      `canExecute: ${Boolean(result?.canExecute)}`,
      `command length: ${result?.commandLength ?? 0} characters`
    ].join("\n");
  }
  const lines = [
    `Executed macro ${result?.macroId}`,
    `type: ${result?.type ?? "(unknown)"}`,
    `returned: ${JSON.stringify(result?.returned ?? null, null, 2)}`
  ];
  lines.push(
    ...renderOmissionLines("returned", result?.returnedOmissions, result?.returnedOmissionsTruncated)
  );
  if (result?.returnedOmitted) {
    lines.push(`returned omitted: ${result.returnedOmitted.code} — ${result.returnedOmitted.message}`);
  }
  lines.push(
    `chat messages: ${(result?.chatMessageIds ?? []).join(", ") || "(none)"}`,
    `chat capture: ${CHAT_CAPTURE_NOTES[result?.chatCapture] ?? CHAT_CAPTURE_NOTES.unknown}`,
    "note: a macro that catches its own errors still returns null, so verify the effect with reads"
  );
  return lines.join("\n");
}

function derivedApproval(macro: any) {
  return macro?.foundryApproved === null || macro?.foundryApproved === undefined
    ? ""
    : String(macro.foundryApproved);
}

export function renderMacroSummaryLine(macro: any) {
  return [
    macro?.id,
    macro?.name,
    macro?.type ?? "",
    macro?.scope ?? "",
    `approver=${macro?.approver ?? ""}`,
    `foundryApproved(derived)=${derivedApproval(macro)}`
  ].join("\t");
}

export function renderMacroDetails(macro: any) {
  const lines = [
    `id: ${macro?.id}`,
    `name: ${macro?.name}`,
    `type: ${macro?.type ?? ""}`,
    `scope: ${macro?.scope ?? ""}`,
    `author: ${macro?.author ?? ""}`,
    `approver: ${macro?.approver ?? ""}`,
    `foundryApproved (derived): ${derivedApproval(macro)}`,
    `img: ${macro?.img ?? ""}`,
    `folder: ${macro?.folder ?? ""}`,
    `flags: ${JSON.stringify(macro?.flags ?? {}, null, 2)}`,
    `command: ${macro?.command ?? ""}`
  ];
  lines.push(...renderProvenanceLines(macro));

  if (macro && Object.hasOwn(macro, "ownership")) {
    lines.push(...renderOwnershipLines(macro.ownership));
  }
  return lines.join("\n");
}

export function renderMacroApproveResult(result: any) {
  const id = result?.macro?.id ?? "";
  const headline = result?.dryRun
    ? result?.changed
      ? `[dry-run] would set this GM user as Foundry's approver of macro ${id}`
      : `[dry-run] Foundry already counts macro ${id} as approved; nothing would be written`
    : result?.changed
      ? `Set this GM user as Foundry's approver of macro ${id}`
      : `Foundry already counts macro ${id} as approved; nothing was written`;
  return [headline, renderMacroDetails(result?.macro)].join("\n");
}
