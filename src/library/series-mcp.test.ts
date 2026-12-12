// @vitest-environment node
import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
  binary: vi.fn(),
}));
vi.mock("../../mcp/src/client.js", () => ({
  apiGet: mocks.get,
  apiPost: mocks.post,
  apiPut: mocks.put,
  apiDelete: mocks.del,
  apiGetBinary: mocks.binary,
  absoluteUrl: (p: string) => `http://studio${p}`,
  encode: encodeURIComponent,
}));
import { SERIES_FORMATS } from "@/series/catalog";
import { compileSeries } from "@/series/compile";
import { geographyPlan } from "@/series/geo-plan";
import { registerStoryboardResources } from "../../mcp/src/storyboard-resources";
import {
  SERIES_INSTRUCTIONS,
  registerSeriesPrompts,
  registerSeriesResources,
  registerSeriesTools,
} from "../../mcp/src/series-tools";

type Result = {
  isError?: boolean;
  content: Array<{ type: string; text?: string; data?: string }>;
};
type Handler = (args: unknown) => Promise<Result>;

const asSchema = (input: z.ZodRawShape | z.ZodObject) =>
  input instanceof z.ZodObject ? input : z.object(input);

function tools() {
  const map = new Map<
    string,
    {
      config: { description: string; inputSchema: z.ZodRawShape | z.ZodObject };
      run: Handler;
    }
  >();
  registerSeriesTools({
    registerTool: (name: string, config: never, run: Handler) =>
      map.set(name, { config, run }),
  } as unknown as McpServer);
  return map;
}
const call = async (name: string, args: unknown) => {
  const r = await tools().get(name)!.run(args);
  return {
    ...r,
    data: JSON.parse(r.content[0]!.text!) as Record<string, unknown>,
  };
};

const episode = {
  id: "ep_abcdefghij",
  name: "Demo",
  ok: true,
  issues: [],
  warnings: [],
  stats: { scenes: 7 },
  coverUrl: null,
  json: { scenes: [] },
  renders: [],
};
const render = {
  jobId: "job1",
  state: "succeeded",
  stage: "finish",
  percent: 100,
  error: null,
  videoUrl: "/media/series/ep_abcdefghij/renders/job1.mp4",
  thumbnailUrl: null,
  contactSheetUrl: "/media/series/ep_abcdefghij/renders/job1.sheet.jpg",
  durationSeconds: 44.1,
  seconds: 300,
};

beforeEach(() => Object.values(mocks).forEach((m) => m.mockReset()));

it("registers sixteen short series tools", () => {
  const map = tools();
  expect([...map.keys()].sort()).toEqual([
    "add_series_media",
    "batch_series_episodes",
    "brand_series_episode",
    "create_series_episode",
    "fix_series_layout",
    "get_series_episode",
    "list_series_formats",
    "plan_series_episode",
    "preview_series_episode",
    "render_series_episode",
    "review_series_episode",
    "revise_series_episode",
    "save_series_episode",
    "series_cast",
    "set_series_cover",
    "translate_series_episode",
  ]);
  const size = [...map.entries()].reduce(
    (sum, [name, { config }]) =>
      sum +
      name.length +
      config.description.length +
      JSON.stringify(z.toJSONSchema(asSchema(config.inputSchema))).length,
    0,
  );
  expect(size / 4 / map.size).toBeLessThan(300);
});

it("save_series_episode creates, replaces, starts from an example or only checks", async () => {
  mocks.post.mockResolvedValue({ episode });
  const created = await call("save_series_episode", { episode: { a: 1 } });
  expect(mocks.post).toHaveBeenCalledWith("/api/series-episodes", {
    episode: { a: 1 },
    example: undefined,
    name: undefined,
  });
  expect(created.data).toMatchObject({
    id: "ep_abcdefghij",
    editor: "http://studio/series/ep_abcdefghij",
    ok: true,
  });
  expect(created.data.episode).toBeUndefined();

  mocks.put.mockResolvedValue({ episode });
  await call("save_series_episode", { id: "ep_abcdefghij", episode: { b: 2 } });
  expect(mocks.put).toHaveBeenCalledWith("/api/series-episodes/ep_abcdefghij", {
    episode: { b: 2 },
    name: undefined,
  });

  mocks.post.mockResolvedValue({
    ok: false,
    issues: [{ path: "x", message: "y" }],
  });
  const checked = await call("save_series_episode", {
    episode: { c: 3 },
    checkOnly: true,
  });
  expect(mocks.post).toHaveBeenLastCalledWith("/api/series-episodes/check", {
    episode: { c: 3 },
  });
  expect(checked.data.ok).toBe(false);

  const both = await tools()
    .get("save_series_episode")!
    .run({ episode: {}, example: "glimpse-s1e02" });
  expect(both.isError).toBe(true);
});

