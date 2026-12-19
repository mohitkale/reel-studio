import { it, expect } from "vitest";
import { scriptBoard, splitScript } from "./script";
import { suggestedVisual } from "./visual-suggestions";
import { draftTimeline } from "./draft";
import { compileSeries } from "./compile";
it("starts the hook at frame zero with a short gap and keeps the standard timing available", () => {
  const cards = splitScript("Find a tab.\n\nOpen the browser.");
  const quick = compileSeries(scriptBoard("Search", "9:16", cards)).episode;
  const standard = compileSeries(scriptBoard("Search", "9:16", cards, "standard")).episode;
  expect(quick.scenes[0]).toMatchObject({ lead: 0, tail: 0.24, compose: { immediate: true, fadeIn: 0 } });
  const [a, b] = draftTimeline(quick).scenes;
  expect(a!.lines[0]!.start).toBe(0);
  expect(b!.lines[0]!.start - a!.lines[0]!.end).toBeCloseTo(0.24);
  expect(standard.scenes[0]).toMatchObject({ lead: 0.5, tail: 0.7 });
  expect(standard.scenes[0]!.compose!.immediate).toBeUndefined();
  expect(standard.scenes.map((s) => s.lines)).toEqual(quick.scenes.map((s) => s.lines));
});

it("keeps script IDs and exact words when rearranged", () => {
  const cards = splitScript(
    "First\r\nI like green.\r\n\r\nSecond\r\nI prefer blue.",
  ).reverse();
  const board = scriptBoard("Colours", "9:16", cards);
  expect(board.scenes[0].staging.key).toBe("scene-2");
  expect(
    compileSeries(board).episode.scenes.map((s) => s.lines[0].text),
  ).toEqual(["I prefer blue.", "I like green."]);
});
it("rejects single scenes and overlong copy without clipping spoken text", () => {
  expect(() => scriptBoard("test", "1:1", splitScript("one"))).toThrow(/blank/);
  expect(() =>
    scriptBoard("test", "1:1", splitScript("one\n\n" + "x".repeat(401))),
  ).toThrow(/Scene 2/);
});

it("uses a complete thought without altering the spoken text", () => {
  const a = "Tiny basil plants keep leaning toward my kitchen window.";
  const b = "Each time you water, turn the pot a quarter turn.";
  const text = a + " Here’s why.\n\n" + b + " Look again.";
  const cards = splitScript(text);
  expect(cards.map((c) => c.headline)).toEqual([a, b]);
  expect(cards.map((c) => c.narration).join("\n\n")).toBe(text);
  expect(
    compileSeries(scriptBoard("Basil", "9:16", cards)).episode.scenes.map(
      (s) => s.lines[0].text,
    ),
  ).toEqual(text.split("\n\n"));
});
it("illustrates the opening and holds both supplied tab shortcuts in one scene", () => {
  const cards = splitScript("Wrong tab?\nYou closed the tab you needed.\n\nReopen it\nOn a Mac, press Command, Shift and T. On Windows, press Control, Shift and T.\n\nTry it twice\nPress it again.");
  const board = scriptBoard("Tabs", "9:16", cards);
  const episode = compileSeries(board).episode;
  expect(episode.scenes[0]!.compose!.elements[0]).toMatchObject({ illustration: { subject: "tab-close" } });
  expect(episode.scenes[1]!.compose!.elements[0]).toMatchObject({
    recipe: "versus",
    left: { title: "Cmd + Shift + T", sub: "Mac" },
    right: { title: "Ctrl + Shift + T", sub: "Windows" },
  });
  expect(episode.scenes.map((scene) => scene.lines[0]!.text)).toEqual(cards.map((card) => card.narration));
  expect(episode.scenes[2]!.compose!.elements[0]).toMatchObject({
    recipe: "title-card", title: "Try it twice",
  });
  expect(suggestedVisual("API", "API stands for Application Programming Interface.", 1)
    .compose.elements[0]).toMatchObject({
    recipe: "definition", term: "API", meaning: "Application Programming Interface.",
  });
  expect(suggestedVisual("A shortcut", "Control your time", 1).label).not.toContain("Ctrl +");
  expect(suggestedVisual("Try this", "Open → Select → Save", 1).label).toBe("Step by step");
  cards[1]!.plain = true;
  const plain = compileSeries(scriptBoard("Tips", "1:1", cards));
  expect(plain.episode.scenes[1]!.compose!.elements[0]).toMatchObject({ recipe: "title-card", title: "Reopen it" });
});

it("uses the surrounding topic only for related language and avoids keyword collisions", () => {
  const cards = splitScript("Find a word fast\nIn the browser press Command F.\n\nSkip to the next match\nType the word, then press Enter to jump between matches.");
  const scenes = compileSeries(scriptBoard("Find", "9:16", cards)).episode.scenes;
  expect(scenes[0]!.compose!.elements[0]).toMatchObject({ title: "Cmd + F" });
  expect(scenes[1]!.compose!.elements[0]).toMatchObject({ illustration: { subject: "page-match" } });
  expect(suggestedVisual("Find a word fast", "Search the browser page.", 0).label).toBe("page search");
  for (const phrase of ["A perfect match", "Read the score", "Five stars", "Pitch the idea", "Table for two"]) {
    expect(suggestedVisual(phrase, phrase, 1).label).toBe("Headline");
  }
  expect(suggestedVisual("Final score", "What a match!", 1, "", "Tennis finals").label).toBe("Illustrated · sports");
  expect(suggestedVisual("Final score", "What a match!", 1, "", "Tennis app").label).toBe("Headline");
});

it("points to the address bar, preserves literal shortcuts and illustrates typing", () => {
  const cards = splitScript("Skip the mouse\nJump to the address bar.\n\nSelect the address bar\nOn a Mac, press Command L. On Windows, press Control L.\n\nType and go\nThe whole address is selected. Type a new one and press Enter.");
  const scenes = compileSeries(scriptBoard("Address bar", "9:16", cards)).episode.scenes;
  expect(scenes.map((s) => s.compose?.elements[0])).toMatchObject([
    { illustration: { subject: "address-bar" } },
    { left: { title: "Cmd + L" }, right: { title: "Ctrl + L" } },
    { illustration: { subject: "address-entry" } },
  ]);
  expect(scenes[2]?.compose?.set?.type).toBe("night");
  expect(suggestedVisual("Mail", "Enter the postal address.", 0).label).toBe("Headline");
  cards[2]!.plain = true;
  expect(scriptBoard("Manual", "9:16", cards).scenes[2]?.staging.compose.elements[0]).not.toHaveProperty("illustration");
});

it("respects Unicode, explicit headings and editable fallbacks", () => {
  const script =
    "🌱 Bright leaves!\n\nA headline\nNarration stays intact.\n\n" +
    "🌿".repeat(33) +
    "\n\nTurn the";
  const cards = splitScript(script);
  expect(cards.map((c) => c.headline)).toEqual([
    "🌱 Bright leaves!",
    "A headline",
    "Scene 3",
    "Scene 4",
  ]);
  expect(cards).toEqual(splitScript(script));
});
