// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, expect, it } from "vitest";

import { draftTimeline } from "@/series/draft";
import { portraitCaptionBand } from "@/series/platforms";
import { scenePreviewPage } from "@/series/preview";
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

it("checks the wrapped caption overlay on a scaled portrait master", async () => {
  const dir = folder();
  const episode = episodeSchema.parse({
    version: 1,
    kind: "series-episode",
    series: "glimpse",
    episode: {
      mark: "Browser Breaks",
      aspect: "9:16",
      captions: { style: "pop" },
    },
    scenes: [
      {
        id: "s01",
        slug: "shortcut",
        format: "compose",
        lines: [{ text: "On Windows, press Control, Shift, and T together." }],
        compose: {
          set: { type: "night" },
          elements: [{ type: "title", text: "Reopen the tab", y: 180 }],
        },
      },
    ],
  });
  const file = writeSeriesProject({
    episode,
    timeline: draftTimeline(episode),
    dir,
    episodeDir: dir,
    scale: 1 / 3,
  });
  const check = () => verifyRenderLayout(dir, new AbortController().signal);
  await check();
  // Break only the root overlay, leaving the scene and platform data intact.
  const index = readFileSync(file, "utf8");
  writeFileSync(
    file,
    index.replace(
      "</head>",
      "<style>#cap-wrap { bottom: 360px }</style></head>",
    ),
  );
  await expect(check()).rejects.toThrow(/s01 .*Caption outside safe area/);
}, 60000);

it("isolates Series scenes across interleaved capture starts and reverse seeks", async () => {
  const dir = folder();
  const episode = episodeSchema.parse({
    version: 1,
    kind: "series-episode",
    series: "glimpse",
    episode: { mark: "Browser Breaks", aspect: "9:16" },
    scenes: ["s01", "s02", "s03"].map((id) => ({
      id,
      slug: id,
      format: "compose",
      hold: 2,
      lines: [{ text: id }],
      compose: {
        set: { type: "night" },
        transition: id === "s02" ? "wipe" : "cut",
        elements: [{ type: "title", text: id, y: 180 }],
      },
    })),
  });
  const file = writeSeriesProject({
    episode,
    timeline: draftTimeline(episode),
    dir,
    episodeDir: dir,
    scale: 1 / 3,
  });
  const { default: puppeteer } = await import("puppeteer");
  const browser = await puppeteer.launch({
    executablePath: process.env.REEL_VERIFY_CHROME,
    args: ["--allow-file-access-from-files", "--disable-gpu"],
  });
  try {
    for (const first of [0, 1 / 30]) {
      const page = await browser.newPage();
      await page.goto(pathToFileURL(file).href);
      const visible = await page.evaluate((start) => {
        type Clock = {
          __timelines: { main: { seek(t: number, suppress: boolean): void } };
        };
        const { main } = (window as typeof window & Clock).__timelines;
        const hosts = document.querySelectorAll<HTMLElement>(
          "[data-composition-src]",
        );
        const probes = Array.from(hosts, (host) => {
          // A future scene draws at local time zero and can override its
          // host's visibility:hidden with an explicitly visible descendant.
          host.style.visibility = "hidden";
          const label = document.createElement("span");
          label.style.visibility = "visible";
          label.textContent = host.id;
          return host.appendChild(label);
        });
        return [start, 1.99, 2, 4, 2.5, 0].map((t, i) => {
          // Check frame zero before the worker has made its first seek.
          if (i || t) main.seek(t, false);
          return probes
            .filter((label) =>
              label.checkVisibility({
                opacityProperty: true,
                visibilityProperty: true,
              }),
            )
            .map((label) => label.textContent);
        });
      }, first);
      expect(visible).toEqual([
        ["s01"],
        ["s01"],
        ["s02"],
        ["s03"],
        ["s02"],
        ["s01"],
      ]);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}, 60000);

it("keeps the fourth quiz answer above the portrait caption band", async () => {
  const dir = folder();
  const episode = episodeSchema.parse(
    JSON.parse(readFileSync("examples/series/quiz-demo.json", "utf8")),
  );
  const timeline = draftTimeline(episode);
  const timing = timeline.scenes[0]!;
  writeSeriesProject({ episode, timeline, dir, episodeDir: dir });
  const file = path.join(dir, "preview.html");
  writeFileSync(
    file,
    scenePreviewPage({ episode, sceneId: timing.id, timing, kit: "_kit" }),
  );
  const { default: puppeteer } = await import("puppeteer");
  const browser = await puppeteer.launch({
    executablePath: process.env.REEL_VERIFY_CHROME,
    args: ["--allow-file-access-from-files", "--disable-gpu"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920 });
    await page.goto(pathToFileURL(file).href);
    for (const line of timing.lines) {
      const bounds = await page.evaluate(async (t) => {
        type Preview = { PREVIEW: { seek(t: number): void } };
        await document.fonts.ready;
        (window as typeof window & Preview).PREVIEW.seek(t);
        const answer = document.querySelector<HTMLElement>('[data-qo="3"]')!;
        const caption = document.getElementById("cap")!;
        return {
          visible: Number(getComputedStyle(answer).opacity) > 0,
          bottom: answer.getBoundingClientRect().bottom,
          top: caption.getBoundingClientRect().top,
          text: caption.textContent,
        };
      }, line.end - 0.2);
      expect(bounds.visible).toBe(true);
      expect(bounds.text).toBeTruthy();
      expect(bounds.bottom).toBeLessThanOrEqual(portraitCaptionBand().t);
      expect(bounds.bottom).toBeLessThan(bounds.top);
    }
  } finally {
    await browser.close();
  }
}, 60000);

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
