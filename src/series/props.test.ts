// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { elementSchema } from "./compose/schema";
import { formatComposition } from "./formats";
import { elementCatalog } from "./plan";
import { seriesAddons } from "./project";
import { episodeSchema } from "./schema";

const episode = (file: string) =>
  episodeSchema.parse(JSON.parse(readFileSync(file, "utf8")));
const s2e05 = episode("docs/series/episodes/glimpse-s2e05.json");
const s1e06 = episode("docs/series/episodes/glimpse-s1e06.json");
const s1e04 = episode("docs/series/episodes/glimpse-s1e04.json");
const find = (ep: typeof s2e05, type: string) =>
  ep.scenes
    .flatMap((s) => s.compose?.elements ?? [])
    .find((e) => e.type === type) as Record<string, unknown>;
const at = (e: Record<string, unknown>) => ({
  x: e.x,
  y: e.y,
  in: e.in,
  ...(e.out ? { out: e.out } : {}),
});

describe("general props", () => {
  it("rebuild three past one-offs in JSON", () => {
    const house = find(s2e05, "house");
    const checks = house.checks as unknown[];
    const place = elementSchema.parse({
      type: "place",
      kind: "house",
      w: house.w,
      ...at(house),
      spots: ["window-left", "window-right", "door", "back-door"].map(
        (spot, i) => ({ spot, check: checks[i] }),
      ),
    });
    expect(place).toMatchObject({
      type: "place",
      spots: expect.arrayContaining([
        expect.objectContaining({ spot: "back-door" }),
      ]),
    });

    const gauge = find(s1e06, "gauge");
    expect(
      elementSchema.parse({
        type: "meter",
        style: "dial",
        value: gauge.value,
        r: gauge.r,
        from: gauge.from,
        to: gauge.to,
        ...at(gauge),
      }),
    ).toMatchObject({ type: "meter", value: 12 });

    const phone = find(s1e04, "phone");
    expect(
      elementSchema.parse({
        type: "device",
        kind: "phone",
        ...at(phone),
        screen: {
          title: phone.title,
          color: phone.color,
          rowGap: phone.rowGap,
          rows: phone.items,
        },
      }),
    ).toMatchObject({ type: "device", screen: { rows: { length: 5 } } });
  });

  it("load props.js only for episodes that use one", () => {
    expect(seriesAddons(s2e05)).toEqual([]);
    const ep = structuredClone(s2e05);
    ep.scenes[2]!.compose!.elements.push(
      elementSchema.parse({ type: "prop", icon: "bell", x: 100, y: 100 }),
    );
    expect(seriesAddons(ep)).toEqual(["props.js"]);
    expect(formatComposition(ep.scenes[2]!)).toContain(
      '"type":"prop","icon":"bell"',
    );
  });

  it("are listed for the scene writer", () => {
    const catalog = elementCatalog();
    for (const t of ["meter", "device", "place", "prop"])
      expect(catalog).toContain(`- ${t}:`);
  });
});
