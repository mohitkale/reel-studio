/**
 * Auto-fix layout (M8.1): turn what the text check found (src/series/text-check.mjs)
 * into changes to the episode JSON, as a list of field changes a person can read
 * as a diff before anything is saved.
 *
 *   - overflow / clipped: widen the element (`w`) when the wider box still fits the
 *     frame, else shrink its type (`size`) or the whole element (`scale`);
 *   - text on text, straddling a box, across a dashed frame, under a see-through
 *     box: nudge the element clear of the other one by the shortest move that keeps
 *     it in the frame (a move above a bigger element, a diagram or a card row, is
 *     reported as "move above");
 *   - outside a 9:16 or 1:1 frame's safe area: nudge it back inside.
 *
 * Only `x`, `y`, `w`, `size` and `scale` change (and `moves` that glide to an x or y
 * shift with them), within the schema's bounds. Elements a recipe lays out, and
 * element types that place themselves, are reported as skipped. The caller
 * rebuilds and checks again: a fix is a good guess, the second check decides.
 */
import { z } from "zod";

import { SERIES_FRAMES, type SeriesAspect } from "./aspect";
import { expandRecipe } from "./compose/recipes";
import { elementSchema } from "./compose/schema";
import type { SeriesEpisode } from "./schema";

export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** One issue as the text check reports it (`checkSeriesProjectText`). */
export interface TextIssue {
  kind:
    | "overflow"
    | "clipped"
    | "outside-safe"
    | "caption-outside-safe"
    | "crosses-frame"
    | "shows-through"
    | "straddles"
    | "text-on-text"
    | "card-inset"
    | "card-frame"
    | "card-overlap"
    | "page-error"
    // the review's heuristics (M8.5)
    | "empty"
    | "still"
    | "over-captions";
  message: string;
  /** Index of the compose element (after recipes expand), or null. */
  element: number | null;
  other: number | null;
  text?: Rect;
  box?: Rect | null;
  otherBox?: Rect | null;
  /** Frame pixels per element pixel at the text. */
  k?: number;
  fontPx?: number;
  need?: number;
  have?: number;
  dx?: number;
  dy?: number;
  /** empty, still: when the stretch ends; still: its middle (where a beat goes). */
  until?: number;
  at?: number;
  /** clipped: the box that cuts it is outside its element (the stage, a framed column). */
  outer?: boolean;
  clip?: Rect;
  t: number;
  seen: number;
}

export interface TextCheckResult {
  aspect: string;
  /** Element types that lay themselves out in frame pixels (their x and y do nothing). */
  absolute: string[];
  scenes: Array<{
    id: string;
    file: string;
    issues: TextIssue[];
    /** With the check's `frames` option: JPEGs (base64) at issue moments. */
    frames?: Array<{ t: number; jpeg: string }>;
  }>;
}

export interface FieldChange {
  /** JSON path, dot-separated (`scenes.2.compose.elements.4.y`). */
  path: string;
  from: unknown;
  /** A number (x, y, w, size, scale) or, for a pulse, the anchor or anchors. */
  to: unknown;
}

export interface LayoutFix {
  scene: string;
  /** The element's path in the episode JSON. */
  path: string;
  element: number;
  type: string;
  action: "widen" | "shrink" | "scale" | "nudge" | "move-above" | "pulse";
  reason: string;
  changes: FieldChange[];
}

export interface LayoutSkip {
  scene: string;
  message: string;
  why: string;
}

type Element = Record<string, unknown> & { type: string };
type Scene = SeriesEpisode["scenes"][number];

const GAP = 16;
const MARGIN = 24;

/** The schema's min and max for a numeric field of an element type, if it has the field. */
export function fieldBounds(
  type: string,
  field: string,
): { min: number; max: number } | null {
  for (const option of elementSchema.options) {
    const shape = (option as unknown as { shape?: Record<string, z.ZodType> })
      .shape;
    const literal = shape?.type as unknown as { value?: unknown } | undefined;
    if (!shape || literal?.value !== type) continue;
    let s = shape[field] as unknown as
      | {
          unwrap?: () => unknown;
          minValue?: number | null;
          maxValue?: number | null;
          def?: { type?: string };
        }
      | undefined;
    if (!s) return null;
    while (s && s.def?.type === "optional" && s.unwrap)
      s = s.unwrap() as typeof s;
    if (!s || s.def?.type !== "number") return null;
    return {
      min: s.minValue ?? Number.NEGATIVE_INFINITY,
      max: s.maxValue ?? Number.POSITIVE_INFINITY,
    };
  }
  return null;
}

