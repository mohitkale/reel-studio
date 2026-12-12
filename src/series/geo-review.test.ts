// @vitest-environment node
import { expect, it } from "vitest";
import ink from "../../examples/series/geo/ink-channel.json";
import weather from "../../examples/series/geo/weather-flow.json";
import checksum from "../../examples/series/storyboards/checksum.json";
import { compileSeries } from "./compile";
import { seriesBibliography, publicCitations } from "./evidence";
import { geoReview } from "./geo-review";
import { productionFindings } from "./production-review";

const pin = "/scenes/0/compose/elements/0/map/sources/0/";
const survey = "/scenes/0/compose/elements/0/history/frames/1/";

it.each([
  { strict: true, level: "blocker" },
  { strict: false, level: "warning" },
])(
  "tracks removal, replacement and restoration of a data source with strict=$strict",
  ({ strict, level }) => {
    const input = structuredClone(weather);
    input.pack.evidence.strict = strict;
    const camera = [{ kind: "pan", at: 1, dur: 1, center: [178, -16] }];
    Object.assign(input.scenes[0]!.staging.map, { camera });
    const { episode } = compileSeries(input);
    const original = structuredClone(episode);
    const before = geoReview(episode);
    expect(before.filter((f) => f.level === "blocker")).toEqual([]);
    const sources = episode.evidence!.sources;
    const source = sources.shift()!;
    expect(geoReview(episode)).toContainEqual(
      expect.objectContaining({
        scene: "weather",
        level,
        path: pin + "sourceId",
        description: expect.stringMatching(/workshop/i),
      }),
    );
    expect(productionFindings(episode)).toContainEqual(
      expect.objectContaining({
        rule: "source-gap",
        scene: episode.scenes[0]!.id,
        path: pin + "sourceId",
      }),
    );
    sources.unshift({ ...source, revision: "demo-2", sha256: "0".repeat(64) });
    for (const field of ["revision", "sha256"]) {
      expect(geoReview(episode)).toContainEqual(
        expect.objectContaining({
          scene: "weather",
          level,
          path: pin + field,
        }),
      );
    }
    sources[0] = source;
    expect(geoReview(episode)).toEqual(before);
    expect(
      productionFindings(episode).filter((f) => f.rule === "source-gap"),
    ).toEqual([]);
    expect(episode.scenes[0]!.compose!.elements[0]).toMatchObject({
      map: { camera },
    });
    expect(episode.scenes).toEqual(original.scenes);
  },
);

it("accepts a replacement data source only once both references agree", () => {
  const { episode } = compileSeries(weather);
  const source = episode.evidence!.sources[0]!;
  const el = episode.scenes[0]!.compose!.elements[0]!;
  if (el.type !== "recipe" || el.recipe !== "vector-map")
    throw new Error("Expected a map");
  source.id = "new-weather-log";
  el.map.sources![0]!.sourceId = source.id;
  expect(geoReview(episode)).toContainEqual(
    expect.objectContaining({
      path: "/scenes/0/compose/elements/0/map/data/sourceId",
      level: "blocker",
    }),
  );
  el.map.data!.sourceId = source.id;
  const reopened = compileSeries(JSON.parse(JSON.stringify(episode))).episode;
  expect(geoReview(reopened).some((f) => f.level === "blocker")).toBe(false);
  expect(seriesBibliography(reopened).mapCredits).toContainEqual(
    expect.objectContaining({
      layer: "data",
      sourceId: source.id,
      sha256: source.sha256,
    }),
  );
});

it("carries historical rights, attribution and uncertainty into credits and warns about absent rights", () => {
  const { episode } = compileSeries(ink);
  const source = episode.evidence!.sources[0]!;
  const credits = seriesBibliography(episode).historyCredits!;
  expect(credits[2]).toMatchObject({
    year: 1830,
    status: "disputed",
    sourceId: "Ink",
    excerptId: "Wharf",
    rights: source.rights,
    attribution: source.attribution,
  });
  const rows = geoReview(episode);
  expect(rows.some((f) => /disputed/i.test(f.description))).toBe(true);
  expect(rows.some((f) => /unavailable/i.test(f.description))).toBe(true);
  delete source.rights;
  const incomplete = geoReview(episode);
  expect(incomplete).toContainEqual(
    expect.objectContaining({
      level: "warning",
      description: expect.stringMatching(/rights/i),
    }),
  );
  expect(incomplete.some((f) => f.level === "blocker")).toBe(false);
});

it.each([true, false])(
  "requires the excerpt even for a missing survey when strict=%s",
  (strict) => {
    const { episode } = compileSeries(ink);
    episode.evidence!.strict = strict;
    const excerpts = episode.evidence!.sources[0]!.excerpts;
    const gap = excerpts.splice(1, 1)[0]!;
    expect(geoReview(episode)).toContainEqual(
      expect.objectContaining({
        scene: "territory",
        level: "blocker",
        path: survey + "excerptId",
      }),
    );
    expect(productionFindings(episode)).toContainEqual(
      expect.objectContaining({
        rule: "source-gap",
        path: survey + "excerptId",
      }),
    );
    excerpts.splice(1, 0, gap);
    expect(geoReview(episode).some((f) => f.level === "blocker")).toBe(false);
  },
);

it("does not request geography review for other projects", () => {
  expect(geoReview(compileSeries(checksum).episode)).toEqual([]);
});

it("keeps the repair path visible even if an editor clears a required pin", () => {
  const { episode } = compileSeries(weather);
  const el = episode.scenes[0]!.compose!.elements[0]!;
  if (el.type !== "recipe" || el.recipe !== "vector-map")
    throw new Error("Expected a vector map");
  Reflect.deleteProperty(el.map.sources![0]!, "sourceId");
  expect(geoReview(episode)).toContainEqual(
    expect.objectContaining({ path: pin + "sourceId", level: "blocker" }),
  );
});

it("publishes source references without conflict notes or private passages", () => {
  const { episode } = compileSeries(ink);
  const evidence = episode.evidence!;
  const source = evidence.sources[0]!;
  evidence.claims.push({
    id: "survey",
    text: "A disputed survey",
    references: [{ sourceId: source.id, excerptId: source.excerpts[0]!.id }],
  });
  episode.scenes[0]!.evidence = { kind: "evidence", claims: ["survey"] };
  evidence.conflicts.push({
    id: "mixed",
    description: "Private note from the archive",
    claimIds: [evidence.claims[0]!.id, "other"],
  });
  const book = seriesBibliography(episode);
  const shared = JSON.stringify(publicCitations(book));
  expect(JSON.stringify(book)).toContain("Private note");
  expect(shared).not.toContain("Private note");
  expect(shared).not.toContain(evidence.sources[0]!.excerpts[0]!.text);
  expect(shared).toContain(evidence.sources[0]!.title);
});
