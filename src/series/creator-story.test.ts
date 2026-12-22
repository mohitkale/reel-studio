// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { creatorStory } from "./creator-story";
import { sceneSchema } from "./schema";

interface PostRenderer {
  markup(element: object, prefix: string, helpers: unknown): string;
  setup(root: HTMLElement, element: object, context: unknown): (seconds: number) => void;
}

it("lays out guided paragraphs as posts without duplicating or preprinting the twist", () => {
  const lines = ["I followed my own footprints.", "Update: My twin was home."];
  const scenes = creatorStory(lines, { credit: "Jo" }).map((scene) => sceneSchema.parse(scene));
  expect(scenes.map((s) => s.lines[0]!.text)).toEqual(lines);
  expect(scenes.map((s) => s.compose?.set.kind)).toEqual(["runner", "runner"]);
  expect(scenes[1]?.compose?.elements[0]).toMatchObject({ title: "Update", credit: "Jo" });
  expect(JSON.stringify(scenes[1]?.compose)).not.toContain("twin");
});

it("reveals the last word on its voice cue and hides it again when seeking back", () => {
  const ctx: { window: { COMPOSE_ELEMENTS?: { post: PostRenderer } } } = { window: {} };
  runInNewContext(readFileSync("src/series/compose/story.js", "utf8"), ctx);
  const renderer = ctx.window.COMPOSE_ELEMENTS!.post;
  const root = document.createElement("div");
  const element = {};
  root.innerHTML = renderer.markup(element, "story", { esc: String, color: String });
  const seek = renderer.setup(root, element, {
    lines: [{ text: "My twin.", start: 1, end: 4, words: [
      { text: "My", startSeconds: 0 }, { text: "twin", startSeconds: 2.3 },
    ] }],
  });
  const words = [...root.querySelectorAll<HTMLElement>("[data-body] span")];
  seek(3.2);
  expect(words.map((w) => w.style.opacity)).toEqual(["1", "0"]);
  seek(3.4);
  expect(words[1]!.style.opacity).toBe("1");
  seek(1);
  expect(words[1]!.style.opacity).toBe("0");
});
