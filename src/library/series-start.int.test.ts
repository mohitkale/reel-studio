// @vitest-environment node
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const enqueue = vi.hoisted(() => vi.fn());
vi.mock("@/library/series-readiness", () => ({
  requireSeriesReadiness: vi.fn(),
}));
vi.mock("@/library/repositories/production-jobs", () => ({
  enqueueProductionJob: enqueue,
  getProductionJob: vi.fn(async () => null),
  upsertProductionJobStep: vi.fn(),
}));

const { startSeriesEpisode } = await import("@/library/series-start");
const store = await import("@/library/series-episodes");

const repo = process.cwd();
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "reel-series-start-"));
  mkdirSync(path.join(dir, "examples", "series"), { recursive: true });
  mkdirSync(path.join(dir, "docs"), { recursive: true });
  for (const f of readdirSync(path.join(repo, "examples", "series")))
    if (f.endsWith(".json"))
      copyFileSync(
        path.join(repo, "examples", "series", f),
        path.join(dir, "examples", "series", f),
      );
  copyFileSync(
    path.join(repo, "docs", "SERIES.md"),
    path.join(dir, "docs", "SERIES.md"),
  );
  vi.spyOn(process, "cwd").mockReturnValue(dir);
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

it("builds from a form, plans from a topic, starts a showcase from its example", async () => {
  const built = await startSeriesEpisode({
    form: "quiz",
    aspect: "1:1",
    fields: {
      title: "Space quiz",
      q1: "Which planet has the shortest day?",
      q1_options: "Mercury | Jupiter",
      q1_answer: "Jupiter",
    },
  });
  expect(built).toMatchObject({ mode: "built", format: "quiz", aspect: "1:1" });
  expect(built.episode).toMatchObject({ ok: true, name: "Space quiz" });
  expect(
    (built.episode.json as { episode: { aspect: string } }).episode.aspect,
  ).toBe("1:1");

  const planned = await startSeriesEpisode({
    topic: "How a database index works, in plain words",
    aspect: "9:16",
  });
  expect(planned).toMatchObject({
    mode: "planned",
    format: "whiteboard",
    suggested: true,
  });
  expect(planned.prompt).toContain("Whiteboard");
  const skeleton = await store.getSeriesEpisode(planned.episode.id);
  expect(
    (skeleton.json as { episode: { aspect: string } }).episode.aspect,
  ).toBe("9:16");

  // an aspect the format does not have falls back to its own
  const showcase = await startSeriesEpisode({
    format: "building-blocks",
    aspect: "9:16",
  });
  expect(showcase).toMatchObject({ mode: "example", aspect: "16:9" });

  await expect(startSeriesEpisode({ format: "quiz" })).rejects.toThrow(
    /fill in one of its forms \(quiz\)/,
  );
  await expect(
    startSeriesEpisode({ form: "quiz", fields: { title: "T" } }),
  ).rejects.toThrow(/q1: Question 1 is required/);
}, 30_000);

it("queues a render of a built episode in the same call, and says why not for a planned one (M10.2)", async () => {
  enqueue.mockResolvedValue({ id: "job-m102" });
  const built = await startSeriesEpisode({
    form: "fact",
    fields: { fact: "Honey keeps for years.", source: "A food science text" },
    render: "check",
  });
  expect(built.render).toMatchObject({ jobId: "job-m102", quality: "check" });
  expect(enqueue).toHaveBeenLastCalledWith(
    expect.objectContaining({
      kind: "series_episode",
      inputSnapshot: expect.objectContaining({
        episodeId: built.episode.id,
        quality: "check",
      }),
    }),
  );
  const found = await store.findSeriesRender("job-m102");
  expect(found.episodeId).toBe(built.episode.id);
  await expect(store.findSeriesRender("nope")).rejects.toThrow(/not found/);
  const planned = await startSeriesEpisode({
    topic: "How a hash table works",
    format: "whiteboard",
    render: "check",
  });
  expect(planned.render).toBeUndefined();
  expect(planned.renderError).toMatch(/planned episode/);
});
