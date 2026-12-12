import { it, expect, vi, afterEach } from "vitest";
import storyboard from "../../examples/series/storyboards/second-cup.json";
import { POST } from "@/app/api/mcp/route";
import { GET as formats } from "@/app/api/series-formats/route";
const mocks = vi.hoisted(() => ({ named: vi.fn(), legacy: vi.fn() }));
vi.mock("@/server/secrets", () => ({
  getMcpToken: mocks.legacy,
  findNamedMcpToken: mocks.named,
}));
vi.mock("@/server/local-engine", () => ({ peekLocalSecret: () => undefined }));
function request(
  method = "tools/list",
  params: object = {},
  headers: Record<string, string> = {},
) {
  return POST(
    new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        host: "localhost",
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        authorization: "Bearer test",
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it("is opt-in and rejects browser origins, missing credentials and legacy tokens", async () => {
  vi.stubEnv("REEL_MCP_HTTP", "0");
  expect((await request()).status).toBe(404);
  vi.stubEnv("REEL_MCP_HTTP", "1");
  expect(
    (await request("tools/list", {}, { origin: "https://example.com" })).status,
  ).toBe(403);
  expect((await request("tools/list", {}, { authorization: "" })).status).toBe(
    401,
  );
  mocks.legacy.mockReturnValue("test");
  expect((await request()).status).toBe(403);
});
it("isolates named capabilities and refuses unkeyed or read-only writes", async () => {
  vi.stubEnv("REEL_MCP_HTTP", "1");
  mocks.named.mockImplementation((token: string) => ({
    scopes:
      token === "test" ? ["studio:read"] : ["studio:read", "production:submit"],
  }));
  const [read, submit] = await Promise.all([
    request(),
    request("tools/list", {}, { authorization: "Bearer second" }),
  ]);
  const tools = (await read.json()).result.tools.map(
    (t: { name: string }) => t.name,
  );
  expect(tools).toEqual([
    "list_series_formats",
    "create_series_episode",
    "review_series_episode",
  ]);
  expect((await submit.json()).result.tools).toHaveLength(4);
  const denied = await request("tools/call", {
    name: "create_series_episode",
    arguments: { storyboard: {}, dryRun: false, requestKey: "sample" },
  });
  expect((await denied.json()).result.isError).toBe(true);
});

it("checks a real storyboard without saving by default and requires a key for writers", async () => {
  vi.stubEnv("REEL_MCP_HTTP", "1");
  mocks.named.mockReturnValue({ scopes: ["studio:read"] });
  const result = (
    await (
      await request("tools/call", {
        name: "create_series_episode",
        arguments: { storyboard },
      })
    ).json()
  ).result;
  expect(result.isError).toBe(false);
  const draft = JSON.parse(result.content[0].text);
  expect(draft.duration).toBeGreaterThan(0);
  expect(draft.diff).toHaveLength(storyboard.scenes.length);
  expect(draft).not.toHaveProperty("id");
  mocks.named.mockReturnValue({ scopes: ["studio:read", "studio:write"] });
  const denied = await request("tools/call", {
    name: "create_series_episode",
    arguments: { storyboard, dryRun: false },
  });
  expect((await denied.json()).result.isError).toBe(true);
});

it("discovers channel categories and dry-runs a real starter on a read-only connection", async () => {
  vi.stubEnv("REEL_MCP_HTTP", "1");
  mocks.named.mockReturnValue({ scopes: ["studio:read"] });
  const call = async (name: string, args: object) => {
    const res = await request("tools/call", { name, arguments: args });
    const { result } = await res.json();
    expect(result.isError).toBe(false);
    return JSON.parse(result.content[0].text);
  };
  const { starters } = await call("list_series_formats", { starter: "all" });
  expect(starters).toContainEqual(
    expect.objectContaining({ id: "food", recipe: "steps" }),
  );
  const { sampleJson, instructions } = await call("list_series_formats", {
    starter: "food",
  });
  expect(instructions).toContain("dryRun");
  expect(sampleJson).toMatchObject({
    version: 1,
    pack: { id: "recipe-explainer" },
  });
  const dryRun = await call("create_series_episode", {
    storyboard: sampleJson,
  });
  expect(dryRun.diff).toHaveLength(sampleJson.scenes.length);
  expect(dryRun.duration).toBeGreaterThan(0);
  expect(dryRun).not.toHaveProperty("id");
});

it("rejects invalid, unknown or ambiguous channel starter requests", async () => {
  vi.stubEnv("REEL_MCP_HTTP", "1");
  mocks.named.mockReturnValue({ scopes: ["studio:read"] });
  for (const args of [
    { starter: "unknown" },
    { starter: "food/invalid" },
    { starter: "all", offset: 0 },
    { starter: "all", format: "quiz" },
    { starter: "all", graphics: {} },
  ]) {
    const res = await request("tools/call", {
      name: "list_series_formats",
      arguments: args,
    });
    expect((await res.json()).result.isError).toBe(true);
  }
  for (const query of [
    "starter=",
    "starter=unknown",
    "starter=all&starter=tech",
    "starter=all&gallery=0",
    "graphics=true&starter=tech",
  ]) {
    const res = await formats(
      new Request("http://localhost/api/series-formats?" + query, {
        headers: { host: "localhost", authorization: "Bearer test" },
      }),
    );
    expect(res.status).toBe(400);
  }
});

it("returns compact gallery and directed storyboards over the read-only HTTP surface", async () => {
  vi.stubEnv("REEL_MCP_HTTP", "1");
  mocks.named.mockReturnValue({ scopes: ["studio:read"] });
  const call = async (name: string, args: object) => {
    const res = await request("tools/call", { name, arguments: args });
    const { result } = await res.json();
    expect(result.isError).toBe(false);
    return JSON.parse(result.content[0].text);
  };
  const discover = "list_series_formats",
    format = "cinematic-edits";
  const catalog = await call(discover, { format, example: "all" });
  expect(catalog.examples).toContain("from-dew-to-orbit");
  expect(JSON.stringify(catalog.shot)).toContain("movement");
  expect(JSON.stringify(catalog.settings)).toContain("bpm");
  const quiz = await call(discover, { format: "quiz", gallery: 0 });
  expect(quiz.sampleJson.pack.id).toBe("quiz");
  expect(quiz.sampleJson.scenes[0].staging.compose).toBeDefined();
  const shot = await call(discover, { format, example: "from-dew-to-orbit" });
  expect(shot.sampleJson.scenes[0].staging.shot.subject).toBe("droplet");
  for (const { sampleJson } of [quiz, shot]) {
    const draft = await call("create_series_episode", {
      storyboard: sampleJson,
    });
    expect(draft.duration).toBeGreaterThan(0);
    expect(draft).not.toHaveProperty("id");
  }
  const denied = await request("tools/call", {
    name: "create_series_episode",
    arguments: {
      storyboard: shot.sampleJson,
      dryRun: false,
      requestKey: "denied",
    },
  });
  expect((await denied.json()).result.isError).toBe(true);
});

it("rejects ambiguous selectors, unknown templates and missing read scope", async () => {
  vi.stubEnv("REEL_MCP_HTTP", "1");
  const format = "cinematic-edits",
    example = "from-dew-to-orbit";
  const call = (args: object) =>
    request("tools/call", { name: "list_series_formats", arguments: args });
  mocks.named.mockReturnValue({ scopes: ["studio:read"] });
  for (const input of [
    { format, example: "missing-template" },
    { format, example: "../private" },
    { format: "quiz", example },
    { format, example, gallery: 0 },
    { format, example, offset: 0 },
    { format, example, starter: "food" },
    { example },
    { gallery: 0 },
    { format, gallery: 3 },
    { format, gallery: 0, offset: 0 },
  ]) {
    const result = await call(input);
    expect((await result.json()).result.isError).toBe(true);
  }
  mocks.named.mockReturnValue({ scopes: ["studio:write"] });
  expect((await call({ format, example })).status).toBe(403);
});
