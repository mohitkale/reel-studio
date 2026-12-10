import { expect, it } from "vitest";
import city from "../../examples/series/storyboards/essay-courtyard.json";
import tech from "../../examples/series/storyboards/essay-cache.json";
import life from "../../examples/series/storyboards/essay-kettle.json";
import { compileSeries } from "./compile";
import { seriesBibliography } from "./evidence";
it.each([city, tech, life])(
  "preserves each source, quantity and unit across the two cuts of $title",
  (source) => {
    const short = compileSeries(source);
    const full = compileSeries({
      ...source,
      pack: { ...source.pack, essayCut: "chaptered" },
    });
    expect(short.defaults).toContain(
      "Omitted optional illustration field-sketch from the short cut.",
    );
    expect(
      full.episode.scenes.filter((s) => s.chapter).map((s) => s.chapter),
    ).toEqual(source.chapters.map((c) => c.title));
    const shortNotes = seriesBibliography(short.episode);
    expect(shortNotes).toEqual(seriesBibliography(full.episode));
    expect(shortNotes.issues).toEqual([]);
    expect(short.episode.scenes.map((s) => s.slug)).toEqual(
      full.episode.scenes
        .filter((s) => s.slug !== "field-sketch")
        .map((s) => s.slug),
    );
    expect(short.episode.scenes[1]!.compose).toEqual(
      full.episode.scenes[1]!.compose,
    );
    expect(
      new Set(
        short.episode.scenes.flatMap(
          (s) =>
            s.compose?.elements.map((e) =>
              e.type === "recipe" ? e.recipe : e.type,
            ) ?? [],
        ),
      ).size,
    ).toBeGreaterThanOrEqual(4);
  },
);
it("keeps locked optional scenes, rejects missing evidence and invalid chapter indices", () => {
  const b = structuredClone(city);
  Object.assign(b.scenes[3]!.staging, { locked: true });
  expect(compileSeries(b).episode.scenes.map((s) => s.slug)).toContain(
    "field-sketch",
  );
  expect(() =>
    compileSeries({ ...b, chapters: [{ title: "Later", startScene: 98 }] }),
  ).toThrow(/chapter start/);
  expect(() =>
    compileSeries({ ...b, pack: { ...b.pack, evidence: undefined } }),
  ).toThrow(/frozen claim/);
});
