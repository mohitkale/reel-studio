import { it, expect } from "vitest";
import example from "../../examples/series/growth/daybreak.json";
import invalid from "../../examples/series/growth/invalid-pack.json";
import { inspectFile, packFile, pin, type Pack } from "./community-pack";
const sample = packFile.parse(example).packs[0]!;
function pack(name: string): Pack {
  return { ...sample, id: "studio/" + name };
}
it("resolves two exact dependencies in a stable order and rejects cycles and collisions", () => {
  const a = pack("a"),
    b = pack("b"),
    c = pack("c");
  a.requires = [pin(b), pin(c)];
  const run = (...packs: Pack[]) => inspectFile({ version: 1, packs });
  expect(run(a, b, c).order).toEqual(run(c, a, b).order);
  expect(() => run(a, b)).toThrow(/Supply/);
  expect(() => run(a, a)).toThrow(/Duplicate/);
  c.requires = [pin(a)];
  expect(() => run(a, b, c)).toThrow(/cycle/);
  expect(() => inspectFile(invalid)).toThrow(/credit/);
  expect(() =>
    run({
      ...b,
      entries: [
        { ...b.entries[0]!, sha256: "0".repeat(64) },
        ...b.entries.slice(1),
      ],
    }),
  ).toThrow(/digest/);
  for (const author of [
    "../bad",
    "https://bad",
    "<script>",
    "file:///etc/passwd",
    "C:\\bad",
  ])
    expect(() => run({ ...b, author })).toThrow(/plain/);
});
