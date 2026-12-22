/**
 * The series voice: local Kokoro, phonemized and batched the way kokoro_onnx
 * voiced the series, every take cached on disk by text, voice and speed. Shared
 * by renders and the editor's preview, so a line voiced by one plays at once in
 * the other. Kept apart from the render so the preview does not load the frame
 * capture pipeline.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { fork, type ChildProcess } from "node:child_process";
import { createInferenceGate } from "@/lib/kokoro-chunks";

import {
  cachedSynth,
  joinTakes,
  phonemesOf,
  splitPhonemes,
  type Synthesize,
} from "@/series/voice";
import { getVoiceModelStatus } from "@/library/voice-model";
import { KOKORO_MODEL_ID } from "@/providers/voice/kokoro";

type KokoroGenerate = (
  text: string,
  voice: string,
  speed: number,
  frozenIpa: boolean,
) => Promise<Float32Array>;

let kokoro:
  | Promise<{
      generate: KokoroGenerate;
      precision: string;
      dispose: () => Promise<void>;
    }>
  | undefined;

// Native ONNX can abort V8 when two Next routes use different worker threads
// on macOS. A warm child gives the model its own process and a single queue.
const withVoice = createInferenceGate();
let worker: ChildProcess | undefined;

function voiceWorker() {
  if (worker?.connected) return worker;
  const child = fork(path.join(process.cwd(), "scripts", "series-voice-worker.ts"), [], {
    execArgv: ["--import", "tsx"],
    env: { ...process.env, REEL_SUPERVISED_WORKER: "0" },
    serialization: "advanced",
  });
  child.once("exit", () => {
    if (worker === child) worker = undefined;
  });
  child.unref();
  child.channel?.unref();
  worker = child;
  return child;
}

export function isolatedTake(text: string, voiceId: string, speed: number, frozenIpa: boolean) {
  return withVoice(() => new Promise<Float32Array>((resolve, reject) => {
    const child = voiceWorker();
    child.channel?.ref();
    function cleanup() {
      child.off("message", receive);
      child.off("error", failed);
      child.off("disconnect", failed);
      child.channel?.unref();
    }
    function failed() {
      cleanup();
      if (worker === child) worker = undefined;
      if (child.connected) child.disconnect();
      reject(new Error("The voice stopped. Retry the preview to restart it."));
    }
    function receive(result: unknown) {
      cleanup();
      if (result instanceof Float32Array) resolve(result);
      else reject(new Error(typeof result === "string" ? result : "No audio returned from the voice."));
    }
    child.once("message", receive);
    child.once("error", failed);
    child.once("disconnect", failed);
    child.send({ text, voiceId, speed, frozenIpa }, (error) => {
      if (error) failed();
    });
  }));
}

/** The phonemes Kokoro reads for a text (for phoneme lip sync), as the voice phonemizes it. */
export async function seriesPhonemes(text: string): Promise<string> {
  const { phonemize } = await import("phonemizer");
  return phonemesOf(text, async (t) => (await phonemize(t, "en-us")).join(" "));
}

/** The series voice: Kokoro phonemized and batched the way kokoro_onnx does, cached per text. */
export async function seriesSynth(
  voiceId: string,
  speed: number,
  frozenIpa = false,
): Promise<Synthesize> {
  if (
    process.platform === "darwin" &&
    process.env.REEL_SUPERVISED_WORKER === "1"
  )
    return (text) => isolatedTake(text, voiceId, speed, frozenIpa);
  kokoro ??= (async () => {
    const { cached, location } = await getVoiceModelStatus();
    const fp32 = existsSync(path.join(location, "onnx", "model.onnx"));
    if (!cached && !fp32)
      throw new Error(
        "Download the voice in Studio setup or run npm run voice:download, then retry the preview.",
      );
    const { env } = await import("@huggingface/transformers");
    env.allowRemoteModels = false;
    const { KokoroTTS } = await import("kokoro-js");
    const tts = await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
      dtype: fp32 ? "fp32" : "q8",
    });
    const { phonemize } = await import("phonemizer");
    // The speaker and speed come per call; this holds only the loaded model.
    const generate: KokoroGenerate = async (text, voice, rate, frozenIpa) => {
      const phonemes = frozenIpa
        ? text
        : await phonemesOf(text, async (t) =>
            (await phonemize(t, "en-us")).join(" "),
          );
      const parts: Float32Array[] = [];
      for (const batch of splitPhonemes(phonemes)) {
        const { input_ids } = tts.tokenizer(batch, { truncation: true });
        parts.push(
          (
            await tts.generate_from_ids(input_ids, {
              voice: voice as "af_heart",
              speed: rate,
            })
          ).audio,
        );
      }
      return joinTakes(parts);
    };
    return {
      precision: fp32 ? "fp32" : "q8",
      generate,
      dispose: async () => {
        await tts.model.dispose();
      },
    };
  })().catch((error: unknown) => {
    // A preview can start before the first download finishes. Retry in place.
    kokoro = undefined;
    throw error;
  });
  const { generate, precision } = await kokoro;
  return cachedSynth(
    (text) => generate(text, voiceId, speed, frozenIpa),
    `${voiceId}|${speed}|${precision}|kokoro-onnx-batches${frozenIpa ? "-ipa" : ""}`,
    undefined,
    (text) => [text],
  );
}

/** Release the shared model after the last take in a worker or CLI run. */
export async function closeSeriesVoice() {
  const child = worker;
  worker = undefined;
  if (child?.connected) child.disconnect();
  const instance = kokoro;
  kokoro = undefined;
  if (instance) await (await instance).dispose();
}
