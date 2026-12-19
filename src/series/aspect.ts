/**
 * Aspect ratios for series episodes. Every scene is written for a 1920 x 1080
 * stage; a 9:16 or 1:1 episode shows that stage in a taller or square frame:
 *
 * - "window": the whole 16:9 scene (backdrop and elements), scaled and placed
 *   in the frame, its top and bottom edges faded into the frame's background.
 *   Hand-placed scenes fit the frame's width; a skit is shown at full size on a
 *   narrower floor (its cast moves closer together, see `reflowSkit`).
 * - "native": the backdrop covers the frame and the elements are laid out in
 *   the frame's own pixels (recipes do this, see recipes-column.ts).
 *
 * 16:9 is the default and changes nothing.
 */
export const SERIES_ASPECTS = ["16:9", "9:16", "1:1"] as const;
export type SeriesAspect = (typeof SERIES_ASPECTS)[number];

export interface SeriesFrame {
  w: number;
  h: number;
  /** Scene text area. Portrait captions share this area. Wide and square use a separate strip below. */
  safe: { l: number; r: number; t: number; b: number };
  /**
   * Recipes lay out on a smaller canvas scaled up by k, so the elements' own
   * fixed sizes (list rows, card labels) read at phone size.
   */
  canvas: { w: number; h: number; k: number };
}

export const SERIES_FRAMES: Record<SeriesAspect, SeriesFrame> = {
  "16:9": {
    w: 1920,
    h: 1080,
    safe: { l: 160, r: 1760, t: 90, b: 900 },
    canvas: { w: 1920, h: 1080, k: 1 },
  },
  // Shorts and Reels cover the top ~220 px (title, account) and the bottom
  // ~420 px (buttons, description). Platform presets refine these bounds.
  "9:16": {
    w: 1080,
    h: 1920,
    safe: { l: 90, r: 990, t: 250, b: 1400 },
    canvas: { w: 720, h: 1280, k: 1.5 },
  },
  "1:1": {
    w: 1080,
    h: 1080,
    safe: { l: 80, r: 1000, t: 110, b: 860 },
    canvas: { w: 864, h: 864, k: 1.25 },
  },
};

export function isSeriesAspect(v: unknown): v is SeriesAspect {
  return (SERIES_ASPECTS as readonly unknown[]).includes(v);
}

/** How the 16:9 stage sits in the frame: scaled by k, its top-left at (x, y). */
export interface StagePlacement {
  mode: "window" | "native";
  k: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The stage's visible x range (world pixels), for clamping speech bubbles. */
  view: [number, number];
  /** Where the screen elements go instead (scaled by k, top-left at x, y). */
  screen?: { k: number; x: number; y: number };
}

export interface Reframe {
  /** The stage's scale in the frame (default: fit the width, or 1 for a skit). */
  scale?: number;
  /** The stage point at the centre of the picture (default 960, 540). */
  focus?: [number, number];
}

const round = (n: number) => Math.round(n * 10000) / 10000;

/**
 * Where the 16:9 stage goes in a 9:16 or 1:1 frame. `native` covers the frame
 * with the backdrop; `window` shows the whole scene, centred on the safe area.
 */
export function stagePlacement(
  aspect: Exclude<SeriesAspect, "16:9">,
  mode: "window" | "native",
  opts: { skit?: boolean; reframe?: Reframe } = {},
): StagePlacement {
  const f = SERIES_FRAMES[aspect];
  if (mode === "native") {
    const k = Math.max(f.w / 1920, f.h / 1080);
    return {
      mode,
      k: round(k),
      x: round((f.w - 1920 * k) / 2),
      y: round((f.h - 1080 * k) / 2),
      w: f.w,
      h: f.h,
      view: [round(960 - f.w / k / 2), round(960 + f.w / k / 2)],
    };
  }
  const k = opts.reframe?.scale ?? (opts.skit ? 1 : f.w / 1920);
  const [fx, fy] = opts.reframe?.focus ?? [960, 540];
  // the picture's centre: the frame's centre across, the safe area's middle down
  // (a full-height skit in a square frame fills it)
  const cy =
    1080 * k >= f.h ? f.h / 2 : Math.min(f.h / 2, (f.safe.t + f.safe.b) / 2);
  const x = Math.min(0, Math.max(f.w - 1920 * k, f.w / 2 - fx * k));
  const y = cy - fy * k;
  return {
    mode,
    k: round(k),
    x: round(x),
    y: round(y),
    w: f.w,
    h: f.h,
    view: [round(-x / k), round((f.w - x) / k)],
  };
}

/**
 * Where a skit's stage and its screen elements go in a 9:16 or 1:1 frame: the
 * stage at full size with its floor low in the frame (above the captions), the
 * screen elements (titles, diagrams) fitted to the width above it.
 */
export function skitPlacement(
  aspect: Exclude<SeriesAspect, "16:9">,
  floor: number,
  reframe?: Reframe,
): StagePlacement {
  const f = SERIES_FRAMES[aspect];
  const base = stagePlacement(aspect, "window", {
    skit: true,
    ...(reframe ? { reframe } : {}),
  });
  const fit = f.w / 1920;
  if (reframe?.focus) {
    return { ...base, screen: { k: round(fit), x: 0, y: f.safe.t - 60 } };
  }
  // the floor over the safe area's bottom: the name tags inside it, above the captions
  // (a square frame has no room to spare above a skit's labels: just clear the tags)
  const lift = aspect === "1:1" ? 62 : 80;
  const y = Math.min(f.h - 1080 * base.k, f.safe.b - lift - floor * base.k);
  return {
    ...base,
    y: round(y),
    screen: {
      k: round(fit),
      x: 0,
      y: f.safe.t - (aspect === "1:1" ? 60 : 30),
    },
  };
}
