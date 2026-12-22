// @vitest-environment node
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import fixture from "../../examples/series/continuations/second-cup.json";
import { runSeriesCompile } from "./series-compile";
import { scriptBoard, splitScript } from "@/series/script";
import { scriptSources } from "@/series/outline-source";
import { scriptSequel, sequelTitle } from "@/series/script-sequel";
import { episodeSchema } from "@/series/schema";
import { MYSTERY, OUTLINE, SCRIPT } from "@/series/plan.fixtures";

vi.mock("@/library/repositories/production-jobs", () => ({
  enqueueProductionJob: vi.fn(),
  getProductionJob: vi.fn(async () => null),
  upsertProductionJobStep: vi.fn(),
}));

const planner = await import("@/library/series-planner");
const store = await import("@/library/series-episodes");

const repo = process.cwd();
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "reel-series-plan-"));
  mkdirSync(path.join(dir, "examples", "series"), { recursive: true });
  mkdirSync(path.join(dir, "docs"), { recursive: true });
  for (const f of [
    "glimpse-s1e01.json",
    "glimpse-s1e02.json",
    "glimpse-s1e03.json",
    "stickman-pilot.json",
    "stickman-demo.json",
    "stickman-two-demo.json",
    "story-demo.json",
    "chat-story-demo.json",
  ])
    copyFileSync(
      path.join(repo, "examples", "series", f),
      path.join(dir, "examples", "series", f),
    );
  copyFileSync(
    path.join(repo, "docs", "SERIES.md"),
    path.join(dir, "docs", "SERIES.md"),
  );
  vi.spyOn(process, "cwd").mockReturnValue(dir);
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

it("keeps edited scripts eligible for sequels after save and reopen", async () => {
  const cards = splitScript("Find a tab.\n\nOpen it.");
  const storyboard = scriptBoard("Tab tips", "9:16", cards);
  const first = await runSeriesCompile({ storyboard });
  if (!("id" in first)) throw Error("Expected a saved reel");
  const edited = episodeSchema.parse(first.episode);
  expect(edited.episode.scriptInput).toBe("headlines");
  edited.voice = { voiceId: "af_bella", speed: 1 };
  edited.scenes[0]!.slug = "hook";
  edited.scenes.push({ ...edited.scenes[1]!, id: "s03", slug: "new-scene" });
  await store.updateSeriesEpisode(first.id, { episode: edited });
  const reopened = await store.getSeriesEpisode(first.id);
  expect(reopened.ok).toBe(true);
  expect(scriptSequel(reopened.json)).toMatchObject({ number: 2, voice: "af_bella" });

  // Before the explicit input flag, the editor still saved the original board.
  delete edited.episode.scriptInput;
  expect(scriptSequel(edited)).toBeUndefined();
  const legacy = { ...edited, authoring: { source: storyboard, lockedScenes: [] } };
  await store.updateSeriesEpisode(first.id, { episode: legacy });
  const next = await runSeriesCompile({
    storyboard: scriptBoard(sequelTitle("Tab tips", 1, 2, "Find"), "9:16", cards),
    continueScriptFrom: first.id,
  });
  expect(next.episode).toMatchObject({ voice: edited.voice });
  expect(scriptSources(await store.listSeriesEpisodes(), first.id)).toMatchObject([
    { number: 3, voice: "af_bella" }, { id: first.id, number: 3 },
  ]);
  expect(scriptSequel({ ...legacy, cut: {} })).toBeUndefined();
  expect(scriptSequel({ ...legacy, authoring: { ...legacy.authoring, variation: {} } })).toBeUndefined();
});

it("remembers the spoken lines mode for saved scripts and sequels", async () => {
  const text = "Stop scrolling.\nSearch the page.\n\nNext match\nPress Enter.";
  const cards = splitScript(text, "narration");
  expect(cards.map((card) => card.narration)).toEqual(text.split("\n\n"));
  expect(splitScript(text, "headlines").map((card) => card.narration))
    .toEqual(["Search the page.", "Press Enter."]);
  const storyboard = scriptBoard("Find", "9:16", cards);
  const first = await runSeriesCompile({ storyboard, scriptInput: "narration" });
  if (!("id" in first)) throw Error("Expected a saved reel");
  const next = await runSeriesCompile({ storyboard, continueScriptFrom: first.id });
  expect(scriptSequel(next.episode)?.scriptInput).toBe("narration");
  const override = await runSeriesCompile({
    storyboard, continueScriptFrom: first.id, scriptInput: "headlines", dryRun: true,
  });
  expect(scriptSequel(override.episode)?.scriptInput).toBe("headlines");
});