/**
 * Where each expanded element came from: the JSON index of a plain element, or
 * null for an element a recipe laid out (it has no fields of its own to change).
 */
export function expandedSources(
  scene: Scene,
  aspect: SeriesAspect = "16:9",
): Array<number | null> {
  const out: Array<number | null> = [];
  let k = 0;
  (scene.compose?.elements ?? []).forEach((e, j) => {
    if ((e as { type?: string }).type === "recipe") {
      const parts = expandRecipe(
        e as Parameters<typeof expandRecipe>[0],
        { id: scene.id, lines: scene.lines.length },
        k++,
        aspect,
      );
      for (let n = 0; n < parts.length; n++) out.push(null);
    } else out.push(j);
  });
  return out;
}

const clampTo = (v: number, b: { min: number; max: number }) =>
  Math.min(b.max, Math.max(b.min, v));

const shifted = (r: Rect, dx: number, dy: number): Rect => ({
  l: r.l + dx,
  r: r.r + dx,
  t: r.t + dy,
  b: r.b + dy,
});
const overlaps = (a: Rect, b: Rect, gap = 0) =>
  a.l < b.r + gap && b.l < a.r + gap && a.t < b.b + gap && b.t < a.b + gap;

/** The shortest move (frame pixels) that takes `box` clear of `other` and keeps it in `area`. */
export function clearMove(
  box: Rect,
  other: Rect,
  area: Rect,
  /** Other boxes the moved one must not land on. */
  avoid: Rect[] = [],
): { dx: number; dy: number; dir: "up" | "down" | "left" | "right" } | null {
  const options = [
    { dir: "up" as const, dx: 0, dy: other.t - box.b - GAP },
    { dir: "down" as const, dx: 0, dy: other.b - box.t + GAP },
    { dir: "left" as const, dx: other.l - box.r - GAP, dy: 0 },
    { dir: "right" as const, dx: other.r - box.l + GAP, dy: 0 },
  ].filter(
    (o) =>
      box.l + o.dx >= area.l &&
      box.r + o.dx <= area.r &&
      box.t + o.dy >= area.t &&
      box.b + o.dy <= area.b &&
      !avoid.some((a) => overlaps(shifted(box, o.dx, o.dy), a, GAP / 2)),
  );
  // vertical moves keep a row's reading order: prefer them on a near tie
  options.sort(
    (a, b) =>
      Math.abs(a.dx) +
      Math.abs(a.dy) * 0.85 -
      (Math.abs(b.dx) + Math.abs(b.dy) * 0.85),
  );
  return options[0] ?? null;
}

const areaOf = (r: Rect) => Math.max(0, r.r - r.l) * Math.max(0, r.b - r.t);

/**
 * Fixes for one round of text-check results. One fix per element: the first
 * issue that can be fixed decides (the next check finds what is left).
 */
