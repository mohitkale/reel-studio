// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { siteStoryboard } from "@/series/site-promo";
import { SitePromoEditor } from "./site-promo-editor";
import type { Tour } from "@/series/site-tour";

it("requires review, switches layout and loads an editable script without exporting", ({ onTestFinished }) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  onTestFinished(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });
  const picture = "data:image/jpeg;base64,/9j/AA==";
  const board = siteStoryboard({
    site: { url: "https://example.test/", name: "Orchard", headline: "Save your evening.",
      features: ["Plan ahead.", "Share your shopping list."], colors: [] },
    images: { desktop: picture, phone: picture },
  }, "9:16");
  const edit = vi.fn();
  act(() => root.render(<SitePromoEditor input={JSON.stringify(board)} onEdit={edit} saved busy={false} />));
  const load = [...host.querySelectorAll("button")].find(el => el.textContent?.startsWith("Load "))!;
  expect(load.disabled).toBe(true);
  expect(host.querySelectorAll("img")).toHaveLength(2);
  const aspect = host.querySelector("select")!;
  act(() => {
    aspect.value = "16:9";
    aspect.dispatchEvent(new Event("change", { bubbles: true }));
    host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[2]!.click();
  });
  expect(load.disabled).toBe(false);
  act(() => load.click());
  expect(JSON.parse(edit.mock.calls[0]![0])).toMatchObject({ format: "16:9", scenes: board.scenes });
});

it("saves camera and sound edits without losing custom quotes or voice speed", ({ onTestFinished }) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  onTestFinished(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });
  const picture = "data:image/jpeg;base64,/9j/AA==";
  const tour: Tour = { desktop: 1, phone: 3, targets: [
    { kind: "tool", text: "Plan meals", phone: [.2,.3,.5,.1], desktop: [.3,.2,.2,.1] },
  ] };
  const board = siteStoryboard({
    site: { url: "https://example.test/", name: "Orchard", headline: "Plan dinner.", tour,
      features: ["Cook together.", "Keep your favorites."], colors: [] },
    images: { desktop: picture, phone: picture },
  }, "9:16");
  board.pack.sitePromo.shots![1]!.also = ["target.0"];
  board.scenes[1]!.narration += " Plan meals";
  const input = { ...board, voice: { ...board.voice, speed: 1.02 } };
  const edit = vi.fn();
  act(() => root.render(<SitePromoEditor input={JSON.stringify(input)} onEdit={edit} saved busy={false} />));
  const change = (label: string, value: string) => {
    const input = host.querySelector<HTMLSelectElement>('select[aria-label="' + label + '"]')!;
    input.value = value;
    act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });
  };
  change("Shot 2", "tap");
  change("Focus 2", "0");
  const tick = (label: string) => [...host.querySelectorAll("label")]
    .find(el => el.textContent?.includes(label))!.querySelector("input")!.click();
  act(() => tick("Local music"));
  act(() => tick("I checked"));
  act(() => [...host.querySelectorAll("button")].find(el => el.textContent?.startsWith("Load "))!.click());
  const result = JSON.parse(edit.mock.calls[0]![0]);
  expect(result.pack.sitePromo.shots[1]).toMatchObject({ motion: "tap", focus: 0, also: ["target.0"] });
  expect(result.scenes[1].narration).toBe("Cook together. Plan meals");
  expect(result.voice.speed).toBe(1.02);
  expect(result.music).toBe("none");
  expect(result.sfx).toBe("auto");
});