it("get_series_episode lists without an id and returns the JSON with one", async () => {
  mocks.get.mockResolvedValueOnce({
    episodes: [
      {
        id: "ep_abcdefghij",
        name: "Demo",
        valid: true,
        scenes: 7,
        estimatedSeconds: 44,
        latestVideoUrl: render.videoUrl,
      },
    ],
    examples: [{ id: "glimpse-s1e02" }],
  });
  const list = await call("get_series_episode", {});
  expect(list.data).toMatchObject({
    episodes: [{ ready: true, latestVideo: `http://studio${render.videoUrl}` }],
    examples: [{ id: "glimpse-s1e02" }],
  });
  mocks.get.mockResolvedValueOnce({ episode });
  const one = await call("get_series_episode", { id: "ep_abcdefghij" });
  expect(one.data.episode).toEqual({ scenes: [] });
});

it("list_series_formats returns the catalog with absolute thumbnail links", async () => {
  mocks.get.mockResolvedValueOnce({
    formats: [
      {
        id: "stickman-skit",
        name: "Stickman skit",
        prompt: "series-stickman",
        examples: [
          {
            id: "stickman-pilot",
            name: "Pilot",
            scenes: 9,
            thumbUrl: "/api/series-formats/thumbs/stickman-pilot",
          },
        ],
      },
    ],
  });
  const r = await tools().get("list_series_formats")!.run({});
  expect(mocks.get).toHaveBeenLastCalledWith("/api/series-formats");
  expect(JSON.parse(r.content[0]!.text!)).toMatchObject([
    {
      id: "stickman-skit",
      examples: [
        {
          id: "stickman-pilot",
          thumbnail: "http://studio/api/series-formats/thumbs/stickman-pilot",
        },
      ],
    },
  ]);
});

it("forwards pack lookup and sample schema filters through scoped discovery", async () => {
  mocks.get.mockResolvedValueOnce({
    formats: [
      {
        id: "new-pack",
        examples: [],
        reasons: ["Explicitly selected."],
        sampleJson: { title: "Sample" },
      },
    ],
  });
  const r = await tools()
    .get("list_series_formats")!
    .run({
      format: "new-pack",
      aspect: "1:1",
      assets: ["image"],
      schema: true,
    });
  expect(mocks.get).toHaveBeenLastCalledWith(
    "/api/series-formats?format=new-pack&aspect=1%3A1&assets=image&schema=true",
  );
  expect(JSON.parse(r.content[0]!.text!)[0]).toMatchObject({
    id: "new-pack",
    sampleJson: { title: "Sample" },
  });
});

it("forwards channel lists and standalone storyboard samples without pack mapping", async () => {
  const list = { starters: [{ id: "food", name: "Food & recipes" }] };
  const sample = { starter: "food", sampleJson: { version: 1, scenes: [] } };
  mocks.get.mockResolvedValueOnce(list).mockResolvedValueOnce(sample);
  const args = asSchema(tools().get("list_series_formats")!.config.inputSchema);
  expect(args.safeParse({ starter: "food&gallery=1" }).success).toBe(false);
  expect(args.safeParse({ starter: "food", unexpected: true }).success).toBe(
    false,
  );
  for (const [starter, expected] of [
    ["all", list],
    ["food", sample],
  ] as const) {
    const result = await call("list_series_formats", args.parse({ starter }));
    expect(mocks.get).toHaveBeenLastCalledWith(
      "/api/series-formats?starter=" + starter,
    );
    expect(result.data).toEqual(expected);
  }
});

it("refuses to discard other discovery options when a starter is selected", async () => {
  const tool = tools().get("list_series_formats")!;
  for (const extra of [
    { gallery: 0 },
    { graphics: {} },
    { offset: 0 },
    { format: "quiz" },
  ]) {
    const result = await tool.run({ starter: "all", ...extra });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toMatch(/without other filters/);
  }
  expect(mocks.get).not.toHaveBeenCalled();
});

it("scopes render file actions to the selected completed job", async () => {
  const args = { id: episode.id, jobId: render.jobId };
  const url = `/api/series-episodes/${episode.id}/renders/${render.jobId}`;
  mocks.get.mockResolvedValue({ path: "/studio/sample.mp4" });
  expect(
    (await call("render_series_episode", { ...args, fileAction: "path" })).data
      .path,
  ).toBe("/studio/sample.mp4");
  expect(mocks.get).toHaveBeenCalledWith(url + "?path=true");
  const invalid = await tools()
    .get("render_series_episode")!
    .run({ ...args, fileAction: "delete", wait: true });
  expect(invalid.isError).toBe(true);
  expect(mocks.del).not.toHaveBeenCalled();
  mocks.del.mockResolvedValue({ ok: true });
  await call("render_series_episode", { ...args, fileAction: "delete" });
  expect(mocks.del).toHaveBeenCalledWith(url);
});

