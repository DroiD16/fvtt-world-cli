import { cpSync, mkdirSync, writeFileSync } from "node:fs";

import { build } from "esbuild";

const result = await build({
  entryPoints: ["src/index.ts", "src/stdio.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  tsconfigRaw: { compilerOptions: {} },
  alias: { "fvtt-world-cli/lib": "../cli/src/lib.ts" },
  external: ["pino", "ws"],
  metafile: true,
  outdir: "dist"
});
const commanderInputs = Object.keys(result.metafile.inputs).filter((input) =>
  /[/\\]commander[/\\]/.test(input)
);
if (commanderInputs.length > 0) {
  throw new Error(`MCP must not load Commander: ${commanderInputs.join(", ")}`);
}
writeFileSync("dist/build.meta.json", JSON.stringify(result.metafile, null, 2));
mkdirSync("dist/docs", { recursive: true });
cpSync("../../docs/agent-workflow.md", "dist/docs/agent-workflow.md");
