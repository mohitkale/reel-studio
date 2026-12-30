/**
 * Scene recipes, expanded: a `recipe` element becomes ordinary placed elements
 * (titles, cards, lists, a timeline, a diagram, ...) laid out for 1920 x 1080.
 * Text is sized from its length to fit its box (the runtime's fit pass and the
 * text check catch the rest). Parts appear on the scene's lines in order unless
 * a part sets `at`. Pure and deterministic: the editor's "Explode" shows exactly
 * what the build renders.
 */
import type { z } from "zod";
import { directorShotSchema } from "@/video/visual-director";

import { skitPlacement, type SeriesAspect } from "../aspect";
import { expandRecipeColumn } from "./recipes-column";
import {
  expandPackRecipe,
  frameBox,
  isPackRecipe,
  type PackRecipe,
} from "./recipes-packs";
import { recipeSchema } from "./schema";
import type { RecipeElement, elementSchema } from "./schema";

export type Anchor = NonNullable<RecipeElement["in"]>;
export type Color = NonNullable<RecipeElement["accent"]>;
/** An element as JSON writes it (input side of the schema). */
export type PlacedElement = z.input<typeof elementSchema>;

export interface Ctx {
  /** The scene's spoken lines (count). */
  lines: number;
  captions: boolean;
  layout: 1 | 2;
  accent: Color;
  in?: Anchor;
  out?: Anchor;
}

/** The safe area words stay in: inside x 160–1760, above the captions. */
const L = 160;
const R = 1760;
const SAFE_W = R - L;

/** Width of one character, in em, for each face (rough, on the safe side). */
export const EM = { bebas: 0.46, serif: 0.47, sans: 0.56, mono: 0.62 };

/** The largest font size (px) that fits `text`'s longest line in `width`, at most `max`. */
export function fit(
  text: string,
  width: number,
  max: number,
  em: number,
): number {
  const longest = Math.max(1, ...text.split("\n").map((l) => l.length));
  return Math.max(24, Math.min(max, Math.floor(width / (longest * em))));
}

/** Lines a wrapped text takes at `size` in `width`. */
export function wrapLines(
  text: string,
  width: number,
  size: number,
  em: number,
) {
  const perLine = Math.max(1, Math.floor(width / (size * em)));
  return text
    .split("\n")
    .reduce((n, l) => n + Math.max(1, Math.ceil(l.length / perLine)), 0);
}

/**
 * When each of n parts appears: spread over the scene's lines (part i on line
 * ⌊i·lines/n⌋; parts sharing a line follow 0.6 s apart), or every 0.7 s in a
 * scene without lines. The recipe's `in` moves the first part.
 */
export function beats(n: number, ctx: Ctx): Anchor[] {
  const out: Anchor[] = [];
  const used = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    if (i === 0 && ctx.in !== undefined) {
      out.push(ctx.in);
      continue;
    }
    if (!ctx.lines) {
      out.push(+(0.3 + i * 0.7).toFixed(2));
      continue;
    }
    const line = Math.min(ctx.lines - 1, Math.floor((i * ctx.lines) / n));
    const k = used.get(line) ?? 0;
    used.set(line, k + 1);
    out.push(k ? { line, offset: +(0.2 + k * 0.6).toFixed(2) } : { line });
  }
  return out;
}

/** Shared timing: a part's own `at` wins over its beat; every part leaves on `out`. */
export function timed<T extends PlacedElement>(
  el: T,
  at: Anchor | undefined,
  beat: Anchor,
  ctx: Ctx,
): T {
  return {
    ...el,
    in: at ?? beat,
    ...(ctx.out !== undefined ? { out: ctx.out } : {}),
  };
}

export const second = (accent: Color): Color =>
  accent === "pink" ? "cyan" : "pink";

export type Of<K extends RecipeElement["recipe"]> = Extract<
  RecipeElement,
  { recipe: K }
>;

/** A heading over a recipe's parts (top left or centred), or nothing. */
function heading(
  text: string | undefined,
  at: Anchor,
  ctx: Ctx,
  center: boolean,
): PlacedElement[] {
  if (!text) return [];
  return [
    timed(
      {
        type: "title",
        text,
        x: center ? 0 : L,
        y: 130,
        w: center ? 1920 : SAFE_W,
        align: center ? "center" : "left",
        size: fit(text.toUpperCase(), SAFE_W, 96, EM.bebas),
      },
      undefined,
      at,
      ctx,
    ),
  ];
}

function titleCard(r: Of<"title-card">, ctx: Ctx): PlacedElement[] {
  const [b0, b1] = beats(2, ctx);
  const center = ctx.layout === 1;
  const lines = r.title.split("\n").length;
  const size = fit(r.title.toUpperCase(), 1500, center ? 200 : 180, EM.bebas);
  const subSize = r.sub ? fit(r.sub, 1500, 56, EM.serif) : 0;
  const block =
    (r.kicker ? 44 : 0) + lines * size * 0.95 + (r.sub ? 40 + subSize : 0);
  const top = Math.max(150, Math.round(470 - block / 2));
  const out: PlacedElement[] = [
    timed(
      {
        type: "title",
        text: r.title,
        ...(r.kicker ? { kicker: r.kicker } : {}),
        ...(r.highlight ? { highlight: r.highlight } : {}),
        accent: ctx.accent,
        x: center ? 0 : L,
        y: top,
        w: center ? 1920 : SAFE_W,
        align: center ? "center" : "left",
        size,
        enter: center ? "rise" : "left",
      },
      undefined,
      b0!,
      ctx,
    ),
  ];
  if (r.sub)
    out.push(
      timed(
        {
          type: "text",
          text: r.sub,
          font: "serif",
          size: subSize,
          x: center ? 960 : L,
          ...(center ? { anchor: "center" as const } : {}),
          y: Math.round(top + (r.kicker ? 44 : 0) + lines * size * 0.95 + 40),
          w: 1500,
          align: center ? "center" : "left",
          color: "paper",
        },
        r.subAt,
        b1!,
        ctx,
      ),
    );
  return out;
}

