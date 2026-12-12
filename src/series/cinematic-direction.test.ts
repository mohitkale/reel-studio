import { expect, it } from "vitest";
import board from "../../examples/series/storyboards/from-dew-to-orbit.json";
import { compileSeries } from "./compile";
import { directShots } from "./cinematic";
import { cinematicSettings, cinematicShot } from "./cinematic-schema";
import { draftSceneTiming, scenePreviewPage } from "./preview";
import { voiceEpisode } from "./voice";

it("directs each public scene, scores the reveal and carries the opening pose", async () => {
  const { episode } = compileSeries(board);
  expect(episode.scenes.map((s) => s.hold)).toEqual([2, 2, 4]);
  const plan = episode.scenes.map((s) => s.compose!.elements[0]);
  expect(plan[2]).toMatchObject({
    direction: {
      startBeat: 8,
      shot: { subject: "planet" },
      previous: { subject: "crystal" },
      returnTo: { subject: "droplet" },
    },
  });
  expect(episode.score.moments.find((m) => m.type === "braam")?.scene).toBe(
    "s03",
  );
  const { timeline } = await voiceEpisode(episode, async () => {
    throw Error("Unexpected speech");
  });
  expect(timeline.scenes.map((s) => s.start)).toEqual([0, 2, 4]);
  expect(timeline.total).toBe(8);
  const scene = episode.scenes[1]!;
  const html = scenePreviewPage({
    episode,
    sceneId: scene.id,
    timing: draftSceneTiming(scene),
    kit: "/kit",
  });
  expect(html).toContain("/kit/cinematic-world.js");
  expect(html).toContain("/kit/cinematic-shot.js");
  expect(compileSeries(episode).episode).toEqual(episode);
});

it("retimes arbitrary shots including one-beat cuts and honours motion and mute choices", () => {
  const revise = structuredClone(board);
  revise.pack.cinematic.bpm = 180;
  revise.scenes[0]!.staging.shot.beats = 1;
  revise.scenes[2]!.staging.shot.subject = "bloom";
  const { episode } = compileSeries({
    ...revise,
    reduceMotion: true,
    music: "none",
    sfx: "off",
  });
  expect(episode.scenes[0]?.hold).toBeCloseTo(1 / 3);
  expect(episode.scenes[2]?.compose?.elements[0]).toMatchObject({
    motion: 0,
    direction: { shot: { subject: "bloom" }, startBeat: 5 },
  });
  expect(episode.score).toMatchObject({ musicVolume: 0, sfxVolume: 0 });
});
it("rejects unsafe or ambiguous direction at the public input path", () => {
  for (const [patch, key] of [
    [{ beats: 0 }, "beats"],
    [{ subject: "<script>" }, "subject"],
    [{ camera: { movement: "custom" } }, "camera/path"],
    [{ camera: { speedRamp: [1, -1, 1] } }, "camera/speedRamp"],
    [
      {
        camera: {
          movement: "custom",
          path: [0, 0].map((at) => ({
            at,
            yaw: 0,
            pitch: 0,
            roll: 0,
            zoom: 1,
            focus: [0, 0],
          })),
        },
      },
      "camera/path/1/at",
    ],
  ] as const) {
    const s = board.scenes[0]!;
    expect(() =>
      compileSeries({
        ...board,
        scenes: [{ ...s, staging: { shot: { ...s.staging.shot, ...patch } } }],
      }),
    ).toThrow("/scenes/0/staging/shot/" + key);
  }
  expect(() =>
    compileSeries({
      ...board,
      scenes: [board.scenes[0], { ...board.scenes[1], staging: {} }],
    }),
  ).toThrow("/scenes/1/staging/shot");
  expect(() =>
    compileSeries({ ...board, pack: { id: "recipe-explainer", version: 1 } }),
  ).toThrow("/scenes/0/staging/shot");
});
it("preserves the time grid when reordering and handles the longest cut list", () => {
  const shots = Array.from({ length: 30 }, (_, i) => ({
    id: "s" + String(i + 1).padStart(2, "0"),
    shot: cinematicShot.parse(board.scenes[i % 3]!.staging.shot),
  }));
  const settings = cinematicSettings.parse({ bpm: 98.36 });
  const a = directShots(shots, settings, 12),
    b = directShots(shots.reverse(), settings, 12);
  expect(a.beats).toBe(b.beats);
  expect(b.moments.length).toBeLessThanOrEqual(60);
  expect(b.scenes[0]!.element.direction.shot.subject).toBe("planet");
  expect(b.scenes[0]!.element.direction.previous).toBeUndefined();
});

