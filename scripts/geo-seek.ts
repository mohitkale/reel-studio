import assert from "node:assert/strict";
import type { Page } from "puppeteer";

type Player = typeof window & {
  PREVIEW?: { seek(t: number): void; dur: number };
  __timelines: Record<
    string,
    { seek(t: number, suppressEvents: boolean): unknown }
  >;
  COMPOSE_ERRORS?: unknown[];
  TIMELINE: { scenes: { id: string; start: number; lines: unknown[] }[] };
  EPISODE?: { noCaps?: string[] };
  seriesCaptionPhrases: (
    line: unknown,
  ) => { s: number; e: number; text: string }[];
};

// Run in Chrome against the actual frame, without assuming matching SVG IDs.
// The exported index owns captions on its main timeline, while the inline
// scene has its own local time. Preview synchronizes the two in seek().
function frame({
  id,
  t,
  preview,
  backwards,
}: {
  id: string;
  t: number;
  preview: boolean;
  backwards: boolean;
}) {
  const win = window as Player;
  const root = document.querySelector<HTMLElement>("#root")!;
  const map = root.querySelector<SVGSVGElement>(
    'svg[aria-label="Offline atlas"]',
  );
  const panel = (map ?? root.querySelector("[data-history-frame]"))?.closest(
    "section",
  );
  if (!panel || win.COMPOSE_ERRORS?.length)
    throw Error(id + " · missing or failed map at " + t);

  // Look one tenth of a millisecond either side of the sample. This catches
  // jumps across cue boundaries while allowing a wrapped Pacific longitude.
  const views: number[][] = [];
  const delta = backwards ? -0.0001 : 0.0001;
  const start =
    win.TIMELINE.scenes.find((scene) => scene.id === id)?.start ?? 0;
  for (const time of [Math.max(0, t + delta), Math.max(0, t - delta), t]) {
    if (preview) win.PREVIEW!.seek(time);
    else {
      win.__timelines.main.seek(start + time, false);
      win.__timelines[id].seek(time, false);
    }
    if (map?.dataset.center) {
      const coords = map.dataset.center.split(",").map(Number);
      const zoom = Number(map.dataset.zoom);
      if (
        coords.length !== 2 ||
        !coords.every(Number.isFinite) ||
        !(zoom > 0 && zoom <= 48.001)
      )
        throw Error(id + " · invalid map camera at " + time);
      views.push([...coords, zoom]);
    }
  }
  if (views.length) {
    const [lon, lat, zoom] = views[2];
    for (const [x, y, z] of views) {
      if (
        Math.abs(((x - lon + 540) % 360) - 180) > 1 ||
        Math.abs(y - lat) > 1 ||
        Math.abs(z / zoom - 1) > 0.02
      )
        throw Error(id + " · camera jump at " + t);
    }
  }
  if (win.COMPOSE_ERRORS?.length)
    throw Error(id + " · scene failed during seek at " + t);
  const panelRect = panel.getBoundingClientRect();
  const stage = root.getBoundingClientRect();
  const footer = [...panel.querySelectorAll("footer")].find(
    (el) => el.getClientRects().length,
  );
  if (
    !footer?.textContent?.trim() ||
    (map && !footer.textContent.includes("Natural Earth"))
  )
    throw Error(id + " · missing map credit at " + t);
  const credit = document.createRange();
  if (map && footer.lastChild?.nodeType === Node.TEXT_NODE)
    credit.selectNodeContents(footer.lastChild);
  else credit.selectNodeContents(footer);
  const box = map
    ? credit.getBoundingClientRect()
    : footer.getBoundingClientRect();

  const checks = panel.querySelectorAll(
    "h2,h3,footer,footer span,footer strong,footer div,[data-map-label] text",
  );
  for (const el of checks) {
    if (
      !el.getClientRects().length ||
      !el.textContent?.trim() ||
      getComputedStyle(el).visibility === "hidden"
    )
      continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    const bounds = range.getBoundingClientRect();
    const clip = el.closest("svg")?.getBoundingClientRect() ?? panelRect;
    if (
      bounds.left < clip.left - 2 ||
      bounds.right > clip.right + 2 ||
      bounds.top < clip.top - 2 ||
      bounds.bottom > clip.bottom + 2
    )
      throw Error(
        id +
          " · clipped " +
          el.tagName +
          " at " +
          t +
          "s · " +
          el.textContent.slice(0, 64),
      );
  }

  const caption = root.querySelector<HTMLElement>("#cap");
  const text = caption?.textContent?.trim() ?? "";
  const rect = caption?.getBoundingClientRect();
  if (preview && !win.EPISODE?.noCaps?.includes(id)) {
    const scene = win.TIMELINE.scenes.find((s) => s.id === id)!;
    const phrase = scene.lines
      .flatMap((l) => win.seriesCaptionPhrases(l))
      .findLast((p) => t >= p.s - 0.05 && t < p.e + 0.15);
    if (!caption || text !== (phrase?.text.trim() ?? ""))
      throw Error(id + " · caption does not match the spoken phrase at " + t);
  }
  if (
    text &&
    rect &&
    (rect.left < stage.left - 2 ||
      rect.right > stage.right + 2 ||
      rect.top < box.bottom - 2 ||
      rect.bottom > stage.bottom + 2)
  )
    throw Error(id + " · caption clipped or overlapping credits at " + t);

  const nodes = panel.querySelectorAll(
    [
      "h2",
      "h3",
      "footer",
      "[data-key]",
      "[data-active-name]",
      "[data-stop]",
      "[data-pin]",
      "[data-world]",
      "[data-leg]",
      "[data-map-label] rect",
      "[data-map-label] text",
      "[data-raster]",
      "[data-globe]",
      "[data-flat]",
      "[data-globe-focus]",
      "[data-border]",
      "[data-traveller]",
      "[data-arrow]",
      "[data-region][data-value]",
      "[data-point]",
      "[data-geo-legend]",
      "[data-flow]",
      "[data-flow-arrow]",
      "[data-history-frame]",
      "[data-boundary]",
      "[data-segment]",
      "[data-history-gap]",
      "[data-change]",
      "[data-before]",
      "[data-current]",
      "[data-origin]",
      "[data-source]",
    ].join(","),
  );
  const geometry = [...nodes].map((node) => {
    const r = node.getBoundingClientRect();
    // A path's coordinates are in the SVG view box. Compare them as
    // authored as well as comparing its final on-screen box.
    const attrs = [
      "hidden",
      "cx",
      "cy",
      "r",
      "transform",
      "d",
      "x",
      "y",
      "width",
      "height",
      "aria-current",
      "visibility",
      "opacity",
      "data-progress",
      "data-value",
      "aria-label",
      "fill",
      "stroke-width",
      "stroke-dashoffset",
    ].map((k) => node.getAttribute(k));
    if (attrs.some((a) => a && /NaN|Infinity/.test(a)))
      throw Error(id + " · non-finite geometry at " + t);
    return {
      state: JSON.stringify([
        node.tagName,
        node.textContent,
        attrs,
        getComputedStyle(node).visibility,
      ]),
      rect: [r.x, r.y, r.width, r.height],
    };
  });
  return {
    geometry,
    camera: views[2] ?? [],
    credit: [box.left - panelRect.left, box.bottom - panelRect.top],
    caption: rect
      ? { text, rect: [rect.x, rect.y, rect.width, rect.height] }
      : null,
  };
}

