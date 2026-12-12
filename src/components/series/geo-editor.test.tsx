// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { atlasMapSchema } from "@/series/atlas";
import { GeoEditor } from "./geo-editor";

it("moves a repeated stop with its own camera and flow links and guards linked deletion", async () => {
  const map = atlasMapSchema.parse({
    dataset: "natural-earth-5.1.2",
    title: "Return trip",
    projection: "equirectangular",
    center: [-10, 50],
    zoom: 4,
    regions: [],
    stops: [{ place: "Helsinki" }, { place: "Tallinn" }, { place: "Helsinki" }],
    camera: [
      {
        kind: "focus",
        stop: 0,
        at: { line: 0, word: "leaves" },
        dur: 1,
        zoom: 20,
      },
    ],
    flight: { stop: 1, at: 0, dur: 1, returnAt: 5 },
    flow: {
      kind: "transport",
      unit: "bags",
      at: 1,
      dur: 2,
      links: [{ from: 1, to: 2, amount: 6 }],
    },
  });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const onChange = vi.fn();
  const click = (label: string) =>
    act(async () =>
      host
        .querySelector<HTMLButtonElement>('button[aria-label="' + label + '"]')!
        .click(),
    );
  try {
    await act(async () =>
      root.render(
        <GeoEditor
          map={map}
          lines={[{ text: "Our boat leaves the port." }]}
          onChange={onChange}
        />,
      ),
    );
    await click("Remove stop 2");
    expect(onChange).not.toHaveBeenCalled();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      "linked",
    );
    await click("Move stop 1 down");
    const moved = onChange.mock.calls[0][0];
    expect(moved).toEqual({
      ...map,
      stops: [map.stops[1], map.stops[0], map.stops[2]],
      camera: [{ ...map.camera![0], stop: 1 }],
      flight: { ...map.flight, stop: 0 },
      flow: { ...map.flow, links: [{ from: 0, to: 2, amount: 6 }] },
    });
    expect(map.camera![0].stop).toBe(0);
    expect(map.flight!.stop).toBe(1);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
