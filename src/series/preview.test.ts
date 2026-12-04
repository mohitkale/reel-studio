// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  draftSceneTiming,
  sceneAudioKey,
  sceneEpisode,
  scenePreviewPage,
} from "./preview";
import { seriesKitFile } from "./project";
import { episodeSchema } from "./schema";

const pilot = episodeSchema.parse(
  JSON.parse(readFileSync("examples/series/stickman-pilot.json", "utf8")),
);
const scene = (id: string) => pilot.scenes.find((s) => s.id === id)!;

describe("series preview", () => {
  it("times a scene from its words before it is voiced", () => {
    const t = draftSceneTiming(scene("s01"));
    expect(t.start).toBe(0);
    expect(t.lines).toHaveLength(scene("s01").lines.length);
    expect(t.lines[0]!.who).toBe("bob");
    // lines follow each other, inside the scene, after its lead
    expect(t.lines[0]!.start).toBe(scene("s01").lead);
    t.lines
      .slice(1)
      .forEach((l, i) => expect(l.start).toBeGreaterThan(t.lines[i]!.end));
    expect(t.dur).toBeGreaterThan(t.lines.at(-1)!.end);
    // a scene without lines lasts its tail, as voicing makes it
    expect(draftSceneTiming(scene("s00")).dur).toBe(scene("s00").tail);
  });

  it("keeps a scene's audio when only its visuals change", () => {
    const s = scene("s02");
    const key = sceneAudioKey(pilot, s);
    const moved = structuredClone(s);
    moved.compose!.elements = moved.compose!.elements.slice(1);
    expect(sceneAudioKey(pilot, moved)).toBe(key);
    const reworded = structuredClone(s);
    reworded.lines[0] = { ...reworded.lines[0]!, text: "Something else." };
    expect(sceneAudioKey(pilot, reworded)).not.toBe(key);
    const revoiced = structuredClone(pilot);
    revoiced.cast![0]!.voice = { voiceId: "af_bella", speed: 1 };
    expect(sceneAudioKey(revoiced, s)).not.toBe(key);
  });

  it("cuts the episode to one scene with only its own music moments", () => {
    const one = sceneEpisode(pilot, scene("s05"));
    expect(one.scenes.map((s) => s.id)).toEqual(["s05"]);
    expect(one.score.moments.every((m) => m.scene === "s05")).toBe(true);
    expect(one.episode.hud).toEqual([]);
  });

  it("plays a scene in the render's page with the series furniture it has at that point", () => {
    const html = scenePreviewPage({
      episode: pilot,
      sceneId: "s05",
      timing: draftSceneTiming(scene("s05")),
      kit: "/kit",
    });
    expect(html).toContain('<script src="/kit/compose.js"></script>');
    expect(html).toContain('url("/kit/fonts/bebas-neue.woff2")');
    expect(html).toContain('COMPOSE("s05"');
    expect(html).toContain("window.PREVIEW");
    const cfg = JSON.parse(
      /window\.EPISODE = (\{.*?\});\n/.exec(html)![1]!,
    ) as {
      markFrom?: string;
      hud: Array<{ keys: unknown[] }>;
    };
    // inside the mark's range; the counter carries in the value set at s04
    expect(cfg.markFrom).toBe("s05");
    expect(cfg.hud[0]!.keys[0]).toEqual(["s05", 8, -2]);
    // the title card is outside the mark's range
    const title = scenePreviewPage({
      episode: pilot,
      sceneId: "s00",
      timing: draftSceneTiming(scene("s00")),
      kit: "/kit",
    });
    expect(title).not.toMatch(/"markFrom"/);
  });

  it("resolves the moments to look at like compose cues", async () => {
    const { previewFrameTimes } = await import("./preview");
    const t = draftSceneTiming(scene("s01"));
    // by default the middle of each line, at most six
    const all = previewFrameTimes(t);
    expect(all).toHaveLength(Math.min(6, t.lines.length));
    expect(all[0]!.t).toBeCloseTo((t.lines[0]!.start + t.lines[0]!.end) / 2, 2);
    const [down, end, sec, past] = previewFrameTimes(t, [
      { line: 0, word: "down" },
      { line: 1, at: "end" },
      3.2,
      99,
    ]);
    const l0 = t.lines[0]!;
    expect(down!.t).toBeGreaterThan(l0.start);
    expect(down!.t).toBeLessThan(l0.end);
    // half a second after the word, so its cues have played in
    expect(down!.label).toBe('line 0, "down" +0.5s');
    expect(end!.t).toBeCloseTo(t.lines[1]!.end, 2);
    expect(sec!.t).toBe(3.2);
    expect(past!.t).toBeLessThan(t.dur);
  });

  it("serves only the kit's own files", () => {
    expect(seriesKitFile("compose.js")!.body.toString()).toContain(
      "window.COMPOSE",
    );
    expect(seriesKitFile("fonts/bebas-neue.woff2")!.type).toBe("font/woff2");
    expect(seriesKitFile("js/kit.js")!.type).toContain("javascript");
    expect(seriesKitFile("../package.json")).toBeNull();
    expect(seriesKitFile("js/../../schema.ts")).toBeNull();
    expect(seriesKitFile("tools/audio.mjs")).toBeNull();
  });
});
