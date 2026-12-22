import type { EditorialTreatment } from "./editorial-schema";
/**
 * Recipes of the format packs (chat story, quiz, countdown, race, ...): each is
 * laid out by one function for every frame, from the frame's safe box. In 16:9
 * that is stage pixels; in 9:16 and 1:1 it is the
 * frame's canvas (the scene lays out natively, see formats.ts). Most packs
 * lean on one element of their own (messenger, quiz, race, ...) that fills a
 * box, so the recipe only picks the box, the type size and the heading.
 */
import { SERIES_FRAMES, type SeriesAspect } from "../aspect";
import { recipeBottom } from "../platforms";
import {
  EM,
  beats,
  fit,
  timed,
  wrapLines,
  type Anchor,
  type Ctx,
  type Of,
  type PlacedElement,
} from "./recipes";
import { PACK_RECIPES, type RecipeElement } from "./schema";

export type PackRecipe = (typeof PACK_RECIPES)[number];

/** The safe box of a frame, in the pixels its screen elements use. */
export interface Box {
  aspect: SeriesAspect;
  l: number;
  r: number;
  t: number;
  b: number;
  w: number;
  h: number;
  cx: number;
  /** The whole canvas. */
  W: number;
  H: number;
  wide: boolean;
}

export function frameBox(aspect: SeriesAspect, captions = true): Box {
  const f = SERIES_FRAMES[aspect];
  const k = f.canvas.k;
  const l = Math.round(f.safe.l / k),
    r = Math.round(f.safe.r / k),
    t = Math.round(f.safe.t / k),
    b = recipeBottom(aspect, captions);
  return {
    aspect,
    l,
    r,
    t,
    b,
    w: r - l,
    h: b - t,
    cx: Math.round((l + r) / 2),
    W: f.canvas.w,
    H: f.canvas.h,
    wide: aspect === "16:9",
  };
}

export function isPackRecipe(name: string): name is PackRecipe {
  return (PACK_RECIPES as readonly string[]).includes(name);
}

/** A display heading in a box (one or two lines, sized to fit), or nothing. */
export function packHeading(
  text: string | undefined,
  at: Anchor,
  ctx: Ctx,
  box: { x: number; y: number; w: number },
  o: { max?: number; align?: "left" | "center"; kicker?: string } = {},
): PlacedElement[] {
  if (!text) return [];
  return [
    timed(
      {
        type: "title",
        text,
        ...(o.kicker ? { kicker: o.kicker } : {}),
        x: box.x,
        // display type draws a little above its box: start under the safe top
        y: box.y + 16,
        w: box.w,
        align: o.align ?? "center",
        size: fit(text.toUpperCase(), box.w, o.max ?? 96, EM.bebas),
        enter: "rise",
      },
      undefined,
      at,
      ctx,
    ),
  ];
}

/** A recipe's own fields, for the element it becomes (without the recipe's shared ones). */
function own(r: object, drop: string[] = []): Record<string, unknown> {
  const shared = ["type", "recipe", "layout", "in", "out", ...drop];
  return Object.fromEntries(
    Object.entries(r).filter(([k]) => !shared.includes(k)),
  );
}

const first = (ctx: Ctx): Anchor => ctx.in ?? (ctx.lines ? { line: 0 } : 0.3);

// ---------- chat story ----------

function chat(r: Of<"chat">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const frame = r.frame ?? (B.wide ? "phone" : "full");
  let x: number, y: number, w: number, h: number;
  let head: PlacedElement[] = [];
  if (B.wide) {
    h = B.h - 10;
    w = Math.round(h * 0.62);
    y = B.t + 5;
    if (r.title && ctx.layout === 2) {
      x = B.r - w - 40;
      head = packHeading(
        r.title,
        at,
        ctx,
        { x: B.l, y: 380, w: x - B.l - 80 },
        {
          max: 120,
          align: "left",
        },
      );
    } else {
      x = B.cx - Math.round(w / 2);
      if (r.title)
        head = packHeading(
          r.title,
          at,
          ctx,
          { x: B.l, y: 420, w: x - B.l - 60 },
          {
            max: 84,
            align: "left",
          },
        );
    }
  } else {
    const hh = r.title ? Math.round(B.w / 7) + 40 : 0;
    w = B.aspect === "1:1" ? Math.round(B.h * 0.8) : B.w;
    h = B.h - hh;
    x = B.cx - Math.round(w / 2);
    y = B.t + hh;
    if (r.title)
      head = packHeading(
        r.title,
        at,
        ctx,
        { x: B.l, y: B.t, w: B.w },
        {
          max: Math.round(B.w / 7),
        },
      );
  }
  const size = Math.round(Math.min(w / (frame === "phone" ? 16.5 : 22), 32));
  return [
    ...head,
    timed(
      {
        type: "messenger",
        x,
        y,
        w,
        h,
        size,
        frame,
        ...(r.theme ? { theme: r.theme } : {}),
        ...(r.dark ? { dark: true } : {}),
        ...(r.name ? { title: r.name } : {}),
        ...(r.me ? { me: r.me } : {}),
        ...(r.group !== undefined ? { group: r.group } : {}),
        ...(r.messages ? { messages: r.messages } : {}),
        ...(r.twist ? { twist: r.twist } : {}),
        enter: "rise",
      } as PlacedElement,
      undefined,
      at,
      ctx,
    ),
  ];
}

// ---------- story narration ----------

