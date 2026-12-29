import { expect, it } from "vitest";
import { cropFilter, motionFrame, sampleHeight, sampleWidth } from "./clip-focus";
import { suggestClips } from "./recording-clips";

const area = sampleHeight * sampleWidth;
const screen = { width: 1920, height: 1080 };
const portrait = { width: 1080, height: 1920 };
function movement(columns: number[]) {
  const data = new Uint8Array(area * 3);
  for (const x of columns)
    for (let y = 0; y < 20; y++) data[area + y * sampleWidth + x] = 180;
  return data;
}

it("keeps localized movement in frame, but does not guess for static or split subjects", () => {
  const choice = motionFrame(movement([48,49]),screen,portrait);
  expect(choice.mode).toBe("fill");
  if (choice.mode === "fill") expect(choice.x).toBeGreaterThan(.7);
  expect(cropFilter(portrait,choice)).toContain("crop=1080:1920:");
  for (const columns of [[],[2,3,47,48]]) {
    const frame = motionFrame(movement(columns),screen,portrait);
    expect(frame.mode).toBe("blur");
    expect(cropFilter(portrait,frame)).toContain("decrease");
  }
});

it("prefers requested material, keeps sentence boundaries and avoids repeated points", () => {
  const words = ["Which recipe takes 30 minutes?", "First drag your note.", "First drag your note.",
    "Finally publish the result."].map((text,i) => ({ text, start:i*5, end:i*5+4.8 }));
  const options = { minSeconds:4,maxSeconds:5,diverse:true,topics:["NOTE"] };
  expect(suggestClips(words, { ...options,count:1 })[0]).toMatchObject({startWord:1,endWord:1});
  expect(suggestClips(words, { ...options,count:4 }).map(c=>c.startWord)).toEqual([0,1,3]);
  expect(suggestClips(words, { minSeconds:4,maxSeconds:5,count:4 })).toHaveLength(4);
});
