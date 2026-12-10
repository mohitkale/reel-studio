import { describe, expect, it } from "vitest";

import { brandFont, brandFromKit, withSeriesBrand } from "./brand";
import { brandCss, seriesPageHead } from "./project";
import { episodeSchema } from "./schema";

describe("series brand (M9.3)", () => {
  it("takes a kit's colours, font, name and handle", () => {
    expect(
      brandFromKit({
        id: "kit1",
        name: " Coral Harbor ",
        handle: "@coral",
        fontFamily: '"Archivo Black", sans-serif',
        palette: {
          background: "#0B1020",
          foreground: "#fff",
          accent: "#ff6b4a",
          accentSecondary: "not a colour",
        },
      }),
    ).toEqual({
      kit: "kit1",
      name: "Coral Harbor",
      handle: "@coral",
      font: "Archivo Black",
      colors: { accent: "#ff6b4a", background: "#0b1020", text: "#ffffff" },
    });
    expect(brandFont("sans-serif")).toBeUndefined();
    expect(brandFont("Inter; } body {")).toBeUndefined();
  });

  it("signs end cards with the handle and comes off again", () => {
    const ep = {
      scenes: [
        { id: "s01", format: "compose" },
        { id: "s02", format: "end", data: { by: "Mohit.", note: "n" } },
      ],
    };
    const branded = withSeriesBrand(ep, { name: "Coral", handle: "@coral" });
    expect(branded).toMatchObject({
      brand: { handle: "@coral" },
      scenes: [{ id: "s01" }, { data: { by: "@coral", note: "n" } }],
    });
    expect(ep.scenes[1]!.data!.by).toBe("Mohit.");
    expect(withSeriesBrand(branded, null)).not.toHaveProperty("brand");
  });

  it("adds Devanagari glyphs only for episodes that use them, at the original face weights", () => {
    expect(seriesPageHead({ W: 1080, H: 1920 })).not.toContain(
      "NotoSansDevanagari",
    );
    const mixed = seriesPageHead({ W: 1080, H: 1920, devanagari: true });
    expect(mixed).toContain("NotoSansDevanagari.ttf");
    expect(mixed).not.toContain("font-weight: 100 900");
  });
  it("adds CSS only with a brand, so unbranded pages are unchanged", () => {
    expect(brandCss(undefined, "assets/media/")).toBe("");
    expect(brandCss({}, "assets/media/")).toBe("");
    const head = seriesPageHead({ W: 1920, H: 1080 });
    expect(seriesPageHead({ W: 1920, H: 1080, brand: undefined })).toBe(head);
    const css = brandCss(
      {
        colors: { accent: "#112233", background: "#000000", text: "#eeeeee" },
        font: "Archivo Black",
        logo: "media/brand-logo.png",
      },
      "assets/media/",
    );
    expect(css).toContain("--sun1: #112233; --sun2: #112233; --sun3: #112233;");
    expect(css).toContain("--ink: #000000;");
    expect(css).toContain("#cap { color: #eeeeee; }");
    expect(css).toContain('font-family: "Archivo Black"');
    expect(css).toContain('url("assets/media/media/brand-logo.png")');
  });

  it("validates the brand's files and colours", () => {
    const base = {
      version: 1,
      kind: "series-episode",
      series: "glimpse",
      episode: { mark: "M" },
      scenes: [
        { id: "s01", slug: "a", format: "end", lines: [{ text: "Hi." }] },
      ],
    };
    const ok = episodeSchema.safeParse({
      ...base,
      brand: {
        logo: "media/logo.png",
        intro: "media/in.mp3",
        colors: { accent: "#123456" },
      },
    });
    expect(ok.success).toBe(true);
    for (const brand of [
      { logo: "../logo.png" },
      { logo: "media/logo.mp3" },
      { intro: "C:/x.mp3" },
      { colors: { accent: "red" } },
      { font: 'A"; }' },
    ])
      expect(episodeSchema.safeParse({ ...base, brand }).success).toBe(false);
  });
});
