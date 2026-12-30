import { expect, it } from "vitest";
import dance from "../../examples/series/storyboards/one-more-turn.json";
import { explodeRecipes } from "@/series/compose/recipes";
import { reelAdvice } from "@/series/reel-review";
import { compileSeries } from "@/series/compile";
import { creatorFormats, creatorReel, reelExample } from "@/series/creator-reel";
import { draftTimeline } from "@/series/draft";
import { episodeCues } from "@/series/score";
import { episodeSchema } from "@/series/schema";
import { formatComposition } from "@/series/formats";
import { transitionInto } from "@/series/transitions";
import { sceneAudioKey } from "@/series/preview";
import { buildHyperframesCompositionHtml } from "@/engines/hyperframes/build-composition";
import { resolveReelSfxCues } from "@/lib/sfx-cues";
import { lintStoryboard } from "@/storyboard/lint";
import { storyboardToReelProps } from "@/production/storyboard-reel";
import { directReel, planVisualDirection } from "./visual-director";
import { defaultBrandTokens } from "./tokens";

// Keep the timing and subject cues under test independent of starter content.
const story = {
  version: 1, title: "Director timing", format: "9:16", motionFlow: "auto",
  pack: { id: "recipe-explainer", version: 1 },
  scenes: [
    ["Train ticket", "A train ticket is on the desk."],
    ["Ticket savings", "The savings cover the price of a ticket."],
    ["But the fare changed", "But there are only a few coins left."],
    ["How much time remains?", "Look at the clock on the wall."],
    ["Window seats", "Two seats are available by the window."],
    ["Departure", "The train has left the station."],
  ].map(([headline, narration], i) => ({
    type: i ? "statement" : "hook", headline: headline!, narration: narration!,
  })),
};

const scenes = story.scenes.map((s, index) => ({
  id: "s" + index, templateId: "hf-statement", text: s.headline,
  spokenText: s.narration, emphasis: [], hideText: false,
}));
const timeline = scenes.map((s, i) => ({ sceneId: s.id, startFrame: 90 * i, durationFrames: 90 }));

it("plans context, holds detail, and uses the same shot list across seeks", () => {
  const plan = directReel(scenes, timeline, 30);
  expect(plan.map(s => s.beat)).toEqual(["opening", "setup", "turn", "question", "reveal", "close"]);
  expect(plan[1]).toMatchObject({ repeated: true, cut: "dissolve" });
  expect(plan[1]!.arrange).not.toBe(plan[0]!.arrange);
  expect(plan[2]).toMatchObject({ cut: "wipe", sound: "swipe" });
  expect(plan[3]!.camera).toBe("push");
  expect(plan[4]).toMatchObject({ cut: "zoom", sound: "soft-hit" });
  expect(plan[5]!.camera).toBe("hold");
  const short = timeline.map((beat, i) => i === 2 ? { ...beat, durationFrames: 15 } : beat);
  expect(directReel(scenes, short, 30)[2]).toMatchObject({ cut: "cut", camera: "hold" });
  const rows = planVisualDirection([{ type: "chart", dense: true, text: "Sales", seconds: 3 }]);
  expect(rows[0]).toMatchObject({ beat: "proof", camera: "hold" });
  expect(rows[0]!.sound).toBeUndefined();
  const locked = scenes.map((scene, i) => i === 2 ? { ...scene, locks: { scene: true, copy: false, assets: false } } : scene);
  expect(directReel(locked, timeline, 30).slice(2, 4).map(s => s.cut)).toEqual(["original", "original"]);
  expect(directReel(scenes, timeline, 30)).toEqual(plan);
});

it("carries video JSON through the standard composition and respects reduced motion", () => {
  const { pack: _pack, ...video } = story;
  const result = lintStoryboard(video);
  expect(result.errors).toEqual([]);
  const { props } = storyboardToReelProps(result.storyboard!);
  expect(props.tokens.motionFlow).toBe("auto");
  const html = buildHyperframesCompositionHtml(props, { producerMode: true });
  expect(html).toContain('data-beat="question" data-lens="push"');
  expect(html).toContain('data-beat="reveal"');
  const quiet = buildHyperframesCompositionHtml({
    scenes, timeline, fps: 30, tokens: { ...defaultBrandTokens, motionFlow: "auto", reduceMotion: true },
  }, { producerMode: true });
  expect(quiet).not.toContain('data-lens="');
});

it("keeps a reveal in an isolated preview and respects a restored Series boundary", () => {
  const previewShot = directReel(scenes, timeline, 30)[4]!;
  const html = buildHyperframesCompositionHtml({
    scenes: [scenes[4]!], timeline: [{ ...timeline[4]!, startFrame: 0 }],
    previewShot, fps: 30, tokens: { ...defaultBrandTokens, motionFlow: "auto" },
  }, { producerMode: true });
  expect(html).toContain('data-beat="reveal"');
  const { episode } = compileSeries(story);
  const restored = { ...episode.scenes[1]!, director: undefined };
  expect(transitionInto(episode.scenes[2], restored)).toBeUndefined();
  expect(transitionInto({ ...episode.scenes[2]!, compose: {
    ...episode.scenes[2]!.compose!, transition: "wipe",
  } }, restored)?.type).toBe("wipe");
});

