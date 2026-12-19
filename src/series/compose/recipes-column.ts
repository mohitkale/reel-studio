/**
 * Recipes laid out for a 9:16 or 1:1 frame: the parts stacked in one column,
 * centred in the frame's safe area, sized to its width. Same timing as the
 * 16:9 layouts (recipes.ts); layout 1 and 2 still differ so neighbours vary.
 */
import { SERIES_FRAMES, type SeriesAspect } from "../aspect";
import { recipeBottom } from "../platforms";
import {
  EM,
  beats,
  comparisonTags,
  fit,
  second,
  timed,
  wrapLines,
  type Anchor,
  type Color,
  type Ctx,
  type Of,
  type PlacedElement,
} from "./recipes";
import type { PackRecipe } from "./recipes-packs";
import type { RecipeElement } from "./schema";

/** A part of the column: its height and its elements at a top y. */
interface Block {
  h: number;
  /** Space above it (default 40). */
  gap?: number;
  els: (y: number) => PlacedElement[];
}

interface Col {
  ctx: Ctx;
  l: number;
  w: number;
  cx: number;
  t: number;
  b: number;
  /** Largest display size for this frame (a square frame is shorter). */
  big: number;
  /** Type sizes are multiplied by this (a recipe that overflows is laid out again smaller). */
  s: number;
  /** How much taller than the safe area the tallest stack was (1: it fits). */
  over: number;
  /** Still too tall at the smallest type: parts may overlap their neighbours' edges. */
  tight: boolean;
}

/** Break a title into at most `max` lines with the longest line as short as possible. */
function balance(text: string, max: number): string {
  if (text.includes("\n")) return text;
  const words = text.split(/\s+/).filter(Boolean);
  let best = text;
  let bestLen = text.length;
  for (let n = 2; n <= Math.min(max, words.length); n++) {
    const target = text.length / n;
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      if (cur && (cur + " " + w).length > target + 2 && lines.length < n - 1) {
        lines.push(cur);
        cur = w;
      } else cur = cur ? `${cur} ${w}` : w;
    }
    lines.push(cur);
    const len = Math.max(...lines.map((l) => l.length));
    if (len < bestLen - 2) {
      best = lines.join("\n");
      bestLen = len;
    }
  }
  return best;
}

/** The largest size ≤ max at which `text` wraps to at most `lines` lines in `w`. */
function wrapSize(
  text: string,
  w: number,
  max: number,
  em: number,
  lines: number,
) {
  let size = max;
  while (size > 20 && wrapLines(text, w, size, em) > lines) size -= 2;
  return size;
}

function title(
  c: Col,
  text: string,
  at: Anchor,
  o: {
    kicker?: string;
    kickerColor?: Color;
    color?: Color;
    highlight?: string[];
    accent?: Color;
    max?: number;
    lines?: number;
    gap?: number;
    ownAt?: Anchor;
  } = {},
): Block {
  const t = o.lines === 1 ? text : balance(text, o.lines ?? 3);
  const size = fit(
    t.toUpperCase(),
    c.w,
    Math.round((o.max ?? c.big) * c.s),
    EM.bebas,
  );
  const n = t.split("\n").length;
  return {
    h: (o.kicker ? 56 : 0) + n * size * 0.98,
    ...(o.gap !== undefined ? { gap: o.gap } : {}),
    els: (y) => [
      timed(
        {
          type: "title",
          text: t,
          ...(o.kicker ? { kicker: o.kicker } : {}),
          ...(o.kickerColor ? { kickerColor: o.kickerColor } : {}),
          ...(o.color ? { color: o.color } : {}),
          ...(o.highlight ? { highlight: o.highlight } : {}),
          ...(o.accent ? { accent: o.accent } : {}),
          x: c.l,
          y: Math.round(y),
          w: c.w,
          align: "center",
          size,
          enter: "rise",
        },
        o.ownAt,
        at,
        c.ctx,
      ),
    ],
  };
}

