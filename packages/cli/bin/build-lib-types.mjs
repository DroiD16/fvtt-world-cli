import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repositoryRoot = resolve(packageDirectory, "../..");
const typesDirectory = join(packageDirectory, "dist", "types");
const protocolEntry = join(typesDirectory, "packages", "protocol", "src", "index.d.ts");
const libEntry = join(typesDirectory, "packages", "cli", "src", "lib.d.ts");

rmSync(typesDirectory, { recursive: true, force: true });
const tsc = spawnSync(
  process.execPath,
  [
    join(repositoryRoot, "node_modules", "typescript", "bin", "tsc"),
    "--project",
    join(packageDirectory, "tsconfig.lib.json")
  ],
  { stdio: "inherit" }
);
if (tsc.status !== 0) process.exit(tsc.status ?? 1);

function walk(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? walk(path) : path.endsWith(".d.ts") ? [path] : [];
  });
}

for (const file of walk(typesDirectory)) {
  const source = readFileSync(file, "utf8");
  if (!source.includes("@fvtt-world-cli/protocol")) continue;
  let target = relative(dirname(file), protocolEntry)
    .replace(/\\/g, "/")
    .replace(/\.d\.ts$/, ".js");
  if (!target.startsWith(".")) target = `./${target}`;
  writeFileSync(file, source.replaceAll('"@fvtt-world-cli/protocol"', JSON.stringify(target)));
}

if (!existsSync(libEntry)) {
  console.error(`Expected ${libEntry} after declaration emit.`);
  process.exit(1);
}

const metafilePath = join(packageDirectory, "dist", "lib.meta.json");
if (existsSync(metafilePath)) {
  const metafile = JSON.parse(readFileSync(metafilePath, "utf8"));
  rmSync(metafilePath);
  const commanderInputs = Object.keys(metafile.inputs).filter((input) => /[\\/]commander[\\/]/.test(input));
  if (commanderInputs.length > 0) {
    console.error(`dist/lib.js must not bundle Commander; offending inputs:\n${commanderInputs.join("\n")}`);
    process.exit(1);
  }
}
