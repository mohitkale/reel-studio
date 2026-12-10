import { readFileSync } from "node:fs";
import { makeSeriesCut } from "../src/library/series-cut";
try {
  const file = process.argv[2];
  if (!file) throw Error("Supply a cut specification JSON file.");
  const result = makeSeriesCut(JSON.parse(readFileSync(file, "utf8")));
  console.log(
    JSON.stringify(
      process.argv.includes("--episode") ? result.episode : result,
      null,
      2,
    ),
  );
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
