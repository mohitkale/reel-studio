import path from "node:path";
import { z } from "zod";
import { mkdir, readFile, writeFile, lstat } from "node:fs/promises";
import { engineHome } from "@/server/local-engine";
import { inspectFile, invalid, packSchema, ref } from "./community-pack";
import { episodeRevision as hash } from "./series-episodes";
import { packs } from "./community-catalog";
export const authorRequest = z.strictObject({
  action: z.literal("author"),
  draft: z.unknown(),
  selected: z.array(z.string().min(1).max(40)).min(1).max(24),
  accept: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
});
export async function authorPack(x: z.infer<typeof authorRequest>) {
  const raw = z
    .looseObject({
      entries: z
        .array(z.looseObject({ id: z.string(), data: z.unknown() }))
        .max(24),
    })
    .safeParse(x.draft);
  if (!raw.success) invalid("/draft", "Choose a single manifest with entries.");
  const selected = new Set(x.selected);
  const entries = raw.data.entries
    .filter((e) => selected.has(e.id))
    .map((e) => ({
      ...e,
      preview:
        typeof e.preview === "string" && selected.has(e.preview)
          ? e.preview
          : undefined,
      sha256: hash(e.data ?? null),
    }));
  if (entries.length !== selected.size || selected.size !== x.selected.length)
    invalid("/selected", "Select unique eligible entries.");
  const draft = packSchema.safeParse({ ...raw.data, entries });
  if (!draft.success)
    invalid(
      "/draft/" + draft.error.issues[0]!.path.join("/"),
      draft.error.issues[0]!.message,
    );
  const installed = packs().installed;
  const root = draft.data;
  const { order } = inspectFile({ version: 1, packs: [root] }, installed);
  const dependencies = order
    .filter((p) => ref(p) !== ref(root))
    .map((p) => installed.find((d) => ref(d) === ref(p))!);
  const report = inspectFile({ version: 1, packs: [...dependencies, root] });
  for (const p of report.file.packs)
    for (const e of p.entries) {
      if (!e.share)
        invalid("/entries/" + e.id, "Redistribution was not approved.");
      if (e.kind === "art" && e.data.license !== p.license)
        invalid("/entries/" + e.id, "Check the art license.");
    }
  if (!x.accept) return { ...report, exported: false };
  if (x.accept !== report.digest)
    invalid("/accept", "Review the exact credits and files again.");
  const dir = path.join(engineHome(), "community-exports");
  await mkdir(dir, { recursive: true, mode: 0o700 });
  if (!(await lstat(dir)).isDirectory())
    invalid("/export", "Choose a regular local directory.");
  const name = report.digest + ".json",
    file = path.join(dir, name);
  try {
    await writeFile(file, JSON.stringify(report.file), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (e) {
    if (
      (e as NodeJS.ErrnoException).code !== "EEXIST" ||
      !(await lstat(file)).isFile() ||
      hash(JSON.parse(await readFile(file, "utf8"))) !== report.digest
    )
      invalid("/export", "Could not verify existing local file.");
  }
  return { ...report, exported: true, name };
}