it("render_series_episode starts a render, then reports it with the contact sheet", async () => {
  mocks.post.mockResolvedValueOnce({
    render: {
      ...render,
      state: "queued",
      percent: 0,
      videoUrl: null,
      contactSheetUrl: null,
    },
  });
  const started = await call("render_series_episode", {
    id: "ep_abcdefghij",
    quality: "draft",
  });
  expect(mocks.post).toHaveBeenCalledWith(
    "/api/series-episodes/ep_abcdefghij/renders",
    { quality: "draft" },
  );
  expect(started.data).toMatchObject({ jobId: "job1", state: "queued" });
  expect(started.content).toHaveLength(1);

  mocks.get.mockResolvedValueOnce({ render });
  mocks.binary.mockResolvedValueOnce(Buffer.from("jpeg"));
  const done = await call("render_series_episode", {
    id: "ep_abcdefghij",
    jobId: "job1",
  });
  expect(mocks.get).toHaveBeenCalledWith(
    "/api/series-episodes/ep_abcdefghij/renders/job1",
  );
  expect(done.data.video).toBe(`http://studio${render.videoUrl}`);
  expect(done.content[1]).toMatchObject({
    type: "image",
    mimeType: "image/jpeg",
  });

  mocks.post.mockResolvedValueOnce({ id: "job1", state: "canceled" });
  mocks.get.mockResolvedValueOnce({ render: { ...render, state: "canceled" } });
  await call("render_series_episode", {
    id: "ep_abcdefghij",
    jobId: "job1",
    cancel: true,
  });
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/production-jobs/job1/cancel",
    {},
  );
});

it("serves the guide, the JSON Schema and an example as resources", async () => {
  const resources = new Map<
    string,
    () => Promise<{ contents: Array<{ text: string }> }>
  >();
  const server = {
    registerResource: (
      _name: string,
      uri: string,
      _meta: unknown,
      read: (url: URL) => Promise<{ contents: Array<{ text: string }> }>,
    ) => resources.set(uri, () => read(new URL(uri))),
  } as unknown as McpServer;
  registerSeriesResources(server);
  expect([...resources.keys()]).toEqual([
    "reel://series/guide",
    "reel://series/schema",
    "reel://series/formats",
    "reel://series/example",
    "reel://series/snippets",
    "reel://series/stickman-example",
  ]);
  const snippets = JSON.parse(
    (await resources.get("reel://series/snippets")!()).contents[0]!.text,
  ) as Array<{ kind: string; name: string; snippet: unknown; from: unknown }>;
  const versus = snippets.find(
    (e) => e.kind === "recipe" && e.name === "versus",
  );
  expect(versus).toMatchObject({
    snippet: { type: "recipe", recipe: "versus" },
  });
  expect(versus!.from).toMatchObject({ example: expect.any(String) });
  expect(snippets.filter((e) => e.kind === "element").length).toBeGreaterThan(
    80,
  );
  const formats = JSON.parse(
    (await resources.get("reel://series/formats")!()).contents[0]!.text,
  ) as Array<{ id: string; prompt: string; examples: Array<{ id: string }> }>;
  expect(formats.map((f) => f.id)).toContain("stickman-skit");
  expect(formats.every((f) => f.examples.length && f.prompt)).toBe(true);
  registerStoryboardResources(server);
  const options = JSON.parse(
    (await resources.get("reel://options")!()).contents[0]!.text,
  );
  const geo = [
    {
      format: "geo-stories",
      examples: ["geo-fold", "geo-night-mail", "geo-crowd"],
    },
    {
      format: "geo-change",
      examples: ["geo-weather", "geo-dispute", "geo-bridge"],
    },
  ];
  expect(options.geoStories).toEqual(geo);
  for (const { format, examples } of geo) {
    expect(
      formats.find((f) => f.id === format)?.examples.map((e) => e.id),
    ).toEqual(examples);
    for (const id of examples) expect(SERIES_INSTRUCTIONS).toContain(id);
  }
  const guide = (await resources.get("reel://series/guide")!()).contents[0]!
    .text;
  expect(guide).toContain("save_series_episode");
  const schema = JSON.parse(
    (await resources.get("reel://series/schema")!()).contents[0]!.text,
  ) as { properties: Record<string, unknown> };
  expect(Object.keys(schema.properties)).toEqual(
    expect.arrayContaining(["episode", "voice", "score", "scenes"]),
  );
});

