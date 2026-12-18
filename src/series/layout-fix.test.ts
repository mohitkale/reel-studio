import { describe, expect, it } from "vitest";

import {
  applyFieldChanges,
  applyLayoutFixes,
  clearMove,
  fieldBounds,
  layoutDiff,
  planLayoutFixes,
  type TextCheckResult,
  type TextIssue,
} from "./layout-fix";
import { episodeSchema } from "./schema";

const raw = {
  version: 1,
  kind: "series-episode",
  series: "glimpse",
  episode: { mark: "Fix test", noCaps: [], hud: [] },
  scenes: [
    {
      id: "s01",
      slug: "crowded",
      format: "compose",
      lead: 0.4,
      tail: 0.6,
      lines: [{ text: "One line." }],
      compose: {
        set: { type: "night" },
        elements: [
          { type: "title", text: "Too wide", size: 140, w: 700, x: 120, y: 80 },
          { type: "cards", x: 200, y: 420, w: 1500, items: [{ title: "A" }] },
          {
            type: "text",
            text: "Lands on the cards",
            size: 44,
            x: 520,
            y: 400,
          },
          { type: "stat", value: 7, label: "big", size: 300, x: 100, y: 700 },
          {
            type: "recipe",
            recipe: "title-card",
            title: "A recipe",
          },
        ],
      },
    },
  ],
};
const episode = episodeSchema.parse(raw);

const issue = (over: Partial<TextIssue>): TextIssue => ({
  kind: "overflow",
  message: "m",
  element: 0,
  other: null,
  k: 1,
  t: 1,
  seen: 2,
  ...over,
});
const check = (issues: TextIssue[], aspect = "16:9"): TextCheckResult => ({
  aspect,
  absolute: ["diagram", "icon-grid"],
  scenes: [{ id: "s01", file: "s01-crowded.html", issues }],
});

describe("layout fixes (M8.1)", () => {
  it("keeps a notification inside its card, with padding on both sides", () => {
    const ep = episodeSchema.parse({
      ...raw,
      scenes: [
        {
          ...raw.scenes[0],
          compose: {
            elements: [
              { type: "notification", title: "Welcome", x: 104, y: 250 },
              {
                type: "cards",
                x: 100,
                y: 150,
                w: 460,
                h: 300,
                items: [{ title: "Inbox" }],
              },
            ],
          },
        },
      ],
    });
    const { fixes } = planLayoutFixes(
      ep,
      check([
        issue({
          kind: "card-inset",
          element: 0,
          other: 1,
          box: { l: 104, t: 250, r: 864, b: 354 },
          otherBox: { l: 100, t: 150, r: 560, b: 450 },
        }),
      ]),
    );
    expect(
      applyLayoutFixes(ep, fixes).scenes[0]?.compose?.elements[0],
    ).toMatchObject({
      x: 116,
      y: 250,
      w: 428,
    });
  });
  it("reads numeric bounds from the element schema", () => {
    expect(fieldBounds("title", "w")).toEqual({
      min: expect.any(Number),
      max: expect.any(Number),
    });
    expect(fieldBounds("stat", "w")).toBeNull();
    expect(fieldBounds("stat", "size")).not.toBeNull();
  });

  it("widens a box that fits the frame, at the size asked for (not the fitted one)", () => {
    const { fixes } = planLayoutFixes(
      episode,
      check([
        issue({
          need: 214,
          have: 700,
          fontPx: 77,
          box: { l: 120, t: 66, r: 1034, b: 166 },
        }),
      ]),
    );
    expect(fixes).toHaveLength(1);
    expect(fixes[0]).toMatchObject({ action: "widen", element: 0 });
    // 914 px at 77 px type is 1662 px at the asked 140 px, plus a margin
    expect(fixes[0]!.changes).toEqual([
      { path: "scenes.0.compose.elements.0.w", from: 700, to: 1686 },
    ]);
  });

  it("shrinks the type when the wider box would leave the frame", () => {
    const { fixes } = planLayoutFixes(
      episode,
      check([issue({ element: 3, need: 400, have: 600, fontPx: 300 })]),
    );
    expect(fixes[0]).toMatchObject({ action: "shrink" });
    expect(fixes[0]!.changes[0]!.path).toBe("scenes.0.compose.elements.3.size");
    expect(fixes[0]!.changes[0]!.to).toBeLessThan(300 * 0.6);
  });

  it("moves text clear of another element by the shortest move that stays in frame", () => {
    const box = { l: 520, t: 400, r: 900, b: 440 };
    const other = { l: 200, t: 420, r: 1700, b: 640 };
    expect(clearMove(box, other, { l: 24, t: 24, r: 1896, b: 1056 })).toEqual({
      dir: "up",
      dx: 0,
      dy: -36,
    });
    // up is taken: it goes below instead
    expect(
      clearMove(box, other, { l: 24, t: 24, r: 1896, b: 1056 }, [
        { l: 500, t: 330, r: 950, b: 380 },
      ]),
    ).toMatchObject({ dir: "down", dy: 256 });
    const { fixes } = planLayoutFixes(
      episode,
      check([
        issue({
          kind: "straddles",
          element: 2,
          other: 1,
          box,
          otherBox: other,
        }),
      ]),
    );
    expect(fixes[0]).toMatchObject({ action: "move-above" });
    expect(fixes[0]!.changes).toEqual([
      { path: "scenes.0.compose.elements.2.y", from: 400, to: 364 },
    ]);
  });

  it("nudges back into a 9:16 safe area in element pixels (k)", () => {
    const { fixes } = planLayoutFixes(
      episode,
      check(
        [
          issue({
            kind: "outside-safe",
            element: 2,
            k: 0.5,
            dx: 30,
            dy: 0,
            box: { l: 60, t: 500, r: 300, b: 540 },
          }),
        ],
        "9:16",
      ),
      "9:16",
    );
    // 30 px back inside plus 8 px clear of the edge, at 0.5 frame px per element px
    expect(fixes[0]!.changes).toEqual([
      { path: "scenes.0.compose.elements.2.x", from: 520, to: 596 },
    ]);
  });

  it("skips what it cannot change: recipe parts, self-placing types, page errors", () => {
    const { fixes, skipped } = planLayoutFixes(
      { ...episode },
      check([
        issue({ element: 4, need: 10, have: 100 }),
        issue({ kind: "page-error", element: null }),
      ]),
    );
    expect(fixes).toEqual([]);
    expect(skipped.map((s) => s.why)).toEqual([
      expect.stringMatching(/recipe/),
      expect.stringMatching(/script error/),
    ]);
  });

  it("applies the changes to a copy and to the JSON as written, and shows a diff", () => {
    const { fixes } = planLayoutFixes(
      episode,
      check([issue({ need: 214, have: 700, fontPx: 77 })]),
    );
    const fixed = applyLayoutFixes(episode, fixes);
    expect(fixed.scenes[0]!.compose!.elements[0]).toMatchObject({ w: 1686 });
    expect(episode.scenes[0]!.compose!.elements[0]).toMatchObject({ w: 700 });
    const written = applyFieldChanges(raw, fixes);
    expect(written.scenes[0]!.compose.elements[0]).toEqual({
      ...raw.scenes[0]!.compose.elements[0],
      w: 1686,
    });
    expect(Object.keys(written)).toEqual(Object.keys(raw));
    expect(layoutDiff(episode, fixes)).toContain("- w: 700\n  + w: 1686");
  });
});

