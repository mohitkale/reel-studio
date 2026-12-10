// @vitest-environment node
import { readFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { it, expect } from "vitest";
import { compileSeries } from "./compile";
import { documentaryPacks } from "./documentary-packs";
import { seriesBibliography } from "./evidence";
import { resolveSeriesSlots } from "@/library/series-media-slots";
const read = (id: string) =>
  JSON.parse(
    readFileSync("examples/series/storyboards/" + id + ".json", "utf8"),
  );
it("preserves the source, names, coordinates and chronology of nine different stories across both styles", () => {
  const titles = new Set<string>();
  for (const pack of documentaryPacks)
    for (const ex of pack.examples) {
      const doc = read(ex.id);
      titles.add(doc.title);
      const variants = (["vintage", "editorial"] as const).map((style) => {
        const ep = compileSeries({
          ...doc,
          pack: { ...doc.pack, documentaryStyle: style },
        }).episode;
        const scene = ep.scenes[0]!.compose!.elements[0]!;
        if (!("history" in scene)) throw Error("Expected a dated sequence");
        expect(scene.history.style).toBe(style);
        const { style: appearance, ...history } = scene.history;
        expect(appearance).toBe(style);
        expect(ep.scenes[1]?.mediaSlot?.focus).toEqual([0.4, 0.55]);
        return {
          history,
          notes: seriesBibliography(ep),
          lines: ep.scenes.map((s) => s.lines),
        };
      });
      expect(variants[0]).toEqual(variants[1]);
      expect(variants[0]!.notes.historyCredits).toHaveLength(2);
    }
  expect(titles.size).toBe(9);
});
it("replaces the fallback object with a local still and preserves framing and attribution", () => {
  const root = mkdtempSync(path.join(tmpdir(), "docu-object-")),
    ep = compileSeries(read("archive-paper-trade")).episode;
  const without = resolveSeriesSlots(ep, root);
  expect(without.credits[0]?.fallback).toBe(true);
  mkdirSync(path.join(root, "media"));
  writeFileSync(
    path.join(root, "media/object-study.png"),
    readFileSync("public/series-art/prop-mail.png"),
  );
  const withStill = resolveSeriesSlots(ep, root);
  expect(withStill.credits[0]).toMatchObject({
    fallback: false,
    focus: [0.4, 0.55],
    credit: "Studio workshop · original still",
    fit: "cover",
  });
  expect(seriesBibliography(withStill.episode)).toEqual(
    seriesBibliography(without.episode),
  );
});
