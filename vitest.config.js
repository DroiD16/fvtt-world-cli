import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "fvtt-world-cli/lib": fileURLToPath(new URL("./packages/cli/src/lib.ts", import.meta.url)),
      "@fvtt-world-cli/mcp-server": fileURLToPath(
        new URL("./packages/mcp-server/src/index.ts", import.meta.url)
      )
    }
  },
  test: {
    include: ["packages/**/tests/**/*.test.{js,ts}"],
    environment: "node"
  }
});
