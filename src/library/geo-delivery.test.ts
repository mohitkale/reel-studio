// @vitest-environment node
import { it, expect } from "vitest";
import { compileSeries } from "@/series/compile";
import { seriesBibliography, publicCitations } from "@/series/evidence";
import { geoExamples } from "@/series/geo-examples";
import { geoDeliveryNotices } from "./geo-delivery";

const file = (value: unknown) => Buffer.from(JSON.stringify(value));
function packageFiles(sources: unknown, media: unknown[] = []) {
  return new Map([
    ["captions.vtt", Buffer.from("WEBVTT")],
    ["captions.srt", Buffer.from("1")],
    ["credits.json", file({ sources, media })],
    ["bibliography.json", file(sources)],
  ]);
}

it.each(geoExamples)(
  "keeps the complete public credits and both caption files for $id",
  ({ storyboard }) => {
    const { episode } = compileSeries(storyboard);
    const book = publicCitations(seriesBibliography(episode));
    const files = packageFiles(book);
    expect(geoDeliveryNotices(episode, files, true)).toEqual([]);
    files.delete("captions.srt");
    expect(geoDeliveryNotices(episode, files, true)).toMatchObject([
      { where: "Captions", blocking: true },
    ]);
    files.set(
      "bibliography.json",
      file({ ...book, issues: [{ message: "changed" }] }),
    );
    expect(geoDeliveryNotices(episode, files, true)[0]).toMatchObject({
      where: "Geo sources",
      blocking: true,
    });
  },
);
it("blocks mismatched dataset editions, insufficient client permission and missing credits", () => {
  const { episode } = compileSeries(
    geoExamples.find((e) => e.id === "geo-weather")!.storyboard,
  );
  const book = publicCitations(seriesBibliography(episode));
  const pin = book.mapCredits!.find((c) => c.layer === "data")!;
  pin.rights = "Non-commercial use only";
  expect(geoDeliveryNotices(episode, packageFiles(book), true)).toMatchObject([
    { blocking: true },
  ]);
  expect(geoDeliveryNotices(episode, packageFiles(book), false)).toEqual([]);
  pin.rights = "Original, reusable";
  pin.sha256 = "a".repeat(64);
  const media = [
    {
      scene: "map",
      slot: "geo-raster",
      credit: "",
      license: "Unknown",
      fallback: false,
      sha256: "a".repeat(64),
    },
  ];
  const notices = geoDeliveryNotices(episode, packageFiles(book, media), true);
  expect(notices.map((n) => n.message)).toEqual(
    expect.arrayContaining([
      expect.stringMatching(/dataset/),
      expect.stringMatching(/media/),
    ]),
  );
  expect(notices.every((n) => n.blocking)).toBe(true);
});
