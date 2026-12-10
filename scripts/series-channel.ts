// Read a channel action JSON from disk; write the portable result to stdout.
import { readFile } from "node:fs/promises";
import { manageSeriesChannel } from "../src/library/series-channels";
async function main() {
  const file = process.argv[2];
  if (!file) throw Error("Supply a channel action JSON file.");
  const result = await manageSeriesChannel(
    JSON.parse(await readFile(file, "utf8")),
  );
  console.log(JSON.stringify(result, null, 2));
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
