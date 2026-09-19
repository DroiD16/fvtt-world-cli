import { build } from "esbuild";

await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  tsconfigRaw: { compilerOptions: {} },
  external: ["commander", "pino", "tsx", "ws"],
  outfile: "dist/index.js"
});
