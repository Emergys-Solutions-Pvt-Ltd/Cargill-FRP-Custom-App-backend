/**
 * Side-effect module: loads `.env` into `process.env`.
 * Must be the FIRST import in server.ts — ES module imports are hoisted, so a plain
 * `dotenv.config()` call in server.ts would run after every other import had evaluated.
 */
import dotenv from "dotenv";

dotenv.config({ quiet: true });
