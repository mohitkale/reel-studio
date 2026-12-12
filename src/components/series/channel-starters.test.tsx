// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { channelLooks } from "@/series/channel-starters";
import { ChannelStarters } from "./channel-starters";

const { kits, save } = vi.hoisted(() => ({ kits: vi.fn(), save: vi.fn() }));
vi.mock("@/hooks/brandkits", () => ({ useBrandKits: kits }));
vi.mock("./guided-start", () => ({
  useSaveStoryboard: () => ({ save: (build: () => unknown) => save(build()) }),
}));
vi.mock("./voice-picker", () => ({ KokoroVoiceField: () => null }));

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function click(text: string) {
  const button = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === text,
  );
  expect(button, text).toBeDefined();
  act(() => button!.click());
}
function openStarter() {
  act(() => root.render(<ChannelStarters />));
  click("Channel starters");
  click("Food & recipes");
  act(() => document.querySelector("summary")!.click());
}
function field(name: string) {
  return [...document.querySelectorAll("label")].find((label) =>
    label.textContent?.startsWith(name),
  )!.control as HTMLInputElement | HTMLSelectElement;
}
function fill(name: string, value: string) {
  const el = field(name);
  act(() => {
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(el),
      "value",
    )!.set!.call(el, value);
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? "change" : "input", {
        bubbles: true,
      }),
    );
  });
}

it("allows manual styling without a kit and restores the selected look's color", () => {
  kits.mockReturnValue({ data: [] });
  openStarter();
  expect(field("Title style").value).toBe("illustrated");
  fill("Title style", "classic");
  fill("Handle", "@test");
  expect(field("Handle").getAttribute("maxlength")).toBe("40");
  fill("Accent color", "#654321");
  fill("Look", "Studio");
  expect(field("Accent color").value).toBe("#654321");
  click("Clear");
  expect(field("Accent color").value).toBe(channelLooks.Studio.accent);
  expect(field("Handle").value).toBe("@test");
  expect(field("Title style").value).toBe("classic");
});

it("copies only available branding and preserves the creator's draft", () => {
  kits.mockReturnValue({
    data: [
      {
        id: "kit",
        name: "Kitchen",
        tokens: { accent: "#ABC", fontFamily: "Private font" },
        handle: " @kitchen ",
        logoAssetId: "private-logo",
        isDefault: true,
      },
      {
        id: "accent",
        name: "Berry",
        tokens: { accent: "#af0333" },
        handle: "invalid\nhandle",
      },
    ],
  });
  openStarter();
  expect(field("Handle").value).toBe("");
  fill("Title", "My own recipe");
  fill("Channel name", "Recipe journal");
  fill("Title style", "still");
  click("Use Kitchen");
  expect(field("Handle").value).toBe("@kitchen");
  expect(field("Accent color").value).toBe("#aabbcc");
  fill("Handle", "@chef");
  click("Use Berry");
  expect(field("Handle").value).toBe("@chef");
  expect(field("Accent color").value).toBe("#af0333");
  expect(field("Title style").value).toBe("still");
  expect(save).not.toHaveBeenCalled();
  click("Save and preview");
  expect(save).toHaveBeenCalledOnce();
  const board = save.mock.calls[0]![0];
  expect(board).toMatchObject({
    title: "My own recipe",
    pack: {
      channel: {
        profile: { name: "Recipe journal", accent: "#af0333", handle: "@chef" },
      },
    },
  });
  expect(
    board.scenes[0].staging.compose.elements[0].illustration,
  ).toMatchObject({
    still: true,
  });
  expect(board.scenes.at(-1).staging.compose.elements[0].by).toBe("@chef");
  expect(JSON.stringify(board)).not.toMatch(/private-logo|Private font/);
});
