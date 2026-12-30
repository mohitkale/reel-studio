import { planVisualDirection, type DirectorRow, type DirectorShot } from "@/video/visual-director";
import type { SeriesEpisode, SeriesScene } from "./schema";

export interface SeriesShotSource {
  headline?: string;
  type?: string;
  protect?: boolean;
}

function headline(scene: SeriesScene) {
  for (const item of scene.compose?.elements ?? []) {
    if ("title" in item && typeof item.title === "string") return item.title;
    if ("text" in item && typeof item.text === "string") return item.text;
  }
  return scene.lines[0]?.text ?? "";
}

/** Store the decision alongside authoring fields. Removing the plan restores
 * exact input compositions, transitions, camera tracks and sound cues. */
export function directSeries(episode: SeriesEpisode, sources?: Map<string, SeriesShotSource>) {
  const illustrated = !!(episode.world || episode.cafe);
  const disabled = episode.promo || episode.world?.reduced || episode.cafe?.reduced ||
    episode.audience === "preschool";
  const inputs = episode.scenes.map((scene) => {
    const source = sources?.get(scene.id);
    const spec = scene.compose;
    const elements = spec?.elements ?? [];
    const recipe = elements.find(e => e.type === "recipe");
    const text = source?.headline ?? headline(scene);
    const speech = scene.lines.map(l => l.text).join(" ");
    const family = recipe?.recipe ?? elements[0]?.type ?? source?.type ?? scene.format;
    const format = episode.episode.creator?.format;
    const performance = (format === "stick" || format === "meme") && elements.some(e => e.type === "skit");
    const montage = format === "montage";
    const custom = scene.direction || scene.reaction || scene.opening || spec?.motionFlow ||
      spec?.physics || (!performance && (spec?.steadyCamera || spec?.camera.length)) ||
      (spec?.transition && !((spec.immediate || montage) && spec.transition === "cut")) ||
      elements.some(e => e.type === "site-card" || (e.type === "cinematic" &&
        (!montage || !e.direction || e.direction.shot.camera.movement === "custom")));
    const media = elements.some(e => e.type === "media") || !!scene.mediaSlot;
    const protect = !!(disabled || source?.protect || !spec || scene.format !== "compose" ||
      custom || (media && spec?.reframe) || (!sources && !illustrated && !episode.episode.creator && !recipe));
    const role = source?.type === "stat" ? "metric" : source?.type === "cta" ? "cta" : source?.type;
    return {
      type: illustrated ? scene.world?.camera ?? scene.cafe?.camera ?? family : family,
      text, speech, media: media || montage, role, protect,
      subject: scene.lines[0]?.who,
      seconds: Math.max(scene.hold ?? 0, scene.lead + scene.tail + speech.split(/\s+/).filter(Boolean).length / 2.75),
      dense: /chart|code|terminal|table|diagram|checklist|steps|map|definition|equation/.test(family),
      ownSound: illustrated || montage || !episode.score.sfxVolume || scene.sfx.length > 0 ||
        episode.score.moments.some(m => m.scene === scene.id),
    };
  });
  const layouts = new Map<string, 1 | 2>();
  return planVisualDirection(inputs).map((shot, i): DirectorShot => {
    const scene = episode.scenes[i]!;
    if (shot.keep) return shot;
    // Recipe compositions have two arrangements, standard reels have three.
    const family = inputs[i]!.type;
    shot.arrange = layouts.get(family) === 1 ? 2 : 1;
    layouts.set(family, shot.arrange);
    if (illustrated) return { ...shot, cut: "original", blend: 0 };
    if (scene.compose?.transition) {
      const hit = shot.beat === "turn" || shot.beat === "reveal";
      return { ...shot, cut: "cut", blend: 0, camera: hit && shot.blend ? "push" : shot.camera };
    }
    return shot;
  });
}

/** Expanded episodes keep their existing JSON. The UI can apply, refresh or
 * remove only the derived field and retain the editor's undo history. */
export function directExpanded(episode: SeriesEpisode): SeriesScene[] {
  const plan = directSeries(episode);
  return episode.scenes.map((scene, i) => {
    const { director: _prior, ...original } = scene;
    return plan[i]!.keep ? original : { ...original, director: plan[i] };
  });
}

export function seriesShotList(scenes: SeriesScene[]): DirectorRow[] {
  return scenes.map(scene => ({
    id: scene.id,
    label: headline(scene).slice(0, 80) || scene.slug,
    shot: scene.director,
    framing: scene.compose?.camera.length ? "cast camera" : scene.world?.routine ? "choreography" : scene.world?.storytime ? "story camera" :
      scene.director?.angle ?? scene.world?.camera ?? scene.cafe?.camera,
  }));
}

export function directorTransition(shot?: DirectorShot) {
  if (!shot || shot.keep || shot.cut === "original") return undefined;
  if (shot.cut === "cut") return { type: "cut" as const };
  const type: "zoom-through" | "wipe" | "match" =
    shot.cut === "zoom" ? "zoom-through" : shot.cut === "wipe" ? "wipe" : "match";
  return { type, dur: shot.blend, continuous: true } as const;
}

export function directorSound(scene: SeriesScene): SeriesScene["sfx"] {
  const shot = scene.director;
  if (scene.sfx.length || !shot?.sound || shot.keep || scene.world || scene.cafe) return scene.sfx;
  const type = shot.sound === "swipe" ? "whoosh" : shot.sound === "pop" ? "notif" : "impact";
  return [[shot.land, type, 0.23, 0.22]];
}