it("continues a short pasted script directly and from an outline", async () => {
  const cards = splitScript("One\nFind a tab.\n\nTwo\nOpen it.");
  const first = await runSeriesCompile({ storyboard: scriptBoard("Tips — Tabs", "9:16", cards) });
  if (!("id" in first)) throw Error("Expected a saved reel");
  const source = episodeSchema.parse(first.episode);
  source.voice = { voiceId: "af_bella", speed: 1.1 };
  source.episode.captions = { style: "pop" };
  await store.updateSeriesEpisode(first.id, { episode: source });
  expect(scriptSequel(source)).toMatchObject({ name: "Tips", number: 2 });
  const title = sequelTitle("Tips", 1, 2, "Search");
  const next = await runSeriesCompile({
    storyboard: scriptBoard(title, "9:16", [...cards].reverse()), continueScriptFrom: first.id, targetSeconds: 15,
  });
  expect(next.episode).toMatchObject({ voice: source.voice, episode: { mark: "Tips · S1 · E02 · Search", captions: { style: "pop" } } });
  expect(scriptSequel(next.episode)?.number).toBe(3);
  if (!("id" in next)) throw Error("Expected a saved sequel");
  const second = await store.getSeriesEpisode(next.id);
  expect(second.continuation).toMatchObject({ targetSeconds: 15, previousId: first.id });
  const listing = await store.listSeriesEpisodes();
  const pilot = listing.find((ep) => ep.id === first.id)!;
  const follow = listing.find((ep) => ep.id === next.id)!;
  expect(pilot.outline).toMatchObject({ name: "Tips", number: 1, id: follow.outline!.id });
  expect(scriptSources([pilot, follow], pilot.id)).toMatchObject([
    { id: second.id, name: "Tips", number: 3, seconds: 15 },
    { id: first.id, name: "Tips", number: 3 },
  ]);
  expect(scriptSources([follow, pilot], second.id)[0]?.id).toBe(second.id);
  const defaults = store.continuationForEpisode({
    ...second, renders: [], continuation: {
      ...second.continuation,
      exportSettings: { quality: "high", platform: "reels", aspect: "9:16" },
    },
  }, "9:16");
  expect(defaults).toMatchObject({ targetSeconds: 15, exportSettings: { quality: "high", platform: "reels" } });
  expect(store.continuationForEpisode({ ...second, continuation: defaults }, "1:1", 20))
    .toMatchObject({ targetSeconds: 20, exportSettings: { platform: null, aspect: "1:1" } });
  const third = await planner.startSeriesPlan({ from: next.id, outline: "# Select the address bar" });
  expect(third.plan.seconds).toBe(15);
  expect(third.prompt).toContain("Tips S1 E03");
  expect((await store.getSeriesEpisode(first.id)).json).toEqual(source);
  const plan = await planner.startSeriesPlan({ from: first.id, outline: "# Search" });
  expect(plan.prompt).toContain("Tips S1 E02");
  expect(plan.prompt).not.toContain("908 words");
  expect(plan.plan.seconds).toBeLessThan(30);
  expect((await planner.getSeriesPlan(plan.episode.id)).scriptPrompt).toBe(plan.prompt);
  const result = await planner.applySeriesScript(plan.episode.id, JSON.stringify({ ...SCRIPT, scenes: SCRIPT.scenes.slice(0, 2) }));
  expect(result.plan?.scenes).toHaveLength(2);
  expect(result.episode?.stats?.scenes).toBe(2);
});

it("saves a confirmed cliffhanger separately from the question and starts the next counter", async () => {
  const source = await planner.startSeriesPlan({ outline: "# One face (15 seconds)" });
  const scripted = await planner.applySeriesScript(source.episode.id,
    "Which profile would you check?\n\nThe same face appears on a third profile.", "plain");
  const story = scripted.episode!.outlinePreview!.continuity;
  expect(story).toMatchObject({
    question: "Which profile would you check?", cliffhanger: "The same face appears on a third profile.",
  });
  const next = await planner.startSeriesPlan({
    from: source.episode.id, outline: "# The third account",
    continuity: { ...story, cliffhanger: "A third account appeared.", counters: [{ label: "DAY", value: 56 }] },
  });
  expect(next.prompt).toContain("Viewer question · Which profile would you check?");
  expect(next.prompt).toContain("Closing hook · A third account appeared.");
  expect(next.prompt).toContain("DAY · 56");
  expect((await planner.getSeriesPlan(next.episode.id)).scriptPrompt).toBe(next.prompt);
  const applied = await planner.applySeriesScript(next.episode.id, "Who is it?\n\nHere is the answer.", "plain");
  expect(applied.episode?.outlinePreview?.counters).toContain("DAY 56");
  expect((await store.getSeriesEpisode(source.episode.id)).outlinePreview?.counters).toContain("DAY 55");
});

