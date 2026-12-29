// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { CafeEditor } from "./cafe-editor";
import example from "../../../examples/series/storyboards/last-bean.json";

it("edits only the selected shot and preserves locked actions and unrelated fields", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const box = document.createElement("div");
  const root = createRoot(box);
  const edit = vi.fn();
  const board = structuredClone(example);
  const show = () => act(() => {
    root.render(<CafeEditor input={JSON.stringify(board)} busy={false} onEdit={edit} />);
  });
  try {
    show();
    const selects = box.querySelectorAll("fieldset select");
    const camera = selects[1] as HTMLSelectElement;
    act(() => {
      camera.value = "left";
      camera.dispatchEvent(new Event("change", { bubbles:true }));
    });
    const changed = structuredClone(example);
    changed.scenes[0]!.staging.cafe.camera="left";
    expect(JSON.parse(edit.mock.calls[0]![0])).toEqual(changed);
    Object.assign(board.scenes[0]!.staging,{locked:true});
    show();
    expect(box.querySelector("fieldset")).toBeNull();
    expect(box.textContent).toContain("Unlock this scene");
    expect(edit).toHaveBeenCalledOnce();
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
