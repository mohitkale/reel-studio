// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";

const ctx: {
  window: {
    COMPOSE_ELEMENTS?: Record<
      string,
      { markup(e: unknown, p: string, h: unknown): string }
    >;
  };
} = { window: {} };
for (const file of ["atlas-geometry", "geo-map"])
  runInNewContext(
    readFileSync("src/series/compose/" + file + ".js", "utf8"),
    ctx,
  );

const image = {
  src: "assets/media/slots/example.png",
  extent: [170, -24, -170, -8],
  kind: "synthetic",
  credit: "A & B",
  rights: "<original>",
};
function draw(
  lon: number,
  zoom: number,
  projection: string,
  overrides: object = {},
) {
  const map = {
    projection,
    center: [lon, -16],
    zoom,
    style: "dark",
    title: "Pacific",
    regions: ["FJI"],
    stops: [
      { point: [178, -18], label: "A" },
      { point: [-172, -14], label: "B" },
    ],
    raster: { ...image, projection },
    ...overrides,
  };
  return ctx.window.COMPOSE_ELEMENTS!["geo-map"]!.markup(
    { map, w: 1006, h: 640, __i: 2 },
    "atlas",
    {
      esc: (s: string) =>
        s
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;"),
    },
  );
}

it.each(["mercator", "equirectangular"])(
  "aligns both sides of the date line on the same %s raster through a pan and zoom",
  (projection) => {
    const y = (lat: number) =>
      projection === "mercator"
        ? Math.asinh(Math.tan((lat * Math.PI) / 180))
        : lat;
    for (const [lon, zoom] of [
      [178, 4],
      [-177, 10],
      [180, 19],
    ] as const) {
      const html = draw(lon, zoom, projection);
      const [, left, top, width, height] = html
        .match(
          /<image data-raster="" x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/,
        )!
        .map(Number);
      const stops = [
        ...html.matchAll(/data-stop="\d+" cx="([^"]+)" cy="([^"]+)"/g),
      ];
      expect(stops).toHaveLength(2);
      for (const [i, x, lat] of [
        [0, 0.4, -18],
        [1, 0.9, -14],
      ] as const) {
        expect(Number(stops[i]![1])).toBeCloseTo(left! + width! * x);
        const fraction = (y(-8) - y(lat)) / (y(-8) - y(-24));
        expect(Number(stops[i]![2])).toBeCloseTo(top! + height! * fraction);
      }
      expect(html).toContain('preserveAspectRatio="none"');
      expect(html).toContain('clip-path="url(#atlas-geo-2-clip)"');
      expect(html).toContain('data-region="FJI"');
      expect(html).toContain('data-style="dark"');
      expect(html).toContain(
        "Synthetic imagery · A &amp; B · &lt;original&gt;",
      );
      expect(html).toContain("Natural Earth 5.1.2");
      expect(html.indexOf("<image")).toBeLessThan(html.indexOf("data-leg"));
    }
  },
);

it("wraps the image at both edges of the world and keeps vector fallback image-free", () => {
  const world = draw(0, 1, "equirectangular");
  expect(world.match(/<image data-raster/g)).toHaveLength(2);
  const fallback = draw(180, 9, "equirectangular", { vectorFallback: true });
  expect(fallback).not.toContain("example.png");
  expect(fallback).not.toContain("Synthetic imagery");
  expect(fallback).toContain("Vector fallback");
  expect(fallback).toContain('data-region="FJI"');
  expect(fallback).toContain('data-stop="1"');
});
