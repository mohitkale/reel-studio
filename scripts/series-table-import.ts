// Freeze a creator-supplied CSV into the table source accepted by the data-story recipe.
import { readFileSync, statSync } from "node:fs";
import { readTableCsv } from "../src/series/data-story";
try {
  const path = process.argv[2];
  if (!path || statSync(path).size > 128000)
    throw Error("Supply a local CSV file under 128 KB.");
  console.log(
    JSON.stringify(
      { kind: "table", rows: readTableCsv(readFileSync(path, "utf8")) },
      null,
      2,
    ),
  );
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