function bigNumber(r: Of<"big-number">, ctx: Ctx): PlacedElement[] {
  const [b0, b1] = beats(2, ctx);
  const digits =
    (r.prefix ?? "") +
    Math.abs(r.value)
      .toFixed(r.decimals ?? 0)
      .replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    (r.suffix ?? "");
  const center = ctx.layout === 1;
  const size = fit(digits, center ? 1400 : 820, 320, 0.5);
  const stat = (extra: Partial<PlacedElement>): PlacedElement =>
    timed(
      {
        type: "stat",
        value: r.value,
        ...(r.from !== undefined ? { from: r.from } : {}),
        ...(r.decimals !== undefined ? { decimals: r.decimals } : {}),
        ...(r.prefix ? { prefix: r.prefix } : {}),
        ...(r.suffix ? { suffix: r.suffix } : {}),
        ...(r.label ? { label: r.label } : {}),
        size,
        color: ctx.accent,
        ...extra,
      } as PlacedElement,
      undefined,
      b0!,
      ctx,
    );
  if (center) {
    // the label row, then the number (Bebas sits a little taller than its line)
    const h = (r.label ? 46 : 0) + size * 1.02;
    const top = Math.round(430 - (h + (r.note ? 110 : 0)) / 2);
    const out = [stat({ x: 960, anchor: "center", align: "center", y: top })];
    if (r.note)
      out.push(
        timed(
          {
            type: "text",
            text: r.note,
            font: "serif",
            size: fit(r.note, 1500, 56, EM.serif),
            x: 960,
            anchor: "center",
            w: 1500,
            align: "center",
            y: Math.round(top + h + 50),
            color: "paper",
          },
          r.noteAt,
          b1!,
          ctx,
        ),
      );
    return out;
  }
  const out = [
    stat({ x: L, y: Math.round(440 - ((r.label ? 40 : 0) + size * 0.9) / 2) }),
  ];
  if (r.note)
    out.push(
      timed(
        {
          type: "aside",
          kicker: "WHY IT MATTERS",
          text: r.note,
          x: 1080,
          y: 330,
          w: 640,
          color: ctx.accent,
        },
        r.noteAt,
        b1!,
        ctx,
      ),
    );
  return out;
}

type Side = Of<"versus">["left"];

/** Two sides as cards next to each other, with something between them. */
function twoCards(
  a: Side,
  b: Side,
  colors: [Color, Color],
  tags: [string, string] | null,
  middle: "vs" | "arrow",
  verdict: string | undefined,
  verdictAt: Anchor | undefined,
  title: string | undefined,
  ctx: Ctx,
): PlacedElement[] {
  const parts = (title ? 1 : 0) + 2 + (verdict ? 1 : 0);
  const bs = beats(parts, ctx);
  const head = title ? bs.shift()! : undefined;
  const [ba, bb, bv] = bs;
  const points = Math.max(a.points?.length ?? 0, b.points?.length ?? 0);
  const subs = a.sub || b.sub ? 40 : 0;
  const h = 150 + subs + (points ? 22 + points * 46 : 0);
  const w = 700;
  const gap = 200;
  const top = Math.round((title ? 520 : 470) - (h + (verdict ? 130 : 0)) / 2);
  const card = (s: Side, i: 0 | 1): PlacedElement => ({
    type: "cards",
    x: L + i * (w + gap),
    y: top,
    w,
    h,
    items: [
      {
        title: s.title,
        ...(s.sub ? { sub: s.sub } : {}),
        ...(s.icon ? { icon: s.icon } : {}),
        ...(s.points?.length ? { bullets: s.points } : {}),
        ...(tags ? { tag: tags[i] } : {}),
        color: colors[i],
      },
    ],
    enter: i ? "rise" : "left",
  });
  const out: PlacedElement[] = [
    ...(title ? heading(title, head!, ctx, true) : []),
    timed(card(a, 0), a.at, ba!, ctx),
    timed(card(b, 1), b.at, bb!, ctx),
    timed(
      middle === "vs"
        ? {
            type: "slam",
            text: "VS",
            size: 96,
            x: 960,
            anchor: "center",
            y: top + h / 2 - 70,
            overlay: true,
          }
        : {
            type: "text",
            text: "→",
            font: "sans",
            size: 120,
            x: 960,
            anchor: "center",
            y: top + h / 2 - 90,
            color: colors[1],
          },
      b.at,
      bb!,
      ctx,
    ),
  ];
  if (verdict)
    out.push(
      timed(
        {
          type: "badge",
          text: verdict,
          style: "cta",
          color: colors[1],
          x: 960,
          anchor: "center",
          y: top + h + 70,
        },
        verdictAt,
        bv!,
        ctx,
      ),
    );
  return out;
}

