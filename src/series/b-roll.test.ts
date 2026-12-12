import { expect, it } from "vitest";
import { applyRoll, matchRoll, moveRoll, rollTargets } from "./b-roll";
import { compileSeries } from "./compile";
import { scriptBoard, splitScript } from "./script";
import { sceneAssets } from "./scene-assets";
import { episodeSchema } from "./schema";

const story = () =>
  compileSeries(
    scriptBoard(
      "A morning walk",
      "9:16",
      splitScript(
        "Sunrise over the sea.\n\nMangoes at the market.\n\nCatch the harbour ferry.",
      ),
    ),
  ).episode;

it("reserves exact scene numbers and specific names before falling back to selection order", () => {
  const targets = rollTargets(story());
  const files = [
    "IMG-001.png",
    "harbour-ferry.mp4",
    "mangoes-market.webp",
    "ferry.jpg",
  ];
  const mapping = matchRoll(targets, files);
  expect(mapping.map((m) => m.scene)).toEqual([0, 2, 1, null]);
  expect(matchRoll(targets, files, false).map((m) => m.scene)).toEqual([
    0,
    1,
    2,
    null,
  ]);
  expect(
    matchRoll(targets, [
      "ferry.jpg",
      "S03.mov.mp4",
      "scene-1.png",
      "s03.png",
      "s09.png",
    ]).map((m) => m.scene),
  ).toEqual([1, 2, 0, null, null]);
  const swapped = moveRoll(mapping, 0, 2);
  expect(swapped.map((m) => m.scene)).toEqual([2, 0, 1, null]);
  expect(moveRoll(swapped, 1, null).map((m) => m.scene)).toEqual([
    2,
    null,
    1,
    null,
  ]);
  expect(mapping[0].scene).toBe(0);
});

it("keeps reserved scenes out of selection and guards them again before applying", () => {
  const scene = story().scenes[0];
  const withElement = (element: unknown) => ({
    ...scene,
    compose: { elements: [element] },
  });
  const draft = {
    authoring: { lockedScenes: ["locked"] },
    scenes: [
      { ...scene, format: "thumb" },
      { ...scene, mediaSlot: {} },
      { ...scene, slug: "locked" },
      withElement({ type: "media", src: "media/picture.png" }),
      withElement({ type: "recipe", clip: "media/clip.mp4" }),
      withElement({ type: "recipe", photo: "media/photo.jpg" }),
      withElement({ type: "learning" }),
      withElement({ type: "lesson-board" }),
      withElement({ type: "recipe", recipe: "worked-board" }),
      { ...scene, compose: { elements: Array(40).fill({ type: "title" }) } },
      scene,
    ],
  };
  expect(rollTargets(draft).map((t) => t.index)).toEqual([10]);
  expect(rollTargets({ ...draft, audience: "preschool" })).toEqual([]);
  expect(() =>
    applyRoll(
      draft,
      new Map([
        [10, "media/a.jpg"],
        [2, "media/b.jpg"],
      ]),
    ),
  ).toThrow(/scenes changed/);
});

it("adds an editable background under the original recipes and leaves the draft intact", () => {
  const draft = story();
  const before = structuredClone(draft);
  const after = applyRoll(
    draft,
    new Map([
      [0, "media/sea.jpg"],
      [2, "media/ferry.mp4"],
    ]),
  );
  expect(episodeSchema.safeParse(after).success).toBe(true);
  expect(after.scenes[1]).toBe(draft.scenes[1]);
  const visual = after.scenes[0].compose!;
  expect(visual.elements.slice(1)).toEqual(before.scenes[0].compose!.elements);
  expect(visual.elements[0]).toMatchObject({
    type: "media",
    src: "media/sea.jpg",
    layer: "world",
    frame: "none",
    fit: "cover",
    moves: [{ opacity: 0.36 }],
  });
  expect(sceneAssets(after.scenes[2].compose)[0].file.src).toBe(
    "media/ferry.mp4",
  );
  expect(rollTargets(after).map((t) => t.index)).toEqual([1]);
  expect(() =>
    applyRoll(draft, new Map([[0, "media/../unsafe.jpg"]])),
  ).toThrow();
  expect(draft).toEqual(before);
});

it.each([
  ["9:16", 640],
  ["1:1", 1112],
  ["16:9", 1920],
] as const)(
  "fills the visible stage for %s without cropping the picture twice",
  (aspect, width) => {
    const draft = story();
    draft.episode.aspect = aspect;
    const next = applyRoll(draft, new Map([[0, "media/sea.jpg"]]));
    expect(sceneAssets(next.scenes[0].compose)[0].file).toMatchObject({
      x: (1920 - width) / 2,
      w: width,
      h: 1080,
    });
  },
);
