import { expect, it } from "vitest";
import starter from "../../examples/series/stickman-2/rooftop.json";
import { compileSeries } from "./compile";

function compile(board: unknown = starter) {
  const result = compileSeries(board);
  const scenes = result.episode.scenes;
  const actors = scenes.map((s) =>
    s.compose!.elements.find((e) => e.type === "skit")!,
  );
  const cameras = scenes.map((s) => s.compose!.camera);
  return { ...result, scenes, actors, cameras };
}

it("cuts a conversation with two amounts, matching sound and a continuous call", () => {
  const { episode, scenes, cameras, actors, storyChoices } = compile();
  expect(compileSeries(JSON.parse(JSON.stringify(episode))).episode).toEqual(
    episode,
  );
  expect(storyChoices).toHaveLength(7);
  expect(cameras[1]).not.toEqual(cameras[3]);
  expect(scenes[1].tail).toBeLessThan(scenes[6].tail);
  expect(actors[2].insert).toMatchObject({
    label: "$1",
    kind: "coin",
    at: { line: 0, word: "One" },
  });
  expect(actors[4].insert).toMatchObject({
    label: "$2,000",
    kind: "receipt",
    at: { line: 0, word: "Two" },
  });
  expect(scenes[4].sfx[0]).toMatchObject({
    type: "stamp",
    line: 0,
    word: "Two",
  });
  for (const i of [5, 6]) expect(actors[i].cast[0].hold).toBe("phone");
  expect(compileSeries(starter).episode).toEqual(episode);
});

it("honors manual and locked beats, and never invents a price or treats every hello as a phone call", () => {
  const board = structuredClone(starter);
  board.scenes[2].headline = "First sale";
  board.scenes[5].headline = "Hello";
  const before = compile({
    ...board,
    pack: { ...board.pack, directShots: false },
  });
  Object.assign(board.scenes[0].staging, { locked: true });
  Object.assign(board.scenes[1].staging, { stick: { camera: "hold" } });
  const edited = compile(board);
  expect(edited.scenes[0]).toEqual(before.scenes[0]);
  expect(edited.cameras[1]).toEqual([{ zoom: 1 }]);
  expect(edited.actors[2].insert).toBeUndefined();
  expect(edited.actors[2].props?.[0].fx?.[0].at).toEqual({
    line: 0,
    word: "dollar",
  });
  expect(edited.actors[5].cast[0].hold).toBeUndefined();
});

it("waits for the line that names the prop and follows its speaker", () => {
  const board = structuredClone(starter);
  Object.assign(board.pack, { autoStories: true });
  Object.assign(board.scenes[0].staging, {
    additionalLines: [{ speaker: "bob", text: "The server is offline." }],
  });
  const { actors } = compile(board);
  expect(actors[0].props?.[0].fx?.[0].at).toEqual({ line: 1, word: "offline" });
  expect(actors[0].do).toContainEqual(
    expect.objectContaining({
      who: "bob",
      at: { line: 1, word: "offline", offset: 0.14 },
    }),
  );
});

it("holds reduced shots and honors audio opt-outs", () => {
  const { episode, cameras, actors } = compile({
    ...starter,
    reduceMotion: true,
    music: "none",
    sfx: "off",
  });
  expect(cameras.every((c) => c.length === 1)).toBe(true);
  expect(actors[4].insert?.reduced).toBe(true);
  expect(episode.score).toMatchObject({ musicVolume: 0, sfxVolume: 0 });
});

it("re-establishes the conversation across a long cut and at each chapter", () => {
  const scenes = Array.from({ length: 64 }, (_, i) => ({
    ...starter.scenes[1],
    durationHint: 4,
    staging: { speaker: i % 2 ? "ana" : "bob" },
  }));
  const chapters = [0, 17, 33, 52].map((startScene) => ({
    startScene,
    title: "Chapter " + startScene,
  }));
  const take = compile({ ...starter, format: "16:9", chapters, scenes });
  for (const chapter of chapters) {
    expect(take.scenes[chapter.startScene].chapter).toBe(chapter.title);
    expect(take.cameras[chapter.startScene]).toEqual(take.cameras[0]);
  }
  for (let i = 0; i < 60; i++)
    expect(take.cameras.slice(i, i + 4)).toContainEqual(take.cameras[0]);
});
