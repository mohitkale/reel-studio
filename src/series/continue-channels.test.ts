import { expect, it } from "vitest";
import {
  defaultStyle,
  exampleCopy,
  starterBoard,
  starters,
  type StarterStyle,
} from "./channel-starters";
import { compileSeries } from "./compile";
import {
  latestShows,
  showSummary,
  starterContinuation,
} from "./continue-channels";
import { defaultSkit, skitBoard } from "./skit";
import { startShow } from "./skit-show";

const food = starters.find((s) => s.id === "food")!;
const pilot = compileSeries(
  starterBoard(food, exampleCopy(food), defaultStyle(food), "Weekend kitchen"),
).episode;
const skit = compileSeries(
  startShow(skitBoard("Skit", "9:16", defaultSkit), "Weekend kitchen"),
).episode;

it("recovers the actual style, starter and continuation from compiled episodes", () => {
  const style: StarterStyle = {
    look: "Spotlight",
    voiceId: "am_michael",
    speed: 1.12,
    format: "1:1",
    captionStyle: "karaoke",
    music: false,
  };
  const saved = compileSeries(
    starterBoard(food, exampleCopy(food), style, "Weekend kitchen"),
  ).episode;
  const next = starterContinuation(saved)!;
  expect(next).toEqual({ starter: food, style, previous: saved.channel });
  const sequel = compileSeries(
    starterBoard(
      next.starter,
      exampleCopy(next.starter),
      next.style,
      next.previous.profile.name,
      next.previous,
    ),
  ).episode;
  expect(showSummary(sequel)).toEqual({
    id: saved.channel!.profile.id,
    name: "Weekend kitchen",
    number: 2,
    kind: food.name,
  });
  expect(starterContinuation(pilot)?.style).toEqual(defaultStyle(food));
});

it("exposes only the show label and position for eligible two-speaker skits", () => {
  expect(starterContinuation(skit)).toBeUndefined();
  expect(showSummary(skit)).toEqual({
    id: skit.channel!.profile.id,
    name: "Weekend kitchen",
    number: 1,
    kind: "Stickman skit",
  });
  expect(showSummary({ ...skit, cut: {} })).toBeUndefined();
});

it("ignores ordinary shorts, cuts, unknown starters and broken continuation records", () => {
  const channel = pilot.channel!;
  for (const raw of [
    undefined,
    {},
    { ...pilot, channel: undefined },
    { ...pilot, cut: {} },
    { ...pilot, scenes: [{ slug: "starter-unknown" }] },
    {
      ...pilot,
      channel: {
        ...channel,
        continuation: { ...channel.continuation, channel: "other" },
      },
    },
    {
      ...pilot,
      channel: {
        ...channel,
        continuation: { ...channel.continuation, number: 2 },
      },
    },
    { ...pilot, voice: { voiceId: "remote", speed: 2 } },
  ]) {
    expect(starterContinuation(raw)).toBeUndefined();
    expect(showSummary(raw)).toBeUndefined();
  }
});

it("chooses the furthest episode and newest tie by channel ID without reordering the library", () => {
  const show = showSummary(pilot)!;
  const rows = [
    { id: "edited-pilot", updatedAt: "2026-01-06", show },
    { id: "unrelated", updatedAt: "2026-01-05" },
    { id: "same-name", updatedAt: "2026-01-04", show: showSummary(skit) },
    { id: "alternate", updatedAt: "2026-01-02", show: { ...show, number: 2 } },
    { id: "second", updatedAt: "2026-01-03", show: { ...show, number: 2 } },
  ];
  const latest = latestShows(rows);
  expect(latest.map((row) => [row.id, row.show.number])).toEqual([
    ["same-name", 1],
    ["second", 2],
  ]);
  expect(rows[0].id).toBe("edited-pilot");
  expect(latestShows([...rows].reverse())).toEqual(latest);
});

