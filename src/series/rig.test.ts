import { expect, it } from "vitest";
import story from "../../examples/series/storyboards/garden-rig.json";
import flat from "../../examples/series/characters/flat-badge.json";
import { compileSeries } from "./compile";
import { mappedRig, rigCapabilities } from "./rig";
import { importCharacter } from "@/library/series-character";
it("maps two original figures to six actions and replays their pinned timelines", () => {
  const ep = compileSeries(story).episode;
  expect(ep.cast!.map((c) => c.rig!.character)).toEqual(
    story.pack.characters.map((c) => c.id),
  );
  expect(
    ep.scenes.flatMap((s) =>
      s
        .compose!.elements.filter((e) => e.type === "skit")
        .flatMap((e) => e.rigActions!.map((c) => c.action)),
    ),
  ).toEqual(
    story.scenes.flatMap((s) => s.staging.rigActions.map((c) => c.action)),
  );
  expect(compileSeries(JSON.parse(JSON.stringify(ep))).episode).toEqual(
    JSON.parse(JSON.stringify(ep)),
  );
});
it("reports missing pivots, cyclic parents and incompatible actions with paths", () => {
  const board = structuredClone(story);
  Object.assign(board.pack.cast[0]!.rig.parts[0]!, {
    parent: board.pack.cast[0]!.rig.parts[0]!.layer,
  });
  expect(() => compileSeries(board)).toThrow("/pack/cast/0/rig/parts/0/parent");
  const missing = structuredClone(story);
  Reflect.deleteProperty(missing.pack.cast[0]!.rig.parts[0]!, "pivot");
  expect(() => compileSeries(missing)).toThrow(
    "/pack/cast/0/rig/parts/0/pivot",
  );
  const noArm = structuredClone(story);
  noArm.pack.cast[0]!.rig.parts = noArm.pack.cast[0]!.rig.parts.filter(
    (p) => p.role !== "arm",
  );
  expect(() => compileSeries(noArm)).toThrow("rigActions/0/action");
});
it("flat graphics keep cutout actions only", async () => {
  const b = (await importCharacter(flat)).bundle;
  expect(rigCapabilities(mappedRig(b))).toEqual(["hold", "move"]);
});