type Snapshot = ReturnType<typeof frame>;
function near(a: number[], b: number[], context: string, tolerance = 1) {
  assert.equal(a.length, b.length, context);
  a.forEach((v, i) =>
    assert.ok(
      Math.abs(v - b[i]) <= tolerance,
      context + " · " + v + " vs " + b[i],
    ),
  );
}
function compare(a: Snapshot, b: Snapshot, context: string) {
  assert.equal(
    a.geometry.length,
    b.geometry.length,
    context + " · missing marks",
  );
  a.geometry.forEach((item, i) => {
    assert.ok(
      item.state === b.geometry[i].state,
      context + " · different mark " + i,
    );
    near(item.rect, b.geometry[i].rect, context + " · mark " + i);
  });
  near(a.camera, b.camera, context + " · camera", 0.00001);
  near(a.credit, b.credit, context + " · credits");
  if (a.caption && b.caption) {
    assert.equal(a.caption.text, b.caption.text, context + " · caption");
    near(a.caption.rect, b.caption.rect, context + " · caption box");
  }
}

export async function checkGeoSeeks(
  page: Page,
  project: Page,
  sceneId: string,
  times: number[],
  capture: (t: number) => Promise<void>,
): Promise<void> {
  assert.ok(times.length, "Supply at least one map sample");
  const duration = await page.evaluate(() => (window as Player).PREVIEW!.dur);
  const samples = new Map<number, Snapshot>();
  let credit: number[] | undefined;
  const ordered = [...times].sort((a, b) => a - b);
  for (const backwards of [false, true]) {
    for (const requested of backwards ? [...ordered].reverse() : ordered) {
      const t = Math.max(0, Math.min(requested, duration - 0.001));
      const context =
        sceneId + " · " + t + "s" + (backwards ? " backward" : " forward");
      const [preview, exported] = await Promise.all([
        page.evaluate(frame, { id: sceneId, t, preview: true, backwards }),
        project.evaluate(frame, { id: sceneId, t, preview: false, backwards }),
      ]);
      compare(preview, exported, context);
      credit ??= preview.credit;
      near(preview.credit, credit, context + " · credit moved");
      if (backwards)
        compare(preview, samples.get(t)!, context + " · seek replay");
      else {
        samples.set(t, preview);
        await capture(requested);
      }
    }
  }
}