it("revises the source, adjacent cuts and score together without overwriting manual layers", async () => {
  const { editDirection, readDirection } = await import("./cinematic-edit");
  const original = {
    ...compileSeries(board).episode,
    authoring: { source: board, lockedScenes: [] },
  };
  const data = readDirection(original)!;
  const updated = editDirection(original, {
    settings: { ...data.settings, bpm: 96 },
    change: {
      index: 0,
      shot: { ...data.shots[0]!, subject: "bloom", beats: 6 },
    },
  });
  expect(updated.scenes[0]!.hold).toBe(3.75);
  expect(updated.authoring.source.scenes[0]?.staging.shot.subject).toBe(
    "bloom",
  );
  expect(board.scenes[0]?.staging.shot.subject).toBe("droplet");
  const { authoring, ...episode } = updated;
  expect(compileSeries(authoring.source).episode).toEqual(episode);
  const reordered = editDirection(updated, {
    scenes: [...updated.scenes].reverse(),
  });
  expect(reordered.authoring.source.scenes[0]?.staging.shot.subject).toBe(
    "planet",
  );
  expect(reordered.scenes[2]?.compose?.elements[0]).toMatchObject({
    direction: { returnTo: { subject: "planet" } },
  });
  const edited = {
    ...updated,
    scenes: updated.scenes.map((s) => ({
      ...s,
      compose: {
        ...s.compose,
        elements: [
          ...s.compose!.elements,
          { type: "title", text: "My custom overlay" },
        ],
      },
      sfx: [...s.sfx, [1, "bell", 1, 0.4]],
    })),
  };
  const retimed = editDirection(edited, {
    settings: { ...data.settings, bpm: 119.81 },
  });
  expect(retimed.scenes[0]?.compose.elements[1]).toMatchObject({
    text: "My custom overlay",
  });
  expect(retimed.scenes[0]?.sfx.at(-1)).toEqual([1, "bell", 1, 0.4]);
});

it("shares consecutive frame boundaries between draft and export at fractional tempos", async () => {
  const { draftTimeline } = await import("./draft");
  const sample = structuredClone(board);
  sample.pack.cinematic.bpm = 180;
  sample.scenes.forEach((s) => (s.staging.shot.beats = 1));
  const { episode } = compileSeries(sample);
  const { timeline } = await voiceEpisode(episode, async () => {
    throw Error("Unexpected speech");
  });
  expect(timeline).toEqual(draftTimeline(episode));
  expect(timeline.scenes.map((s) => s.dur)).toEqual([0.333, 0.334, 0.333]);
  expect(timeline.total).toBe(1);
});

it("mirrors a reviewed soundtrack and local inset into editable source and removes them cleanly", async () => {
  const { editDirection, readDirection } = await import("./cinematic-edit");
  const draft = {
    ...compileSeries(board).episode,
    authoring: { source: board, lockedScenes: [] },
  };
  const { settings } = readDirection(draft)!;
  const soundtrack = {
    file: "media/beat-" + "b".repeat(64) + ".wav",
    downbeat: 0.12,
  };
  const slot = {
    id: "cover",
    file: "media/cover.png",
    fallback: "prop-camera",
  };
  const saved = editDirection(draft, {
    settings: { ...settings, bpm: 102.5, soundtrack },
    media: { index: 1, slot },
  });
  const compiled = compileSeries(saved.authoring.source).episode;
  expect(compiled.score.soundtrack).toEqual(soundtrack);
  expect(compiled.scenes[1]?.mediaSlot).toEqual(slot);
  expect(compiled.score.bpm).toBe(102.5);
  const removed = editDirection(saved, { settings, media: { index: 1 } });
  const clean = compileSeries(removed.authoring.source).episode;
  expect(clean.score.soundtrack).toBeUndefined();
  expect(clean.scenes[1]?.mediaSlot).toBeUndefined();
  expect(() =>
    compileSeries({
      ...board,
      scenes: [
        {
          ...board.scenes[0],
          staging: {
            ...board.scenes[0]!.staging,
            mediaSlot: { ...slot, box: [300, 400, 600, 400] },
          },
        },
      ],
    }),
  ).toThrow("/scenes/0/staging/mediaSlot/box");
});
