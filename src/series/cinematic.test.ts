import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { elementSchema } from "./compose/schema";
import { draftSceneTiming, scenePreviewPage } from "./preview";
import { seriesAddons, seriesKitFile, writeSeriesProject } from "./project";
import { episodeSchema } from "./schema";

it("bounds cinematic inputs and keeps other compositions free of the add-on", () => {
  const input = { type: "cinematic" };
  expect(elementSchema.parse(input)).toMatchObject({
    motion: 1,
    seed: 216,
    palette: "solar",
  });
  for (const bad of [
    { motion: -1 },
    { motion: 1.1 },
    { seed: -1 },
    { palette: "unknown" },
  ])
    expect(elementSchema.safeParse({ ...input, ...bad }).success).toBe(false);
  const episode = episodeSchema.parse({
    version: 1,
    kind: "series-episode",
    series: "glimpse",
    episode: { mark: "One shape", aspect: "9:16" },
    scenes: [
      {
        id: "s01",
        slug: "spin",
        format: "compose",
        hold: 10,
        compose: { elements: [input] },
      },
    ],
  });
  const scene = episode.scenes[0]!;
  const html = scenePreviewPage({
    episode,
    sceneId: scene.id,
    timing: draftSceneTiming(scene),
    kit: "/kit",
  });
  expect(html).toContain('src="/kit/cinematic.js"');
  expect(seriesKitFile("cinematic.js")).toBeTruthy();
  expect(html).toContain('"mode":"native"');
  expect(html).toContain('"screen":{"k":1.5,"x":0,"y":0}');
  const dir = mkdtempSync(path.join(tmpdir(), "series-loop-"));
  try {
    const project = () => {
      writeSeriesProject({
        episode,
        episodeDir: dir,
        dir,
        timeline: { total: 10, scenes: [draftSceneTiming(scene)] },
      });
      return readFileSync(path.join(dir, "index.html"), "utf8");
    };
    expect(project()).toContain(
      'data-composition-id="main" data-start="0" data-duration="10"',
    );
    expect(
      readFileSync(path.join(dir, "_kit", "timeline.js"), "utf8"),
    ).toContain('"loop":true');
    scene.compose!.elements = [];
    expect(project()).toContain(
      'data-composition-id="main" data-start="0" data-duration="10.05"',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  expect(seriesAddons(episode)).not.toContain("cinematic.js");
});