function story(r: Of<"story">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  let card: { x: number; y: number; w: number; h: number };
  let clip: { x: number; y: number; w: number; h: number } | null = null;
  if (B.wide) {
    const w = r.clip ? 900 : 1100;
    const x = r.clip
      ? ctx.layout === 2
        ? B.r - w
        : B.l
      : B.cx - Math.round(w / 2);
    card = { x, y: B.t + 10, w, h: B.h - 20 };
    if (r.clip)
      clip = {
        x: ctx.layout === 2 ? B.l : B.l + w + 60,
        y: B.t + 60,
        w: B.w - w - 60,
        h: B.h - 120,
      };
  } else {
    const ch = r.clip ? Math.round(B.h * 0.36) : 0;
    // Leave the rooftop runner visible below a portrait post, including mid-jump.
    const space = B.aspect === "9:16" && !ctx.captions && !r.comments?.length
      ? Math.round(B.h * 0.26) : 0;
    card = { x: B.l, y: B.t, w: B.w, h: B.h - (ch ? ch + 24 : space) };
    if (r.clip) clip = { x: B.l, y: B.b - ch, w: B.w, h: ch };
  }
  const size = Math.round(Math.min(card.w / (B.wide ? 30 : 23), 36));
  const els: PlacedElement[] = [];
  if (clip && r.clip)
    els.push(
      timed(
        { type: "media", src: r.clip, ...clip, fit: "cover", move: "none" },
        undefined,
        at,
        ctx,
      ) as PlacedElement,
    );
  els.push(
    timed(
      {
        type: "post",
        ...card,
        size,
        title: r.title,
        ...(r.community ? { community: r.community } : {}),
        ...(r.author ? { author: r.author } : {}),
        ...(r.ago ? { ago: r.ago } : {}),
        ...(r.votes !== undefined ? { votes: r.votes } : {}),
        ...(r.body ? { body: r.body } : {}),
        ...(r.comments ? { comments: r.comments } : {}),
        ...(r.source ? { source: r.source } : {}),
        ...(r.credit ? { credit: r.credit } : {}),
        ...(r.theme ? { theme: r.theme } : {}),
        enter: "rise",
      } as PlacedElement,
      undefined,
      at,
      ctx,
    ),
  );
  return els;
}

// ---------- quiz ----------

function quiz(r: Of<"quiz">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const { comment, commentAt, accent } = r;
  const fields = own(r, ["comment", "commentAt", "accent"]);
  const size = B.wide ? 58 : B.aspect === "9:16" ? 40 : 34;
  const w = B.wide ? 1440 : B.w;
  const y = B.t + (B.wide ? 140 : 70);
  const revealAt =
    r.revealAt ?? (ctx.lines >= 2 ? { line: ctx.lines - 1 } : undefined);
  const els: PlacedElement[] = [
    timed(
      {
        type: "quiz",
        ...fields,
        ...(revealAt !== undefined ? { revealAt } : {}),
        ...(accent ? { color: accent } : {}),
        x: B.cx - Math.round(w / 2),
        y,
        w,
        ...(B.aspect === "9:16" && ctx.captions
          ? { h: B.b - y - (comment ? 92 : 0) }
          : {}),
        size,
        ...(B.wide && (r.options?.length ?? 2) === 4 ? { columns: 2 } : {}),
        enter: "rise",
      } as PlacedElement,
      undefined,
      at,
      ctx,
    ),
  ];
  if (comment)
    els.push(
      timed(
        {
          type: "badge",
          text: comment,
          style: "cta",
          x: B.cx,
          anchor: "center",
          y: B.b - (B.wide ? 90 : 80),
        } as PlacedElement,
        commentAt ??
          (ctx.lines
            ? { line: ctx.lines - 1, at: "end", offset: -0.4 }
            : { end: -2 }),
        at,
        ctx,
      ),
    );
  return els;
}

// ---------- top-N countdown and facts ----------

function countdown(r: Of<"countdown">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const pad = B.wide ? 20 : 0;
  return [
    timed(
      {
        type: "rank",
        ...own(r, ["accent"]),
        ...(r.accent ? { color: r.accent } : {}),
        x: B.l + pad,
        y: B.t + pad,
        w: B.w - 2 * pad,
        h: B.h - 2 * pad,
        size: B.wide ? 58 : B.aspect === "9:16" ? 44 : 38,
      } as PlacedElement,
      undefined,
      at,
      ctx,
    ),
  ];
}

/** The largest size (≤ max) at which text wraps into `h` in `w`. */
function blockSize(
  text: string,
  w: number,
  h: number,
  max: number,
  em: number,
) {
  let size = max;
  while (size > 24 && wrapLines(text, w, size, em) * size * 1.22 > h) size -= 2;
  return size;
}

