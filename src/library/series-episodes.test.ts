// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { episodeSchema } from "@/series/schema";
import {
  checkSeriesEpisode,
  estimateSeriesRenderLeft,
  SERIES_STAGE_SPAN,
  seriesAfterCaptureSeconds,
  withStudioCover,
} from "@/library/series-episodes";
import { formatLeft, steadyEstimate } from "@/components/series/format";
import { renderProgressTracker } from "@/library/series-render";

const example = (name: string) =>
  JSON.parse(readFileSync(`examples/series/${name}.json`, "utf8")) as Record<
    string,
    unknown
  > & { scenes: Array<Record<string, unknown>> };

describe("series episode check", () => {
  it("passes every bundled example episode with no warnings", () => {
    // M8.6: cues on a word said twice in its line, where the first is the one
    // meant (the original episode's timing); kept so the frames stay as built
    const repeatedButMeant: Record<string, string[]> = {
      "glimpse-elements-demo-2": [
        "scenes.15.compose.elements.7.in.word",
        "scenes.15.compose.elements.8.in.word",
        "scenes.18.compose.elements.1.spikes.0.word",
        "scenes.21.compose.elements.1.regions.1.app.word",
      ],
    };
    for (const name of [
      "glimpse-elements-demo",
      "glimpse-elements-demo-2",
      "glimpse-elements-demo-3",
      "glimpse-s1e01",
      "glimpse-s1e02",
    ]) {
      const check = checkSeriesEpisode(example(name));
      expect(check.issues, name).toEqual([]);
      expect(
        check.warnings.map((w) => w.path),
        name,
      ).toEqual(repeatedButMeant[name] ?? []);
      for (const w of check.warnings)
        expect(w.message, name).toMatch(/occurs 2 times/);
      expect(check.ok).toBe(true);
    }
  });

  it("keeps every Glimpse episode and trailer free of timing warnings", () => {
    const files = ["docs/series/episodes", "examples/series"].flatMap((dir) =>
      readdirSync(dir)
        .filter((name) => /^glimpse-s\d(?:e\d+|-trailer)\.json$/.test(name))
        .map((name) => dir + "/" + name),
    );
    expect(files.length).toBeGreaterThanOrEqual(22);
    for (const file of files) {
      const result = checkSeriesEpisode(JSON.parse(readFileSync(file, "utf8")));
      expect(result.issues, file).toEqual([]);
      expect(result.warnings, file).toEqual([]);
    }
  });
  it("estimates an episode's length within 5% of the voiced one", () => {
    // S1E01 voices to 362.2 s and S1E02's original runs 323 s (+1.6 s thumbnail).
    const e1 = checkSeriesEpisode(example("glimpse-s1e01")).stats!;
    const e2 = checkSeriesEpisode(example("glimpse-s1e02")).stats!;
    expect(Math.abs(e1.estimatedSeconds / 362.2 - 1)).toBeLessThan(0.05);
    expect(Math.abs(e2.estimatedSeconds / 324.6 - 1)).toBeLessThan(0.05);
    expect(e2.scenes).toBe(19);
    expect(e2.formats).toMatchObject({ thumb: 1, sting: 1, end: 1 });
  });

  it("reports schema problems with their JSON path", () => {
    const ep = example("glimpse-elements-demo");
    ep.scenes[1]!.id = "intro";
    const check = checkSeriesEpisode(ep);
    expect(check.ok).toBe(false);
    expect(check.issues.some((i) => i.path === "scenes.1.id")).toBe(true);
  });

  it("refuses hand-written HTML scenes and cover paths in the JSON", () => {
    const ep = example("glimpse-elements-demo");
    ep.scenes.push({
      id: "s40",
      slug: "custom",
      format: "custom",
      src: "../../secret.html",
    });
    ep.scenes[0]!.data = { lines: ["A"], image: "C:/Users/someone/photo.jpg" };
    const check = checkSeriesEpisode(ep);
    expect(check.ok).toBe(false);
    expect(check.issues.map((i) => i.path)).toEqual(
      expect.arrayContaining([
        `scenes.${ep.scenes.length - 1}.format`,
        "scenes.0.data.image",
      ]),
    );
  });

  it("warns about cues that point at a missing line or word", () => {
    const ep = example("glimpse-elements-demo");
    const n = ep.scenes.findIndex((s) => s.format === "compose");
    const scene = ep.scenes[n] as {
      compose: { elements: Array<Record<string, unknown>> };
    };
    scene.compose.elements[0]!.in = { line: 0, word: "zebra" };
    scene.compose.elements[0]!.out = { line: 30 };
    const check = checkSeriesEpisode(ep);
    expect(check.ok).toBe(true);
    expect(check.warnings.map((w) => w.path)).toEqual([
      `scenes.${n}.compose.elements.0.in.word`,
      `scenes.${n}.compose.elements.0.out`,
    ]);
  });

  it("warns about skit cast, point targets, short labels and repeated cue words (M8.6)", () => {
    const pilot = example("stickman-pilot");
    // its one warning: a sound effect on the first of two "breaks"
    expect(checkSeriesEpisode(pilot).warnings.map((w) => w.path)).toEqual([
      "scenes.2.sfx.2.word",
    ]);
    const ep = structuredClone(pilot) as unknown as {
      scenes: Array<{
        id: string;
        lines?: Array<{ text: string; who?: string }>;
        compose?: { elements: Array<Record<string, unknown>> };
      }>;
    };
    // the first skit scene with lines (s00 is the title card)
    const n = ep.scenes.findIndex(
      (s) =>
        s.lines?.length && s.compose?.elements.some((e) => e.type === "skit"),
    );
    const scene = ep.scenes[n]!;
    const k = scene.compose!.elements.findIndex((e) => e.type === "skit");
    const skit = scene.compose!.elements[k] as {
      cast: Array<{ id: string; target?: [number, number] }>;
      do?: Array<Record<string, unknown>>;
      labels?: Array<Record<string, unknown>>;
    };
    skit.cast.push({ id: "zed" });
    skit.cast[0]!.target = [2400, 300];
    skit.do = [
      ...(skit.do ?? []),
      { at: 0.5, who: "nobody", pose: "wave" },
      { at: 1, who: skit.cast[0]!.id, pose: "point", target: [-50, 200] },
    ];
    skit.labels = [{ at: 1, until: 1.4, term: "QUICK" }];
    scene.lines![0]!.text = "Look at it, look at it now.";
    scene.compose!.elements.push({
      type: "title",
      text: "Hi",
      in: { line: 0, word: "it" },
    });
    const at = `scenes.${n}.compose.elements.${k}`;
    const check = checkSeriesEpisode(ep);
    expect(check.issues).toEqual([]);
    const paths = check.warnings.map((w) => w.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        `${at}.cast.${skit.cast.length - 1}.id`,
        `${at}.cast.0.target`,
        `${at}.do.${skit.do.length - 2}.who`,
        `${at}.do.${skit.do.length - 1}.target`,
        `${at}.labels.0`,
        `scenes.${n}.compose.elements.${scene.compose!.elements.length - 1}.in.word`,
      ]),
    );
  });
});

