export const clients = ["Claude Desktop", "Codex", "Antigravity"] as const;
export function assistantSetup(
  client: (typeof clients)[number],
  folder: string,
  executable: string,
) {
  const base = folder.trim().replaceAll("\\", "/").replace(/\/+$/, ""),
    command = executable.trim().replaceAll("\\", "/");
  const absolute = /^(?:\/|[a-z]:\/)/i;
  if (
    !absolute.test(base) ||
    !absolute.test(command) ||
    /[\x00-\x1f]/.test(base + command)
  )
    return null;
  const args = [base + "/bin/reel-studio.mjs", "mcp"];
  const config =
    client === "Codex"
      ? [
          "[mcp_servers.reel-studio]",
          "command = " + JSON.stringify(command),
          "args = " + JSON.stringify(args),
          "tool_timeout_sec = 600",
        ].join("\n")
      : JSON.stringify(
          { mcpServers: { "reel-studio": { command, args } } },
          null,
          2,
        );
  return {
    config,
    file:
      client === "Codex"
        ? "~/.codex/config.toml"
        : client === "Claude Desktop"
          ? "claude_desktop_config.json"
          : "mcp_config.json",
  };
}
export const testPrompt =
  "Use Reel Studio list_series_formats for stickman-skit with sampleOnly true. Report the sample title. Do not save or render.";
export const creatorPrompt =
  "Using Reel Studio, load the stickman-skit sample, then write a portrait Storyboard v1 about a screen-time app. Keep the characters on consistent sides. Call create_series_episode with dryRun true, show the dialogue and wait for my approval. Do not use paid providers.";