it.each(["still", "classic"] as const)(
  "continues a %s opener after a file round trip, even with B-roll",
  (motion) => {
    const style = {
      ...defaultStyle(food),
      motion,
      accent: "#ffbd86",
      handle: "@weekend",
    };
    const { episode } = compileSeries(
      starterBoard(food, exampleCopy(food), style, "Weekend kitchen"),
    );
    const saved = JSON.parse(JSON.stringify(episode));
    saved.scenes[0].compose.elements.unshift({
      type: "media",
      src: "media/food.jpg",
    });
    const { starter, style: restored, previous } = starterContinuation(saved)!;
    expect(restored).toEqual(style);
    const next = compileSeries(
      starterBoard(
        starter,
        exampleCopy(starter),
        restored,
        "Weekend kitchen",
        previous,
      ),
    ).episode;
    expect(next.brand).toMatchObject({
      handle: style.handle,
      colors: { accent: style.accent },
    });
    expect(next.scenes[2].compose!.elements[0]).toMatchObject({
      by: style.handle,
    });
    expect(next.channel?.profile.revision).toBe(1);
    const opener = next.scenes[0].compose!.elements[0];
    if (motion === "still")
      expect(opener).toMatchObject({
        illustration: { subject: "food", episode: 2, still: true },
      });
    else expect(opener).not.toHaveProperty("illustration");
    const changed = starterBoard(
      starter,
      exampleCopy(starter),
      { ...restored, handle: "" },
      "",
      previous,
    );
    expect(changed.pack.channel?.profile.revision).toBe(2);
    expect(changed.pack.channel?.profile.handle).toBeUndefined();
    expect(episode.channel?.profile.handle).toBe(style.handle);
  },
);

it("separates identically named channels, replays a draft and advances just one", () => {
  const create = (handle: string, id?: string) =>
    starterBoard(
      food,
      exampleCopy(food),
      { ...defaultStyle(food), handle },
      "Weekly Tips",
      undefined,
      id,
    );
  const a = create("@north"),
    b = create("@south");
  expect(create("@north", a.pack.channel!.profile.id)).toEqual(a);
  const first = compileSeries(a).episode,
    other = compileSeries(b).episode;
  expect(compileSeries(JSON.parse(JSON.stringify(a))).episode).toEqual(first);
  const next = starterContinuation(first)!;
  const sequel = compileSeries(
    starterBoard(food, exampleCopy(food), next.style, "", next.previous),
  ).episode;
  const rows = [first, other, sequel].map((ep, i) => ({
    id: String(i),
    updatedAt: String(i),
    show: showSummary(ep),
  }));
  expect(
    latestShows(rows).map(({ show }) => [show.brand, show.number]),
  ).toEqual([
    ["@north", 2],
    ["@south", 1],
  ]);
});
it("keeps ambiguous older pilots selectable and forks without mutating either", () => {
  const rows = ["@north", "@south"].map((handle, id) => {
    const episode = compileSeries(
      starterBoard(
        food,
        exampleCopy(food),
        { ...defaultStyle(food), handle },
        "Weekly Tips",
        undefined,
        "guide-abc",
      ),
    ).episode;
    return {
      id: String(id),
      updatedAt: String(id),
      show: showSummary(episode),
      episode,
    };
  });
  const latest = latestShows(rows);
  expect(latest.map((x) => x.show.ambiguous)).toEqual([true, true]);
  const next = starterContinuation(latest[0].episode)!;
  expect(
    starterBoard(food, exampleCopy(food), next.style, "Weekly Tips").pack
      .channel!.profile.id,
  ).not.toBe("guide-abc");
  expect(rows.every((r) => r.episode.channel?.profile.id === "guide-abc")).toBe(
    true,
  );
});

it.each([
  { provider: "elevenlabs", language: "en", voiceId: "a".repeat(20), speed: 1 },
  {
    provider: "cartesia",
    language: "hi",
    voiceId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    speed: 1,
  },
  { provider: "kokoro", voiceId: "hf_alpha", speed: 1 },
])(
  "keeps a $provider episode discoverable and asks before replacing the voice",
  (voice) => {
    const saved = { ...pilot, voice };
    const next = starterContinuation(saved)!;
    expect(next.replacementFor).toMatchObject(voice);
    expect(showSummary(saved)).toEqual(showSummary(pilot));
    const sequel = compileSeries(
      starterBoard(food, exampleCopy(food), next.style, "", next.previous),
    ).episode;
    expect(sequel.voice.voiceId).toBe("af_heart");
    expect(sequel.channel?.continuation.number).toBe(2);
    expect(saved.voice).toEqual(voice);
  },
);