function fact(r: Of<"fact">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const late: Anchor = ctx.lines > 1 ? { line: 1 } : { t: 1.2 };
  const icon = r.icon ? Math.round(B.h * (B.wide ? 0.26 : 0.22)) : 0;
  const kickY = B.t + (B.wide ? 30 : 10);
  const top = kickY + 80 + (icon ? icon + 30 : 0);
  const hookH = r.hook ? 110 : 0;
  const srcH = r.source ? 50 : 0;
  const tw = B.wide ? 1400 : B.w;
  const size = blockSize(
    r.fact,
    tw,
    B.b - top - hookH - srcH - 20,
    B.wide ? 84 : 60,
    EM.sans,
  );
  const lines = wrapLines(r.fact, tw, size, EM.sans);
  const els: PlacedElement[] = [
    timed(
      {
        type: "badge",
        text: r.kicker ?? "DID YOU KNOW?",
        ...(r.accent ? { color: r.accent } : { color: "sun" }),
        size: B.wide ? 30 : 24,
        x: B.cx,
        anchor: "center",
        y: kickY,
      } as PlacedElement,
      undefined,
      at,
      ctx,
    ),
  ];
  if (r.icon)
    els.push(
      timed(
        {
          type: "prop",
          icon: r.icon,
          size: icon,
          ring: true,
          ...(r.accent ? { color: r.accent } : {}),
          motion: "float",
          x: B.cx - Math.round(icon / 2),
          y: kickY + 80,
        } as PlacedElement,
        undefined,
        at,
        ctx,
      ),
    );
  els.push(
    timed(
      {
        type: "text",
        text: r.fact,
        font: "sans",
        size,
        x: B.cx,
        anchor: "center",
        align: "center",
        y: top,
        w: tw,
        color: "paper",
        enter: "rise",
      } as PlacedElement,
      undefined,
      { ...(typeof at === "object" ? at : { t: at }), offset: 0.3 } as Anchor,
      ctx,
    ),
  );
  if (r.source)
    els.push(
      timed(
        {
          type: "text",
          text: `Source: ${r.source}`,
          font: "mono",
          size: B.wide ? 24 : 18,
          x: B.cx,
          anchor: "center",
          align: "center",
          y: Math.round(top + lines * size * 1.22 + 24),
          w: tw,
          color: "#9aa3b8",
        } as PlacedElement,
        undefined,
        late,
        ctx,
      ),
    );
  if (r.hook)
    els.push(
      timed(
        {
          type: "badge",
          text: r.hook,
          style: "cta",
          x: B.cx,
          anchor: "center",
          y: B.b - 90,
        } as PlacedElement,
        r.hookAt ??
          (ctx.lines
            ? { line: ctx.lines - 1, at: "end", offset: -0.6 }
            : { end: -2 }),
        at,
        ctx,
      ),
    );
  return els;
}

// ---------- data race ----------

function race(r: Of<"race">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const headH = r.title ? (B.wide ? 130 : Math.round(B.w / 7) + 36) : 0;
  const head = packHeading(
    r.title,
    at,
    ctx,
    { x: B.l, y: B.t, w: B.w },
    {
      max: B.wide ? 96 : Math.round(B.w / 7),
      align: B.wide ? "left" : "center",
    },
  );
  return [
    ...head,
    timed(
      {
        type: "race",
        ...own(r, ["title", "accent"]),
        x: B.l,
        y: B.t + headH,
        w: B.w,
        h: B.h - headH,
        size: B.wide ? 30 : B.aspect === "9:16" ? 24 : 22,
        ...(B.wide ? {} : { nameWidth: 0.26 }),
      } as PlacedElement,
      undefined,
      at,
      ctx,
    ),
  ];
}

// ---------- iceberg ----------

/** The iceberg art's depth lines and waterline (viewBox 0 -120 1600 1320). */
const ICE_DEPTHS = [300, 470, 640, 810, 980];

