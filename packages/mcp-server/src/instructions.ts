import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const WORKFLOW_SECTIONS = [
  "discovery",
  "targets",
  "preview",
  "execute",
  "verify",
  "errors",
  "approval",
  "bulk",
  "files",
  "large-results"
] as const;

function readWorkflow() {
  const directory = dirname(fileURLToPath(import.meta.url));
  for (const path of [
    resolve(directory, "../docs/agent-workflow.md"),
    resolve(directory, "../../../docs/agent-workflow.md")
  ]) {
    try {
      return readFileSync(path, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  throw new Error("Packaged agent-workflow.md is missing");
}

export function loadWorkflowGuide(section?: string) {
  if (!section) return { sections: [...WORKFLOW_SECTIONS] };
  const text = readWorkflow();
  const heading = `## ${section}\n`;
  const start = text.indexOf(heading);
  if (!WORKFLOW_SECTIONS.some((name) => name === section) || start === -1) {
    return {
      sections: [...WORKFLOW_SECTIONS],
      section,
      text: "Unknown workflow section. Choose a listed section."
    };
  }
  const end = text.indexOf("\n## ", start + heading.length);
  return { section, text: text.slice(start + heading.length, end === -1 ? undefined : end).trim() };
}

export function createInstructions(allowedDirectories: string[]) {
  return [
    'Check bridge_status; confirm the world, GM, and target ids. Find commands with command_list (search with {"query":"move file"}) and read command_describe before unfamiliar commands. Read targets, make the smallest patch, preview supported writes, and verify with fresh reads. A denied command is unavailable; never seek a bypass. approval_pending is not a final outcome: continue with approval_await and the original id. Never resend a write with an unknown outcome or whose wait ended. Read workflow_guide sections as needed.',
    "Use command_read only for read-only commands; command_write covers mutations, actions, and other effects. Branch on structured error codes. Repeat userGuidance to the user verbatim. Pairing approval belongs to the human; use pairing_open only to open their page and never operate it.",
    "Large results use resultId and result_fetch with JSON Pointer and bounded UTF-8 fragments. Cache loss never justifies repeating a mutation. A file download completes with its local save; its context cannot be resumed after an MCP restart. Call bridge_stop only on an explicit user request.",
    allowedDirectories.length
      ? "Local file tools are available. Inspect allowed roots with bridge_status and local_file_list, then choose the exact path. Read workflow_guide(files) before file work."
      : "Local file tools are unavailable. Configure allowed directories with --allow-dir or the fileSourceDirectories config key and restart this MCP connection for local file access."
  ].join("\n\n");
}