it("starts a stickman plan with a cast and serves a prompt per series type", async () => {
  mocks.post.mockResolvedValueOnce({
    episode,
    plan: { step: "script", scenes: [], remaining: 0 },
    prompt: "WRITE THE DIALOGUE",
  });
  const cast = [
    { id: "ana", name: "Ana", style: "classic" },
    { id: "bob", name: "Bob", style: "robot", voice: { voiceId: "am_adam" } },
  ];
  const r = await tools()
    .get("plan_series_episode")!
    .run({ outline: "# Why hash passwords? · 2:00", cast, aspect: "1:1" });
  expect(mocks.post).toHaveBeenLastCalledWith("/api/series-episodes/plan", {
    outline: "# Why hash passwords? · 2:00",
    aspect: "1:1",
    from: undefined,
    name: undefined,
    cast,
  });
  expect(r.content[1]!.text).toBe("WRITE THE DIALOGUE");

  const prompts = new Map<
    string,
    (args: Record<string, string>) => {
      messages: Array<{ content: { text: string } }>;
    }
  >();
  registerSeriesPrompts({
    registerPrompt: (name: string, _meta: unknown, cb: never) =>
      prompts.set(name, cb),
  } as unknown as McpServer);
  expect([...prompts.keys()]).toEqual([
    ...new Set([
      "series-explainer",
      "series-recipes",
      "series-stickman",
      // Several packs can share a registered prompt.
      ...SERIES_FORMATS.filter((f) => f.guide).map((f) => f.prompt),
    ]),
  ]);
  // M10.1: every format names a prompt that is served
  for (const f of SERIES_FORMATS)
    expect(prompts.has(f.prompt), `${f.id} → ${f.prompt}`).toBe(true);
  const chat = prompts.get("series-chat")!({
    topic: "a lost dog",
    cast: "Mia, Leo",
  }).messages[0]!.content.text;
  expect(chat).toContain("chat-story-demo");
  expect(chat).toContain("Cast wanted: Mia, Leo");
  expect(chat).toContain("- chat: title, theme");
  const recipes = prompts.get("series-recipes")!({ topic: "caches" })
    .messages[0]!.content.text;
  expect(recipes).toContain("- how-it-works: title, boxes[]");
  expect(recipes).toContain("recipes-demo");
  const geo = prompts.get("series-recipes")!({
    topic: "Rainfall",
    pack: "geo-change",
  }).messages[0]!.content.text;
  expect(geo).toContain("Storyboard v1");
  expect(geo).toContain("geo-weather");
  expect(geo).toContain("dryRun:true");
  expect(geo).not.toContain("plan_series_episode");
  const skit = prompts.get("series-stickman")!({ topic: "passwords" })
    .messages[0]!.content.text;
  expect(skit).toContain("plan_series_episode");
  expect(skit).toContain("facepalm");
  expect(skit).toContain("server-room");
  expect(skit).toContain("reel://series/stickman-example");
});

it("previews a scene before rendering: refreshes the preview, waits for its voice, returns frames", async () => {
  const scenes = (state: string) => [
    { id: "s00", slug: "title", state: "ready", dur: 1.6 },
    { id: "s01", slug: "cold-open", state, dur: 16.7 },
  ];
  mocks.get
    .mockResolvedValueOnce({ episode: { json: { saved: true } } })
    .mockResolvedValueOnce({
      ok: true,
      issues: [],
      busy: false,
      scenes: scenes("ready"),
    });
  mocks.post
    .mockResolvedValueOnce({
      ok: true,
      issues: [],
      busy: true,
      scenes: scenes("voicing"),
    })
    .mockResolvedValueOnce({
      scene: "s01",
      timing: "voiced",
      dur: 16.7,
      frames: [
        { t: 2.1, label: 'line 0, "down"', jpeg: "AAAA" },
        { t: 9.5, label: "line 3", jpeg: "BBBB" },
      ],
    });
  const r = await tools()
    .get("preview_series_episode")!
    .run({
      id: "ep_abcdefghij",
      sceneId: "s01",
      at: [{ line: 0, word: "down" }, { line: 3 }],
      wait: true,
      waitSeconds: 10,
    });
  // the saved episode is previewed, focused on the scene
  expect(mocks.post.mock.calls[0]).toEqual([
    "/api/series-episodes/ep_abcdefghij/preview",
    { episode: { saved: true }, focus: "s01" },
  ]);
  expect(mocks.post.mock.calls[1]).toEqual([
    "/api/series-episodes/ep_abcdefghij/preview/s01/frames",
    { at: [{ line: 0, word: "down" }, { line: 3 }] },
  ]);
  const data = JSON.parse(r.content[0]!.text!) as Record<string, unknown>;
  expect(data.timing).toMatch(/^voiced/);
  expect(data.scenes).toEqual([
    "s00 title: voiced 1.6s",
    "s01 cold-open: voiced 16.7s",
  ]);
  expect(
    r.content.filter((c) => c.type === "image").map((c) => c.data),
  ).toEqual(["AAAA", "BBBB"]);
});

it("previews a draft without saving it and reports its issues", async () => {
  mocks.post.mockResolvedValueOnce({
    ok: false,
    issues: [{ path: "scenes.0.id", message: "bad id" }],
    busy: false,
    scenes: [],
  });
  const r = await tools()
    .get("preview_series_episode")!
    .run({ id: "ep_abcdefghij", episode: { scenes: [] } });
  expect(mocks.get).not.toHaveBeenCalled();
  expect(JSON.parse(r.content[0]!.text!)).toMatchObject({
    ok: false,
    issues: [{ path: "scenes.0.id" }],
  });
});

it("add_series_media uploads a file from this computer or copies a library asset", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(`${tmpdir()}/reel-media-`);
  writeFileSync(`${dir}/Logo Final.png`, Buffer.from("not really a png"));
  const media = { src: "media/logo-final.png", url: "/m", kind: "image" };
  mocks.post.mockResolvedValue({ media });
  const run = tools().get("add_series_media")!.run;
  const r = await run({ id: "ep_abcdefghij", path: `${dir}/Logo Final.png` });
  expect(mocks.post).toHaveBeenCalledWith(
    "/api/series-episodes/ep_abcdefghij/media",
    {
      base64: Buffer.from("not really a png").toString("base64"),
      name: "Logo Final.png",
    },
  );
  expect(JSON.parse(r.content[0]!.text!)).toEqual(media);
  await run({ id: "ep_abcdefghij", assetId: "a1" });
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/ep_abcdefghij/media",
    { assetId: "a1" },
  );
  const bad = await run({ id: "ep_abcdefghij" });
  expect(bad.isError).toBe(true);
});