function iceberg(r: Of<"iceberg">, ctx: Ctx, B: Box): PlacedElement[] {
  const n = r.tiers.length;
  const at = beats(n, ctx).map((b, i) => r.tiers[i]!.at ?? b);
  // the art's five lines: tier k takes one spread from the surface to the abyss
  const line = r.tiers.map((_, k) => Math.round((k * 4) / (n - 1)));
  const reveal = ICE_DEPTHS.map((_, d) => {
    const k = line.findIndex((l) => l >= d);
    return at[k < 0 ? n - 1 : k]!;
  });
  const els: PlacedElement[] = [];
  const out = ctx.out !== undefined ? { out: ctx.out } : {};
  if (B.wide) {
    const w = 1100,
      s = w / 1600,
      x = 100,
      y = B.t + (r.title ? 150 : 60);
    const lineY = (k: number) => y + (ICE_DEPTHS[line[k]!]! + 120) * s;
    // sink so each tier's line sits above the bottom of the safe area as it is revealed
    const shift = r.tiers.map((_, k) => Math.max(0, lineY(k) - (B.b - 170)));
    const moves = (y0: number) =>
      shift.flatMap((d, k) =>
        k && d !== shift[k - 1] ? [{ at: at[k]!, y: y0 - d, dur: 0.9 }] : [],
      );
    if (r.title)
      els.push(
        ...packHeading(
          r.title,
          at[0]!,
          ctx,
          { x: B.l, y: B.t, w: B.w },
          {
            max: 96,
            align: "left",
          },
        ).map((e) => ({ ...e, moves: moves(B.t + 16) }) as PlacedElement),
      );
    els.push({
      type: "iceberg",
      x,
      y,
      w,
      water: true,
      labels: ICE_DEPTHS.map(() => " "),
      reveal,
      in: ctx.in ?? 0.2,
      ...out,
      moves: moves(y),
    } as PlacedElement);
    const tx = Math.round(x + 1520 * s),
      tw = B.r + 120 - tx;
    r.tiers.forEach((t, k) => {
      const ly = Math.round(lineY(k));
      const name = t.name.toUpperCase();
      // the depth sits at the left end of its line, the name and items at the right
      const parts: Array<[string, number, string, number, number, number]> = [
        ...(t.depth
          ? [
              [t.depth, 20, "mono", ly - 32, Math.round(x + 130 * s), 300] as [
                string,
                number,
                string,
                number,
                number,
                number,
              ],
            ]
          : []),
        [name, fit(name, tw, 44, EM.bebas), "display", ly - 52, tx, tw],
        ...(t.items?.length
          ? [
              [t.items.join(" · "), 22, "sans", ly + 10, tx, tw] as [
                string,
                number,
                string,
                number,
                number,
                number,
              ],
            ]
          : []),
      ];
      parts.forEach(([text, size, font, ty, px, pw]) =>
        els.push({
          type: "text",
          text,
          font,
          size,
          x: px,
          y: ty,
          w: pw,
          color:
            font === "mono" ? "#9beeff" : font === "sans" ? "#c9ccd8" : "paper",
          in: at[k]!,
          ...out,
          moves: moves(ty),
        } as PlacedElement),
      );
    });
    return els;
  }
  // tall and square frames: the whole berg on top, the current tier written under it
  const w = B.w + 120,
    s = w / 1600,
    x = B.l - 60;
  const headH = r.title ? Math.round(B.w / 8) + 40 : 0;
  if (r.title)
    els.push(
      ...packHeading(
        r.title,
        at[0]!,
        ctx,
        { x: B.l, y: B.t, w: B.w },
        {
          max: Math.round(B.w / 8),
        },
      ),
    );
  const y = B.t + headH;
  const bergH = Math.round(1320 * s);
  els.push({
    type: "iceberg",
    x,
    y,
    w,
    water: true,
    labels: ICE_DEPTHS.map(() => " "),
    reveal,
    in: ctx.in ?? 0.2,
    ...out,
  } as PlacedElement);
  const ty = Math.min(B.b - 150, y + bergH - Math.round(80 * s * 4));
  r.tiers.forEach((t, k) => {
    const until = k < n - 1 ? { out: at[k + 1]! } : out;
    const name = t.name.toUpperCase();
    els.push({
      type: "title",
      text: name,
      ...(t.depth ? { kicker: t.depth } : {}),
      x: B.l,
      y: ty,
      w: B.w,
      align: "center",
      size: fit(name, B.w, 64, EM.bebas),
      in: at[k]!,
      ...until,
    } as PlacedElement);
    if (t.items?.length)
      els.push({
        type: "text",
        text: t.items.join(" · "),
        font: "sans",
        size: 26,
        x: B.cx,
        anchor: "center",
        align: "center",
        y: ty + (t.depth ? 120 : 76),
        w: B.w,
        color: "#c9ccd8",
        in: at[k]!,
        ...until,
      } as PlacedElement);
  });
  return els;
}

// ---------- whiteboard ----------

const MARKERS = ["blue", "red", "green", "orange", "purple", "blue"] as const;
/** Caveat's average letter width, in ems. */
const EM_HAND = 0.45;

type SketchItem = {
  draw: string;
  x: number;
  y: number;
  [k: string]: unknown;
};

