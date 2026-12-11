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