/** Two sides as columns of big type over a divider (no boxes). */
function twoColumns(
  a: Side,
  b: Side,
  colors: [Color, Color],
  kickers: [string, string] | null,
  middle: "vs" | "arrow",
  verdict: string | undefined,
  verdictAt: Anchor | undefined,
  title: string | undefined,
  ctx: Ctx,
): PlacedElement[] {
  const parts = (title ? 1 : 0) + 2 + (verdict ? 1 : 0);
  const bs = beats(parts, ctx);
  const head = title ? bs.shift()! : undefined;
  const [ba, bb, bv] = bs;
  const colW = 700;
  const top = title ? 300 : 230;
  const column = (s: Side, i: 0 | 1, beat: Anchor): PlacedElement[] => {
    const x = i ? 1060 : L;
    const size = fit(s.title.toUpperCase(), colW, 120, EM.bebas);
    const els: PlacedElement[] = [
      {
        type: "title",
        text: s.title,
        ...(kickers ? { kicker: kickers[i] } : {}),
        kickerColor: colors[i],
        color: colors[i],
        x,
        y: top,
        w: colW,
        align: "left",
        size,
        enter: i ? "rise" : "left",
      },
    ];
    let y = top + (kickers ? 44 : 0) + size * 0.95 + 26;
    if (s.sub) {
      els.push({
        type: "text",
        text: s.sub,
        font: "serif",
        size: fit(s.sub, colW, 48, EM.serif),
        x,
        y,
        w: colW,
        color: "paper",
      });
      y += 70;
    }
    if (s.points?.length)
      els.push({
        type: "text",
        text: s.points.map((p) => `• ${p}`).join("\n"),
        font: "sans",
        size: fit(
          `• ${s.points.reduce((m, p) => (p.length > m.length ? p : m), "")}`,
          colW,
          40,
          EM.sans,
        ),
        x,
        y: y + 10,
        w: colW,
      });
    return els.map((e) => timed(e, s.at, beat, ctx));
  };
  const out: PlacedElement[] = [
    ...(title ? heading(title, head!, ctx, false) : []),
    ...column(a, 0, ba!),
    timed(
      middle === "vs"
        ? {
            type: "badge",
            text: "VS",
            style: "circle",
            size: 30,
            x: 960,
            anchor: "center",
            y: top + 60,
            overlay: true,
          }
        : {
            type: "text",
            text: "→",
            font: "sans",
            size: 110,
            x: 960,
            anchor: "center",
            y: top + 20,
            color: colors[1],
          },
      b.at,
      bb!,
      ctx,
    ),
    ...column(b, 1, bb!),
  ];
  if (verdict)
    out.push(
      timed(
        {
          type: "title",
          text: verdict,
          x: 0,
          w: 1920,
          align: "center",
          y: 760,
          size: fit(verdict.toUpperCase(), 1400, 84, EM.bebas),
          color: colors[1],
        },
        verdictAt,
        bv!,
        ctx,
      ),
    );
  return out;
}

/** Shortcut subtitles already identify the alternatives by platform. */
export function comparisonTags(r: Of<"versus">): [string, string] | null {
  return [r.left, r.right].every((s) =>
    /^(Ctrl|Cmd) \+ /.test(s.title) && /^(Windows|macOS|Mac)$/i.test(s.sub ?? ""),
  ) ? null : ["OPTION A", "OPTION B"];
}

function versus(r: Of<"versus">, ctx: Ctx): PlacedElement[] {
  const colors: [Color, Color] = [ctx.accent, second(ctx.accent)];
  return ctx.layout === 1
    ? twoCards(
        r.left,
        r.right,
        colors,
        null,
        "vs",
        r.verdict,
        r.verdictAt,
        undefined,
        ctx,
      )
    : twoColumns(
        r.left,
        r.right,
        colors,
        comparisonTags(r),
        "vs",
        r.verdict,
        r.verdictAt,
        undefined,
        ctx,
      );
}

function beforeAfter(r: Of<"before-after">, ctx: Ctx): PlacedElement[] {
  const colors: [Color, Color] = ["alarm", "money"];
  return ctx.layout === 1
    ? twoCards(
        r.before,
        r.after,
        colors,
        ["BEFORE", "AFTER"],
        "arrow",
        undefined,
        undefined,
        r.title,
        ctx,
      )
    : twoColumns(
        r.before,
        r.after,
        colors,
        ["BEFORE", "AFTER"],
        "arrow",
        undefined,
        undefined,
        r.title,
        ctx,
      );
}

