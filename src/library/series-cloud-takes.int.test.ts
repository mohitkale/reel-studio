// @vitest-environment node
import {
  mkdtemp,
  readFile,
  readdir,
  writeFile,
  rm,
  mkdir,
} from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { episodeSchema } from "@/series/schema";
import { parseWav, pcmToWav } from "@/lib/wav";
import {
  seriesSpeechPreflight as check,
  prepareSeriesSpeech as prepare,
} from "./series-cloud-takes";
import { voiceSeries } from "./series-speech";
import { episodeCues } from "@/series/score";
import { sceneEpisode } from "@/series/preview";
const example = async (n: string) =>
  episodeSchema.parse(
    JSON.parse(await readFile("examples/series/voices/" + n + ".json", "utf8")),
  );
const reserve = async () => {};
let dir = "";
const transport = vi.fn(async (url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body)),
    el = url.startsWith("https://api.elevenlabs.io/");
  if (!el && !url.startsWith("https://api.cartesia.ai/"))
    throw Error("Unexpected outbound request");
  const text: string = body.text ?? body.transcript,
    chars = Array.from(text),
    d = 1.5,
    dt = 1 / chars.length;
  const pcm = Buffer.alloc(24000 * d * 2);
  for (let i = 2400; i < 28800; i++)
    pcm.writeInt16LE(Math.round(7000 * Math.sin(i * 0.05)), i * 2);
  if (el)
    return Response.json({
      audio_base64: pcmToWav(pcm, { sampleRate: 24000 }).toString("base64"),
      alignment: {
        characters: chars,
        character_start_times_seconds: chars.map((_, i) => 0.15 + i * dt),
        character_end_times_seconds: chars.map((_, i) => 0.15 + (i + 1) * dt),
      },
    });
  const words = [
    ...new Intl.Segmenter("hi", { granularity: "word" }).segment(text),
  ]
    .filter((w) => w.isWordLike)
    .map((w) => w.segment);
  const events = [
    { type: "chunk", data: pcm.toString("base64") },
    {
      type: "timestamps",
      word_timestamps: {
        words,
        start: words.map((_, i) => 0.15 + i / words.length),
        end: words.map((_, i) => 0.15 + (i + 1) / words.length),
      },
    },
    { type: "done" },
  ];
  return new Response(
    events.map((v) => "data: " + JSON.stringify(v) + "\n\n").join(""),
  );
});
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "series-speech-"));
  vi.stubEnv("REEL_SERIES_TAKE_DIR", dir);
  for (const k of ["CARTESIA_API_KEY", "ELEVENLABS_API_KEY"])
    vi.stubEnv(k, "fixture");
  transport.mockClear();
  vi.stubGlobal("fetch", transport);
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});
it("validates all examples, including local and inherited cast overrides, without vendor requests", async () => {
  for (const n of await readdir("examples/series/voices")) {
    const ep = await example(n.replace(".json", ""));
    const r = await check(ep, "studio");
    expect(r.requests).toBe(
      n.startsWith("local") ? 0 : n.includes("cloud-cast") ? 3 : 2,
    );
  }
  expect(transport).not.toHaveBeenCalled();
});
it.each(["hindi-cartesia", "hindi-elevenlabs"])(
  "eases rushed %s takes offline and scales the provider word times",
  async (name) => {
    const ep = await example(name);
    ep.scenes[0]!.lines[0]!.text = "आज हम एक साथ इस नई कहानी को समझेंगे";
    const plan = await check(ep, "studio");
    await prepare(ep, plan.permit, "studio", reserve);
    transport.mockClear();
    const { timeline } = await voiceSeries(ep);
    const line = timeline.scenes[0]!.lines[0]!;
    const duration = line.end - line.start;
    expect(duration).toBeGreaterThan(1.7);
    expect(line.words![0]!.startSeconds).toBeCloseTo(
      (0.15 * duration) / 1.5,
      2,
    );
    expect(line.words!.at(-1)!.endSeconds).toBeLessThan(duration);
    expect(transport).not.toHaveBeenCalled();
  },
);
it.each(["hindi-cartesia", "hindi-elevenlabs", "hinglish-cloud-cast"])(
  "prepares %s once and replays the measured timeline offline",
  async (n) => {
    const ep = await example(n);
    const r = await check(ep, "studio");
    await expect(voiceSeries(ep)).rejects.toThrow("scenes.0.lines.0");
    expect(transport).toHaveBeenCalledTimes(0);
    expect((await prepare(ep, r.permit, "studio", reserve)).prepared).toBe(
      r.requests,
    );
    vi.stubEnv("CARTESIA_API_KEY", "");
    vi.stubEnv("ELEVENLABS_API_KEY", "");
    const replay = await voiceSeries(ep),
      preview = await voiceSeries(sceneEpisode(ep, ep.scenes[0]!));
    expect(preview.timeline).toEqual(replay.timeline);
    expect((await check(ep, "studio")).requests).toBe(0);
    const line = replay.timeline.scenes[0]!.lines[0]!;
    expect(line.timingSource).toBe("provider");
    expect(line.vis).toMatch(/^ +[ae]+ +$/);
    if (n === "hinglish-cloud-cast") {
      const cue = episodeCues(ep, replay.timeline)[0]!;
      expect(
        Math.abs(
          cue.t -
            line.start -
            line.words!.find((w) => w.text === "meeting")!.startSeconds,
        ),
      ).toBeLessThan(1 / 30);
    }
    expect((await prepare(ep, r.permit, "studio", reserve)).prepared).toBe(0);
    expect(transport).toHaveBeenCalledTimes(r.requests);
    if (process.env.REEL_VERIFY_SPEECH_RENDER === "1") {
      const { renderSeriesEpisode } = await import("./series-render");
      const root = path.resolve(".artifacts/v21-validation/frames");
      await mkdir(root, { recursive: true });
      for (const aspect of (n === "hinglish-cloud-cast"
        ? ["9:16", "1:1", "16:9"]
        : ["9:16"]) as Array<"9:16" | "1:1" | "16:9">) {
        const stem = n + "-" + aspect.replace(":", "x");
        const result = await renderSeriesEpisode({
          episode: ep,
          aspect,
          episodeDir: "examples/series/voices",
          quality: "check",
          projectDir: path.join(root, stem),
          out: path.join(root, stem + ".mp4"),
        });
        expect(result.video).toBeTruthy();
        expect(
          parseWav(await readFile(path.join(root, stem, "voice.wav")))
            .durationSeconds,
        ).toBeGreaterThan(2);
      }
    }
  },
  180000,
);
it("rejects stale, unconfigured, expired, over-budget, changed-account and wrong-principal requests before egress", async () => {
  const ep = await example("hindi-cartesia"),
    r = await check(ep, "one"),
    p = r.permit;
  await expect(prepare(ep, p, "two", reserve)).rejects.toThrow("consent");
  await expect(
    prepare(ep, { ...p, maxRequests: 1 }, "one", reserve),
  ).rejects.toThrow("consent");
  await expect(
    prepare(ep, { ...p, providers: [] }, "one", reserve),
  ).rejects.toThrow("consent");
  const changed = structuredClone(ep);
  changed.scenes[0]!.lines[0]!.text += " A";
  await expect(prepare(changed, p, "one", reserve)).rejects.toThrow("changed");
  vi.stubEnv("CARTESIA_API_KEY", "different-fixture");
  await expect(prepare(ep, p, "one", reserve)).rejects.toThrow("changed");
  vi.stubEnv("CARTESIA_API_KEY", "");
  const missing = await check(ep, "one");
  await expect(prepare(ep, missing.permit, "one", reserve)).rejects.toThrow(
    "Configure",
  );
  vi.stubEnv("CARTESIA_API_KEY", "fixture");
  vi.spyOn(Date, "now").mockReturnValueOnce(r.expires + 1);
  try {
    await expect(prepare(ep, p, "one", reserve)).rejects.toThrow("expired");
  } finally {
    vi.restoreAllMocks();
  }
  expect(transport).not.toHaveBeenCalled();
});
it("coalesces concurrent approvals, changes just one take, and detects a damaged cache entry", async () => {
  const ep = await example("hindi-cartesia");
  const [a, b] = await Promise.all([check(ep, "one"), check(ep, "two")]);
  await Promise.all([
    prepare(ep, a.permit, "one", reserve),
    prepare(ep, b.permit, "two", reserve),
  ]);
  expect(transport).toHaveBeenCalledTimes(2);
  ep.scenes[0]!.lines[0]!.say = "Namaste, duniya!";
  expect((await check(ep, "one")).requests).toBe(1);
  const files = (await readdir(dir)).filter((x) => x.endsWith(".json"));
  for (const f of files) await writeFile(path.join(dir, f), "{}");
  expect((await check(ep, "one")).requests).toBe(2);
});
it("recovers a line after the preparing process exits and requires fresh consent", async () => {
  const ep = await example("hindi-cartesia");
  const scope = "scenes.0.lines.0";
  const first = await check(ep, "cli", scope);
  const child = spawnSync(
    process.execPath,
    [
      "--require",
      "tsx/cjs",
      "-e",
      `
    global.fetch = () => { throw Error("unexpected network") };
    const {prepareSeriesSpeech} = require("./src/library/series-cloud-takes.ts");
    const [ep,permit,line] = JSON.parse(process.argv[1]);
    prepareSeriesSpeech(ep, permit, "cli", async () => process.exit(17), undefined, line)
      .catch(() => {process.exitCode = 1});
  `,
      JSON.stringify([ep, first.permit, scope]),
    ],
    { timeout: 15000, encoding: "utf8" },
  );
  expect(child.status, child.stderr).toBe(17);
  await expect(
    prepare(ep, first.permit, "cli", reserve, undefined, scope),
  ).rejects.toThrow("consent");
  expect(transport).not.toHaveBeenCalled();
  const fresh = await check(ep, "cli", scope);
  expect(
    (await prepare(ep, fresh.permit, "cli", reserve, undefined, scope))
      .prepared,
  ).toBe(1);
  expect(transport).toHaveBeenCalledTimes(1);
});
it("stops queued lines and scrubs provider failures without retrying", async () => {
  const ep = await example("hindi-elevenlabs"),
    r = await check(ep, "one");
  const ac = new AbortController();
  ac.abort();
  await expect(
    prepare(ep, r.permit, "one", reserve, ac.signal),
  ).rejects.toThrow();
  expect(transport).not.toHaveBeenCalled();
  const next = await check(ep, "one");
  transport.mockResolvedValueOnce(
    Response.json({ message: "secret private speech" }, { status: 429 }),
  );
  await expect(prepare(ep, next.permit, "one", reserve)).rejects.toThrow(
    "scenes.0.lines.0 could not be prepared by elevenlabs.",
  );
  await expect(prepare(ep, next.permit, "one", reserve)).rejects.toThrow(
    "consent",
  );
  expect(transport).toHaveBeenCalledTimes(1);
});

