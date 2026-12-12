import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import { seasonManifestSchema } from "./season";
import { seasonSamples, textSeason } from "./season-text";

it("keeps titles out of narration and accepts pasted scripts with Windows line endings", () => {
  const text =
    "# The first\nFirst scene.\n\nSecond scene.\n  ---  \nThird scene.\n\nFourth scene.";
  const batch = textSeason(
    " Night sky ",
    "script",
    "1:1",
    text.replaceAll("\n", "\r\n"),
  );
  expect(seasonManifestSchema.parse(batch)).toEqual(
    textSeason("Night sky", "script", "1:1", text),
  );
  expect(batch.episodes.map((e) => e.storyboard.title)).toEqual([
    "The first",
    "Night sky · 2",
  ]);
  expect(batch.episodes[0].storyboard.format).toBe("1:1");
  expect(
    batch.episodes.flatMap((e) =>
      compileSeries(e.storyboard).episode.scenes.map((s) => s.lines[0].text),
    ),
  ).toEqual(["First scene.", "Second scene.", "Third scene.", "Fourth scene."]);
});

it("identifies broken episodes before submitting a batch and refuses oversized seasons", () => {
  expect(() =>
    textSeason("Show", "script", "9:16", seasonSamples.script + "\n---\n"),
  ).toThrow(/Episode 3.*separator/);
  expect(() =>
    textSeason("Show", "script", "9:16", "A\n\nB\n---\n# Bad\nC"),
  ).toThrow(/Episode 2.*blank line/);
  expect(() =>
    textSeason(
      "Show",
      "script",
      "9:16",
      Array(51).fill("A\n\nB").join("\n---\n"),
    ),
  ).toThrow(/50 episodes/);
  expect(() => textSeason("", "script", "9:16", seasonSamples.script)).toThrow(
    /season name/,
  );
  expect(() =>
    textSeason("Show", "script", "9:16", "# " + "t".repeat(81) + "\nA\n\nB"),
  ).toThrow(/Episode 1.*title/);
});

it("pins speakers even when the second episode opens with the other actor", () => {
  const scripts =
    "Jo: Hello!\nRen: Hi.\n---\nren: Bye!\nJO: Goodbye.\n\nJo: Or...\nRen: One more?";
  const batch = textSeason("Talk", "skit", "16:9", scripts);
  expect(batch.episodes[1].sequelOf).toBe("episode-1");
  expect(batch.episodes[1].storyboard.pack).toEqual(
    batch.episodes[0].storyboard.pack,
  );
  const scenes = batch.episodes[1].storyboard.scenes;
  expect(scenes).toMatchObject([
    {
      staging: {
        speaker: "b",
        additionalLines: [{ speaker: "a" }],
        continuity: { reverse: true },
      },
    },
    { staging: { speaker: "a", additionalLines: [{ speaker: "b" }] } },
  ]);
  expect(scenes).not.toHaveProperty("1.staging.continuity");
  expect(() =>
    textSeason("Talk", "skit", "9:16", scripts + "\n---\nJo: Hello?\nLee: Hi."),
  ).toThrow(/Episode 3.*Jo and Ren/);
});
