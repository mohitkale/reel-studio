// @vitest-environment jsdom
import { createHash, webcrypto } from "node:crypto";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { atlasMapSchema } from "@/series/atlas";
import weather from "../../../examples/series/geo/weather-flow.json";
import { GeoLayers } from "./geo-layers";

const initial = atlasMapSchema.parse({
  ...weather.scenes[1]!.staging.map,
  camera: [{ kind: "focus", stop: 1, at: { line: 0, word: "Suva" }, dur: 1.5 }],
});
const csv =
  "date,unit,sourceId,region,value\r\n2026-01-01,°C,test,FJI,-1\r\n2026-01-02,°C,test,FJI,NA";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
async function editor(start = initial) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("crypto", webcrypto);
  const digest = vi.spyOn(webcrypto.subtle, "digest");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  let map = start;
  function Editor() {
    const [value, set] = useState(start);
    return (
      <GeoLayers
        map={value}
        onChange={(next) => {
          map = next;
          set(next);
        }}
      />
    );
  }
  await act(async () => root.render(<Editor />));
  const button = (text: string) =>
    [...host.querySelectorAll("button")].find(
      (b) => (b.ariaLabel ?? b.textContent) === text,
    );
  const click = (name: string) => act(async () => button(name)!.click());
  const select = (name: string, value: string) =>
    act(async () => {
      const box = [...host.querySelectorAll("select")].find(
        (s) =>
          s.ariaLabel === name ||
          s.closest("label")?.textContent?.startsWith(name),
      )!;
      box.value = value;
      box.dispatchEvent(new Event("change", { bubbles: true }));
    });
  async function upload(name: string, text: string) {
    const input = host.querySelector('input[type="file"]')!;
    const file = Object.assign(new File([text], name), {
      arrayBuffer: async () => new TextEncoder().encode(text).buffer,
    });
    Object.defineProperty(input, "files", {
      value: [file],
      configurable: true,
    });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await Promise.resolve();
      await digest.mock.results.at(-1)?.value;
    });
  }
  return {
    host,
    click,
    select,
    button,
    upload,
    map: () => map,
    close: async () => {
      await act(async () => root.unmount());
      host.remove();
    },
  };
}
it("adds and removes highlights, rejects incompatible layers and keeps camera anchors and sources", async () => {
  const e = await editor();
  try {
    await e.select("Highlight region", "IND");
    expect(e.map()).toEqual({
      ...initial,
      regions: [...initial.regions, "IND"],
    });
    await e.click("Remove highlight IND");
    expect(e.map()).toEqual(initial);
    await e.click("Apply route");
    expect(e.host.textContent).toContain("Choose a flow or a journey");
    expect(e.map()).toEqual(initial);
    await e.select("Map layer", "flow");
    e.host.querySelector("textarea")!.value = "{";
    await e.click("Apply flow");
    expect(e.host.textContent).toContain("JSON syntax");
    await e.click("Remove flow");
    await e.select("Map layer", "journey");
    await e.click("Apply route");
    expect(e.map()).toMatchObject({
      journey: { kind: "illustrative", legs: [{ at: 0, dur: 1 }] },
      sources: initial.sources,
      camera: initial.camera,
    });
    expect(e.map().flow).toBeUndefined();
    await e.select("Map layer", "raster");
    await e.click("Apply imagery");
    expect(e.host.textContent).toContain("raster.sha256");
    expect(e.map().raster).toBeUndefined();
    const raster = {
      file: "media/relief.png",
      kind: "synthetic",
      sha256: "a".repeat(64),
      credit: "Original",
      rights: "Workshop use",
      projection: initial.projection,
      extent: [0, -10, 20, 10],
    };
    const imagery = e.host.querySelector("textarea")!;
    imagery.value = JSON.stringify(raster);
    await e.click("Apply imagery");
    expect(e.host.textContent).toContain("cover all stops");
    expect(e.map().raster).toBeUndefined();
    imagery.value = JSON.stringify({ ...raster, fallback: "vector" });
    await e.click("Apply imagery");
    expect(e.map().raster).toEqual({ ...raster, fallback: "vector" });
  } finally {
    await e.close();
  }
});

it("previews local observations, requires an explicit apply and updates only reviewed references", async () => {
  const e = await editor();
  try {
    await e.upload("values.csv", csv + "\r\n2026-01-01,°C,test,FJI,3");
    expect(e.host.textContent).toContain("1 duplicate");
    expect(e.button("Apply table")).toBeUndefined();
    await e.upload("values.csv", csv);
    expect(e.host.textContent).toContain("2 matched");
    expect(e.host.textContent).toContain("Missing");
    expect(e.map()).toEqual(initial);
    await e.click("Apply table");
    const sha256 = createHash("sha256").update(csv).digest("hex");
    expect(e.map().data).toMatchObject({ sha256, sourceId: "test" });
    expect(e.map().sources).toEqual(initial.sources);
    await e.select("Measure", "density");
    expect(e.host.textContent).toContain("nonnegative");
    await e.select("Measure", "anomaly");
    await e.select("Observation date", "2026-01-02");
    expect(e.map().date).toBe("2026-01-02");
    await act(async () =>
      e.host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(),
    );
    expect(e.map()).toMatchObject({
      measure: "anomaly",
      playback: { from: "2026-01-01", to: "2026-01-02" },
    });
    expect(e.map().date).toBeUndefined();
    await e.select("Map layer", "sources");
    await e.click("Use imported file reference");
    const field = e.host.querySelector("textarea")!;
    expect(field.value).toContain(sha256);
    field.value = field.value
      .replace('"revision": ""', '"revision": "r1"')
      .replace('"unknown"', '"illustrative"');
    await e.click("Apply source references");
    expect(e.map().sources).toEqual([
      ...initial.sources!,
      {
        layer: "data",
        kind: "illustrative",
        sourceId: "test",
        revision: "r1",
        sha256,
      },
    ]);
    await e.upload("values.csv", csv);
    expect(e.button("Replace table")!.disabled).toBe(true);
    await e.upload(
      "values.json",
      JSON.stringify([
        {
          date: "2026-01-03",
          region: "FJI",
          sourceId: "test",
          unit: "°C",
          value: 0,
        },
      ]),
    );
    expect(e.host.textContent).toContain("File changed");
    expect(e.host.textContent).toContain("turns off playback");
    await e.click("Replace table");
    expect(e.map().playback).toBeUndefined();
    expect(e.map().data?.rows[0]!.value).toBe(0);
    expect(e.map().sources?.[1]?.sha256).toBe(sha256);
    await e.click("Remove table and dates");
    expect(e.map()).toEqual({ ...initial, sources: e.map().sources });
  } finally {
    await e.close();
  }
});

it("preserves narration anchors and source pins when trimming playback", async () => {
  const map = atlasMapSchema.parse(weather.scenes[0]!.staging.map);
  const e = await editor(map);
  try {
    await e.select("From date", "2026-01-02");
    expect(e.map()).toEqual({
      ...map,
      playback: { ...map.playback, from: "2026-01-02" },
    });
    await e.select("From date", "2026-01-01");
    expect(e.map()).toEqual(map);
  } finally {
    await e.close();
  }
});
