import { expect, it } from "vitest";
import { releaseProps } from "./prop-motion";

const cup = { x: 130, y: 128, width: 102, height: 132, vx: 160, vy: -165, spin: 190 };

it("starts at the release pose and can seek back to a floor hit after settling", () => {
  const track = releaseProps([cup], 450, 4);
  expect(track.frames[0]).toEqual([{ x: 130, y: 128, angle: 0 }]);
  expect(track.frames).toHaveLength(241);
  const first = track.hits[0]!;
  expect(first.index).toBe(0);
  expect(first.tick).toBeGreaterThan(0);
  expect(first.speed).toBeGreaterThan(0);
  expect(track.frames.at(-1)).toEqual(track.frames.at(-6));
  const replay = releaseProps([cup], 450, 4);
  expect(replay.hits).toEqual(track.hits);
  expect(replay.frames[first.tick]).toEqual(track.frames[first.tick]);
});

it("distinguishes prop collisions from audible floor contacts", () => {
  const opposite = { ...cup, x: 320, vx: -160 };
  const track = releaseProps([cup, opposite], 450, 3);
  expect(new Set(track.hits.map((hit) => hit.index))).toEqual(new Set([0, 1]));
  for (const { tick, index } of track.hits) {
    expect(track.frames[tick]![index]!.y).toBeGreaterThan(360);
  }
});
