import { readFileSync } from "node:fs";
import { compileSeries } from "../src/series/compile";
import { reviewChildEpisode } from "../src/series/child-review";
try {
  const file = process.argv[2];
  if (!file) throw new Error("Supply a compact or expanded episode JSON file.");
  console.log(
    JSON.stringify(
      reviewChildEpisode(
        compileSeries(JSON.parse(readFileSync(file, "utf8"))).episode,
      ),
      null,
      2,
    ),
  );
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
}
