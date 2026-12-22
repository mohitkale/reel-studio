import { expect, it } from "vitest";
import { expandSceneRecipes } from "./compose/recipes";
import { boardExample, creatorBoard, creatorCast, creatorStick, stickExample } from "./creator-stick";
import { episodeSchema, sceneSchema } from "./schema";

it("directs a solo script with a word-cued prop and a close reaction", () => {
  const lines = ["At 7:30 my battery died.", "Then I remembered the charger."];
  const scenes = creatorStick(lines);
  expect(creatorCast(lines)).toMatchObject([{ id: "a", style: "chibi" }]);
  expect(scenes.map((s) => s.lines[0]!.text)).toEqual(lines);
  const stage = scenes[0]!.compose!.elements.find((e) => e.type === "skit")!;
  expect(stage.cast).toMatchObject([{ id: "a", at: 960 }]);
  expect(stage.props).toMatchObject([{
    kind: "battery", fx: [{ at: { line: 0, word: "battery" } }],
  }]);
  expect(stage.do).toContainEqual(expect.objectContaining({ pose: "facepalm" }));
  expect(scenes[1]!.compose!.camera[0]!.zoom).toBeGreaterThan(3);
  expect(creatorStick(lines)).toEqual(scenes);
});

it("keeps both sides and their voices distinct without speaking name tags", () => {
  const lines = stickExample.split("\n");
  const ep = episodeSchema.parse({
    version: 1, kind: "series-episode", series: "stickman",
    episode: { mark: "Second job", aspect: "9:16", lipSync: "phonemes" },
    cast: creatorCast(lines), scenes: creatorStick(lines),
  });
  expect(ep.cast).toMatchObject([{ name: "Ana" }, { name: "Bob", voice: { voiceId: "am_michael" } }]);
  expect(ep.scenes.map((s) => s.lines[0]!.who)).toEqual(["a", "b", "a", "b", "a"]);
  expect(ep.scenes.map((s) => s.lines[0]!.text)).toEqual(lines.map((s) => s.slice(5)));
  expect(ep.scenes[0]!.compose!.elements[0]).toMatchObject({
    wardrobe: "rooftop", tags: false, cast: [{ id: "a" }, { id: "b" }],
  });
  expect(ep.scenes.at(-1)!.compose!.camera).not.toEqual(ep.scenes[0]!.compose!.camera);
});

it("draws one legible step per spoken line on a light portrait board", () => {
  const lines = boardExample.split("\n");
  const scene = sceneSchema.parse(creatorBoard(lines)[0]);
  const composition = expandSceneRecipes(scene, "9:16")!;
  expect(composition.set.type).toBe("whiteboard");
  const sketch = composition.elements.find((e) => e.type === "sketch")!;
  const labels = sketch.items.filter((p) => p.draw === "text");
  expect(labels.map((p) => p.text)).toEqual(["Close the book", "Write three ideas", "Check the gaps"]);
  expect(labels.every((p) => p.color === "black" && p.size! >= 46)).toBe(true);
  expect(sketch.items.filter((p) => p.at).map((p) => p.at)).toMatchObject([
    { line: 0 }, { line: 1 }, { line: 2 }, { line: 2, at: "end" },
  ]);
  expect(sketch.items.every((p) => p.dur! <= 0.35)).toBe(true);
  expect(scene.lines.map((line) => line.text)).toEqual(lines);
});

it("paginates long boards without dropping a final thought or shrinking into a grid", () => {
  const lines = ["A", "B", "C", "D", "E", "F", "A long last line about security"];
  const scenes = creatorBoard(lines).map((s) => sceneSchema.parse(s));
  expect(scenes.map((s) => s.lines.length)).toEqual([3, 2, 2]);
  expect(scenes.flatMap((s) => s.lines.map((l) => l.text))).toEqual(lines);
  expect(JSON.stringify(scenes[0])).not.toContain("security");
  expect(sceneSchema.parse(creatorBoard(["One thought"])[0]).compose?.elements[0]?.type).toBe("sketch");
});
