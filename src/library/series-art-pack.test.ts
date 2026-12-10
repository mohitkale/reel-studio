import { expect, it } from "vitest";
import sample from "../../examples/series/art/library-pack.json";
import camera from "../../examples/series/storyboards/camera-slot.json";
import { validateArtPack } from "./series-art-pack";
import { resolveSeriesSlots } from "./series-media-slots";
import { compileSeries } from "@/series/compile";

it("replays community drawings, aliases and their original credits", () => {
  const result = validateArtPack(sample);
  expect(validateArtPack(JSON.parse(JSON.stringify(sample)))).toEqual(result);
  const [card, alias, key] = result.assets;
  expect(card!.preview).toMatch(/^data:image\/png;base64,/);
  expect(alias!.sha256).toBe(card!.sha256);
  expect(key!.preview).toBe("/series-art/prop-key.png");
  const board = structuredClone(camera);
  board.scenes[0]!.staging.mediaSlot.fallback = alias!.id;
  const episode = compileSeries({
    ...board,
    pack: { ...board.pack, artwork: sample },
  }).episode;
  const slots = resolveSeriesSlots(episode);
  expect(slots.credits[0]).toMatchObject({
    source: alias!.id,
    sha256: card!.sha256,
    credit: sample.attribution,
  });
  expect(slots.files.get(slots.credits[0]!.file)?.toString("base64")).toBe(
    card!.preview.split(",")[1],
  );
});

it.each([
  ["version", { ...sample, version: 2 }],
  ["unknown code field", { ...sample, run: "unexpected" }],
  ["duplicate ID", { ...sample, assets: [...sample.assets, sample.assets[0]] }],
  [
    "native collision",
    { ...sample, assets: [{ id: "prop-key", name: "Key", ref: "prop-globe" }] },
  ],
  [
    "cycle",
    {
      ...sample,
      assets: [
        { id: "one", name: "One", ref: "two" },
        { id: "two", name: "Two", ref: "one" },
      ],
    },
  ],
  [
    "unknown ID",
    {
      ...sample,
      assets: [
        ...sample.assets,
        { id: "another", name: "Another", ref: "unknown" },
      ],
    },
  ],
  ["entry count", { ...sample, assets: Array(33).fill(sample.assets[0]) }],
  [
    "shape bounds",
    {
      ...sample,
      assets: [
        {
          id: "large",
          name: "Large",
          shapes: [
            { shape: "rect", x: 95, y: 0, w: 2, h: 4, color: "#ffffff" },
          ],
        },
      ],
    },
  ],
])("rejects the entire %s manifest", (_, bad) => {
  expect(() => validateArtPack(bad)).toThrow();
  expect(() =>
    resolveSeriesSlots(
      compileSeries({ ...camera, pack: { ...camera.pack, artwork: bad } })
        .episode,
    ),
  ).toThrow();
});
