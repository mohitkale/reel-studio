// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderHyperframesProjectDir } from "./hyperframes-render";
import {
  captureSeriesFrames,
  isScreenshotFailure,
  seriesProducerEnv,
  renderProgressTracker,
} from "./series-render";

vi.mock("./hyperframes-render", () => ({
  renderHyperframesProjectDir: vi.fn(),
}));
const worker = vi.mocked(renderHyperframesProjectDir);
const project = {
  projectDir: "project",
  outputPath: "delivery/episode.mp4",
  fps: 30,
  quality: "standard" as const,
};
const error = new Error(
  "HyperFrames worker exited with code 1: [Parallel] Capture failed: Worker 0: Protocol error (Page.captureScreenshot): Unable to capture screenshot",
);
beforeEach(() => {
  worker.mockReset();
  vi.stubEnv("PRODUCER_BROWSER_GPU_MODE", undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

it("streams parallel Mac captures and respects worker and streaming overrides", () => {
  vi.stubEnv("PRODUCER_MAX_WORKERS", undefined);
  vi.stubEnv("HF_CAPTURE_PARALLEL_STREAM", undefined);
  expect(seriesProducerEnv("darwin")).toMatchObject({
    HF_CAPTURE_PARALLEL_STREAM: "true",
    PRODUCER_MAX_WORKERS: "2",
  });
  expect(seriesProducerEnv("win32")).not.toHaveProperty(
    "HF_CAPTURE_PARALLEL_STREAM",
  );
  vi.stubEnv("HF_CAPTURE_PARALLEL_STREAM", "false");
  vi.stubEnv("PRODUCER_MAX_WORKERS", "1");
  const env = seriesProducerEnv("darwin");
  expect(env.HF_CAPTURE_PARALLEL_STREAM).toBe("false");
  // runWorker inherits the user's worker count from process.env.
  expect(env).not.toHaveProperty("PRODUCER_MAX_WORKERS");
});

it("reports streaming only until a producer disk fallback", () => {
  const emit = vi.fn();
  const track = renderProgressTracker(emit);
  track.log(
    '{"phase":"capture_streaming","totalFrames":300,"framesCompleted":40}',
  );
  expect(emit.mock.lastCall?.[0]).toMatchObject({
    streaming: true,
    frames: 40,
  });
  track.log('{"phase":"capture_disk","totalFrames":300,"framesCompleted":50}');
  expect(emit.mock.lastCall?.[0]).not.toHaveProperty("streaming");
});

it("keeps a configured FFmpeg binary and draft exports on the normal path", async () => {
  worker.mockResolvedValue(undefined);
  vi.stubEnv("HYPERFRAMES_FFMPEG_PATH", "/custom/ffmpeg");
  await captureSeriesFrames(project, { platform: "youtube" });
  vi.stubEnv("HYPERFRAMES_FFMPEG_PATH", undefined);
  await captureSeriesFrames(
    { ...project, quality: "draft" },
    { platform: "youtube" },
  );
  for (const [args] of worker.mock.calls)
    expect(args.env).not.toHaveProperty("HYPERFRAMES_FFMPEG_PATH");
});

it("restarts capture once with fresh frame progress and the same delivery settings", async () => {
  const onProgress = vi.fn();
  worker
    .mockImplementationOnce(async ({ onLog }) => {
      onLog?.('{"framesCompleted":7191,"totalFrames":8900}');
      throw error;
    })
    .mockImplementationOnce(async ({ onLog }) => {
      onLog?.('{"framesCompleted":1,"totalFrames":8900}');
    });
  await captureSeriesFrames(project, { onProgress });
  expect(worker).toHaveBeenCalledTimes(2);
  expect(worker.mock.calls[0]![0].env?.PRODUCER_BROWSER_GPU_MODE).toBe("auto");
  expect(worker.mock.calls[1]![0]).toMatchObject({
    ...project,
    env: {
      PRODUCER_LOW_MEMORY_MODE: "true",
      PRODUCER_BROWSER_GPU_MODE: "software",
      PRODUCER_ENABLE_BROWSER_POOL: "false",
    },
  });
  expect(onProgress).toHaveBeenLastCalledWith(
    expect.objectContaining({ frames: 1, totalFrames: 8900 }),
  );
});
it("starts a manual retry with one software worker and stops if that fails", async () => {
  worker.mockRejectedValue(error);
  await expect(
    captureSeriesFrames(project, {
      singleWorker: isScreenshotFailure(error.message),
    }),
  ).rejects.toThrow(error);
  expect(worker).toHaveBeenCalledTimes(1);
  expect(worker.mock.calls[0]![0].env?.PRODUCER_LOW_MEMORY_MODE).toBe("true");
  expect(worker.mock.calls[0]![0].env?.PRODUCER_BROWSER_GPU_MODE).toBe(
    "software",
  );
});
it("respects an explicit software setting without repeating the same attempt", async () => {
  vi.stubEnv("PRODUCER_BROWSER_GPU_MODE", "software");
  worker.mockRejectedValue(error);
  await expect(
    captureSeriesFrames(project, { singleWorker: true }),
  ).rejects.toThrow(error);
  expect(worker).toHaveBeenCalledTimes(1);
  expect(worker.mock.calls[0]![0].env?.PRODUCER_BROWSER_GPU_MODE).toBe(
    "software",
  );
});
it("leaves other failures alone", async () => {
  worker.mockRejectedValue(new Error("encoder failed"));
  await expect(captureSeriesFrames(project, {})).rejects.toThrow(
    "encoder failed",
  );
  expect(worker).toHaveBeenCalledTimes(1);
});
it("stops if the recovery worker also fails to capture", async () => {
  worker.mockRejectedValue(error);
  await expect(captureSeriesFrames(project, {})).rejects.toThrow(error);
  expect(worker).toHaveBeenCalledTimes(2);
});
it("still rejects broken scenes on the second attempt", async () => {
  worker
    .mockRejectedValueOnce(error)
    .mockImplementationOnce(async ({ onLog }) => {
      onLog?.("[Browser:PAGEERROR] broken scene");
    });
  await expect(captureSeriesFrames(project, {})).rejects.toThrow(
    "broken scene",
  );
  expect(worker).toHaveBeenCalledTimes(2);
});
it("respects cancellation between attempts", async () => {
  const controller = new AbortController();
  worker.mockImplementationOnce(async () => {
    controller.abort();
    throw error;
  });
  await expect(
    captureSeriesFrames(project, { signal: controller.signal }),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(worker).toHaveBeenCalledTimes(1);
});
