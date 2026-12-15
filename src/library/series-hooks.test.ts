import { expect, it } from "vitest";
import { compileSeries } from "@/series/compile";
import { episodeRevision } from "./series-episodes";
import { hookPlan } from "./series-hooks";
import { planPerformance } from "./series-performance";
import source from "../../examples/series/growth/lost-phone.json";
const id = "ep_0123456789";
it("applies all three takes against a pinned episode, preserving raw edits and restoring the original", () => {
  const raw = {
    ...compileSeries(source).episode,
    authoring: { source, lockedScenes: ["search"] },
  };
  raw.scenes[1].lines[0].say = "An edited reading.";
  const planned = hookPlan(raw, { id, hook: { action: "plan" } });
  if (planned.kind !== "plan") throw Error();
  expect(new Set(planned.takes.map((t) => t.variant)).size).toBe(3);
  for (const { variant, opening } of planned.takes) {
    const args = {
      id,
      revision: planned.revision,
      hook: { action: "apply" as const, variant, opening },
    };
    const next = hookPlan(raw, args);
    if (next.kind !== "take") throw Error();
    expect(() =>
      planPerformance(next.episode, {
        id,
        performance: { action: "inspect", scene: "opening" },
      }),
    ).toThrow(/Hook Factory/);
    expect(next.episode.scenes.slice(1)).toEqual(raw.scenes.slice(1));
    expect(() => hookPlan(next.episode, args)).toThrow(/changed/);
    const undo = hookPlan(next.episode, {
      id,
      revision: episodeRevision(next.episode),
      hook: { action: "restore" },
    });
    if (undo.kind !== "restore") throw Error();
    expect(undo.episode).toEqual(raw);
  }
});
