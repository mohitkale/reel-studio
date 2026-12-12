import { expect, it } from "vitest";
import { parseStoryboard } from "@/storyboard/schema";
import { firstSample, firstSamples } from "./first-sample";

it.each([0, 1])(
  "personalizes bundled example %i without a writer or download",
  (index) => {
    const before = JSON.stringify(firstSamples[index]);
    const title = "A quieter morning";
    const draft = firstSample(index, title, false);
    expect(parseStoryboard(draft)).toMatchObject({
      title,
      voice: { enabled: false },
    });
    expect(draft.scenes[0]).toMatchObject({
      headline: title,
      narration: title,
    });
    expect(firstSample(index, title, true)).not.toHaveProperty("voice");
    expect(JSON.stringify(firstSamples[index])).toBe(before);
    expect(() => firstSample(index, " ", false)).toThrow();
    expect(() => firstSample(index, "x".repeat(61), false)).toThrow();
  },
);
