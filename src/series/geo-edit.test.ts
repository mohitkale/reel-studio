import { expect, it } from "vitest";
import story from "../../examples/series/storyboards/geo-story.json";
import manual from "../../examples/series/storyboards/vector-atlas.json";
import { compileSeries } from "./compile";
import { patch, read, syncGeoScene } from "./geo-edit";

it.each([story, manual])(
  "round trips a supported map while retaining sibling elements, placement, brand and narration",
  (board) => {
    const episode = compileSeries(board).episode;
    const original = structuredClone(episode);
    const draft = { ...episode, authoring: { source: board } };
    const scene = episode.scenes[0]!;
    const path = ["compose", "elements", "0", "map", "title"];
    const edit = patch(scene, path, "A new shore") as typeof scene;
    const changed = syncGeoScene(draft, 0, edit);
    expect(changed.scenes.slice(1)).toEqual(episode.scenes.slice(1));
    expect(changed.scenes[0]!.lines).toBe(scene.lines);
    expect(changed.voice).toBe(episode.voice);
    expect(changed.brand).toBe(episode.brand);
    expect(patch(changed.scenes[0], path, read(scene, path))).toEqual(scene);
    expect(
      read(compileSeries(changed.authoring.source).episode.scenes[0], path),
    ).toBe("A new shore");
    expect(episode).toEqual(original);
    const spoken = syncGeoScene(changed, 0, {
      ...edit,
      lines: [{ text: "Test narration." }],
    });
    expect(
      compileSeries(spoken.authoring.source).episode.scenes[0]!.lines[0]!.text,
    ).toBe("Test narration.");
  },
);
