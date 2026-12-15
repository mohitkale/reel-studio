// Package only the six bundled, synthetic check renders. Never read Studio storage.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { readRecipe } from "../src/library/series-recipes";
import { episodeRevision } from "../src/library/series-episodes";
import { compileSeries } from "../src/series/compile";
import { featuredRecipes } from "../src/series/recipe-query";
import { timelineSchema } from "../src/series/schema";

const folder = "public/recipe-previews",
  work = ".artifacts/growth2";
mkdirSync(folder, { recursive: true });
mkdirSync(work, { recursive: true });
const entries = featuredRecipes.map((id) => {
  const { storyboard, summary } = readRecipe(id);
  const { episode } = compileSeries(storyboard);
  const project = path.join(work, id),
    mp4 = project + ".mp4",
    input = project + ".json";
  if (process.argv.includes("--render")) {
    writeFileSync(input, JSON.stringify(episode, null, 2));
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "scripts/series-render.ts",
        input,
        "--quality",
        "check",
        "--project",
        project,
        "-o",
        mp4,
      ],
      { stdio: "inherit" },
    );
  }
  if (
    episodeRevision(episode) !==
    episodeRevision(JSON.parse(readFileSync(input, "utf8")))
  )
    throw Error("Re-render stale example " + id);
  const timeline = timelineSchema.parse(
    JSON.parse(
      readFileSync(path.join(project, "timeline.voiced.json"), "utf8"),
    ),
  );
  const duration = Number(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        mp4,
      ],
      { encoding: "utf8" },
    ),
  );
  if (!Number.isFinite(duration) || Math.abs(duration - timeline.total) > 0.2)
    throw Error("Verify duration of " + id);
  copyFileSync(mp4, path.join(folder, id + ".mp4"));
  return {
    id,
    revision: summary.revision,
    sha256: createHash("sha256").update(readFileSync(mp4)).digest("hex"),
    duration,
    scenes: timeline.scenes.map(({ start, dur, lines }) => ({
      start,
      dur,
      lines: lines.map((l) => l.start),
    })),
  };
});
writeFileSync(
  path.join(folder, "index.json"),
  JSON.stringify(entries, null, 2) + "\n",
);
console.log("Packaged " + entries.length + " local previews.");
