// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  promises as fs,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { compileSeries } from "@/series/compile";
import { geoBoard } from "@/series/geo-start";
import { cachedSynth } from "@/series/voice";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/library/repositories/production-jobs", () => ({
  enqueueProductionJob: vi.fn(),
  getProductionJob: vi.fn(async () => null),
  upsertProductionJobStep: vi.fn(),
}));
// A stand-in voice: speech-like noise, 0.06 s a word, so no model is needed.
const calls: string[] = [];
const beforeSynth = vi.fn<() => Promise<void>>();
vi.mock("@/library/series-voice", () => ({
  seriesPhonemes: async () => "",
  seriesSynth: async (voiceId: string, speed: number) =>
    cachedSynth(
      async (text: string) => {
        calls.push(`${voiceId}:${text}`);
        await beforeSynth();
        const n = Math.round(text.split(/\s+/).length * 0.06 * 24000);
        let seed = 7;
        return Float32Array.from({ length: n }, () => {
          seed = (seed * 1103515245 + 12345) >>> 0;
          return ((seed / 2 ** 32) * 2 - 1) * 0.3;
        });
      },
      voiceId + "|" + speed,
      path.join(dir, "takes"),
      (text) => [text],
    ),
}));

const preview = await import("@/library/series-preview");
const store = await import("@/library/series-episodes");

const repo = process.cwd();
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "reel-series-preview-"));
  mkdirSync(path.join(dir, "examples", "series"), { recursive: true });
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  calls.length = 0;
  beforeSynth.mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