it("prepares and replays both adapters across English, Hindi and Hinglish for narration and dialogue", async () => {
  const phrases = [
    ["en", "Ready in five minutes."],
    ["hi", "कृपया पाँच मिनट रुकिए।"],
    ["hi", "CPU ready है, पाँच मिनट!"],
  ];
  for (const name of ["hindi-cartesia", "hindi-elevenlabs"]) {
    const narrator = await example(name);
    for (const [language, text] of phrases) {
      const v = { ...narrator.voice, language };
      for (const skit of [false, true]) {
        const raw = skit
          ? await example("hinglish-cloud-cast")
          : structuredClone(narrator);
        const cast = raw.cast?.map((c) => ({ ...c, voice: v }));
        const ep = episodeSchema.parse({
          ...raw,
          voice: v,
          cast,
          language,
          scenes: raw.scenes.map((s) => ({
            ...s,
            lines: s.lines.map((l) => ({ ...l, text, say: undefined })),
          })),
        });
        const before = transport.mock.calls.length,
          plan = await check(ep, "matrix");
        await prepare(ep, plan.permit, "matrix", reserve);
        const timeline = (await voiceSeries(ep)).timeline;
        expect(
          timeline.scenes[0]!.lines.every((l) => l.timingSource === "provider"),
        ).toBe(true);
        expect((await check(ep, "matrix")).requests).toBe(0);
        expect(transport.mock.calls.length - before).toBe(plan.requests);
      }
    }
  }
});
