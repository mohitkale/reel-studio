// @vitest-environment node
import {
  copyFileSync,
  readFileSync,
  statSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { editorRevision } from "@/series/episode-revision";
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

const { createSeriesTrailer } = await import("@/library/series-trailer");
const {
  createSeriesEpisode,
  addSeriesMedia,
  seriesEpisodeDir,
  deleteSeriesEpisode,
  deleteSeriesRender,
  seriesRenderFilePath,
  episodeRendersFolder,
  legacySeriesMediaKey,
  exportSeriesRender,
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

  it("keeps an assistant revision when an older browser draft tries to save", async () => {
    const first = await createSeriesEpisode({
      episode: { title: "Open draft", scenes: [] },
    });
    const revision = await editorRevision(JSON.stringify(first.json));
    await updateSeriesEpisode(first.id, {
      episode: { title: "New words" },
      revision,
    });
    await expect(
      updateSeriesEpisode(first.id, {
        episode: { title: "Stale words" },
        revision,
      }),
    ).rejects.toThrow(/episode changed/);
    expect((await getSeriesEpisode(first.id)).json).toEqual({
      title: "New words",
    });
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

  it("copies the local MP4 path and deletes only the selected finished version", async () => {
    const { id } = await createSeriesEpisode({
      episode: await readSeriesExample("glimpse-elements-demo"),
    });
    const { jobId } = await submitSeriesRender(id, "preview");
    const base = path.join(seriesEpisodeDir(id), "renders", jobId);
    mkdirSync(path.dirname(base), { recursive: true });
    const outputs = [
      ".mp4",
      ".thumbnail.jpg",
      ".sheet.jpg",
      ".remix.json",
      ".youtube.mp4",
      ".youtube.thumb.jpg",
    ];
    for (const suffix of [...outputs, ".notes.txt"])
      writeFileSync(base + suffix, "fixture");
    await expect(deleteSeriesRender(id, jobId)).rejects.toThrow(/finished/);
    await expect(seriesRenderFilePath(id, jobId)).rejects.toThrow(
      /unavailable/,
    );
    const job = jobs.get(jobId)!;
    job.state = "succeeded";
    job.steps = [
      {
        key: "render_export",
        detailJson: JSON.stringify({ video: `renders/${jobId}.mp4` }),
      },
    ];
    const next = await submitSeriesRender(id, "high");
    expect(await seriesRenderFilePath(id, jobId)).toBe(
      path.join(
        path.dirname(base),
        "glimpse-demo-the-building-blocks-v1-preview.mp4",
      ),
    );
    await expect(deleteSeriesRender(id, "../episode")).rejects.toThrow(
      /not found/,
    );
    // Simulate a failed unlink. The MP4 remains visible for a safe retry.
    rmSync(base + ".sheet.jpg");
    mkdirSync(base + ".sheet.jpg");
    await expect(deleteSeriesRender(id, jobId)).rejects.toThrow();
    expect(await seriesRenderFilePath(id, jobId)).toBe(
      path.join(
        path.dirname(base),
        "glimpse-demo-the-building-blocks-v1-preview.mp4",
      ),
    );
    rmSync(base + ".sheet.jpg", { recursive: true });
    await deleteSeriesRender(id, jobId);
    await deleteSeriesRender(id, jobId);
    for (const suffix of outputs) expect(existsSync(base + suffix)).toBe(false);
    expect(existsSync(base + ".notes.txt")).toBe(true);
    await expect(seriesRenderFilePath(id, jobId)).rejects.toThrow(/not found/);
    expect((await getSeriesEpisode(id)).renders).toEqual([
      expect.objectContaining({ jobId: next.jobId, version: 2 }),
    ]);
    expect((await listSeriesEpisodes())[0]?.latestVideoUrl).toBeNull();
  });

  it("opens the episode folder, retains older media links and uses the selected platform as the primary video", async () => {
    const { id } = await createSeriesEpisode({
      name: "The Napkin",
      episode: await readSeriesExample("glimpse-elements-demo"),
    });
    const { jobId } = await submitSeriesRender(
      id,
      "high",
      undefined,
      "youtube",
    );
    const folder = path.join(seriesEpisodeDir(id), "renders");
    mkdirSync(folder);
    const old = path.join(folder, jobId);
    writeFileSync(old + ".mp4", "old generic");
    writeFileSync(old + ".youtube.mp4", "platform encode");
    writeFileSync(old + ".youtube.thumb.jpg", "platform thumbnail");
    writeFileSync(old + ".remix.json", "{}");
    writeFileSync(old + ".notes.txt", "creator notes");
    const job = jobs.get(jobId)!;
    job.state = "succeeded";
    job.steps = [
      {
        key: "render_export",
        detailJson: JSON.stringify({ video: "renders/" + jobId + ".mp4" }),
      },
    ];
    const primary = path.join(folder, "the-napkin-v1-high.youtube.mp4");
    expect(await seriesRenderFilePath(id, jobId)).toBe(primary);
    expect((await getSeriesRender(id, jobId)).sizeBytes).toBe(15);
    expect(await episodeRendersFolder(id, jobId)).toBe(folder);
    expect(existsSync(old + ".youtube.mp4")).toBe(false);
    expect(readFileSync(old + ".notes.txt", "utf8")).toBe("creator notes");
    expect(readFileSync(primary, "utf8")).toBe("platform encode");
    const prefix = ["series", id, "renders"];
    expect(
      await legacySeriesMediaKey([...prefix, jobId + ".youtube.thumb.jpg"]),
    ).toBe([...prefix, "the-napkin-v1-high.youtube.thumb.jpg"].join("/"));
    expect(
      await legacySeriesMediaKey([...prefix, jobId + ".notes.txt"]),
    ).toBeNull();
    rmSync(path.join(folder, "the-napkin-v1-high.mp4"));
    expect(await seriesRenderFilePath(id, jobId)).toBe(primary);
    const unchanged = await exportSeriesRender(id, jobId, "youtube");
    expect(unchanged.export.videoUrl).toBe(unchanged.render.videoUrl);
    await deleteSeriesRender(id, jobId);
    expect(existsSync(primary)).toBe(false);
    expect(await legacySeriesMediaKey([...prefix, jobId + ".mp4"])).toBeNull();
  });

  it("clips the selected finished MP4 with audio and padding, and keeps its original upload", async () => {
    const { id } = await createSeriesEpisode({
      name: "Demo",
      episode: await readSeriesExample("glimpse-elements-demo"),
    });
    const cover = readFileSync(
      path.join(repo, "docs/assets/examples/landscape-demo.jpg"),
    );
    await setSeriesCover(id, { bytes: cover, ext: ".jpg" });
    const { jobId } = await submitSeriesRender(id, "preview");
    const folder = path.join(seriesEpisodeDir(id), "renders");
    mkdirSync(folder, { recursive: true });
    const source = path.join(folder, jobId + ".mp4");
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=s=320x180:r=20",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440",
      "-t",
      "2",
      "-c:v",
      "libx264",
      "-c:a",
      "aac",
      source,
    ]);
    const job = jobs.get(jobId)!;
    job.state = "succeeded";
    job.steps = [
      {
        key: "render_export",
        detailJson: JSON.stringify({ video: `renders/${jobId}.mp4` }),
      },
    ];
    const file = await seriesRenderFilePath(id, jobId);
    expect(path.basename(file)).toBe("demo-v1-preview.mp4");
    expect(readFileSync(file.replace(".mp4", ".thumbnail.jpg"))).toEqual(cover);
    expect((await getSeriesRender(id, jobId)).sizeBytes).toBe(
      statSync(source).size,
    );
    await updateSeriesEpisode(id, { name: "New title" });
    expect(await seriesRenderFilePath(id, jobId)).toBe(file);
    const opts = { start: 0.5, duration: 0.75, aspect: "9:16" as const };
    const { url } = await createSeriesTrailer(id, jobId, opts);
    const clip = path.join(path.dirname(file), path.basename(url));
    const info = JSON.parse(
      execFileSync(
        "ffprobe",
        ["-v", "error", "-show_streams", "-show_format", "-of", "json", clip],
        { encoding: "utf8" },
      ),
    );
    expect(info.streams).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ codec_type: "audio" }),
        expect.objectContaining({ width: 180, height: 320 }),
      ]),
    );
    expect(Number(info.format.duration)).toBeCloseTo(1.6 + 0.75, 1);
    const pixel = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-i",
      clip,
      "-frames:v",
      "1",
      "-vf",
      "crop=2:2:88:0",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "pipe:1",
    ]);
    expect(Math.max(...pixel)).toBeLessThan(10);
    expect(await createSeriesTrailer(id, jobId, opts)).toEqual({ url });
    expect((await getSeriesRender(id, jobId)).trailers).toEqual([url]);
    await expect(
      createSeriesTrailer(id, jobId, { ...opts, start: 2 }),
    ).rejects.toThrow(/duration/);
    const branded = await createSeriesTrailer(id, jobId, {
      ...opts,
      outro: { title: "More", subtitle: "Follow us" },
    });
    expect(branded.url).not.toBe(url);
    expect((await getSeriesRender(id, jobId)).trailers).toContain(branded.url);
    // A silent card can leave a valid AAC stream with no samples in the story.
    const samples = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-i",
      path.join(folder, path.basename(branded.url)),
      "-ss",
      "1.8",
      "-t",
      "0.3",
      "-vn",
      "-ac",
      "1",
      "-f",
      "s16le",
      "pipe:1",
    ]);
    expect(samples.length).toBeGreaterThan(24000);
    expect(
      new Int16Array(
        samples.buffer,
        samples.byteOffset,
        samples.length / 2,
      ).some((sample) => Math.abs(sample) > 500),
    ).toBe(true);
    expect(
      Number(
        execFileSync(
          "ffprobe",
          [
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            path.join(folder, path.basename(branded.url)),
          ],
          { encoding: "utf8" },
        ),
      ),
    ).toBeCloseTo(1.6 + 0.75 + 4, 1);
    expect(readFileSync(file)).toEqual(readFileSync(source));
    await deleteSeriesRender(id, jobId);
    expect(existsSync(clip)).toBe(false);
  });

  it("joins the hook and its explanation to a later cliffhanger with audio", async () => {
    const { id } = await createSeriesEpisode({
      name: "Scene test",
      episode: await readSeriesExample("glimpse-elements-demo"),
    });
    const { jobId } = await submitSeriesRender(
      id,
      "draft",
      undefined,
      "youtube",
    );
    const folder = path.join(seriesEpisodeDir(id), "renders");
    mkdirSync(folder, { recursive: true });
    const base = path.join(folder, "scene-test-v1-draft");
    const file = base + ".youtube.mp4";
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=red:s=160x90:r=25:d=1[r];color=green:s=160x90:r=25:d=1[g];color=white:s=160x90:r=25:d=1[w];color=blue:s=160x90:r=25:d=1[b];[r][g][w][b]concat=n=4:v=1:a=0",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=4",
      "-c:v",
      "libx264",
      "-c:a",
      "aac",
      file,
    ]);
    const job = jobs.get(jobId)!;
    job.state = "succeeded";
    job.steps = [
      {
        key: "render_export",
        detailJson: JSON.stringify({ video: "renders/" + path.basename(file) }),
      },
    ];
    const options = { duration: 3.1, aspect: "16:9" as const };
    await expect(createSeriesTrailer(id, jobId, options)).rejects.toThrow(
      /Exact time range/,
    );
    const scenes = Array.from({ length: 4 }, (_, i) => ({
      id: "s0" + i,
      slug: ["hook", "explanation", "call", "cliff"][i]!,
      start: i,
      dur: 1,
      lines: [],
    }));
    writeFileSync(
      base + ".remix.json",
      JSON.stringify({
        timeline: { total: 4, scenes },
        episode: {
          scenes: scenes.map(({ id }) => ({ id, format: "compose" })),
        },
      }),
    );
    const result = await createSeriesTrailer(id, jobId, options);
    expect(result.sceneIds).toEqual(["s00", "s01", "s03"]);
    expect(result.duration).toBe(3);
    const trailer = path.join(folder, path.basename(result.url));
    const info = JSON.parse(
      execFileSync(
        "ffprobe",
        [
          "-v",
          "error",
          "-show_streams",
          "-show_format",
          "-of",
          "json",
          trailer,
        ],
        { encoding: "utf8" },
      ),
    );
    expect(Number(info.format.duration)).toBeCloseTo(3, 1);
    expect(
      info.streams.map((s: { codec_name: string }) => s.codec_name),
    ).toEqual(["h264", "aac"]);
    const pixel = (at: string) =>
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-ss",
        at,
        "-i",
        trailer,
        "-frames:v",
        "1",
        "-vf",
        "scale=1:1",
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
        "pipe:1",
      ]);
    expect(pixel("0.5")[0]).toBeGreaterThan(230);
    expect(pixel("1.5")[1]).toBeGreaterThan(100);
    expect(pixel("2.5")[2]).toBeGreaterThan(230);
    expect((await getSeriesRender(id, jobId)).trailers).toContain(result.url);
    await deleteSeriesRender(id, jobId);
    expect(existsSync(trailer)).toBe(false);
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

    expect((await listSeriesEpisodes())[0]).toMatchObject({
      hasNarration: true, renderState: "running", latestVideoUrl: null,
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
      videoUrl: `/media/series/${id}/renders/glimpse-demo-the-building-blocks-v1-draft.mp4`,
      thumbnailUrl: null,
      durationSeconds: 44.1,
    });
    const [summary] = await listSeriesEpisodes();
    expect(summary).toMatchObject({ renderState: "succeeded", latestVideoUrl: done.videoUrl });
    // The finished render no longer blocks a new one.
    await expect(submitSeriesRender(id)).resolves.toMatchObject({
      state: "queued",
    });
  });
});