describe("review fixes (M8.5)", () => {
  it("moves text up off the captions by the check's dy", () => {
    const { fixes } = planLayoutFixes(
      episode,
      check([
        issue({
          kind: "over-captions",
          element: 2,
          box: { l: 520, t: 900, r: 1000, b: 960 },
          text: { l: 520, t: 900, r: 1000, b: 960 },
          dx: 0,
          dy: -42,
        }),
      ]),
    );
    expect(fixes).toHaveLength(1);
    expect(fixes[0]).toMatchObject({
      action: "nudge",
      path: "scenes.0.compose.elements.2",
    });
    expect(fixes[0]!.reason).toMatch(/off the captions/);
    const y = fixes[0]!.changes.find((c) => c.path.endsWith(".y"))!;
    expect(y.to as number).toBeLessThanOrEqual(400 - 42);
  });

  it("adds a pulse in the middle of a still stretch, keeping pulses already there", () => {
    const still = issue({
      kind: "still",
      element: 1,
      t: 4.3,
      until: 6.8,
      at: 5.55,
    });
    const first = planLayoutFixes(episode, check([still]));
    expect(first.fixes[0]).toMatchObject({
      action: "pulse",
      changes: [
        {
          path: "scenes.0.compose.elements.1.pulse",
          from: undefined,
          to: { t: 5.55 },
        },
      ],
    });
    const pulsed = applyLayoutFixes(episode, first.fixes);
    const again = planLayoutFixes(pulsed, check([{ ...still, at: 9 }]))
      .fixes[0]!;
    expect(again.changes[0]!.to).toEqual([{ t: 5.55 }, { t: 9 }]);
    expect(layoutDiff(episode, first.fixes)).toContain('+ pulse: {"t":5.55}');
    // the schema still takes it
    expect(
      episodeSchema.safeParse(applyFieldChanges(raw, first.fixes)).success,
    ).toBe(true);
  });

  it("reports an empty frame and a still frame with no element as suggestions", () => {
    const { fixes, skipped } = planLayoutFixes(
      episode,
      check([
        issue({ kind: "empty", element: null, t: 0.75, until: 2 }),
        issue({ kind: "still", element: null, t: 3, until: 6 }),
      ]),
    );
    expect(fixes).toEqual([]);
    expect(skipped.map((s) => s.why)).toEqual([
      expect.stringMatching(/bring an element in earlier/),
      expect.stringMatching(/add an element/),
    ]);
  });
});
