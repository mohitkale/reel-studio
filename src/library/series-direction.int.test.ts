// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import fixture from "../../examples/series/storyboards/six-beat-lantern.json";
import { runSeriesCompile } from "./series-compile";
import { editDirection } from "./series-direction";
import {
  getSeriesEpisode,
  episodeRevision,
  updateSeriesEpisode,
} from "./series-episodes";
import { episodeSchema } from "@/series/schema";
it("applies a single seeded scene, compares revisions, and restores its exact original with undo", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "direction-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  try {
    const saved = await runSeriesCompile({ storyboard: fixture });
    if (!("id" in saved)) throw Error("missing episode");
    const req = {
      id: saved.id,
      revision: saved.revision,
      direction: { action: "apply" as const, scene: "setup", variant: 2 },
    };
    const applied = await editDirection(req);
    if (!applied.episode) throw Error("missing change");
    const before = episodeSchema.parse(saved.episode),
      after = episodeSchema.parse(applied.episode);
    expect(after.scenes.filter((s) => s.slug !== "setup")).toEqual(
      before.scenes.filter((s) => s.slug !== "setup"),
    );
    expect(after.scenes[1]!.lines).toEqual(before.scenes[1]!.lines);
    expect(after.cast).toEqual(before.cast);
    await expect(editDirection(req)).rejects.toThrow(/changed/);
    const undo = {
      id: saved.id,
      revision: applied.revision,
      direction: { action: "undo" as const, scene: "setup" },
    };
    expect((await editDirection(undo)).episode).toEqual(saved.episode);
    const again = await editDirection(req);
    const edited = structuredClone(again.episode) as {
      scenes: { lines: { text: string }[] }[];
    };
    edited.scenes[1]!.lines[0]!.text = "Leave my new line here.";
    await updateSeriesEpisode(saved.id, { episode: edited });
    await expect(
      editDirection({ ...undo, revision: episodeRevision(edited) }),
    ).rejects.toThrow(/changed/);
    expect((await getSeriesEpisode(saved.id)).renders).toEqual([]);
  } finally {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  }
});

it.each(["9:16", "1:1", "16:9"])(
  "replays a locked shot offline in %s, retaining every other choice",
  async (format) => {
    const dir = await mkdtemp(path.join(tmpdir(), "shot-lock-"));
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(Error("offline"));
    try {
      const saved = await runSeriesCompile({
        storyboard: { ...fixture, format },
      });
      if (!("id" in saved)) throw Error("missing episode");
      const { id, revision } = saved;
      const scene = "setup";
      const direction = {
        action: "apply" as const,
        scene,
        variant: 1,
        lock: true,
      };
      const applied = await editDirection({ id, revision, direction });
      const reopened = (await getSeriesEpisode(id)).json as {
        authoring: { source: Record<string, unknown>; lockedScenes: string[] };
      };
      expect(reopened.authoring.lockedScenes).toEqual([scene]);
      const before = episodeSchema.parse(saved.episode);
      const after = episodeSchema.parse(reopened);
      const replay = await runSeriesCompile({
        storyboard: reopened.authoring.source,
        dryRun: true,
      });
      expect(episodeSchema.parse(replay.episode)).toEqual(after);
      expect(after.scenes[1].lines).toEqual(before.scenes[1].lines);
      expect({
        ...after,
        scenes: after.scenes.filter((s) => s.slug !== scene),
      }).toEqual({
        ...before,
        scenes: before.scenes.filter((s) => s.slug !== scene),
      });
      const check = await editDirection({
        id,
        direction: { action: "compare", scene },
      });
      expect(check).toMatchObject({
        locked: true,
        canUndo: true,
        revision: applied.revision,
      });
      await expect(
        editDirection({ id, revision: check.revision, direction }),
      ).rejects.toThrow(/Unlock/);
      const undo = { action: "undo" as const, scene };
      expect(
        (await editDirection({ id, revision: check.revision, direction: undo }))
          .episode,
      ).toEqual(saved.episode);
      const again = await editDirection({ id, revision, direction });
      const unlocked = await editDirection({
        id,
        revision: again.revision,
        direction: { action: "unlock", scene },
      });
      expect(unlocked).toMatchObject({ locked: false, canUndo: true });
      expect(episodeSchema.parse(unlocked.episode)).toEqual(after);
      expect(
        (
          await editDirection({
            id,
            revision: unlocked.revision,
            direction: undo,
          })
        ).episode,
      ).toEqual(saved.episode);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      cwd.mockRestore();
      fetch.mockRestore();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
