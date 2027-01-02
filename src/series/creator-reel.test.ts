import { describe, expect, it } from "vitest";
import { findSeriesFormat, formatOutline } from "./catalog";
import {
  creatorFormats,
  creatorReel,
  looksLikeDialogue,
  nextCreatorReel,
  reelExample,
} from "./creator-reel";
import { parseSeriesOutline } from "./outline";
import { splitScript } from "./script";
import { shortFormTopic } from "./start";

it.each([...creatorFormats, "board" as const])(
  "builds and continues a voiced portrait %s without borrowing lines",
  (format) => {
    const first = creatorReel(reelExample(format));
    expect(first.episode.aspect).toBe("9:16");
    if (format === "meme") expect(first.episode.captions?.style).toBe("pop");
    expect(
      first.scenes.every((s) => s.lines.length && s.lead < 0.4 && s.tail < 0.7),
    ).toBe(true);
    first.score.musicVolume = 0.14;
    const next = nextCreatorReel(first)!;
    expect(next.script).toBe("");
    const second = creatorReel({
      ...next,
      script: "I opened the door.\nHe had the key.",
    });
    expect(second.episode.mark).toContain("Part 2");
    expect(second.voice).toEqual(first.voice);
    expect(second.score.musicVolume).toBe(0.14);
    expect(second.scenes.flatMap((s) => s.lines.map((l) => l.text))).toEqual([
      "I opened the door.",
      "He had the key.",
    ]);
  },
);

it("keeps hooks audible by default in narration mode and respects headline mode", () => {
  const input = "Stop scrolling.\nFind the word.";
  expect(splitScript(input, "narration").map((s) => s.narration)).toEqual(
    input.split("\n"),
  );
  expect(splitScript(input, "headlines").map((s) => s.narration)).toEqual([
    "Find the word.",
  ]);
  expect(
    splitScript(input + "\n\nType the word.", "narration")[0]?.narration,
  ).toBe(input);
});

it.each(["story-narration", "chat-story"])(
  "only sets a %s target when requested",
  (key) => {
    const format = findSeriesFormat(key)!;
    expect(
      parseSeriesOutline(formatOutline(format, {})).seconds,
    ).toBeUndefined();
    expect(
      parseSeriesOutline(formatOutline(format, { minutes: "0.5" })).seconds,
    ).toBe(30);
  },
);

it.each([
  ["a two-person meme", "meme"],
  ["keyboard shortcut", "tutorial"],
  ["a tech tutorial", "tutorial"],
  ["AI tutorial", "tutorial"],
  ["fitness montage", "montage"],
  ["Reddit confession", "story"],
  ["whiteboard explanation", "board"],
  ["a stick figure", "stick"],
])("offers %s an explicit short-form path", (topic, format) => {
  expect(shortFormTopic(topic)).toEqual(format);
});

it("retains different voices when the second speaker opens the next episode", () => {
  const first = creatorReel(reelExample("stick"));
  const second = creatorReel({
    ...nextCreatorReel(first)!,
    script: "Bob: Still at work?\nAna: In bed.",
  });
  expect(
    second.cast?.map((actor) => (actor.voice ?? second.voice).voiceId),
  ).toEqual(["am_michael", "af_heart"]);
});

describe("looksLikeDialogue", () => {
  it("spots two speakers taking turns", () => {
    expect(
      looksLikeDialogue(
        "Maya: You got a promotion?\nSam: I got a new desk.\nMaya: Same thing.",
      ),
    ).toBe(true);
    expect(looksLikeDialogue("Priya: Namaste!\n\nArjun: Kaise ho?")).toBe(true);
  });

  it("leaves narration and one voice alone", () => {
    expect(
      looksLikeDialogue(
        "Your exam photo got rejected again.\nHere is why: the light is flat.",
      ),
    ).toBe(false);
    expect(looksLikeDialogue("Maya: Hi.\nMaya: Still me.")).toBe(false);
    expect(looksLikeDialogue("Tip: Use a white wall.")).toBe(false);
  });
});
