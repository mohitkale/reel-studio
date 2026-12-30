import { displayCast } from "./rig-runtime";
import { cafePage } from "@/engines/hyperframes/double-coffee/page";
/**
 * The series preview: an episode plays in the editor before it is rendered, one
 * scene at a time, like a video buffering chunk by chunk.
 *
 *   draft   a scene's lines are timed from their word count and play silently,
 *           with captions, the moment the editor asks for it;
 *   voiced  once that scene is voiced (in the background, the scene being
 *           watched first), it plays with its real timing and its audio mix.
 *
 * A scene's audio depends only on what is heard (its lines, voices, pauses, mood
 * and sound cues), so changing its visuals never re-voices it, and the voice
 * cache means only edited lines are synthesised again. The page each scene plays
 * in is the render's own page (head, scene composition, root timeline), so what
 * the preview shows is what the render captures.
 */
import { applyShotTiming } from "./direction";
import { seriesVoiceProfile } from "@/library/series-voice-profile";
import { lineVoice, isCloudVoice } from "./voice-selection";
import { createHash } from "node:crypto";

import { SERIES_FRAMES, type SeriesAspect } from "./aspect";
import { formatComposition } from "./formats";
import {
  episodeConfig,
  seriesFxLayer,
  seriesAddons,
  seriesPageHead,
  episodeUsesDevanagari,
  seriesRootScript,
} from "./project";
import type { SeriesEpisode, SeriesScene, SeriesTimeline } from "./schema";
import { directorSound } from "./visual-director";
import { routineLineStarts } from "@/video/routine";
import { scenePauses } from "./skit-pause";

type SceneTiming = SeriesTimeline["scenes"][number];

/** Speaking pace of the series voice (S1E02: 898 words in 5:25). */
export const PREVIEW_WORDS_PER_SECOND = 2.75;

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/**
 * A scene's timing before it is voiced: each line lasts as long as its words
 * take at the series pace, with the pauses voicing uses (lead, the pause between
 * lines, a turn gap between speakers, tail). Scene-local: the scene starts at 0.
 */
export function draftSceneTiming(scene: SeriesScene): SceneTiming {
  const {take,outro=0}=scene.world?.storytime ?? {};
  if(take){
    const line=scene.lines[0]!;
    return {id:scene.id,slug:scene.slug,start:0,
      dur:r3(Math.max(scene.hold??0,Buffer.byteLength(take.pcm,"base64")/48000)+outro),
      lines:[{n:0,text:line.text,who:line.who,start:take.start,end:take.end,vis:take.mouth}]};
  }
  let t = scene.lines.length ? scene.lead : 0;
  const gap = typeof scene.data.gap === "number" ? scene.data.gap : 0.45;
  const turn =
    typeof scene.data.turnGap === "number" ? scene.data.turnGap : 0.3;
  // a freeze that pauses the voice adds its silence after its line (M7.2)
  const pauses = scenePauses(scene);
  const starts = routineLineStarts(scene.world?.routine);
  const lines = scene.lines.map((line, n) => {
    if (n > 0)
      t +=
        (line.who !== scene.lines[n - 1]!.who
          ? turn + (scene.opening ? 0 : gap * 0.5)
          : gap) + (pauses.get(n - 1) ?? 0);
    t = Math.max(t, starts[n] ?? 0);
    const words = (line.say ?? line.text)
      .split(scene.cafe || scene.world ? /[\s-]+/ : /\s+/)
      .filter(Boolean).length;
    const dur = Math.max(
      0.8,
      words / PREVIEW_WORDS_PER_SECOND / (scene.opening?.delivery?.speed ?? 1),
    );
    const entry = {
      n,
      text: line.text,
      ...(line.who ? { who: line.who } : {}),
      start: r3(t),
      end: r3(t + dur),
    };
    t += dur;
    return entry;
  });
  t += pauses.get(scene.lines.length - 1) ?? 0;
  return {
    id: scene.id,
    slug: scene.slug,
    start: 0,
    dur: r3(Math.max(t + scene.tail, scene.hold ?? 0)+outro),
    lines,
  };
}

/**
 * The episode cut down to one scene, for voicing and scoring that scene alone:
 * its own score moments, and nothing that points at other scenes.
 */
export function sceneEpisode(
  episode: SeriesEpisode,
  scene: SeriesScene,
): SeriesEpisode {
  return {
    ...episode,
    episode: {
      mark: episode.episode.mark,
      noCaps: [],
      hud: [],
      ...(episode.episode.lipSync ? { lipSync: episode.episode.lipSync } : {}),
    },
    score: {
      ...episode.score,
      moments: episode.score.moments.filter((m) => m.scene === scene.id),
    },
    scenes: [scene],
  };
}

