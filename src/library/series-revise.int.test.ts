// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const preview = vi.hoisted(() => ({
  has: vi.fn(() => false),
  start: vi.fn(async () => ({ ok: true, scenes: [], busy: true })),
}));
vi.mock("@/library/series-preview", () => ({
  hasSeriesPreview: preview.has,
  startSeriesPreview: preview.start,
}));

const { reviseSeriesEpisode } = await import("@/library/series-revise");
const store = await import("@/library/series-episodes");

const repo = process.cwd();
const example = JSON.parse(
  readFileSync(path.join(repo, "examples", "series", "topn-demo.json"), "utf8"),
);
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "reel-series-revise-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  preview.has.mockReset().mockReturnValue(false);
  preview.start.mockClear();
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

const saved = async (id: string) =>
  (await store.getSeriesEpisode(id)).json as {
    scenes: Array<{ id: string; lines: Array<{ text: string }> }>;
  };

it("prompts for a scoped revision, then checks, saves and reports it scene by scene", async () => {
  const ep = await store.createSeriesEpisode({ episode: example, name: "T" });
  const asked = await reviseSeriesEpisode(ep.id, {
    instructions: "Punchier cheetah line",
    scenes: ["s02"],
  });
  expect(asked).toMatchObject({ mode: "prompt", scenes: ["s02"] });
  expect(asked.mode === "prompt" && asked.prompt).toMatch(
    /Change only these scenes \(s02\)/,
  );
  await expect(
    reviseSeriesEpisode(ep.id, { instructions: "x", scenes: ["s09"] }),
  ).rejects.toThrow(/No scene "s09"/);

  const patch = [
    {
      op: "replace" as const,
      path: "/scenes/@s02/lines/0/text",
      value: "Two. Cheetah!",
    },
  ];
  const checked = await reviseSeriesEpisode(ep.id, {
    patch,
    scenes: ["s02"],
    checkOnly: true,
  });
  expect(checked).toMatchObject({ mode: "checked", saved: false });
  expect((await saved(ep.id)).scenes[1]!.lines[0]!.text).toBe(
    "Number two. The cheetah.",
  );

  const done = await reviseSeriesEpisode(ep.id, { patch, scenes: ["s02"] });
  expect(done).toMatchObject({
    mode: "revised",
    saved: true,
    preview: false,
    changes: {
      unchanged: ["s01", "s03", "s04"],
      revoiced: ["s02"],
      visual: [],
    },
  });
  expect((await saved(ep.id)).scenes[1]!.lines[0]!.text).toBe("Two. Cheetah!");
  expect(preview.start).not.toHaveBeenCalled();
  // the rest of the file is as it was
  const after = await saved(ep.id);
  expect({
    ...after,
    scenes: after.scenes.filter((s) => s.id !== "s02"),
  }).toEqual({
    ...example,
    scenes: example.scenes.filter((s: { id: string }) => s.id !== "s02"),
  });
});

it("saves nothing when the patch fails or the result does not check out, and refreshes a preview", async () => {
  const ep = await store.createSeriesEpisode({ episode: example, name: "T" });
  await expect(
    reviseSeriesEpisode(ep.id, {
      patch: [{ op: "replace", path: "/scenes/@s02/lines/0/text", value: "x" }],
      scenes: ["s01"],
    }),
  ).rejects.toThrow(/outside the scenes in scope/);
  const bad = await reviseSeriesEpisode(ep.id, {
    patch: [{ op: "replace", path: "/scenes/@s01/format", value: "custom" }],
  });
  expect(bad).toMatchObject({ mode: "invalid", saved: false });
  expect((await saved(ep.id)).scenes[0]).toEqual(example.scenes[0]);

  preview.has.mockReturnValue(true);
  const r = await reviseSeriesEpisode(ep.id, {
    patch: [
      {
        op: "replace",
        path: "/scenes/@s03/compose/elements/0/title",
        value: "Falcon",
      },
      {
        op: "replace",
        path: "/scenes/@s04/lines/0/text",
        value: "Did you know? Three hearts.",
      },
    ],
  });
  expect(r).toMatchObject({
    mode: "revised",
    preview: true,
    changes: { visual: ["s03"], revoiced: ["s04"] },
  });
  // only s04 needs voicing; the preview starts there
  expect(preview.start).toHaveBeenCalledWith(ep.id, expect.anything(), "s04");
});

it("revises the editor's unsaved draft when it is given", async () => {
  const ep = await store.createSeriesEpisode({ episode: example, name: "T" });
  const draft = structuredClone(example);
  draft.scenes[0].lines[0].text = "Unsaved edit.";
  const r = await reviseSeriesEpisode(ep.id, {
    episode: draft,
    patch: [
      { op: "replace", path: "/scenes/@s02/lines/0/text", value: "Two." },
    ],
  });
  const json = (await saved(ep.id)).scenes;
  expect(json[0]!.lines[0]!.text).toBe("Unsaved edit.");
  expect(json[1]!.lines[0]!.text).toBe("Two.");
  expect(r.mode === "revised" && r.changes.revoiced).toEqual(["s02"]);
});