export function planLayoutFixes(
  episode: SeriesEpisode,
  check: TextCheckResult,
  aspect: SeriesAspect = episode.episode.aspect ?? "16:9",
): { fixes: LayoutFix[]; skipped: LayoutSkip[] } {
  const frame = SERIES_FRAMES[aspect];
  const safe =
    aspect === "9:16"
      ? { l: 90, r: 990, t: 250, b: 1400 }
      : aspect === "1:1"
        ? { l: 80, r: 1000, t: 110, b: 860 }
        : null;
  const area: Rect = safe ?? {
    l: MARGIN,
    t: MARGIN,
    r: frame.w - MARGIN,
    b: frame.h - MARGIN,
  };
  const absolute = new Set(check.absolute);
  const fixes: LayoutFix[] = [];
  const skipped: LayoutSkip[] = [];
  for (const result of check.scenes) {
    const n = episode.scenes.findIndex((s) => s.id === result.id);
    const scene = episode.scenes[n];
    if (!scene?.compose) continue;
    const sources = expandedSources(scene, aspect);
    const done = new Set<number>();
    // every element box this round's issues show (where it will be once moved)
    const known = new Map<number, Rect>();
    for (const i of result.issues) {
      if (i.element != null && i.box) known.set(i.element, i.box);
      if (i.other != null && i.otherBox && !known.has(i.other))
        known.set(i.other, i.otherBox);
    }
    for (const issue of result.issues) {
      const skip = (why: string) =>
        skipped.push({ scene: scene.id, message: issue.message, why });
      if (issue.element == null) {
        skip(
          issue.kind === "page-error"
            ? "a script error: fix the element's fields"
            : issue.kind === "empty"
              ? "bring an element in earlier (its in) or add one for this stretch"
              : issue.kind === "still"
                ? "nothing to give a beat to: add an element, or camera keyframes"
                : "the text belongs to the backdrop, not an element",
        );
        continue;
      }
      const j = sources[issue.element];
      if (j == null) {
        skip("a recipe lays this element out: explode the recipe to move it");
        continue;
      }
      if (done.has(j)) continue;
      const el = scene.compose.elements[j] as unknown as Element;
      const path = `scenes.${n}.compose.elements.${j}`;
      const k = issue.k && issue.k > 0 ? issue.k : 1;
      const fix = (
        action: LayoutFix["action"],
        reason: string,
        changes: FieldChange[],
      ) => {
        fixes.push({
          scene: scene.id,
          path,
          element: j,
          type: el.type,
          action,
          reason,
          changes,
        });
        done.add(j);
      };
      const num = (f: string) =>
        typeof el[f] === "number" ? (el[f] as number) : undefined;
      if (issue.kind === "card-frame" || issue.kind === "card-overlap") {
        skip("adjust the grid's per-card width, height or gap");
        continue;
      }
      if (issue.kind === "card-inset" && issue.box && issue.otherBox) {
        // Keep the chart or notification in its card. The generic collision
        // fixer would move it outside the card instead.
        const box = issue.box,
          card = issue.otherBox;
        const width = Math.floor((card.r - card.l - 32) / k);
        const bounds = fieldBounds(el.type, "w");
        if (!bounds || width < bounds.min || el.moves) {
          skip("adjust the element's size or landing position inside its card");
          continue;
        }
        const changes: FieldChange[] = [];
        if (box.r - box.l > card.r - card.l - 32)
          changes.push({
            path: path + ".w",
            from: num("w"),
            to: Math.min(width, bounds.max),
          });
        const dx = Math.max(
          card.l + 16 - box.l,
          Math.min(0, card.r - 16 - box.r),
        );
        const dy = Math.max(
          card.t + 16 - box.t,
          Math.min(0, card.b - 16 - box.b),
        );
        for (const [field, delta] of [
          ["x", dx],
          ["y", dy],
        ] as const) {
          if (!delta) continue;
          const range = fieldBounds(el.type, field);
          if (range)
            changes.push({
              path: path + "." + field,
              from: num(field),
              to: Math.round(clampTo((num(field) ?? 0) + delta / k, range)),
            });
        }
        if (changes.length)
          fix("nudge", "leave padding inside the card", changes);
        continue;
      }
      /** Make the whole element smaller by `factor`: its width, else its type, else its scale. */
      const shrinkBy = (factor: number, reason: string): boolean => {
        const wb = fieldBounds(el.type, "w");
        const w = num("w");
        if (wb && w != null) {
          const to = Math.floor(clampTo(w * factor, wb));
          if (to < w) {
            fix("shrink", reason, [{ path: `${path}.w`, from: w, to }]);
            return true;
          }
        }
        const sb = fieldBounds(el.type, "size");
        const size = num("size");
        if (sb && size != null) {
          const to = Math.floor(clampTo(size * factor, sb));
          if (to < size) {
            fix("shrink", reason, [{ path: `${path}.size`, from: size, to }]);
            return true;
          }
        }
        const cb = fieldBounds(el.type, "scale");
        if (cb) {
          const from = num("scale") ?? 1;
          const to = +clampTo(from * factor, cb).toFixed(3);
          if (to < from) {
            fix("scale", reason, [
              { path: `${path}.scale`, from: num("scale"), to },
            ]);
            return true;
          }
        }
        return false;
      };

      // too big for where it must fit (the safe area, the box that clips it): make it smaller
      const box0 = issue.box ?? issue.text;
      const fitTo =
        issue.kind === "outside-safe"
          ? area
          : issue.kind === "clipped" && issue.outer
            ? (issue.clip ?? null)
            : null;
      if (fitTo && box0) {
        const bw = box0.r - box0.l,
          bh = box0.b - box0.t;
        const roomW = fitTo.r - fitTo.l - 2 * GAP,
          roomH = fitTo.b - fitTo.t - 2 * GAP;
        const factor = Math.min(roomW / bw, roomH / bh);
        if (factor < 1) {
          const made = shrinkBy(
            factor * 0.97,
            `it is wider than the ${issue.kind === "outside-safe" ? "safe area" : "box that clips it"}`,
          );
          if (made) continue;
        }
      }
      if (
        issue.kind === "overflow" ||
        (issue.kind === "clipped" && !issue.outer)
      ) {
        const have = issue.have ?? 0,
          need = issue.need ?? 0;
        if (have <= 0 || need <= 0) {
          skip("no measured width");
          continue;
        }
        // the runtime may already have shrunk the type to fit: measure at the size asked for
        const size = num("size");
        const asked =
          size && issue.fontPx && size > issue.fontPx / k
            ? Math.min(1 / 0.55, size / (issue.fontPx / k))
            : 1;
        const wb = fieldBounds(el.type, "w");
        const w = num("w");
        if (wb && w != null) {
          const to = Math.ceil(((have + need) * asked) / k + 24);
          const left = issue.box?.l ?? (num("x") ?? 0) * k;
          if (to <= wb.max && left + to * k <= area.r) {
            fix(
              "widen",
              `the text needs ${Math.round((have + need) * asked)} px, its box is ${Math.round(have)} px`,
              [{ path: `${path}.w`, from: w, to }],
            );
            continue;
          }
        }
        const factor = (have / (have + need)) * 0.95;
        const sb = fieldBounds(el.type, "size");
        if (sb) {
          const from = size ?? Math.round((issue.fontPx ?? 0) / k);
          const to = Math.floor(clampTo(from * factor * asked, sb));
          if (from > 0 && to < from) {
            fix(
              "shrink",
              `the text is ${Math.round(need)} px wider than its ${Math.round(have)} px box`,
              [{ path: `${path}.size`, from: size, to }],
            );
            continue;
          }
        }
        const cb = fieldBounds(el.type, "scale");
        if (cb) {
          const from = num("scale") ?? 1;
          const to = +clampTo(from * factor, cb).toFixed(3);
          if (to < from) {
            fix(
              "scale",
              `the text is ${Math.round(need)} px wider than its box`,
              [{ path: `${path}.scale`, from: num("scale"), to }],
            );
            continue;
          }
        }
        skip(`a ${el.type} has no width, size or scale to change`);
        continue;
      }

      // still: a beat on the biggest element in the middle of the stretch
      if (issue.kind === "still") {
        const at = { t: +(issue.at ?? issue.t).toFixed(2) };
        const had = el.pulse;
        const to =
          had === undefined
            ? at
            : Array.isArray(had)
              ? [...had, at]
              : [had, at];
        if (Array.isArray(to) && to.length > 12) {
          skip("this element has as many pulses as it can take");
          continue;
        }
        fix(
          "pulse",
          `nothing moves ${issue.t.toFixed(1)}–${(issue.until ?? issue.t).toFixed(1)} s: a pulse at ${at.t} s`,
          [{ path: `${path}.pulse`, from: had, to }],
        );
        continue;
      }
      if (issue.kind === "empty") {
        skip(
          "bring an element in earlier (its in) or add one for this stretch",
        );
        continue;
      }

      // everything else moves the element
      if (absolute.has(el.type)) {
        skip(`a ${el.type} places its parts itself: move them in its fields`);
        continue;
      }
      let dx = 0,
        dy = 0,
        action: LayoutFix["action"] = "nudge",
        reason = "";
      if (
        issue.kind === "outside-safe" ||
        issue.kind === "over-captions" ||
        (issue.kind === "clipped" && issue.outer)
      ) {
        // a little past the edge, so it does not sit on it
        const pad = (d: number) => (d ? d + Math.sign(d) * 8 : 0);
        dx = pad(issue.dx ?? 0);
        dy = pad(issue.dy ?? 0);
        reason =
          issue.kind === "outside-safe"
            ? "back inside the frame's safe area"
            : issue.kind === "over-captions"
              ? "up, off the captions"
              : "back inside the box that cuts it off";
      } else {
        const box = issue.box ?? issue.text;
        const other = issue.otherBox;
        if (!box || !other) {
          skip("no box to move clear of");
          continue;
        }
        const avoid = [...known.entries()]
          .filter(([e]) => e !== issue.element && e !== issue.other)
          .map(([, r]) => r);
        const m = clearMove(box, other, area, avoid);
        if (!m) {
          skip("no room to move it clear inside the frame");
          continue;
        }
        dx = m.dx;
        dy = m.dy;
        const bigger = areaOf(other) > areaOf(box) * 2.5;
        action = m.dir === "up" && bigger ? "move-above" : "nudge";
        reason =
          issue.kind === "text-on-text"
            ? `its text sits on other text; ${m.dir} ${Math.round(Math.abs(dx || dy))} px clears it`
            : `${m.dir} ${Math.round(Math.abs(dx || dy))} px clears element ${issue.other ?? "?"}`;
      }
      if (!dx && !dy) {
        skip("nothing to move");
        continue;
      }
      const changes: FieldChange[] = [];
      const shift = (f: "x" | "y", d: number, at: string, from?: number) => {
        if (!d) return;
        const b = fieldBounds(el.type, f) ?? { min: -1920, max: 3840 };
        changes.push({
          path: `${at}.${f}`,
          from,
          to: Math.round(clampTo((from ?? 0) + d / k, b)),
        });
      };
      shift("x", dx, path, num("x"));
      shift("y", dy, path, num("y"));
      // glides to a place move with it, so the element does not jump back
      const moves = Array.isArray(el.moves)
        ? (el.moves as Array<Record<string, unknown>>)
        : [];
      moves.forEach((m, i) => {
        if (typeof m.x === "number") shift("x", dx, `${path}.moves.${i}`, m.x);
        if (typeof m.y === "number") shift("y", dy, `${path}.moves.${i}`, m.y);
      });
      fix(action, reason, changes);
      const was = known.get(issue.element);
      if (was) known.set(issue.element, shifted(was, dx, dy));
    }
  }
  return { fixes, skipped };
}

