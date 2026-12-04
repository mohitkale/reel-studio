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
import { createHash } from "node:crypto";

import { formatComposition } from "./formats";
import {
  episodeConfig,
  seriesFxLayer,
  seriesPageHead,
  seriesRootScript,
} from "./project";
import type { SeriesEpisode, SeriesScene, SeriesTimeline } from "./schema";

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
  let t = scene.lines.length ? scene.lead : 0;
  const gap = typeof scene.data.gap === "number" ? scene.data.gap : 0.45;
  const turn =
    typeof scene.data.turnGap === "number" ? scene.data.turnGap : 0.3;
  const lines = scene.lines.map((line, n) => {
    if (n > 0)
      t += line.who !== scene.lines[n - 1]!.who ? turn + gap * 0.5 : gap;
    const words = (line.say ?? line.text).split(/\s+/).filter(Boolean).length;
    const dur = Math.max(0.8, words / PREVIEW_WORDS_PER_SECOND);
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
  return {
    id: scene.id,
    slug: scene.slug,
    start: 0,
    dur: r3(t + scene.tail),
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
    },
    score: {
      ...episode.score,
      moments: episode.score.moments.filter((m) => m.scene === scene.id),
    },
    scenes: [scene],
  };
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
  const heard = {
    v: 1,
    format: scene.format,
    lines: scene.lines,
    lead: scene.lead,
    tail: scene.tail,
    flow: scene.data.flow,
    gap: scene.data.gap,
    turnGap: scene.data.turnGap,
    mood: scene.mood,
    sfx: scene.sfx,
    voice: episode.voice,
    cast: (episode.cast ?? [])
      .filter((c) => speakers.has(c.id))
      .map((c) => [c.id, c.voice]),
    score: {
      bpm: episode.score.bpm,
      musicVolume: episode.score.musicVolume,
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
function sceneMarkup(scene: SeriesScene): string {
  const html = formatComposition(scene);
  if (html === null)
    return `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#9aa0b2;font-size:40px">A custom scene (${scene.id}) shows in the render only</div>`;
  return html.slice(
    html.indexOf("<template>") + "<template>".length,
    html.lastIndexOf("</template>"),
  );
}

const jsonScript = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

/**
 * The page one scene plays in: the render's head (kit from `kit`), this scene's
 * timing as the whole timeline, the scene inlined under the series furniture,
 * and the root timeline. It scales to its frame and exposes `PREVIEW.seek(t)`,
 * which seeks every timeline on the page to t seconds into the scene.
 */
export function scenePreviewPage(input: {
  episode: SeriesEpisode;
  sceneId: string;
  timing: SceneTiming;
  kit: string;
}): string {
  const { episode, timing, kit } = input;
  const scene = episode.scenes.find((s) => s.id === input.sceneId);
  if (!scene) throw new Error(`No scene ${input.sceneId}`);
  const cfg = sceneConfig(episode, scene);
  const timeline: SeriesTimeline = {
    total: timing.dur,
    scenes: [{ ...timing, start: 0 }],
  };
  const cast = episode.cast?.length
    ? `window.CAST = ${jsonScript(
        Object.fromEntries(
          episode.cast.map((c) => [
            c.id,
            {
              name: c.name,
              style: c.style,
              ...(c.color ? { color: c.color } : {}),
            },
          ]),
        ),
      )};`
    : "";
  const head = seriesPageHead({
    W: 1920,
    H: 1080,
    kit,
    timeline: `    <script>window.TIMELINE = ${jsonScript(timeline)};\nwindow.EPISODE = ${jsonScript(cfg)};\n${cast}</script>`,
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
${sceneMarkup(scene)}
      <div id="fx">
        ${seriesFxLayer(cfg)}
      </div>
    </div>
    <script>
${seriesRootScript()}
    </script>
    <script>
      (function () {
        var root = document.getElementById("root");
        var fit = function () {
          var k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
          root.style.transform = "translate(" + (window.innerWidth - 1920 * k) / 2 + "px," + (window.innerHeight - 1080 * k) / 2 + "px) scale(" + k + ")";
        };
        fit();
        window.addEventListener("resize", fit);
        var DUR = ${timing.dur};
        window.PREVIEW = {
          dur: DUR,
          seek: function (t) {
            t = Math.max(0, Math.min(DUR - 0.001, t));
            for (var k in window.__timelines) window.__timelines[k].seek(t, false);
          },
        };
        window.PREVIEW.seek(0);
        // a font that arrives late re-measures text: draw the frame again
        if (document.fonts) document.fonts.ready.then(function () { window.PREVIEW.seek(0); });
        parent.postMessage({ type: "series-preview-ready", scene: ${JSON.stringify(scene.id)} }, "*");
      })();
    </script>
  </body>
</html>
`;
}
