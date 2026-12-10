import { readFile } from "node:fs/promises";
import path from "node:path";
import { checkSeriesEpisode } from "../src/library/series-episodes";
import { inspectProduction } from "../src/library/series-production-review";
import { reviewOptions } from "../src/series/production-review";
async function main() {
  const [file, ...args] = process.argv.slice(2);
  if (!file) throw Error("Supply a saved episode JSON file.");
  const parsed = checkSeriesEpisode(JSON.parse(await readFile(file, "utf8")));
  if (!parsed.ok || !parsed.episode) throw Error(JSON.stringify(parsed.issues));
  const report = await inspectProduction(
    parsed.episode,
    path.dirname(path.resolve(file)),
    reviewOptions.parse({ frames: !args.includes("--no-frames") }),
  );
  console.log(JSON.stringify(report));
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
