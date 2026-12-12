// @vitest-environment node
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import weather from "../../examples/series/geo/weather-flow.json";
import { campaignFor, emptyClientWork, inCampaign } from "@/lib/client-work";
import { latestShows } from "@/series/continue-channels";
import {
  geoChannelBoard,
  geoContinuation,
  geoSeason,
} from "@/series/geo-channel";
import { geoBoard } from "@/series/geo-start";
import { readClientWork, updateClientWork } from "./client-work";
import { manageSeriesChannel } from "./series-channels";
import { runSeriesCompile } from "./series-compile";
import {
  getSeriesEpisode,
  listSeriesEpisodes,
  seriesEpisodeDir,
} from "./series-episodes";
import { runSeriesSeason } from "./series-season";

const first = {
  id: "atlas-east",
  name: "Island Atlas",
  handle: "@coral",
  accent: "#0a8c85",
  voiceId: "af_heart",
  style: "dark",
  labels: "compact",
  reducedMotion: true,
  updateDefaults: false,
} as const;
const other = {
  ...first,
  id: "atlas-west",
  handle: "@kelp",
  accent: "#f19933",
  voiceId: "am_michael",
  style: "vintage",
  labels: "full",
  reducedMotion: false,
} as const;
const pilot = geoBoard(
  "Two shores",
  "9:16",
  "A short crossing from Suva to Apia.",
  "dark",
  [{ place: "Suva" }, { place: "Apia" }],
)!;
const next = geoBoard(
  "One harbor",
  "1:1",
  "Find the harbor near Lisbon.",
  "physical",
  [{ point: [-9.14, 38.72], label: "Lisbon" }],
)!;
let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "geo-channel-"));
  vi.stubEnv("REEL_STUDIO_HOME", path.join(dir, ".home"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  const ids = ["east", "west"];
  updateClientWork(() => ({
    ...emptyClientWork,
    active: "east",
    clients: ids.map((id) => ({ id: "client-" + id, name: "Harbor" })),
    campaigns: ids.map((id) => ({
      id,
      name: "Winter",
      clientId: "client-" + id,
      brandKitId: "kit-" + id,
      assetIds: ["asset-" + id],
      due: null,
    })),
  }));
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});
async function save(
  storyboard: ReturnType<typeof geoChannelBoard>,
  requestKey: string,
) {
  await manageSeriesChannel({
    action: "save",
    profile: storyboard.pack.channel.profile,
  });
  const result = await runSeriesCompile({ storyboard, requestKey });
  if (!("id" in result)) throw Error("Expected a saved draft.");
  return result;
}
it("reopens same-name campaigns independently, keeps an override local, then pins new defaults and checks a season", async () => {
  const a = geoChannelBoard(pilot, first);
  const b = geoChannelBoard(pilot, other);
  const east = await save(a, "pilot");
  updateClientWork((work) => ({ ...work, active: "west" }));
  const west = await save(b, "pilot");
  expect(east.id).not.toBe(west.id);
  const links = readClientWork();
  expect(inCampaign(links, "episode:" + east.id)).toBe(false);
  expect(campaignFor(links, "episode:" + east.id)?.assetIds).toEqual([
    "asset-east",
  ]);
  expect(campaignFor(links, "episode:" + west.id)?.assetIds).toEqual([
    "asset-west",
  ]);
  const reopened = geoContinuation((await getSeriesEpisode(east.id)).json)!;
  const separate = geoContinuation((await getSeriesEpisode(west.id)).json)!;
  expect(reopened.profile).toMatchObject({
    id: first.id,
    name: first.name,
    geo: {
      style: "dark",
      labels: "compact",
      reducedMotion: true,
      aspect: "9:16",
    },
    cast: [{ voiceId: first.voiceId }],
  });
  expect(separate.profile).toMatchObject({
    id: other.id,
    name: first.name,
    geo: { style: "vintage", labels: "full", reducedMotion: false },
    cast: [{ voiceId: other.voiceId }],
  });
  expect(() => geoChannelBoard(next, other, reopened)).toThrow(/same channel/i);
  expect(() => geoSeason("winter", [a, b])).toThrow(/same Geo channel/i);

  updateClientWork((work) => ({ ...work, active: "east" }));
  const temporary = {
    ...other,
    id: first.id,
    handle: "@guest",
    style: "physical",
  } as const;
  const second = geoChannelBoard(next, temporary, reopened);
  const guest = await save(second, "guest");
  expect(guest.episode).toMatchObject({
    channel: {
      profile: reopened.profile,
      effective: { number: 2, accent: temporary.accent },
    },
    brand: { handle: "@guest", colors: { accent: temporary.accent } },
    voice: { voiceId: temporary.voiceId },
    scenes: [
      {
        compose: {
          elements: [
            {
              map: { style: "physical", labels: "full", reducedMotion: false },
            },
          ],
        },
      },
    ],
  });
  const afterGuest = geoContinuation((await getSeriesEpisode(guest.id)).json)!;
  expect(afterGuest.profile).toEqual(reopened.profile);
  const third = geoChannelBoard(pilot, first, afterGuest);
  const resumed = await save(third, "resumed");
  expect(resumed.episode).toMatchObject({
    brand: { handle: first.handle, colors: { accent: first.accent } },
    voice: { voiceId: first.voiceId },
    channel: { effective: { number: 3 } },
    scenes: [
      {
        compose: {
          elements: [
            { map: { style: "dark", labels: "compact", reducedMotion: true } },
          ],
        },
      },
    ],
  });
  const fourth = geoChannelBoard(
    next,
    { ...temporary, updateDefaults: true },
    geoContinuation(resumed.episode),
  );
  const updated = await save(fourth, "changed");
  const pin = geoContinuation(updated.episode)!;
  expect(pin.profile).toMatchObject({
    id: first.id,
    revision: 2,
    handle: "@guest",
    geo: { style: "physical", aspect: "1:1" },
  });
  expect(
    await manageSeriesChannel({ action: "get", id: first.id, revision: 1 }),
  ).toEqual({ profile: reopened.profile });
  expect(await manageSeriesChannel({ action: "get", id: first.id })).toEqual({
    profile: pin.profile,
  });
  expect(await manageSeriesChannel({ action: "get", id: other.id })).toEqual({
    profile: separate.profile,
  });
  expect(
    geoChannelBoard(next, { ...temporary, updateDefaults: true }, pin).pack
      .channel.profile.revision,
  ).toBe(2);
  const manifest = geoSeason("winter", [a, second, third, fourth]);
  const check = await runSeriesSeason({ action: "check", manifest });
  expect(check.rows.map((row) => row.status)).toEqual([
    "ready",
    "ready",
    "ready",
    "ready",
  ]);
  expect(check.rows[1]?.depends).toEqual([manifest.episodes[0]!.key]);
  const shows = latestShows(await listSeriesEpisodes());
  expect(shows.map((row) => row.id).sort()).toEqual(
    [west.id, updated.id].sort(),
  );
  expect((await getSeriesEpisode(east.id)).json).toEqual(east.episode);
  expect((await getSeriesEpisode(west.id)).json).toEqual(west.episode);
});

