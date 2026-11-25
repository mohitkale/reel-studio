/**
 * Build and render one series episode from its JSON.
 *
 *   node --import tsx scripts/series-render.ts <episode.json> -o out.mp4
 *     [--timeline timeline.json] [--audio mix.wav] [--quality draft|standard|high]
 *     [--project dir] [--build-only]
 *
 * --timeline and --audio supply an existing timing and mix (parity checks
 * against a hand-made episode); without them the episode is voiced first.
 */
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { episodeSchema, timelineSchema } from "../src/series/schema";
import { writeSeriesProject } from "../src/series/project";
import { cachedSynth, monoWav, voiceEpisode } from "../src/series/voice";
import { voiceModelCacheDir } from "../src/library/voice-model";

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
      "Usage: series-render.ts <episode.json> -o out.mp4 [--timeline t.json] [--audio mix.wav]",
    );
    process.exit(1);
  }

  const episode = episodeSchema.parse(
    JSON.parse(readFileSync(episodeFile, "utf8")),
  );
  const timelineFile = value("--timeline");
  let audioPath = value("--audio");
  const dir =
    value("--project") ?? mkdtempSync(path.join(tmpdir(), "reel-series-"));
  mkdirSync(dir, { recursive: true });
  let timeline: import("../src/series/schema").SeriesTimeline;
  if (timelineFile) {
    timeline = timelineSchema.parse(
      JSON.parse(readFileSync(timelineFile, "utf8")),
    );
  } else {
    // Voice the episode with local Kokoro at full precision when it is installed.
    const { KokoroTTS } = await import("kokoro-js");
    const { env } = await import("@huggingface/transformers");
    env.allowRemoteModels = false;
    const fp32 = existsSync(
      path.join(await voiceModelCacheDir(), "onnx", "model.onnx"),
    );
    const tts = await KokoroTTS.from_pretrained(
      "onnx-community/Kokoro-82M-v1.0-ONNX",
      { dtype: fp32 ? "fp32" : "q8" },
    );
    const { voiceId, speed } = episode.voice;
    const synth = cachedSynth(
      async (text) =>
        (await tts.generate(text, { voice: voiceId as "af_heart", speed }))
          .audio,
      `${voiceId}|${speed}|${fp32 ? "fp32" : "q8"}`,
    );
    const voicingStarted = Date.now();
    const voiced = await voiceEpisode(episode, synth);
    timeline = voiced.timeline;
    writeFileSync(
      path.join(
        path.dirname(path.resolve(episodeFile)),
        "timeline.voiced.json",
      ),
      JSON.stringify(timeline, null, 1),
    );
    audioPath ??= path.join(dir, "voice.wav");
    writeFileSync(audioPath, monoWav(voiced.voice));
    console.log(
      `Voiced ${timeline.total.toFixed(1)} s in ${((Date.now() - voicingStarted) / 1000).toFixed(0)} s`,
    );
  }
  const ids = episode.scenes.map((s) => s.id).join(",");
  if (timeline.scenes.map((s) => s.id).join(",") !== ids) {
    console.error(`The timeline's scenes do not match the episode's (${ids}).`);
    process.exit(2);
  }

  writeSeriesProject({
    episode,
    timeline,
    episodeDir: path.dirname(path.resolve(episodeFile)),
    dir,
    audioPath,
  });
  console.log(`Project: ${dir}`);
  if (args.includes("--build-only")) process.exit(0);

  const out = path.resolve(value("-o") ?? "episode.mp4");
  const quality = value("--quality") ?? "standard";
  const started = Date.now();
  const worker = spawn(
    process.execPath,
    ["scripts/hyperframes-render-worker.mjs", dir, out, "30", quality],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  let last = -1;
  worker.stdout.on("data", (chunk: Buffer) => {
    for (const line of chunk.toString().split("\n")) {
      const m = /^HF_PROGRESS ([\d.]+)/.exec(line);
      if (m) {
        const pct = Math.floor(Number(m[1]) * 100);
        if (pct >= last + 10) {
          last = pct;
          console.log(`  ${pct}%`);
        }
      }
    }
  });
  worker.on("exit", (code) => {
    if (code === 0)
      console.log(`${out} (${((Date.now() - started) / 1000).toFixed(0)} s)`);
    process.exit(code ?? 1);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
