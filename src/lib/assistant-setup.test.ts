import { expect, it } from "vitest";
import { assistantSetup, clients } from "./assistant-setup";
it.each(clients)(
  "produces a stdio config without a shell or credentials for %s",
  (client) => {
    const r = assistantSetup(
      client,
      "C:\\My project\\",
      "C:\\Node JS\\node.exe",
    )!;
    expect(r.config).toContain("C:/My project/bin/reel-studio.mjs");
    expect(r.config).not.toContain("TOKEN");
    if (client !== "Codex")
      expect(JSON.parse(r.config).mcpServers["reel-studio"].args[1]).toBe(
        "mcp",
      );
    else expect(r.config).toContain("tool_timeout_sec = 600");
  },
);
it("requires explicit absolute executable and project paths", () => {
  expect(assistantSetup("Codex", "./studio", "node")).toBeNull();
  expect(assistantSetup("Codex", '/demo/"two"', "/bin/node")!.config).toContain(
    JSON.stringify('/demo/"two"/bin/reel-studio.mjs'),
  );
});
