// @vitest-environment node
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { SERIES_FORMATS } from "@/series/catalog";
import { compileSeries } from "@/series/compile";
import { cinematicTemplates } from "@/series/cinematic-templates";
import { lintStoryboard } from "@/storyboard";
import { registerTools } from "../../mcp/src/tools";
import { registerResources } from "../../mcp/src/resources";
import { authoringIndex, authoringOptions } from "../../mcp/src/authoring";
import { ApiError } from "../../mcp/src/client";

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../../mcp/src/client.js", async (original) => ({
  ...(await original<typeof import("../../mcp/src/client")>()),
  apiGet: mocks.get,
  apiPost: mocks.post,
}));
beforeEach(() => {
  mocks.get.mockReset();
  mocks.post.mockReset();
});

async function connected(
  test: (client: Client) => Promise<void>,
  mode = "core",
) {
  const client = new Client({ name: "test", version: "1" });
  const server = new McpServer({ name: "reel-studio", version: "1" });
  registerTools(server, mode);
  registerResources(server);
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(a);
    await client.connect(b);
    await test(client);
  } finally {
    await client.close();
    await server.close();
  }
}
async function call(
  client: Client,
  name: string,
  args: Record<string, unknown>,
  error = false,
) {
  const r = await client.callTool({ name, arguments: args });
  const text = z.array(z.object({ text: z.string() })).parse(r.content)[0]!
    .text;
  expect(Boolean(r.isError), text.slice(0, 200)).toBe(error);
  return text;
}

it("keeps routine details in the brief MCP dry run and rejects an unknown partner",async()=>{
  const { runSeriesCompile }=await import("./series-compile");
  const { compileRequestSchema }=await import("@/series/compile-request");
  mocks.post.mockImplementation((_path,body)=>runSeriesCompile(compileRequestSchema.parse(body)));
  await connected(async client=>{
    const raw=await call(client,"list_options",{workflow:"series",format:"stickman-skit",example:"one-more-turn"});
    const {storyboard,routinePresets,examples}=JSON.parse(raw);
    expect(routinePresets.map((p:{style:string})=>p.style)).toContain("bhangra");
    expect(examples).toContain("the-last-white-kurta");
    const result=JSON.parse(await call(client,"create_series_episode",{storyboard,brief:true,dryRun:true}));
    expect(result.routines[0]).toMatchObject({beats:64,seconds:24,bpm:160});
    expect(result.routines[0].camera[4]).toMatchObject({shot:"hands",seconds:12});
    storyboard.scenes[0].staging.world.routine.partner="unknown";
    expect(await call(client,"create_series_episode",{storyboard,dryRun:true},true)).toContain("/routine/partner");
    expect(mocks.post.mock.calls.every(([path,body])=>path==="/api/series-episodes/start" && body.dryRun)).toBe(true);
  });
});

it("offers a portable recorded-performance starter without embedded media",async()=>{
  await connected(async client=>{
    const result=JSON.parse(await call(client,"list_options",{
      workflow:"series",format:"stickman-skit",example:"they-need-the-box",
    }));
    const {episode}=compileSeries(result.storyboard);
    expect(result.guide).toContain("pushIn");
    expect(episode.world?.portrait).toBe("fill");
    expect(episode.scenes.at(-1)?.world?.storytime?.pushIn?.target).toBe("animal");
    expect(episode.scenes.every(s=>!s.world?.storytime?.take)).toBe(true);
  });
});

it.each(["extra-foam", "special-delivery"])(
  "round-trips Storytime drawings via list_options for %s",
  async (example) => {
    await connected(async (client) => {
      const result = JSON.parse(await call(client, "list_options", {
        workflow: "series", format: "stickman-skit", example,
      }));
      expect(result.guide).toContain("staging.world.storytime");
      expect(result.guide).toContain("storytime.guest.keys");
      result.storyboard.scenes[0].staging.world.storytime.keys[0].face = "angry";
      const {episode} = compileSeries(result.storyboard);
      expect(episode.scenes[0]!.world?.storytime?.keys[0]!.face).toBe("angry");
      const last=episode.scenes.at(-1)!.world!.storytime!;
      expect(last.guest?.keys?.some(key=>key.action==="hop")).toBe(true);
      expect(last.keys[0]!.squeeze).toBeGreaterThan(0);
    });
  },
);