/** The mix follows the accumulated holds, without rounding each shot separately. */
export function trackOffset(episode: SeriesEpisode, scene: SeriesScene) {
  if (!episode.score.soundtrack) return 0;
  let t = 0;
  for (const s of episode.scenes) {
    if (s.id === scene.id) break;
    t += Math.max(s.hold ?? 0, s.tail);
  }
  return r3(t);
}

/**
 * What a scene sounds like, as a key: its lines and speakers, their voices, the
 * pauses, its mood, its sound cues, its music moments and the mix levels. Its
 * visuals are not part of it, so editing them keeps the scene's audio.
 */
export function sceneAudioKey(
  episode: SeriesEpisode,
  scene: SeriesScene,
): string {
  const speakers = new Set(scene.lines.map((l) => l.who).filter(Boolean));
  const providers = [
    ...new Set(
      scene.lines
        .map((l) => lineVoice(episode, l.who))
        .filter(isCloudVoice)
        .map((v) => v.provider),
    ),
  ];
  const heard = {
    ...(episode.world ? {
      world: episode.world,
      ...(scene.world?.routine ? { routineAudio: 2 } : {}),
      physicsVersion: 5, // Score actual grip contacts, drops and active recoveries.
      shots: episode.scenes.map(s => [s.id, s.world, s.lead, s.tail, s.hold, s.lines]),
    } : {}),
    ...(episode.cafe ? {
      cafe: episode.scenes.map(s => [s.id, s.cafe, s.lead, s.tail, s.hold, s.lines]),
    } : {}),
    promo: episode.promo?.clips?.find(
      (c) => c.scene === scene.slug && !c.fallback && c.volume,
    ),
    ...(providers.length
      ? { profiles: providers.map((p) => seriesVoiceProfile(p)) }
      : {}),
    v: 4, // Refresh peak-limited mixes while retaining cached voice takes.
    format: scene.format,
    lines: scene.lines,
    lead: scene.lead,
    tail: scene.tail,
    // a held scene is longer, so its music is too (left out otherwise: older keys stay the same)
    ...(scene.hold != null ? { hold: scene.hold } : {}),
    // freezes that pause the voice change the timing (left out when none)
    ...(scenePauses(scene).size
      ? { pauses: [...scenePauses(scene).entries()] }
      : {}),
    // phoneme mouths are part of the voiced timing (left out by default)
    ...(episode.episode.lipSync === "phonemes" ? { lipSync: "phonemes" } : {}),
    ...(scene.opening ? { delivery: scene.opening.delivery } : {}),
    flow: scene.data.flow,
    gap: scene.data.gap,
    turnGap: scene.data.turnGap,
    mood: scene.mood,
    sfx: directorSound(scene),
    ...(scene.director?.musicBed ? { musicBed: true } : {}),
    ...(scene.director?.sound && !scene.sfx.length ? { directorMix: 1 } : {}),
    voice: episode.voice,
    cast: (episode.cast ?? [])
      .filter((c) => speakers.has(c.id))
      .map((c) => [c.id, c.voice]),
    score: {
      bpm: episode.score.bpm,
      musicVolume: episode.score.musicVolume,
      ...(episode.score.soundtrack && episode.score.musicVolume
        ? {
            track: episode.score.soundtrack,
            offset: trackOffset(episode, scene),
          }
        : {}),
      sfxVolume: episode.score.sfxVolume,
      moments: episode.score.moments.filter((m) => m.scene === scene.id),
    },
  };
  return createHash("sha256")
    .update(JSON.stringify(heard))
    .digest("hex")
    .slice(0, 20);
}

/**
 * The series furniture as it stands during this scene: the mark when the scene
 * is inside its range, the HUD counters carried in from earlier scenes, the
 * scene's glow and whether it has captions. Nothing points at another scene,
 * which the root timeline could not find in a one-scene page.
 */
