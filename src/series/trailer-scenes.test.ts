import { expect, it } from "vitest";
import {
  DEFAULT_TRAILER_SECONDS,
  pickTrailerScenes,
  type TrailerScene,
} from "./trailer-scenes";

function timeline(items: [string, number, string?][]): TrailerScene[] {
  let start = 0;
  return items.map(([slug, dur, text], i) => {
    const scene = {
      id: "s" + i,
      slug,
      dur,
      start,
      text,
      format: ["thumb", "sting", "end"].includes(slug) ? slug : "compose",
    };
    start += dur;
    return scene;
  });
}
it("keeps the tap and API journey together before the bot cliffhanger", () => {
  const scenes = timeline([
    ["thumb", 1.6],
    ["sting", 4.4],
    ["recap", 19.9],
    ["cold", 16.043],
    ["journey", 18.729],
    ["api", 19.386],
    ["ship", 17.5],
    ["call", 8.303, "Your call. Would you ship daily?"],
    ["cliff", 12.349, "Nine thousand are bots. Who is real?"],
    ["end", 4],
  ]);
  expect(DEFAULT_TRAILER_SECONDS).toBe(50);
  expect(
    pickTrailerScenes(scenes, DEFAULT_TRAILER_SECONDS).map((s) => s.slug),
  ).toEqual(["cold", "journey", "cliff"]);
});
it("keeps a clear setup instead of jumping ahead to fill the last few seconds", () => {
  const scenes = timeline([
    ["recap", 10],
    ["cold", 21.497],
    ["worlds", 24.451],
    ["native", 17.3],
    ["call", 5],
    ["cliff", 15.38, "But what happens next?"],
  ]);
  expect(pickTrailerScenes(scenes, 50).map((s) => s.slug)).toEqual([
    "cold",
    "worlds",
  ]);
});
it("prefers a contiguous story for untagged episodes and preserves short videos", () => {
  const scenes = timeline([
    ["a", 9, "Previously on the show"],
    ["b", 20],
    ["c", 30],
    ["d", 30],
    ["e", 20],
  ]);
  expect(pickTrailerScenes(scenes, 50)).toEqual(scenes.slice(1, 3));
  expect(pickTrailerScenes(scenes, 120)).toEqual(scenes);
});