function mythFact(r: Of<"myth-fact">, ctx: Ctx): PlacedElement[] {
  const [bm, bf] = beats(2, ctx);
  const mythAt = r.mythAt ?? bm!;
  const factAt = r.factAt ?? bf!;
  if (ctx.layout === 1) {
    const w = 1500;
    const ms = fit(r.myth, w * 2, 84, EM.serif);
    const fs = fit(r.fact, w * 2, 84, EM.serif);
    const mythH = wrapLines(r.myth, w, ms, EM.serif) * ms * 1.1;
    const factH = wrapLines(r.fact, w, fs, EM.serif) * fs * 1.1;
    const top = Math.max(
      150,
      Math.round(460 - (80 + mythH + 80 + 80 + factH) / 2),
    );
    const factTop = top + 80 + mythH + 80;
    return [
      timed(
        {
          type: "badge",
          text: "MYTH",
          color: "alarm",
          size: 26,
          x: 960,
          anchor: "center",
          y: top,
        },
        mythAt,
        mythAt,
        ctx,
      ),
      timed(
        {
          type: "text",
          text: r.myth,
          font: "serif",
          size: ms,
          x: 960,
          anchor: "center",
          y: top + 80,
          w,
          align: "center",
          color: "paper",
          moves: [{ at: factAt, opacity: 0.4 }],
        },
        mythAt,
        mythAt,
        ctx,
      ),
      timed(
        {
          type: "badge",
          text: "FACT",
          color: "money",
          size: 26,
          x: 960,
          anchor: "center",
          y: Math.round(factTop),
        },
        factAt,
        factAt,
        ctx,
      ),
      timed(
        {
          type: "text",
          text: r.fact,
          font: "serif",
          size: fs,
          x: 960,
          anchor: "center",
          y: Math.round(factTop + 80),
          w,
          align: "center",
        },
        factAt,
        factAt,
        ctx,
      ),
    ];
  }
  const w = 720;
  const col = (
    text: string,
    x: number,
    label: string,
    color: Color,
    at: Anchor,
    dim: boolean,
  ): PlacedElement[] => [
    timed(
      { type: "badge", text: label, color, size: 26, x, y: 260 },
      at,
      at,
      ctx,
    ),
    timed(
      {
        type: "text",
        text,
        font: "serif",
        size: fit(text, w * 3, 76, EM.serif),
        x,
        y: 340,
        w,
        ...(dim
          ? { color: "paper" as const, moves: [{ at: factAt, opacity: 0.4 }] }
          : {}),
      },
      at,
      at,
      ctx,
    ),
  ];
  return [
    ...col(r.myth, L, "MYTH", "alarm", mythAt, true),
    ...col(r.fact, 1040, "FACT", "money", factAt, false),
    timed(
      {
        type: "slam",
        text: "BUSTED",
        size: 90,
        x: L + 360,
        anchor: "center",
        y: 620,
        rotate: -6,
        overlay: true,
      },
      factAt,
      factAt,
      ctx,
    ),
  ];
}

/** An ordered set of items as rows (a list) or as numbered cards. */
function rows(
  title: string | undefined,
  items: Array<{ title: string; text?: string; at?: Anchor }>,
  tag: (i: number) => string,
  order: number[],
  ctx: Ctx,
  asList = ctx.layout === 1,
): PlacedElement[] {
  const n = items.length;
  const bs = beats(n + (title ? 1 : 0), ctx);
  const head = title ? bs.shift()! : undefined;
  // beat k goes to the k-th item revealed
  const at = items.map((_, i) => bs[order.indexOf(i)]!);
  const top = title ? 300 : 200;
  if (asList) {
    const gap = Math.min(110, Math.floor(560 / Math.max(1, n - 1)));
    const used = (n - 1) * gap + 74;
    return [
      ...heading(title, head!, ctx, false),
      timed(
        {
          type: "list",
          x: L,
          y: Math.round(top + Math.max(0, (840 - top - used) / 2)),
          w: SAFE_W,
          gap,
          items: items.map((it, i) => ({
            title: it.title,
            ...(it.text ? { text: it.text } : {}),
            tag: tag(i),
            color: ctx.accent,
            at: it.at ?? at[i]!,
          })),
        },
        undefined,
        at[order[0]!]!,
        ctx,
      ),
    ];
  }
  const cols = n <= 3 ? n : n === 4 ? 2 : Math.ceil(n / 2);
  const gap = 36;
  const w = Math.floor((SAFE_W - (cols - 1) * gap) / cols);
  const rowsN = Math.ceil(n / cols);
  const h = items.some((it) => it.text) ? 180 : 130;
  const used = rowsN * h + (rowsN - 1) * gap;
  return [
    ...heading(title, head!, ctx, true),
    timed(
      {
        type: "cards",
        x: L,
        y: Math.round(top + Math.max(0, (820 - top - used) / 2)),
        cols,
        w,
        h,
        gap,
        letterSize: 56,
        items: items.map((it, i) => ({
          title: it.title,
          ...(it.text ? { sub: it.text } : {}),
          letter: tag(i)
            .replace(/^STEP /, "")
            .slice(0, 2),
          color: i % 2 ? second(ctx.accent) : ctx.accent,
          at: it.at ?? at[i]!,
        })),
      },
      undefined,
      at[order[0]!]!,
      ctx,
    ),
  ];
}

function steps(r: Of<"steps">, ctx: Ctx): PlacedElement[] {
  return rows(
    r.title,
    r.steps,
    (i) => `STEP ${i + 1}`,
    r.steps.map((_, i) => i),
    ctx,
  );
}

function rankedList(r: Of<"ranked-list">, ctx: Ctx): PlacedElement[] {
  const order = r.items.map((_, i) => i);
  if (r.countdown) order.reverse();
  return rows(
    r.title,
    r.items,
    (i) => (ctx.layout === 1 ? `#${i + 1}` : String(i + 1)),
    order,
    ctx,
  );
}

