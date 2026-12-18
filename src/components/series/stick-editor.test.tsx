// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { it, expect, vi } from "vitest";
import { StickEditor } from "./stick-editor";
import starter from "../../../examples/series/stickman-2/minimal-ink.json";
it("adds, edits and removes a key without losing walk cues or unrelated fields", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const el = document.createElement("div"),
    root = createRoot(el);
  let out = JSON.stringify(starter);
  function Test() {
    const [text, edit] = useState(out);
    return (
      <StickEditor
        input={text}
        busy={false}
        onEdit={(s) => {
          out = s;
          edit(s);
        }}
      />
    );
  }
  try {
    act(() => root.render(<Test />));
    const click = (name: string) =>
      act(() =>
        Array.from(el.querySelectorAll("button"))
          .find((b) => b.textContent === name)!
          .click(),
      );
    click("Add key");
    const track = () => JSON.parse(out).scenes[0].staging.stick.tracks[0];
    expect(track().keys).toHaveLength(1);
    const slider = el.querySelector("input[type=range]")!;
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(slider, "75");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(track().keys[0].aF).toBe(75);
    click("Remove key");
    expect(JSON.parse(out)).toEqual(starter);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
