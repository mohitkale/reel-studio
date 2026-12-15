// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { it, expect, vi } from "vitest";
import { authorPack } from "./community-author";
import { managePacks, packs } from "./community-catalog";
import { pin, packFile } from "./community-pack";
import { remix } from "./series-remix";
import sample from "../../examples/series/growth/daybreak.json";
it("stages and upgrades atomically and preserves saved versions across rollback", async ({
  onTestFinished,
}) => {
  const dir = await mkdtemp(path.join(tmpdir(), "community-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("REEL_STUDIO_HOME", dir);
  onTestFinished(async () => {
    cwd.mockRestore();
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });
  const draft = sample.packs[0]!;
  const author = { action: "author" as const, draft, selected: ["garden"] };
  const share = await authorPack(author);
  expect(share.file.packs[0]!.entries).toHaveLength(1);
  expect((await authorPack({ ...author, accept: share.digest })).exported).toBe(
    true,
  );
  await expect(
    authorPack({
      ...author,
      draft: { ...draft, privateNote: "Not for publication" },
    }),
  ).rejects.toThrow();
  await expect(
    authorPack({
      ...author,
      draft: {
        ...draft,
        entries: draft.entries.map((e) => ({ ...e, share: false })),
      },
    }),
  ).rejects.toThrow(/approved/);
  const stage = {
    action: "catalog",
    operation: "install",
    file: sample,
  } as const;
  const preview = await managePacks(stage);
  if (!("accept" in preview)) throw Error();
  const install = { ...stage, accept: preview.accept! };
  await expect(managePacks(install, AbortSignal.abort())).rejects.toThrow();
  expect(packs().installed).toHaveLength(0);
  await Promise.all([managePacks(install), managePacks(install)]);
  expect(packs().revision).toBe(1);
  const from = "studio/daybreak@1.0.0#garden";
  const first = await remix({ action: "remix", from });
  const request = {
    action: "remix" as const,
    from,
    revision: first.revision,
    storyboard: { ...first.storyboard, title: "Sunrise" },
  };
  const copy = await remix({
    ...request,
    accept: (await remix(request)).accept,
    requestKey: "garden",
  });
  if (!("id" in copy)) throw Error();
  const next = packFile.parse(sample);
  const p = next.packs[0]!;
  p.version = "2.0.0";
  const update = { ...stage, operation: "update" as const, file: next };
  const check = await managePacks(update);
  if (!("accept" in check)) throw Error();
  await expect(
    managePacks({ ...update, accept: "b".repeat(64) }),
  ).rejects.toThrow();
  await managePacks({ ...update, accept: check.accept! });
  expect((await remix({ action: "remix", from: copy.id })).community).toEqual(
    first.community,
  );
  const remove = {
    action: "catalog" as const,
    operation: "remove" as const,
    target: pin(p),
  };
  const rollback = await managePacks(remove);
  if (!("accept" in rollback)) throw Error();
  await managePacks({ ...remove, accept: rollback.accept! });
  expect(packs().installed).toHaveLength(1);
  expect(
    await managePacks({ ...remove, target: pin(packs().installed[0]!) }),
  ).toMatchObject({ affected: [copy.id], accept: null });
}, 30000);
