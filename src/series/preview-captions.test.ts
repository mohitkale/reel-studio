// @vitest-environment jsdom
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { seriesRootScript } from "./project";
import { episodeSchema, sceneSchema } from "./schema";

it("places the caption and emphasizes words without exposing the next pop cue", () => {
  const config = episodeSchema.shape.episode.parse({
    mark: "Test",
    captions: { position: "middle", style: "pop", emphasis: ["answer"], outline: true },
  });
  document.body.innerHTML = '<div id="cap-wrap"><div id="cap"></div></div>';
  const root = {
    EPISODE: config, __timelines: { main: {} },
    TIMELINE: { scenes: [{ id: "s01", lines: [{ text: "My answer!" }] }] },
    seriesCaptionPhrases: () => [{ s: 0, e: 2, words: [{ w: "My", at: 0 }, { w: "ANSWER!", at: 1 }] }],
    seriesCaptionStyle: (seconds: number) => void seconds,
  };
  // The two overlays are shared by a live preview and the exported project.
  runInNewContext(seriesRootScript(config).slice(seriesRootScript().length), { document, window: root });
  const word = document.querySelector<HTMLElement>("#cap .keyword")!;
  expect(word.textContent).toBe("ANSWER!");
  expect(getComputedStyle(document.getElementById("cap-wrap")!).top).toBe("50%");
  expect(getComputedStyle(word).opacity).toBe("0");
  root.seriesCaptionStyle(1.3);
  expect(word.style.opacity).toBe("1");
});

it("rejects a reversed trim before preview or export", () => {
  const invalid = sceneSchema.safeParse({
    id: "s01", slug: "screen", format: "compose",
    compose: { elements: [{ type: "media", src: "media/screen.mp4", start: 5, trimEnd: 4 }] },
  });
  expect(invalid.error?.issues[0]?.message).toMatch(/after its start/);
});
