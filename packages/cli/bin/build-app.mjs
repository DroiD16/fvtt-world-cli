import { build } from "esbuild";

await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22.12",
  tsconfigRaw: { compilerOptions: {} },
  external: ["commander", "pino", "tsx", "ws"],
  outfile: "dist/index.js"
});