function words(
  c: Col,
  text: string,
  at: Anchor,
  o: {
    font?: "serif" | "sans";
    max?: number;
    lines?: number;
    color?: Color;
    ownAt?: Anchor;
    gap?: number;
  } = {},
): Block {
  const font = o.font ?? "serif";
  const em = EM[font];
  const size = wrapSize(
    text,
    c.w,
    Math.round((o.max ?? 60) * c.s),
    em,
    o.lines ?? 4,
  );
  const n = wrapLines(text, c.w, size, em);
  return {
    h: n * size * 1.18,
    ...(o.gap !== undefined ? { gap: o.gap } : {}),
    els: (y) => [
      timed(
        {
          type: "text",
          text,
          font,
          size,
          x: c.cx,
          anchor: "center",
          align: "center",
          y: Math.round(y),
          w: c.w,
          color: o.color ?? "paper",
        } as PlacedElement,
        o.ownAt,
        at,
        c.ctx,
      ),
    ],
  };
}

function badge(
  c: Col,
  text: string,
  at: Anchor,
  o: { color?: Color; style?: "cta"; ownAt?: Anchor; gap?: number } = {},
): Block {
  return {
    h: o.style ? 84 : 56,
    ...(o.gap !== undefined ? { gap: o.gap } : {}),
    els: (y) => [
      timed(
        {
          type: "badge",
          text,
          ...(o.style ? { style: o.style } : {}),
          ...(o.color ? { color: o.color } : {}),
          size: o.style ? undefined : 26,
          x: c.cx,
          anchor: "center",
          y: Math.round(y),
        } as PlacedElement,
        o.ownAt,
        at,
        c.ctx,
      ),
    ],
  };
}

/** Stack the blocks in the safe area, centred down it. */
function stack(c: Col, blocks: Block[]): PlacedElement[] {
  // display type draws a little above its box: start under the safe top
  const t = c.t + 16;
  let gaps = blocks.map((b, i) => (i ? (b.gap ?? 40) : 0));
  const height = () => blocks.reduce((n, b, i) => n + b.h + gaps[i]!, 0);
  // too tall: close the gaps up first
  if (height() > c.b - t) gaps = gaps.map((g) => Math.min(g, 14));
  c.over = Math.max(c.over, height() / (c.b - t));
  let y = t + Math.max(0, (c.b - t - height()) / 2);
  return blocks.flatMap((b, i) => {
    y += gaps[i]!;
    const els = b.els(y);
    y += b.h;
    return els;
  });
}

function titleCard(r: Of<"title-card">, c: Col): PlacedElement[] {
  const [b0, b1] = beats(2, c.ctx);
  return stack(c, [
    title(c, r.title, b0!, {
      ...(r.kicker ? { kicker: r.kicker } : {}),
      ...(r.highlight ? { highlight: r.highlight } : {}),
      accent: c.ctx.accent,
      max: c.ctx.layout === 1 ? c.big : Math.round(c.big * 0.85),
    }),
    ...(r.sub
      ? [words(c, r.sub, b1!, { max: 42, lines: 3, ownAt: r.subAt })]
      : []),
  ]);
}

function bigNumber(r: Of<"big-number">, c: Col): PlacedElement[] {
  const [b0, b1] = beats(2, c.ctx);
  const digits =
    (r.prefix ?? "") +
    Math.abs(r.value)
      .toFixed(r.decimals ?? 0)
      .replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    (r.suffix ?? "");
  const size = fit(digits, c.w, Math.round(c.big * 1.4 * c.s), 0.5);
  const blocks: Block[] = [
    {
      h: (r.label ? 46 : 0) + size * 1.02,
      els: (y) => [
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
            color: c.ctx.accent,
            x: c.cx,
            anchor: "center",
            align: "center",
            y: Math.round(y),
          } as PlacedElement,
          undefined,
          b0!,
          c.ctx,
        ),
      ],
    },
  ];
  if (r.note)
    blocks.push(
      c.ctx.layout === 1
        ? words(c, r.note, b1!, { max: 40, lines: 3, ownAt: r.noteAt, gap: 50 })
        : card(c, b1!, r.noteAt, {
            title: "WHY IT MATTERS",
            sub: r.note,
            color: c.ctx.accent,
          }),
    );
  return stack(c, blocks);
}

