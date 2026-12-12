import { expect, it } from "vitest";
import { geoBoard } from "./geo-start";
import { geoChannelBoard, geoContinuation, geoSeason } from "./geo-channel";
import { compileSeries } from "./compile";
import { latestShows, showSummary } from "./continue-channels";

const options = {
  id: "harbor",
  name: "Harbor",
  handle: "@harbor",
  accent: "#3789ff",
  style: "dark",
  labels: "full",
  reducedMotion: false,
  voiceId: "af_heart",
  updateDefaults: false,
} as const;
const pilot = geoBoard("My map", "1:1", "Arrive in Suva.", "dark", [
  { place: "Suva" },
])!;
const board = geoChannelBoard(pilot, options);
const saved = compileSeries(board).episode;
const previous = geoContinuation(saved)!;
const fresh = geoBoard("Elsewhere", "9:16", "Begin in Quito.", "political", [
  { place: "Quito" },
])!;
const change = {
  ...options,
  accent: "#ff8800",
  handle: "@elsewhere",
  style: "vintage",
  voiceId: "am_michael",
  labels: "compact",
  reducedMotion: true,
} as const;

it("keeps defaults pinned across a single episode and updates only on request", () => {
  const edited = geoChannelBoard(fresh, change, previous);
  const second = compileSeries(edited).episode;
  expect(second.channel?.profile).toEqual(saved.channel!.profile);
  expect(second.brand).toMatchObject({
    handle: change.handle,
    colors: { accent: change.accent },
  });
  expect(second.voice.voiceId).toBe(change.voiceId);
  expect(second.scenes[0]!.compose!.elements[0]).toMatchObject({
    map: { style: "vintage", reducedMotion: true },
  });
  expect(JSON.stringify(edited)).not.toContain("Suva");
  const updated = compileSeries(
    geoChannelBoard(
      fresh,
      { ...change, updateDefaults: true },
      geoContinuation(second),
    ),
  ).episode;
  expect(updated.channel?.profile).toMatchObject({
    id: options.id,
    revision: 2,
    geo: {
      style: "vintage",
      aspect: "9:16",
      labels: "compact",
      reducedMotion: true,
    },
  });
  expect(saved.channel?.profile.revision).toBe(1);
  expect(geoContinuation({ ...saved, cut: {} })).toBeUndefined();
});
it("distinguishes matching names and never joins a season to another channel", () => {
  const other = geoChannelBoard(pilot, { ...options, id: "second" });
  const shows = latestShows(
    [saved, compileSeries(other).episode].map((s, i) => ({
      id: String(i),
      updatedAt: "today",
      show: showSummary(s),
    })),
  );
  expect(shows.map((s) => s.show.id).sort()).toEqual(["harbor", "second"]);
  expect(() => geoSeason("trips", [board, other])).toThrow(/same Geo/);
  expect(
    geoSeason("trips", [board, geoChannelBoard(fresh, options, previous)])
      .episodes[1]?.sequelOf,
  ).toBe("map-1");
});
