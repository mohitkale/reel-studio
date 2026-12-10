// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { it, expect, vi } from "vitest";
import board from "../../examples/series/channels/clock-shop-episode.json";
import { manageSeriesChannel } from "./series-channels";
import { runSeriesCompile } from "./series-compile";
import { getSeriesEpisode } from "./series-episodes";
import { episodeSchema } from "@/series/schema";
it("saves immutable consecutive revisions, survives competing writes and reopens the original episode", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "studio-channels-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
  try {
    const profile = board.pack.channel.profile;
    await Promise.all(
      [1, 2].map(() => manageSeriesChannel({ action: "save", profile })),
    );
    const ep = await runSeriesCompile({ storyboard: board });
    if (!("id" in ep)) throw Error("missing episode");
    const two = { ...profile, revision: 2, accent: "#abb123" };
    const results = await Promise.allSettled(
      [two, { ...two, accent: "#cc8844" }].map((profile) =>
        manageSeriesChannel({ action: "save", profile }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect(
      await manageSeriesChannel({ action: "get", id: profile.id, revision: 1 }),
    ).toEqual({ profile });
    expect(await manageSeriesChannel({ action: "list" })).toEqual({
      channels: [{ id: profile.id, revisions: [2, 1] }],
    });
    expect(
      episodeSchema.parse((await getSeriesEpisode(ep.id)).json).channel
        ?.profile,
    ).toEqual(profile);
    await expect(
      manageSeriesChannel({ action: "save", profile: { ...two, revision: 5 } }),
    ).rejects.toThrow(/consecutive/);
  } finally {
    cwd.mockRestore();
    await rm(root, { recursive: true, force: true });
  }
});