function sceneConfig(episode: SeriesEpisode, scene: SeriesScene) {
  const cfg = episodeConfig(episode.episode);
  const ids = episode.scenes.map((s) => s.id);
  const at = ids.indexOf(scene.id);
  const from = cfg.markFrom ? ids.indexOf(cfg.markFrom) : -1;
  const to = cfg.markTo ? ids.indexOf(cfg.markTo) : ids.length;
  const marked = cfg.markFrom != null && at >= from && at < to;
  const hud = cfg.hud.map((h) => {
    let prev: number | string = 0;
    const mine: typeof h.keys = [];
    for (const key of h.keys) {
      const i = ids.indexOf(key[0]);
      if (i < at) prev = key[1];
      else if (i === at) mine.push(key);
    }
    // the value carried in (keyed 2 s before the scene, so it shows steady), then this scene's own keys
    return {
      ...h,
      keys: [
        [scene.id, prev, -2] as [string, string | number, number],
        ...mine,
      ],
    };
  });
  const { markFrom: _f, markTo: _t, glows, ...rest } = cfg;
  void _f;
  void _t;
  return {
    ...rest,
    ...(marked ? { markFrom: scene.id } : {}),
    noCaps: cfg.noCaps.includes(scene.id) ? [scene.id] : [],
    hud,
    ...(glows?.[scene.id] ? { glows: { [scene.id]: glows[scene.id] } } : {}),
  };
}

/** The contents of a scene composition's <template>, as the page inlines it. */
function sceneMarkup(
  scene: SeriesScene,
  aspect: SeriesAspect,
  media: string | undefined,
  episode: SeriesEpisode,
  mediaUrls?: Record<string, string>,
): string {
  const i = episode.scenes.findIndex((s) => s.id === scene.id);
  const rotate = episode.episode.rotate;
  const html = formatComposition(scene, aspect, {
    mediaUrls,
    ...(media ? { media } : {}),
    ...(rotate ? { rotate } : {}),
    noCaps: episode.episode.noCaps,
    prev: episode.scenes[i - 1],
    next: episode.scenes[i + 1],
  });
  if (html === null)
    return `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#9aa0b2;font-size:40px">A custom scene (${scene.id}) shows in the render only</div>`;
  return html.slice(
    html.indexOf("<template>") + "<template>".length,
    html.lastIndexOf("</template>"),
  );
}

const jsonScript = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

/** Keep neighboring action cues on the same clock when previewing a single shot. */
export function cafePreviewTimeline(
  episode: SeriesEpisode, sceneId: string, timing: SceneTiming, cached: Map<string, SceneTiming> = new Map(),
): SeriesTimeline {
  let cursor = 0;
  const scenes = episode.scenes.map(s => {
    const draft = s.id === sceneId ? timing : cached.get(s.id) ?? draftSceneTiming(s);
    const start = cursor;
    cursor += draft.dur;
    return { ...draft, start, lines: draft.lines.map(l => ({
      ...l, start: start+l.start, end: start+l.end,
    })) };
  });
  return { scenes, total: cursor };
}

/** The render's scene with a preview clock in seconds from this cut. */
export function scenePreviewPage(input: {
  episode: SeriesEpisode;
  sceneId: string;
  timing: SceneTiming;
  cached?: Map<string, SceneTiming>;
  kit: string;
  /** Preview in this frame instead of the episode's own. */
  aspect?: SeriesAspect;
  /** Where the page finds the episode's media files (default "assets/media/", a project's copies). */
  media?: string;
  mediaUrls?: Record<string, string>;
}): string {
  const { episode, timing, kit } = input;
  const aspect = input.aspect ?? episode.episode.aspect ?? "16:9";
  const { w: FW, h: FH } = SERIES_FRAMES[aspect];
  const scene = episode.scenes.find((s) => s.id === input.sceneId);
  if (!scene) throw new Error(`No scene ${input.sceneId}`);
  if (episode.cafe || episode.world) {
    const full = cafePreviewTimeline(episode, scene.id, timing, input.cached);
    return cafePage(episode, full, aspect, {
      preview: { offset: full.scenes.find(s => s.id === scene.id)!.start, length: timing.dur },
    });
  }
  const cfg = sceneConfig(episode, scene);
  const timeline: SeriesTimeline = {
    total: timing.dur,
    scenes: [{ ...timing, start: 0 }],
  };
  const cast = episode.cast?.length
    ? `window.CAST = ${jsonScript(
        Object.fromEntries(
          episode.cast.map((c) => [c.id, displayCast(c, episode)]),
        ),
      )};`
    : "";
  const head = seriesPageHead({
    W: FW,
    H: FH,
    devanagari: episodeUsesDevanagari(episode),
    kit,
    aspect,
    // the preview boxes a failing element instead of blanking its scene (M8.2)
    addons: [...seriesAddons(episode), "guard.js"],
    brand: episode.brand,
    ...(input.media ? { media: input.media } : {}),
    timeline: `    <script>window.TIMELINE = ${jsonScript(timeline)};\nwindow.EPISODE = ${jsonScript(cfg)};\nwindow.SERIES_PREVIEW = true;\n${cast}</script>`,
  });
  return `<!doctype html>
<html lang="en">
  <head>
${head}
    <style>
      html, body { width: 100%; height: 100%; background: #000; }
      #root { transform-origin: 0 0; }
    </style>
  </head>
  <body>
    <script>window.__timelines = window.__timelines || {};</script>
    <div id="root">
      <div id="bg"><div id="bg-g1" class="glow"></div><div id="bg-g2" class="glow"></div></div>
${sceneMarkup(applyShotTiming(scene, timing, episode.scenes.indexOf(scene)), aspect, input.media, episode, input.mediaUrls)}
      <div id="fx">
        ${seriesFxLayer(cfg)}
      </div>
    </div>
    <script>
${seriesRootScript(cfg)}
    </script>
    <script>
      (function () {
        var root = document.getElementById("root");
        var fit = function () {
          var k = Math.min(window.innerWidth / ${FW}, window.innerHeight / ${FH});
          root.style.transform = "translate(" + (window.innerWidth - ${FW} * k) / 2 + "px," + (window.innerHeight - ${FH} * k) / 2 + "px) scale(" + k + ")";
        };
        fit();
        window.addEventListener("resize", fit);
        var DUR = ${timing.dur};
        var lastSeek = 0;
        window.PREVIEW = {
          dur: DUR,
          seek: function (t) {
            t = Math.max(0, Math.min(DUR - 0.001, t));
            lastSeek = t;
            for (var k in window.__timelines) window.__timelines[k].seek(t, false);
          },
        };
        window.PREVIEW.seek(0);
        // a font that arrives late re-measures text: draw the frame again
        if (document.fonts) document.fonts.ready.then(function () { window.PREVIEW.seek(lastSeek); });
        parent.postMessage({ type: "series-preview-ready", scene: ${JSON.stringify(scene.id)} }, "*");
      })();
    </script>
  </body>
</html>
`;
}

