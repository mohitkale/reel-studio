import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { compileSeries } from "./compile";
import { performancePacks } from "./performance-packs";
for (const pack of performancePacks)
  it(pack.name + " has three complete, replayable starters", () => {
    const titles = new Set();
    for (const { id } of pack.examples) {
      const board = JSON.parse(
        readFileSync("examples/series/storyboards/" + id + ".json", "utf8"),
      );
      const compiled = compileSeries(board).episode;
      titles.add(board.title);
      expect(compiled).toEqual(compileSeries(board).episode);
      const silent = pack.compiler?.performance === "silent";
      expect(compiled.scenes.every((s) => s.lines.length === 0)).toBe(silent);
      const alt = compileSeries({
        ...board,
        format: "1:1",
        voice: { enabled: true },
        pack: { ...board.pack, id: "home-sitcom", motion: "reduced" },
      }).episode;
      expect(alt.scenes.at(-1)!.lines[0]!.text).toBe(
        board.scenes.at(-1).narration,
      );
      expect(alt.scenes.every((s) => s.direction?.reducedMotion)).toBe(true);
    }
    expect(titles.size).toBe(3);
  });
