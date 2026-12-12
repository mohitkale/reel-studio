// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AutoBroll, RollPicker } from "./auto-b-roll";
import type { RollDraft } from "@/series/b-roll";

const upload = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/series-episodes", () => ({
  useAddSeriesMedia: () => ({ mutateAsync: upload }),
}));
const draft: RollDraft = {
  scenes: ["sea", "sky"].map((slug, i) => ({
    id: "s0" + (i + 1),
    slug,
    format: "compose",
    compose: { elements: [] },
  })),
};
let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL() {
        return "blob:fixture";
      }
      static revokeObjectURL() {}
    },
  );
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  upload.mockReset();
});

const button = (name: string) =>
  [...document.querySelectorAll("button")].find((b) => b.textContent === name)!;
const choose = () => {
  act(() => button("Auto B-roll").click());
  const input = document.querySelector('input[type="file"]')!;
  Object.defineProperty(input, "files", {
    value: ["sky.png", "sea.mp4", "extra.webp"].map(
      (name) => new File(["fixture"], name),
    ),
  });
  act(() => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
};
it("previews, reassigns and skips selected starter files without copying before save", () => {
  const queue = vi.fn();
  act(() => root.render(<RollPicker draft={draft} onQueue={queue} />));
  choose();
  expect(
    document.querySelector<HTMLInputElement>('[aria-label="B-roll folder"]')!
      .webkitdirectory,
  ).toBe(true);
  expect(queue).not.toHaveBeenCalled();
  const pick = (file: string, value: string) => {
    const el = document.querySelector<HTMLSelectElement>(
      '[aria-label="Scene for ' + file + '"]',
    )!;
    act(() => {
      el.value = value;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  pick("sky.png", "");
  pick("extra.webp", "1");
  act(() => button("Confirm matches").click());
  expect(queue).toHaveBeenCalledOnce();
  expect(queue.mock.calls[0][0].get(0).name).toBe("sea.mp4");
  expect(queue.mock.calls[0][0].get(1).name).toBe("extra.webp");
  expect(upload).not.toHaveBeenCalled();
});
it("previews without copying, retries only the failed copy, and undoes all placements together", async () => {
  const applied = vi.fn();
  function Editor() {
    const [current, set] = useState(draft);
    return (
      <AutoBroll
        draft={current}
        episodeId="ep_0123456789"
        onApply={(d) => {
          applied(d);
          set(d);
        }}
      />
    );
  }
  act(() => root.render(<Editor />));
  choose();
  expect(upload).not.toHaveBeenCalled();
  expect(
    document.querySelector<HTMLSelectElement>(
      '[aria-label="Scene for sky.png"]',
    )!.value,
  ).toBe("1");
  upload
    .mockResolvedValueOnce({ src: "media/sky.png" })
    .mockRejectedValueOnce(Error("Could not read the clip"));
  await act(async () => button("Apply to draft").click());
  expect(document.querySelector('[role="alert"]')?.textContent).toContain(
    "sea.mp4",
  );
  expect(applied).not.toHaveBeenCalled();
  upload.mockResolvedValueOnce({ src: "media/sea.mp4" });
  await act(async () => button("Apply to draft").click());
  expect(upload.mock.calls.map(([f]) => f.name)).toEqual([
    "sky.png",
    "sea.mp4",
    "sea.mp4",
  ]);
  expect(applied).toHaveBeenCalledOnce();
  expect(applied.mock.calls[0][0].scenes[1].compose.elements[0].src).toBe(
    "media/sky.png",
  );
  act(() => button("Undo B-roll").click());
  expect(applied).toHaveBeenLastCalledWith(draft);
});
it("never overwrites an edit that arrives during a copy", async () => {
  const applied = vi.fn();
  const render = (d: RollDraft) =>
    act(() =>
      root.render(
        <AutoBroll draft={d} episodeId="ep_0123456789" onApply={applied} />,
      ),
    );
  render(draft);
  choose();
  let finish!: (result: { src: string }) => void;
  upload.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  act(() => button("Apply to draft").click());
  render({ ...draft, scenes: [...draft.scenes].reverse() });
  await act(async () => finish({ src: "media/sky.png" }));
  expect(applied).not.toHaveBeenCalled();
  expect(upload).toHaveBeenCalledOnce();
  expect(document.querySelector('[role="alert"]')?.textContent).toContain(
    "draft changed",
  );
});
