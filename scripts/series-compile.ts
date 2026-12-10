import { episodeDataStories } from "../src/series/data-story";
import { episodeExperiments, runExperiment } from "../src/series/experiment";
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
  const output = process.argv.includes("--data")
    ? episodeDataStories(episode)
    : process.argv.includes("--experiments")
      ? episodeExperiments(episode).map(({ scene, experiment }) => ({
          scene,
          ...runExperiment(experiment),
        }))
      : episode;
  console.log(JSON.stringify(output, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