/** A moment in a scene, as compose cues write it (seconds, `{ t }`, `{ end }` or a line and word). */
export type PreviewAnchor =
  | number
  | {
      t?: number;
      end?: number;
      line?: number;
      word?: string;
      at?: "start" | "end";
      offset?: number;
    };

/**
 * Where to look in a scene, in seconds: each anchor resolved the way the compose
 * runtime resolves cues (a line or word 0.5 s after it starts, unless it has an
 * offset), or by default the middle of each line (at most six), or the middle of
 * a scene without lines. Labels say what each moment is.
 */
export function previewFrameTimes(
  timing: SceneTiming,
  at?: PreviewAnchor[],
): Array<{ t: number; label: string }> {
  const clampT = (t: number) => r3(Math.max(0, Math.min(timing.dur - 0.05, t)));
  if (!at?.length) {
    if (!timing.lines.length)
      return [{ t: clampT(timing.dur / 2), label: "middle" }];
    const step = Math.max(1, Math.ceil(timing.lines.length / 6));
    return timing.lines
      .filter((_, n) => n % step === 0)
      .slice(0, 6)
      .map((l) => ({
        t: clampT((l.start + l.end) / 2),
        label: `line ${l.n}: ${l.text.slice(0, 40)}`,
      }));
  }
  return at.slice(0, 8).map((a) => {
    if (typeof a === "number") return { t: clampT(a), label: `${a}s` };
    // a line or word is looked at a moment after it starts, once the cues on it
    // have played in (poses blend, elements enter); an explicit offset wins
    const off = a.offset ?? (a.line != null && a.at !== "end" ? 0.5 : 0);
    if (a.t != null) return { t: clampT(a.t + off), label: `${a.t}s` };
    if (a.end != null)
      return { t: clampT(timing.dur + a.end + off), label: `end ${a.end}s` };
    const line = a.line != null ? timing.lines[a.line] : undefined;
    if (!line) return { t: 0, label: `line ${a.line ?? "?"} (not in scene)` };
    if (a.at === "end")
      return { t: clampT(line.end + off), label: `end of line ${line.n}` };
    const i = a.word ? line.text.indexOf(a.word) : 0;
    const t =
      line.start +
      (line.words?.find((w) => w.text === a.word)?.startSeconds ??
        (Math.max(0, i) / line.text.length) * (line.end - line.start)) +
      off;
    const after = a.offset == null ? " +0.5s" : "";
    return {
      t: clampT(t),
      label: `${a.word ? `line ${line.n}, "${a.word}"` : `line ${line.n}`}${after}`,
    };
  });
}
