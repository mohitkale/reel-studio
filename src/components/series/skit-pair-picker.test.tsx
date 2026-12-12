// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { SkitStart } from "./skit-start";

vi.mock("@/hooks/series-episodes", () => ({
  useSeriesCast: () => ({
    data: [
      {
        id: "lea",
        name: "Lea",
        style: "round",
        voice: { voiceId: "bf_emma", speed: 1 },
      },
      {
        id: "eli",
        name: "Eli",
        style: "thick",
        voice: { voiceId: "bm_george", speed: 1 },
      },
    ],
  }),
}));
vi.mock("./guided-start", () => ({
  GuidedStart: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("./voice-picker", () => ({
  KokoroVoiceField: ({ value }: { value: string }) => <output>{value}</output>,
}));

it("saves a pair of library references locally and restores names and voices in a new skit", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const choose = (
    element: HTMLInputElement | HTMLSelectElement,
    value: string,
  ) =>
    act(() => {
      Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(element),
        "value",
      )!.set!.call(element, value);
      element.dispatchEvent(
        new Event(element instanceof HTMLInputElement ? "input" : "change", {
          bubbles: true,
        }),
      );
    });
  try {
    act(() => root.render(<SkitStart />));
    act(() => host.querySelector("button")!.click());
    const [, left, right] = host.querySelectorAll("select");
    choose(left, "lea");
    choose(right, "eli");
    choose(host.querySelector('input[placeholder="Café regulars"]')!, "Lobby");
    act(() =>
      [...host.querySelectorAll("button")]
        .find((b) => b.textContent === "Save and use pair")!
        .click(),
    );
    expect(host.querySelector("textarea")!.value).toMatch(/^Lea:.*\nEli:/);
    expect(
      host.querySelector<HTMLInputElement>('input[maxlength="48"]')!.value,
    ).toBe("Lobby");
    expect(
      JSON.parse(localStorage.getItem("reel-studio.skit-pairs.v1")!),
    ).toEqual([{ name: "Lobby", left: "lea", right: "eli" }]);
    act(() => root.render(<SkitStart key="fresh" />));
    choose(host.querySelector("select")!, "Lobby");
    expect(host.querySelector("textarea")!.value).toMatch(/^Lea:.*\nEli:/);
    expect([...host.querySelectorAll("output")].map((o) => o.value)).toEqual([
      "bf_emma",
      "bm_george",
    ]);
  } finally {
    act(() => root.unmount());
    localStorage.removeItem("reel-studio.skit-pairs.v1");
    vi.unstubAllGlobals();
  }
});
