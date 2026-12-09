/**
 * The compose element library, kept as one file per element group under
 * `compose/elements/` (M8.3) and assembled here into the exact source the
 * projects have always loaded: the intro comment, the opening of the library's
 * function, every part in file-name order, and its close. The parts share one
 * closure (helpers such as `X`, `stagger` and `rgba` live in 01-helpers.js), so
 * they are fragments of one script, not modules: load them only through here.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export const ELEMENTS_DIR = path.resolve("src/series/compose/elements");

/** What the build writes around the parts (not in any part, so each part parses on its own). */
const OPEN = "(function () {\n";
const CLOSE = "})();\n";

/** The part files in load order (their names start with a two-digit number). */
export function elementParts(dir = ELEMENTS_DIR): string[] {
  return readdirSync(dir)
    .filter((f) => /^\d\d-[a-z0-9-]+\.js$/.test(f))
    .sort();
}

/** The library as one script: byte-identical to the elements.js it was split from. */
export function composeElementsSource(dir = ELEMENTS_DIR): string {
  const [intro, ...parts] = elementParts(dir).map((f) =>
    readFileSync(path.join(dir, f), "utf8"),
  );
  if (intro === undefined) throw new Error(`No element parts in ${dir}`);
  return intro + OPEN + parts.join("") + CLOSE;
}

const STICKMAN_FILE = path.resolve("src/series/compose/stickman.js");
const RUNTIME_FILE = path.resolve("src/series/compose/runtime.js");

/** A project's `_kit/compose.js`: the element library, the stickman rig and skit, then the runtime. */
export function composeKitSource(): string {
  return [
    composeElementsSource(),
    readFileSync(STICKMAN_FILE, "utf8"),
    readFileSync(RUNTIME_FILE, "utf8"),
  ].join("\n");
}