it.each(["the-shortcut", "one-small-push"])(
  "offers an editable close-up via list_options for %s",
  async (example) => {
    await connected(async (client) => {
      const result = JSON.parse(await call(client, "list_options", {
        workflow: "series", format: "stickman-skit", example,
      }));
      expect(result.guide).toContain("handling.grip");
      const world = result.storyboard.scenes.at(-1).staging.world;
      expect(world.camera).toBe("hands");
      expect(world.handling.grip).toBe(example === "the-shortcut" ? "cradle" : "wrap");
      world.handling.grip = "pinch";
      expect(() => compileSeries(result.storyboard)).not.toThrow();
    });
  },
);

it.each(["core", "all"])(
  "maps the full feature inventory to tools registered in %s mode",
  async (mode) => {
    await connected(async (client) => {
      const { tools } = await client.listTools();
      const report = z
        .object({
          mode: z.string(),
          features: z.array(
            z.object({
              id: z.string(),
              name: z.string(),
              tools: z.array(z.string()),
              requiresAll: z.array(z.string()).optional(),
            }),
          ),
        })
        .parse(
          JSON.parse(
            await call(client, "list_options", { workflow: "features" }),
          ),
        );
      expect(report.mode).toBe(mode);
      expect(report.features.flatMap((f) => f.tools).sort()).toEqual(
        tools.map((t) => t.name).sort(),
      );
      const restricted = report.features.flatMap((f) => f.requiresAll ?? []);
      expect(restricted.includes("control_editorial_storyboard")).toBe(
        mode === "core",
      );
      expect(report.features.find((f) => f.id === "SET01")?.tools).toEqual([]);
      expect(mocks.get).not.toHaveBeenCalled();
      expect(mocks.post).not.toHaveBeenCalled();
    }, mode);
  },
);

it("supplies compact, compilable Storyboard v1 sources even for legacy compose packs", async () => {
  const ids = SERIES_FORMATS.map((f) => f.id);
  const index = authoringIndex();
  expect(index.formats).toEqual(ids);
  for (const format of ids) {
    const { examples } = z
      .object({ examples: z.array(z.string()).min(3) })
      .parse(await authoringOptions({ workflow: "series", format }, false));
    expect(new Set(examples).size).toBe(examples.length);
    for (const example of examples) {
      const { storyboard } = z
        .object({ storyboard: z.unknown() })
        .parse(
          await authoringOptions(
            { workflow: "series", format, example },
            false,
          ),
        );
      expect(storyboard).toMatchObject({ version: 1, pack: { id: format } });
      expect(compileSeries(storyboard).episode.scenes.length).toBeGreaterThan(
        0,
      );
    }
  }
  for (const [example, workflow] of [
    ...index.videoExamples.map((id) => [id, "video"] as const),
    ["podcast", "podcast"] as const,
  ]) {
    const { storyboard } = z
      .object({ storyboard: z.unknown() })
      .parse(await authoringOptions({ workflow, example }, false));
    expect(lintStoryboard(storyboard).storyboard?.kind).toBe(workflow);
  }
  expect(mocks.post).not.toHaveBeenCalled();
});

it("offers targeted schemas, editable prompts, named shots and the compiler's beat plan over MCP", async () => {
  await connected(async (client) => {
    const index = JSON.parse(
      await call(client, "list_options", { field: "index" }),
    );
    expect(index.required).toMatchObject({
      video: ["version", "title", "scenes"],
      scene: ["type", "headline", "narration"],
      pack: ["id", "version"],
    });
    expect(index.fields).toEqual(
      expect.arrayContaining([
        "pack.cinematic",
        "staging.shot",
        "staging.map",
        "recipe.quiz",
        "scene.chart",
        "podcast",
        "element.cinematic",
      ]),
    );
    for (const field of [
      "pack.cinematic",
      "staging.shot",
      "recipe.quiz",
      "podcast",
      "scene.chart",
      "element.cinematic",
    ]) {
      const result = JSON.parse(await call(client, "list_options", { field }));
      expect(result).toMatchObject({
        field,
        schema: { $schema: expect.any(String) },
      });
    }
    for (const { id, board } of cinematicTemplates) {
      const example = {
        workflow: "series",
        format: "cinematic-edits",
        example: id,
      };
      const prompt = await client.getPrompt({
        name: "write-storyboard",
        arguments: { ...example, topic: "A world in a single beat" },
      });
      expect(JSON.stringify(prompt.messages)).toContain("dryRun:true");
      const sample = JSON.parse(await call(client, "list_options", example));
      expect(sample.storyboard).toEqual(board);
    }
    const source = cinematicTemplates.find(
      (t) => t.id === "from-dew-to-orbit",
    )!.board;
    const { episode, warnings } = compileSeries(source);
    mocks.post.mockResolvedValueOnce({
      episode,
      warnings,
      diff: [],
      duration: 8,
    });
    const preview = JSON.parse(
      await call(client, "create_series_episode", {
        storyboard: source,
        brief: true,
        dryRun: true,
      }),
    );
    expect(preview.cinematic).toMatchObject([
      { sceneId: "s01", subject: "droplet", startSeconds: 0 },
      { sceneId: "s02", subject: "crystal", startSeconds: 2 },
      { sceneId: "s03", subject: "planet", startSeconds: 4 },
    ]);
    expect(mocks.post).toHaveBeenCalledExactlyOnceWith(
      "/api/series-episodes/start",
      { storyboard: source, dryRun: true },
    );
  });
});