it("lists, saves and deletes cast library characters, and plans with them", async () => {
  const ana = { id: "ana", name: "Ana", style: "classic" };
  mocks.get.mockResolvedValue({ cast: [ana] });
  expect((await call("series_cast", {})).data).toEqual([ana]);
  expect(mocks.get).toHaveBeenLastCalledWith("/api/series-cast");
  mocks.post.mockResolvedValue({ member: ana });
  await call("series_cast", { save: ana });
  expect(mocks.post).toHaveBeenLastCalledWith("/api/series-cast", ana);
  mocks.del.mockResolvedValue({ ok: true });
  await call("series_cast", { remove: "ana" });
  expect(mocks.del).toHaveBeenLastCalledWith("/api/series-cast/ana");
  mocks.post.mockResolvedValue({
    episode,
    plan: { step: "script", scenes: [] },
    prompt: "write it",
  });
  await tools()
    .get("plan_series_episode")!
    .run({
      outline: "A skit",
      castFrom: ["ana"],
    });
  expect(mocks.post).toHaveBeenLastCalledWith("/api/series-episodes/plan", {
    outline: "A skit",
    castFrom: ["ana"],
  });
});

it("fix_series_layout returns the diff and saves only with apply", async () => {
  const layout = {
    before: [{ scene: "s01", issues: [{ kind: "overflow" }] }],
    after: [],
    fixes: [{ path: "scenes.0.compose.elements.0", action: "widen" }],
    skipped: [],
    rounds: 1,
    diff: "s01 title (scenes.0.compose.elements.0): widen",
    applied: false,
    json: { scenes: [] },
  };
  mocks.post.mockResolvedValueOnce({ layout });
  const dry = await call("fix_series_layout", {
    id: "ep_abcdefghij",
    scenes: ["s01"],
  });
  expect(mocks.post).toHaveBeenCalledWith(
    "/api/series-episodes/ep_abcdefghij/layout",
    { scenes: ["s01"] },
  );
  expect(dry.data).toMatchObject({ applied: false, diff: layout.diff });
  expect(dry.data.next).toMatch(/apply=true/);
  expect(dry.data).not.toHaveProperty("json");
  mocks.post.mockResolvedValueOnce({ layout: { ...layout, applied: true } });
  const saved = await call("fix_series_layout", {
    id: "ep_abcdefghij",
    apply: true,
  });
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/ep_abcdefghij/layout",
    { apply: true },
  );
  expect(saved.data.applied).toBe(true);
});

it("review_series_episode returns issues, the diff and frames as images", async () => {
  const review = {
    before: [
      {
        scene: "s01",
        issues: [
          {
            kind: "still",
            message: "still frame: nothing moves 4.3–6.8 s",
            element: 1,
            t: 4.3,
            path: "scenes.0.compose.elements.1",
          },
        ],
      },
    ],
    after: [],
    fixes: [{ path: "scenes.0.compose.elements.1", action: "pulse" }],
    skipped: [],
    rounds: 1,
    diff: "s01 cards (scenes.0.compose.elements.1): pulse",
    applied: false,
    json: { scenes: [] },
    frames: [{ scene: "s01", t: 4.3, jpeg: "AAAA" }],
  };
  mocks.post.mockResolvedValueOnce({ review });
  const r = await call("review_series_episode", {
    id: "ep_abcdefghij",
    scenes: ["s01"],
    frames: 2,
  });
  expect(mocks.post).toHaveBeenCalledWith(
    "/api/series-episodes/ep_abcdefghij/review",
    { scenes: ["s01"], frames: 2 },
  );
  expect(r.data).toMatchObject({ applied: false, diff: review.diff });
  expect(r.data.issues).toEqual(review.before);
  expect(r.data.next).toMatch(/apply=true/);
  expect(r.data).not.toHaveProperty("json");
  expect(r.content[1]).toEqual({
    type: "image",
    data: "AAAA",
    mimeType: "image/jpeg",
  });
});

it("plan_series_episode review=true passes review and returns it", async () => {
  mocks.post.mockResolvedValueOnce({
    ok: true,
    issues: [],
    warnings: [],
    plan: {
      step: "visuals",
      scenes: [{ id: "s01", slug: "a", status: "written" }],
    },
    review: {
      before: [],
      after: [],
      fixes: [],
      skipped: [],
      rounds: 0,
      diff: "No changes.",
      applied: false,
    },
  });
  const r = await call("plan_series_episode", {
    id: "ep_abcdefghij",
    sceneId: "s01",
    reply: { compose: {} },
    review: true,
  });
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/ep_abcdefghij/plan/s01",
    { reply: JSON.stringify({ compose: {} }), review: true },
  );
  expect(r.data.review).toMatchObject({ issues: [], diff: "No changes." });
});