it("takes ordinary paragraphs through Plan and finishes locally with the saved show", async () => {
  const { episode, plan } = await planner.startSeriesPlan({ outline: "# New address (15 seconds)" });
  const bad = await planner.applySeriesScript(episode.id, "Just one scene", "plain");
  expect(bad.issues[0]?.message).toContain("blank lines");
  expect((await planner.getSeriesPlan(episode.id)).plan).toEqual(plan);
  const applied = await planner.applySeriesScript(episode.id,
    "Skip the mouse\nJump to the address bar.\n\nThe address is selected. Type a new one.", "plain");
  expect(applied.plan?.remaining).toBe(2);
  const done = await planner.finishSeriesVisuals(episode.id);
  expect(done.plan?.remaining).toBe(0);
  expect(done.episode?.continuation?.targetSeconds).toBe(15);
  const saved = episodeSchema.parse(done.episode?.json);
  expect(saved.voice).toEqual(episodeSchema.parse(episode.json).voice);
  expect(saved.scenes.map((s) => s.lines[0]?.text)).toEqual([
    "Jump to the address bar.", "The address is selected. Type a new one.",
  ]);
  expect(saved.scenes[1]?.compose?.elements[0]).toMatchObject({ illustration: { subject: "address-entry" } });
});

it("keeps a first-person post, comment and update editable without importing demo spoilers", async () => {
  const started = await planner.startSeriesPlan({ from: "story-demo", outline: "# A second key" });
  const id = started.episode.id;
  expect(started.plan.continuity).toEqual({ question: "", cliffhanger: "", counters: [] });
  expect(started.prompt).not.toMatch(/airport|broke the build|Demo ·/);
  const lines = [
    "I found a key in the pocket of a coat I had borrowed from my roommate.",
    "It was the same color as mine.",
    "Comment: Did you ask her?",
    "Update: She gave me the apartment.",
  ];
  const script = "Credit: Casey\n" + lines.slice(0, 2).join("\n") + "\n\n" + lines.slice(2).join("\n\n");
  const applied = await planner.applySeriesScript(id, script, "plain");
  expect(applied.issues).toEqual([]);
  expect(applied.plan?.storyFormat).toBe("story");
  const draft = episodeSchema.parse(applied.episode?.json);
  expect(draft.scenes.flatMap((s) => s.lines.map((l) => l.text))).toEqual(lines);
  draft.scenes[0]!.lines[0]!.text = "I found a key.";
  await store.updateSeriesEpisode(id, { episode: draft });
  const done = await planner.finishSeriesVisuals(id);
  expect(done.plan?.remaining).toBe(0);
  const saved = episodeSchema.parse(done.episode?.json);
  expect(saved.episode.noCaps).toEqual(saved.scenes.map((s) => s.id));
  expect(saved.scenes[0]!.lines[0]!.text).toBe("I found a key.");
  expect(saved.scenes.map((s) => s.compose?.elements[0])).toMatchObject([
    { recipe: "story", title: "A second key", credit: "Casey" },
    { recipe: "story", title: "Reader reply", credit: "Casey" },
    { recipe: "story", title: "Update", credit: "Casey" },
  ]);
  expect(saved.scenes[0]?.compose?.elements[0]).not.toHaveProperty("body");
  const sequel = await planner.startSeriesPlan({ from: id, outline: "# The lease" });
  expect(sequel.plan.continuity?.cliffhanger).toBe(lines[3]);
  const one = await planner.applySeriesScript(sequel.episode.id, "Then I saw the rent.", "plain");
  expect(one.plan?.scenes).toHaveLength(1);
  expect(episodeSchema.parse(one.episode?.json).scenes[0]?.compose?.elements[0]).toMatchObject({ recipe: "story" });
});

