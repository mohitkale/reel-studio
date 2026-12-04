/**
 * Recipes of the format packs (chat story, quiz, countdown, race, ...): each is
 * laid out by one function for every frame, from the frame's safe box. In 16:9
 * that is stage pixels (x 160–1760, y 90–900); in 9:16 and 1:1 it is the
 * frame's canvas (the scene lays out natively, see formats.ts). Most packs
 * lean on one element of their own (messenger, quiz, race, ...) that fills a
 * box, so the recipe only picks the box, the type size and the heading.
 */
import { SERIES_FRAMES, type SeriesAspect } from "../aspect";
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

export function frameBox(aspect: SeriesAspect): Box {
  const f = SERIES_FRAMES[aspect];
  const k = f.canvas.k;
  const l = Math.round(f.safe.l / k),
    r = Math.round(f.safe.r / k),
    t = Math.round(f.safe.t / k),
    b = Math.round(f.safe.b / k);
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
    card = { x: B.l, y: B.t, w: B.w, h: B.h - (ch ? ch + 24 : 0) };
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
        y: B.t + (B.wide ? 140 : 70),
        w,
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

const PACKS: {
  [K in PackRecipe]: (r: Of<K>, ctx: Ctx, box: Box) => PlacedElement[];
} = {
  chat,
  story,
  quiz,
  countdown,
  fact,
  race,
  iceberg,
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
  return fn(recipe, ctx, frameBox(aspect));
}
