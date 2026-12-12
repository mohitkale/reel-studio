// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import city from "../../../../../examples/series/geo/lantern-city.json";
import atlas from "../../../../../examples/series/storyboards/vector-atlas.json";
import { geoExamples } from "@/series/geo-examples";
import { geoBoard } from "@/series/geo-start";
import { POST } from "./route";

const board = geoBoard("Suva", "9:16", "Our journey begins in Suva.", "dark", [
  { place: "Suva" },
])!;
const first = board.scenes[0]!;
const manual = atlas.scenes[0]!;
const compose = manual.staging.compose;
const map = first.staging.map;
const raster = {
  file: "media/map.png",
  sha256: "b".repeat(64),
  kind: "synthetic",
  rights: "Original",
  credit: "Workshop",
  projection: "equirectangular",
  extent: [-180, -90, 180, 90],
};
function preview(body: unknown, origin = "http://localhost") {
  return POST(
    new Request("http://localhost/api/series-preview/geo", {
      method: "POST",
      headers: {
        host: "localhost",
        "content-type": "application/json",
        origin,
      },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.stubEnv("REEL_STRICT_AUTH", "0");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it.each([
  [board, "geo-map.js"],
  [{ ...atlas, scenes: [manual] }, "geo-map.js"],
  [city, "history.js"],
] as const)(
  "previews a captioned local scene without fetching or exposing source excerpts (#%#)",
  async (storyboard, script) => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("offline"));
    const response = await preview({ storyboard });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    const { html, duration } = await response.json();
    expect(duration).toBeGreaterThan(0);
    expect(html).toContain("/api/series-preview/kit/" + script);
    expect(html).toContain("window.PREVIEW.seek");
    expect(html).toContain(storyboard.scenes[0]!.narration);
    expect(html).not.toContain(
      city.pack.evidence.sources[0]!.excerpts[0]!.text,
    );
    expect(html).not.toMatch(/<audio|src="https?:/);
    expect(await (await preview({ storyboard })).json()).toEqual({
      html,
      duration,
    });
    expect(fetch).not.toHaveBeenCalled();
  },
);

it("keeps creator text inside the template's data", async () => {
  const title = "</script><b>Example</b>";
  const scene = {
    ...first,
    narration: title,
    staging: { map: { ...map, title } },
  };
  const response = await preview({ storyboard: { ...board, scenes: [scene] } });
  expect(response.status).toBe(200);
  expect((await response.json()).html).not.toContain(title);
});

function staged(staging: unknown) {
  return { storyboard: { ...board, scenes: [{ ...first, staging }] } };
}
it.each([
  { storyboard: { ...board, scenes: [first, first] } },
  { storyboard: board, render: "draft" },
  { storyboard: { ...board, kind: "series-episode" } },
  {
    storyboard: {
      ...board,
      scenes: [{ ...first, media: { src: "media/image.png" } }],
    },
  },
  staged({}),
  staged({ map, compose }),
  staged({ map, mediaSlot: {} }),
  staged({ map: { ...map, raster } }),
  staged({
    compose: {
      ...compose,
      elements: [{ ...compose.elements[0], map: { ...map, raster } }],
    },
  }),
  staged({
    compose: { ...compose, elements: [...compose.elements, { type: "image" }] },
  }),
])(
  "rejects non-map inputs, media and unrelated actions (#%#)",
  async (payload) => {
    expect((await preview(payload)).status).toBe(400);
  },
);

it("enforces read access before parsing and bounds the streamed request", async () => {
  expect(
    (await preview({ storyboard: board }, "https://other.example")).status,
  ).toBe(401);
  expect((await preview("a".repeat(512 * 1024))).status).toBe(413);
  vi.stubEnv("REEL_STRICT_AUTH", "1");
  expect((await preview({})).status).toBe(401);
});

it.each(geoExamples)(
  "plays each scene of $id through the offline endpoint",
  async ({ storyboard }) => {
    for (const scene of storyboard.scenes) {
      const response = await preview({
        storyboard: { ...storyboard, scenes: [scene] },
      });
      expect(response.status).toBe(200);
      expect((await response.json()).html).toContain("window.PREVIEW.seek");
    }
  },
);