it.each([
  { form: "quiz", fields: { title: "Q" }, dryRun: true, render: "check" },
  { topic: "A counting story", requestKey: "retry" },
  { channel: { action: "save" }, dryRun: true },
  { cut: { action: "save" }, dryRun: true },
  { character: { action: "import", source: {} }, dryRun: true },
  { validateArtPack: {}, dryRun: true },
  { direction: { action: "undo", scene: "hook" }, dryRun: true },
  { direction: { action: "undo", scene: "hook" }, requestKey: "retry" },
])(
  "rejects unsupported create_series_episode guards before dispatch: %j",
  async (args) => {
    const result = await tools().get("create_series_episode")!.run(args);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toMatch(
      /dryRun and requestKey require a storyboard/,
    );
    expect(mocks.post).not.toHaveBeenCalled();
  },
);

it("compiles the documented Geo dry run and retains only the plan in brief output", async () => {
  const section = readFileSync("docs/MCP.md", "utf8").split(
    "## Geo Stories over stdio",
  )[1]!;
  const input = asSchema(
    tools().get("create_series_episode")!.config.inputSchema,
  ).parse(JSON.parse(section.split("```json")[1]!.split("```")[0]!));
  const { episode, warnings } = compileSeries(input.storyboard);
  const geography = geographyPlan(episode);
  expect(geography).toMatchObject([
    {
      scene: "s01",
      start: 0,
      stops: [
        { point: [178.441707, -18.133016] },
        { point: [-170.706645, -14.276611] },
      ],
    },
  ]);
  mocks.post.mockResolvedValue({
    episode,
    warnings,
    geography,
    duration: geography[0]!.duration,
    diff: [],
  });
  const reply = await call("create_series_episode", input);
  expect(reply.data).toEqual({
    geography,
    duration: geography[0]!.duration,
    scenes: 1,
    changed: 0,
    warnings: [],
  });
  expect(mocks.post).toHaveBeenCalledExactlyOnceWith(
    "/api/series-episodes/start",
    { storyboard: input.storyboard, dryRun: true },
  );
});

it("preserves storyboard guards and strips only the MCP response option", async () => {
  mocks.post.mockResolvedValue({
    episode: episode.json,
    diff: [],
    warnings: [],
    duration: 3,
  });
  const preview = { storyboard: { version: 1 }, dryRun: true };
  const reply = await call("create_series_episode", {
    ...preview,
    brief: true,
  });
  expect(reply.data).not.toHaveProperty("geography");
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/start",
    preview,
  );
  const save = { storyboard: preview.storyboard, requestKey: "retry" };
  await call("create_series_episode", save);
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/start",
    save,
  );
  const mixed = await tools()
    .get("create_series_episode")!
    .run({
      ...preview,
      channel: { action: "save" },
    });
  expect(mixed.isError).toBe(true);
  expect(mocks.post).toHaveBeenCalledTimes(2);
});

it("create_series_episode builds from a form or returns the script prompt", async () => {
  mocks.post.mockResolvedValueOnce({
    mode: "built",
    format: "quiz",
    suggested: false,
    aspect: "9:16",
    episode,
    next: "Built from the form: preview it, then render.",
  });
  const built = await call("create_series_episode", {
    form: "quiz",
    fields: { title: "Q", q1: "Why?" },
  });
  expect(mocks.post).toHaveBeenLastCalledWith("/api/series-episodes/start", {
    form: "quiz",
    fields: { title: "Q", q1: "Why?" },
  });
  expect(built.data).toMatchObject({
    mode: "built",
    id: "ep_abcdefghij",
    next: expect.stringMatching(/render/),
  });
  mocks.post.mockResolvedValueOnce({
    mode: "planned",
    format: "whiteboard",
    suggested: true,
    aspect: "16:9",
    episode,
    prompt: "SCRIPT PROMPT",
    next: "x",
  });
  const planned = await call("create_series_episode", {
    topic: "How an index works",
  });
  expect(planned.data).toMatchObject({
    formatPickedFromTopic: true,
    next: expect.stringMatching(/plan_series_episode/),
  });
  expect(planned.content[1]).toEqual({ type: "text", text: "SCRIPT PROMPT" });
});

it("list_series_formats shows each format's forms with the first column group", async () => {
  mocks.get.mockResolvedValueOnce({
    formats: [
      {
        id: "quiz",
        name: "Quiz",
        description: "",
        family: "explainer",
        aspects: ["9:16"],
        minutes: 1,
        prompt: "series-quiz",
        fields: [],
        uses: [],
        examples: [],
      },
    ],
  });
  const r = await call("list_series_formats", {});
  const forms = (
    r.data as unknown as Array<{
      forms: Array<{ id: string; columns: Array<{ key: string }> }>;
    }>
  )[0]!.forms;
  expect(forms.map((f) => f.id)).toEqual(["quiz"]);
  const keys = forms[0]!.columns.map((c) => c.key);
  expect(keys).toContain("q1_options");
  expect(keys).not.toContain("q2");
});

