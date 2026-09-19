// Holds the daemon start lock in a separate process until it is killed, so that reclaiming the
// lock of a real dead owner can be exercised.
import { acquireDaemonLock } from "../../src/lifecycle/lock.ts";

await acquireDaemonLock({ stateDir: process.argv[2] });
process.stdout.write("LOCKED\n");
setInterval(() => {}, 1000);