it("keeps each chat message and its speaker in the native conversation", async () => {
  const start = await planner.startSeriesPlan({
    from: "chat-story-demo", outline: "# My train · 1:30\nCast: Ana (me), Jules (my cousin)",
  });
  expect(start.plan.speakers).toEqual(["Ana", "Jules"]);
  expect(start.prompt).not.toMatch(/cake|fridge|birthday/i);
  const id = start.episode.id;
  const apply = await planner.applySeriesScript(id, "Ana: Are you here?\nJules: ETA: five.\n\nJules: Look behind you.", "plain");
  expect(apply.issues).toEqual([]);
  const done = await planner.finishSeriesVisuals(id);
  const saved = episodeSchema.parse(done.episode?.json);
  const [a, b] = saved.cast!;
  expect(a!.voice?.voiceId).not.toEqual(b!.voice?.voiceId);
  expect(saved.scenes.flatMap((s) => s.lines)).toEqual([
    { who: a!.id, text: "Are you here?" }, { who: b!.id, text: "ETA: five." },
    { who: b!.id, text: "Look behind you." },
  ]);
  expect(done.plan?.scenes.map((s) => s.layout)).toEqual(["Chat", "Chat"]);
  for (const scene of saved.scenes) {
    expect(scene.compose?.elements[0]).toMatchObject({ recipe: "chat", me: a!.id, name: "Jules" });
    expect(scene.compose?.elements[0]).not.toHaveProperty("messages");
  }
});

it("keeps an explicit short target through reload and accepts two scenes without padding", async () => {
  const started = await planner.startSeriesPlan({ outline: "# Search (45 seconds)", seconds: 15 });
  const id = started.episode.id;
  expect(started.prompt).toContain("Aim for 15 seconds");
  expect(started.prompt).toContain("across 2 scenes");
  expect((await planner.getSeriesPlan(id)).plan.seconds).toBe(15);
  expect((await planner.getSeriesPlan(id)).scriptPrompt).toBe(started.prompt);
  const result = await planner.applySeriesScript(id, JSON.stringify({ ...SCRIPT, scenes: SCRIPT.scenes.slice(0, 2) }));
  expect(result.episode?.stats?.scenes).toBe(2);
  expect(result.plan?.scenes[0]?.id).toBe("s02");
});

it("matches six different briefs, retains the script and reports generic fallbacks", async () => {
  const { episode: { id } } = await planner.startSeriesPlan({ outline: "# One face, two names" });
  const script = { ...SCRIPT, scenes: SCRIPT.scenes.map((s, i) => ({
    ...s, title: MYSTERY[i]![0], visual: MYSTERY[i]![1],
  })) };
  const before = await planner.applySeriesScript(id, JSON.stringify(script));
  const after = await planner.finishSeriesVisuals(id);
  const scenes = episodeSchema.parse(after.episode?.json).scenes;
  expect(scenes.map((s) => s.lines)).toEqual(episodeSchema.parse(before.episode?.json).scenes.map((s) => s.lines));
  expect(after.plan?.scenes.map((s) => s.review)).toEqual(MYSTERY.map(() => false));
  MYSTERY.forEach(([, , subject], i) => {
    expect(scenes[i + 2]!.compose!.elements[0]).toMatchObject({ illustration: { subject } });
  });
});

