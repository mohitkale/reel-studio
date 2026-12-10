// Run from the repository root. Saves one episode and inspects its voice plan.
// No LLM, cloud synthesis, or credentials in episode JSON.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const file =
  process.argv[2] ?? "examples/series/voices/hinglish-cloud-cast.json";
const episode = JSON.parse(await readFile(file, "utf8"));
const client = new Client({ name: "series-voice-example", version: "1" });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [path.resolve("bin/reel-studio.mjs"), "mcp"],
  env: Object.fromEntries(
    Object.entries(process.env).filter(([, v]) => v !== undefined),
  ),
});
async function call(name, args) {
  const result = await client.callTool({ name, arguments: args });
  if (result.isError) throw new Error(result.content[0].text);
  return JSON.parse(result.content[0].text);
}
try {
  await client.connect(transport);
  const saved = await call("save_series_episode", {
    episode,
    name: path.basename(file, ".json"),
  });
  const plan = await call("preview_series_episode", {
    id: saved.id,
    speech: "preflight",
  });
  console.log(JSON.stringify({ id: saved.id, ...plan }, null, 2));
} finally {
  await client.close();
}
