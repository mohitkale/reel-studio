// @vitest-environment node
import { expect, it } from "vitest";
import { artManifestSchema, searchArt } from "@/series/art";
import { checkBundledArt, readArtManifest } from "./series-art";
it("verifies unique packaged pixels, rights, references and collection coverage", async () => {
  const result = await checkBundledArt();
  expect(result).toMatchObject({
    counts: { prop: 22, background: 5, treatment: 3 },
    unique: 30,
    missing: [],
  });
  const { assets } = await readArtManifest();
  const asset = assets[0]!;
  for (const change of [
    { license: "" },
    { attribution: " " },
    { preview: "/series-art/missing.png" },
  ])
    expect(
      artManifestSchema.safeParse({
        version: 1,
        assets: [{ ...asset, ...change }],
      }).success,
    ).toBe(false);
  expect(
    artManifestSchema.safeParse({ version: 1, assets: [asset, asset] }).success,
  ).toBe(false);
  expect(
    searchArt(assets, { term: "bank", role: "prop" }).map((a) => a.id),
  ).toEqual(["prop-bank", "prop-safe"]);
  expect(
    searchArt(assets, { term: "bank", role: "background" }).map((a) => a.id),
  ).toEqual(["background-office"]);
  expect(searchArt(assets, { term: "bank", license: "unknown" })).toEqual([]);
});
