// @vitest-environment node
import { expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runSeriesCompile } from "@/library/series-compile";
import {
  getSeriesEpisode,
  listSeriesEpisodes,
} from "@/library/series-episodes";
import {
  starters,
  starterBoard,
  defaultStyle,
  exampleCopy,
} from "./channel-starters";
import { latestShows, starterContinuation } from "./continue-channels";

it("stores a channel and a sequel separately and resumes from the latest saved settings", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "studio-starter-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  try {
    const s = starters.find((s) => s.id === "food")!;
    const style = {
      ...defaultStyle(s),
      speed: 1.1,
      voiceId: "am_michael",
      music: false,
      format: "1:1" as const,
      captionStyle: "pop" as const,
    };
    const show = "Tiny kitchen";
    const pilot = await runSeriesCompile({
      storyboard: starterBoard(s, exampleCopy(s), style, show),
      requestKey: "pilot",
    });
    if (!("id" in pilot)) throw Error("Pilot was not saved");
    const original = (await getSeriesEpisode(pilot.id)).json;
    const next = starterContinuation(original)!;
    expect(next.style).toEqual(style);
    const input = {
      storyboard: starterBoard(
        next.starter,
        {
          title: "Toast",
          points: ["Cut sourdough", "Toast one side", "Add ripe tomato"],
          ending: "Finish with a pinch of salt.",
        },
        next.style,
        show,
        next.previous,
      ),
      requestKey: "sequel",
    };
    const saved = await runSeriesCompile(input);
    if (!("id" in saved)) throw Error("Sequel was not saved");
    expect(saved.id).not.toBe(pilot.id);
    expect(await runSeriesCompile(input)).toMatchObject({ id: saved.id });
    const rows = await listSeriesEpisodes();
    expect(rows).toHaveLength(2);
    expect(latestShows(rows)).toMatchObject([
      { id: saved.id, show: { kind: s.name, name: show, number: 2 } },
    ]);
    expect(JSON.stringify(rows)).not.toContain("tomato");
    expect((await getSeriesEpisode(pilot.id)).json).toEqual(original);
    const second = await getSeriesEpisode(saved.id);
    expect(starterContinuation(second.json)?.style).toEqual(style);
    expect(second.renders).toHaveLength(0);
  } finally {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  }
});
