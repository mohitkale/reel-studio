/**
 * Auto-fix layout (M8.1) from the command line: build a draft project, run the
 * text check, and print the fixes as a diff of the episode JSON. Nothing is
 * written unless --apply. With --review, also the review's heuristics (M8.5:
 * empty frame, nothing moving for more than 2 s, text over the captions), and
 * --frames <dir> saves a JPEG at the first issue of each scene there.
 *
 *   node --import tsx scripts/series-fix.ts <episode.json> [--scenes s01,s02]
 *     [--aspect 9:16|1:1] [--review] [--frames <dir>] [--apply] [--json]
 *
 * Exits 1 when text issues remain after the fixes.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { isSeriesAspect, type SeriesAspect } from "../src/series/aspect";
import { applyFieldChanges } from "../src/series/layout-fix";
import { episodeSchema } from "../src/series/schema";
import { fixSeriesLayout } from "../src/library/series-layout";

const args = process.argv.slice(2);
const value = (flag: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const file = args.find(
  (a, i) => a.endsWith(".json") && !args[i - 1]?.startsWith("--"),
);
if (!file) {
  console.error(
    "Usage: series-fix.ts <episode.json> [--scenes s01,s02] [--aspect 9:16] [--review] [--frames <dir>] [--apply] [--json]",
  );
  process.exit(2);
}
const aspectArg = value("--aspect");
if (aspectArg !== undefined && !isSeriesAspect(aspectArg)) {
  console.error(`--aspect must be 16:9, 9:16 or 1:1 (got "${aspectArg}")`);
  process.exit(2);
}
const aspect = aspectArg as SeriesAspect | undefined;
const episodeFile: string = file;
const raw = JSON.parse(readFileSync(episodeFile, "utf8")) as Record<
  string,
  unknown
>;
const episode = episodeSchema.parse(raw);
const framesDir = value("--frames");
async function main(): Promise<number> {
  const result = await fixSeriesLayout({
    episode,
    episodeDir: path.dirname(path.resolve(episodeFile)),
    scenes: value("--scenes")?.split(","),
    ...(aspect ? { aspect } : {}),
    ...(args.includes("--review") || framesDir ? { review: true } : {}),
    ...(framesDir ? { frames: 1 } : {}),
  });
  if (framesDir && result.frames) {
    mkdirSync(framesDir, { recursive: true });
    for (const f of result.frames)
      writeFileSync(
        path.join(framesDir, `${f.scene}-${f.t.toFixed(2)}.jpg`),
        Buffer.from(f.jpeg, "base64"),
      );
    delete result.frames;
  }
  const count = (s: typeof result.before) =>
    s.reduce((n, x) => n + x.issues.length, 0);
  if (args.includes("--json")) {
    const { episode: _fixed, frames: _frames, ...rest } = result;
    void _frames;
    void _fixed;
    console.log(JSON.stringify(rest, null, 1));
  } else {
    console.log(
      `${count(result.before)} issue(s) before, ${count(result.after)} after ${result.rounds} round(s) of fixes.\n`,
    );
    console.log(result.diff);
    for (const s of result.skipped)
      console.log(`skipped  ${s.scene}: ${s.message} (${s.why})`);
    for (const s of result.after)
      for (const i of s.issues)
        console.log(`left     ${s.scene} ${i.t.toFixed(1)} s: ${i.message}`);
  }
  if (args.includes("--apply") && result.fixes.length) {
    // write back only the changed fields, so the file keeps everything else as written
    const out = applyFieldChanges(raw, result.fixes);
    writeFileSync(episodeFile, `${JSON.stringify(out, null, 2)}\n`);
    console.log(`\nApplied to ${episodeFile}`);
  }
  return count(result.after) ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
