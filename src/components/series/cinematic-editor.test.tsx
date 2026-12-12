// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { cinematicTiming } from "@/series/cinematic";
import { CinematicEditor } from "./cinematic-editor";

it("retimes a cinematic loop and keeps the saved source, mix and manual cues", async () => {
  const original = cinematicTiming(98, "s01");
  const film = { type: "cinematic", motion: 1, palette: "solar", seed: 531 };
  const overlay = { type: "title", text: "Side A" };
  const manual = [2.3, "bell", 0.5, 1];
  const draft = {
    authoring: {
      source: {
        pack: { id: "cinematic-edits", cinematic: { bpm: 98 } },
        seed: 531,
      },
    },
    score: { ...original.score, musicVolume: 0, sfxVolume: 0.31 },
    scenes: [
      {
        id: "s01",
        format: "compose",
        lines: [],
        compose: { elements: [film, overlay] },
        sfx: [...original.sfx, manual],
        hold: original.hold,
      },
    ],
  };
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const change = vi.fn();
  const show = (value: typeof draft) =>
    act(async () =>
      root.render(<CinematicEditor draft={value} onChange={change} />),
    );
  const range = (label: string, next: string) =>
    act(async () => {
      const input = host.querySelector<HTMLInputElement>(
        'input[aria-label="' + label + '"]',
      )!;
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, next);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  try {
    await show(draft);
    await range("Tempo", "120");
    const retimed = change.mock.calls[0]![0];
    const expected = cinematicTiming(120, "s01");
    expect(retimed.score).toEqual({
      ...expected.score,
      musicVolume: 0,
      sfxVolume: 0.31,
    });
    expect(retimed.scenes[0].hold).toBe(8);
    expect(retimed.scenes[0].sfx).toEqual([...expected.sfx, manual]);
    await show(retimed);
    expect(host.textContent).toContain("16 beats · 8.00 s");
    await range("Camera intensity", "0");
    await show(change.mock.calls[1]![0]);
    expect(host.textContent).toContain("Locked");
    await act(async () =>
      host
        .querySelectorAll<HTMLInputElement>('input[type="radio"]')[1]!
        .click(),
    );
    const edited = change.mock.calls[2]![0];
    expect(edited.authoring.source.pack.cinematic).toEqual({
      bpm: 120,
      motion: 0,
      palette: "aurora",
    });
    expect(edited.scenes[0].compose.elements).toEqual([
      { ...film, motion: 0, palette: "aurora" },
      overlay,
    ]);
    expect(draft.authoring.source.pack.cinematic).toEqual({ bpm: 98 });
    expect(draft.scenes[0].hold).toBe(original.hold);
    await show({ ...draft, scenes: [...draft.scenes, ...draft.scenes] });
    expect(host.childElementCount).toBe(0);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
