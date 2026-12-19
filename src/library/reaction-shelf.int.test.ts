// @vitest-environment node
import { expect, it, vi } from "vitest";
import { mkdtemp, mkdir, copyFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { footage, shelfRequest } from "./reaction-shelf";
import { inspectPromoFile } from "./series-promo-media";
import { runSeriesCompile } from "./series-compile";
import { seriesEpisodeDir } from "./series-episodes";
import storyboard from "../../examples/series/growth/promo-solution.json";

it("requires permission, isolates copies, detects changed bytes and retires future use", async ({ onTestFinished }) => {
  const source = path.resolve("public/recipe-previews/promo-reveal.mp4");
  const dir = await mkdtemp(path.join(tmpdir(), "shelf-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("REEL_STUDIO_HOME", dir);
  onTestFinished(async () => {
    vi.unstubAllEnvs();
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });
  const first = await runSeriesCompile({ storyboard });
  const second = await runSeriesCompile({ storyboard });
  if (!("id" in first) || !("id" in second)) throw Error();
  const root = seriesEpisodeDir(first.id);
  await mkdir(path.join(root, "media"), { recursive: true });
  const file = "media/test.mp4";
  await copyFile(source, path.join(root, file));
  const { sha256 } = inspectPromoFile(root, file);
  const action = "footage" as const;
  const task = { operation: "save", persona: "Kit", emotion: "Surprise", file, sha256, credit: "Original synthetic" };
  expect(shelfRequest.safeParse({ action, id: first.id, task }).success).toBe(false);
  await footage(shelfRequest.parse({ action, id: first.id, task: { ...task, rights: true } }));
  const id = second.id;
  const search = await footage({ action, id, task: { operation: "search", query: "kit SUR" } });
  expect(search).toMatchObject({ total: 1 });
  const use = { action, id, task: { operation: "use", sha256 } } as const;
  const result = await footage(use);
  if (!result.pin) throw Error();
  expect(result.pin.sha256).toBe(sha256);
  await writeFile(path.join(dir, "reaction-clips", result.pin.file), "changed");
  await expect(footage(use)).rejects.toThrow(/changed/);
  await footage({ action, id, task: { operation: "retire", sha256 } });
  await expect(footage(use)).rejects.toThrow(/Refresh/);
  expect(inspectPromoFile(seriesEpisodeDir(id), result.pin.file).sha256).toBe(sha256);
}, 30000);