async function until(id: string) {
  for (let i = 0; i < 200; i++) {
    const v = await preview.getSeriesPreview(id);
    if (!v.busy) return v;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("the preview never finished voicing");
}

it.each(["finishes", "fails"])(
  "voices only the latest edit when the previous take %s after the edit",
  async (outcome) => {
    const draft = (text: string, mark = "Pilot") => ({
      version: 1,
      kind: "series-episode",
      series: "glimpse",
      episode: { mark },
      scenes: [
        {
          id: "s01",
          slug: "intro",
          format: "sting",
          data: { flow: false }, // one synthesis per line
          lines: [{ text }],
        },
      ],
    });
    const original = draft("Original line.");
    const { id } = await store.createSeriesEpisode({ episode: original });
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    let latestState: string | undefined;
    beforeSynth
      .mockImplementationOnce(async () => {
        started.resolve();
        await release.promise;
        if (outcome === "fails") throw new Error("Failed old take");
      })
      .mockImplementationOnce(async () => {
        latestState = (await preview.getSeriesPreview(id)).scenes[0]?.state;
      });

    expect((await preview.startSeriesPreview(id, original)).ok).toBe(true);
    await started.promise;
    const visual = await preview.startSeriesPreview(
      id,
      draft("Original line.", "Updated"),
    );
    await preview.startSeriesPreview(id, draft("Intermediate line."));
    const edited = await preview.startSeriesPreview(id, draft("Final line."));
    release.resolve();
    const finished = await until(id);

    expect(visual.scenes[0]?.state).toBe("voicing");
    expect(edited.scenes[0]?.state).toBe("queued");
    expect(calls).toEqual(["af_heart:Original line.", "af_heart:Final line."]);
    expect(latestState).toBe("voicing");
    expect(finished.scenes[0]?.state).toBe("ready");
    expect(finished.scenes[0]?.audio).toMatch(/\/mix\.wav$/);
  },
);

it("redraws a changed route, map title and camera while reusing the voiced scene", async () => {
  const { episode } = compileSeries(
    geoBoard(
      "An island crossing",
      "9:16",
      "We follow a ferry across the Baltic.",
      "dark",
      [{ place: "Helsinki" }, { place: "Tallinn" }],
    ),
  );
  const { id } = await store.createSeriesEpisode({ episode });
  expect((await preview.startSeriesPreview(id, episode)).ok).toBe(true);
  const original = (await until(id)).scenes[0]!;
  expect(original.state).toBe("ready");
  expect(original.audio).toMatch(/\/mix\.wav$/);
  const takes = [...calls];
  expect(takes.length).toBeGreaterThan(0);
  const edited = structuredClone(episode);
  const el = edited.scenes[0]!.compose!.elements[0]!;
  if (el.type !== "recipe" || el.recipe !== "vector-map")
    throw new Error("Expected a map");
  el.map.title = "The return crossing";
  el.map.stops.reverse();
  el.map.camera = [{ kind: "focus", at: { line: 0 }, dur: 1, stop: 1 }];
  el.map.reducedMotion = true;
  const updated = await preview.startSeriesPreview(id, edited);
  expect(updated.busy).toBe(false);
  expect(updated.scenes[0]).toMatchObject({
    state: "ready",
    audio: original.audio,
  });
  expect(updated.scenes[0]!.page).not.toBe(original.page);
  expect(await preview.seriesPreviewPage(id, original.id)).toContain(
    "The return crossing",
  );
  expect(calls).toEqual(takes);
});

it("plays a draft at once, voices it scene by scene, and re-voices only what is heard", async () => {
  const pilot = JSON.parse(
    readFileSync(
      path.join(repo, "examples", "series", "stickman-pilot.json"),
      "utf8",
    ),
  ) as {
    scenes: Array<Record<string, unknown> & { id: string }>;
    score: { moments: unknown[] };
    episode: { hud: unknown[] };
  };
  // the title card, the cold open and the end card keep it quick
  pilot.scenes = pilot.scenes.filter((s) =>
    ["s00", "s01", "s08"].includes(s.id),
  );
  pilot.score.moments = [];
  pilot.episode.hud = [];
  const created = await store.createSeriesEpisode({ episode: pilot });
  const id = created.id;

  // every scene plays at once, in draft, the watched one first in the queue
  const started = await preview.startSeriesPreview(id, pilot, "s01");
  expect(started.ok).toBe(true);
  expect(started.scenes.map((s) => s.id)).toEqual(["s00", "s01", "s08"]);
  expect(
    started.scenes.every((s) => s.dur > 0 && s.page.includes("/preview/")),
  ).toBe(true);
  const page = await preview.seriesPreviewPage(id, "s01");
  expect(page).toContain('COMPOSE("s01"');

  const done = await until(id);
  expect(done.scenes.map((s) => s.state)).toEqual(["ready", "ready", "ready"]);
  const s01 = done.scenes[1]!;
  expect(s01.cues.length).toBeGreaterThan(0);
  expect(s01.cues[0]!.end).toBeGreaterThan(s01.cues[0]!.start);
  expect(s01.cues.at(-1)!.end).toBeLessThanOrEqual(s01.dur);
  expect(s01.cues).not.toEqual(started.scenes[1]!.cues);
  expect(s01.audio).toMatch(/^\/media\/series\/.+\/mix\.wav$/);
  const wav = path.join(dir, s01.audio!.replace(/^\/media\//, "media/"));
  expect(existsSync(wav)).toBe(true);
  // Ana's lines in her voice, Bob's in his
  expect(calls.some((c) => c.startsWith("af_heart:"))).toBe(true);
  expect(calls.some((c) => c.startsWith("am_michael:"))).toBe(true);

  // a visual edit keeps the voiced scene; a reworded line voices that scene again
  const count = calls.length;
  const moved = structuredClone(pilot);
  const compose = moved.scenes[1]!.compose as {
    elements: Array<Record<string, unknown>>;
  };
  compose.elements[0]!.tags = false;
  const visual = await preview.startSeriesPreview(id, moved, "s01");
  expect(visual.scenes[1]!.state).toBe("ready");
  expect(visual.scenes[1]!.page).not.toBe(s01.page);
  expect(visual.busy).toBe(false);
  expect(calls).toHaveLength(count);

  const reworded = structuredClone(moved);
  (reworded.scenes[1]!.lines as Array<{ text: string }>)[0]!.text =
    "Ana! The website is down.";
  const again = await preview.startSeriesPreview(id, reworded, "s01");
  expect(again.scenes[1]!.state).not.toBe("ready");
  expect(again.scenes[0]!.state).toBe("ready");
  expect((await until(id)).scenes[1]!.state).toBe("ready");

  expect(calls.slice(count)).toEqual([
    expect.stringContaining("Ana! The website is down."),
  ]);

  // a broken draft comes back with its issues and is not previewed
  const broken = await preview.startSeriesPreview(id, { scenes: [] }, "s01");
  expect(broken.ok).toBe(false);
  expect(broken.issues.length).toBeGreaterThan(0);
});

it("publishes one complete preview during overlapping short and long auditions", async () => {
  const base = compileSeries(
    JSON.parse(
      readFileSync(
        path.join(repo, "examples/series/growth/lost-phone.json"),
        "utf8",
      ),
    ),
  ).episode;
  const { id } = await store.createSeriesEpisode({ episode: base });
  const variants = ["A", "Much longer take", "Different", "X"].map((mark) => ({
    ...base,
    episode: { ...base.episode, mark },
  }));
  const replace = vi
    .spyOn(fs, "rename")
    .mockRejectedValueOnce(
      Object.assign(new Error("Temporary sharing violation"), {
        code: "EPERM",
      }),
    );
  await Promise.all(variants.map((ep) => preview.startSeriesPreview(id, ep)));
  expect(replace).toHaveBeenCalled();
  const last = JSON.parse(
    readFileSync(
      path.join(store.seriesEpisodeDir(id), "preview", "episode.json"),
      "utf8",
    ),
  );
  expect(last.episode.mark).toBe("X");
  expect((await until(id)).ok).toBe(true);
});