type Side = Of<"versus">["left"];

/** One card the width of the column. */
function card(
  c: Col,
  at: Anchor,
  ownAt: Anchor | undefined,
  item: {
    title: string;
    sub?: string;
    icon?: string;
    bullets?: string[];
    tag?: string;
    color: Color;
  },
): Block {
  const h =
    150 +
    (item.sub ? (item.sub.length > 40 ? 90 : 40) : 0) +
    (item.bullets?.length ? 22 + item.bullets.length * 46 : 0);
  return {
    h,
    els: (y) => [
      timed(
        {
          type: "cards",
          x: c.l,
          y: Math.round(y),
          w: c.w,
          h,
          items: [item],
          enter: "rise",
        },
        ownAt,
        at,
        c.ctx,
      ),
    ],
  };
}

/** Two sides, one above the other, with VS or an arrow between them. */
function twoSides(
  c: Col,
  a: Side,
  b: Side,
  colors: [Color, Color],
  tags: [string, string] | null,
  middle: "vs" | "arrow",
  verdict: string | undefined,
  verdictAt: Anchor | undefined,
  head: string | undefined,
): PlacedElement[] {
  const parts = (head ? 1 : 0) + 2 + (verdict ? 1 : 0);
  const bs = beats(parts, c.ctx);
  const hb = head ? bs.shift()! : undefined;
  const [ba, bb, bv] = bs;
  const side = (s: Side, i: 0 | 1, beat: Anchor, tagged = true): Block[] =>
    c.ctx.layout === 1
      ? [
          card(c, beat, s.at, {
            title: s.title,
            ...(s.sub ? { sub: s.sub } : {}),
            ...(s.icon ? { icon: s.icon } : {}),
            ...(s.points?.length ? { bullets: s.points } : {}),
            ...(tagged && tags ? { tag: tags[i] } : {}),
            color: colors[i],
          }),
        ]
      : [
          title(c, s.title, beat, {
            kicker: tags?.[i],
            kickerColor: colors[i],
            color: colors[i],
            max: Math.round(c.big * (head ? 0.5 : 0.62)),
            lines: 2,
            ownAt: s.at,
          }),
          ...(s.sub
            ? [
                words(c, s.sub, beat, {
                  max: tags ? 33 : 48,
                  lines: 2,
                  ownAt: s.at,
                  gap: 16,
                }),
              ]
            : []),
          ...(s.points?.length
            ? [
                words(c, s.points.join(" · "), beat, {
                  font: "sans",
                  max: 26,
                  lines: 3,
                  ownAt: s.at,
                  gap: 16,
                }),
              ]
            : []),
        ];
  const mid: Block = {
    h: middle === "vs" ? 90 : 100,
    els: (y) => [
      timed(
        middle === "vs"
          ? {
              type: "badge",
              text: "VS",
              style: "circle",
              size: 22,
              x: c.cx,
              anchor: "center",
              y: Math.round(y),
              overlay: true,
            }
          : {
              type: "text",
              text: "↓",
              font: "sans",
              size: 70,
              x: c.cx,
              anchor: "center",
              y: Math.round(y - 10),
              color: colors[1],
            },
        b.at,
        bb!,
        c.ctx,
      ),
    ],
  };
  const verdictBlock = verdict
    ? [
        badge(c, verdict, bv!, {
          style: "cta",
          color: colors[1],
          ownAt: verdictAt,
          gap: 50,
        }),
      ]
    : [];
  // a square frame puts the two cards side by side, VS (or an arrow) on the seam
  if (c.ctx.layout === 1 && c.w >= c.b - c.t) {
    const gap = 60;
    const w = Math.floor((c.w - gap) / 2);
    // no OPTION A / BEFORE tag: in a half-width card it runs into the title
    const cards = [a, b].map(
      (s, i) => side(s, i as 0 | 1, i ? bb! : ba!, false)[0]!,
    );
    const h = Math.max(...cards.map((k) => k.h));
    const row: Block = {
      h,
      els: (y) => [
        ...cards.flatMap((k, i) =>
          k.els(y).map((e) => ({ ...e, x: c.l + i * (w + gap), w, h })),
        ),
        ...mid
          .els(y + h / 2 - (middle === "vs" ? 34 : 50))
          .map((e) => (middle === "vs" ? e : { ...e, text: "→" })),
      ],
    };
    return stack(c, [
      ...(head ? [title(c, head, hb!, { max: 65, lines: 2 })] : []),
      row,
      ...verdictBlock,
    ]);
  }
  return stack(c, [
    ...(head ? [title(c, head, hb!, { max: 65, lines: 2 })] : []),
    ...side(a, 0, ba!),
    // too tall: the VS sits on the seam between the cards
    c.tight && middle === "vs"
      ? { ...mid, h: 0, gap: 14, els: (y: number) => mid.els(y - 45) }
      : mid,
    ...side(b, 1, bb!),
    ...verdictBlock,
  ]);
}

