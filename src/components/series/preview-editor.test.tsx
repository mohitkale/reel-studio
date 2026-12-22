// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { PreviewEditor } from "./preview-editor";

const upload = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/series-episodes", () => ({
  useAddSeriesMedia: () => ({ mutate: upload }),
}));

afterEach(() => vi.unstubAllGlobals());

it("auditions a line, edits its caption and replaces media without losing the creator’s crop", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const cue = vi.fn(), onScene = vi.fn(), onSettings = vi.fn();
  const scene = {
    id: "s01", slug: "search", format: "compose", lines: [{ text: "Find it.", say: "Find it here." }],
    compose: { elements: [
      { type: "recipe", recipe: "title-card", title: "Search" },
      { type: "media", src: "media/old.mp4", focus: [0.2, 0.6], start: 2, trimEnd: 4 },
    ] },
  };
  act(() => root.render(<PreviewEditor
    episodeId="ep_0123456789" scene={scene} onScene={onScene} onSettings={onSettings}
    settings={{ aspect: "9:16", captions: { style: "pop" } }}
    tools={{ canListen: true, cues: [{ start: 0.25, end: 2 }], cue }}
  />));
  const listen = [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Listen to line"));
  act(() => listen!.click());
  expect(cue).toHaveBeenCalledWith(0, true);
  const highlight = host.querySelector<HTMLButtonElement>('[aria-label="Emphasize find"]')!;
  act(() => highlight.click());
  expect(onSettings).toHaveBeenCalledWith({ captions: { style: "pop", emphasis: ["find"] } });
  const picker = host.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(picker, "files", { value: [new File(["mock"], "new.mp4")] });
  act(() => { picker.dispatchEvent(new Event("change", { bubbles: true })); });
  act(() => upload.mock.calls[0]![1].onSuccess({ src: "media/new.mp4" }));
  const updated = onScene.mock.calls[0]![0];
  expect(updated.lines).toEqual(scene.lines);
  expect(updated.compose.elements[0]).toEqual(scene.compose.elements[0]);
  expect(updated.compose.elements[1]).toEqual({
    type: "media", src: "media/new.mp4", focus: [0.2, 0.6],
  });
  act(() => root.unmount());
});
