// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import field from "../../examples/series/channels/field-team-episode.json";
import geo from "../../examples/series/storyboards/geo-story.json";
import { atlasMapSchema, resolveStop } from "./atlas";
import { compileSeries } from "./compile";
import { frameBox } from "./compose/recipes-packs";
import { seriesBibliography } from "./evidence";
import { sceneAudioKey } from "./preview";

const styles = ["political", "physical", "vintage", "dark"];
const map = geo.scenes[1]!.staging.map;

function board(accent: string, style?: string) {
  const profile = {
    ...field.pack.channel.profile,
    preferredPack: geo.pack.id,
    opening: { props: [], relationships: [] },
    accent,
  };
  const source = {
    id: "notebook",
    title: "Synthetic Pacific sketch",
    publishedAt: "2026-01-09",
    author: "Field team",
    attribution: "Studio workshop",
    rights: "Original fixture",
    excerpts: [],
  };
  const sources = [
    {
      layer: "route",
      kind: "illustrative",
      sourceId: source.id,
      revision: source.publishedAt,
    },
  ];
  return {
    ...geo,
    pack: {
      ...geo.pack,
      channel: { profile },
      evidence: { version: 1, sources: [source], claims: [] },
    },
    scenes: geo.scenes.map((s, i) =>
      i === 1
        ? { ...s, staging: { ...s.staging, map: { ...map, style, sources } } }
        : s,
    ),
  };
}

it.each(["#fdf5dd", "#121217"])(
  "keeps brand %s, audio, source dates and adjacent scenes while restyling",
  (accent) => {
    const original = compileSeries(board(accent)).episode;
    expect(original.brand?.colors?.accent).toBe(accent);
    for (const style of styles) {
      const saved = compileSeries(board(accent, style)).episode;
      const { episode } = compileSeries(JSON.parse(JSON.stringify(saved)));
      const scene = episode.scenes[1]!;
      expect(scene.compose?.elements[0]).toMatchObject({
        recipe: "vector-map",
        map: { ...map, style },
      });
      expect(sceneAudioKey(episode, scene)).toBe(
        sceneAudioKey(original, original.scenes[1]!),
      );
      expect(seriesBibliography(episode)).toEqual(seriesBibliography(original));
      expect(episode.brand).toEqual(original.brand);
      expect(scene.lines).toEqual(original.scenes[1]!.lines);
      expect(episode.scenes[0]).toEqual(original.scenes[0]);
      expect(episode.scenes[2]).toEqual(original.scenes[2]);
    }
  },
);

it("reports an unsupported map style at its storyboard field", () => {
  expect(() => compileSeries(board("#111122", "invalid"))).toThrow(
    "/scenes/1/staging/map/style",
  );
});

it("restyles a phone map without moving its pins or coastlines", () => {
  const ctx: {
    window: {
      COMPOSE_ELEMENTS?: Record<
        string,
        { markup(e: unknown, p: string, h: unknown): string }
      >;
    };
  } = { window: {} };
  for (const file of ["atlas-geometry", "geo-map"])
    runInNewContext(
      readFileSync("src/series/compose/" + file + ".js", "utf8"),
      ctx,
    );
  const draw = (style?: string) => {
    const spec = atlasMapSchema.parse({ ...map, style });
    return ctx.window.COMPOSE_ELEMENTS!["geo-map"]!.markup(
      {
        ...frameBox("9:16"),
        map: { ...spec, stops: spec.stops.map(resolveStop) },
      },
      "test",
      { esc: (value: string) => value },
    );
  };
  const geometry = (frame: string) =>
    frame.match(
      /data-stop="\d+" cx="[^"]+" cy="[^"]+"|data-region="(?:FJI|WSM)" d="[^"]+"/g,
    );
  const legacy = draw();
  expect(legacy).toContain("#dbab60");
  expect(legacy).toContain("#924426");
  const shapes = geometry(legacy);
  expect(shapes).toHaveLength(5);
  const highlights = new Set<string>();
  for (const style of styles) {
    const frame = draw(style);
    expect(frame).toContain(`data-style="${style}"`);
    expect(geometry(frame)).toEqual(shapes);
    expect(frame).toContain("Natural Earth 5.1.2");
    expect(frame).toContain("3. Apia");
    expect(frame.includes("Illustrative relief")).toBe(style === "physical");
    const fill = frame.match(/data-region="FJI"[^>]* fill="([^"]+)"/)?.[1];
    if (fill) highlights.add(fill);
  }
  expect(highlights.size).toBe(styles.length);
});
