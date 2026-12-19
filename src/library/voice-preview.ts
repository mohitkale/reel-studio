import { createHash } from "node:crypto";
import path from "node:path";

import { createInferenceGate, KokoroQueueFull } from "@/lib/kokoro-chunks";
import { getProvider } from "@/providers/voice/registry";
import { ProviderError, type ProviderId } from "@/providers/voice/types";
import { getAssetStore } from "@/library/storage";

export const VOICE_PREVIEW_TEXT = "Hi, how are you doing today?";

// A setup sample must use the installed model. Isolate Transformers' offline
// setting and the native ONNX session, which can abort on macOS at Next shutdown.
const sampleGate = createInferenceGate();
async function localSample(voiceId: string): Promise<Buffer> {
  try {
    return await sampleGate(async () => {
      // Run the installed script with tsx. Turbopack rewrites a static Worker
      // import into a bundled loader that relies on __dirname in an ESM route.
      const { Worker } = process.getBuiltinModule("node:worker_threads");
      const worker = new Worker(
        path.join(process.cwd(), "scripts", "kokoro-preview-worker.ts"),
        {
          execArgv: ["--import", "tsx"],
          workerData: { voiceId, text: VOICE_PREVIEW_TEXT },
        },
      );
      try {
        return await new Promise<Buffer>((resolve, reject) => {
          worker.once("message", (wav: Uint8Array) => resolve(Buffer.from(wav)));
          worker.once("error", reject);
          worker.once("exit", () => reject(new Error("Voice preview stopped")));
        });
      } finally {
        await worker.terminate();
      }
    });
  } catch (error) {
    throw new ProviderError(
      error instanceof Error ? error.message : "Could not make the voice sample",
      error instanceof KokoroQueueFull ? 503 : 502,
      "kokoro-server",
    );
  }
}

function previewKey(
  providerId: string,
  voiceId: string,
  modelId: string | undefined,
  text: string,
  raw: boolean,
): string {
  const hash = createHash("sha1")
    // "speech-v2": narration is cleaned before it is read; older samples were not.
    .update(
      [
        providerId,
        voiceId,
        modelId ?? "",
        text,
        raw ? "raw" : "speech-v2",
      ].join("|"),
    )
    .digest("hex")
    .slice(0, 24);
  return `voice-previews/${providerId}/${hash}.wav`;
}

/**
 * Return a reusable preview URL for a voice. Synths once and caches the WAV
 * in AssetStore so subsequent clicks are instant.
 */
export async function getOrCreateVoicePreview(input: {
  providerId: string;
  voiceId: string;
  modelId?: string;
  text?: string;
  /** Read the text exactly as written, to compare with the cleaned-up reading. */
  raw?: boolean;
}): Promise<{ audioUrl: string; cached: boolean }> {
  const text = (input.text?.trim() || VOICE_PREVIEW_TEXT).slice(0, 200);
  const key = previewKey(
    input.providerId,
    input.voiceId,
    input.modelId,
    text,
    Boolean(input.raw),
  );
  const store = getAssetStore();

  if (await store.exists(key)) {
    return { audioUrl: store.url(key), cached: true };
  }

  const provider = getProvider(input.providerId as ProviderId);
  if (provider.runtime === "client" || !provider.synth) {
    throw new ProviderError(
      `${provider.label} runs in the browser — pick a server voice (e.g. Kokoro server) for preview.`,
      400,
      input.providerId as ProviderId,
    );
  }
  if (!provider.isConfigured()) {
    throw new ProviderError(
      `${provider.label} is not configured.`,
      400,
      input.providerId as ProviderId,
    );
  }

  const defaultKokoroSample =
    input.providerId === "kokoro-server" &&
    text === VOICE_PREVIEW_TEXT &&
    !input.modelId &&
    !input.raw;
  const wav = defaultKokoroSample
    ? await localSample(input.voiceId)
    : (
        await provider.synth({
          voiceId: input.voiceId,
          modelId: input.modelId,
          text,
          ...(input.raw ? { rawText: true } : {}),
        })
      ).wav;
  await store.put(key, wav);
  return { audioUrl: store.url(key), cached: false };
}
