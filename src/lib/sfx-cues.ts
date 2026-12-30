import { z } from "zod";
import { directReel, type DirectorScene } from "@/video/visual-director";
import type { ReelBeat } from "@/video/types";
import type { SceneDTO } from "@/lib/dto";
import type { VideoEngineId } from "@/engines/types";
import type { SpokenWordWindow } from "@/lib/spoken-word-windows";
import { resolveMotionDirection } from "@/production/motion";
import { showpieceEventSchema } from "@/video/semantic-graphic";
import {
  resolveSemanticGraphic,
  semanticStorySource,
} from "@/production/semantic-direction";
import { showpieceSchedule } from "@/production/showpiece-plan";
import {
  motionEventSchema,
  motionEventOffsetSeconds,
} from "@/production/motion-events";
import {
  getSfxClip,
  type ScriptSfxState,
  type SfxCue,
} from "@/lib/sfx-library";

export const sfxCueSchema = z.object({
  sceneId: z.string().min(1).max(160),
  sfxId: z.enum([
    "whoosh",
    "soft-hit",
    "pop",
    "click",
    "riser",
    "swipe",
    "sting-intro",
    "sting-outro",
    "custom",
  ]),
  url: z.string().min(1).max(500).optional(),
  durationSeconds: z.number().min(0.1).max(30).optional(),
  fromEnd: z.boolean().optional(),
  offsetSeconds: z.coerce
    .number()
    .finite()
    .min(-86400)
    .max(86400)
    .catch(0)
    .default(0),
  volume: z.coerce
    .number()
    .finite()
    .catch(0.35)
    .default(0.35)
    .transform((value) => Math.max(0, Math.min(1, value))),
  source: z.enum(["automatic", "manual"]).optional(),
  locked: z.boolean().optional(),
  event: motionEventSchema.optional(),
  showpieceEvent: showpieceEventSchema.optional(),
});

export function parseSfxState(raw: string | null | undefined): ScriptSfxState {
  if (!raw?.trim()) return { enabled: true, cues: [] };
  try {
    const parsed: unknown = JSON.parse(raw);
    const root = z
      .object({
        enabled: z.boolean().optional(),
        cues: z.array(z.unknown()).default([]),
      })
      .safeParse(parsed);
    if (!root.success) return { enabled: true, cues: [] };
    const cues = root.data.cues.flatMap((value) => {
      const cue = sfxCueSchema.safeParse(value);
      return cue.success ? [cue.data] : [];
    });
    return { enabled: root.data.enabled !== false, cues };
  } catch {
    return { enabled: true, cues: [] };
  }
}

type SfxScene = DirectorScene & Pick<
  SceneDTO,
  | "id"
  | "text"
  | "spokenText"
  | "direction"
  | "motion"
  | "chart"
  | "items"
  | "background"
  | "visual"
  | "hideText"
>;
interface ResolvedCue {
  url: string;
  startFrame: number;
  volume: number;
  endFrame: number;
  peakFrame: number;
  fadeSeconds?: number;
  quietShowpiece?: boolean;
}

/** Resolve once against final narration timing, identically for preview/export.
 * Manual/legacy offsets stay absolute. Event offsets are creator trims from a
 * named visual landmark, with the clip's audible peak aligned to that landmark.
 * Automatic accents never spill out of their scene or compete with saved cues.
 */
