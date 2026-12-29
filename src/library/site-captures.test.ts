import { expect, it, vi } from "vitest";
import { rememberSite, resolveSiteCapture } from "./site-captures";
import { siteStoryboard } from "@/series/site-promo";
import { compileSeries } from "@/series/compile";

const files = vi.hoisted(() => new Map<string, string>());
vi.mock("node:fs/promises", () => ({
  mkdir: async () => {},
  writeFile: async (name: string, body: string) => { files.set(name, body); },
  readFile: async (name: string) => files.get(name),
}));

it("reopens compact drafts offline, checks the evidence and embeds pictures in the saved source", async () => {
  const site = {
    url: "https://orchard.test/", name: "Orchard", headline: "Plan your week.",
    colors: [], features: ["Plan tomorrow's lunch.", "Share the shopping."],
  };
  const images = { phone: "data:image/jpeg;base64,/9j/AA==", desktop: "data:image/jpeg;base64,/9j/AQ==" };
  const captureId = await rememberSite({ site, images });
  const board = siteStoryboard({ captureId, site }, "9:16");
  const restored = await resolveSiteCapture(board);
  expect(compileSeries(restored).episode.scenes[0]!.compose?.elements[0]).toMatchObject({ picture: images.phone });
  site.features[0] = "Never pay for delivery.";
  board.scenes[1]!.headline = board.scenes[1]!.narration = site.features[0]!;
  await expect(resolveSiteCapture(board)).rejects.toThrow(/evidence changed/);
  files.clear();
  await expect(resolveSiteCapture(board)).rejects.toThrow(/site.json/);
  await expect(resolveSiteCapture(restored)).resolves.toEqual(restored);
});