it("plans an episode from an outline: script, then each scene's visuals", async () => {
  const started = await planner.startSeriesPlan({
    outline: OUTLINE,
    from: "glimpse-s1e02",
  });
  const id = started.episode.id;
  expect(started.episode).toMatchObject({
    name: "Glimpse · S1 · E03 · The Engine Room",
    planned: true,
    planStatus: "Needs script",
    ok: true,
  });
  expect(started.plan).toMatchObject({
    step: "script",
    from: "glimpse-s1e02",
    remaining: 0,
  });
  expect(started.prompt).toContain(
    "You are writing the narration for Glimpse S1 E03",
  );
  expect(existsSync(path.join(dir, "media", "series", id, "plan.json"))).toBe(
    true,
  );

  // a broken reply saves nothing and says what to fix
  const broken = await planner.applySeriesScript(id, 'Sure! {"thumb": {}}');
  expect(broken.ok).toBe(false);
  expect(broken.issues.map((i) => i.path)).toEqual(
    expect.arrayContaining(["thumb.lines", "scenes"]),
  );
  expect(broken.fix).toContain("Reply with the complete corrected JSON");
  expect((await store.getSeriesEpisode(id)).stats?.scenes).toBe(3);

  // the script: every scene voiced as a title card, a rough cut that renders
  const scripted = await planner.applySeriesScript(
    id,
    `Here it is:\n\`\`\`json\n${JSON.stringify(SCRIPT)}\n\`\`\``,
  );
  expect(scripted.ok).toBe(true);
  expect(scripted.episode).toMatchObject({ ok: true, stats: { scenes: 9 } });
  expect(scripted.plan).toMatchObject({ step: "visuals", remaining: 6 });
  expect(scripted.episode?.planStatus).toBe("Rough cut · 6 draft visuals");
  expect((await store.listSeriesEpisodes())[0]?.planStatus).toBe(scripted.episode?.planStatus);
  expect(scripted.plan!.scenes[0]).toMatchObject({
    id: "s02",
    slug: "recap",
    status: "draft",
  });

  // one scene: the prompt, a reply with a cue word not in the line, then a good one
  const { prompt } = await planner.seriesScenePrompt(id, "s05");
  expect(prompt).toContain("  0: A cache is the fridge by the door.");
  expect(prompt).toContain("FINISHED SCENES FROM THIS SERIES");
  expect(prompt).toContain("### Compose scenes");
  expect(prompt).not.toContain("## Stickman skits");
  const compose = (word: string) => ({
    compose: {
      set: { type: "night", tint: "blue" },
      elements: [
        {
          type: "title",
          text: "THE FRIDGE",
          x: 0,
          y: 300,
          w: 1920,
          in: { line: 0, word },
        },
      ],
    },
    sfx: [{ line: 0, word: "fridge", type: "pop", gain: 0.5 }],
  });
  const invalid = await planner.applySeriesScene(
    id,
    "s05",
    JSON.stringify({ compose: { elements: [{ type: "nope" }] } }),
  );
  expect(invalid.ok).toBe(false);
  expect(invalid.issues[0]!.path).toMatch(/^compose\.elements\.0/);
  const warned = await planner.applySeriesScene(
    id,
    "s05",
    JSON.stringify(compose("freezer")),
  );
  expect(warned.ok).toBe(true);
  expect(warned.warnings.map((w) => w.path)).toEqual([
    "scenes.5.compose.elements.0.in.word",
  ]);
  const good = await planner.applySeriesScene(
    id,
    "s05",
    JSON.stringify(compose("fridge")),
  );
  expect(good).toMatchObject({
    ok: true,
    warnings: [],
    plan: { step: "visuals", remaining: 5 },
  });
  const saved = (await store.getSeriesEpisode(id)).json as {
    scenes: Array<{
      id: string;
      compose?: { elements: unknown[] };
      sfx?: unknown[];
    }>;
  };
  expect(saved.scenes[5]).toMatchObject({
    id: "s05",
    sfx: [{ word: "fridge" }],
  });
  expect(saved.scenes[5]!.compose!.elements).toHaveLength(1);

  const status = await planner.getSeriesPlan(id);
  expect(status.plan.scenes.find((s) => s.id === "s05")!.status).toBe(
    "written",
  );
  const completed = await planner.finishSeriesVisuals(id);
  expect(completed.plan).toMatchObject({ step: "done", remaining: 0 });
  expect(completed.episode?.planStatus).toBeUndefined();
  expect(completed.plan?.scenes[0]).toMatchObject({ layout: "Headline", review: true });
  expect(completed.plan?.scenes.find((s) => s.id === "s05")?.layout).toBe("Custom");
  const after = episodeSchema.parse(completed.episode?.json);
  expect(after.scenes[5]).toEqual(episodeSchema.parse(saved).scenes[5]);
  expect(JSON.stringify(after)).not.toContain("DRAFT ·");
  expect(after.scenes[2]?.compose?.elements[0]?.type).toBe("recipe");
  const revised = await planner.applySeriesScene(id, "s05", JSON.stringify(compose("fridge")));
  expect(revised.ok).toBe(true);
  await expect(planner.seriesScenePrompt(id, "s00")).rejects.toThrow(
    "s00 is not one of the planned scenes",
  );
});

it("continues from a saved episode and refuses one that was not planned", async () => {
  const prev = await store.createSeriesEpisode({
    episode: await store.readSeriesExample("glimpse-s1e01"),
  });
  const started = await planner.startSeriesPlan({
    outline: "# S1E02 · Three Apps\nCovers: native and cross-platform apps.",
    from: prev.id,
  });
  expect(started.episode.planned).toBe(true);
  expect((await planner.getSeriesPlan(started.episode.id)).plan.step).toBe("script");
  expect(started.prompt).toContain(
    'Previous episode: "Glimpse · S1 · E01 · The Napkin"',
  );
  expect(started.prompt).toContain(
    "WAITLIST (it ended the last episode at 2400)",
  );
  await expect(planner.getSeriesPlan(prev.id)).rejects.toThrow(
    "This episode was not planned from an outline",
  );
});

