/**
 * Build and render a compact Series storyboard or expanded episode.
 *
 *   node --import tsx scripts/series-render.ts <episode.json> -o out.mp4
 *     [--timeline timeline.json] [--audio mix.wav] [--quality check|preview|draft|standard|high]
 *     [--project dir] [--build-only] [--no-score] [--aspect 9:16|1:1|16:9]
 *
 * --timeline and --audio supply an existing timing and mix (parity checks
 * against a hand-made episode); without them the episode is voiced first.
 * --aspect renders a cut in that frame instead of the episode's own: a 9:16
 * cut of a 16:9 episode (recipes lay out for it, the rest is reframed).
 * The studio runs the same steps as a job (Series page, or the MCP tools).
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import {
  seriesSpeechPreflight,
  prepareSeriesSpeech,
  permitSchema,
} from "../src/library/series-cloud-takes";
import { seriesReadiness } from "../src/library/series-readiness";
import { closeSeriesVoice } from "../src/library/series-voice";
import { isSeriesAspect } from "../src/series/aspect";
import { timelineSchema } from "../src/series/schema";
import { compileSeries } from "../src/series/compile";
import {
  buildSeriesEpisode,
  renderSeriesEpisode,
  type SeriesRenderProgress,
  type SeriesRenderQuality,
} from "../src/library/series-render";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const value = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const episodeFile = args.find(
    (a) => a.endsWith(".json") && !args[args.indexOf(a) - 1]?.startsWith("-"),
  );
  if (!episodeFile) {
    console.error(
      "Usage: series-render.ts <episode.json> -o out.mp4 [--project dir] [--build-only] [--quality draft|standard|high]",
    );
    process.exit(1);
  }
  const source: unknown = JSON.parse(readFileSync(episodeFile, "utf8"));
  const { episode } = compileSeries(source);
  if (args.includes("--readiness")) {
    const report = await seriesReadiness(
      episode,
      path.dirname(path.resolve(episodeFile)),
    );
    console.log(JSON.stringify(report, null, 2));
    if (!report.ready) process.exitCode = 1;
    return;
  }
  if (args.includes("--speech-preflight")) {
    console.log(
      JSON.stringify(
        await seriesSpeechPreflight(episode, "cli", value("--line")),
        null,
        2,
      ),
    );
    return;
  }
  if (args.includes("--prepare-speech")) {
    const approval = value("--prepare-speech");
    if (!approval) throw new Error("Supply the reviewed preflight JSON file.");
    const permit = permitSchema.parse(
      JSON.parse(readFileSync(approval, "utf8")).permit,
    );
    console.log(
      JSON.stringify(
        await prepareSeriesSpeech(
          episode,
          permit,
          "cli",
          async () => {},
          undefined,
          value("--line"),
        ),
      ),
    );
    return;
  }
  const timelineFile = value("--timeline");
  const quality = (value("--quality") ?? "standard") as SeriesRenderQuality;
  if (!["check", "preview", "draft", "standard", "high"].includes(quality))
    throw new Error(`Unknown quality "${quality}"`);
  let shown = "";
  const onProgress = (p: SeriesRenderProgress) => {
    // One line per stage and per 10% of it.
    const step = `${p.stage} ${Math.floor(p.progress * 10) * 10}%`;
    if (step === shown) return;
    shown = step;
    console.log(`  ${step}${p.message ? ` (${p.message})` : ""}`);
  };
  const aspect = value("--aspect");
  if (aspect !== undefined && !isSeriesAspect(aspect))
    throw new Error(`--aspect must be 16:9, 9:16 or 1:1 (got "${aspect}")`);
  const input = {
    episode,
    ...(aspect ? { aspect } : {}),
    episodeDir: path.dirname(path.resolve(episodeFile)),
    projectDir: value("--project"),
    score: !args.includes("--no-score"),
    timeline: timelineFile
      ? timelineSchema.parse(JSON.parse(readFileSync(timelineFile, "utf8")))
      : undefined,
    audioPath: value("--audio"),
    onProgress,
  };
  if (args.includes("--build-only")) {
    const built = await buildSeriesEpisode(input);
    if (built.cues)
      console.log(
        `Scored: ${built.cues.kept} of ${built.cues.total} sound cues kept`,
      );
    console.log(
      `${built.timeline.total.toFixed(1)} s. Project: ${built.projectDir}`,
    );
    return;
  }
  const done = await renderSeriesEpisode({
    ...input,
    out: path.resolve(value("-o") ?? "episode.mp4"),
    quality,
  });
  console.log(`Project: ${done.projectDir}`);
  console.log(`${done.video} (${done.seconds.toFixed(0)} s)`);
  if (done.thumbnail) console.log(done.thumbnail);
  if (done.contactSheet) console.log(done.contactSheet);
}

main()
  .finally(closeSeriesVoice)
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
