import { it, expect } from "vitest";
import { coverText, landscapeCover, portraitCover } from "./portrait-cover";

it("keeps series metadata separate in default and custom portrait covers", () => {
  const mark = "Tiny Browser Tips · S1 · E02 · Select the address bar";
  expect(coverText(mark)).toEqual({ headline: "Select the address bar", label: "Tiny Browser Tips · S1 E02" });
  const svg = portraitCover(mark);
  expect(svg).not.toContain(">·</text>");
  expect(svg.match(/Tiny Browser Tips/g)).toHaveLength(1);
  const custom = portraitCover(mark, true, "A < B & C");
  expect(custom).toContain("A &lt; B &amp; C");
  expect(custom).not.toContain("Select");
  expect(coverText("Tips · Part two").headline).toBe("Tips · Part two");
  expect(coverText("Show S2E9 — New topic").label).toBe("Show · S2 E09");
  expect(portraitCover("A & B · S1 · E02 · Demo")).toContain("A &amp; B");
});

it("renders a 16:9 headline with an escaped label and no scene captions", () => {
  const svg = landscapeCover("A & B · S1 · E04 · Old", "One face <two names>");
  expect(svg).toContain('width="1280" height="720"');
  expect(svg).toContain("A &amp; B · S1 E04");
  expect(svg).toContain("One face &lt;two names&gt;");
  expect(svg).not.toContain("Old");
});

it("keeps a long numbered cover inside the centred profile crop", () => {
  const svg = portraitCover("A longer show name · S1 · E02 · " + "very long ".repeat(5));
  for (const match of svg.matchAll(/<text [^>]*y="([\d.]+)"/g)) {
    expect(Number(match[1])).toBeGreaterThan(300);
    expect(Number(match[1])).toBeLessThan(1620);
  }
});
