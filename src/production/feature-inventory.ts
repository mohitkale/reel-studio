interface Inventory {
  capabilities: Map<
    string,
    { name: string; disposition: string; mode: string; tests: string[] }
  >;
  pages: Map<string, string>;
  routes: Map<string, string>;
  tools: Map<string, string>;
  resources: Map<string, string>;
}

function cells(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((c) => c.trim());
}

/** Parse the machine-readable tables in docs/FEATURES.md. */
export function parseFeatures(markdown: string): Inventory {
  const inv: Inventory = {
    capabilities: new Map(),
    pages: new Map(),
    routes: new Map(),
    tools: new Map(),
    resources: new Map(),
  };
  let section = "";
  for (const line of markdown.split("\n")) {
    const heading = /^##\s+(.*)$/.exec(line);
    if (heading) {
      section = heading[1]!.trim();
      continue;
    }
    if (!line.startsWith("|") || /^\|\s*-/.test(line)) continue;
    const c = cells(line);
    const first = c[0]?.replace(/^`|`$/g, "") ?? "";
    if (section === "Capabilities" && /^[A-Z]{2,4}\d{2}$/.test(first)) {
      if (inv.capabilities.has(first))
        throw new Error(`Duplicate capability ID: ${first}`);
      const tests = [...(c[6] ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
      inv.capabilities.set(first, {
        name: c[1] ?? first,
        disposition: c[7] ?? "",
        mode: c[8] ?? "",
        tests,
      });
    } else if (section === "Pages" && first.startsWith("/")) {
      inv.pages.set(first, c[1] ?? "");
    } else if (section === "REST routes" && /^[A-Z]+ \//.test(first)) {
      inv.routes.set(first, c[1] ?? "");
    } else if (section === "MCP tools" && /^[a-z][a-z0-9_]+$/.test(first)) {
      inv.tools.set(first, c[1] ?? "");
    } else if (section === "MCP resources" && first.startsWith("reel://")) {
      inv.resources.set(first, c[1] ?? "");
    }
  }
  return inv;
}
