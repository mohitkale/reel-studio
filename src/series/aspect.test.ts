// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  SERIES_FRAMES,
  skitPlacement,
  stagePlacement,
  type SeriesAspect,
} from "./aspect";
import { elementSchema, type RecipeElement } from "./compose/schema";
import {
  expandRecipe,
  expandSceneRecipes,
  explodeRecipes,
} from "./compose/recipes";
import { formatComposition, reflowSkit } from "./formats";
import { frameNote } from "./plan";
import { draftSceneTiming } from "./preview";
import { writeSeriesProject } from "./project";
import { episodeSchema, type SeriesTimeline } from "./schema";

const load = (name: string) =>
  episodeSchema.parse(
    JSON.parse(readFileSync(`examples/series/${name}.json`, "utf8")),
  );
const demo = load("recipes-demo");
const pilot = load("stickman-pilot");
const TALL: Array<Exclude<SeriesAspect, "16:9">> = ["9:16", "1:1"];

/** The COMPOSE spec a built scene passes to the runtime. */
const specOf = (html: string) =>
  JSON.parse(
    /COMPOSE\("[^"]+", (\{.*\})\);/.exec(html)![1]!.replace(/\\u003c/g, "<"),
  ) as {
    elements: Array<Record<string, unknown>>;
    frame?: {
      mode: string;
      k: number;
      x: number;
      y: number;
      view: [number, number];
      screen?: { k: number };
    };
  };

describe("frames", () => {
  it("covers the frame with the backdrop, or fits the stage to its width", () => {
    expect(stagePlacement("9:16", "native")).toMatchObject({
      k: 1.7778,
      y: 0,
      view: [656.25, 1263.75],
    });
    const fit = stagePlacement("9:16", "window");
    expect(fit.k).toBe(0.5625);
    // centred on the safe area, not the frame
    expect(fit.y + (1080 * fit.k) / 2).toBeCloseTo(825, 0);
    expect(stagePlacement("1:1", "native")).toMatchObject({ k: 1, x: -420 });
  });

  it("stands a skit on a floor above the captions, its screen elements fitted above", () => {
    const p = skitPlacement("9:16", 820);
    expect(p.k).toBe(1);
    expect(p.y + 820).toBe(SERIES_FRAMES["9:16"].safe.b - 80);
    expect(p.screen?.k).toBe(0.5625);
    expect(p.view).toEqual([420, 1500]);
  });
});

describe("recipes in a tall or square frame", () => {
  const recipes = demo.scenes.flatMap((s) =>
    (s.compose?.elements ?? [])
      .filter((e): e is RecipeElement => e.type === "recipe")
      .map((r) => ({ scene: s, r })),
  );

  it("lay out every recipe, in both layouts, inside the canvas's safe width", () => {
    for (const aspect of TALL) {
      const { safe, canvas } = SERIES_FRAMES[aspect];
      for (const { scene, r } of recipes)
        for (const layout of [1, 2] as const) {
          const els = expandRecipe(
            { ...r, layout },
            { id: scene.id, lines: scene.lines.length },
            0,
            aspect,
          );
          expect(els.length).toBeGreaterThan(0);
          for (const e of els) {
            const what = `${aspect} ${r.recipe} ${layout} ${e.type}`;
            expect(elementSchema.safeParse(e).success, what).toBe(true);
            const x = (e as { x?: number }).x ?? 0;
            const w = (e as { w?: number }).w;
            const centred = (e as { anchor?: string }).anchor === "center";
            if (w !== undefined && !centred) {
              expect(x, what).toBeGreaterThanOrEqual(safe.l / canvas.k - 1);
              expect(x + w, what).toBeLessThanOrEqual(safe.r / canvas.k + 1);
            }
            expect((e as { y?: number }).y ?? 0, what).toBeLessThan(
              safe.b / canvas.k,
            );
          }
        }
    }
  });

  it("explodes in the editor to what the build renders in that frame", () => {
    for (const scene of demo.scenes.filter((s) => s.compose))
      expect(explodeRecipes(scene, "9:16").compose).toEqual(
        expandSceneRecipes(scene, "9:16"),
      );
  });
});

