/**
 * Check series episode JSON files the way the studio does, without the app.
 *
 *   node --import tsx scripts/series-check.ts <episode.json> [more.json ...]
 *
 * Prints each file's issues (it cannot render until they are fixed), its
 * warnings (it renders, probably not as meant) and its estimated length.
 * Exits with 1 when any file has issues.
 */
import { readFileSync } from "node:fs";

import { checkSeriesEpisode } from "../src/library/series-episodes";

const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: series-check.ts <episode.json> [more.json ...]");
  process.exit(1);
}
let failed = 0;
for (const file of files) {
  let input: unknown;
  try {
    input = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    failed += 1;
    console.log(`${file}: not JSON (${(error as Error).message})`);
    continue;
  }
  const check = checkSeriesEpisode(input);
  const s = check.stats;
  const size = s ? ` · ${JSON.stringify(s)}` : "";
  console.log(`${file}: ${check.ok ? "ok" : "ISSUES"}${size}`);
  for (const i of check.issues)
    console.log(`  issue    ${i.path}: ${i.message}`);
  for (const w of check.warnings)
    console.log(`  warning  ${w.path}: ${w.message}`);
  if (!check.ok) failed += 1;
}
process.exit(failed ? 1 : 0);
