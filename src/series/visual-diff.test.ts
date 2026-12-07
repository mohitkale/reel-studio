import { describe, expect, it } from "vitest";

import { diffTile, sheetTile } from "./visual-diff";

const tile = (w: number, h: number, fill: (x: number, y: number) => number) => {
  const out = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      out.fill(fill(x, y), (y * w + x) * 3, (y * w + x) * 3 + 3);
  return out;
};

describe("visual diff (M8.4)", () => {
  it("lets noise and a few changed pixels through", () => {
    const a = tile(100, 100, (x) => (x * 2) % 256);
    // JPEG-like noise everywhere, under the delta
    const b = a.map((v, i) =>
      Math.max(0, Math.min(255, v + ((i % 7) - 3) * 8)),
    );
    expect(diffTile(a, b, 3).failed).toBe(false);
    // 50 pixels (0.5 %) changed a lot: still under 1 %
    const c = new Uint8Array(a);
    for (let p = 0; p < 50; p++) c[p * 3] = 255 - c[p * 3]!;
    const d = diffTile(a, c, 3);
    expect(d.changed).toBeCloseTo(0.005);
    expect(d.failed).toBe(false);
  });

  it("fails a tile where an element moved or vanished", () => {
    const box = (x0: number) =>
      tile(100, 100, (x, y) =>
        x >= x0 && x < x0 + 20 && y >= 40 && y < 60 ? 230 : 20,
      );
    const moved = diffTile(box(10), box(40), 3);
    expect(moved.failed).toBe(true);
    expect(moved.changed).toBeCloseTo(0.08);
    expect(moved.mask.filter((m) => m === 255).length).toBe(800);
  });

  it("cuts a tile out of a sheet", () => {
    // a 2 x 2 sheet of 3 x 2 tiles, each filled with its index
    const sheet = tile(6, 4, (x, y) => (y >= 2 ? 2 : 0) + (x >= 3 ? 1 : 0));
    for (let i = 0; i < 4; i++)
      expect([
        ...new Set(sheetTile(sheet, 6, { w: 3, h: 2 }, 2, i, 3)),
      ]).toEqual([i]);
  });
});
