import { expect, it } from "vitest";
import fixture from "../../examples/series/review/toast-timing.json";
import { episodeSchema } from "./schema";
import { productionFindings, reviewPatch } from "./production-review";
function sample() {
  const ep = episodeSchema.parse(fixture);
  const first = ep.scenes[0]!;
  first.lead = 0.5;
  first.lines = [{ text: "Ready?" }];
  const second = structuredClone(first),
    third = structuredClone(first);
  ep.scenes = [
    first,
    { ...second, id: "s02", slug: "reply" },
    { ...third, id: "s03", slug: "finish" },
  ];
  return ep;
}
it("returns measured, path-addressable episode and season evidence and retains intentional exceptions", () => {
  const ep = sample();
  const a = ep.scenes[0]!,
    b = ep.scenes[1]!,
    c = ep.scenes[2]!;
  a.lead = 3;
  a.lines[0]!.text = "Extraordinarilylongcaptionwords".repeat(3);
  const skit = a.compose!.elements.find((e) => e.type === "skit")!;
  skit.cast[0]!.scale = 0.2;
  b.compose!.elements = [];
  const state = { props: [], relationships: [] };
  a.continuity = { before: state, after: state };
  b.continuity = {
    before: { props: [{ owner: "kit", item: "coffee" }], relationships: [] },
    after: state,
  };
  c.evidence = { kind: "evidence", claims: [] };
  for (const s of ep.scenes) s.direction!.held = false;
  const context = { previous: [ep, ep], resolution: { s02: 0.2 } };
  const findings = productionFindings(ep, context);
  expect(new Set(findings.map((x) => x.rule)).size).toBe(9);
  for (const f of findings) {
    expect(f.path).toMatch(/^\/scenes\//);
    expect(f.end).toBeGreaterThan(f.start);
    expect(f.severity).toBe("warning");
  }
  expect(reviewPatch(findings)).toEqual([
    { op: "replace", path: "/scenes/0/lead", from: 3, value: 2 },
  ]);
  const overrides = findings.map(({ scene, rule }) => ({
    scene,
    rule,
    reason: "Intentional storyboard choice",
  }));
  const intentional = productionFindings(ep, { ...context, overrides });
  expect(intentional.every((f) => f.severity === "overridden")).toBe(true);
  expect(reviewPatch(intentional)).toEqual([]);
});
it("accepts varied shots, original framing, short readable lines and a deliberate hold", () => {
  const ep = sample();
  ep.scenes.forEach((s, i) => {
    s.direction!.shot = (["wide", "reaction", "medium"] as const)[i]!;
  });
  ep.scenes[0]!.lead = 3;
  ep.scenes[0]!.hold = 6;
  expect(
    productionFindings(ep, { resolution: { s02: 2 }, previous: [ep] }),
  ).toEqual([]);
  for (const s of ep.scenes) s.format = "sting";
  expect(productionFindings(ep, { previous: [ep, ep] })).toEqual([]);
});

it("targets a repeated body layout, ignoring channel openers, closing marks and locked scenes", () => {
  const episode = sample();
  const [opener, body, close] = episode.scenes;
  opener.slug = "starter-food";
  close.slug = "close";
  body.slug = "step-1";
  body.direction!.shot = "wide";
  body.direction!.zoom = 1;
  const prior = structuredClone(episode);
  prior.scenes[0].direction!.shot = "medium";
  const season = [prior, structuredClone(episode)];
  const finding = () =>
    productionFindings(episode, { previous: season }).filter((f) =>
      f.rule.endsWith("-framing"),
    );
  expect(finding()).toMatchObject([
    {
      rule: "season-framing",
      scene: "s02",
      suggestion: expect.stringMatching(/step-1.*tightest/),
    },
  ]);
  expect(
    productionFindings(episode, {
      previous: season,
      lockedScenes: ["step-1"],
    }).some((f) => f.rule.endsWith("-framing")),
  ).toBe(false);
  body.direction!.shot = "detail";
  body.direction!.zoom = 1.14;
  expect(finding()).toEqual([]);
});