function versus(r: Of<"versus">, c: Col): PlacedElement[] {
  return twoSides(
    c,
    r.left,
    r.right,
    [c.ctx.accent, second(c.ctx.accent)],
    comparisonTags(r),
    "vs",
    r.verdict,
    r.verdictAt,
    undefined,
  );
}

function beforeAfter(r: Of<"before-after">, c: Col): PlacedElement[] {
  return twoSides(
    c,
    r.before,
    r.after,
    ["alarm", "money"],
    ["BEFORE", "AFTER"],
    "arrow",
    undefined,
    undefined,
    r.title,
  );
}

function mythFact(r: Of<"myth-fact">, c: Col): PlacedElement[] {
  const [bm, bf] = beats(2, c.ctx);
  const mythAt = r.mythAt ?? bm!;
  const factAt = r.factAt ?? bf!;
  const myth = words(c, r.myth, mythAt, { max: 52, lines: 4, gap: 20 });
  const dim = (b: Block): Block => ({
    ...b,
    els: (y) =>
      b.els(y).map((e) => ({ ...e, moves: [{ at: factAt, opacity: 0.4 }] })),
  });
  return stack(c, [
    badge(c, "MYTH", mythAt, { color: "alarm" }),
    dim(myth),
    badge(c, "FACT", factAt, { color: "money", gap: 80 }),
    words(c, r.fact, factAt, { max: 52, lines: 4, gap: 20 }),
  ]);
}