it("aligns bundled effect peaks to the picture and preserves creators' sound cues and mutes", () => {
  const options = { scenes, timeline, fps: 30, sfxEnabled: true, sfxJson: null, autoDirector: true };
  const cues = resolveReelSfxCues(options);
  const swipe = cues.find(c => c.url.endsWith("swipe.wav"))!;
  expect(swipe.startFrame + Math.round(0.185 * 30)).toBe(180 + Math.round(0.38 * 30));
  expect(resolveReelSfxCues({ ...options, sfxEnabled: false })).toEqual([]);
  const saved = resolveReelSfxCues({ ...options, sfxJson: JSON.stringify({ cues: [
    { sceneId: "s2", sfxId: "click", volume: 0.35, offsetSeconds: 0.6, locked: true },
  ] }) });
  expect(saved.some(c => c.url.endsWith("swipe.wav"))).toBe(false);
  expect(saved.find(c => c.url.endsWith("click.wav"))).toMatchObject({ startFrame: 198, volume: 0.35 });
});

it("applies the Series plan, keeps original compositions and caches only audible edits", () => {
  const ep = compileSeries(story).episode;
  const base = compileSeries({ ...story, motionFlow: undefined }).episode;
  expect(ep.scenes.map(s => s.compose)).toEqual(base.scenes.map(s => s.compose));
  expect(episodeSchema.parse(ep)).toEqual(ep);
  expect(transitionInto(ep.scenes[2])?.type).toBe("wipe");
  expect(transitionInto(ep.scenes[4])?.type).toBe("zoom-through");
  const markup = formatComposition(ep.scenes[2]!, "9:16", { prev: ep.scenes[1], next: ep.scenes[3] });
  expect(markup).toContain('"beat":"turn"');
  expect(sceneAudioKey(ep, ep.scenes[2]!)).not.toBe(sceneAudioKey(base, base.scenes[2]!));
  expect(ep.scenes[1]!.director?.musicBed).toBe(true);
  expect(sceneAudioKey(ep, ep.scenes[1]!)).not.toBe(sceneAudioKey(base, base.scenes[1]!));
  const noMusic = compileSeries({ ...story, music: "none" }).episode;
  expect(noMusic.scenes.every(s => !s.director?.musicBed)).toBe(true);
  const dry = compileSeries({ ...story, music: "none", motionFlow: undefined }).episode;
  expect(sceneAudioKey(noMusic, noMusic.scenes[1]!)).toBe(sceneAudioKey(dry, dry.scenes[1]!));
  const clock = draftTimeline(ep);
  expect(episodeCues(ep, clock).some(c => c.type === "whoosh" &&
    c.t === clock.scenes[2]!.start + ep.scenes[2]!.director!.land)).toBe(true);
  const locked = compileSeries({ ...story, scenes: story.scenes.map((s, i) =>
    i === 2 ? { ...s, staging: { locked: true } } : s) }).episode;
  expect(locked.scenes[2]!.director).toBeUndefined();
  expect(transitionInto(locked.scenes[3])).toBeUndefined();
  const silent = compileSeries({ ...story, sfx: "off" }).episode;
  expect(episodeCues(silent, draftTimeline(silent))).toEqual([]);
});

it("illustrates plain story cards on the first frame and leaves explicit copy alone", () => {
  const ep = compileSeries(story).episode;
  expect(ep.scenes.map(s => s.director?.illustration)).toEqual([
    "rail-ticket", "savings", "coins", "clock", "window-seats", "train",
  ]);
  const shot = formatComposition(ep.scenes[2]!, "9:16", { prev: ep.scenes[1], next: ep.scenes[3] });
  expect(shot).toContain('"type":"illustrated-title"');
  expect(shot).toContain('"in":0');
  const withBody = compileSeries({ ...story, scenes: story.scenes.map(s =>
    ({ ...s, body: "An authored detail" })) }).episode;
  expect(withBody.scenes.every(s => !s.director?.illustration)).toBe(true);
  expect(formatComposition(withBody.scenes[1]!, "9:16", {})).toContain("An authored detail");
});

it("keeps illustrated scenes and music in sync with Explode and editor advice", () => {
  const ep = compileSeries({ ...story, sfx: "off" }).episode;
  expect(explodeRecipes(ep.scenes[3]!, "9:16").compose).toMatchObject({
    elements: [{ type: "illustrated-title", illustration: { subject: "clock" } }],
  });
  expect(reelAdvice(ep).join(" ")).not.toContain("No backing music");
});

it.each([...creatorFormats, "board" as const])("directs %s without changing the script or overwriting the mix", (format) => {
  const input = { ...reelExample(format), energy: "Voice only" as const };
  const base = creatorReel(input);
  const edited = creatorReel({ ...input, autoDirector: true });
  expect(edited.scenes.some(s => s.director)).toBe(true);
  expect(edited.scenes.map(({ director: _d, ...scene }) => scene)).toEqual(base.scenes);
  expect(episodeCues(edited, draftTimeline(edited))).toEqual([]);
});

it("keeps illustrated choreography and authored camera cues intact", () => {
  const ep = compileSeries({ ...dance, motionFlow: "auto" }).episode;
  const original = compileSeries(dance).episode;
  expect(ep.scenes[0]!.director?.flow).toBeDefined();
  expect(ep.scenes[0]!.director?.sound).toBeUndefined();
  expect(ep.scenes[0]!.world).toEqual(original.scenes[0]!.world);
});
