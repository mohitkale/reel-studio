import { expect, it } from "vitest";
import { discoverFormats } from "./discovery";
import { SERIES_FORMATS } from "./catalog";

it("ranks matching topics, frames and creator assets reproducibly", () => {
  const query = {
    topic: "documentary history",
    aspect: "9:16" as const,
    assets: ["image" as const],
  };
  const result = discoverFormats(SERIES_FORMATS, query);
  expect(result[0]?.format.id).toBe("documentary");
  expect(result[0]?.reasons.join(" ")).toMatch(/image.*9:16/);
  expect(discoverFormats(SERIES_FORMATS, query)).toEqual(result);
});
it("respects explicit choices, reports conflicts, and discovers a newly registered format", () => {
  const newPack = { ...SERIES_FORMATS[0]!, id: "new-pack" };
  const catalog = [...SERIES_FORMATS, newPack];
  expect(
    discoverFormats(catalog, {
      format: "new-pack",
      aspect: "1:1",
      topic: "quiz",
    })[0],
  ).toMatchObject({
    format: { id: "new-pack" },
    conflicts: [expect.stringContaining("16:9")],
  });
  expect(() => discoverFormats(catalog, { format: "unknown" })).toThrow(
    /Available: .*new-pack/,
  );
});

it("keeps place-led starts distinct from charts, fieldbooks and channel timelines", () => {
  for (const [topic, name] of [
    ["Map the trade route across the date line", "recipe-explainer"],
    ["History archive", "history-archive"],
    ["Geography fieldbook", "geography-fieldbook"],
    ["Population chart", "data-race"],
  ] as const)
    expect(discoverFormats(SERIES_FORMATS, { topic })[0]!.format.id).toBe(name);
  expect(
    discoverFormats(SERIES_FORMATS, { topic: "Geo Stories" })[0]!.reasons[0],
  ).toMatch(/Geo Stories/);
  expect(
    discoverFormats(SERIES_FORMATS, {
      topic: "Travel guides",
    })[0]!.reasons.join(" "),
  ).not.toMatch(/Geo Stories/);
});
