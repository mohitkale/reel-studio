import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import { expandRecipe, expandSceneRecipes } from "./compose/recipes";
import { recipeSchema } from "./compose/schema";
import { scriptBoard, splitScript } from "./script";
import { visualChoice } from "./visual-choice";
import { suggestedVisual } from "./visual-suggestions";

it("closes a browser tab, keeps the supplied shortcuts and restores the tab", () => {
  const cards = splitScript(
    "Closed the wrong tab?\nThat tab you just closed? Leave your browser history alone.\n\n" +
    "Bring it back\nOn Windows, press Control, Shift, and T together.\n\n" +
    "On a Mac\nUse Command, Shift, and T instead.\n\n" +
    "One more time\nLost two tabs? Press the shortcut again to bring back the one before it.",
  );
  const { scenes } = compileSeries(scriptBoard("Tabs", "9:16", cards)).episode;
  expect(scenes.map((s) => s.compose?.elements[0])).toMatchObject([
    { illustration: { subject: "tab-close" } },
    { title: "Ctrl + Shift + T", kicker: "Windows", sub: "Bring it back" },
    { title: "Cmd + Shift + T", sub: "On a Mac" },
    { illustration: { subject: "tab-restore", framing: "focus" } },
  ]);
  expect(scenes.map((s) => s.lines[0]?.text)).toEqual(cards.map((c) => c.narration));
});

it("illustrates finding, typing the narrated example and advancing to the next match", () => {
  const cards = splitScript(
    "Skip the scroll\nStop scrolling. Search the page for the word you need.\n\n" +
    "Open Find\nPress Control F on Windows, or Command F on a Mac.\n\n" +
    "Pick a word\nType a word like delivery. Your browser highlights each match.\n\n" +
    "Next match\nPress Enter to jump to the next one.",
  );
  const { scenes } = compileSeries(scriptBoard("Find", "9:16", cards)).episode;
  expect(scenes.map((s) => expandSceneRecipes(s, "9:16")?.elements?.[0])).toMatchObject([
    { illustration: { subject: "page-search" } },
    { type: "title", text: "Ctrl + F" },
    { illustration: { subject: "page-highlight", query: "delivery" } },
    { illustration: { subject: "page-match" } },
  ]);
  const pair = recipeSchema.parse(scenes[1]?.compose?.elements[0]);
  expect(pair).toMatchObject({
    left: { title: "Ctrl + F", sub: "Windows" },
    right: { title: "Cmd + F", sub: "Mac" },
  });
  for (const layout of [1, 2] as const) {
    for (const aspect of ["9:16", "1:1", "16:9"] as const) {
      const layers = expandRecipe({ ...pair, layout }, { id: "s1", lines: 1 }, 0, aspect);
      const output = JSON.stringify(layers);
      expect(output).toContain("Windows");
      expect(output).toContain("Mac");
      expect(output).not.toContain("OPTION");
    }
  }
});

it("does not infer platforms, print a visual brief or invent a search term", () => {
  const pair = suggestedVisual("Find", "Press Ctrl F or Cmd F.", 0);
  expect(pair.compose.elements[0]).toMatchObject({
    left: { title: "Ctrl + F" }, right: { title: "Cmd + F" },
  });
  expect(pair.compose.elements[0]).not.toHaveProperty("left.sub");
  expect(pair.compose.elements[0]).not.toHaveProperty("right.sub");
  const highlight = (line: string) =>
    suggestedVisual("Find in browser", line, 1, "Type a word like coffee.").compose.elements[0];
  expect(highlight("Type “basil”.")).toMatchObject({
    illustration: { subject: "page-highlight", query: "basil" },
  });
  for (const line of ["Type a word.", "Type a word like supercalifragilistic.", "Type a word like green tea.", "Type a word like example.com."]) {
    const art = highlight(line + " The browser highlights all matches.");
    expect(art).toMatchObject({ illustration: { subject: "page-highlight" } });
    expect(art).not.toHaveProperty("illustration.query");
  }
  expect(suggestedVisual("Closing time", "Close your bar tab.", 0).label).not.toBe("tab close");
  expect(suggestedVisual("Tennis", "The show highlights each match.", 1).label).toBe("Illustrated · sports");
});

it("keeps the spoken example when picking the highlight illustration by hand", () => {
  const plain = { elements: [{ type: "recipe", recipe: "title-card", title: "Try it" }] };
  const picker = visualChoice(plain, 0, "Try it", "Type ‘lemon’.", 1, "")!;
  expect(picker.choose("page-highlight").elements[0]).toMatchObject({
    illustration: { subject: "page-highlight", query: "lemon" },
  });
  expect(picker.choose("page-search").elements[0]).not.toHaveProperty("illustration.query");
});