function timeline(r: Of<"timeline">, ctx: Ctx): PlacedElement[] {
  const n = r.events.length;
  const bs = beats(n + (r.title ? 1 : 0), ctx);
  const head = r.title ? bs.shift()! : undefined;
  if (ctx.layout === 2)
    return rows(
      r.title,
      r.events.map((e) => ({
        title: e.title,
        ...(e.text ? { text: e.text } : {}),
        ...(e.at ? { at: e.at } : {}),
      })),
      (i) => r.events[i]!.when,
      r.events.map((_, i) => i),
      ctx,
      true,
    );
  const W = SAFE_W;
  const gap = 30;
  const w = Math.floor((W - (n - 1) * gap) / n);
  const cardsTop = r.title ? 330 : 270;
  const h = r.events.some((e) => e.text) ? 170 : 120;
  return [
    ...heading(r.title, head!, ctx, false),
    timed(
      {
        type: "cards",
        x: L,
        y: cardsTop,
        cols: n,
        w,
        h,
        gap,
        items: r.events.map((e, i) => ({
          title: e.title,
          ...(e.text ? { sub: e.text } : {}),
          color: ctx.accent,
          at: e.at ?? bs[i]!,
        })),
      },
      undefined,
      bs[0]!,
      ctx,
    ),
    timed(
      {
        type: "timeline",
        x: L,
        y: cardsTop + h + 110,
        w: W,
        color: ctx.accent,
        stops: r.events.map((e, i) => ({
          label: e.when,
          pos: +((i * (w + gap) + w / 2) / W).toFixed(4),
          at: e.at ?? bs[i]!,
        })),
      },
      undefined,
      bs[0]!,
      ctx,
    ),
  ];
}

function quote(r: Of<"quote">, ctx: Ctx): PlacedElement[] {
  const [b0, b1] = beats(2, ctx);
  if (ctx.layout === 1) {
    const w = 1300;
    const size = Math.min(78, fit(r.text, w * 3, 78, EM.serif));
    return [
      ...(r.kicker
        ? [
            timed(
              {
                type: "kicker",
                label: r.kicker,
                x: 960,
                anchor: "center",
                y: 160,
              } as PlacedElement,
              undefined,
              b0!,
              ctx,
            ),
          ]
        : []),
      timed(
        {
          type: "quote",
          text: r.text,
          ...(r.by ? { by: r.by } : {}),
          w: w + 112,
          size,
          tail: "center",
          x: 960,
          anchor: "center",
          y: Math.round(
            440 - (wrapLines(r.text, w, size, EM.serif) * size * 1.1 + 80) / 2,
          ),
        },
        undefined,
        b0!,
        ctx,
      ),
    ];
  }
  const w = 1400;
  const size = fit(r.text, w * 3, 84, EM.serif);
  const lines = wrapLines(r.text, w, size, EM.serif);
  const top = Math.round(450 - (lines * size * 1.05) / 2);
  return [
    timed(
      {
        type: "text",
        text: "“",
        font: "serif",
        size: 300,
        x: L - 20,
        y: top - 190,
        color: ctx.accent,
      },
      undefined,
      b0!,
      ctx,
    ),
    timed(
      {
        type: "text",
        text: r.text,
        font: "serif",
        size,
        x: L + 120,
        y: top,
        w,
      },
      undefined,
      b0!,
      ctx,
    ),
    ...(r.by || r.kicker
      ? [
          timed(
            {
              type: "kicker",
              label: r.by ? `— ${r.by}` : r.kicker!,
              ...(r.by && r.kicker ? { text: r.kicker } : {}),
              color: ctx.accent,
              x: L + 120,
              y: Math.round(top + lines * size * 1.05 + 50),
            } as PlacedElement,
            undefined,
            b1!,
            ctx,
          ),
        ]
      : []),
  ];
}

function definition(r: Of<"definition">, ctx: Ctx): PlacedElement[] {
  const [b0, b1, b2] = beats(r.example ? 3 : 2, ctx);
  const center = ctx.layout === 2;
  const termSize = fit(r.term.toUpperCase(), 1500, 170, EM.bebas);
  const ms = fit(r.meaning, 1500 * 2, 60, EM.serif);
  const mLines = wrapLines(r.meaning, 1500, ms, EM.serif);
  const top = 220;
  const meaningTop = top + 44 + termSize * 0.95 + 40;
  const x = center ? 960 : L;
  const pos = center
    ? { x: 960, anchor: "center" as const, align: "center" as const }
    : { x: L, align: "left" as const };
  const out: PlacedElement[] = [
    timed(
      {
        type: "title",
        text: r.term,
        kicker: r.kind ? `DEFINITION · ${r.kind.toUpperCase()}` : "DEFINITION",
        kickerColor: ctx.accent,
        color: ctx.accent,
        x: center ? 0 : L,
        y: top,
        w: center ? 1920 : SAFE_W,
        align: center ? "center" : "left",
        size: termSize,
      },
      undefined,
      b0!,
      ctx,
    ),
    timed(
      {
        type: "text",
        text: r.meaning,
        font: "serif",
        size: ms,
        ...pos,
        y: Math.round(meaningTop),
        w: 1500,
      },
      r.meaningAt,
      b1!,
      ctx,
    ),
  ];
  if (r.example)
    out.push(
      timed(
        {
          type: "text",
          text: `e.g. ${r.example}`,
          font: "sans",
          size: fit(`e.g. ${r.example}`, 1500, 38, EM.sans),
          ...pos,
          y: Math.round(meaningTop + mLines * ms * 1.05 + 46),
          w: 1500,
          color: "paper",
        },
        r.exampleAt,
        b2!,
        ctx,
      ),
    );
  void x;
  return out;
}

