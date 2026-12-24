import { defineConfig } from "vitest/config";

export default defineConfig({
  ssr: {
    resolve: {
      conditions: ["fvtt-source", "node", "development|production"]
    }
  },
  test: {
    include: ["packages/**/tests/**/*.test.{js,ts}"],
    environment: "node",
    setupFiles: ["./vitest.setup.js"]
  }
});
