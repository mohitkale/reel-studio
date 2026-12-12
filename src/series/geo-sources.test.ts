// @vitest-environment node
import { createHash } from "node:crypto";
import { expect, it, vi } from "vitest";
import geo from "../../examples/series/storyboards/geo-story.json";
import pacific from "../../examples/series/storyboards/vector-atlas.json";
import { ATLAS_CREDIT } from "./atlas-credit";
import { compileSeries } from "./compile";
import { seriesBibliography, withSourceCards } from "./evidence";
import { formatComposition } from "./formats";

const text = "This synthetic log starts in Suva and ends in Apia.";
const sha256 = createHash("sha256").update(text).digest("hex");
const source = {
  id: "log",
  title: "Workshop log · synthetic",
  author: "Studio field team",
  publishedAt: "2026-01-09",
  revision: "v1",
  attribution: "Studio workshop",
  rights: "Original synthetic test fixture",
  sha256,
  excerpts: [{ id: "stops", text }],
};
const route = {
  layer: "route",
  sourceId: source.id,
  revision: source.revision,
  sha256,
  kind: "measured",
};

function board(strict = true) {
  const scene = geo.scenes[0]!;
  return {
    ...geo,
    pack: {
      ...geo.pack,
      evidence: {
        version: 1,
        strict,
        reviewedClaims: ["trip"],
        sources: [structuredClone(source)],
        claims: [
          {
            id: "trip",
            text,
            references: [{ sourceId: source.id, excerptId: "stops" }],
          },
        ],
      },
    },
    scenes: [
      {
        ...scene,
        narration: text,
        staging: {
          key: "crossing",
          evidence: { kind: "evidence", claims: ["trip"], card: true },
          map: { ...scene.staging.map, sources: [{ ...route }] },
        },
      },
    ],
  };
}

it("retains the reviewed route and its map beneath a citation after offline reopen", () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
    throw new Error("Offline");
  });
  try {
    const { episode, warnings } = compileSeries(board());
    expect(warnings).toEqual([]);
    const reopened = compileSeries(JSON.parse(JSON.stringify(episode))).episode;
    expect(reopened.evidence?.sources[0]).toMatchObject(source);
    const report = seriesBibliography(reopened);
    expect(report).toEqual(seriesBibliography(episode));
    expect(report.mapCredits).toContainEqual(
      expect.objectContaining({
        scene: "crossing",
        sourceId: "log",
        layer: "route",
        kind: "measured",
      }),
    );
    const credited = withSourceCards(reopened);
    const plan = formatComposition(
      credited.scenes[0]!,
      credited.episode.aspect,
    );
    expect(plan).toContain('"type":"geo-map"');
    expect(plan).toContain('"point":[178.44,-18.14]');
    expect(plan).toContain("measured · Studio workshop");
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});

it("credits the bundled geometry on every legacy vector map", () => {
  const { episode } = compileSeries(pacific);
  const report = seriesBibliography(episode);
  expect(report.mapCredits).toEqual(
    episode.scenes.map((scene) => ({ ...ATLAS_CREDIT, scene: scene.slug })),
  );
});

it.each(["illustrative", "reconstructed"])(
  "retains the %s treatment beside the source",
  (kind) => {
    const input = board();
    input.scenes[0]!.staging.map.sources[0]!.kind = kind;
    if (kind === "illustrative") {
      expect(() => compileSeries(input)).toThrow(/illustrative layer/);
      input.scenes[0]!.staging.evidence = {
        kind: "illustration",
        claims: [],
        card: false,
      };
    }
    const episode = withSourceCards(compileSeries(input).episode);
    expect(
      formatComposition(episode.scenes[0]!, episode.episode.aspect),
    ).toContain(kind + " · Studio workshop");
  },
);

it.each([
  { sourceId: "lost" },
  { revision: "v2" },
  { sha256: "a".repeat(64) },
  { kind: "unknown" },
])("blocks a strict factual route with unsupported evidence %o", (edit) => {
  const input = board();
  Object.assign(input.scenes[0]!.staging.map.sources[0]!, edit);
  expect(() => compileSeries(input)).toThrow(
    /source|route|layer|attribution|evidence/i,
  );
});

it("requires a reviewed claim linked to the same measured source", () => {
  const input = board();
  input.pack.evidence.reviewedClaims = [];
  expect(() => compileSeries(input)).toThrow(/Unverified claim/);
  input.pack.evidence.reviewedClaims = ["trip"];
  input.pack.evidence.sources.push({ ...source, id: "other" });
  input.pack.evidence.claims[0]!.references[0]!.sourceId = "other";
  expect(() => compileSeries(input)).toThrow(/claim|source|route|evidence/i);
});

it("rejects repeated layer pins even in draft mode", () => {
  const input = board(false);
  input.scenes[0]!.staging.map.sources.push({ ...route });
  expect(() => compileSeries(input)).toThrow(/layer|sources/i);
});

it("warns in draft mode when the source is gone or its credit is incomplete", () => {
  for (const edit of [
    { rights: undefined },
    { attribution: undefined },
    { author: undefined },
  ]) {
    const input = board(false);
    Object.assign(input.pack.evidence.sources[0]!, edit);
    expect(compileSeries(input).warnings.length).toBeGreaterThan(0);
  }
  const missing = board(false);
  missing.scenes[0]!.staging.map.sources[0]!.sourceId = "lost";
  expect(compileSeries(missing).warnings.length).toBeGreaterThan(0);
});
