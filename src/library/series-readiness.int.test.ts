// @vitest-environment node
import { tmpdir } from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { expect, it, vi } from "vitest";
import example from "../../examples/series/voices/local-english.json";
import { episodeSchema } from "@/series/schema";
import { seriesReadiness } from "./series-readiness";
import { voiceModelCacheDir } from "./voice-model";

vi.mock("./voice-model", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./voice-model")>()),
  voiceModelCacheDir: vi.fn(),
}));

it("reports actionable missing inputs without trying the network or creating a cache", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "series-offline-"));
  const network = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("unexpected external request"));
  try {
    vi.mocked(voiceModelCacheDir).mockResolvedValue(dir);
    vi.stubEnv("PATH", dir);
    vi.stubEnv(
      "PRODUCER_HEADLESS_SHELL_PATH",
      path.join(dir, "missing-chrome"),
    );
    const report = await seriesReadiness(episodeSchema.parse(example), dir);
    expect(report.ready).toBe(false);
    for (const component of ["ffmpeg", "ffprobe", "chrome", "kokoro"])
      expect(report.checks).toContainEqual({
        component,
        ready: false,
        remedy: expect.any(String),
      });
    expect(network).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  }
});
