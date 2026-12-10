import { readFile } from "node:fs/promises";
import { runSeriesSeason } from "../src/library/series-season";
async function main() {
  const [action, file, ...only] = process.argv.slice(2);
  if (!file)
    throw Error(
      "Use check/run MANIFEST.json or status/cancel/resume RUN_ID [ENTRY ...].",
    );
  const input = ["check", "run"].includes(action!)
    ? { action, manifest: JSON.parse(await readFile(file, "utf8")) }
    : { action, run: file, ...(only.length ? { only } : {}) };
  console.log(JSON.stringify(await runSeriesSeason(input), null, 2));
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
