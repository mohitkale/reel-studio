// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { CastTab, SkitLinePickers } from "./cast-tab";

const render = (node: React.ReactNode) => {
  const div = document.createElement("div");
  document.body.appendChild(div);
  act(() => createRoot(div).render(node));
  return div;
};
const choose = (el: HTMLSelectElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      "value",
    )!.set!.call(el, value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });

it("adds a character and turns the episode into a stickman skit", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const setDraft = vi.fn();
  const div = render(
    <CastTab
      draft={{ series: "glimpse", scenes: [] }}
      setDraft={setDraft}
      episodeVoice="af_heart"
    />,
  );
  const add = [...div.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Add a character"),
  )!;
  act(() => add.click());
  expect(setDraft).toHaveBeenCalledWith(
    expect.objectContaining({
      series: "stickman",
      cast: [
        expect.objectContaining({
          id: "character-1",
          name: "Character 1",
          style: "classic",
        }),
      ],
    }),
  );
});

it("sets a line's speaker, and its pose and expression as a cue at the line start", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const compose = {
    elements: [
      {
        type: "skit",
        cast: [{ id: "ana" }],
        do: [{ at: { line: 1, word: "down" }, who: "ana", pose: "facepalm" }],
      },
    ],
  };
  const onLine = vi.fn();
  const onCompose = vi.fn();
  const div = render(
    <SkitLinePickers
      cast={[
        { id: "ana", name: "Ana" },
        { id: "bob", name: "Bob" },
      ]}
      line={{ who: "ana" }}
      n={1}
      compose={compose}
      onLine={onLine}
      onCompose={onCompose}
    />,
  );
  const select = (label: string) =>
    div.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;
  choose(select("Line 1 speaker"), "bob");
  expect(onLine).toHaveBeenCalledWith("bob");
  choose(select("Line 1 pose"), "wave");
  // the word cue stays; a new cue at the line's start holds the pose
  expect(onCompose).toHaveBeenLastCalledWith({
    elements: [
      {
        type: "skit",
        cast: [{ id: "ana" }],
        do: [
          { at: { line: 1, word: "down" }, who: "ana", pose: "facepalm" },
          { at: { line: 1 }, who: "ana", pose: "wave" },
        ],
      },
    ],
  });
});

it("pauses the voice while a line's freeze card shows (M7.2)", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const label = { at: { line: 0, word: "cache" }, term: "CACHE" };
  const compose = {
    elements: [{ type: "skit", cast: [{ id: "ana" }], labels: [label] }],
  };
  const onCompose = vi.fn();
  const div = render(
    <SkitLinePickers
      cast={[{ id: "ana", name: "Ana" }]}
      line={{ who: "ana" }}
      n={0}
      compose={compose}
      onLine={vi.fn()}
      onCompose={onCompose}
    />,
  );
  const input = div.querySelector<HTMLInputElement>(
    'input[aria-label="Line 0 freeze pause"]',
  )!;
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, "2.5");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(onCompose).toHaveBeenLastCalledWith({
    elements: [
      {
        type: "skit",
        cast: [{ id: "ana" }],
        labels: [{ ...label, pause: 2.5 }],
      },
    ],
  });
});

it("adds a two-character action as a line starts (M7.3)", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const compose = {
    elements: [{ type: "skit", cast: [{ id: "ana" }, { id: "bob" }] }],
  };
  const onCompose = vi.fn();
  const div = render(
    <SkitLinePickers
      cast={[
        { id: "ana", name: "Ana" },
        { id: "bob", name: "Bob" },
      ]}
      line={{ who: "ana" }}
      n={2}
      compose={compose}
      onLine={vi.fn()}
      onCompose={onCompose}
    />,
  );
  choose(
    div.querySelector<HTMLSelectElement>('select[aria-label="Line 2 action"]')!,
    "high-five",
  );
  expect(onCompose).toHaveBeenLastCalledWith({
    elements: [
      {
        type: "skit",
        cast: [{ id: "ana" }, { id: "bob" }],
        actions: [
          { at: { line: 2 }, type: "high-five", who: "ana", with: "bob" },
        ],
      },
    ],
  });
});

it("picks up a round-two prop as a line starts (M7.4)", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const compose = { elements: [{ type: "skit", cast: [{ id: "ana" }] }] };
  const onCompose = vi.fn();
  const div = render(
    <SkitLinePickers
      cast={[{ id: "ana", name: "Ana" }]}
      line={{ who: "ana" }}
      n={0}
      compose={compose}
      onLine={vi.fn()}
      onCompose={onCompose}
    />,
  );
  choose(
    div.querySelector<HTMLSelectElement>('select[aria-label="Line 0 hold"]')!,
    "trophy",
  );
  expect(onCompose).toHaveBeenLastCalledWith({
    elements: [
      {
        type: "skit",
        cast: [{ id: "ana" }],
        do: [{ at: { line: 0 }, who: "ana", hold: "trophy" }],
      },
    ],
  });
});

it("adds a meme reaction on the speaker as a line starts (M7.5)", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const compose = { elements: [{ type: "skit", cast: [{ id: "ana" }] }] };
  const onCompose = vi.fn();
  const div = render(
    <SkitLinePickers
      cast={[{ id: "ana", name: "Ana" }]}
      line={{ who: "ana" }}
      n={2}
      compose={compose}
      onLine={vi.fn()}
      onCompose={onCompose}
    />,
  );
  choose(
    div.querySelector<HTMLSelectElement>(
      'select[aria-label="Line 2 reaction"]',
    )!,
    "big-eyes",
  );
  expect(onCompose).toHaveBeenLastCalledWith({
    elements: [
      {
        type: "skit",
        cast: [{ id: "ana" }],
        reactions: [{ at: { line: 2 }, type: "big-eyes", who: "ana" }],
      },
    ],
  });
});

it("adds a character from the cast library and saves one to it (M7.7)", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const setDraft = vi.fn();
  const onSave = vi.fn();
  const ana = { id: "ana", name: "Ana", style: "classic", color: "#22d3ee" };
  const bob = {
    id: "bob",
    name: "Bob",
    style: "round",
    voice: { voiceId: "am_michael", speed: 1 },
    notes: "dry jokes",
  };
  const div = render(
    <CastTab
      draft={{ series: "stickman", cast: [ana] }}
      setDraft={setDraft}
      episodeVoice="af_heart"
      library={[ana, bob]}
      onSaveToLibrary={onSave}
    />,
  );
  choose(
    div.querySelector<HTMLSelectElement>(
      'select[aria-label="Add from the cast library"]',
    )!,
    "bob",
  );
  expect(setDraft).toHaveBeenLastCalledWith({
    series: "stickman",
    cast: [ana, bob],
  });
  act(() =>
    div
      .querySelector<HTMLButtonElement>(
        'button[aria-label="Save Ana to the cast library"]',
      )!
      .click(),
  );
  expect(onSave).toHaveBeenCalledWith(ana);
});