function howItWorks(r: Of<"how-it-works">, ctx: Ctx): PlacedElement[] {
  const n = r.boxes.length;
  const parts = n + (r.title ? 1 : 0);
  const bs = beats(parts, ctx);
  const head = r.title ? bs.shift()! : undefined;
  const gap = n > 4 ? 70 : 110;
  const w = Math.floor((SAFE_W - (n - 1) * gap) / n);
  const zig = ctx.layout === 2;
  const h = 110;
  const nodes = r.boxes.map((b, i) => ({
    id: `b${i}`,
    text: b.text,
    ...(b.icon ? { icon: b.icon } : {}),
    x: L + i * (w + gap),
    y: (zig ? (i % 2 ? 560 : 330) : 420) + (r.title ? 20 : 0),
    w,
    h,
    display: true,
    size: fit(b.text.toUpperCase(), w - (b.icon ? 90 : 40), 60, EM.bebas),
    color: i % 2 ? second(ctx.accent) : ctx.accent,
    at: b.at ?? bs[i]!,
  }));
  const last = r.boxes[n - 1]!.at ?? bs[n - 1]!;
  return [
    ...heading(r.title, head!, ctx, false),
    timed(
      {
        type: "diagram",
        style: "dark",
        nodes,
        links: nodes.slice(1).map((node, i) => ({
          from: `b${i}`,
          to: node.id,
          at: node.at,
          route: "side" as const,
          ...(r.flow !== false && i === 0
            ? {
                packets: [
                  {
                    at:
                      typeof last === "number"
                        ? last + 0.8
                        : {
                            ...last,
                            offset:
                              ((last as { offset?: number }).offset ?? 0) + 0.8,
                          },
                    count: 1,
                    color: ctx.accent,
                  },
                ],
              }
            : {}),
        })),
      },
      undefined,
      nodes[0]!.at,
      ctx,
    ),
    // a box's subtitle under it, as its own text (the diagram's own sub label
    // is sized for its small default boxes)
    ...r.boxes.flatMap((b, i) =>
      b.sub
        ? [
            timed(
              {
                type: "text",
                text: b.sub,
                font: "serif",
                size: fit(b.sub, w, 36, EM.serif),
                x: nodes[i]!.x + w / 2,
                anchor: "center",
                align: "center",
                y: nodes[i]!.y + h + 18,
                w,
                color: "paper",
              } as PlacedElement,
              undefined,
              nodes[i]!.at,
              ctx,
            ),
          ]
        : [],
    ),
  ];
}

function chapter(r: Of<"chapter">, ctx: Ctx): PlacedElement[] {
  const [b0, b1] = beats(2, ctx);
  const num = r.number !== undefined ? String(r.number).padStart(2, "0") : "";
  if (ctx.layout === 1 && num) {
    const size = fit(r.title.toUpperCase(), 1000, 150, EM.bebas);
    const block = 44 + size * 0.95 + (r.sub ? 90 : 0);
    const top = Math.round(460 - block / 2);
    return [
      timed(
        { type: "text", text: num, size: 400, x: L, y: 260, color: "gradient" },
        undefined,
        b0!,
        ctx,
      ),
      timed(
        {
          type: "title",
          text: r.title,
          kicker: `CHAPTER ${r.number}`,
          kickerColor: ctx.accent,
          x: 640,
          y: top,
          w: 1120,
          align: "left",
          size,
          enter: "left",
        },
        undefined,
        b0!,
        ctx,
      ),
      ...(r.sub
        ? [
            timed(
              {
                type: "text",
                text: r.sub,
                font: "serif",
                size: fit(r.sub, 1120 * 2, 48, EM.serif),
                x: 640,
                y: Math.round(top + 44 + size * 0.95 + 30),
                w: 1120,
                color: "paper",
              } as PlacedElement,
              undefined,
              b1!,
              ctx,
            ),
          ]
        : []),
    ];
  }
  const size = fit(r.title.toUpperCase(), 1500, 190, EM.bebas);
  const top = Math.round(440 - size / 2);
  return [
    timed(
      {
        type: "title",
        text: r.title,
        ...(num ? { kicker: `CHAPTER ${num}` } : {}),
        kickerColor: ctx.accent,
        x: 0,
        y: top - 44,
        w: 1920,
        align: "center",
        size,
      },
      undefined,
      b0!,
      ctx,
    ),
    ...(r.sub
      ? [
          timed(
            {
              type: "text",
              text: r.sub,
              font: "serif",
              size: fit(r.sub, 1500, 52, EM.serif),
              x: 960,
              anchor: "center",
              align: "center",
              y: Math.round(top + size * 0.95 + 40),
              w: 1500,
              color: "paper",
            } as PlacedElement,
            undefined,
            b1!,
            ctx,
          ),
        ]
      : []),
  ];
}

/** An anchor `s` seconds later. */
function after(at: Anchor, s: number): Anchor {
  if (typeof at === "number") return +(at + s).toFixed(2);
  return {
    ...at,
    offset: +(((at as { offset?: number }).offset ?? 0) + s).toFixed(2),
  };
}

/**
 * A skit in front of a diagram: the boxes appear one by one across the top,
 * the first character points at each as it appears (then stands), the second
 * listens. In a 9:16 or 1:1 frame the skit shows at full size and the diagram
 * is fitted above it, so the pointing aims at where the boxes end up.
 */
