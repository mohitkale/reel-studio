// @vitest-environment node
import { createHash } from "node:crypto";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { afterEach, it, expect, vi } from "vitest";
import { POST } from "./route";
let dir = "";
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  if (dir) await rm(dir, { recursive: true, force: true });
});
it("denies legacy, wrong scope, disallowed vendor and exhausted token before any egress", async () => {
  const episode = JSON.parse(
    await readFile("examples/series/voices/hindi-elevenlabs.json", "utf8"),
  );
  dir = await mkdtemp(path.join(tmpdir(), "series-allowance-"));
  vi.stubEnv("REEL_SERIES_TAKE_DIR", dir);
  vi.stubEnv("REEL_STRICT_AUTH", "1");
  vi.stubEnv("MCP_API_TOKEN", "legacy-fixture");
  vi.stubEnv("ELEVENLABS_API_KEY", "fixture");
  const send = (token: string, body: object) =>
    POST(
      new Request("http://localhost/api/series-episodes/speech", {
        method: "POST",
        headers: { host: "localhost", authorization: "Bearer " + token },
        body: JSON.stringify(body),
      }),
    );
  const transport = vi.fn();
  vi.stubGlobal("fetch", transport);
  const policy = {
    id: "qa",
    name: "test",
    tokenHash: createHash("sha256").update("named-fixture").digest("hex"),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
    scopes: ["studio:read", "studio:write"],
    allowedProviders: ["elevenlabs"],
    paidProviders: ["elevenlabs"],
    maxDurationSeconds: 15,
    maxBatchSize: 1,
    paidRequestLimit: 2,
    paidRequestsUsed: 0,
  };
  for (const [token, overrides] of [
    ["legacy-fixture", {}],
    ["named-fixture", { scopes: ["studio:read"] }],
    ["named-fixture", { allowedProviders: [] }],
    ["named-fixture", { paidProviders: [] }],
    ["named-fixture", { paidRequestsUsed: 1 }],
  ] as const) {
    vi.stubEnv(
      "MCP_NAMED_TOKENS",
      JSON.stringify([{ ...policy, ...overrides }]),
    );
    const review = await send(token, { action: "preflight", episode });
    expect(review.status).toBe(200);
    const { permit } = await review.json();
    const denied = await send(token, { action: "prepare", episode, permit });
    expect(denied.status).toBe(403);
  }
  expect(
    (
      await send("legacy-fixture", {
        action: "prepare",
        episode,
        apiKey: "fixture",
      })
    ).status,
  ).toBe(400);
  expect(transport).not.toHaveBeenCalled();
});
