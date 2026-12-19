import { parentPort, type MessagePort } from "node:worker_threads";
import { seriesSynth } from "../src/library/series-voice";

interface Take {
  text: string;
  voiceId: string;
  speed: number;
  frozenIpa: boolean;
  port: MessagePort;
}

parentPort!.on("message", async (take: Take) => {
  const { text, voiceId, speed, frozenIpa, port } = take;
  try {
    const synth = await seriesSynth(voiceId, speed, frozenIpa);
    port.postMessage(await synth(text));
  } catch (error) {
    port.postMessage(error instanceof Error ? error : new Error(String(error)));
  } finally {
    port.close();
  }
});