describe("series cover", () => {
  it("puts the cover on the thumbnail card, or adds a card for it", () => {
    const withThumb = episodeSchema.parse(example("glimpse-elements-demo"));
    const covered = withStudioCover(withThumb, "cover-1.jpg");
    expect(covered.scenes[0]!.format).toBe("thumb");
    expect(covered.scenes[0]!.data.image).toBe("cover-1.jpg");
    expect(covered.scenes).toHaveLength(withThumb.scenes.length);

    const raw = example("glimpse-elements-demo");
    raw.scenes = raw.scenes.filter((s) => s.format !== "thumb");
    const noThumb = episodeSchema.parse(raw);
    const added = withStudioCover(noThumb, "cover-1.jpg");
    expect(added.scenes[0]).toMatchObject({
      id: "s00",
      format: "thumb",
      data: { image: "cover-1.jpg" },
    });
    const occupied = {
      ...noThumb,
      scenes: noThumb.scenes.map((s, i) => (i === 0 ? { ...s, id: "s00" } : s)),
    };
    const [opening, next] = withStudioCover(occupied, "cover.png").scenes;
    expect(opening?.format).toBe("thumb");
    expect(opening?.id).not.toBe("s00");
    expect(next?.id).toBe("s00");
    expect(withStudioCover(noThumb, null)).toBe(noThumb);
  });
});

