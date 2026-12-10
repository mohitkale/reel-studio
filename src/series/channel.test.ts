// @vitest-environment node
import { expect, it } from "vitest";
import clock from "../../examples/series/channels/clock-shop-episode.json";
import field from "../../examples/series/channels/field-team-episode.json";
import { compileSeries } from "./compile";
import { channelProfileSchema } from "./channel";
it("carries the final owner, relationship, question and episode number through a sequel", () => {
  const first = compileSeries(clock).episode;
  const previous = first.channel!.continuation;
  const board = {
    ...clock,
    scenes: clock.scenes.map((s) => ({
      ...s,
      staging: { ...s.staging, continuity: undefined },
    })),
    pack: {
      ...clock.pack,
      channel: { ...clock.pack.channel, previous, captionStyle: "line" },
      profile: { set: "office" },
    },
  };
  const next = compileSeries(board).episode;
  expect(next.channel!.effective).toMatchObject({
    set: "office",
    captionStyle: "line",
    pack: "stickman-skit",
    number: 2,
  });
  expect(next.scenes[0]!.continuity!.before).toEqual(previous.state);
  expect(next.channel!.continuation.questions).toEqual(previous.questions);
  expect(() =>
    compileSeries({
      ...board,
      pack: { ...board.pack, continuity: clock.pack.channel.profile.opening },
    }),
  ).toThrow(/Conflicting opening/);
  const reset = compileSeries({
    ...board,
    pack: { ...board.pack, channel: { ...board.pack.channel, reset: true } },
  }).episode;
  expect(reset.scenes[0]!.continuity!.before.props[0]!.owner).toBe("mai");
  expect(compileSeries(field).episode.cast).not.toEqual(first.cast);
});
it("accepts only selected portable profile fields", () => {
  for (const extra of [
    { apiKey: "synthetic" },
    { privatePath: "/private/fixture" },
    { assets: ["unselected"] },
  ]) {
    expect(
      channelProfileSchema.safeParse({
        ...clock.pack.channel.profile,
        ...extra,
      }).success,
    ).toBe(false);
  }
});
