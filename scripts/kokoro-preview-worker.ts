import { parentPort, workerData } from "node:worker_threads";
import { createKokoroServerProvider } from "../src/providers/voice/kokoro-server";
import { synthOptionsSchema } from "../src/providers/voice/types";

// Use the normal server provider, including saved pronunciation rules, without
// letting a preview trigger a second download or affect other providers.
async function preview() {
  const { env } = await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  const options = synthOptionsSchema.parse(workerData);
  const { wav } = await createKokoroServerProvider().synth!(options);
  parentPort!.postMessage(wav);
}

void preview();