it("plans a stickman skit with its own cast: dialogue, a talking rough cut, skit prompts", async () => {
  const cast = [
    {
      id: "zoe",
      name: "Zoe",
      style: "chibi" as const,
      voice: { voiceId: "af_bella", speed: 1 },
      notes: "Security engineer, deadpan.",
    },
    { id: "max", name: "Max", style: "robot" as const, notes: "A chatbot." },
  ];
  const started = await planner.startSeriesPlan({
    outline: "# Why hash passwords? · 2:00\nCovers: hashing and salt.",
    cast,
  });
  expect(started.plan.from).toBe("stickman-pilot");
  expect(started.prompt).toContain('"zoe": Zoe, a chibi stickman');
  const id = started.episode.id;
  const line = (who: string, text: string) => ({ who, text });
  const script = {
    thumb: { lines: ["WHY HASH", "PASSWORDS?"], highlight: ["HASH"] },
    scenes: ["cold-open", "hash", "salt", "slow", "habits", "tease"].map(
      (slug, i) => ({
        slug,
        title: slug.toUpperCase(),
        lines: [line("max", `Question ${i}?`), line("zoe", `Answer ${i}.`)],
        visual: i === 1 ? "In the server room." : "In the office.",
      }),
    ),
  };
  // a line without a speaker is refused with its path
  const bad = structuredClone(script);
  delete (bad.scenes[2]!.lines[1] as { who?: string }).who;
  const refused = await planner.applySeriesScript(id, JSON.stringify(bad));
  expect(refused.ok).toBe(false);
  expect(refused.issues[0]!.path).toBe("scenes.2.lines.1.who");

  const scripted = await planner.applySeriesScript(id, JSON.stringify(script));
  expect(scripted.ok).toBe(true);
  expect(scripted.plan!.scenes[0]).toMatchObject({
    id: "s01",
    slug: "cold-open",
  });
  const json = (await store.getSeriesEpisode(id)).json as {
    series: string;
    cast: Array<{ id: string }>;
    scenes: Array<{ slug: string; compose?: { set: { type: string } } }>;
  };
  expect(json.series).toBe("stickman");
  expect(json.cast.map((c) => c.id)).toEqual(["zoe", "max"]);
  expect(json.scenes[2]!.compose!.set.type).toBe("server-room");

  const { prompt } = await planner.seriesScenePrompt(id, "s02");
  expect(prompt).toContain("0: max: Question 1?");
  expect(prompt).toContain("THE SKIT");
  expect(prompt).toContain("## Stickman skits");
  expect(prompt).toContain('"type":"skit"');
});

it.each([undefined, "9:16", "1:1"] as const)(
  "keeps the skit's speakers, voices and framing through a saved continuation (%s)",
  async (aspect) => {
    const base = episodeSchema.parse(
      await store.readSeriesExample("stickman-two-demo"),
    );
    const source = await store.createSeriesEpisode({ episode: base });
    const { outline, script } = fixture;
    const plan = await planner.startSeriesPlan({
      from: source.id,
      outline,
      aspect,
    });
    expect(
      (await planner.applySeriesScript(plan.episode.id, JSON.stringify(script)))
        .ok,
    ).toBe(true);
    const saved = episodeSchema.parse(
      (await store.getSeriesEpisode(plan.episode.id)).json,
    );
    expect(saved.cast).toEqual(base.cast);
    expect(saved.voice).toEqual(base.voice);
    expect(saved.episode.aspect ?? "16:9").toBe(aspect ?? "16:9");
    expect(saved.episode.captions).toEqual({ style: "comic", speakers: true });
    expect(saved.episode.lipSync).toBe("phonemes");
    expect(saved.episode.hud[0]?.keys).toEqual(
      saved.scenes.slice(1, -1).map((scene, i) => [scene.id, i + 1]),
    );
    const continuation = await planner.startSeriesPlan({
      from: plan.episode.id,
      outline,
    });
    expect(episodeSchema.parse(continuation.episode.json).episode.aspect).toBe(
      aspect,
    );
    expect(
      episodeSchema.parse((await store.getSeriesEpisode(source.id)).json),
    ).toEqual(base);
  },
);