it("requires explicit relinking on retry and starts a new subject without reusing files, approvals or route data", async () => {
  const board = geoChannelBoard(pilot, first);
  const original = await save(board, "episode");
  const bytes = await sharp({
    create: { width: 96, height: 64, channels: 3, background: "#236648" },
  })
    .png()
    .toBuffer();
  const file = "media/private-shore.png";
  const raster = {
    file,
    kind: "synthetic",
    credit: "Private sketch",
    rights: "Pilot only",
    sha256: createHash("sha256").update(bytes).digest("hex"),
    projection: "equirectangular",
    extent: [165, -30, -150, 0],
  };
  const data = weather.scenes[0]!.staging.map;
  const scene = board.scenes[0]!;
  const storyboard = {
    ...board,
    pack: {
      ...board.pack,
      evidence: {
        ...weather.pack.evidence,
        reviewedClaims: ["cargo"],
        claims: [
          {
            id: "cargo",
            text: "The crates are fictional.",
            references: [{ sourceId: "paper-harbor", excerptId: "crates" }],
          },
        ],
      },
    },
    scenes: [
      {
        ...scene,
        staging: {
          ...scene.staging,
          map: {
            ...scene.staging.map,
            raster,
            data: data.data,
            date: "2026-01-02",
            sources: data.sources,
          },
        },
      },
    ],
  };
  const edit = { id: original.id, revision: original.revision, storyboard };
  await expect(runSeriesCompile(edit)).rejects.toThrow(/relink.*vector/i);
  expect((await getSeriesEpisode(original.id)).json).toEqual(original.episode);
  const root = seriesEpisodeDir(original.id);
  await mkdir(path.join(root, "media"), { recursive: true });
  await writeFile(path.join(root, file), bytes);
  const retry = await runSeriesCompile(edit);
  expect(retry.mediaSlots).toMatchObject([
    { slot: "geo-raster", sha256: raster.sha256 },
  ]);
  const saved = (await getSeriesEpisode(original.id)).json;
  expect(saved).toMatchObject({
    evidence: { reviewedClaims: ["cargo"] },
    scenes: [
      { compose: { elements: [{ map: { raster, date: "2026-01-02" } }] } },
    ],
  });
  const fresh = geoChannelBoard(next, first, geoContinuation(saved));
  const sequel = await save(fresh, "sequel");
  expect(sequel.episode).toMatchObject({
    channel: { effective: { number: 2 } },
    scenes: [
      {
        compose: {
          elements: [{ map: { stops: next.scenes[0]!.staging.map.stops } }],
        },
      },
    ],
  });
  expect(sequel.mediaSlots).toEqual([]);
  expect(JSON.stringify(sequel.episode)).not.toMatch(
    /Suva|Apia|private-shore|Private sketch|Pilot only|workshop|2026-01-02|reviewedClaims|cargo|paper-harbor/,
  );
  expect((await getSeriesEpisode(original.id)).json).toEqual(saved);
});
