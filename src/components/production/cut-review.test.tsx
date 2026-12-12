// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { CutReview } from "./cut-review";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api-client", () => ({ apiGet: get, apiPost: post }));

it("opens a timestamp on the reviewed player without requesting media or approval on mount", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const identity = {
    cut: "video:demo",
    fingerprint: "a".repeat(64),
    campaignId: null,
    brandKitId: null,
  };
  const notes = [
    {
      ...identity,
      at: 4.375,
      author: "Kim",
      action: "changes",
      recordedAt: "2026-01-01T12:20:00.000Z",
      text: "Hold this frame longer",
      imported: false,
    },
  ];
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  client.setQueryData(["cut-review", identity.cut, 0], {
    ...identity,
    revision: 1,
    notes,
    history: notes,
    status: "changes",
    videoUrl: "/media/example.mp4",
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  const player = document.createElement("video");
  const pause = vi.spyOn(player, "pause").mockImplementation(() => {});
  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <CutReview cut={identity.cut} player={{ current: player }} />
        </QueryClientProvider>,
      ),
    );
    expect(get).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain("Hold this frame longer");
    const details = container.querySelector("details")!;
    await act(async () => {
      details.open = true;
      details.dispatchEvent(new Event("toggle"));
    });
    const button = (label: string) =>
      [...container.querySelectorAll("button")].find(
        (b) => b.textContent === label,
      )!;
    expect(container.textContent).toContain("Hold this frame longer");
    await act(async () => button("4.375s").click());
    expect(player.currentTime).toBe(4.375);
    expect(pause).toHaveBeenCalledOnce();
    expect(
      container.querySelector<HTMLInputElement>('input[type="number"]')?.value,
    ).toBe("4.375");
    expect(button("Record approval").disabled).toBe(true);
    expect(post).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    client.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});