it("batch_series_episodes checks or makes the rows, with editor links", async () => {
  const SHEET = ["fact,source", "A,b", "B,"].join(String.fromCharCode(10));
  mocks.post.mockResolvedValueOnce({
    checked: false,
    created: 1,
    queued: 1,
    unknownColumns: ["colour"],
    rows: [
      {
        row: 1,
        title: "A",
        ok: true,
        issues: [],
        id: "ep_abcdefghij",
        jobId: "j1",
      },
      {
        row: 2,
        title: "B",
        ok: false,
        issues: [{ column: "source", message: "Source is required" }],
      },
    ],
  });
  const r = await call("batch_series_episodes", {
    form: "fact",
    sheet: SHEET,
    render: "check",
  });
  expect(mocks.post).toHaveBeenLastCalledWith("/api/series-episodes/batch", {
    form: "fact",
    sheet: SHEET,
    render: "check",
  });
  expect(r.data).toMatchObject({
    created: 1,
    queued: 1,
    unknownColumns: ["colour"],
  });
  expect((r.data.rows as Array<{ editor?: string }>)[0]!.editor).toMatch(
    /\/series\/ep_abcdefghij$/,
  );
  expect(r.data.next).toMatch(/render_series_episode/);
  const none = await tools()
    .get("batch_series_episodes")!
    .run({ form: "fact" });
  expect(none.isError).toBe(true);
});

it("brand_series_episode lists the kits, or puts one on and saves", async () => {
  mocks.get
    .mockResolvedValueOnce([
      { id: "k1", name: "Coral", isDefault: true, handle: "@coral" },
    ])
    .mockResolvedValueOnce({ episode: { json: { brand: { name: "Coral" } } } });
  const list = await call("brand_series_episode", { id: "ep_abcdefghij" });
  expect(list.data).toMatchObject({
    brand: { name: "Coral" },
    kits: [{ id: "k1", name: "Coral", isDefault: true }],
  });
  mocks.post.mockResolvedValueOnce({
    id: "ep_abcdefghij",
    ok: true,
    issues: [],
    brand: { name: "Coral", handle: "@coral" },
  });
  const put = await call("brand_series_episode", {
    id: "ep_abcdefghij",
    kitId: "k1",
  });
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/ep_abcdefghij/brand",
    { kitId: "k1" },
  );
  expect(put.data).toMatchObject({ ok: true, brand: { handle: "@coral" } });
  expect(put.data.editor).toMatch(/\/series\/ep_abcdefghij$/);
});

it("render_series_episode renders for a platform, or exports a finished render", async () => {
  const view = {
    jobId: "j9",
    state: "succeeded",
    stage: "finish",
    percent: 100,
    error: null,
    videoUrl: "/media/series/ep_abcdefghij/renders/j9.mp4",
    thumbnailUrl: null,
    contactSheetUrl: null,
    durationSeconds: 40,
    seconds: 30,
    platform: "reels",
    exports: [
      {
        platform: "reels",
        name: "Instagram Reels",
        videoUrl: "/media/series/ep_abcdefghij/renders/j9.reels.mp4",
        thumbs: [
          {
            name: "grid",
            label: "Profile grid 1080×1440",
            url: "/media/series/ep_abcdefghij/renders/j9.reels.grid.jpg",
          },
        ],
      },
    ],
  };
  mocks.post.mockResolvedValueOnce({ render: { ...view, state: "queued" } });
  await call("render_series_episode", {
    id: "ep_abcdefghij",
    platform: "reels",
    quality: "draft",
  });
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/ep_abcdefghij/renders",
    { quality: "draft", platform: "reels" },
  );
  mocks.post.mockResolvedValueOnce({ render: view });
  const r = await call("render_series_episode", {
    id: "ep_abcdefghij",
    jobId: "j9",
    platform: "reels",
  });
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/ep_abcdefghij/renders/j9/export",
    { platform: "reels" },
  );
  expect(r.data).toMatchObject({ platform: "reels" });
  const exports = r.data.exports as Array<{
    video: string;
    thumbs: Record<string, string>;
  }>;
  expect(exports[0]!.video).toMatch(/j9\.reels\.mp4$/);
  expect(exports[0]!.thumbs.grid).toMatch(/j9\.reels\.grid\.jpg$/);
});

it("translate_series_episode lists what to translate, then makes the copy", async () => {
  mocks.get.mockResolvedValueOnce({
    voiceId: "ef_dora",
    lines: [{ scene: "s01", text: "Hello there.", say: "Hello there" }],
    screen: [{ path: "episode.mark", text: "Demo" }],
  });
  const src = await call("translate_series_episode", {
    id: "ep_abcdefghij",
    language: "Spanish",
  });
  expect(mocks.get).toHaveBeenLastCalledWith(
    "/api/series-episodes/ep_abcdefghij/language?language=Spanish",
  );
  expect(src.data).toMatchObject({
    voiceId: "ef_dora",
    lines: ["Hello there."],
    screen: { "episode.mark": "Demo" },
  });
  mocks.post.mockResolvedValueOnce({
    episode: {
      ...episode,
      id: "ep_bbbbbbbbbb",
      warnings: [{ path: "voice.voiceId" }],
    },
    voiceId: "ef_dora",
    cues: 2,
  });
  const made = await call("translate_series_episode", {
    id: "ep_abcdefghij",
    language: "es",
    lines: ["Hola."],
  });
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/ep_abcdefghij/language",
    { language: "es", lines: ["Hola."] },
  );
  expect(made.data).toMatchObject({
    id: "ep_bbbbbbbbbb",
    voiceId: "ef_dora",
    wordCuesMovedToLines: 2,
    warnings: [{ path: "voice.voiceId" }],
  });
});

