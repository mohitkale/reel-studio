import { z } from "zod";

export const ATLAS_CREDIT = {
  layer: "basemap",
  sourceId: "natural-earth-5.1.2",
  title: "Natural Earth 1:50m · countries and populated places",
  revision: "5.1.2",
  date: "2022-05-13",
  author: "Natural Earth",
  attribution: "Natural Earth 5.1.2",
  rights: "Public domain",
  kind: "cartographic",
  sha256: "f04597c3f47bb8113424a99aab69507ebfe07cb8c81ef6628ed49e48ae434406",
  placesSha256:
    "ba44e5315f94c06604c04bbb6da8308549704a16663c689bf467324883479035",
} as const;

export const contentHash = z
  .string()
  .regex(/^[a-f0-9]{64}$/)
  .describe("SHA-256 digest of the local source, lowercase hex.");
export const sourceKey = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9_.:-]{0,159}$/i)
  .describe("Stable public evidence identifier.");
export const layerSource = z.strictObject({
  layer: z
    .enum(["route", "data", "boundary", "imagery", "labels"])
    .describe("Layer this evidence supports."),
  sourceId: sourceKey,
  revision: sourceKey.describe("Pinned revision or publication date."),
  kind: z
    .enum(["measured", "reconstructed", "illustrative", "unknown"])
    .describe("Evidence behind the layer."),
  sha256: contentHash
    .optional()
    .describe("Pinned digest for file-backed data."),
});
export type LayerSource = z.infer<typeof layerSource>;
export interface MapCredit {
  scene: string;
  layer: string;
  sourceId: string;
  kind: string;
  title: string;
  revision: string;
  author?: string;
  attribution?: string;
  rights?: string;
  sha256?: string;
  date?: string;
  url?: string;
}