export function resolveReelSfxCues(args: {
  sfxEnabled: boolean;
  autoDirector?: boolean;
  sfxJson: string | null | undefined;
  timeline: ReelBeat[];
  fps: number;
  videoEngine?: VideoEngineId;
  scenes?: readonly SfxScene[];
  hideText?: boolean;
  spokenWords?: readonly SpokenWordWindow[];
}): Array<{
  url: string;
  startFrame: number;
  volume: number;
  fadeSeconds?: number;
}> {
  if (!args.sfxEnabled || !Number.isFinite(args.fps) || args.fps <= 0)
    return [];
  const state = parseSfxState(args.sfxJson);
  if (!state.enabled) return [];
  const byScene = new Map(args.timeline.map((beat) => [beat.sceneId, beat]));
  const scenes = new Map(args.scenes?.map((scene) => [scene.id, scene]));
  const totalFrames = Math.max(
    0,
    ...args.timeline.map((beat) => beat.startFrame + beat.durationFrames),
  );
  function resolve(cue: SfxCue): ResolvedCue | undefined {
    const beat = byScene.get(cue.sceneId);
    const clip =
      cue.sfxId === "custom" && cue.url
        ? {
            id: "custom" as const,
            url: cue.url,
            durationSeconds: cue.durationSeconds ?? 2,
            peakOffsetSeconds: 0,
          }
        : getSfxClip(cue.sfxId);
    if (!beat || !clip || cue.volume === 0) return undefined;
    let offset = cue.offsetSeconds;
    // From the end: the clip finishes with the scene (or that long before it).
    if (cue.fromEnd)
      offset += beat.durationFrames / args.fps - clip.durationSeconds;
    let quietShowpiece = false;
    if (cue.showpieceEvent) {
      const scene = scenes.get(cue.sceneId);
      if (!scene || (scene.hideText ?? args.hideText)) return undefined;
      const graphic = resolveSemanticGraphic(
        { ...scene, spokenText: scene.spokenText ?? undefined },
        semanticStorySource(args.scenes ?? []),
      );
      if (
        !graphic?.presentation ||
        graphic.presentation !== cue.showpieceEvent.presentation ||
        cue.showpieceEvent.subjectIndex >= graphic.nodes.length
      )
        return undefined;
      const schedule = showpieceSchedule(
        graphic,
        beat.durationFrames / args.fps,
        args.fps,
        beat.startFrame,
        args.spokenWords,
      );
      const anchor =
        cue.showpieceEvent.moment === "resolve"
          ? schedule.resolve
          : schedule.arrivals[cue.showpieceEvent.subjectIndex];
      offset += anchor - clip.peakOffsetSeconds;
      quietShowpiece = cue.source === "automatic" && !cue.locked;
    }
    if (cue.event) {
      const scene = scenes.get(cue.sceneId);
      if (!scene || !args.videoEngine || (scene.hideText ?? args.hideText))
        return undefined;
      const motion = resolveMotionDirection(
        scene.motion,
        scene.text,
        scene.chart,
        Boolean(scene.visual),
        scene.items,
        scene.background,
      );
      if (
        !motion ||
        motion.recipeId !== cue.event.recipeId ||
        motion.version !== cue.event.version
      )
        return undefined;
      const anchor = motionEventOffsetSeconds(
        motion,
        cue.event.anchor,
        args.videoEngine,
        args.fps,
      );
      if (anchor === undefined) return undefined;
      offset += anchor - clip.peakOffsetSeconds;
    }
    const rawStart = beat.startFrame + Math.round(offset * args.fps);
    const startFrame = Math.max(0, rawStart);
    const endFrame = startFrame + Math.ceil(clip.durationSeconds * args.fps);
    if (!Number.isFinite(rawStart) || startFrame >= totalFrames)
      return undefined;
    if (
      cue.source === "automatic" &&
      (rawStart < beat.startFrame ||
        endFrame > beat.startFrame + beat.durationFrames)
    )
      return undefined;
    return {
      ...(cue.event || cue.showpieceEvent ? { fadeSeconds: 0 } : {}),
      quietShowpiece,
      url: clip.url,
      startFrame,
      volume: cue.volume,
      endFrame,
      peakFrame: startFrame + Math.round(clip.peakOffsetSeconds * args.fps),
    };
  }
  // Creator choices have priority regardless of their order in the saved array.
  const manual = state.cues
    .filter((cue) => cue.source !== "automatic" || cue.locked)
    .flatMap((cue) => {
      const resolved = resolve(cue);
      return resolved ? [resolved] : [];
    });
  // Replace only unpinned template suggestions in the derived mix. Returning
  // to Original restores them without editing the saved sound track.
  const directed = new Map<string, ResolvedCue | undefined>();
  if (args.autoDirector && args.scenes) {
    const plan = directReel(args.scenes, args.timeline, args.fps);
    const pinned = new Set(state.cues.filter(c => c.source !== "automatic" ||
      c.locked || c.event || c.showpieceEvent).map(c => c.sceneId));
    plan.forEach((shot, i) => {
      const id = args.timeline[i]!.sceneId;
      if (shot.keep || pinned.has(id)) return;
      directed.set(id, undefined);
      if (!shot.sound) return;
      const clip = getSfxClip(shot.sound)!;
      const cue = resolve({
        sceneId: id, sfxId: shot.sound, source: "automatic", volume: 0.08,
        offsetSeconds: (Math.round(shot.land * args.fps) -
          Math.round(clip.peakOffsetSeconds * args.fps)) / args.fps,
      });
      if (cue) directed.set(id, { ...cue, fadeSeconds: 0, quietShowpiece: true });
    });
  }
  const automatic = state.cues
    .filter((cue) => cue.source === "automatic" && !cue.locked && !directed.has(cue.sceneId))
    .flatMap((cue) => {
      const resolved = resolve(cue);
      return resolved ? [resolved] : [];
    })
    .concat([...directed.values()].filter((cue): cue is ResolvedCue => !!cue))
    .sort((a, b) => a.startFrame - b.startFrame);
  const accepted = [...manual];
  let lastPeak = -Infinity;
  const gap = Math.round(2 * args.fps);
  const clearance = Math.round(0.12 * args.fps);
  const speechClearance = Math.ceil(0.08 * args.fps);
  for (const cue of automatic) {
    if (
      (!cue.quietShowpiece &&
        args.spokenWords?.some(
          (word) =>
            Number.isFinite(word.startFrame) &&
            Number.isFinite(word.endFrame) &&
            word.endFrame > word.startFrame &&
            cue.startFrame < word.endFrame + speechClearance &&
            cue.endFrame > word.startFrame - speechClearance,
        )) ||
      cue.peakFrame - lastPeak < gap ||
      accepted.some(
        (other) =>
          cue.startFrame < other.endFrame + clearance &&
          cue.endFrame > other.startFrame - clearance,
      )
    )
      continue;
    accepted.push(cue);
    // These are sparse picture accents, bounded and attenuated under speech.
    // Existing louder automatic cues keep their speech-clearance policy.
    if (cue.quietShowpiece) {
      cue.volume = Math.min(0.08, cue.volume);
      if (
        args.spokenWords?.some(
          (word) =>
            cue.startFrame < word.endFrame && cue.endFrame > word.startFrame,
        )
      )
        cue.volume *= 0.35;
    }
    lastPeak = cue.peakFrame;
  }
  return accepted
    .sort((a, b) => a.startFrame - b.startFrame)
    .map(({ url, startFrame, volume, fadeSeconds }) => ({
      url,
      startFrame,
      volume,
      ...(fadeSeconds !== undefined ? { fadeSeconds } : {}),
    }));
}