it("create_series_episode queues a render and render_series_episode follows it by jobId alone (M10.2)", async () => {
  mocks.post.mockResolvedValueOnce({
    mode: "built",
    format: "top-n",
    suggested: false,
    aspect: "9:16",
    episode,
    next: "Rendering: follow it with its jobId.",
    render: { jobId: "j42", state: "queued" },
  });
  const made = await call("create_series_episode", {
    form: "countdown",
    fields: { title: "T", item1: "a", item2: "b" },
    render: "check",
  });
  expect(mocks.post).toHaveBeenLastCalledWith("/api/series-episodes/start", {
    form: "countdown",
    fields: { title: "T", item1: "a", item2: "b" },
    render: "check",
  });
  expect(made.data).toMatchObject({
    id: "ep_abcdefghij",
    jobId: "j42",
    next: expect.stringContaining('render_series_episode { jobId: "j42" }'),
  });
  mocks.get
    .mockResolvedValueOnce({ episodeId: "ep_abcdefghij" })
    .mockResolvedValueOnce({
      render: {
        jobId: "j42",
        state: "running",
        stage: "render",
        percent: 40,
        error: null,
        videoUrl: null,
        thumbnailUrl: null,
        contactSheetUrl: null,
        durationSeconds: null,
        seconds: null,
      },
    });
  const followed = await call("render_series_episode", { jobId: "j42" });
  expect(mocks.get.mock.calls.slice(-2).map((c) => c[0])).toEqual([
    "/api/series-episodes/renders/j42",
    "/api/series-episodes/ep_abcdefghij/renders/j42",
  ]);
  expect(followed.data).toMatchObject({
    id: "ep_abcdefghij",
    jobId: "j42",
    percent: 40,
  });
  const none = await tools().get("render_series_episode")!.run({});
  expect(none.isError).toBe(true);
});

it("revise_series_episode asks for a scoped patch, then saves it and says what is re-voiced (M10.3)", async () => {
  mocks.post.mockResolvedValueOnce({
    mode: "prompt",
    prompt: "Revise this video episode…",
    scenes: ["s02"],
  });
  const asked = await call("revise_series_episode", {
    id: "ep_abcdefghij",
    instructions: "Punchier",
    scenes: ["s02"],
  });
  expect(mocks.post).toHaveBeenLastCalledWith(
    "/api/series-episodes/ep_abcdefghij/revise",
    { instructions: "Punchier", scenes: ["s02"] },
  );
  expect(asked.data).toMatchObject({
    scenes: ["s02"],
    prompt: expect.stringContaining("Revise"),
  });
  const patch = [
    { op: "replace", path: "/scenes/@s02/lines/0/text", value: "Two!" },
  ];
  mocks.post.mockResolvedValueOnce({
    mode: "revised",
    saved: true,
    changes: { unchanged: ["s01"], visual: [], revoiced: ["s02"] },
    warnings: [],
    preview: true,
    json: {},
  });
  const done = await call("revise_series_episode", {
    id: "ep_abcdefghij",
    patch,
    scenes: ["s02"],
  });
  expect(done.data).toMatchObject({
    saved: true,
    changes: { revoiced: ["s02"] },
    previewRefreshed: true,
  });
  expect(done.data).not.toHaveProperty("json");
  mocks.post.mockResolvedValueOnce({
    mode: "invalid",
    saved: false,
    issues: [{ path: "scenes.0.format", message: "custom" }],
  });
  const bad = await call("revise_series_episode", {
    id: "ep_abcdefghij",
    patch,
  });
  expect(bad.data).toMatchObject({
    saved: false,
    issues: [{ path: "scenes.0.format" }],
  });
  const none = await tools()
    .get("revise_series_episode")!
    .run({ id: "ep_abcdefghij" });
  expect(none.isError).toBe(true);
});

it("reviews a line's cloud speech without starting the scene preview", async () => {
  mocks.post.mockResolvedValue({ requests: 1, price: null });
  const r = await call("preview_series_episode", {
    id: episode.id,
    episode: episode.json,
    speech: "preflight",
    line: "scenes.0.lines.0",
  });
  expect(r.data.requests).toBe(1);
  expect(mocks.post).toHaveBeenCalledExactlyOnceWith(
    "/api/series-episodes/speech",
    {
      action: "preflight",
      episode: episode.json,
      line: "scenes.0.lines.0",
      permit: undefined,
    },
  );
});
