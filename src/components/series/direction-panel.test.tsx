// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { DirectionPanel } from "./direction-panel";

const post = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-client", () => ({ apiPost: post }));

it("explains the previewed shots and locks or undoes only the chosen scene", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const id = "ep_1234567890",
    scene = "setup",
    onSaved = vi.fn();
  post
    .mockResolvedValueOnce({
      revision: "first",
      choices: ["wide", "medium", "reaction"].map((shot, variant) => ({
        variant,
        shot: { shot, at: { word: "lantern" } },
        zoom: [1, 1.06, 1.1][variant],
        jpeg: "YQ==",
      })),
    })
    .mockResolvedValueOnce({
      id,
      revision: "next",
      episode: { locked: true },
      locked: true,
      canUndo: true,
    })
    .mockResolvedValueOnce({
      id,
      revision: "first",
      episode: { locked: false },
      locked: false,
      canUndo: false,
    });
  const button = (text: string) =>
    [...host.querySelectorAll("button")].find((el) => el.textContent === text);
  try {
    await act(async () =>
      root.render(
        <DirectionPanel id={id} scenes={["intro", scene]} onSaved={onSaved} />,
      ),
    );
    const dropdown = host.querySelector("select")!;
    await act(async () => {
      dropdown.value = scene;
      dropdown.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await act(async () => button("Compare three shots")!.click());
    expect(host.querySelectorAll("img")).toHaveLength(3);
    expect(host.textContent).toContain("1.06× on “lantern”");
    expect(host.textContent).toContain("full setting");
    await act(async () => host.querySelector("input")!.click());
    await act(async () => button("Use medium shot")!.click());
    expect(post.mock.calls[1][1]).toEqual({
      id,
      revision: "first",
      direction: { action: "apply", scene, variant: 1, lock: true },
    });
    expect(button("Unlock scene")).toBeDefined();
    await act(async () => button("Undo direction change")!.click());
    expect(post.mock.calls[2][1]).toEqual({
      id,
      revision: "next",
      direction: { action: "undo", scene },
    });
    expect(button("Undo direction change")).toBeUndefined();
    expect(onSaved).toHaveBeenCalledTimes(2);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
