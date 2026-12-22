import { expect, it } from "vitest";
import { creatorMeme, memeExample } from "./creator-meme";
import { creatorCast } from "./creator-stick";
import { defaultFraming, placeCreatorClip } from "./creator-tutorial";
import { draftTimeline } from "./draft";
import { episodeSchema } from "./schema";
import { cueReport } from "./score";

it("cuts to the listener and scratches on the punch word as voice timing changes", () => {
  const lines = memeExample.split("\n");
  const episode = episodeSchema.parse({
    version: 1, kind: "series-episode", series: "stickman",
    episode: { mark: "Bedtime", aspect: "9:16", lipSync: "phonemes" },
    scenes: creatorMeme(lines), cast: creatorCast(lines),
  });
  const payoff = episode.scenes.at(-1)!;
  const stage = payoff.compose!.elements.find((e) => e.type === "skit")!;
  const at = { line: 0, word: "too", offset: 0.04 };
  expect(payoff.lines).toEqual([{ who: "b", text: "You said, “You too.”" }]);
  expect(stage.reactions).toMatchObject([{ type: "big-eyes", who: "a", at }]);
  expect(stage.labels).toBeUndefined();
  expect(payoff.compose!.camera[1]!.at).toEqual(at);
  expect(payoff.sfx).toMatchObject([{ type: "scratch", ...at }]);
  const timing = draftTimeline(episode);
  const line = timing.scenes.at(-1)!.lines[0]!;
  for (const startSeconds of [0.72, 1.09]) {
    line.words = [{ text: "too", startSeconds, endSeconds: startSeconds + 0.18 }];
    const cue = cueReport(episode, timing).kept.find((c) => c.type === "scratch")!;
    expect(cue.t).toBeCloseTo(line.start + startSeconds + at.offset);
  }
});

it("handles solo footage and avoids an early reaction on a repeated word", () => {
  const scenes = creatorMeme(["I ordered coffee.", "Coffee? Coffee!"]);
  const payoff = scenes.at(-1)!;
  expect(payoff.compose?.elements[0]).toMatchObject({
    reactions: [{ who: "a", at: { word: "Coffee!" } }],
  });
  const clip = placeCreatorClip(payoff, "media/reaction.mp4", defaultFraming());
  expect(clip.compose?.elements).toMatchObject([{ type: "media", move: "zoom-in" }]);
  expect(clip.lines).toEqual(payoff.lines);
  expect(clip.sfx).toEqual(payoff.sfx);
});
