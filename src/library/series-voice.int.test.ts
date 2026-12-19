import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";

import { KOKORO_MODEL_ID } from "@/providers/voice/kokoro";
import { closeSeriesVoice, seriesSynth } from "./series-voice";
import { KOKORO_MODEL_FILES, voiceModelCacheDir } from "./voice-model";

const model = vi.hoisted(() => ({
  env: { cacheDir: "", allowRemoteModels: true },
  load: vi.fn(),
}));
vi.mock("@huggingface/transformers", () => ({ env: model.env }));
vi.mock("kokoro-js", () => ({ KokoroTTS: { from_pretrained: model.load } }));
vi.mock("phonemizer", () => ({ phonemize: async (text: string) => [text] }));

it("can retry a Series preview after installing the voice without restarting", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "studio-first-voice-"));
  model.env.cacheDir = dir;
  vi.stubEnv("REEL_SUPERVISED_WORKER", "0");
  vi.stubEnv("REEL_SERIES_LOCAL_TAKE_DIR", path.join(dir, "takes"));
  const generate = vi.fn(async () => ({ audio: new Float32Array([0.5]) }));
  model.load.mockResolvedValue({
    model: { dispose: vi.fn() },
    tokenizer: () => ({ input_ids: [1] }),
    generate_from_ids: generate,
  });
  try {
    await expect(seriesSynth("af_bella", 1)).rejects.toThrow("voice:download");
    expect(model.load).not.toHaveBeenCalled();
    const folder = await voiceModelCacheDir();
    await mkdir(path.join(folder, "onnx"), { recursive: true });
    for (const file of KOKORO_MODEL_FILES)
      await writeFile(path.join(folder, file), "fixture");
    const speak = await seriesSynth("af_bella", 1);
    expect(await speak("Hello")).toEqual(new Float32Array([0.5]));
    expect(model.env.allowRemoteModels).toBe(false);
    expect(model.load).toHaveBeenCalledWith(KOKORO_MODEL_ID, { dtype: "q8" });
    expect(generate).toHaveBeenCalledWith([1], { voice: "af_bella", speed: 1 });
  } finally {
    vi.unstubAllEnvs();
    await closeSeriesVoice();
    await rm(dir, { recursive: true, force: true });
  }
});
