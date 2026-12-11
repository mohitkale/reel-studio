import { it, expect } from "vitest";
import { compileSeries } from "./compile";
import { productionFindings, reviewPatch } from "./production-review";
import { defaultSkit, skitBoard } from "./skit";
it("identifies a side swap without automatically changing intentional blocking", () => {
  const board = skitBoard("Check", "9:16", defaultSkit);
  const good = compileSeries(board).episode;
  expect(
    productionFindings(good).filter((f) => f.rule === "stage-order"),
  ).toHaveLength(0);
  delete board.scenes[2].staging.continuity;
  const episode = compileSeries(board).episode;
  const swap = productionFindings(episode).find(
    (f) => f.rule === "stage-order",
  )!;
  expect(swap.scene).toBe("s03");
  expect(reviewPatch([swap])).toEqual([]);
  expect(
    productionFindings(episode, {
      overrides: [
        { rule: "stage-order", scene: "s03", reason: "Reverse shot" },
      ],
    }).find((f) => f.rule === "stage-order")?.severity,
  ).toBe("overridden");
});
