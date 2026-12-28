// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { PhysicsEditor } from "./physics-editor";
import example from "../../../examples/series/stickman-2/physics.json";

it("edits one preset, preserves the rest of the cue and respects locks", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const el = document.createElement("div");
  const root = createRoot(el);
  const edit = vi.fn();
  const board = structuredClone(example);
  const show = () => act(() => {
    root.render(<PhysicsEditor input={JSON.stringify(board)} busy={false} onEdit={edit} />);
  });
  try {
    show();
    const preset = el.querySelector("fieldset select") as HTMLSelectElement;
    act(() => {
      preset.value = "strike";
      preset.dispatchEvent(new Event("change", { bubbles: true }));
    });
    board.scenes[0].staging.physics.preset = "strike";
    expect(JSON.parse(edit.mock.calls[0][0])).toEqual(board);
    Object.assign(board.scenes[0].staging, { locked: true });
    show();
    expect(el.querySelector("fieldset")).toBeNull();
    expect(el.textContent).toContain("Unlock this scene");
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