/** The episode with the fixes made (a copy; the input is not changed). */
export function applyLayoutFixes(
  episode: SeriesEpisode,
  fixes: LayoutFix[],
): SeriesEpisode {
  const out = structuredClone(episode) as unknown as Record<string, unknown>;
  for (const f of fixes)
    for (const c of f.changes) {
      const keys = c.path.split(".");
      let o = out as Record<string, unknown>;
      for (const key of keys.slice(0, -1))
        o = o[Array.isArray(o) ? Number(key) : key] as Record<string, unknown>;
      o[keys.at(-1)!] = c.to;
    }
  return out as unknown as SeriesEpisode;
}

const show = (v: unknown) =>
  v === undefined
    ? "(unset)"
    : typeof v === "number"
      ? String(v)
      : JSON.stringify(v);

/** The fixes as a readable diff, one element per block. */
export function layoutDiff(episode: SeriesEpisode, fixes: LayoutFix[]): string {
  if (!fixes.length) return "No layout changes.";
  const name = (f: LayoutFix) => {
    const scene = episode.scenes.find((s) => s.id === f.scene);
    const el = scene?.compose?.elements[f.element] as Element | undefined;
    const words = [el?.text, el?.title, el?.label].find(
      (v) => typeof v === "string",
    ) as string | undefined;
    return words
      ? ` "${words.slice(0, 36)}${words.length > 36 ? "…" : ""}"`
      : "";
  };
  return fixes
    .map(
      (f) =>
        `${f.scene} ${f.type}${name(f)} (${f.path}): ${f.action}, ${f.reason}\n` +
        f.changes
          .map(
            (c) =>
              `  - ${c.path.slice(f.path.length + 1)}: ${show(c.from)}\n  + ${c.path.slice(f.path.length + 1)}: ${show(c.to)}`,
          )
          .join("\n"),
    )
    .join("\n");
}

/**
 * The fixes made on the episode JSON as it was written (not the parsed episode,
 * which has every default filled in): only the changed fields differ.
 */
export function applyFieldChanges<T>(raw: T, fixes: LayoutFix[]): T {
  const out = structuredClone(raw) as unknown as Record<string, unknown>;
  for (const f of fixes)
    for (const c of f.changes) {
      const keys = c.path.split(".");
      let o = out;
      for (const key of keys.slice(0, -1)) {
        const next = o[key];
        if (typeof next !== "object" || next === null)
          throw new Error(`No ${c.path} in the episode JSON`);
        o = next as Record<string, unknown>;
      }
      o[keys.at(-1)!] = c.to;
    }
  return out as unknown as T;
}
