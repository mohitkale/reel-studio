import { seriesShotList } from "@/series/visual-director";
import { productionFindings } from "@/series/production-review";
import { routineGrid } from "@/video/routine";
import { illustratedPlan } from "@/engines/hyperframes/double-coffee/illustrated";
import { checkPromoFiles } from "./series-promo-media";
import { resolveSiteCapture } from "./site-captures";
import { cueReport } from "@/series/score";
import { compatibleStyles, reactionSchema } from "@/series/reaction";
import { redactCaseSource } from "@/series/case-files";
import { episodeDataStories } from "@/series/data-story";
import { episodeExperiments, runExperimentAsync } from "@/series/experiment";
import { seriesBibliography } from "@/series/evidence";
import { reviewChildEpisode } from "@/series/child-review";
import { inspectCharacter } from "./series-character";
import { z } from "zod";
import { compileSeries, SeriesCompileError } from "@/series/compile";
import type { CompileRequest } from "@/series/compile-request";
import { starterStyleSchema } from "@/series/channel-starters";
import { resolveSeriesSlots } from "./series-media-slots";
import { resolveSeriesTrack } from "./series-soundtrack";
import { shotTimeline } from "@/series/direction";
import { geographyPlan } from "@/series/geo-plan";
import { draftTimeline } from "@/series/draft";
import { isScriptBoard, scriptSequel } from "@/series/script-sequel";
import { isCloudVoice } from "@/series/voice-selection";
import { episodeSchema } from "@/series/schema";
import { ProviderError } from "@/providers/voice/types";
import {
  checkSeriesEpisode,
  continuationForEpisode,
  createSeriesEpisode,
  seriesEpisodeDir,
  episodeRevision,
  getSeriesEpisode,
  updateSeriesEpisode,
} from "./series-episodes";

