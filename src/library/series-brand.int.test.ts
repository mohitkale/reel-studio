// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const assets: Record<string, { path: string }> = {
  logo: { path: "uploads/logo.png" },
  intro: { path: "uploads/intro.mp3" },
  doc: { path: "uploads/notes.pdf" },
};
vi.mock("@/library/db", () => ({
  prisma: {
    asset: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        assets[where.id] ? { id: where.id, ...assets[where.id] } : null,
      ),
    },
    brandKit: {
      findUnique: vi.fn(async () => ({
        id: "kit1",
        logoAssetId: "logo",
        introStingAssetId: "intro",
        outroStingAssetId: "doc",
      })),
    },
  },
}));
vi.mock("@/library/storage", () => ({
  getAssetStore: () => ({
    get: async (p: string) => Buffer.from(`bytes of ${p}`),
  }),
}));
vi.mock("@/library/repositories/brandkits", () => ({
  getBrandKit: vi.fn(async (id: string) =>
    id === "kit1"
      ? {
          id: "kit1",
          name: "Coral Harbor",
          handle: "@coral",
          tokens: {
            background: "#0b1020",
            foreground: "#f5f5f5",
            accent: "#ff6b4a",
            accentSecondary: "#ffd166",
            fontFamily: "Archivo Black, sans-serif",
          },
        }
      : null,
  ),
}));

const { applySeriesBrandKit } = await import("@/library/series-brand");
const store = await import("@/library/series-episodes");

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "reel-series-brand-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

const episode = {
  version: 1,
  kind: "series-episode",
  series: "glimpse",
  episode: { mark: "Brand test" },
  scenes: [
    { id: "s01", slug: "hi", format: "compose", lines: [{ text: "Hi." }] },
    {
      id: "s02",
      slug: "end",
      format: "end",
      lines: [{ text: "Bye." }],
      data: { by: "Mohit.", note: "n" },
    },
  ],
};

it("puts a brand kit on an episode, copies its files and takes it off again", async () => {
  const ep = await store.createSeriesEpisode({ episode });
  const r = await applySeriesBrandKit(ep.id, "kit1");
  expect(r.brand).toEqual({
    kit: "kit1",
    name: "Coral Harbor",
    handle: "@coral",
    font: "Archivo Black",
    colors: {
      accent: "#ff6b4a",
      accent2: "#ffd166",
      background: "#0b1020",
      text: "#f5f5f5",
    },
    logo: "media/brand-logo.png",
    intro: "media/brand-intro.mp3",
  });
  const folder = store.seriesEpisodeDir(ep.id);
  expect(
    readFileSync(path.join(folder, "media", "brand-logo.png"), "utf8"),
  ).toBe("bytes of uploads/logo.png");
  expect(existsSync(path.join(folder, "media", "brand-outro.pdf"))).toBe(false);
  const saved = (await store.getSeriesEpisode(ep.id)).json as typeof episode & {
    brand?: unknown;
  };
  expect(saved.scenes[1]!.data!.by).toBe("@coral");
  expect(r.issues.filter((i) => i.path.startsWith("brand"))).toEqual([]);

  // a draft with unsaved edits gets the brand too
  const draft = { ...episode, episode: { mark: "Edited" } };
  const d = await applySeriesBrandKit(ep.id, "kit1", draft);
  expect((d.json as typeof draft).episode.mark).toBe("Edited");

  const off = await applySeriesBrandKit(ep.id, null);
  expect(off.brand).toBeNull();
  expect(off.json).not.toHaveProperty("brand");
  await expect(applySeriesBrandKit(ep.id, "nope")).rejects.toThrow(
    /No such brand kit/,
  );
});
