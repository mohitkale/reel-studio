import { it, expect } from "vitest";
import { scriptBoard, splitScript } from "./script";
import { compileSeries } from "./compile";
it("keeps script IDs and exact words when rearranged", () => {
  const cards = splitScript(
    "First\r\nI like green.\r\n\r\nSecond\r\nI prefer blue.",
  ).reverse();
  const board = scriptBoard("Colours", "9:16", cards);
  expect(board.scenes[0].staging.key).toBe("scene-2");
  expect(
    compileSeries(board).episode.scenes.map((s) => s.lines[0].text),
  ).toEqual(["I prefer blue.", "I like green."]);
});
it("rejects single scenes and overlong copy without clipping spoken text", () => {
  expect(() => scriptBoard("test", "1:1", splitScript("one"))).toThrow(/blank/);
  expect(() =>
    scriptBoard("test", "1:1", splitScript("one\n\n" + "x".repeat(401))),
  ).toThrow(/Scene 2/);
});

it("uses a complete thought without altering the spoken text", () => {
  const a = "Tiny basil plants keep leaning toward my kitchen window.";
  const b = "Each time you water, turn the pot a quarter turn.";
  const text = a + " Here’s why.\n\n" + b + " Look again.";
  const cards = splitScript(text);
  expect(cards.map((c) => c.headline)).toEqual([a, b]);
  expect(cards.map((c) => c.narration).join("\n\n")).toBe(text);
  expect(
    compileSeries(scriptBoard("Basil", "9:16", cards)).episode.scenes.map(
      (s) => s.lines[0].text,
    ),
  ).toEqual(text.split("\n\n"));
});
it("respects Unicode, explicit headings and editable fallbacks", () => {
  const script =
    "🌱 Bright leaves!\n\nA headline\nNarration stays intact.\n\n" +
    "🌿".repeat(33) +
    "\n\nTurn the";
  const cards = splitScript(script);
  expect(cards.map((c) => c.headline)).toEqual([
    "🌱 Bright leaves!",
    "A headline",
    "Scene 3",
    "Scene 4",
  ]);
  expect(cards).toEqual(splitScript(script));
});