describe("series render time left", () => {
  const t0 = 1_000_000;
  it("waits until frame rendering shows its pace", () => {
    expect(
      estimateSeriesRenderLeft(
        { stage: "voice", progress: 0.9, stageStartedAt: t0 },
        t0 + 60_000,
      ),
    ).toBeNull();
    expect(
      estimateSeriesRenderLeft(
        { stage: "render", progress: 0.01, stageStartedAt: t0 },
        t0 + 60_000,
      ),
    ).toBeNull();
  });
  it("extrapolates capture from the frames done so far, then encode and finish", () => {
    // a quarter of S1E02's frames in 5 minutes: 15 more minutes of capture,
    // then encoding and finishing by frame count (258 s for 9,738 frames)
    const after = seriesAfterCaptureSeconds(9738, "standard");
    expect(seriesAfterCaptureSeconds(9738, "standard", true)).toBe(34);
    expect(after).toBe(258);
    expect(seriesAfterCaptureSeconds(9738, "preview")).toBe(132);
    expect(seriesAfterCaptureSeconds(4568, "check")).toBe(58);
    const left = estimateSeriesRenderLeft(
      {
        stage: "render",
        progress: 0.25,
        stageStartedAt: t0,
        afterCaptureSeconds: after,
      },
      t0 + 300_000,
    )!;
    expect(left).toBe(900 + 258);
    // a minute into encoding: the rest of it, then the finish
    expect(
      estimateSeriesRenderLeft(
        {
          stage: "encode",
          progress: 0,
          stageStartedAt: t0,
          afterCaptureSeconds: after,
        },
        t0 + 60_000,
      ),
    ).toBe(258 - 15 - 60 + 15);
  });
  it("gives each stage its own part of the bar, in order", () => {
    let end = 0;
    for (const [start, len] of Object.values(SERIES_STAGE_SPAN)) {
      expect(start).toBe(end);
      end = start + len;
    }
    expect(end).toBe(100);
  });
  it("follows the estimate down and ignores small rises", () => {
    expect(steadyEstimate(null, 600)).toBe(600);
    expect(steadyEstimate(600, 540)).toBe(540);
    expect(steadyEstimate(600, 640)).toBe(600);
    expect(steadyEstimate(600, 900)).toBe(900);
  });
  it("splits the producer's percent into prepare, frames and encode", () => {
    const seen: Array<{ stage: string; progress: number; frames?: number }> =
      [];
    const track = renderProgressTracker((p) => seen.push(p));
    track.percent(0.1);
    track.log(
      '{"phase":"capture_disk","totalFrames":1000,"framesCompleted":0}',
    );
    track.percent(0.25 + 0.55 * 0.5);
    track.log('{"totalFrames":1000,"framesCompleted":600}');
    track.percent(0.25 + 0.55 * 0.4); // an older percent never moves it back
    track.percent(0.85);
    expect(seen.map((p) => p.stage)).toEqual([
      "prepare",
      "render",
      "render",
      "render",
      "encode",
    ]);
    expect(seen[1]).toMatchObject({ progress: 0.5, frames: 500 });
    expect(seen[2]).toMatchObject({ progress: 0.6, frames: 600 });
    expect(seen[3]!.progress).toBe(0.6);
  });
  it("rounds the time left so it does not look falsely exact", () => {
    expect(formatLeft(948)).toBe("16 min");
    expect(formatLeft(42)).toBe("40 s");
    expect(formatLeft(2)).toBe("5 s");
    expect(formatLeft(4000)).toBe("1 h 7 min");
  });
});