/** An ordered set of items: a list (layout 1) or one card per row (layout 2). */
function rows(
  c: Col,
  head: string | undefined,
  items: Array<{ title: string; text?: string; at?: Anchor }>,
  tag: (i: number) => string,
  order: number[],
  inlineLabel = c.ctx.layout === 1,
): PlacedElement[] {
  const n = items.length;
  const bs = beats(n + (head ? 1 : 0), c.ctx);
  const hb = head ? bs.shift()! : undefined;
  const at = items.map((_, i) => bs[order.indexOf(i)]!);
  const room = c.b - c.t - (head ? 200 : 0);
  const withText = items.some((it) => it.text);
  // a list row is one line (title, text, tag): with text it is too wide for
  // the column, so rows with text are cards in both layouts
  if (c.ctx.layout === 1 && !withText) {
    const gap = Math.max(
      70,
      Math.min(
        withText ? 170 : 120,
        Math.floor((room - 90) / Math.max(1, n - 1)),
      ),
    );
    const list: Block = {
      h: (n - 1) * gap + (withText ? 110 : 74),
      gap: 50,
      els: (y) => [
        timed(
          {
            type: "list",
            x: c.l,
            y: Math.round(y),
            // the row tags hang past the list's width
            w: c.w - 60,
            gap,
            items: items.map((it, i) => ({
              title: it.title,
              ...(it.text ? { text: it.text } : {}),
              tag: tag(i),
              color: c.ctx.accent,
              at: it.at ?? at[i]!,
            })),
          },
          undefined,
          at[order[0]!]!,
          c.ctx,
        ),
      ],
    };
    return stack(c, [
      ...(head ? [title(c, head, hb!, { max: 69, lines: 2 })] : []),
      list,
    ]);
  }
  const gap = 24;
  // a card needs room for its title (and its line of text); when one column
  // of them does not fit, they go two by two
  const least = withText ? 130 : 80;
  const cols = n > 3 && n * least + (n - 1) * gap > room * 1.1 ? 2 : 1;
  const rowsN = Math.ceil(n / cols);
  const h = Math.max(
    least,
    Math.min(
      withText ? 170 : 120,
      Math.floor((room - (rowsN - 1) * gap) / rowsN),
    ),
  );
  const cards: Block = {
    h: rowsN * h + (rowsN - 1) * gap,
    gap: 50,
    els: (y) => [
      timed(
        {
          type: "cards",
          x: c.l,
          y: Math.round(y),
          cols,
          w: cols === 1 ? c.w : Math.floor((c.w - gap) / 2),
          h,
          gap,
          letterSize: 48,
          items: items.map((it, i) => ({
            // Keep dates and times intact. Only ranks and steps use two-character badges.
            title: inlineLabel ? `${tag(i)} · ${it.title}` : it.title,
            ...(it.text ? { sub: it.text } : {}),
            ...(inlineLabel
              ? {}
              : {
                  letter: tag(i)
                    .replace(/^STEP /, "")
                    .slice(0, 2),
                }),
            color: i % 2 ? second(c.ctx.accent) : c.ctx.accent,
            at: it.at ?? at[i]!,
          })),
        },
        undefined,
        at[order[0]!]!,
        c.ctx,
      ),
    ],
  };
  return stack(c, [
    ...(head ? [title(c, head, hb!, { max: 69, lines: 2 })] : []),
    cards,
  ]);
}

function steps(r: Of<"steps">, c: Col): PlacedElement[] {
  return rows(
    c,
    r.title,
    r.steps,
    (i) => `STEP ${i + 1}`,
    r.steps.map((_, i) => i),
  );
}

function rankedList(r: Of<"ranked-list">, c: Col): PlacedElement[] {
  const order = r.items.map((_, i) => i);
  if (r.countdown) order.reverse();
  return rows(c, r.title, r.items, (i) => `#${i + 1}`, order);
}

function timeline(r: Of<"timeline">, c: Col): PlacedElement[] {
  return rows(
    c,
    r.title,
    r.events.map((e) => ({
      title: e.title,
      ...(e.text ? { text: e.text } : {}),
      ...(e.at ? { at: e.at } : {}),
    })),
    (i) => r.events[i]!.when,
    r.events.map((_, i) => i),
    true,
  );
}

function quote(r: Of<"quote">, c: Col): PlacedElement[] {
  const [b0, b1] = beats(2, c.ctx);
  const size = wrapSize(r.text, c.w - 40, 52, EM.serif, 6);
  const lines = wrapLines(r.text, c.w - 40, size, EM.serif);
  const blocks: Block[] = [];
  if (r.kicker && c.ctx.layout === 1)
    blocks.push({
      h: 50,
      els: (y) => [
        timed(
          {
            type: "kicker",
            label: r.kicker!,
            x: c.cx,
            anchor: "center",
            y: Math.round(y),
          } as PlacedElement,
          undefined,
          b0!,
          c.ctx,
        ),
      ],
    });
  if (c.ctx.layout === 1)
    blocks.push({
      h: lines * size * 1.12 + (r.by ? 120 : 60),
      els: (y) => [
        timed(
          {
            type: "quote",
            text: r.text,
            ...(r.by ? { by: r.by } : {}),
            w: c.w,
            size,
            tail: "center",
            x: c.cx,
            anchor: "center",
            y: Math.round(y),
          },
          undefined,
          b0!,
          c.ctx,
        ),
      ],
    });
  else {
    blocks.push({
      h: 150,
      els: (y) => [
        timed(
          {
            type: "text",
            text: "“",
            font: "serif",
            size: 160,
            x: c.cx,
            anchor: "center",
            y: Math.round(y - 30),
            color: c.ctx.accent,
          } as PlacedElement,
          undefined,
          b0!,
          c.ctx,
        ),
      ],
    });
    blocks.push(words(c, r.text, b0!, { max: 55, lines: 6, gap: 10 }));
    if (r.by || r.kicker)
      blocks.push({
        h: 50,
        gap: 50,
        els: (y) => [
          timed(
            {
              type: "kicker",
              label: r.by ? `— ${r.by}` : r.kicker!,
              ...(r.by && r.kicker ? { text: r.kicker } : {}),
              color: c.ctx.accent,
              x: c.cx,
              anchor: "center",
              y: Math.round(y),
            } as PlacedElement,
            undefined,
            b1!,
            c.ctx,
          ),
        ],
      });
  }
  return stack(c, blocks);
}