export function skitWithDiagram(
  r: Of<"skit-with-diagram">,
  ctx: Ctx,
  aspect: SeriesAspect = "16:9",
): PlacedElement[] {
  const n = r.boxes.length;
  const tall = aspect !== "16:9";
  const parts = n + (r.title ? 1 : 0);
  const bs = beats(parts, ctx);
  const head = r.title ? bs.shift()! : undefined;
  const gap = n > 3 ? 80 : 120;
  // up to three boxes keep to the middle (clear of a set's wall clock); four take the width
  // (a tall frame shows the diagram at about half size: it takes the width, lower down)
  const span = n > 3 || tall ? SAFE_W : 1080;
  const x0 = 960 - span / 2;
  const w = Math.floor((span - (n - 1) * gap) / n);
  const h = tall ? 170 : 110;
  // high enough that the subtitles clear the heads (and a thought mark over them)
  // (9:16 has room between the heading and the heads: the diagram sits lower)
  const low = aspect === "9:16";
  const y = low ? (r.title ? 620 : 520) : r.title ? 240 : 170;
  const nodes = r.boxes.map((b, i) => ({
    id: `b${i}`,
    text: b.text,
    ...(b.icon ? { icon: b.icon } : {}),
    ...(b.shape ? { shape: b.shape } : {}),
    x: x0 + i * (w + gap),
    y,
    w,
    h,
    display: true,
    size: fit(
      b.text.toUpperCase(),
      w - (b.icon ? 90 : 40),
      tall ? 100 : 60,
      EM.bebas,
    ),
    color: i % 2 ? second(ctx.accent) : ctx.accent,
    at: b.at ?? bs[i]!,
  }));
  const last = nodes[n - 1]!.at;
  // where a box's centre is on the skit's stage (the diagram moves in a tall frame)
  const place = tall ? skitPlacement(aspect, 820) : undefined;
  const aim = (x: number, yy: number): [number, number] => {
    if (!place?.screen) return [Math.round(x), Math.round(yy)];
    const S = place.screen;
    return [
      Math.round((S.x + x * S.k - place.x) / place.k),
      Math.round((S.y + yy * S.k - place.y) / place.k),
    ];
  };
  // layout 1: the explainer stands right, the listener left; layout 2 the other way round
  const [cast0, cast1] = r.cast;
  const right = ctx.layout === 1;
  const cast = [
    {
      id: cast0!.id,
      at: right ? 1500 : 420,
      facing: right ? ("left" as const) : ("right" as const),
      ...(cast0!.expression ? { expression: cast0!.expression } : {}),
    },
    ...(cast1
      ? [
          {
            id: cast1.id,
            at: right ? 420 : 1500,
            facing: right ? ("right" as const) : ("left" as const),
            ...(cast1.pose ? { pose: cast1.pose } : {}),
            ...(cast1.expression ? { expression: cast1.expression } : {}),
          },
        ]
      : []),
  ];
  const doBeats = [
    ...nodes.map((node) => ({
      at: node.at,
      who: cast0!.id,
      pose: "point" as const,
      target: aim(node.x + w / 2, node.y + h / 2),
    })),
    {
      at: after(last, 1.6),
      who: cast0!.id,
      pose: cast0!.pose ?? ("stand" as const),
    },
  ];
  return [
    // centred: a set's wall clock sits top left
    ...heading(r.title, head!, ctx, true),
    timed(
      {
        type: "diagram",
        style: "dark",
        nodes,
        links: nodes.slice(1).map((node, i) => ({
          from: `b${i}`,
          to: node.id,
          at: node.at,
          route: "side" as const,
          ...(r.flow !== false && i === 0
            ? {
                packets: [
                  { at: after(last, 0.8), count: 1, color: ctx.accent },
                ],
              }
            : {}),
        })),
      },
      undefined,
      nodes[0]!.at,
      ctx,
    ),
    ...r.boxes.flatMap((b, i) =>
      b.sub
        ? [
            timed(
              {
                type: "text",
                text: b.sub,
                font: "serif",
                size: fit(b.sub, w, tall ? 60 : 36, EM.serif),
                x: nodes[i]!.x + w / 2,
                anchor: "center",
                align: "center",
                y: nodes[i]!.y + h + 18,
                w,
                color: "paper",
              } as PlacedElement,
              undefined,
              nodes[i]!.at,
              ctx,
            ),
          ]
        : [],
    ),
    {
      type: "skit",
      cast,
      do: doBeats,
      ...(ctx.in !== undefined ? { in: ctx.in } : {}),
      ...(ctx.out !== undefined ? { out: ctx.out } : {}),
    } as PlacedElement,
  ];
}

const EXPAND: {
  [K in Exclude<RecipeElement["recipe"], PackRecipe>]: (
    r: Of<K>,
    ctx: Ctx,
  ) => PlacedElement[];
} = {
  "title-card": titleCard,
  "big-number": bigNumber,
  versus,
  "before-after": beforeAfter,
  "myth-fact": mythFact,
  steps,
  "ranked-list": rankedList,
  timeline,
  quote,
  definition,
  "how-it-works": howItWorks,
  chapter,
  "skit-with-diagram": (r, ctx) => skitWithDiagram(r, ctx),
};

/** The layout a recipe uses: its own, or alternating by scene number so neighbours differ. */
export function recipeLayout(
  recipe: Pick<RecipeElement, "layout">,
  sceneId: string,
  index = 0,
): 1 | 2 {
  if (recipe.layout) return recipe.layout;
  const n = Number.parseInt(sceneId.replace(/\D/g, ""), 10) || 0;
  return (n + index) % 2 === 0 ? 2 : 1;
}

/**
 * One recipe's elements, for a scene with `lines` spoken lines, in a 16:9
 * frame or (aspect 9:16, 1:1) stacked in that frame's pixels.
 */
