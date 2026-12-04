import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

import { draftSceneTiming, scenePreviewPage } from "../preview";
import { seriesAddons } from "../project";
import { episodeSchema } from "../schema";

const GUARD = readFileSync("src/series/compose/guard.js", "utf8");

/** guard.js over a stand-in runtime that calls markup, setup and the update like runtime.js. */
function guarded(elements: Record<string, unknown>, failScene = false) {
  const posted: unknown[] = [];
  const nodes: Array<{ innerHTML: string }> = [];
  const updates: Array<(t: number) => void> = [];
  const window: Record<string, unknown> = {
    COMPOSE_ELEMENTS: elements,
    parent: { postMessage: (m: unknown) => posted.push(m) },
    __timelines: {},
  };
  window.COMPOSE = (
    _id: string,
    spec: { elements: Array<{ type: string; __i?: number }> },
  ) => {
    if (failScene) throw new Error("the set broke");
    const X = window.COMPOSE_ELEMENTS as Record<
      string,
      {
        markup: (e: unknown) => string;
        setup?: (n: unknown, e: unknown) => unknown;
      }
    >;
    spec.elements.forEach((e, i) => {
      e.__i = i;
      const node = { innerHTML: X[e.type]!.markup(e) };
      nodes.push(node);
      const u = X[e.type]!.setup?.(node, e);
      if (typeof u === "function") updates.push(u as (t: number) => void);
    });
  };
  const root = { innerHTML: "", style: {} as Record<string, string> };
  const document = { querySelector: () => root };
  const ctx = vm.createContext({ window, document, console: { error() {} } });
  vm.runInContext(GUARD, ctx);
  return { window, posted, nodes, updates, root };
}

describe("compose preview guard (M8.2)", () => {
  it("boxes an element whose markup, setup or update throws, and keeps the others", () => {
    const g = guarded({
      ok: { markup: () => "<b>fine</b>", setup: () => () => {} },
      bad: {
        markup: () => {
          throw new Error("no items");
        },
      },
      late: {
        markup: () => "<i>late</i>",
        setup: () => (t: number) => {
          if (t > 1) throw new Error("tick broke");
        },
      },
    });
    (g.window.COMPOSE as (id: string, s: unknown) => void)("s01", {
      elements: [{ type: "ok" }, { type: "bad" }, { type: "late" }],
    });
    expect(g.nodes[0]!.innerHTML).toBe("<b>fine</b>");
    expect(g.nodes[1]!.innerHTML).toContain("data-compose-error");
    expect(g.nodes[1]!.innerHTML).toContain("bad (element 1) failed");
    g.updates.forEach((u) => u(0.5));
    expect(g.nodes[2]!.innerHTML).toBe("<i>late</i>");
    g.updates.forEach((u) => u(2));
    expect(g.nodes[2]!.innerHTML).toContain("tick broke");
    expect(g.window.COMPOSE_ERRORS).toEqual([
      { scene: "s01", element: 1, elementType: "bad", message: "no items" },
      { scene: "s01", element: 2, elementType: "late", message: "tick broke" },
    ]);
    expect(g.posted).toHaveLength(2);
  });

  it("boxes the whole scene when the failure is outside an element", () => {
    const g = guarded({}, true);
    (g.window.COMPOSE as (id: string, s: unknown) => void)("s02", {
      elements: [],
    });
    expect(g.root.innerHTML).toContain("Scene s02 failed");
    expect(g.root.innerHTML).toContain("the set broke");
  });

  it("loads in the preview only: a project (and so a render) never has it", () => {
    const episode = episodeSchema.parse(
      JSON.parse(readFileSync("examples/series/recipes-demo.json", "utf8")),
    );
    expect(seriesAddons(episode)).not.toContain("guard.js");
    const scene = episode.scenes[1]!;
    const page = scenePreviewPage({
      episode,
      sceneId: scene.id,
      timing: draftSceneTiming(scene),
      kit: "/kit",
    });
    expect(page).toContain('<script src="/kit/guard.js"></script>');
  });
});