function whiteboard(r: Of<"whiteboard">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const n = r.steps.length;
  const beat = beats(n, ctx).map((b, i) => r.steps[i]!.at ?? b);
  // A board cued one line per step needs short strokes. The hand queues its
  // strokes serially, so a long arrow or icon can push the next label offscreen.
  const lineCued = r.steps.every(
    (st, i) => typeof st.at === "object" && st.at.line === i,
  );
  const W = B.w,
    H = B.h;
  const items: SketchItem[] = [];
  let top = B.wide ? 30 : 20;
  if (r.title) {
    const size = fit(r.title, W * 0.86, B.wide ? 104 : 80, EM_HAND);
    const y = Math.round(size * 0.6) + 10;
    const tw = Math.min(W * 0.86, r.title.length * size * EM_HAND);
    items.push({ draw: "text", x: W / 2, y, text: r.title, size, at });
    items.push({
      draw: "underline",
      x: W / 2,
      y: Math.round(y + size * 0.55),
      w: Math.round(tw * 1.02),
      color: "red",
    });
    top = Math.round(y + size * 0.55 + 40);
  }
  // the grid: one row (or column) when it fits, else two, in a snake so arrows stay short
  const cols = B.wide
    ? n <= 4
      ? n
      : Math.ceil(n / 2)
    : B.aspect === "9:16"
      ? n <= 4
        ? 1
        : 2
      : n <= 3
        ? n
        : Math.ceil(n / 2);
  const rows = Math.ceil(n / cols);
  const cellW = W / cols,
    cellH = (H - top - 20) / rows;
  const single = cols === 1;
  const icon = Math.round(
    single
      ? Math.min(cellH * 0.7, W * 0.26, 150)
      : Math.min(cellH * 0.6, cellW * 0.5, 240),
  );
  type Spot = {
    ix: number;
    iy: number;
    lx: number;
    ly: number;
    size: number;
    lw: number;
  };
  const spots: Spot[] = r.steps.map((st, i) => {
    const row = Math.floor(i / cols);
    const k = i % cols;
    const col = row % 2 ? cols - 1 - k : k;
    if (single) {
      const iy = Math.round(top + cellH * (i + 0.5));
      const ix = Math.round(W * 0.18);
      const room = W - ix - icon / 2 - 50;
      const size = fit(st.text, room, st.icon ? 76 : 92, EM_HAND);
      const lw = Math.min(room, st.text.length * size * EM_HAND);
      return {
        ix,
        iy,
        lx: Math.round(ix + icon / 2 + 40 + lw / 2),
        ly: iy,
        size,
        lw,
      };
    }
    const ix = Math.round(cellW * (col + 0.5));
    const size = fit(
      st.text,
      cellW * 0.9,
      st.icon ? (B.wide ? 76 : 60) : B.wide ? 96 : 72,
      EM_HAND,
    );
    const lw = Math.min(cellW * 0.9, st.text.length * size * EM_HAND);
    // the icon and its label, centred in the cell together
    const block = st.icon ? icon + size * 1.35 : 0;
    const iy = Math.round(
      top +
        cellH * row +
        (st.icon ? (cellH - block) / 2 + icon / 2 : cellH / 2),
    );
    return {
      ix,
      iy,
      lx: ix,
      ly: st.icon ? Math.round(iy + icon / 2 + size * 0.75) : iy,
      size,
      lw,
    };
  });
  r.steps.forEach((st, i) => {
    const s = spots[i]!;
    const color = st.color ?? MARKERS[i % MARKERS.length]!;
    if (i) {
      const a = spots[i - 1]!;
      const sameRow =
        !single && Math.floor(i / cols) === Math.floor((i - 1) / cols);
      const pad = 22;
      const edge = (x: number) => Math.max(30, Math.min(W - 30, x));
      // a new row turns at the side the snake is on: a U-shaped arrow beside both icons
      const side =
        (i - 1) % cols === cols - 1 && Math.floor((i - 1) / cols) % 2 === 0
          ? 1
          : -1;
      const from: [number, number] = single
        ? [a.ix, a.iy + icon / 2 + pad]
        : sameRow
          ? [a.ix + Math.sign(s.ix - a.ix) * (icon / 2 + pad), a.iy]
          : [edge(a.ix + side * (Math.max(icon, a.lw) / 2 + pad)), a.iy];
      const to: [number, number] = single
        ? [s.ix, s.iy - icon / 2 - pad]
        : sameRow
          ? [s.ix - Math.sign(s.ix - a.ix) * (icon / 2 + pad), s.iy]
          : [edge(s.ix + side * (Math.max(icon, s.lw) / 2 + pad)), s.iy];
      items.push({
        draw: "arrow",
        x: Math.round(from[0]),
        y: Math.round(from[1]),
        to: [Math.round(to[0]), Math.round(to[1])],
        bend: single ? 0 : sameRow ? (i % 2 ? 0.14 : -0.14) : -0.5 * side,
        at: beat[i]!,
        ...(lineCued ? { dur: 0.14 } : {}),
      });
    }
    if (st.icon)
      items.push({
        draw: "icon",
        icon: st.icon,
        x: s.ix,
        y: s.iy,
        size: icon,
        color,
        ...(lineCued ? { dur: 0.22 } : {}),
        ...(i ? {} : { at: beat[0]! }),
      });
    items.push({
      draw: "text",
      text: st.text,
      x: s.lx,
      y: s.ly,
      size: s.size,
      color: st.icon ? "black" : color,
      ...(lineCued ? { dur: 0.32 } : {}),
      ...(i || st.icon ? {} : { at: beat[0]! }),
    });
  });
  if (r.circle !== undefined && r.circle < n) {
    const s = spots[r.circle]!;
    const st = r.steps[r.circle]!;
    const y0 = st.icon ? s.iy - icon / 2 : s.ly - s.size * 0.6;
    const y1 = s.ly + s.size * 0.6;
    const x0 = Math.min(st.icon ? s.ix - icon / 2 : s.lx, s.lx - s.lw / 2);
    const x1 = Math.max(st.icon ? s.ix + icon / 2 : s.lx, s.lx + s.lw / 2);
    items.push({
      draw: "circle",
      x: Math.round((x0 + x1) / 2),
      y: Math.round((y0 + y1) / 2),
      w: Math.round((x1 - x0) * (single ? 1.04 : 1.2) + 40),
      h: Math.round((y1 - y0) * 1.25 + 30),
      color: "red",
      ...(lineCued ? { dur: 0.25 } : {}),
      ...(r.circleAt
        ? { at: r.circleAt }
        : ctx.lines
          ? { at: { line: ctx.lines - 1, at: "end" as const, offset: -1 } }
          : {}),
    });
  }
  return [
    timed(
      {
        type: "sketch",
        x: B.l,
        y: B.t,
        w: W,
        h: H,
        ...(r.hand === false ? { hand: false } : {}),
        items,
      } as PlacedElement,
      undefined,
      at,
      ctx,
    ),
  ];
}

// ---------- documentary ----------

/** JetBrains Mono's advance with the dateline's letter spacing, in ems. */
const EM_TYPED = 0.78;

