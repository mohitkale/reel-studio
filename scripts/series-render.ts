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
import { execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  renameSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { episodeSchema, timelineSchema } from "../src/series/schema";
import { writeSeriesProject } from "../src/series/project";
import {
  cachedSynth,
  monoWav,
  joinTakes,
  phonemesOf,
  splitPhonemes,
  voiceEpisode,
} from "../src/series/voice";
import { mixEpisode, scoreEpisode } from "../src/series/score";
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
    // Voice each take the way the series did (kokoro_onnx): phonemize the whole text, cut the
    // phonemes into batches of at most 510 at punctuation, and speak each batch.
    const { phonemize } = await import("phonemizer");
    const synth = cachedSynth(
      async (text) => {
        const phonemes = await phonemesOf(text, async (t) =>
          (await phonemize(t, "en-us")).join(" "),
        );
        const parts: Float32Array[] = [];
        for (const batch of splitPhonemes(phonemes)) {
          const { input_ids } = tts.tokenizer(batch, { truncation: true });
          parts.push(
            (
              await tts.generate_from_ids(input_ids, {
                voice: voiceId as "af_heart",
                speed,
              })
            ).audio,
          );
        }
        return joinTakes(parts);
      },
      `${voiceId}|${speed}|${fp32 ? "fp32" : "q8"}|kokoro-onnx-batches`,
      undefined,
      (text) => [text],
    );
    const voicingStarted = Date.now();
    const voiced = await voiceEpisode(episode, synth);
    timeline = voiced.timeline;
    // Kept with the project, so episodes that share a folder do not overwrite each other.
    writeFileSync(
      path.join(dir, "timeline.voiced.json"),
      JSON.stringify(timeline, null, 1),
    );
    const voicePath = path.join(dir, "voice.wav");
    writeFileSync(voicePath, monoWav(voiced.voice));
    if (audioPath === undefined && !args.includes("--no-score")) {
      // Score and mix: the series bed, moments, sting and sound effects under the voice.
      const scored = await scoreEpisode(
        episode,
        timeline,
        path.join(dir, "audio"),
      );
      audioPath = path.join(dir, "mix.wav");
      mixEpisode({
        voice: voicePath,
        music: path.join(dir, "audio", "music.wav"),
        sfx: path.join(dir, "audio", "sfx.wav"),
        out: audioPath,
        total: timeline.total,
        musicVolume: episode.score.musicVolume,
        sfxVolume: episode.score.sfxVolume,
      });
      console.log(`Scored: ${scored.kept} of ${scored.cues} sound cues kept`);
    }
    audioPath ??= voicePath;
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
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  // A scene script that throws still renders (as empty frames), so page
  // errors fail the run instead of passing silently.
  const pageErrors = new Set<string>();
  worker.stderr.on("data", (chunk: Buffer) => {
    process.stderr.write(chunk);
    for (const line of chunk.toString().split("\n")) {
      const m = /\[Browser:PAGEERROR\]\s*(.*)/.exec(line);
      if (m?.[1]) pageErrors.add(m[1].trim());
    }
  });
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
    if (code === 0 && pageErrors.size > 0) {
      console.error(
        `\nA scene script failed in the browser, so some frames are wrong:\n${[...pageErrors].map((e) => `  - ${e}`).join("\n")}`,
      );
      process.exit(1);
    }
    if (code === 0) {
      // The producer's own audio pass leaves the mix about 0.9 dB quieter; ship the
      // finished mix itself (already at -16 LUFS, -1.5 dBTP), encoded once.
      if (audioPath && existsSync(audioPath)) {
        const muxed = `${out}.mux.mp4`;
        execFileSync("ffmpeg", [
          "-v",
          "error",
          "-y",
          "-i",
          out,
          "-i",
          audioPath,
          "-map",
          "0:v",
          "-map",
          "1:a",
          "-c:v",
          "copy",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-ar",
          "48000",
          "-shortest",
          "-movflags",
          "+faststart",
          muxed,
        ]);
        renameSync(muxed, out);
      }
      console.log(`${out} (${((Date.now() - started) / 1000).toFixed(0)} s)`);
      // An episode that opens on a thumbnail card ships that frame as its thumbnail.
      if (episode.scenes[0]?.format === "thumb") {
        const thumbnail = out.replace(/\.mp4$/i, "") + ".thumbnail.jpg";
        execFileSync("ffmpeg", [
          "-v",
          "error",
          "-y",
          "-i",
          out,
          "-frames:v",
          "1",
          "-vf",
          "scale=1280:720",
          "-q:v",
          "2",
          thumbnail,
        ]);
        console.log(thumbnail);
      }
    }
    process.exit(code ?? 1);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