function definition(r: Of<"definition">, c: Col): PlacedElement[] {
  const [b0, b1, b2] = beats(r.example ? 3 : 2, c.ctx);
  return stack(c, [
    title(c, r.term, b0!, {
      kicker: r.kind ? `DEFINITION · ${r.kind.toUpperCase()}` : "DEFINITION",
      kickerColor: c.ctx.accent,
      color: c.ctx.accent,
      max: Math.round(c.big * 0.9),
      lines: 2,
    }),
    words(c, r.meaning, b1!, { max: 42, lines: 5, ownAt: r.meaningAt }),
    ...(r.example
      ? [
          c.ctx.layout === 1
            ? words(c, `e.g. ${r.example}`, b2!, {
                font: "sans",
                max: 27,
                lines: 3,
                ownAt: r.exampleAt,
                gap: 50,
              })
            : card(c, b2!, r.exampleAt, {
                title: "FOR EXAMPLE",
                sub: r.example,
                color: second(c.ctx.accent),
              }),
        ]
      : []),
  ]);
}

function howItWorks(r: Of<"how-it-works">, c: Col): PlacedElement[] {
  const n = r.boxes.length;
  const bs = beats(n + (r.title ? 1 : 0), c.ctx);
  const hb = r.title ? bs.shift()! : undefined;
  const subs = r.boxes.some((b) => b.sub);
  const room = c.b - c.t - (r.title ? 220 : 0);
  // boxes never overlap: in a short frame they get shorter, at least 56
  const free = room - (subs ? 60 : 0) - 20;
  const h = Math.max(
    56,
    Math.min(100, Math.floor(free / (n + (n - 1) * (subs ? 0.7 : 0.25)))),
  );
  const step = Math.max(
    h + (subs ? 56 : 16),
    Math.min(subs ? 250 : 200, Math.floor((free - h) / Math.max(1, n - 1))),
  );
  const w = Math.round(c.w * (c.ctx.layout === 1 ? 0.8 : 0.66));
  const at = r.boxes.map((b, i) => b.at ?? bs[i]!);
  const last = at[n - 1]!;
  const diagram: Block = {
    h: (n - 1) * step + h + (subs ? 60 : 0),
    gap: 60,
    els: (y) => {
      // layout 2 zigzags the boxes left and right of the centre line
      const nodes = r.boxes.map((b, i) => ({
        id: `b${i}`,
        text: b.text,
        ...(b.icon ? { icon: b.icon } : {}),
        x: Math.round(
          c.cx -
            w / 2 +
            (c.ctx.layout === 2 ? (i % 2 ? 1 : -1) * ((c.w - w) / 2) : 0),
        ),
        y: Math.round(y + i * step),
        w,
        h,
        display: true,
        size: fit(
          b.text.toUpperCase(),
          w - (b.icon ? 90 : 40),
          Math.min(60, Math.round(h * 0.6)),
          EM.bebas,
        ),
        color: (i % 2 ? second(c.ctx.accent) : c.ctx.accent) as Color,
        at: at[i]!,
      }));
      return [
        timed(
          {
            type: "diagram",
            style: "dark",
            nodes,
            links: nodes.slice(1).map((node, i) => ({
              from: `b${i}`,
              to: node.id,
              at: node.at,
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
                                  ((last as { offset?: number }).offset ?? 0) +
                                  0.8,
                              },
                        count: 1,
                        color: c.ctx.accent,
                      },
                    ],
                  }
                : {}),
            })),
          },
          undefined,
          nodes[0]!.at,
          c.ctx,
        ),
        ...r.boxes.flatMap((b, i) =>
          b.sub
            ? [
                timed(
                  {
                    type: "text",
                    text: b.sub,
                    font: "serif",
                    size: fit(b.sub, w, 34, EM.serif),
                    x: nodes[i]!.x + w / 2,
                    anchor: "center",
                    align: "center",
                    y: nodes[i]!.y + h + 14,
                    w,
                    color: "paper",
                  } as PlacedElement,
                  undefined,
                  nodes[i]!.at,
                  c.ctx,
                ),
              ]
            : [],
        ),
      ];
    },
  };
  return stack(c, [
    ...(r.title ? [title(c, r.title, hb!, { max: 69, lines: 2 })] : []),
    diagram,
  ]);
}

