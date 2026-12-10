import { expect, it } from "vitest";
import fixture from "../../examples/series/storyboards/courtyard-ledger.json";
import { compileSeries } from "./compile";
import { seriesBibliography, withSourceCards } from "./evidence";
import { applySeriesPatch } from "./revise";
import { episodeSchema } from "./schema";
it("retains source cards and first-use bibliography after editing and reordering a scene", () => {
  const e = compileSeries(fixture).episode;
  const revised = episodeSchema.parse(
    applySeriesPatch(e, [
      {
        op: "replace",
        path: "/scenes/@s02/lines/0/text",
        value: "A dozen benches appear in the survey.",
      },
      { op: "move", from: "/scenes/1", path: "/scenes/0" },
    ]),
  );
  const refs = seriesBibliography(revised);
  expect(refs.issues).toEqual([]);
  expect(refs.bibliography).toMatchObject([
    {
      scenes: ["note"],
      author: "Studio field team",
      date: "2026-01-09",
      excerpt: "The north courtyard contains 12 benches.",
    },
  ]);
  expect(
    withSourceCards(revised).scenes[0]?.compose?.elements[0],
  ).toMatchObject({
    recipe: "source-card",
    text: refs.bibliography[0]!.excerpt,
  });
});
it("distinguishes verification, conflicts, dangling IDs and illustration", () => {
  const e = compileSeries(fixture).episode;
  const data = e.evidence!;
  data.reviewedClaims = [];
  data.conflicts = [
    {
      id: "dispute",
      description: "Counts differ.",
      claimIds: ["bench-count", "other"],
    },
  ];
  e.scenes[1]!.evidence!.claims.push("missing");
  expect(episodeSchema.safeParse(e).success).toBe(false);
  data.strict = false;
  const report = seriesBibliography(e);
  expect(report.issues.map((i) => i.message).join(" ")).toMatch(
    /Unverified.*Conflicting.*Missing claim/,
  );
  data.sources[0]!.excerpts[0]!.kind = "provider_segment";
  expect(withSourceCards(e).scenes[1]!.compose?.elements[0]).toMatchObject({
    title: "Source unavailable",
  });
  e.scenes[1]!.evidence!.kind = "illustration";
  expect(seriesBibliography(e).bibliography).toEqual([]);
});
it("keeps local source paths out of cards and export", () => {
  const s = structuredClone(fixture);
  s.pack.evidence.sources[0]!.title = "/Users/creator/notes.txt";
  expect(() => compileSeries(s)).toThrow(/public label/);
});
