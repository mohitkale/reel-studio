import { it, expect, vi, afterEach } from "vitest";
import storyboard from "../../examples/series/storyboards/second-cup.json";
import { POST } from "@/app/api/mcp/route";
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