export function expandRecipe(
  recipe: RecipeElement,
  scene: { id: string; lines: number; noCaps?: boolean },
  index = 0,
  aspect: SeriesAspect = "16:9",
): PlacedElement[] {
  const ctx: Ctx = {
    lines: scene.lines,
    captions: scene.lines > 0 && !scene.noCaps,
    layout: recipeLayout(recipe, scene.id, index),
    accent: recipe.accent ?? "sun",
    ...(recipe.in !== undefined ? { in: recipe.in } : {}),
    ...(recipe.out !== undefined ? { out: recipe.out } : {}),
  };
  if (recipe.recipe === "title-card" && recipe.illustration) {
    const b = frameBox(aspect, ctx.captions);
    return [
      timed(
        {
          type: "illustrated-title",
          title: recipe.title,
          kicker: recipe.kicker,
          illustration: recipe.illustration,
          accent: ctx.accent,
          x: b.l,
          y: b.t,
          w: b.w,
          h: b.h,
          layer: "screen",
          enter: "fade",
        },
        recipe.in,
        0,
        ctx,
      ),
    ];
  }
  if (recipe.recipe === "skit-with-diagram")
    return skitWithDiagram(recipe, ctx, aspect);
  if (isPackRecipe(recipe.recipe)) return expandPackRecipe(recipe, ctx, aspect);
  if (aspect !== "16:9") return expandRecipeColumn(recipe, ctx, aspect);
  const fn = EXPAND[recipe.recipe] as (
    r: RecipeElement,
    c: Ctx,
  ) => PlacedElement[];
  return fn(recipe, ctx);
}

interface SceneLike {
  id: string;
  director?: import("@/video/visual-director").DirectorShot;
  lines: unknown[];
  compose?: { elements?: unknown[] } | null;
}

function directedRecipe(recipe: RecipeElement, shot: SceneLike["director"]): RecipeElement {
  if (!shot || shot.keep) return recipe;
  // Auto-generated cards should already be visible as the wipe clears.
  // Keep explicit timing and never replace existing artwork or supporting copy.
  const layout = shot.arrange === 2 ? 2 : 1;
  if (recipe.recipe !== "title-card") return { ...recipe, layout };
  const card = { ...recipe, layout, in: recipe.in ?? 0 } as const;
  if (!shot.illustration || recipe.illustration || recipe.sub || recipe.highlight) return card;
  const framing = shot.beat === "opening" || shot.beat === "close" ? "focus" :
    layout === 2 ? "reverse" : undefined;
  return { ...card, illustration: { subject: shot.illustration, framing } };
}

/** Whether a scene's visuals hold a recipe. */
export function hasRecipes(scene: SceneLike): boolean {
  return (scene.compose?.elements ?? []).some(
    (e) => (e as { type?: unknown })?.type === "recipe",
  );
}

/**
 * The scene's visuals with every recipe replaced by its elements, in place (a
 * recipe's elements sit where the recipe was in the list, so later elements
 * still draw above them). Other elements are kept as they are.
 */
export function expandSceneRecipes<C extends { elements?: unknown[] }>(
  scene: SceneLike & { compose?: C | null },
  aspect: SeriesAspect = "16:9",
  noCaps: readonly string[] = [],
): C | null | undefined {
  if (!scene.compose || !hasRecipes(scene)) return scene.compose;
  const hidden = noCaps.includes(scene.id);
  let k = 0;
  const elements = (scene.compose.elements ?? []).flatMap((e) =>
    (e as { type?: unknown }).type === "recipe"
      ? expandRecipe(
          directedRecipe(e as RecipeElement, scene.director),
          { id: scene.id, lines: scene.lines.length, noCaps: hidden },
          k++,
          aspect,
        )
      : [e],
  );
  const b = frameBox(aspect, scene.lines.length > 0 && !hidden);
  return {
    ...scene.compose,
    elements: elements.map((e) => {
      if (
        !e ||
        typeof e !== "object" ||
        !("editorialInset" in e) ||
        !e.editorialInset
      )
        return e;
      return {
        ...e,
        layer: "screen",
        x: Math.round(b.l + b.w * 0.18),
        y: Math.round(b.t + b.h * 0.32),
        w: Math.round(b.w * 0.64),
        h: Math.round(b.h * 0.31),
      };
    }),
  };
}

/**
 * "Explode" for the editor: every valid recipe in a draft scene replaced by its
 * elements, which can then be edited one by one. A recipe that does not
 * validate is kept and reported.
 */
export function explodeRecipes(
  scene: {
    id: string;
    lines?: unknown[];
    director?: unknown;
    compose?: unknown;
  },
  aspect: SeriesAspect = "16:9",
  noCaps = false,
): { compose: unknown; exploded: number; problems: string[] } {
  const compose = scene.compose as { elements?: unknown[] } | undefined;
  if (!compose || !Array.isArray(compose.elements))
    return { compose: scene.compose, exploded: 0, problems: [] };
  const shot = scene.director ? directorShotSchema.safeParse(scene.director).data : undefined;
  let exploded = 0;
  const problems: string[] = [];
  const elements = compose.elements.flatMap((e, i) => {
    if ((e as { type?: unknown })?.type !== "recipe") return [e];
    const parsed = recipeSchema.safeParse(e);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      problems.push(
        `elements.${i}${issue?.path.length ? `.${issue.path.join(".")}` : ""}: ${issue?.message ?? "invalid recipe"}`,
      );
      return [e];
    }
    return expandRecipe(
      directedRecipe(parsed.data, shot),
      { id: scene.id, lines: scene.lines?.length ?? 0, noCaps },
      exploded++,
      aspect,
    );
  });
  return { compose: { ...compose, elements }, exploded, problems };
}
