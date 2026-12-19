import { hostname } from "node:os";

import { runProductionWorkerOnce } from "../src/library/production-worker";
import { executeProductionJob } from "../src/library/production-job-executor";
import { closeSeriesVoice } from "../src/library/series-voice";

const workerId = `${hostname()}:${process.pid}`;
const shutdown = new AbortController();
const stop = () => shutdown.abort();
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, stop);
if (process.send) {
  process.once("disconnect", stop);
  process.channel?.unref();
  if (!process.connected) stop();
}

// The supervisor may disconnect between checking the channel and writing.
// Supplying a callback keeps that race from raising an uncaught 'error' event.
function busy(value: boolean) {
  if (shutdown.signal.aborted || !process.connected) return;
  process.send?.({ busy: value }, (error: NodeJS.ErrnoException | null) => {
    if (!error) return;
    stop();
    if (
      ["ERR_IPC_CHANNEL_CLOSED", "EPIPE", "ECONNRESET"].includes(
        error.code ?? "",
      )
    )
      return;
    console.error("[production-worker] IPC failed", error);
    process.exitCode = 1;
  });
}

async function main() {
  if (process.env.REEL_WORKER_BASE_URL) {
    while (!shutdown.signal.aborted) {
      try {
        await fetch(process.env.REEL_WORKER_BASE_URL, {
          signal: AbortSignal.any([shutdown.signal, AbortSignal.timeout(2000)]),
        });
        break;
      } catch {
        if (!shutdown.signal.aborted)
          await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }
  if (!shutdown.signal.aborted)
    console.log(`[production-worker] ${workerId} ready`);
  while (!shutdown.signal.aborted) {
    busy(true);
    const result = await runProductionWorkerOnce({
      workerId,
      supervised: true,
      signal: shutdown.signal,
      execute: executeProductionJob,
    });
    busy(false);
    if (result === "idle" && !shutdown.signal.aborted)
      await new Promise((resolve) => setTimeout(resolve, 750));
  }
  console.log(`[production-worker] ${workerId} stopped`);
}

void main()
  .finally(closeSeriesVoice)
  .catch((error) => {
    console.error("[production-worker] fatal", error);
    process.exitCode = 1;
  });
