import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { importCharacter, inspectCharacter } from "./series-character";
import moss from "../../examples/series/characters/moss.json";
import flat from "../../examples/series/characters/flat-badge.json";
import builtin from "../../examples/series/characters/builtin.json";
const source = (content: string) => ({
  ...moss,
  source: { format: "svg", content },
});
it("normalizes layered, flat, PNG and built-in characters and checks portable identities", async () => {
  for (const input of [
    moss,
    flat,
    builtin,
    {
      ...flat,
      source: {
        format: "png",
        content: readFileSync("public/series-art/prop-globe.png").toString(
          "base64",
        ),
      },
    },
  ]) {
    const first = await importCharacter(input);
    expect(await importCharacter(input)).toEqual(first);
    expect(
      await inspectCharacter(JSON.parse(JSON.stringify(first.bundle))),
    ).toEqual(first);
    expect(JSON.stringify(first)).not.toMatch(/<svg|file:\/\/|\.svg/);
    if (input === moss)
      expect(first.actions).toEqual(
        expect.arrayContaining(["wave", "speak", "blink", "walk"]),
      );
    if (input === flat) expect(first.actions).toEqual(["hold", "move"]);
    const bad = structuredClone(first.bundle);
    bad.layers[0]!.png = builtin.name;
    await expect(inspectCharacter(bad)).rejects.toThrow();
  }
});
it.each([
  "<script/>",
  "<g onclick='unused'/>",
  "<foreignObject/>",
  "<image href='outside.png'/>",
  "<use href='#loop'/>",
  "<g style='color:red'/>",
  "<rect fill='url(#paint)'/>",
  "<rect x='999999999'/>",
  "<g>".repeat(10) + "</g>".repeat(10),
  "<circle/>".repeat(129),
])("rejects unsupported content before rasterization", async (element) => {
  await expect(
    importCharacter(source('<svg viewBox="0 0 128 128">' + element + "</svg>")),
  ).rejects.toThrow();
});
it("rejects document types, file references and incorrect binary formats", async () => {
  await expect(
    importCharacter(
      source('<!DOCTYPE svg><svg viewBox="0 0 128 128"><rect/></svg>'),
    ),
  ).rejects.toThrow();
  await expect(
    importCharacter({
      ...moss,
      source: { format: "png", path: "../example.png" },
    }),
  ).rejects.toThrow();
  await expect(
    importCharacter({
      ...moss,
      source: {
        format: "png",
        content: Buffer.from("plain text instead of a PNG").toString("base64"),
      },
    }),
  ).rejects.toThrow();
});
