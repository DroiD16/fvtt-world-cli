import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageDirectory = join(repositoryRoot, "packages", "mcp-server");
const distDirectory = join(repositoryRoot, "dist");
const bundleDirectory = join(distDirectory, "mcpb");
const archivePath = join(distDirectory, "fvtt-world-cli.mcpb");
const packer = join(repositoryRoot, "node_modules", "@anthropic-ai", "mcpb", "dist", "cli", "cli.js");

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const { version } = JSON.parse(readFileSync(join(packageDirectory, "package.json"), "utf8"));
const template = JSON.parse(readFileSync(join(packageDirectory, "mcpb", "manifest.template.json"), "utf8"));

const zodVersion = (path) =>
  JSON.parse(
    readFileSync(
      join(
        path.slice(0, path.lastIndexOf(`node_modules${sep}zod${sep}`)),
        "node_modules",
        "zod",
        "package.json"
      ),
      "utf8"
    )
  ).version;
const sharedZod = {
  name: "shared-zod",
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /^zod(\/|$)/ }, async (args) => {
      if (
        args.pluginData === sharedZod ||
        !/[/\\]node_modules[/\\]@modelcontextprotocol[/\\]/.test(args.importer)
      )
        return undefined;
      const options = { kind: args.kind, pluginData: sharedZod };
      const own = await pluginBuild.resolve(args.path, { ...options, resolveDir: args.resolveDir });
      const shared = await pluginBuild.resolve(args.path, { ...options, resolveDir: packageDirectory });
      if (zodVersion(own.path) !== zodVersion(shared.path))
        return {
          errors: [
            {
              text: `${args.importer} resolves zod ${zodVersion(own.path)}, but packages/mcp-server pins ${zodVersion(shared.path)}; align the pin so the bundle carries one zod copy`
            }
          ]
        };
      return shared;
    });
  }
};

rmSync(bundleDirectory, { recursive: true, force: true });
rmSync(archivePath, { force: true });

const result = await build({
  entryPoints: [join(packageDirectory, "src", "mcpb-entry.ts")],
  outfile: join(bundleDirectory, "server", "index.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  tsconfigRaw: { compilerOptions: {} },
  conditions: ["fvtt-source"],
  define: {
    FVTT_WORLD_CLI_MCPB_ENTRY: "true",
    "process.env.WS_NO_BUFFER_UTIL": '"1"',
    "process.env.WS_NO_UTF_8_VALIDATE": '"1"'
  },
  banner: {
    js: 'import { createRequire as __fvttCreateRequire } from "node:module";\nconst require = __fvttCreateRequire(import.meta.url);'
  },
  plugins: [sharedZod],
  metafile: true,
  logLevel: "warning"
});

const commanderInputs = Object.keys(result.metafile.inputs).filter((input) =>
  /[/\\]commander[/\\]/.test(input)
);
if (commanderInputs.length > 0) {
  fail(`The MCPB bundle must not load Commander: ${commanderInputs.join(", ")}`);
}
const unbundled = [
  ...new Set(
    Object.values(result.metafile.outputs).flatMap((output) => output.imports.map((entry) => entry.path))
  )
].filter((path) => !path.startsWith("node:") && !builtinModules.includes(path));
if (unbundled.length > 0) {
  fail(`The MCPB bundle imports modules it does not contain: ${unbundled.join(", ")}`);
}
writeFileSync(join(distDirectory, "mcpb.meta.json"), JSON.stringify(result.metafile, null, 2));

mkdirSync(join(bundleDirectory, "server", "docs"), { recursive: true });
cpSync(
  join(repositoryRoot, "docs", "agent-workflow.md"),
  join(bundleDirectory, "server", "docs", "agent-workflow.md")
);
copyFileSync(join(repositoryRoot, "LICENSE"), join(bundleDirectory, "LICENSE"));
writeFileSync(
  join(bundleDirectory, "package.json"),
  `${JSON.stringify({ name: "fvtt-world-cli", version, private: true, type: "module" }, null, 2)}\n`
);
writeFileSync(
  join(bundleDirectory, "manifest.json"),
  `${JSON.stringify({ ...template, version }, null, 2)}\n`
);

execFileSync(process.execPath, [packer, "pack", bundleDirectory, archivePath], { stdio: "inherit" });
console.log(`MCPB ${version} written to ${archivePath}`);