function dateline(r: Of<"dateline">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const els: PlacedElement[] = [];
  const add = (e: Record<string, unknown>) =>
    els.push(timed(e as PlacedElement, undefined, at, ctx));
  if (r.map)
    add({
      type: "atlas",
      x: 0,
      y: 0,
      w: B.W,
      h: B.H,
      size: Math.round(Math.min(B.W, B.H) / 26),
      stops: [
        {
          lon: r.map.lon,
          lat: r.map.lat,
          zoom: r.map.zoom ?? 8,
          ...(r.map.label ? { label: r.map.label } : {}),
        },
      ],
    });
  else if (r.photo) {
    // full bleed where the frame allows it; a tall frame keeps a band above and below
    const h = Math.min(B.H, 1080);
    add({
      type: "media",
      src: r.photo,
      x: 0,
      y: Math.round((B.H - h) / 2),
      w: B.W,
      h,
      frame: "none",
      move: r.move ?? "zoom-in",
      amount: 0.1,
      ...(r.focus ? { focus: r.focus } : {}),
    });
  }
  const tone = r.tone ?? (r.photo && !r.map ? "sepia" : "none");
  if (r.tone !== "none" || r.photo || r.map)
    add({
      type: "archival",
      x: 0,
      y: 0,
      w: B.W,
      h: B.H,
      tone,
      ...(r.tone === "none" ? { grain: 0.35 } : {}),
    });
  if (r.title)
    els.push(
      ...packHeading(
        r.title,
        at,
        ctx,
        { x: B.l, y: B.t, w: B.w },
        {
          max: B.wide ? 96 : 64,
          align: "left",
        },
      ),
    );
  const card = r.card ?? "lower";
  const w =
    card === "card"
      ? Math.round(B.wide ? 640 : B.w * 0.9)
      : B.wide
        ? Math.round(B.w * 0.62)
        : B.w;
  const pad = card === "card" ? 1.1 * 2 : 0;
  const base = B.wide ? 40 : 30;
  const size = Math.max(
    16,
    Math.min(
      base,
      Math.floor(
        (w * (card === "card" ? 0.8 : 0.95)) /
          (Math.max(8, r.date.length) * EM_TYPED + pad),
      ),
    ),
  );
  // the card's height, from its parts (the rule, date, place and note)
  const tall =
    size *
    ((card === "card" ? 2.1 : 0.5) +
      1 +
      (r.place
        ? 0.25 +
          1.8 *
            Math.max(
              1,
              wrapLines(
                r.place,
                w - (card === "card" ? size * 2.2 : 0),
                size * 1.7,
                EM.serif,
              ),
            )
        : 0) +
      (r.note ? 1.1 : 0) +
      0.2);
  add({
    type: "dateline",
    x: card === "card" && B.wide ? B.r - w - 20 : B.l,
    y: Math.round(B.b - tall - (card === "card" ? 30 : 10)),
    w,
    size,
    date: r.date,
    ...(r.place ? { place: r.place } : {}),
    ...(r.note ? { note: r.note } : {}),
    ...(card === "card" ? { style: "card" } : {}),
  });
  return els;
}

function chronicle(r: Of<"chronicle">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const beat = beats(r.events.length, ctx).map((b, i) => r.events[i]!.at ?? b);
  const hh = r.title ? (B.wide ? 140 : Math.round(B.w / 6) + 30) : 0;
  const els: PlacedElement[] = [
    ...packHeading(
      r.title,
      at,
      ctx,
      { x: B.l, y: B.t, w: B.w },
      {
        max: B.wide ? 96 : Math.round(B.w / 6),
        align: B.wide ? "left" : "center",
      },
    ),
    timed(
      {
        type: "chronicle",
        ...(B.aspect === "9:16" ? { direction: "down" } : {}),
        x: B.l,
        y: B.t + hh,
        w: B.w,
        h: B.h - hh,
        events: r.events.map((e, i) => ({
          date: e.date,
          text: e.text,
          at: beat[i]!,
        })),
      } as PlacedElement,
      undefined,
      at,
      ctx,
    ),
  ];
  if (r.film !== false)
    els.push(
      timed(
        {
          type: "archival",
          x: 0,
          y: 0,
          w: B.W,
          h: B.H,
          tone: "none",
          grain: 0.35,
        } as PlacedElement,
        undefined,
        at,
        ctx,
      ),
    );
  return els;
}

// ---------- motivation and calm ----------

function verse(r: Of<"verse">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const font = r.font ?? "serif";
  const em = font === "sans" ? EM.sans : font === "hand" ? 0.45 : EM.serif;
  // the quote's words; without text, an estimate from the line count
  const text = r.text ?? "x".repeat(Math.max(40, (ctx.lines || 2) * 52));
  const w = Math.round(B.w * (B.wide ? 0.78 : 1));
  const room = (r.breathe ? 0.5 : 0.78) * B.h;
  const lh = font === "hand" ? 1.05 : 1.15;
  let size = B.wide ? 110 : 76;
  while (
    size > 28 &&
    wrapLines(text, w, size, em) * size * lh +
      (r.by ? size * 0.85 : 0) +
      (r.kicker ? size * 0.8 : 0) >
      room
  )
    size -= 2;
  const tall =
    wrapLines(text, w, size, em) * size * lh +
    (r.by ? size * 0.85 : 0) +
    (r.kicker ? size * 0.8 : 0);
  const els: PlacedElement[] = [];
  // the quote is centred in its band at run time (its words may be the spoken lines)
  const band = r.breathe ? Math.max(room, tall) : Math.max(B.h * 0.9, tall);
  els.push(
    timed(
      {
        type: "verse",
        x: B.cx - Math.round(w / 2),
        y: B.t,
        w,
        h: Math.round(Math.min(B.h, band)),
        size,
        ...(r.text ? { text: r.text } : {}),
        ...(r.by ? { by: r.by } : {}),
        ...(r.kicker ? { kicker: r.kicker } : {}),
        ...(r.font ? { font: r.font } : {}),
        ...(r.pace ? { pace: r.pace } : {}),
      } as PlacedElement,
      undefined,
      at,
      ctx,
    ),
  );
  if (r.breathe) {
    const rr = Math.round(Math.min(B.w * 0.3, B.h * 0.17));
    const lab = Math.round(rr * 0.2);
    els.push(
      timed(
        {
          type: "breathe",
          x: B.cx - rr,
          y: Math.round(B.b - 2 * rr - lab * 2 - 10),
          r: rr,
        } as PlacedElement,
        undefined,
        at,
        ctx,
      ),
    );
  }
  return els;
}

