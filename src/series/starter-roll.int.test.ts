import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import { runSeriesCompile } from "@/library/series-compile";
import {
  addSeriesMedia,
  getSeriesEpisode,
  updateSeriesEpisode,
} from "@/library/series-episodes";
import {
  defaultStyle,
  exampleCopy,
  starterBoard,
  starters,
} from "./channel-starters";
import { addStarterRoll, starterDraft, undoStarterRoll } from "./starter-roll";
import { matchRoll, rollTargets, type RollDraft } from "./b-roll";
import { episodeSchema } from "./schema";
import { draftSceneTiming } from "./preview";
import { sceneAssets } from "./scene-assets";
import { compileSeries } from "./compile";

it.each([true, false])(
  "matches individual steps, reopens offline, and undoes only the media (mango present: %s)",
  async (mango) => {
    const fixture = path.resolve("public/channel-starters/food.jpg");
    const original = await readFile(fixture);
    const dir = await mkdtemp(path.join(tmpdir(), "step-media-"));
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(Error("offline"));
    try {
      const food = starters.find((s) => s.id === "food")!;
      const copy = {
        ...exampleCopy(food),
        spoken: [
          "Spoon the yogurt into a bowl.",
          "Layer the sliced mango.",
          "Sprinkle granola on top.",
        ],
      };
      const style = defaultStyle(food);
      expect(starterBoard(food, copy, style).scenes).toHaveLength(3);
      const storyboard = starterBoard(
        food,
        { ...copy, separateSteps: true },
        style,
      );
      const targets = rollTargets(starterDraft(storyboard));
      expect(targets.map((t) => t.id)).toEqual(["s02", "s03", "s04"]);
      const names = mango
        ? ["granola.jpg", "mango.jpg", "yogurt.jpg"]
        : ["granola.jpg", "yogurt.jpg"];
      const matches = matchRoll(targets, names);
      expect(matches.map((m) => m.scene)).toEqual(mango ? [3, 2, 1] : [3, 1]);
      const saved = await runSeriesCompile({ storyboard });
      if (!("id" in saved)) throw Error("missing draft");
      const placed = new Map<number, string>();
      for (const [i, match] of matches.entries()) {
        const media = await addSeriesMedia(saved.id, {
          name: names[i],
          bytes: original,
        });
        placed.set(match.scene!, media.src);
      }
      const episode = addStarterRoll(saved.episode, placed);
      await updateSeriesEpisode(saved.id, {
        episode,
        revision: saved.revision,
      });
      const reopened = (await getSeriesEpisode(saved.id)).json;
      const scenes = episodeSchema.parse(reopened).scenes.slice(1, -1);
      expect(scenes.map((s) => draftSceneTiming(s).lines[0].text)).toEqual(
        copy.spoken,
      );
      expect(scenes.map((s) => sceneAssets(s.compose)[0]?.file.src)).toEqual([
        "media/yogurt.jpg",
        mango ? "media/mango.jpg" : undefined,
        "media/granola.jpg",
      ]);
      if (!mango)
        expect(scenes[1].compose?.elements[0]).toMatchObject({
          recipe: "title-card",
          title: "Add sliced mango",
        });
      expect(
        compileSeries(episode.authoring.source).episode.scenes.slice(1, -1),
      ).toEqual(scenes);
      expect(undoStarterRoll(reopened as RollDraft)).toEqual(saved.episode);
      expect(await readFile(fixture)).toEqual(original);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      cwd.mockRestore();
      fetch.mockRestore();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
