// @vitest-environment node
import { expect, it, vi } from "vitest";
import { mkdtemp, rm, readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import fixture from "../../examples/series/seasons/studio-season.json";
import fold from "../../examples/series/storyboards/geo-fold.json";
import { emptyClientWork } from "@/lib/client-work";
import { geoBoard } from "@/series/geo-start";
import {
  geoChannelBoard,
  geoContinuation,
  geoSeason,
} from "@/series/geo-channel";
import { readClientWork, updateClientWork } from "./client-work";
import { runSeriesCompile } from "./series-compile";
import { runSeriesSeason } from "./series-season";
import { getSeriesEpisode, updateSeriesEpisode } from "./series-episodes";
it("checks an invalid season without writes, checkpoints cancellation, resumes and invalidates only descendants", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "reel-season-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  try {
    const invalid = structuredClone(fixture);
    invalid.episodes[0]!.storyboard.pack.id = "unknown-pack";
    const dry = await runSeriesSeason({ action: "check", manifest: invalid });
    expect(dry.rows.map((r) => r.status)).toEqual([
      "invalid",
      "blocked",
      "ready",
      "ready",
      "ready",
    ]);
    await expect(
      runSeriesSeason({ action: "run", manifest: fixture }, undefined, {
        maxBatchSize: 1,
        maxDurationSeconds: 100,
      }),
    ).rejects.toThrow(/allowance/);
    expect(await readdir(dir)).toEqual([]);
    const manifest = { ...fixture, concurrency: 1 };
    const start = await runSeriesSeason({ action: "check", manifest });
    const active = runSeriesSeason({ action: "run", manifest });
    const firstFile = path.join(dir, start.rows[0]!.output!);
    await vi.waitFor(
      async () => {
        expect(JSON.parse(await readFile(firstFile, "utf8")).kind).toBe(
          "series-episode",
        );
      },
      { interval: 1, timeout: 4000 },
    );
    const cancelled = await runSeriesSeason({
      action: "cancel",
      run: start.run,
    });
    expect(cancelled.cancelled).toBe(true);
    const partial = await active;
    expect(partial.cancelled).toBe(true);
    expect(partial.progress.done).toBeLessThan(5);
    const done = await runSeriesSeason({ action: "resume", run: start.run });
    expect(done.progress.done).toBe(5);
    const read = await runSeriesSeason({ action: "status", run: start.run });
    expect("manifest" in read && read.manifest.episodes.length).toBe(5);
    const retry = await runSeriesSeason({
      action: "resume",
      run: start.run,
      only: ["comic"],
    });
    expect(retry.rows[4]?.reused).toBe(true);
    const changed = structuredClone(manifest);
    changed.episodes[0]!.storyboard.scenes[0]!.narration =
      "Who moved the clock?";
    const rerun = await runSeriesSeason({ action: "run", manifest: changed });
    expect(rerun.rows.map((r) => r.reused)).toEqual([
      false,
      false,
      true,
      true,
      true,
    ]);
    const ending = JSON.parse(
      await readFile(path.join(dir, rerun.rows[1]!.output!), "utf8"),
    );
    expect(ending.channel.effective.number).toBe(2);
    const comic = rerun.rows[4]!;
    const edited = JSON.parse(
      await readFile(path.join(dir, comic.output!), "utf8"),
    );
    edited.episode.mark = "Creator edit";
    await updateSeriesEpisode(comic.id!, { episode: edited });
    const collision = await runSeriesSeason({
      action: "resume",
      run: rerun.run,
      only: ["comic"],
    });
    expect(collision.rows[4]).toMatchObject({
      status: "failed",
      error: expect.stringContaining("edited"),
    });
  } finally {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  }
});

it("chains two fresh Geo drafts from a saved episode and keeps campaign retries separate", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "geo-season-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("REEL_STUDIO_HOME", path.join(dir, ".studio"));
  try {
    const ids = ["amber", "jade"];
    updateClientWork(() => ({
      ...emptyClientWork,
      active: "amber",
      clients: ids.map((id) => ({ id, name: "Map Club" })),
      campaigns: ids.map((id) => ({
        id,
        name: "City atlas",
        clientId: id,
        due: null,
        brandKitId: null,
        assetIds: [],
      })),
    }));
    const options = {
      id: "atlas",
      name: "City atlas",
      handle: "@atlas",
      accent: "#21776a",
      voiceId: "af_heart",
      style: "vintage",
      labels: "compact",
      reducedMotion: true,
      updateDefaults: false,
    } as const;
    const place = (name: string) =>
      geoBoard(name, "9:16", "Where is " + name + "?", options.style, [
        { place: name },
      ])!;
    const { channel } = geoChannelBoard(place("Suva"), options).pack;
    const original = structuredClone(fold);
    const pilot = await runSeriesCompile({
      storyboard: { ...fold, pack: { ...fold.pack, channel } },
    });
    if (!("id" in pilot)) throw Error("Missing pilot");
    const next = geoContinuation((await getSeriesEpisode(pilot.id)).json)!;
    const boards = ["Helsinki", "Tallinn"].map((name) =>
      geoChannelBoard(place(name), options, next),
    );
    const stale = await runSeriesSeason({
      action: "check",
      manifest: geoSeason("geo-atlas-2", boards),
    });
    expect(stale.rows[1]).toMatchObject({
      status: "invalid",
      error: expect.stringContaining("Stale predecessor"),
    });
    delete boards[1]!.pack.channel.previous;
    const manifest = geoSeason("geo-atlas-2", boards);
    const check = await runSeriesSeason({ action: "check", manifest });
    expect(check.progress).toMatchObject({ ready: 2, done: 0 });
    expect(Object.keys(readClientWork().links)).toEqual([
      "episode:" + pilot.id,
    ]);
    const result = await runSeriesSeason({ action: "run", manifest });
    expect(result.run).toBe(check.run);
    expect(result.progress.done).toBe(2);
    for (const [i, row] of result.rows.entries()) {
      const { json } = await getSeriesEpisode(row.id!);
      expect(json).toMatchObject({
        channel: { profile: next.profile, effective: { number: i + 2 } },
        voice: { voiceId: options.voiceId },
        scenes: [
          {
            compose: {
              elements: [
                {
                  map: {
                    style: options.style,
                    labels: options.labels,
                    reducedMotion: true,
                    stops: boards[i]!.scenes[0]!.staging.map.stops,
                  },
                },
              ],
            },
          },
        ],
      });
      expect(JSON.stringify(json)).not.toMatch(
        /Suva|Pago Pago|paper-plane|reviewedClaims|flight|raster/,
      );
    }
    const retry = await runSeriesSeason({
      action: "resume",
      run: result.run,
      only: ["map-2"],
    });
    expect(retry.rows[1]).toMatchObject({
      id: result.rows[1]!.id,
      reused: true,
    });
    updateClientWork((work) => ({ ...work, active: "jade" }));
    await expect(
      runSeriesSeason({ action: "resume", run: result.run }),
    ).rejects.toThrow(/original campaign/);
    const separate = await runSeriesSeason({ action: "run", manifest });
    expect(separate.run).not.toBe(result.run);
    expect(separate.progress.done).toBe(2);
    for (const [i, row] of result.rows.entries()) {
      const links = readClientWork().links;
      expect(links["episode:" + row.id]).toBe("amber");
      expect(links["episode:" + separate.rows[i]!.id]).toBe("jade");
    }
    expect((await getSeriesEpisode(pilot.id)).json).toEqual(pilot.episode);
    expect(fold).toEqual(original);
  } finally {
    cwd.mockRestore();
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  }
});
