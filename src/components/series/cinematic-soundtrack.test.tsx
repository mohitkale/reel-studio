// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { CinematicSoundtrack } from "./cinematic-soundtrack";
import { CinematicMediaSlot } from "./cinematic-media-slot";

const upload = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/series-episodes", () => ({
  uploadSeriesTrack: upload,
  uploadSeriesMedia: upload,
}));

it("lets the creator correct the estimated grid before applying or removing the track", async () => {
  const src = "media/beat-" + "a".repeat(64) + ".wav";
  upload.mockResolvedValueOnce({
    src,
    durationSeconds: 12,
    proposal: { bpm: 120, offsetSeconds: 0.12, confidence: 0.87 },
  });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const onChange = vi.fn();
  const episodeId = "ep_0123456789";
  const button = (name: string) =>
    Array.from(host.querySelectorAll("button")).find(
      (b) => b.textContent === name,
    )!;
  const choose = async (name: string) => {
    const input = host.querySelector<HTMLInputElement>("input[type=file]")!;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [new File(["track"], name)],
    });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  try {
    await act(async () =>
      root.render(
        <CinematicSoundtrack
          episodeId={episodeId}
          bpm={98}
          onChange={onChange}
        />,
      ),
    );
    await choose("bad.zip");
    expect(upload).not.toHaveBeenCalled();
    await choose("music.wav");
    expect(host.textContent).toContain("87% confidence");
    expect(onChange).not.toHaveBeenCalled();
    const tempo = host.querySelector<HTMLInputElement>('input[type="number"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(tempo, "119.82");
      tempo.dispatchEvent(new Event("input", { bubbles: true }));
      host.querySelector("audio")!.currentTime = 0.62;
      button("Use playhead").click();
    });
    await act(async () => button("Apply beat grid").click());
    const soundtrack = { file: src, downbeat: 0.62 };
    expect(onChange).toHaveBeenCalledWith(119.82, soundtrack);
    await act(async () =>
      root.render(
        <CinematicSoundtrack
          episodeId={episodeId}
          bpm={119.82}
          soundtrack={soundtrack}
          onChange={onChange}
        />,
      ),
    );
    await act(async () => button("Use generated score").click());
    expect(onChange).toHaveBeenLastCalledWith(119.82);

    upload.mockResolvedValueOnce({ src: "media/forest.mp4" });
    await act(async () =>
      root.render(
        <CinematicMediaSlot episodeId={episodeId} onChange={onChange} />,
      ),
    );
    await choose("forest.mp4");
    await act(async () => button("Use forest.mp4").click());
    expect(onChange).toHaveBeenLastCalledWith({
      id: "inset",
      fallback: "prop-camera",
      fit: "contain",
      file: "media/forest.mp4",
      start: 0,
    });
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
