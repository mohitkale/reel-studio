// @vitest-environment node
import { expect, it } from "vitest";
import short from "../../examples/series/cuts/shelf-short.json";
import square from "../../examples/series/cuts/shelf-square.json";
import spanish from "../../examples/series/cuts/shelf-spanish.json";
import { makeSeriesCut } from "./series-cut";
import { compileSeries } from "@/series/compile";
import { voiceEpisode } from "@/series/voice";
it("keeps the hook and conclusion, rejects a stale master and leaves it intact after abort", () => {
  const original = JSON.stringify(short.master);
  expect(makeSeriesCut(short).provenance.removed).toEqual([
    "example",
    "detail",
  ]);
  expect(makeSeriesCut(square).episode.episode.aspect).toBe("1:1");
  expect(() =>
    makeSeriesCut({ ...short, scenes: ["example", "conclusion"] }),
  ).toThrow(/hook/);
  expect(() =>
    makeSeriesCut({ ...short, sourceRevision: "0".repeat(64) }),
  ).toThrow(/revision/);
  expect(() => makeSeriesCut(short, AbortSignal.abort())).toThrow();
  expect(JSON.stringify(short.master)).toBe(original);
});
it("remaps anchors, preserves the original claims and credits and passes frozen Spanish phonemes directly to the local synth", async () => {
  const master = compileSeries(spanish.master).episode;
  const cut = makeSeriesCut(spanish);
  expect(cut.warnings).toEqual([]);
  expect(cut.provenance.remapped).toBe(2);
  expect(cut.episode.scenes.map((s) => s.evidence)).toEqual([
    master.scenes[0]!.evidence,
    master.scenes.at(-1)!.evidence,
  ]);
  expect(cut.diff.lines).toHaveLength(2);
  const calls: string[] = [];
  await voiceEpisode(cut.episode, async (text) => {
    calls.push(text);
    return new Float32Array(2400);
  });
  expect([...new Set(calls)]).toEqual(
    spanish.translation.lines.map((l) => l.ipa),
  );
});
it("reports unavailable voices, long captions and platform duration and guards units", () => {
  const bad = structuredClone(spanish);
  bad.translation.voiceId = "ef_missing";
  bad.translation.lines[0]!.text = "Texto largo. ".repeat(10);
  bad.master.scenes[0]!.narration = "Keep 2 kg.";
  expect(() => makeSeriesCut(bad)).toThrow(/numbers and units/);
  bad.translation.lines[0]!.text += "2 kg.";
  const e = compileSeries(bad.master).episode;
  e.scenes[0]!.hold = 190;
  const result = makeSeriesCut({ ...bad, master: e });
  expect(result.warnings.join(" ")).toMatch(
    /long translated caption.*Missing local voice.*duration exceeds/,
  );
});
