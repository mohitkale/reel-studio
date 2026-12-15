import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

export async function connectFixtureClient(
  token = process.env.REEL_STUDIO_MCP_TOKEN,
) {
  const url = new URL(process.env.REEL_STUDIO_URL ?? "http://127.0.0.1:3000");
  if (!token || !["127.0.0.1", "[::1]", "localhost"].includes(url.hostname))
    throw new Error("Supply a loopback Studio URL and a scoped MCP token.");
  const client = new Client({ name: "series-fixture", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ["--import", "tsx", "mcp/src/index.ts"],
    env: {
      ...(process.env.NODE_OPTIONS?.includes("fixture-loopback.cjs")
        ? { NODE_OPTIONS: process.env.NODE_OPTIONS }
        : {}),
      REEL_STUDIO_URL: url.origin,
      REEL_STUDIO_MCP_TOKEN: token,
    },
  });
  async function call(name, args) {
    const result = await client.callTool({ name, arguments: args }, undefined, {
      timeout: 240_000,
    });
    assert.ok(!result.isError, JSON.stringify(result.content));
    return JSON.parse(result.content[0].text);
  }
  await client.connect(transport);
  return { call, client, close: () => client.close() };
}
