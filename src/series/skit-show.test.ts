import { it, expect } from "vitest";
import { compileSeries } from "./compile";
import { defaultSkit, skitBoard } from "./skit";
import { startShow, continuationFor, sequelBoard } from "./skit-show";
it("continues a show even when the opposite actor speaks first", () => {
  const first = compileSeries(
    startShow(skitBoard("Testing", "9:16", defaultSkit), "Café Talk"),
  ).episode;
  const pin = continuationFor(first)!;
  const second = compileSeries(
    sequelBoard(
      pin.channel,
      "Again",
      "9:16",
      "Ana: Any luck?\nBob: Yes!",
      "But how?",
      [],
    ),
  ).episode;
  expect(second.channel!.continuation).toMatchObject({
    number: 2,
    questions: ["But how?"],
  });
  expect(second.cast).toEqual(first.cast);
  expect(
    second.scenes[0]
      .compose!.elements.find((e) => e.type === "skit")!
      .cast.find((c) => c.id === "a"),
  ).toMatchObject({ hold: "phone", at: 780 });
  expect(first.channel!.continuation.number).toBe(1);
  const third = compileSeries(
    sequelBoard(
      second.channel!,
      "Finally",
      "1:1",
      "Bob: I uninstalled it!\nAna: Great!",
      "",
      ["But how?"],
    ),
  ).episode;
  expect(third.channel!.continuation.questions).toEqual([]);
  expect(() =>
    sequelBoard(pin.channel, "Oops", "1:1", "A: test\nB: test", "", []),
  ).toThrow(/saved cast/);
  expect(continuationFor({})).toBeUndefined();
});