const authoringSchema = z.object({
  community: z.record(z.string(), z.unknown()).optional(),
  remix: z.record(z.string(), z.unknown()).optional(),
  source: z.record(z.string(), z.unknown()),
  lockedScenes: z.array(z.string()),
  starterDefaults: starterStyleSchema.optional(),
});
function problem(path: string, message: string): never {
  throw new SeriesCompileError([{ path, message }]);
}
export async function runSeriesCompile(
  input: CompileRequest,
  signal?: AbortSignal,
) {
  const storyboard = await resolveSiteCapture(input.storyboard);
  const compiled = compileSeries(storyboard);
  if (compiled.episode.characters) {
    const seen = new Set<string>();
    for (const character of compiled.episode.characters) {
      if (seen.has(character.id))
        problem("/pack/characters", "Duplicate character bundle.");
      seen.add(character.id);
      await inspectCharacter(character);
    }
  }
  const previous = input.id ? await getSeriesEpisode(input.id) : undefined;
  const old = previous ? episodeSchema.parse(previous.json) : undefined;
  const metadata = z
    .object({ authoring: authoringSchema.optional() })
    .parse(previous?.json ?? {}).authoring;
  const revision = previous ? episodeRevision(previous.json) : undefined;
  // A saved take keeps the revision it was selected from. Recheck that
  // provenance only when replacing it, so ordinary body edits remain possible.
  if (
    previous &&
    compiled.opening &&
    episodeRevision(old!.scenes[0]?.opening ?? null) !==
      episodeRevision(compiled.episode.scenes[0]?.opening ?? null)
  ) {
    if (compiled.opening.sourceRevision !== revision)
      problem(
        "/pack/opening/sourceRevision",
        "Reload the current revision and plan again.",
      );
    if (metadata?.lockedScenes.includes(old!.scenes[0]!.slug))
      problem("/pack/opening/range", "Unlock the opening before changing it.");
    if (
      episodeRevision(old!.scenes.slice(1)) !==
      episodeRevision(compiled.episode.scenes.slice(1))
    )
      problem(
        "/pack/opening/range",
        "Body differs from the source. Use Hook Factory to retain hand edits.",
      );
  }
  if (input.id && input.requestKey)
    problem("/requestKey", "Request keys apply to creation only.");
  if (input.revision && input.revision !== revision)
    throw new ProviderError(
      "Revision changed. Review the current episode.",
      409,
    );
  if (previous && !input.dryRun && !input.revision)
    problem("/revision", "Supply the revision returned by the dry run.");
  const { episode } = compiled;
  if (isScriptBoard(input.storyboard))
    episode.episode.scriptInput = input.scriptInput ?? old?.episode.scriptInput ?? "headlines";
  let continuation: ReturnType<typeof continuationForEpisode> | undefined;
  if (input.continueScriptFrom) {
    const saved = await getSeriesEpisode(input.continueScriptFrom);
    if (input.id || !scriptSequel(saved.json) || !scriptSequel(episode))
      problem("/continueScriptFrom", "Start a fresh episode from a saved script.");
    const base = episodeSchema.parse(saved.json);
    episode.episode.scriptInput = input.scriptInput ?? base.episode.scriptInput ?? "headlines";
    continuation = continuationForEpisode(saved, episode.episode.aspect ?? "16:9", input.targetSeconds);
    // Only carry presentation. No old media, paid voice, narration or scene IDs.
    if (!isCloudVoice(base.voice)) episode.voice = base.voice;
    episode.episode.captions = base.episode.captions;
    episode.episode.rotate = base.episode.rotate;
    episode.episode.letterbox = base.episode.letterbox;
    if (base.scenes.every((scene) => base.episode.noCaps.includes(scene.id)))
      episode.episode.noCaps = episode.scenes.map((scene) => scene.id);
    episode.score.musicVolume = base.score.musicVolume;
    episode.score.sfxVolume = base.score.sfxVolume;
    episode.score.bpm = base.score.bpm;
  }
  const lockSet = new Set(input.lockedScenes ?? metadata?.lockedScenes ?? []);
  const { scenes: sourceScenes } = z
    .object({
      scenes: z.array(
        z.object({
          slug: z.string().optional(),
          staging: z
            .object({
              key: z.string().optional(),
              locked: z.boolean().optional(),
            })
            .optional(),
        }),
      ),
    })
    .parse(input.storyboard);
  sourceScenes.forEach((scene, i) => {
    const key =
      scene.staging?.key ?? scene.slug ?? "s" + String(i + 1).padStart(2, "0");
    if (scene.staging?.locked === true) lockSet.add(key);
    if (scene.staging?.locked === false) lockSet.delete(key);
  });
  const lockedScenes = [...lockSet];
  const byKey = new Map(old?.scenes.map((s) => [s.slug, s]));
  const nextKeys = new Set(episode.scenes.map((s) => s.slug));
  for (const key of lockedScenes)
    if (!nextKeys.has(key))
      problem("/lockedScenes", "Unlock " + key + " before removing it.");
  episode.scenes = episode.scenes.map((s) => {
    const saved = byKey.get(s.slug);
    return lockedScenes.includes(s.slug) && saved ? { ...saved, id: s.id } : s;
  });
  for (const [i, scene] of episode.scenes.entries()) {
    // A saved lock may come from the project rather than the incoming JSON.
    const before = episode.scenes[i - 1];
    if (!before || !lockSet.has(before.slug) || lockSet.has(scene.slug)) continue;
    if (scene.compose?.motionFlow) delete scene.compose.transition;
    if (scene.director) scene.director = { ...scene.director, cut: "original", blend: 0 };
  }
  const check = checkSeriesEpisode(episode);
  if (!check.ok)
    throw new SeriesCompileError(
      check.issues.map((i) => ({
        path: "/" + i.path.split(".").join("/"),
        message: i.message,
      })),
    );
  const diff = [
    ...episode.scenes
      .filter(
        (s) =>
          episodeRevision(s) !== episodeRevision(byKey.get(s.slug) ?? null),
      )
      .map((s) => ({
        scene: s.slug,
        change: byKey.has(s.slug) ? "changed" : "added",
      })),
    ...[...byKey.keys()]
      .filter((k) => !nextKeys.has(k))
      .map((scene) => ({ scene, change: "removed" })),
  ];
  const starterDefaults = input.starterDefaults ?? metadata?.starterDefaults;
  const expanded = {
    ...episode,
    authoring: {
      ...(metadata?.community ? { community: metadata.community } : {}),
      ...(metadata?.remix ? { remix: metadata.remix } : {}),
      source: redactCaseSource(storyboard),
      lockedScenes,
      ...(episode.channel && starterDefaults ? { starterDefaults } : {}),
    },
  };
  const timeline = draftTimeline(episode);
  const illustrated = episode.cafe || episode.world ? illustratedPlan(episode,timeline) : undefined;
  const director = episode.scenes.some(s => s.director) ? seriesShotList(episode.scenes) : undefined;
  const soundCues = illustrated
    ? { kept: illustrated.sounds, suppressed: [] }
    : director || compiled.reactions?.length ? cueReport(episode, timeline) : undefined;
  const promoMedia = checkPromoFiles(
    episode,
    input.id ? seriesEpisodeDir(input.id) : undefined,
  );
  if (episode.score.soundtrack && episode.score.musicVolume) {
    if (!input.id)
      problem(
        episode.world ? "/pack/world/soundtrack" : "/pack/cinematic/soundtrack",
        "Save the draft first. Import a track into that episode and supply its id.",
      );
    resolveSeriesTrack(episode, seriesEpisodeDir(input.id));
  }
  const slots = resolveSeriesSlots(
    episode,
    input.id ? seriesEpisodeDir(input.id) : undefined,
  ).credits;
  const slotChanges = episode.scenes.flatMap((s) => {
    const before = byKey.get(s.slug)?.mediaSlot ?? null,
      after = s.mediaSlot ?? null;
    return episodeRevision(before) === episodeRevision(after)
      ? []
      : [{ scene: s.slug, before, after }];
  });
  const experiments = [];
  for (const { scene, experiment } of episodeExperiments(episode))
    experiments.push({
      scene,
      ...(await runExperimentAsync(experiment, signal)),
    });
  signal?.throwIfAborted();
  const geography = geographyPlan(episode);
  const dataStories = episodeDataStories(episode);
  const sources = seriesBibliography(episode);
  const animationReview =
    episode.series === "stickman"
      ? productionFindings(episode, { lockedScenes })
      : undefined;
  const routines=episode.scenes.flatMap((scene,i)=>{
    const r=scene.world?.routine;
    if(!r)return [];
    const {time,bpm,total,seconds,moves}=routineGrid(r);
    const timed=(cue:{at:number})=>({...cue,seconds:time(cue.at)});
    return [{scene:scene.slug,start:timeline.scenes[i]!.start,bpm,beats:total,seconds,
      moves:moves.map(({at,seconds,beats,step,hold})=>({at,seconds,beats,step,hold})),
      camera:r.camera?.map(timed),effects:r.effects?.map(timed),
      ...(scene.lines.length?{dialogue:timeline.scenes[i]!.lines.map(line=>({
        line:line.n,speaker:line.who,beat:r.dialogueBeats?.[line.n]??null,
        seconds:+(line.start-timeline.scenes[i]!.start).toFixed(3),
      }))}:{}),
    }];
  });
  const motionFlow = episode.scenes.flatMap((scene) => {
    const flow = scene.compose?.motionFlow;
    if (!flow) return [];
    const cut = scene.compose?.transition;
    const move = illustrated ? "camera" : !cut ? "entrance" : typeof cut === "string" ? cut :
      (cut.type === "match" ? "match if shared, otherwise cut" : cut.type) +
      (cut.dur ? " · " + cut.dur + "s" : "");
    return [{ scene: scene.slug, flow, move }];
  });
  const report = {
    ...(motionFlow.length ? { motionFlow } : {}),
    ...(director ? { director } : {}),
    ...(routines.length?{routines}:{}),
    ...(animationReview ? { animationReview } : {}),
    ...(episode.channel ? { channel: episode.channel } : {}),
    ...(geography.length ? { geography } : {}),
    ...(dataStories.length ? { dataStories } : {}),
    ...(experiments.length ? { experiments } : {}),
    sources:
      episode.evidence || sources.mapCredits || sources.historyCredits
        ? sources
        : undefined,
    childReview:
      episode.audience === "preschool"
        ? reviewChildEpisode(episode)
        : undefined,
    slotChanges,
    mediaSlots: slots,
    ...compiled,
    ...(promoMedia.length ? { promoMedia } : {}),
    ...(episode.promo
      ? {
          promo: {
            ...episode.promo,
            timing: timeline.scenes.map(({ id, start, dur }) => ({
              id,
              start,
              dur,
            })),
          },
        }
      : {}),
    ...(compiled.opening
      ? {
          openingReview: {
            timing: timeline.scenes[0],
            findings: (animationReview ?? productionFindings(episode)).filter(
              (f) => f.scene === episode.scenes[0]!.id,
            ),
          },
        }
      : {}),
    ...(illustrated
      ? {
          illustratedStage: episode.world ? "world" : "cafe",
          cafeShots: illustrated.shots.map(({ id, start, end, camera, actions, actor }) => ({
            id, start, end, camera, actions, actor,
          })),
        }
      : {}),
    ...(soundCues ? { soundCues } : {}),
    ...(compiled.reactions?.length
      ? {
          reactionGuide: {
            compatibleStyles,
            schema: z.toJSONSchema(reactionSchema),
          },
        }
      : {}),
    episode: expanded,
    diff,
    revision,
    duration: timeline.total,
    shots: shotTimeline(episode, timeline),
    warnings: [
      ...compiled.warnings,
      ...slots
        .filter((s) => s.fallback)
        .map((s) => "Slot " + s.slot + " shows bundled " + s.source + "."),
      ...check.warnings.map((i) => i.path + " " + i.message),
    ],
  };
  if (input.dryRun) return report;
  const saved = previous
    ? await updateSeriesEpisode(previous.id, { episode: expanded, revision })
    : await createSeriesEpisode({
        episode: expanded,
        requestKey: input.requestKey,
        continuation,
      });
  return {
    ...report,
    id: saved.id,
    episode: saved.json,
    revision: episodeRevision(saved.json),
  };
}
