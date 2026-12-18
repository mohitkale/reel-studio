// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";

import { draftTimeline } from "@/series/draft";
import { writeSeriesProject } from "@/series/project";
import { episodeSchema } from "@/series/schema";
import { storyboardToReelProps } from "@/production/storyboard-reel";
import { lintStoryboard } from "@/storyboard/lint";
import { writeHyperframesProject } from "./hyperframes-render";
import { verifyRenderLayout } from "../../scripts/hyperframes-layout.mjs";

const folders: string[] = [];
function folder() {
  const dir = mkdtempSync(path.join(tmpdir(), "layout-test-"));
  folders.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of folders.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

function checkSeries(elements: object[]) {
  const dir = folder();
  const episode = episodeSchema.parse({
    version: 1,
    kind: "series-episode",
    series: "glimpse",
    episode: { mark: "Layout", noCaps: [], hud: [] },
    scenes: [
      {
        id: "s01",
        slug: "layout",
        format: "compose",
        lead: 0.3,
        tail: 1,
        lines: [{ text: "One short line with a pause." }],
        compose: { set: { type: "night" }, contentScale: 0.9, elements },
      },
    ],
  });
  const timeline = draftTimeline(episode);
  // An off-grid spoken beat, between regular samples.
  timeline.scenes[0]!.lines[0]!.start = 1.17;
  writeSeriesProject({ episode, timeline, dir, episodeDir: dir });
  return verifyRenderLayout(dir, new AbortController().signal);
}

it("clears the old title at an exact voice handoff and blocks a brief collision", async () => {
  const title = { type: "title", text: "First", y: 180, out: { line: 0 } };
  const next = {
    type: "title",
    text: "Second",
    y: 180,
    in: { line: 0 },
    overlay: true,
  };
  await checkSeries([title, next]);
  await checkSeries([
    {
      ...title,
      out: undefined,
      moves: [{ at: { line: 0 }, opacity: 0, dur: 0.35 }],
    },
    next,
  ]);
  await expect(
    checkSeries([{ ...title, out: { line: 0, offset: 0.32 } }, next]),
  ).rejects.toThrow(/s01 .*text on text/i);
}, 60000);

it("counts the bar labels below the chart when checking its card", async () => {
  const card = {
    type: "cards",
    x: 300,
    y: 200,
    w: 580,
    h: 380,
    items: [{ title: "Weekly totals" }],
  };
  const chart = {
    type: "bars",
    x: 330,
    y: 330,
    w: 520,
    h: 130,
    showValues: false,
    items: [
      { label: "Mon", value: 4 },
      { label: "Sun", value: 2 },
    ],
  };
  await expect(checkSeries([card, chart])).rejects.toThrow(
    /Bar chart needs padding/,
  );
  await checkSeries([card, { ...chart, y: 270 }]);
}, 60000);

it("measures the whole notification after it lands, even as an overlay", async () => {
  const card = {
    type: "cards",
    x: 200,
    y: 250,
    w: 460,
    h: 400,
    items: [{ title: "Inbox" }],
  };
  const notice = {
    type: "notification",
    x: 900,
    y: 390,
    title: "Welcome",
    overlay: true,
    moves: [{ at: 0.5, dur: 0.5, x: 225 }],
  };
  await checkSeries([card, { ...notice, w: 410 }]);
  await expect(checkSeries([card, notice])).rejects.toThrow(
    /Notification needs padding/,
  );
}, 60000);

it("rejects a grid with a fully off-screen card", async () => {
  await expect(
    checkSeries([
      {
        type: "cards",
        x: 200,
        y: 300,
        w: 1200,
        items: [{ title: "A" }, { title: "B" }, { title: "C" }],
      },
    ]),
  ).rejects.toThrow(/escapes the frame/);
}, 60000);

it("checks a compiled reel and stops colliding copy before capture", async () => {
  const dir = folder();
  const { props } = storyboardToReelProps(
    lintStoryboard({
      version: 1,
      title: "Layout",
      format: "9:16",
      scenes: [
        {
          type: "statement",
          headline: "A single line",
          narration: "One short sentence.",
        },
      ],
    }).storyboard!,
  );
  await writeHyperframesProject(dir, props);
  const signal = new AbortController().signal;
  await verifyRenderLayout(dir, signal);
  writeFileSync(
    path.join(dir, "index.html"),
    `<div data-composition-id="reel" data-width="720" data-height="720">
    <section class="scene" style="height:680px" data-scene-id="collision" data-start="0" data-duration="2">
    <div class="fx-line-inner" style="position:absolute">Overlap</div>
    <div class="fx-line-inner" style="position:absolute">Overlay</div>
    </section></div><script>window.__timelines={reel:{seek(){}}}</script>`,
  );
  await expect(verifyRenderLayout(dir, signal)).rejects.toThrow(
    /collision .*Text collision/,
  );
}, 60000);
