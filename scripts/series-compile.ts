// Compile to stdout so the creator owns the editable result and where it is saved.
import { readFileSync } from "node:fs";
import { compileSeries } from "../src/series/compile";

try {
  const file = process.argv[2];
  if (!file)
    throw new Error(
      "Supply a Series storyboard or an expanded episode JSON file.",
    );
  const { episode } = compileSeries(JSON.parse(readFileSync(file, "utf8")));
  console.log(JSON.stringify(episode, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
