import { writeFileSync } from "node:fs";

import { createCliConfigStore, writeCliConfigUpdate } from "../../src/config.ts";

const [configPath, readyPath, holdMs, updates = '{"uploadLimitBytes":1234}'] = process.argv.slice(2);

writeCliConfigUpdate(createCliConfigStore(configPath), () => {
  writeFileSync(readyPath, "");
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Number(holdMs));
  return JSON.parse(updates);
});
