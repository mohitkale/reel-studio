import { z } from "zod";
import { compileSeries, SeriesCompileError } from "@/series/compile";
import { episodeSchema, type SeriesScene } from "@/series/schema";
import { draftTimeline } from "@/series/draft";
import { cueReport } from "@/series/score";
import { ProviderError } from "@/providers/voice/types";
import type { PerformanceRequest } from "@/series/performance-request";
import {
  getSeriesEpisode,
  episodeRevision,
  updateSeriesEpisode,
  checkSeriesEpisode,
} from "./series-episodes";
const row = z.record(z.string(), z.unknown());
const sourceScene = z.looseObject({
  staging: z
    .looseObject({ key: z.string().optional(), locked: z.boolean().optional() })
    .optional(),
});
const saved = z.looseObject({
  scenes: z.array(row),
  authoring: z.looseObject({
    source: z.looseObject({
      scenes: z.array(sourceScene),
      pack: z.looseObject({ opening: row.optional() }).optional(),
    }),
    lockedScenes: z.array(z.string()),
    performanceUndo: z
      .strictObject({
        scene: z.string(),
        cut: row,
        source: sourceScene,
        hash: z.string(),
      })
      .optional(),
  }),
});
function conflict(message: string): never {
  throw new ProviderError(message, 409);
}
// Replace only the generated portion of a cue track. Keep additions from the raw editor.
function mergeTrack<T>(current: T[], before: T[], after: T[]) {
  const extra = current.slice();
  for (const item of before) {
    const i = extra.findIndex(
      (c) => episodeRevision(c) === episodeRevision(item),
    );
    if (i < 0)
      conflict(
        "A generated cue was edited by hand. Resolve the change in the raw editor first.",
      );
    extra.splice(i, 1);
  }
  return [...after, ...extra];
}
function swap(current: SeriesScene, before: SeriesScene, after: SeriesScene) {
  const skit = (s: SeriesScene) =>
    s.compose?.elements.find((e) => e.type === "skit");
  const a = skit(before),
    b = skit(after),
    c = skit(current);
  if (!a || !b || !c || !current.compose || !before.compose || !after.compose)
    conflict("Choose a scene with a skit.");
  if (episodeRevision(current.lines) !== episodeRevision(before.lines))
    conflict("Update the compact dialogue to match your edited lines first.");
  c.do = mergeTrack(c.do ?? [], a.do ?? [], b.do ?? []);
  current.sfx = mergeTrack(current.sfx, before.sfx, after.sfx);
  current.dialogueHolds = mergeTrack(
    current.dialogueHolds ?? [],
    before.dialogueHolds ?? [],
    after.dialogueHolds ?? [],
  );
  if (
    episodeRevision(current.compose.camera) ===
    episodeRevision(before.compose.camera)
  ) {
    current.compose.camera = after.compose.camera;
    current.compose.steadyCamera = after.compose.steadyCamera;
    current.direction = after.direction;
  }
  if (current.hold === before.hold) current.hold = after.hold;
  current.reaction = after.reaction;
  return current;
}
export function planPerformance(value: unknown, input: PerformanceRequest) {
  const parsed = saved.safeParse(value);
  if (!parsed.success) conflict("Save a compact Series storyboard first.");
  const raw = parsed.data,
    { authoring } = raw,
    { source } = authoring,
    { performance: edit } = input;
  const revision = episodeRevision(value);
  if (edit.action !== "inspect" && input.revision !== revision)
    conflict("Episode changed. Reload the saved scene before choosing a take.");
  const ep = episodeSchema.parse(raw),
    i = ep.scenes.findIndex((s) => s.slug === edit.scene),
    n = source.scenes.findIndex(
      (s, j) =>
        (s.staging?.key ?? "s" + String(j + 1).padStart(2, "0")) === edit.scene,
    );
  if (i < 0 || n < 0) conflict("Choose a scene with a compact source.");
  if (i === 0 && source.pack?.opening)
    conflict(
      "Restore the original opening in Hook Factory before editing its reaction, or edit pack.opening.reaction directly.",
    );
  const original = source.scenes[n]!,
    cut = raw.scenes[i]!,
    scene = ep.scenes[i]!;
  if (authoring.lockedScenes.includes(edit.scene) || original.staging?.locked)
    conflict("Unlock this scene to edit it.");
  const undo = authoring.performanceUndo;
  const canUndo =
    undo?.scene === edit.scene &&
    undo.hash === episodeRevision([cut, original]);
  const actors =
    ep.cast
      ?.filter(
        (c) =>
          !c.rig &&
          scene.compose?.elements.some(
            (e) => e.type === "skit" && e.cast.some((a) => a.id === c.id),
          ),
      )
      .map((c) => ({ id: c.id, name: c.name, style: c.style })) ?? [];
  if (edit.action === "undo") {
    if (!canUndo || !undo)
      conflict("The saved take changed. Undo is no longer safe.");
    raw.scenes[i] = undo.cut;
    source.scenes[n] = undo.source;
    delete authoring.performanceUndo;
  } else if (edit.action !== "inspect") {
    const before = compileSeries(source).episode.scenes.find(
      (s) => s.slug === edit.scene,
    )!;
    const staging = { ...original.staging };
    if (edit.reaction) staging.reaction = edit.reaction;
    else delete staging.reaction;
    source.scenes[n] = { ...original, staging };
    const after = compileSeries(source).episode.scenes.find(
      (s) => s.slug === edit.scene,
    )!;
    raw.scenes[i] = { ...cut, ...swap(scene, before, after) };
    authoring.performanceUndo = {
      scene: edit.scene,
      cut,
      source: original,
      hash: episodeRevision([raw.scenes[i], source.scenes[n]]),
    };
  }
  const episode = episodeSchema.parse(raw);
  const check = checkSeriesEpisode(episode);
  if (!check.ok) throw new SeriesCompileError(check.issues);
  const timing = draftTimeline(episode);
  return {
    episode: raw,
    revision,
    actors,
    lines: scene.lines,
    sceneId: scene.id,
    aspect: episode.episode.aspect ?? "16:9",
    timing: timing.scenes[i]!,
    sound: cueReport(episode, timing),
    canUndo: edit.action === "inspect" ? canUndo : edit.action !== "undo",
  };
}
export async function editPerformance(input: PerformanceRequest) {
  const plan = planPerformance((await getSeriesEpisode(input.id)).json, input);
  if (["apply", "undo"].includes(input.performance.action)) {
    const result = await updateSeriesEpisode(input.id, {
      episode: plan.episode,
      revision: plan.revision,
    });
    plan.revision = episodeRevision(result.json);
  }
  return plan;
}
