import { episodeDataStories } from "../src/series/data-story";
import { episodeExperiments, runExperiment } from "../src/series/experiment";
// Compile to stdout so the creator owns the editable result and where it is saved.
import { readFileSync } from "node:fs";
import { geographyPlan } from "../src/series/geo-plan";
import { compileSeries, SeriesCompileError } from "../src/series/compile";

try {
  const file = process.argv[2];
  if (!file)
    throw new Error(
      "Supply a Series storyboard or an expanded episode JSON file.",
    );
  let input: unknown;
  try {
    input = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new Error("Choose a readable local JSON file and check its syntax.");
  }
  const { episode } = compileSeries(input);
  const output = process.argv.includes("--geo")
    ? geographyPlan(episode)
    : process.argv.includes("--data")
      ? episodeDataStories(episode)
      : process.argv.includes("--experiments")
        ? episodeExperiments(episode).map(({ scene, experiment }) => ({
            scene,
            ...runExperiment(experiment),
          }))
        : episode;
  console.log(JSON.stringify(output, null, 2));
} catch (error) {
  console.error(
    error instanceof SeriesCompileError ||
      (error instanceof Error && !process.argv.includes("--geo"))
      ? error.message
      : "Check the local JSON file and its map cues.",
  );
  process.exitCode = 1;
}