function chapter(r: Of<"chapter">, c: Col): PlacedElement[] {
  const [b0, b1] = beats(2, c.ctx);
  const num = r.number !== undefined ? String(r.number).padStart(2, "0") : "";
  const big = c.ctx.layout === 1 && num;
  const numSize = Math.min(400, Math.round(c.big * 2.4 * c.s));
  return stack(c, [
    ...(big
      ? [
          {
            h: numSize * 1.25,
            els: (y: number) => [
              timed(
                {
                  type: "text",
                  text: num,
                  size: numSize,
                  x: c.cx,
                  anchor: "center",
                  align: "center",
                  y: Math.round(y + numSize * 0.08),
                  color: "gradient",
                } as PlacedElement,
                undefined,
                b0!,
                c.ctx,
              ),
            ],
          },
        ]
      : []),
    title(c, r.title, b0!, {
      ...(num ? { kicker: `CHAPTER ${big ? r.number : num}` } : {}),
      kickerColor: c.ctx.accent,
      lines: 3,
      gap: big ? 36 : 40,
    }),
    ...(r.sub ? [words(c, r.sub, b1!, { max: 36, lines: 3 })] : []),
  ]);
}

// skit-with-diagram keeps its 16:9 layout (recipes.ts): the skit frame fits it
type ColumnRecipe = Exclude<
  RecipeElement["recipe"],
  "skit-with-diagram" | PackRecipe
>;
const EXPAND: {
  [K in ColumnRecipe]: (r: Of<K>, c: Col) => PlacedElement[];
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
};

/** A recipe's elements in a 9:16 or 1:1 frame's pixels. */
export function expandRecipeColumn(
  recipe: RecipeElement,
  ctx: Ctx,
  aspect: Exclude<SeriesAspect, "16:9">,
): PlacedElement[] {
  // laid out on the frame's canvas (scaled up to the frame when shown)
  const f = SERIES_FRAMES[aspect];
  const k = f.canvas.k;
  const c: Col = {
    ctx,
    l: Math.round(f.safe.l / k),
    w: Math.round((f.safe.r - f.safe.l) / k),
    cx: Math.round((f.safe.l + f.safe.r) / 2 / k),
    t: Math.round(f.safe.t / k),
    b: recipeBottom(aspect, ctx.captions),
    big: aspect === "9:16" ? 120 : 96,
    s: 1,
    over: 1,
    tight: false,
  };
  const fn = EXPAND[recipe.recipe as ColumnRecipe] as (
    r: RecipeElement,
    c: Col,
  ) => PlacedElement[];
  // too tall for the safe area: lay it out again with smaller type (cards and
  // list rows keep their size, so it may take a few passes)
  let els = fn(recipe, c);
  for (let pass = 0; pass < 4 && c.over > 1; pass++) {
    c.s = Math.round(c.s * Math.max(0.6, 0.97 / c.over) * 100) / 100;
    c.over = 1;
    els = fn(recipe, c);
  }
  if (c.over > 1) {
    c.tight = true;
    els = fn(recipe, c);
  }
  return els;
}
