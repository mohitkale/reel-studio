/**
 * The series voice: local Kokoro, phonemized and batched the way kokoro_onnx
 * voiced the series, every take cached on disk by text, voice and speed. Shared
 * by renders and the editor's preview, so a line voiced by one plays at once in
 * the other. Kept apart from the render so the preview does not load the frame
 * capture pipeline.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { isMainThread, MessageChannel, Worker } from "node:worker_threads";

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

// Next calls process.exit() on shutdown. On macOS the native ONNX session
// can then abort while releasing a mutex, even after model.dispose(). A Node
// worker gives it its own teardown and keeps one model warm across requests.
let voiceThread: Worker | undefined;
function threadedTake(
  text: string,
  voiceId: string,
  speed: number,
  frozenIpa: boolean,
): Promise<Float32Array> {
  if (!voiceThread) {
    const thread = new Worker(
      path.join(process.cwd(), "scripts", "series-voice-worker.ts"),
      { execArgv: ["--import", "tsx"] },
    );
    thread.once("error", (error) => console.error("[series-voice]", error));
    thread.once("exit", () => {
      if (voiceThread === thread) voiceThread = undefined;
    });
    thread.unref();
    voiceThread = thread;
  }
  const { port1, port2 } = new MessageChannel();
  // Each reply port keeps the process alive only while its take is pending.
  voiceThread.postMessage({ text, voiceId, speed, frozenIpa, port: port2 }, [
    port2,
  ]);
  return new Promise((resolve, reject) => {
    const closed = () => reject(new Error("Series voice worker exited"));
    port1.once("close", closed);
    port1.once("message", (result: Float32Array | Error) => {
      port1.off("close", closed);
      if (result instanceof Error) reject(result);
      else resolve(result);
    });
  });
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
    process.env.REEL_SUPERVISED_WORKER === "1" &&
    isMainThread
  )
    return (text) => threadedTake(text, voiceId, speed, frozenIpa);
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
  const thread = voiceThread;
  voiceThread = undefined;
  if (thread) await thread.terminate();
  const instance = kokoro;
  kokoro = undefined;
  if (instance) await (await instance).dispose();
}
