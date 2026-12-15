import { z } from "zod";
import { createHash } from "node:crypto";
import { reactionSchema } from "@/series/reaction";
import { episodeSchema } from "@/series/schema";
import { seriesMediaFiles } from "@/series/project";
import { SERIES_ASPECTS } from "@/series/aspect";
import { ProviderError } from "@/providers/voice/types";
import {
  episodeRevision as hash,
  getSeriesEpisode,
  seriesEpisodeDir,
} from "./series-episodes";
import { runSeriesCompile } from "./series-compile";
import { safeBytes } from "./series-media-slots";
import { digest, project } from "./series-remix";

const axis = z.strictObject({
  opening: z.string().trim().min(1).max(120),
  reaction: reactionSchema.shape.id,
  caption: z.enum(["auto", "off"]),
  camera: z.enum(["wide", "medium", "detail"]),
  voice: z.number().min(0.7).max(1.3),
  aspect: z.enum(SERIES_ASPECTS),
});
export type Factors = Partial<z.infer<typeof axis>>;
const keys = axis.keyof().options;
const multiple = <T extends z.ZodType>(v: T) =>
  z.array(v).min(1).max(12).optional();
export const variationSpec = z.strictObject({
  version: z.literal(1),
  limit: z.number().int().min(1).max(12),
  mode: z.enum(["grid", "single", "rows"]),
  control: axis.partial().optional(),
  rows: z
    .array(
      z.strictObject({
        name: z.string().trim().min(1).max(60),
        changes: axis.partial(),
      }),
    )
    .min(1)
    .max(12)
    .optional(),
  axes: z
    .strictObject({
      opening: multiple(axis.shape.opening),
      reaction: multiple(axis.shape.reaction),
      caption: multiple(axis.shape.caption),
      camera: multiple(axis.shape.camera),
      voice: multiple(axis.shape.voice),
      aspect: multiple(axis.shape.aspect),
    })
    .optional(),
});
export const planRequest = z.strictObject({
  action: z.literal("plan"),
  id: project,
  revision: digest.optional(),
  spec: variationSpec,
});
type Spec = z.infer<typeof variationSpec>;
function fail(message: string): never {
  throw new ProviderError(message, 400);
}
export function expand(spec: Spec, cap = 12) {
  const { mode, rows, axes, control = {} } = spec;
  if (
    mode === "rows"
      ? !rows || axes || spec.control
      : !axes ||
        rows ||
        !Object.keys(axes).length ||
        (mode === "grid" && spec.control)
  )
    fail("Use rows alone, axes alone for grid or axes with a single control.");
  const entries = keys.flatMap((k) =>
    axes?.[k] ? [{ key: k, values: axes[k] }] : [],
  );
  const n =
    rows?.length ??
    entries.reduce(
      (n, a) => (mode === "grid" ? n * a.values.length : n + a.values.length),
      1,
    );
  if (n > Math.min(spec.limit, cap))
    fail("Batch count " + n + " exceeds the chosen or scoped limit.");
  if (rows) return rows;
  let values: Factors[] = [control];
  for (const { key, values: options } of entries) {
    if (mode === "single")
      values.push(...options.map((v) => ({ ...control, [key]: v })));
    else
      values = values.flatMap((c) => options.map((v) => ({ ...c, [key]: v })));
  }
  return values.map((changes, i) => ({
    name:
      mode === "single" && !i
        ? "Control"
        : Object.entries(changes)
            .map(([k, v]) => k + " " + v)
            .join(" · "),
    changes,
  }));
}
const sourceSchema = z.object({
  authoring: z.looseObject({
    source: z.looseObject({
      title: z.string(),
      pack: z.looseObject({ id: z.string() }),
      scenes: z.array(
        z.looseObject({
          staging: z
            .looseObject({ reaction: reactionSchema.optional() })
            .optional(),
        }),
      ),
    }),
    lockedScenes: z.array(z.string()),
  }),
});
function edit(
  original: z.infer<typeof sourceSchema>,
  c: Factors,
  locked: boolean,
) {
  const b = structuredClone(original.authoring.source),
    s = b.scenes[0]!;
  if (locked && Object.keys(c).some((k) => k !== "aspect"))
    fail("Unlock affected scenes before varying them.");
  if (c.aspect) b.format = c.aspect;
  if (c.caption) b.captions = c.caption;
  if (c.voice) {
    b.voice = { ...Object(b.voice), speed: c.voice };
    if (Array.isArray(b.pack.cast))
      b.pack.cast = b.pack.cast.map((a) => ({ ...a, speed: c.voice }));
  }
  if (c.opening || c.camera || c.reaction) {
    if (b.pack.opening || s.staging?.lines)
      fail(
        "The selected opening overlaps this edit. Restore a single narrated first scene.",
      );
    if (c.opening) {
      s.headline = c.opening;
      s.narration = c.opening;
    }
    if (c.camera)
      s.staging = { ...s.staging, direction: { beat: "hook", shot: c.camera } };
    if (c.reaction) {
      if (!s.staging?.reaction)
        fail(
          "Set a first-scene actor and reaction before varying the performance.",
        );
      s.staging.reaction.id = c.reaction;
    }
  }
  return b;
}
export function assetsFor(id: string, json: unknown) {
  const ep = episodeSchema.parse(json);
  return seriesMediaFiles(ep)
    .sort()
    .map((file) => {
      const bytes = safeBytes(seriesEpisodeDir(id), file, "/media");
      if (!bytes) fail("Restore the required file " + file);
      return { file, sha256: createHash("sha256").update(bytes).digest("hex") };
    });
}
export async function variationPlan(
  id: string,
  spec: Spec,
  revision?: string,
  cap = 12,
) {
  const inputs = expand(spec, cap);
  const { json } = await getSeriesEpisode(id);
  const current = hash(json);
  if (revision && revision !== current)
    throw new ProviderError("Source changed. Review a new plan.", 409);
  const data = sourceSchema.parse(json),
    base = data.authoring.source;
  const seen = new Set<string>(),
    names = new Set<string>();
  const episodes = new Map<string, unknown>();
  const issues: string[] = [];
  const rows = [];
  for (const [i, { name, changes }] of inputs.entries()) {
    try {
      if (names.has(name)) issues.push("Duplicate name " + name);
      names.add(name);
      const storyboard = edit(
        data,
        changes,
        !!data.authoring.lockedScenes.length,
      );
      const p = await runSeriesCompile({
        id,
        revision: current,
        storyboard,
        dryRun: true,
      });
      const episode = {
        ...z.record(z.string(), z.unknown()).parse(p.episode),
        authoring: { ...data.authoring, source: storyboard },
      };
      const assets = [...assetsFor(id, episode), ...p.mediaSlots];
      const variant = hash([id, current, episodeSchema.parse(episode), assets]);
      if (seen.has(variant)) issues.push("Duplicate output at row " + (i + 1));
      seen.add(variant);
      episodes.set(variant, {
        ...episode,
        authoring: {
          ...episode.authoring,
          variation: { variant, id, revision: current },
        },
      });
      const control =
        spec.mode === "single" ? (spec.control ?? {}) : inputs[0]!.changes;
      const diff = keys
        .filter((k) => changes[k] !== control[k])
        .map((k) => ({
          field: k,
          from: control[k] ?? "source",
          to: changes[k] ?? "source",
        }));
      rows.push({
        variant,
        name,
        changes,
        diff,
        fixed: keys.filter((k) => !(k in changes)),
        seconds: p.duration,
        frames: Math.ceil(p.duration * 15),
        assets,
        output: "variations/" + variant + "/check.mp4",
      });
    } catch (e) {
      issues.push("Row " + (i + 1) + " · " + (e as Error).message);
    }
  }
  const plan = {
    version: 1,
    id,
    revision: current,
    spec,
    seed: base.seed ?? base.title,
    control: rows[0]?.variant,
    total: inputs.length,
    seconds: rows.reduce((n, r) => n + r.seconds, 0),
    issues,
    rows,
  };
  return {
    report: { ...plan, accept: issues.length ? null : hash(plan) },
    episodes,
  };
}
