// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import weather from "../../../examples/series/geo/weather-flow.json";
import { compileSeries } from "@/series/compile";
import { GeoSourceReview } from "./geo-source-review";

it("edits a frozen source and its references without losing narration, camera cues or the original storyboard", async () => {
  const story = structuredClone(weather);
  Object.assign(story.scenes[0].staging.map, {
    camera: [{ kind: "pan", at: 1, dur: 1, center: [178, -16] }],
  });
  const { episode } = compileSeries(story);
  const draft = { ...episode, authoring: { source: story, lockedScenes: [] } };
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const setDraft = vi.fn();
  const render = (value: Record<string, unknown>) =>
    act(async () =>
      root.render(<GeoSourceReview draft={value} setDraft={setDraft} />),
    );
  const click = (name: string) =>
    act(async () =>
      [...host.querySelectorAll("button")]
        .find((b) => (b.ariaLabel ?? b.textContent) === name)!
        .click(),
    );
  async function apply(value: string) {
    host.querySelector("textarea")!.value = value;
    await click("Apply changes");
  }
  try {
    await render(draft);
    expect(host.textContent).toContain("°C");
    expect(host.textContent).not.toContain("Twelve crates");
    await act(async () => host.querySelector("summary")!.click());
    await click("Edit frozen evidence");
    await apply("{");
    expect(host.querySelector("[role=alert]")?.textContent).toContain("JSON");
    await apply("{}");
    expect(host.querySelector("[role=alert]")?.textContent).toContain(
      "/evidence/",
    );
    expect(setDraft).not.toHaveBeenCalled();
    const replacement = structuredClone(story.pack.evidence);
    replacement.sources[0].id = "station";
    await apply(JSON.stringify(replacement));
    const replaced = setDraft.mock.calls[0][0];
    expect(replaced.scenes).toBe(draft.scenes);
    expect(replaced.authoring.source.pack.evidence).toEqual(replacement);
    await render(replaced);
    expect(host.textContent).toContain("1 blocker");
    for (const field of ["sources/0", "data"]) {
      await click(
        "Edit /scenes/0/compose/elements/0/map/" + field + "/sourceId",
      );
      await apply("station");
      await render(setDraft.mock.calls.at(-1)![0]);
    }
    expect(host.textContent).toContain("0 blockers");
    const fixed = setDraft.mock.calls.at(-1)![0];
    expect(fixed.scenes[0].lines).toBe(draft.scenes[0].lines);
    expect(compileSeries(fixed.authoring.source).episode.scenes).toEqual(
      fixed.scenes,
    );
    expect(story.pack.evidence.sources[0].id).toBe("workshop");
    await render(episode);
    await act(async () => host.querySelector("input")!.click());
    const raw = setDraft.mock.calls.at(-1)![0];
    expect(raw.evidence.strict).toBe(false);
    expect(raw.authoring).toBeUndefined();
    await render({ scenes: [{ slug: "legacy" }] });
    expect(host.childNodes.length).toBe(0);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
