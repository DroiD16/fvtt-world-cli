import { fileURLToPath } from "node:url";
import { runMain } from "./stdio.js";

runMain(fileURLToPath(import.meta.url));
