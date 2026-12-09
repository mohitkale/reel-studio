// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const generatePlan = vi.fn();
vi.mock("@/providers/ai/registry", () => ({
  getAIProvider: () => ({ isConfigured: () => true, generatePlan }),
}));

const { createSeriesLanguageVersion, seriesLanguageSource } =
  await import("@/library/series-language");
const store = await import("@/library/series-episodes");

const repo = process.cwd();
const example = JSON.parse(
  readFileSync(path.join(repo, "examples", "series", "topn-demo.json"), "utf8"),
);
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "reel-series-language-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  generatePlan.mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

it("makes a translated copy by hand, with the source's media, and leaves the source alone", async () => {
  const src = await store.createSeriesEpisode({
    episode: example,
    name: "Fast",
  });
  const media = path.join(store.seriesEpisodeDir(src.id), "media");
  mkdirSync(media, { recursive: true });
  writeFileSync(path.join(media, "logo.png"), "png");
  const view = await seriesLanguageSource(src.id, "Italian");
  expect(view.voiceId).toBe("if_sara");
  expect(view.prompt).toMatch(/into Italian/);
  const r = await createSeriesLanguageVersion(src.id, {
    language: "it",
    lines: view.lines.map((_, i) => `Riga ${i + 1}.`),
  });
  expect(r.episode.name).toBe("Fast (it)");
  expect(r.episode.id).not.toBe(src.id);
  expect(r.episode.issues).toEqual([]);
  expect(r.voiceId).toBe("if_sara");
  expect(
    existsSync(
      path.join(store.seriesEpisodeDir(r.episode.id), "media", "logo.png"),
    ),
  ).toBe(true);
  const again = await store.getSeriesEpisode(src.id);
  expect(JSON.stringify(again.json)).toBe(JSON.stringify(example));
  await expect(
    createSeriesLanguageVersion(src.id, { language: "it" }),
  ).rejects.toThrow(/translated lines, or a providerId/);
});

it("translates with an AI provider in batches of twenty", async () => {
  const src = await store.createSeriesEpisode({ episode: example });
  generatePlan.mockImplementation(async (req: { brief: string }) => ({
    scenes: (JSON.parse(req.brief) as Array<{ text: string }>).map((p) => ({
      text: `ES ${p.text}`,
    })),
  }));
  const r = await createSeriesLanguageVersion(src.id, {
    language: "es",
    providerId: "openai",
  });
  const json = r.episode.json as {
    episode: { mark: string };
    scenes: Array<{ lines: Array<{ text: string }> }>;
  };
  expect(json.scenes[0]!.lines[0]!.text).toMatch(/^ES /);
  expect(json.episode.mark).toMatch(/^ES /);
  expect(generatePlan.mock.calls[0]![0]).toMatchObject({
    mode: "translate",
    translationLanguage: "es",
  });
});
