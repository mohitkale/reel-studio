import { expect, it } from "vitest";
import { creatorTutorial, defaultFraming, placeCreatorClip, tutorialExample } from "./creator-tutorial";

it("starts with the real search, keeps the shortcuts legible and lands on the match", () => {
  const lines = tutorialExample.split("\n");
  const scenes = creatorTutorial(lines);
  expect(scenes.map((s) => s.lines[0]?.text)).toEqual(lines);
  expect(scenes.map((s) => s.compose?.elements[0])).toMatchObject([
    { illustration: { subject: "page-highlight", query: "delivery" } },
    { title: "Ctrl + F", kicker: "Windows" },
    { title: "Cmd + F", kicker: "Mac" },
    { illustration: { subject: "page-highlight", query: "delivery" } },
    { illustration: { subject: "page-match" } },
  ]);
  expect(scenes.every((s) => s.compose?.set.type === "night")).toBe(true);
});

it("replaces a visual without changing a single word or the original", () => {
  const scene = creatorTutorial(["This is the finished cut."])[0]!;
  const crop = { ...defaultFraming(true), start: 2, trimEnd: 4 };
  // A directed shot can be shorter than the one-second minimum for plain footage.
  const next = placeCreatorClip({ ...scene, hold: 0.94 }, "media/demo.mp4", crop);
  expect(next.hold).toBe(1);
  expect(next.compose?.elements).toMatchObject([{ type: "media", ...crop }]);
  expect(next.lines).toEqual(scene.lines);
  expect(scene.compose?.elements[0]?.type).toBe("recipe");
  expect(() => placeCreatorClip(scene, "media/demo.mp4", { ...crop, start: 5 })).toThrow(/after/);
});