// ---------- POV ----------

function pov(r: Of<"pov">, ctx: Ctx, B: Box): PlacedElement[] {
  const at = first(ctx);
  const n = r.beats.length;
  const beat = beats(n + (r.twist ? 1 : 0), ctx).map(
    (b, i) => (i < n ? r.beats[i]!.at : r.twist?.at) ?? b,
  );
  // the twist has a line of its own when there is one, else it lands at the end of the last
  const twistAt: Anchor =
    r.twist?.at ??
    (ctx.lines && ctx.lines <= n
      ? { line: ctx.lines - 1, at: "end" as const, offset: -0.6 }
      : beat[n]!);
  const els: PlacedElement[] = [];
  const add = (e: Record<string, unknown>, when: Anchor, out?: Anchor) =>
    els.push({
      ...timed(e as PlacedElement, when, when, ctx),
      ...(out !== undefined ? { out } : {}),
    } as PlacedElement);
  // the situation, top: a POV tag and the line in bold sans, like the meme
  const left = B.wide;
  const x = left ? B.l : B.cx;
  const anchor = left ? {} : { anchor: "center" };
  const w = left ? Math.round(B.w * 0.8) : B.w;
  const size = Math.min(
    B.wide ? 66 : 54,
    Math.max(28, Math.floor((w * 2.1) / (r.pov.length * EM.sans))),
  );
  const povLines = wrapLines(r.pov, w, size, EM.sans);
  add(
    {
      type: "badge",
      text: "POV",
      color: "gold",
      size: B.wide ? 30 : 26,
      x,
      y: B.t + 10,
      ...anchor,
    },
    at,
  );
  add(
    {
      type: "text",
      text: r.pov,
      font: "sans",
      size,
      x,
      y: B.t + (B.wide ? 70 : 62),
      w,
      align: left ? "left" : "center",
      color: "paper",
      ...anchor,
    },
    at,
  );
  // the beats, one at a time in the middle
  const top = B.t + (B.wide ? 70 : 62) + povLines * size * 1.2 + 30;
  const room = B.b - top - 20;
  const emo = Math.round(Math.min(room * 0.45, B.wide ? 230 : 200));
  r.beats.forEach((b, i) => {
    const next = i < n - 1 ? beat[i + 1]! : r.twist ? twistAt : undefined;
    const ts = Math.min(
      B.wide ? 84 : 60,
      Math.max(30, Math.floor((B.w * 0.9 * 2) / (b.text.length * EM.bebas))),
    );
    const lines = wrapLines(b.text.toUpperCase(), B.w * 0.9, ts, EM.bebas);
    // an emoji's line box is taller than its glyph
    const block = (b.emoji ? emo * 1.35 : 0) + lines * ts * 1.05;
    const y0 = top + Math.max(0, (room - block) / 2);
    if (b.emoji)
      add(
        {
          type: "text",
          text: b.emoji,
          font: "sans",
          size: emo,
          x: B.cx,
          y: Math.round(y0),
          anchor: "center",
          align: "center",
          enter: "pop",
        },
        beat[i]!,
        next,
      );
    add(
      {
        type: "text",
        text: b.text.toUpperCase(),
        size: ts,
        x: B.cx,
        y: Math.round(y0 + (b.emoji ? emo * 1.35 : 0)),
        w: Math.round(B.w * 0.9),
        anchor: "center",
        align: "center",
        color: "paper",
        enter: "rise",
      },
      beat[i]!,
      next,
    );
  });
  if (r.twist) {
    const ts = Math.min(
      B.wide ? 150 : 96,
      Math.floor((B.w * 0.9) / (r.twist.text.length * EM.bebas)),
    );
    add(
      {
        type: "slam",
        text: r.twist.text.toUpperCase(),
        size: Math.max(40, ts),
        w: Math.round(B.w * 0.95),
        x: B.cx,
        y: Math.round(top + room / 2 - ts / 2),
        anchor: "center",
        color: "alarm",
      },
      twistAt,
    );
  }
  return els;
}

