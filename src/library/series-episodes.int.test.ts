// @vitest-environment node
import {
  copyFileSync,
  readFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The job queue is a database; these tests cover the episode folder and how
// renders are queued and reported, with the queue replaced by an in-memory one.
const jobs = new Map<
  string,
  {
    id: string;
    kind: string;
    state: string;
    error: string | null;
    inputSnapshot: string;
    steps: Array<{ key: string; detailJson: string | null }>;
  }
>();
vi.mock("@/library/series-readiness", () => ({
  requireSeriesReadiness: vi.fn(),
}));
vi.mock("@/library/repositories/production-jobs", () => ({
  enqueueProductionJob: vi.fn(
    async (input: { kind: string; inputSnapshot: unknown }) => {
      const id = `job${jobs.size + 1}`;
      const job = {
        id,
        kind: input.kind,
        state: "queued",
        error: null,
        inputSnapshot: JSON.stringify(input.inputSnapshot),
        steps: [],
      };
      jobs.set(id, job);
      return job;
    },
  ),
  getProductionJob: vi.fn(async (id: string) => jobs.get(id) ?? null),
  upsertProductionJobStep: vi.fn(),
}));

const {
  createSeriesEpisode,
  addSeriesMedia,
  seriesEpisodeDir,
  deleteSeriesEpisode,
  getSeriesEpisode,
  getSeriesRender,
  listSeriesEpisodes,
  listSeriesExamples,
  readSeriesExample,
  setSeriesCover,
  submitSeriesRender,
  updateSeriesEpisode,
} = await import("@/library/series-episodes");

describe("series episode store", () => {
  const repo = process.cwd();
  let dir: string;

  beforeEach(() => {
    jobs.clear();
    dir = mkdtempSync(path.join(tmpdir(), "reel-series-store-"));
    mkdirSync(path.join(dir, "examples", "series"), { recursive: true });
    copyFileSync(
      path.join(repo, "examples", "series", "glimpse-elements-demo.json"),
      path.join(dir, "examples", "series", "glimpse-elements-demo.json"),
    );
    vi.spyOn(process, "cwd").mockReturnValue(dir);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("creates, lists, edits and deletes an episode from an example", async () => {
    expect(await listSeriesExamples()).toEqual([
      expect.objectContaining({ id: "glimpse-elements-demo", scenes: 7 }),
    ]);
    const created = await createSeriesEpisode({
      episode: await readSeriesExample("glimpse-elements-demo"),
    });
    expect(created.id).toMatch(/^ep_[a-z0-9]{10}$/);
    expect(created.name).toBe("Glimpse · Demo · The building blocks");
    expect(created.ok).toBe(true);
    expect(created.stats?.scenes).toBe(7);

    const json = created.json as { scenes: Array<{ lines: unknown[] }> };
    json.scenes[1]!.lines = [{ text: "One new line." }];
    const saved = await updateSeriesEpisode(created.id, {
      episode: json,
      name: "My demo",
    });
    expect(saved.name).toBe("My demo");
    expect((saved.json as typeof json).scenes[1]!.lines).toEqual([
      { text: "One new line." },
    ]);

    const list = await listSeriesEpisodes();
    expect(list).toEqual([
      expect.objectContaining({ id: created.id, name: "My demo", valid: true }),
    ]);

    await deleteSeriesEpisode(created.id);
    expect(await listSeriesEpisodes()).toEqual([]);
    await expect(getSeriesEpisode(created.id)).rejects.toThrow(/not found/);
  });

  it("returns portable MP4 paths for uploaded WebM clips", async () => {
    const { id } = await createSeriesEpisode({
      episode: await readSeriesExample("glimpse-elements-demo"),
    });
    const file = path.join(dir, "sample.webm");
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=red:s=160x90:r=8",
      "-t",
      "0.5",
      "-c:v",
      "libvpx",
      file,
    ]);
    const { src, kind } = await addSeriesMedia(id, {
      name: "sample.webm",
      bytes: readFileSync(file),
    });
    expect(kind).toBe("video");
    expect(src).toBe("media/sample.mp4");
    expect(
      readFileSync(path.join(seriesEpisodeDir(id), src)).toString(
        "ascii",
        4,
        8,
      ),
    ).toBe("ftyp");
  });

  it("keeps invalid JSON (so work is not lost) but will not render it", async () => {
    const created = await createSeriesEpisode({ episode: { scenes: "no" } });
    expect(created.ok).toBe(false);
    expect(created.issues.length).toBeGreaterThan(0);
    await expect(submitSeriesRender(created.id)).rejects.toThrow(
      /issue\(s\) to fix/,
    );
    expect(jobs.size).toBe(0);
  });

  it("rejects ids that could leave the series folder", async () => {
    await expect(getSeriesEpisode("../../etc")).rejects.toThrow(/not found/);
    await expect(getSeriesEpisode("ep_..%2f..%2f")).rejects.toThrow(
      /not found/,
    );
  });

  it("sets, replaces and clears the cover image", async () => {
    const { id } = await createSeriesEpisode({
      episode: await readSeriesExample("glimpse-elements-demo"),
    });
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
    const first = await setSeriesCover(id, { bytes: png, ext: ".png" });
    expect(first.coverUrl).toMatch(
      new RegExp(`^/media/series/${id}/cover-[a-z0-9]+\\.png$`),
    );
    await expect(
      setSeriesCover(id, { bytes: png, ext: ".gif" }),
    ).rejects.toThrow(/jpg, .png or .webp/);
    const cleared = await setSeriesCover(id, null);
    expect(cleared.coverUrl).toBeNull();
    const file = first.coverUrl!.split("/").pop()!;
    expect(existsSync(path.join(dir, "media", "series", id, file))).toBe(false);
  });

  it("leaves the queue and saved render history empty if offline prerequisites are missing", async () => {
    const { requireSeriesReadiness } = await import("./series-readiness");
    vi.mocked(requireSeriesReadiness).mockRejectedValueOnce(
      new Error("kokoro: restore the local cache"),
    );
    const { id } = await createSeriesEpisode({
      episode: await readSeriesExample("glimpse-elements-demo"),
    });
    await expect(submitSeriesRender(id)).rejects.toThrow("kokoro");
    expect(jobs.size).toBe(0);
    expect((await getSeriesEpisode(id)).renders).toEqual([]);
  });

  it("queues one render at a time with a snapshot of the saved JSON", async () => {
    const { id, json } = await createSeriesEpisode({
      episode: await readSeriesExample("glimpse-elements-demo"),
    });
    const render = await submitSeriesRender(id, "draft");
    expect(render).toMatchObject({ state: "queued", percent: 0 });
    const job = jobs.get(render.jobId)!;
    expect(job.kind).toBe("series_episode");
    expect(JSON.parse(job.inputSnapshot)).toEqual({
      episodeId: id,
      quality: "draft",
      episode: json,
    });
    await expect(submitSeriesRender(id)).rejects.toThrow(/already rendering/);

    // Progress through the stages maps onto one percentage.
    job.state = "running";
    job.steps = [
      {
        key: "render_export",
        detailJson: JSON.stringify({ stage: "render", progress: 0.5 }),
      },
    ];
    expect(await getSeriesRender(id, render.jobId)).toMatchObject({
      state: "running",
      stage: "render",
      percent: 49,
      videoUrl: null,
    });

    // A finished render links its files only when they are really there.
    mkdirSync(path.join(dir, "media", "series", id, "renders"), {
      recursive: true,
    });
    copyFileSync(
      path.join(repo, "examples", "series", "glimpse-elements-demo.json"),
      path.join(dir, "media", "series", id, "renders", `${render.jobId}.mp4`),
    );
    job.state = "succeeded";
    job.steps = [
      {
        key: "render_export",
        detailJson: JSON.stringify({
          stage: "finish",
          progress: 1,
          video: `renders/${render.jobId}.mp4`,
          thumbnail: `renders/${render.jobId}.thumbnail.jpg`,
          durationSeconds: 44.1,
        }),
      },
    ];
    const done = await getSeriesRender(id, render.jobId);
    expect(done).toMatchObject({
      percent: 100,
      videoUrl: `/media/series/${id}/renders/${render.jobId}.mp4`,
      thumbnailUrl: null,
      durationSeconds: 44.1,
    });
    const [summary] = await listSeriesEpisodes();
    expect(summary?.latestVideoUrl).toBe(done.videoUrl);
    // The finished render no longer blocks a new one.
    await expect(submitSeriesRender(id)).resolves.toMatchObject({
      state: "queued",
    });
  });
});