describe("scenes in a tall or square frame", () => {
  it("leaves 16:9 exactly as it was", () => {
    for (const s of [...demo.scenes, ...pilot.scenes])
      expect(formatComposition(s, "16:9")).toBe(formatComposition(s));
  });

  it("lays a recipe scene out natively and shows other scenes in a window", () => {
    const recipe = specOf(formatComposition(demo.scenes[3]!, "9:16")!);
    expect(recipe.frame).toMatchObject({ mode: "native", screen: { k: 1.5 } });
    expect(recipe.elements.some((e) => e.type === "recipe")).toBe(false);
    const hand = load("glimpse-s1e02").scenes.find(
      (s) => s.format === "compose",
    )!;
    expect(specOf(formatComposition(hand, "9:16")!).frame).toMatchObject({
      mode: "window",
      k: 0.5625,
    });
  });

  it("moves a skit's cast and props towards the centre of what shows", () => {
    for (const scene of pilot.scenes.filter((s) => s.compose)) {
      const spec = specOf(formatComposition(scene, "9:16")!);
      const skit = spec.elements.find((e) => e.type === "skit") as
        | { cast: Array<{ at: number }>; props?: Array<{ x: number }> }
        | undefined;
      if (!skit) continue;
      const [v0, v1] = spec.frame!.view;
      for (const x of [
        ...skit.cast.map((c) => c.at),
        ...(skit.props ?? []).map((p) => p.x),
      ]) {
        expect(x, scene.id).toBeGreaterThanOrEqual(v0 + 160);
        expect(x, scene.id).toBeLessThanOrEqual(v1 - 160);
      }
    }
    const narrow = reflowSkit(
      {
        type: "skit",
        cast: [
          { id: "ana", at: "far-left" },
          { id: "bob", at: "far-right" },
        ],
      },
      [420, 1500],
    );
    expect(narrow.cast.map((c) => c.at)).toEqual([590, 1330]);
  });

  it("fits a thumbnail, sting or end card to the frame's width", () => {
    const thumb = formatComposition(demo.scenes[0]!, "9:16")!;
    expect(thumb).toContain('data-width="1080" data-height="1920"');
    expect(thumb).toContain("transform: scale(0.5625)");
  });

  it("writes a 9:16 project with the framing script; a 16:9 one without", () => {
    const build = (aspect?: SeriesAspect) => {
      const dir = mkdtempSync(path.join(tmpdir(), "reel-aspect-"));
      let t = 0;
      const timeline: SeriesTimeline = { total: 0, scenes: [] };
      for (const s of demo.scenes.slice(0, 3)) {
        const d = draftSceneTiming(s);
        timeline.scenes.push({ ...d, start: t });
        t += d.dur;
      }
      timeline.total = t;
      writeSeriesProject({
        episode: { ...demo, scenes: demo.scenes.slice(0, 3) },
        timeline,
        episodeDir: "examples/series",
        dir,
        ...(aspect ? { aspect } : {}),
      });
      return dir;
    };
    const tall = build("9:16");
    const wide = build();
    try {
      const index = readFileSync(path.join(tall, "index.html"), "utf8");
      expect(index).toContain('<meta name="series-aspect" content="9:16" />');
      expect(index).toContain('data-width="1080" data-height="1920"');
      expect(index).toContain("#root { width: 1080px; height: 1920px; }");
      expect(existsSync(path.join(tall, "_kit", "aspect.js"))).toBe(true);
      const wideIndex = readFileSync(path.join(wide, "index.html"), "utf8");
      expect(wideIndex).not.toContain("series-aspect");
      expect(existsSync(path.join(wide, "_kit", "aspect.js"))).toBe(false);
    } finally {
      rmSync(tall, { recursive: true, force: true });
      rmSync(wide, { recursive: true, force: true });
    }
  });

  it("tells the scene writer about the frame", () => {
    expect(frameNote(undefined)).toBe("");
    expect(frameNote("16:9")).toBe("");
    expect(frameNote("9:16")).toMatch(/^THE FRAME is 9:16/);
  });
});
