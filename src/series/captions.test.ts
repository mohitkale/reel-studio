// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { episodeConfig, seriesRootScript } from "./project";
import { episodeSchema } from "./schema";

const pilot = episodeSchema.parse(
  JSON.parse(readFileSync("examples/series/stickman-pilot.json", "utf8")),
);

describe("caption styles", () => {
  it("leave the root script and config alone when unset", () => {
    const cfg = episodeConfig(pilot.episode);
    expect(cfg).not.toHaveProperty("captions");
    expect(seriesRootScript(cfg)).toBe(seriesRootScript());
    expect(seriesRootScript()).not.toContain("karaoke");
  });

  it("add the overlay and pass the style on when set", () => {
    const ep = episodeSchema.parse({
      ...pilot,
      episode: {
        ...pilot.episode,
        captions: { style: "karaoke", speakers: true, color: "#22d3ee" },
      },
    });
    const cfg = episodeConfig(ep.episode);
    expect(cfg.captions).toEqual({
      style: "karaoke",
      speakers: true,
      color: "#22d3ee",
    });
    const script = seriesRootScript(cfg);
    expect(script.startsWith(seriesRootScript())).toBe(true);
    expect(script).toContain('C.style === "karaoke"');
  });

  it("add the skit styles only for pop, comic, names above or tint (M7.1)", () => {
    const withCaps = (captions: Record<string, unknown>) =>
      episodeConfig(
        episodeSchema.parse({
          ...pilot,
          episode: { ...pilot.episode, captions },
        }).episode,
      );
    const karaoke = seriesRootScript(
      withCaps({ style: "karaoke", speakers: true }),
    );
    expect(karaoke).not.toContain("cpx-comic");
    for (const captions of [
      { style: "pop" },
      { style: "comic", speakers: true },
      { speakers: "above" },
      { tint: true },
    ]) {
      const script = seriesRootScript(withCaps(captions));
      expect(script.startsWith(karaoke)).toBe(true);
      expect(script).toContain("cpx-comic");
    }
    expect(
      episodeSchema.safeParse({
        ...pilot,
        episode: { ...pilot.episode, captions: { speakers: "below" } },
      }).success,
    ).toBe(false);
  });

  it("take a hex colour only", () => {
    const bad = episodeSchema.safeParse({
      ...pilot,
      episode: { ...pilot.episode, captions: { color: "red;}" } },
    });
    expect(bad.success).toBe(false);
  });
});
