/**
 * Runs every test/unit/*.test.ts file. A script instead of `node --test <glob>` because Node 20
 * (the Dockerfile's version) doesn't expand globs and `tsx --test` finds no .ts files there.
 * Child processes inherit this process's `--import` flags (tsx and setup-env).
 *
 * Usage: npm test
 */
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { run } from "node:test";
import { spec } from "node:test/reporters";

const unitDir = new URL("./unit/", import.meta.url);
const files = readdirSync(unitDir)
  .filter((name) => name.endsWith(".test.ts"))
  .sort()
  .map((name) => fileURLToPath(new URL(name, unitDir)));

run({ files, concurrency: true })
  .on("test:fail", () => {
    process.exitCode = 1;
  })
  .compose(spec)
  .pipe(process.stdout);
