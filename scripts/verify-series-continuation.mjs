// Run against a local Studio with a scoped studio:read + studio:write token.
// The output folder receives the reopened episode JSON for draft frame review.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const out = process.argv[2];
const token = process.env.REEL_STUDIO_MCP_TOKEN;
const url = new URL(process.env.REEL_STUDIO_URL ?? "http://127.0.0.1:3000");
if (
  !out ||
  !token ||
  !["127.0.0.1", "[::1]", "localhost"].includes(url.hostname)
)
  throw new Error(
    "Supply an output directory, a loopback Studio URL and a scoped MCP token.",
  );
const { script, ...plan } = JSON.parse(
  await readFile("examples/series/continuations/second-cup.json", "utf8"),
);
const base = JSON.parse(
  await readFile("examples/series/stickman-two-demo.json", "utf8"),
);
const client = new Client({ name: "continuation-check", version: "1" });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: ["--import", "tsx", "mcp/src/index.ts"],
  env: { REEL_STUDIO_URL: url.origin, REEL_STUDIO_MCP_TOKEN: token },
});
async function call(name, args) {
  const result = await client.callTool({ name, arguments: args });
  assert.ok(!result.isError, JSON.stringify(result.content));
  return JSON.parse(result.content[0].text);
}
await client.connect(transport);
try {
  await mkdir(out, { recursive: true });
  for (const aspect of ["9:16", "1:1", "16:9"]) {
    const { id } = await call("plan_series_episode", { ...plan, aspect });
    const applied = await call("plan_series_episode", { id, script });
    assert.ok(applied.ok, JSON.stringify(applied));
    const { episode } = await call("get_series_episode", { id });
    assert.equal(episode.episode.aspect, aspect);
    assert.deepEqual(episode.cast, base.cast);
    assert.deepEqual(episode.voice, base.voice);
    assert.deepEqual(episode.episode.captions, base.episode.captions);
    assert.equal(episode.episode.lipSync, base.episode.lipSync);
    await writeFile(
      path.join(out, aspect.replace(":", "x") + ".json"),
      JSON.stringify(episode, null, 2),
    );
    console.log(aspect, "reopened", id);
  }
} finally {
  await client.close();
}
