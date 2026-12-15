// @vitest-environment node
import { mkdtemp, rm, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { it, expect, vi } from "vitest";
import script from "../../examples/series/storyboards/second-cup.json";
import caseStory from "../../examples/series/storyboards/case-lost-stamp.json";
import { runSeriesCompile } from "./series-compile";
import { getSeriesEpisode, updateSeriesEpisode } from "./series-episodes";
import { episodeSchema } from "@/series/schema";
import phone from "../../examples/series/growth/lost-phone.json";
import openings from "../../examples/series/growth/lost-phone-openings.json";

it("allows editing the body of a saved take while rejecting a stale replacement", async ({
  onTestFinished,
}) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "reel-hooks-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  onTestFinished(async () => {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });
  const storyboard = structuredClone({
    ...phone,
    pack: { ...phone.pack, opening: openings[0]! },
  });
  const saved = await runSeriesCompile({ storyboard });
  if (!("id" in saved)) throw Error("Missing episode");
  storyboard.scenes[2]!.narration = "Here it is.";
  const request = { id: saved.id, storyboard, dryRun: true };
  expect((await runSeriesCompile(request)).diff).toEqual([
    { scene: "answer", change: "changed" },
  ]);
  storyboard.pack.opening = openings[1]!;
  await expect(runSeriesCompile(request)).rejects.toThrow(
    "/pack/opening/sourceRevision",
  );
});

it("drops withheld evidence before preview, save and readback", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "reel-case-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  try {
    const storyboard = structuredClone(caseStory);
    delete storyboard.scenes[0]!.staging.mediaSlot;
    const clue = storyboard.scenes[1]!.staging.caseFile!.clues.find(
      (item) => item.redacted,
    )!;
    clue.text = "Synthetic withheld locker number 7531.";
    const preview = await runSeriesCompile({ storyboard, dryRun: true });
    expect(JSON.stringify(preview)).not.toContain(clue.text);
    const saved = await runSeriesCompile({ storyboard });
    if (!("id" in saved)) throw new Error("missing saved case");
    const readback = JSON.stringify(await getSeriesEpisode(saved.id));
    expect(readback).toContain("The print left a scalloped edge.");
    expect(readback).not.toContain(clue.text);
  } finally {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  }
});

it("previews without writes, deduplicates concurrent creates and preserves locked edits through a recompile", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "reel-compile-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  try {
    const input = { storyboard: script, requestKey: "fixture" };
    const preview = await runSeriesCompile({ ...input, dryRun: true });
    expect(await readdir(dir)).toEqual([]);
    expect(preview.duration).toBeGreaterThan(0);
    const [a, b] = await Promise.all([
      runSeriesCompile(input),
      runSeriesCompile(input),
    ]);
    if (!("id" in a && "id" in b)) throw new Error("missing saved id");
    expect(a.id).toBe(b.id);
    expect(await readdir(path.join(dir, "media", "series"))).toEqual([a.id]);
    await expect(
      runSeriesCompile({
        ...input,
        storyboard: { ...script, title: "Different" },
      }),
    ).rejects.toThrow("request key");
    const manual = episodeSchema.parse(a.episode);
    manual.scenes[0]!.lines[0]!.text = "My manual edit.";
    await updateSeriesEpisode(a.id, { episode: manual });
    const storyboard = structuredClone(script);
    storyboard.scenes[1]!.narration = "The kettle is ready.";
    const request = { id: a.id, storyboard, lockedScenes: ["question"] };
    const diff = await runSeriesCompile({ ...request, dryRun: true });
    expect(diff.diff).toEqual([{ scene: "answer", change: "changed" }]);
    await expect(
      runSeriesCompile({ ...request, revision: a.revision }),
    ).rejects.toThrow("Revision changed");
    await runSeriesCompile({ ...request, revision: diff.revision });
    const saved = await getSeriesEpisode(a.id);
    expect(
      episodeSchema.parse(saved.json).scenes.map((s) => s.lines[0]!.text),
    ).toEqual(["My manual edit.", "The kettle is ready."]);
    await expect(
      runSeriesCompile({
        ...request,
        storyboard: { ...script, pack: { id: "missing", version: 1 } },
      }),
    ).rejects.toThrow("/pack/id");
    expect((await getSeriesEpisode(a.id)).json).toEqual(saved.json);
  } finally {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  }
});

it("checks a Geo batch, fixes one item and replays the saved input without network or dry-run files", async ({
  onTestFinished,
}) => {
  const { geoExamples } = await import("@/series/geo-examples");
  const dir = await mkdtemp(path.join(os.tmpdir(), "geo-compile-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("Offline"));
  onTestFinished(async () => {
    fetch.mockRestore();
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });
  const board = structuredClone(geoExamples[0]!.storyboard);
  const bad = structuredClone(board);
  bad.pack.evidence.sources = [];
  const results = await Promise.allSettled(
    [board, bad, script].map((storyboard) =>
      runSeriesCompile({ storyboard, dryRun: true }),
    ),
  );
  expect(results.map((r) => r.status)).toEqual([
    "fulfilled",
    "rejected",
    "fulfilled",
  ]);
  expect(results[1]).toMatchObject({
    reason: {
      issues: [
        expect.objectContaining({
          message: expect.stringContaining("Restore"),
        }),
        expect.anything(),
      ],
    },
  });
  if (results[2]?.status === "fulfilled")
    expect(results[2].value).not.toHaveProperty("geography");
  bad.pack.evidence.sources = board.pack.evidence.sources;
  const retry = await runSeriesCompile({ storyboard: bad, dryRun: true });
  expect(retry.geography?.length).toBe(2);
  expect(await readdir(dir)).toEqual([]);
  const saved = await runSeriesCompile({ storyboard: bad });
  if (!("id" in saved)) throw Error("New draft missing");
  const dry = await runSeriesCompile({
    id: saved.id,
    storyboard: board,
    dryRun: true,
  });
  expect(dry.geography).toEqual(retry.geography);
  expect(dry.revision).toBe(saved.revision);
  expect(fetch).not.toHaveBeenCalled();
});
