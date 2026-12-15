import { expect, it } from "vitest";
import fixture from "../../examples/series/growth/lost-phone.json";
import { compileSeries } from "./compile";
import { episodeSchema } from "./schema";
import { defaultSkit, skitBoard } from "./skit";
const withEdit = (edit: object) => {
  const b = structuredClone(fixture);
  Object.assign(b.scenes[0].staging.reaction!, edit);
  return b;
};
it("expands a word reaction for either actor and keeps a legacy episode editable", () => {
  const legacy = compileSeries(skitBoard("Old", "16:9", defaultSkit)).episode;
  expect(episodeSchema.parse(JSON.parse(JSON.stringify(legacy)))).toEqual(
    legacy,
  );
  for (const actor of ["kit", "mina"]) {
    const a = compileSeries(withEdit({ actor }));
    expect(a).toEqual(compileSeries(withEdit({ actor })));
    expect(a.reactions?.[0]).toMatchObject({
      actor,
      cues: [
        expect.objectContaining({ who: actor }),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      ],
    });
    expect(a.episode.scenes[0].sfx[0]).toMatchObject({
      line: 0,
      word: "phone",
    });
  }
});
it.each([
  [{ actor: "missing" }, "actor"],
  [{ version: 2 }, "version"],
  [{ anchor: { line: 0, word: "lostx" } }, "anchor/word"],
  [{ anchor: { line: 9 } }, "anchor/line"],
  [{ duration: 99 }, "duration"],
  [{ audio: "https://invalid.example" }, "audio"],
  [{ script: "alert(1)" }, ""],
])("rejects %j at the source path", (edit, path) => {
  expect(() => compileSeries(withEdit(edit as object))).toThrow(
    "/scenes/0/staging/reaction" + (path ? "/" + path : ""),
  );
});
it("rejects conflicting manual actions", () => {
  const b = structuredClone(fixture);
  Object.assign(b.scenes[0].staging, {
    compose: {
      elements: [
        {
          type: "skit",
          cast: [{ id: "kit" }, { id: "mina" }],
          actions: [{ at: 0, type: "hug", who: "kit", with: "mina" }],
        },
      ],
    },
  });
  expect(() => compileSeries(b)).toThrow(/manual action/);
});
