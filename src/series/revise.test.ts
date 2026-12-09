import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  applySeriesPatch,
  readSeriesPatch,
  seriesRevisePrompt,
  seriesRevision,
  SeriesPatchError,
} from "./revise";
import { checkSeriesEpisode } from "@/library/series-episodes";

type Ep = {
  voice: { speed?: number };
  scenes: Array<{
    id: string;
    lines: Array<{ text: string }>;
    compose: { elements: Array<{ title?: string }> };
  }>;
};
const example = (): Ep =>
  JSON.parse(
    readFileSync(path.join("examples", "series", "topn-demo.json"), "utf8"),
  ) as Ep;

describe("revise a series episode in place (M10.3)", () => {
  it("applies JSON Patch with @scene paths and leaves the input alone", () => {
    const ep = example();
    const before = JSON.stringify(ep);
    const out = applySeriesPatch(ep, [
      {
        op: "test",
        path: "/scenes/@s02/lines/0/text",
        value: "Number two. The cheetah.",
      },
      {
        op: "replace",
        path: "/scenes/@s02/compose/elements/0/title",
        value: "Cheetah!",
      },
      {
        op: "add",
        path: "/scenes/@s03/lines/-",
        value: { text: "It dives at 390 km/h." },
      },
      { op: "remove", path: "/scenes/@s04" },
    ]) as Ep;
    expect(JSON.stringify(ep)).toBe(before);
    expect(out.scenes.map((s) => s.id)).toEqual(["s01", "s02", "s03"]);
    expect(out.scenes[1]!.compose.elements[0]!.title).toBe("Cheetah!");
    expect(out.scenes[2]!.lines.at(-1)!.text).toBe("It dives at 390 km/h.");
    expect(checkSeriesEpisode(out).ok).toBe(true);
  });

  it("names the failing operation and keeps a patch inside its scope", () => {
    const ep = example();
    expect(() =>
      applySeriesPatch(ep, [
        { op: "replace", path: "/scenes/@nope/id", value: "x" },
      ]),
    ).toThrow(/Operation 0: no scene "nope"/);
    expect(() =>
      applySeriesPatch(ep, [
        { op: "replace", path: "/scenes/@s01/lines/0/text", value: "ok" },
        { op: "test", path: "/scenes/@s01/lines/0/text", value: "not it" },
      ]),
    ).toThrow(SeriesPatchError);
    expect(() =>
      applySeriesPatch(ep, [
        { op: "replace", path: "/scenes/@s01/lines/9/text", value: "x" },
      ]),
    ).toThrow(/does not exist/);
    // a scope keeps the patch to those scenes: not other scenes, not the episode
    expect(() =>
      applySeriesPatch(
        ep,
        [{ op: "replace", path: "/scenes/@s02/lines/0/text", value: "x" }],
        ["s01"],
      ),
    ).toThrow(/outside the scenes in scope \(s01\)/);
    expect(() =>
      applySeriesPatch(
        ep,
        [{ op: "replace", path: "/voice/speed", value: 1.2 }],
        ["s01"],
      ),
    ).toThrow(/outside/);
    expect(() =>
      applySeriesPatch(ep, [{ op: "remove", path: "/scenes/@s01" }], ["s01"]),
    ).toThrow(/outside/);
    const moved = applySeriesPatch(
      ep,
      [
        {
          op: "move",
          from: "/scenes/@s01/lines/0",
          path: "/scenes/@s01/lines/-",
        },
      ],
      ["s01"],
    ) as Ep;
    expect(moved.scenes[0]!.lines.at(-1)!.text).toBe(
      ep.scenes[0]!.lines[0]!.text,
    );
  });

  it("says which scenes keep their voice and preview and which are voiced again", () => {
    const ep = example();
    const out = applySeriesPatch(ep, [
      {
        op: "replace",
        path: "/scenes/@s01/compose/elements/0/title",
        value: "Pronghorn!",
      },
      {
        op: "replace",
        path: "/scenes/@s02/lines/0/text",
        value: "Number two: the cheetah.",
      },
      { op: "copy", from: "/scenes/@s04", path: "/scenes/-" },
      { op: "replace", path: "/scenes/4/id", value: "s05" },
      { op: "remove", path: "/scenes/@s03" },
    ]);
    expect(seriesRevision(ep, out)).toEqual({
      unchanged: ["s04"],
      visual: ["s01"],
      revoiced: ["s02"],
      added: ["s05"],
      removed: ["s03"],
      episode: [],
    });
    // the voice is episode-wide: every scene is voiced again
    const slower = applySeriesPatch(ep, [
      { op: "add", path: "/voice/speed", value: 0.9 },
    ]);
    const r = seriesRevision(ep, slower);
    expect(r.episode).toEqual(["voice"]);
    expect(r.unchanged).toEqual([]);
    expect(r.revoiced).toEqual(["s01", "s02", "s03", "s04"]);
  });

  it("writes a prompt scoped to scenes and reads a patch out of a reply", () => {
    const ep = example();
    const prompt = seriesRevisePrompt(ep, "Make the cheetah line punchier", [
      "s02",
    ]);
    expect(prompt).toContain("Instructions: Make the cheetah line punchier");
    expect(prompt).toContain("Change only these scenes (s02)");
    expect(prompt).toContain('"id": "s02"');
    expect(prompt).not.toContain('"id": "s01"');
    expect(seriesRevisePrompt(ep, "Shorter")).toContain('"id": "s04"');
    const reply =
      'Here you go:\n```json\n[{ "op": "replace", "path": "/scenes/@s02/lines/0/text", "value": "Two: cheetah!" }]\n```';
    expect(readSeriesPatch(reply)).toEqual([
      {
        op: "replace",
        path: "/scenes/@s02/lines/0/text",
        value: "Two: cheetah!",
      },
    ]);
    expect(readSeriesPatch("no patch here")).toBeNull();
    expect(readSeriesPatch('[{ "op": "frob", "path": "/x" }]')).toBeNull();
  });
});