it("rejects unregistered paths and mixed filters before requesting library data", async () => {
  await connected(async (client) => {
    for (const query of [
      { workflow: "video", example: "../../private" },
      { field: "__proto__.constructor" },
      { workflow: "assets", field: "podcast" },
      { workflow: "series", format: "quiz", example: "cosmic-odyssey" },
    ])
      await call(client, "list_options", query, true);
    expect(mocks.get).not.toHaveBeenCalled();
    mocks.get.mockResolvedValueOnce([
      {
        id: "a1",
        name: "pulse",
        type: "audio",
        url: "secret",
        meta: { private: true },
      },
    ]);
    const assets = JSON.parse(
      await call(client, "list_options", {
        workflow: "assets",
        assetType: "audio",
      }),
    );
    expect(assets.assets).toEqual([{ id: "a1", name: "pulse", type: "audio" }]);
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith("/api/assets?type=audio");
    expect(mocks.post).not.toHaveBeenCalled();
  });
});

it("uses the Studio planner without side effects and refuses unsupported or misrouted dry runs", async () => {
  await connected(async (client) => {
    for (const [tool, storyboard] of [
      ["create_video", { pack: { id: "quiz" } }],
      ["create_podcast", { kind: "video" }],
      ["create_video", { kind: "podcast" }],
    ] as const)
      await call(client, tool, { storyboard, dryRun: true }, true);
    await call(
      client,
      "create_video",
      { source: { path: "clip.mov" }, dryRun: true },
      true,
    );
    expect(mocks.post).not.toHaveBeenCalled();
    const nested = { storyboard: { version: 1 }, dryRun: false };
    mocks.post.mockResolvedValue({
      dryRun: true,
      plan: { estimatedSeconds: 5 },
    });
    await call(client, "create_video", { storyboard: nested, dryRun: true });
    expect(mocks.post).toHaveBeenLastCalledWith("/api/storyboards", {
      storyboard: nested,
      dryRun: true,
    });
    const podcast = JSON.parse(
      await call(client, "list_options", { workflow: "podcast" }),
    ).storyboard;
    await call(client, "create_podcast", { storyboard: podcast, dryRun: true });
    expect(mocks.post).toHaveBeenLastCalledWith("/api/storyboards", {
      storyboard: podcast,
      dryRun: true,
    });
    mocks.post.mockRejectedValueOnce(
      new ApiError("Invalid", 422, [
        { path: "turns.0.speaker", message: "Unknown speaker" },
      ]),
    );
    const bad = JSON.parse(
      await call(
        client,
        "create_podcast",
        { storyboard: podcast, dryRun: true },
        true,
      ),
    );
    expect(bad.issues[0].path).toBe("turns.0.speaker");
    expect(mocks.get).not.toHaveBeenCalled();
    mocks.get.mockResolvedValueOnce({
      job: { status: "queued", sceneCount: 1, scene: 0 },
    });
    const current = JSON.parse(
      await call(client, "get_job", { jobId: "j1", podcastId: "p1" }),
    );
    expect(current).toMatchObject({
      jobId: "j1",
      podcastId: "p1",
      state: "queued",
    });
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith(
      "/api/podcasts/p1/takes/j1",
    );
  });
});
