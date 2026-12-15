// @vitest-environment node
import { it, expect, vi } from "vitest";
import { mkdtemp, rm, readdir } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { runSeriesCompile } from "./series-compile";
import { variationSpec, variationPlan, expand } from "./series-variations";
import storyboard from "../../examples/series/growth/promo-solution.json";
import single from "../../examples/series/growth/variations.json";
it("plans a stable grid and bounded single factor tests without copies", async ({
  onTestFinished,
}) => {
  const dir = await mkdtemp(path.join(tmpdir(), "plan-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  onTestFinished(async () => {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });
  const saved = await runSeriesCompile({ storyboard });
  if (!("id" in saved)) throw Error();
  const { id } = saved;
  const spec = variationSpec.parse({
    version: 1,
    limit: 6,
    mode: "grid",
    axes: { aspect: ["16:9", "9:16", "1:1"], opening: ["First", "Second"] },
  });
  expect(() => expand(spec, 5)).toThrow(/limit/);
  expect(() => expand({ ...spec, rows: [] })).toThrow(/alone/);
  const run = async () => (await variationPlan(id, spec)).report;
  const first = await run();
  expect(first.issues).toEqual([]);
  expect(first.rows).toHaveLength(6);
  spec.axes!.aspect!.reverse();
  const ids = async () => (await run()).rows.map((r) => r.variant).sort();
  expect(await ids()).toEqual(first.rows.map((r) => r.variant).sort());
  spec.axes!.aspect![1] = "1:1";
  expect((await run()).issues.join()).toMatch(/Duplicate/);
  const test = (await variationPlan(id, variationSpec.parse(single))).report;
  expect(test.issues).toEqual([]);
  expect(test.rows.map((r) => r.diff.length)).toEqual([0, 1, 1]);
  expect(await readdir(path.join(dir, "media/series"))).toEqual([id]);
  await expect(variationPlan(id, spec, "b".repeat(64))).rejects.toThrow(
    /changed/,
  );
}, 30000);
