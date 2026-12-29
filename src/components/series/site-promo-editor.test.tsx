// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { siteStoryboard } from "@/series/site-promo";
import { SitePromoEditor } from "./site-promo-editor";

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
