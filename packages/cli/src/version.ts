import { readFileSync } from "node:fs";

// ../package.json is relative to this module's directory: keep this module directly under src/.
export function resolveCliVersion(): string {
  try {
    const manifestUrl = new URL("../package.json", import.meta.url);
    const manifest = JSON.parse(readFileSync(manifestUrl, "utf8")) as { version?: unknown };
    if (typeof manifest.version === "string" && manifest.version.length > 0) {
      return manifest.version;
    }
  } catch {
    // fall through to the unknown sentinel
  }
  return "0.0.0";
}
