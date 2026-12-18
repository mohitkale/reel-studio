import { it, expect } from "vitest";
import { compileSeries } from "./compile";
import { productionFindings } from "./production-review";
import { restAngles } from "./stick-motion";
import { stickRisks } from "./stick-review";
import board from "../../examples/series/stickman-2/notebook.json";

it("addresses risky geometry and prop gestures without modifying the scene", () => {
  const episode = compileSeries(board).episode;
  const scene = episode.scenes[0],
    skit = scene.compose!.elements.find((e) => e.type === "skit")!;
  expect(stickRisks(episode, scene, skit, 4)).toEqual([]);
  skit.tracks = [
    {
      actor: "ana",
      walk: { at: 0, x: 1150, duration: 1 },
      reach: { at: 0, target: [10, 0], duration: 1 },
      keys: [{ ...restAngles, at: 50, ease: "hold", hF: 130, hB: 130 }],
    },
  ];
  skit.cast[0].hold = "phone";
  skit.cast[0].pose = "think";
  scene.compose!.camera = [{ zoom: 1, focus: [960, 700] }];
  const copy = structuredClone(episode);
  const findings = productionFindings(episode);
  for (const rule of [
    "foot-contact",
    "reach-limit",
    "set-collision",
    "caption-conflict",
    "key-time",
    "prop-face",
  ]) {
    expect(findings.find((f) => f.rule === rule)).toMatchObject({
      scene: "s01",
      suggestion: expect.any(String),
      path: expect.stringContaining("/scenes/0/compose/elements/0"),
    });
  }
  expect(episode).toEqual(copy);
});
it("warns on a long static scene but allows deliberate holds", () => {
  const ep = compileSeries(board).episode,
    s = ep.scenes[0],
    e = s.compose!.elements.find((e) => e.type === "skit")!;
  delete e.do;
  delete e.props;
  delete e.tracks;
  expect(stickRisks(ep, s, e, 8).map((x) => x.rule)).toContain("static-hold");
  s.hold = 8;
  expect(stickRisks(ep, s, e, 8)).toEqual([]);
});