function sourceCard(r: Of<"source-card">, ctx: Ctx, b: Box): PlacedElement[] {
  const rows = [
    {
      text: r.title,
      y: 0.08,
      size: b.wide ? 46 : 62,
      font: "sans" as const,
      color: ctx.accent,
    },
    {
      text: r.text,
      y: 0.33,
      size: b.wide ? 84 : 94,
      font: "serif" as const,
      color: "paper" as const,
    },
    {
      text: r.by,
      y: 0.8,
      size: b.wide ? 36 : 48,
      font: "sans" as const,
      color: "paper" as const,
    },
  ];
  return rows
    .filter((row) => row.text)
    .map((row) =>
      timed(
        {
          type: "text",
          text: row.text,
          x: b.l,
          y: Math.round(b.t + b.h * row.y),
          w: b.w,
          size: Math.min(
            row.size,
            Math.max(
              32,
              Math.floor(b.w / (Math.max(18, row.text.length / 3) * 0.59)),
            ),
          ),
          font: row.font,
          color: row.color,
          align: "left",
          enter: "fade",
        },
        r.in,
        0,
        ctx,
      ),
    );
}
function editorial(
  r: Of<EditorialTreatment>,
  ctx: Ctx,
  b: Box,
): PlacedElement[] {
  const {
    recipe: treatment,
    headline,
    source,
    caption,
    excerpt,
    highlight,
    items,
    emphasizeAt,
    reducedMotion,
  } = r;
  return [
    timed(
      {
        type: "editorial",
        ...(r.paperStyle ? { paperStyle: r.paperStyle } : {}),
        treatment,
        headline,
        source,
        caption,
        excerpt,
        highlight,
        items,
        emphasizeAt,
        reducedMotion,
        x: b.l,
        y: b.t,
        w: b.w,
        h: b.h,
        layer: "screen",
        enter: "fade",
      },
      r.in,
      0,
      ctx,
    ),
  ];
}
const PACKS: {
  [K in PackRecipe]: (r: Of<K>, ctx: Ctx, box: Box) => PlacedElement[];
} = {
  "science-lab": (r, ctx, b) => [
    timed(
      {
        type: "science-board",
        science: r.science,
        title: r.title,
        reduced: r.reduced,
        x: b.l,
        y: b.t,
        w: b.w,
        h: b.h,
        layer: "screen",
      },
      r.in,
      0,
      ctx,
    ),
  ],
  "comic-panels": (r, ctx, b) => {
    const width = Math.round(b.w * 0.95);
    const parts = packHeading(
      r.headline,
      r.in ?? 0,
      ctx,
      { x: b.l, y: b.t, w: b.w },
      { max: b.wide ? 70 : 46, kicker: r.label },
    );
    // Long exchanges turn the page together. Each bubble follows its own spoken line.
    for (const [line, turn] of r.turns.entries()) {
      const second = line % 2 === 1;
      const nextPair = line - (line % 2) + 2;
      const maxSize = b.wide ? 55 : 32;
      const size =
        turn.text.length <= 34
          ? fit(turn.text, width - 120, maxSize, 0.56)
          : Math.min(
              maxSize,
              Math.max(
                20,
                Math.floor(
                  Math.sqrt(
                    ((width - 114) * Math.max(50, b.h * 0.34 - 138)) /
                      (turn.text.length * 0.62),
                  ),
                ),
              ),
            );
      parts.push({
        type: "quote",
        text: turn.text,
        by: turn.by,
        tail: second ? "right" : "left",
        w: width,
        size,
        x: second ? b.r - width : b.l,
        y: Math.round(b.t + b.h * (second ? 0.55 : 0.18)),
        in: { line },
        ...(nextPair < r.turns.length ? { out: { line: nextPair } } : {}),
      });
    }
    parts.push({
      type: "title",
      text: r.reaction,
      x: b.l,
      y: b.b - 32,
      w: b.w,
      align: "center",
      size: 30,
      in: { line: r.turns.length - 1, at: "end" },
    });
    return parts;
  },
  "paper-collage": editorial,
  "document-markup": editorial,
  "quote-highlight": editorial,
  "chart-annotation": editorial,
  "split-comparison": editorial,
  "cutout-study": editorial,
  "dated-history": (r, ctx, b) => [
    timed(
      {
        type: "historical-panel",
        history: r.history,
        x: b.l,
        y: b.t,
        w: b.w,
        h: b.h,
        layer: "screen",
        enter: "fade",
      },
      r.in,
      0,
      ctx,
    ),
  ],
  "data-story": (r, ctx, b) => [
    timed(
      {
        type: "data-board",
        chart: r.chart,
        x: b.l,
        y: b.t,
        w: b.w,
        h: b.h,
        layer: "screen",
        enter: "fade",
      },
      r.in,
      0,
      ctx,
    ),
  ],
  experiment: (r, ctx, b) => [
    timed(
      {
        type: "experiment-board",
        experiment: r.experiment,
        title: r.title,
        x: b.l,
        y: b.t,
        w: b.w,
        h: b.h,
        layer: "screen",
        enter: "fade",
      },
      r.in,
      0,
      ctx,
    ),
  ],
  "vector-map": (r, ctx, b) => [
    timed(
      {
        type: "geo-map",
        map: r.map,
        x: b.l,
        y: b.t,
        w: b.w,
        h: b.h,
        layer: "screen",
        enter: "fade",
      },
      r.in,
      0,
      ctx,
    ),
  ],
  "worked-board": (r, ctx, b) => [
    timed(
      {
        type: "lesson-board",
        lesson: r.lesson,
        x: b.l,
        y: b.t,
        w: r.hosted && b.wide ? Math.round(b.w * 0.65) : b.w,
        h: r.hosted && !b.wide ? Math.round(b.h * 0.5) : b.h,
        layer: "screen",
        enter: "fade",
      },
      r.in,
      0,
      ctx,
    ),
  ],
  "source-card": sourceCard,
  chat,
  story,
  quiz,
  countdown,
  fact,
  race,
  iceberg,
  whiteboard,
  dateline,
  chronicle,
  verse,
  pov,
};

/** A pack recipe's elements for this frame. */
export function expandPackRecipe(
  recipe: RecipeElement,
  ctx: Ctx,
  aspect: SeriesAspect,
): PlacedElement[] {
  const fn = PACKS[recipe.recipe as PackRecipe] as (
    r: RecipeElement,
    c: Ctx,
    b: Box,
  ) => PlacedElement[];
  return fn(recipe, ctx, frameBox(aspect, ctx.captions));
}
