// @vitest-environment node
import { mkdtemp, symlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { it, expect, vi } from "vitest";
import { remix } from "./series-remix";
import { readRecipe } from "./series-recipes";
it("guards remix, retries and retains direction in sequels", async ({
  onTestFinished,
}) => {
  const dir = await mkdtemp(path.join(tmpdir(), "remix-"));
  await symlink(
    path.resolve("examples"),
    path.join(dir, "examples"),
    "junction",
  );
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  onTestFinished(async () => {
    cwd.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });
  for (const from of ["promo-solution", "geo-story"]) {
    const action = "remix" as const;
    const { revision, storyboard } = await remix({ action, from });
    const input = {
      action,
      from,
      revision,
      storyboard: { ...storyboard, title: "A second day" },
    };
    const preview = await remix(input);
    expect(preview.required.length).toBe(from === "geo-story" ? 1 : 0);
    const save = {
      ...input,
      reviewedEvidence: true,
      accept: preview.accept,
      requestKey: from,
    };
    await expect(remix({ ...save, revision: "a".repeat(64) })).rejects.toThrow(
      /changed/,
    );
    const saved = await remix(save);
    if (!("id" in saved)) throw Error();
    expect(await remix(save)).toEqual(saved);
    const next = await remix({ action, from: saved.id });
    expect(next.storyboard.pack).toEqual(storyboard.pack);
    expect(next.storyboard.seed).toEqual(storyboard.seed);
    expect(readRecipe(from).summary.revision).toBe(revision);
    const sequel = {
      action,
      from: saved.id,
      revision: next.revision,
      storyboard: { ...next.storyboard, title: "Tomorrow" },
      reviewedEvidence: true,
    };
    expect(
      await remix({
        ...sequel,
        accept: (await remix(sequel)).accept,
        requestKey: "next-" + from,
      }),
    ).toHaveProperty("id");
  }
}, 30000);
