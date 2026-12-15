import { it, expect } from "vitest";
import { planPerformance } from "./series-performance";
import { findReactions } from "@/series/performance-request";
import { compileSeries } from "@/series/compile";
import source from "../../examples/series/growth/lost-phone.json";
import { episodeRevision } from "./series-episodes";
const id = "ep_0123456789",
  scene = "opening";
it("paginates by intent and returns usable quiet and audible takes", () => {
  expect(
    findReactions({ intent: "awkward", limit: 1, offset: 1 }).items[0].id,
  ).toBe("wrong-room");
  expect(
    findReactions({ intent: "awkward", audio: "sound", maxSeconds: 2 }).total,
  ).toBe(1);
  expect(findReactions({ intent: "nothing here" }).total).toBe(0);
});
it("auditions from one base, preserves unrelated edits and rejects stale writes", () => {
  const raw = {
    ...compileSeries(source).episode,
    authoring: { source, lockedScenes: ["search"] },
  };
  raw.scenes[0].sfx.push([4, "bell", 1, 0.4]);
  const revision = episodeRevision(raw);
  const options = findReactions({ intent: "awkward" }).items;
  for (const item of options) {
    const arg = {
      id,
      revision,
      performance: {
        action: "audition" as const,
        scene,
        reaction: item.example,
      },
    };
    const trial = planPerformance(raw, arg);
    expect(episodeRevision(raw)).toBe(revision);
    const result = planPerformance(raw, {
      ...arg,
      performance: { ...arg.performance, action: "apply" },
    });
    expect(result.episode).toEqual(trial.episode);
    expect(result.episode.scenes.slice(1)).toEqual(raw.scenes.slice(1));
    expect(result.episode.scenes[0].sfx).toContainEqual([4, "bell", 1, 0.4]);
    expect(() => planPerformance(result.episode, arg)).toThrow(/changed/);
    expect(
      planPerformance(result.episode, {
        id,
        revision: episodeRevision(result.episode),
        performance: { action: "undo", scene },
      }).episode,
    ).toEqual(raw);
  }
  expect(() =>
    planPerformance(raw, {
      id,
      performance: { action: "inspect", scene: "search" },
    }),
  ).toThrow(/Unlock/);
});
