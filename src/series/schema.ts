import { openingSchema } from "./opening";
import { cafeBeat, cafeSettings } from "./cafe";
import { checkActors, worldBeat, worldSettings } from "./world";
import { scriptInputSchema } from "./script-sequel";
import { mixes } from "./audio-direction";
import { reactionSchema } from "./reaction";
import { cinematicTrack } from "./cinematic-track";
import { cutProvenanceSchema } from "./cut-request";
import { channelRecordSchema } from "./channel";
import { practiceGlyphs, practiceVoice } from "./practice";
import { rigSchema } from "./rig";
import { characterBundleSchema } from "./character";
import { appearanceSchema, continuitySnapshotSchema } from "./continuity";
/**
 * A series episode: everything the series engine needs to build and render
 * one episode of a series such as Glimpse. The JSON says what each scene is
 * (a series format filled from data, or a custom composition), what is said,
 * and the episode's on-screen furniture (series mark, HUD counters, glows).
 */
import { z } from "zod";
import { directorShotSchema } from "@/video/visual-director";
import {
  seriesEvidenceSchema,
  sceneEvidenceSchema,
  seriesBibliography,
} from "./evidence";
import { artPackSchema } from "./art-pack";
import { slotSchema } from "@/series/media-slot";

import { speechWordsSchema } from "@/lib/speech-words";
import { shotPlanSchema } from "./direction";
import type { geoAnchor } from "./atlas";
import { seriesVoiceSchema } from "./voice-selection";
import { SERIES_ASPECTS } from "./aspect";
import {
  composeSchema,
  rotateSchema,
  STICK_STYLE_NAMES,
} from "./compose/schema";

const sceneId = z
  .string()
  .regex(/^s\d{2}$/, 'Scene ids are "s01", "s02" and so on');

const castId = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,23}$/, "Cast ids are lowercase words: ana, bob");

export const lineSchema = z.object({
  /** Frozen Kokoro phonemes for a creator-supplied localized take. */
  ipa: z.string().trim().min(1).max(490).optional(),
  /** What the caption shows. */
  text: z.string().min(1).max(600),
  /** What the voice says, when it differs from the caption (pronunciation). */
  say: z.string().min(1).max(600).optional(),
  /** Who says it: a cast id. The line is voiced in that character's voice and their mouth moves. */
  who: castId.optional(),
});

/** Stickman drawing styles: each is cheap to draw and reads differently at a glance. */
export const STICK_STYLES = STICK_STYLE_NAMES;

/** A character of the episode: who they are, how they look and how they sound. */
export const castMemberSchema = z.object({
  rig: rigSchema.optional(),
  appearance: appearanceSchema.optional(),
  id: castId,
  /** The name on their name tag and in the planner's script ("Ana"). */
  name: z.string().min(1).max(24),
  /** Their colour: name tag, accents, and the body of a round or robot stickman. */
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  style: z.enum(STICK_STYLES).default("classic"),
  /** A complete voice override. Omit to inherit the episode voice. */
  voice: seriesVoiceSchema.optional(),
  /** Personality notes for the planner ("calm SRE, dry jokes"). Not shown on screen. */
  notes: z.string().max(400).optional(),
});
export type CastMember = z.infer<typeof castMemberSchema>;

const formatSchema = z.enum(["thumb", "sting", "end", "compose", "custom"]);

/** Sound effects the series synth can play on a visual event. */
export const sfxTypeSchema = z.enum([
  "whoosh",
  "swoosh-down",
  "pop",
  "notif",
  "stamp",
  "cash",
  "flip",
  "impact",
  "bell",
  "chime",
  "type",
  // comic effects for skits
  "boing",
  "thud",
  "scratch",
  "slip",
  "alarm",
  "error",
]);

/**
 * A sound on a visual event: [seconds into the scene, type, gain, duration] as
 * the series cue files write it, or anchored to a spoken line or word so it
 * stays on the beat when the voice timing changes.
 */
export const sfxCueSchema = z.union([
  z.tuple([
    z.number().min(0),
    sfxTypeSchema,
    z.number().min(0).max(2).optional(),
    z.number().min(0).max(10).optional(),
  ]),
  z.object({
    line: z.number().int().min(0),
    word: z.string().min(1).optional(),
    offset: z.number().min(-5).max(10).default(0),
    type: sfxTypeSchema,
    gain: z.number().min(0).max(2).default(1),
    dur: z.number().min(0).max(10).default(0.5),
  }),
]);

export const sceneSchema = z
  .object({
    cafe: cafeBeat.optional(),
    world: worldBeat.optional(),
    id: sceneId,
    chapter: z.string().min(1).max(60).optional(),
    slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
    format: formatSchema,
    /** custom: the scene composition, relative to the episode file. */
    src: z.string().min(1).optional(),
    /** compose: the scene as data (backdrop, camera and elements); no scene code. */
    compose: composeSchema.optional(),
    evidence: sceneEvidenceSchema.optional(),
    continuity: continuitySnapshotSchema.optional(),
    opening: openingSchema.optional(),
    reaction: reactionSchema.optional(),
    dialogueHolds: z
      .array(
        z.object({
          line: z.number().int().min(0).max(39),
          seconds: z.number().min(0).max(10),
        }),
      )
      .max(40)
      .optional(),
    mediaSlot: slotSchema
      .optional()
      .describe("Optional creator media with a pinned local fallback."),
    direction: shotPlanSchema.optional(),
    director: directorShotSchema.optional(),
    /** Data a series format fills itself from (for example the sting's kicker and subtitle). */
    data: z.record(z.string(), z.unknown()).default({}),
    /** Seconds of silence before the first line and after the last. */
    lead: z.number().min(0).max(10).default(0.5),
    tail: z.number().min(0).max(30).default(0.7),
    /**
     * The scene lasts at least this many seconds from its start (calm mode: minutes of
     * gentle motion with music only, or a few soft lines and a long rest after them).
     */
    hold: z.number().min(0.333).max(3600).optional(),
    lines: z.array(lineSchema).max(40).default([]),
    /** Music for this scene: groove level 0 to 3, chord progression and pad level. */
    mood: z
      .object({
        level: z.number().int().min(0).max(3).default(0),
        progression: z.enum(["Am", "dark", "warm"]).default("Am"),
        pad: z.number().min(0).max(1.5).default(0.6),
      })
      .optional(),
    sfx: z.array(sfxCueSchema).max(60).default([]),
  })
  .superRefine((scene, ctx) => {
    if (
      scene.hold !== undefined &&
      scene.hold < 1 &&
      !scene.world?.storytime?.take &&
      !scene.compose?.elements.some(
        (e) => e.type === "cinematic" && e.direction,
      )
    )
      ctx.addIssue({
        code: "custom",
        path: ["hold"],
        message: "Hold must be at least one second outside directed edits.",
      });
    scene.compose?.elements.forEach((el, index) => {
      if (el.type === "media" && el.trimEnd !== undefined && el.trimEnd <= (el.start ?? 0))
        ctx.addIssue({
          code: "custom",
          path: ["compose", "elements", index, "trimEnd"],
          message: "End the clip after its start.",
        });
      if (
        el.type !== "geo-map" &&
        !(el.type === "recipe" && el.recipe === "vector-map")
      )
        return;
      function checkAnchor(
        at: z.infer<typeof geoAnchor>,
        ...path: (string | number)[]
      ) {
        if (typeof at === "number" || at.line === undefined) return;
        const line = scene.lines[at.line];
        if (!line || (at.word && !line.text.includes(at.word)))
          ctx.addIssue({
            code: "custom",
            path: [
              "compose",
              "elements",
              index,
              "map",
              ...path,
              line ? "word" : "line",
            ],
            message:
              "Choose an existing line and a matching phrase from its narration.",
          });
      }
      el.map.camera?.forEach(({ at }, i) => checkAnchor(at, "camera", i, "at"));
      for (const field of ["legs", "borders"] as const)
        el.map.journey?.[field]?.forEach(({ at }, i) =>
          checkAnchor(at, "journey", field, i, "at"),
        );
      for (const k of ["flow", "playback"] as const) {
        const cue = el.map[k];
        if (cue) checkAnchor(cue.at, k, "at");
      }
      const flight = el.map.flight;
      if (flight) checkAnchor(flight.at, "flight", "at");
      if (flight?.returnAt !== undefined)
        checkAnchor(flight.returnAt, "flight", "returnAt");
    });
    if (scene.format === "custom" && !scene.src)
      ctx.addIssue({ code: "custom", message: "A custom scene needs src" });
    if (scene.format === "compose" && !scene.compose)
      ctx.addIssue({
        code: "custom",
        message: "A compose scene needs compose",
      });
  });

const brandHex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
/** A file in the episode's folder (no "..", no drive or leading slash). */
const brandFile = (ext: string, what: string) =>
  z
    .string()
    .min(1)
    .max(160)
    .regex(
      new RegExp(
        String.raw`^(?!.*(^|/)\.\.(/|$))[A-Za-z0-9_][A-Za-z0-9 ._\-/]*\.(${ext})$`,
        "i",
      ),
      what,
    );

/**
 * The brand an episode wears (M9.3): colours for the accent gradient, the
 * backdrop and the text, a font, a logo in the series mark, a handle for the
 * end card and start and end stings in the mix. Every field is optional; an
 * episode without `brand` looks and sounds as before.
 */
export const seriesBrandSchema = z.object({
  /** The brand kit it was taken from (informational). */
  kit: z.string().max(60).optional(),
  name: z.string().min(1).max(60).optional(),
  colors: z
    .object({
      /** The three accent stops: highlights, the series gradient and the mark. */
      accent: brandHex.optional(),
      accent2: brandHex.optional(),
      accent3: brandHex.optional(),
      /** The page behind every scene. */
      background: brandHex.optional(),
      /** Body text and captions. */
      text: brandHex.optional(),
    })
    .optional(),
  /** A font family for body text and captions (a bundled one, or one installed on the rendering machine). */
  font: z
    .string()
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/,
      "letters, digits, spaces and dashes",
    )
    .optional(),
  /** An image in the episode folder, shown in the series mark. */
  logo: brandFile(
    "jpe?g|png|webp|gif",
    "a relative path to a .jpg, .png, .webp or .gif image",
  ).optional(),
  /** The end card's "by" line when it has none. */
  handle: z.string().min(1).max(40).optional(),
  /** Audio files in the episode folder played at the very start and ending with the episode (30 seconds at most). */
  intro: brandFile(
    "mp3|wav|m4a|ogg|aac",
    "a relative path to an .mp3, .wav, .m4a, .ogg or .aac file",
  ).optional(),
  outro: brandFile(
    "mp3|wav|m4a|ogg|aac",
    "a relative path to an .mp3, .wav, .m4a, .ogg or .aac file",
  ).optional(),
});
export type SeriesBrand = z.infer<typeof seriesBrandSchema>;

const hudSchema = z.object({
  /** Up to 28 characters ("HOURS TO TELL REGULATOR"); the HUD sits top right, so keep it short. */
  label: z.string().min(1).max(28),
  /** [scene, value] or [scene, value, seconds into the scene]; numbers count up. */
  keys: z.array(
    z.union([
      z.tuple([sceneId, z.union([z.number(), z.string()])]),
      z.tuple([sceneId, z.union([z.number(), z.string()]), z.number()]),
    ]),
  ),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
});

import { promoSchema } from "./promo";
export const episodeSchema = z
  .object({
    cafe: cafeSettings.optional(),
    world: worldSettings.optional(),
    promo: promoSchema.optional(),
    version: z.literal(1),
    kind: z.literal("series-episode"),
    /** "glimpse" (the explainer series) or "stickman" (skits with a cast; same engine). */
    series: z.enum(["glimpse", "stickman"]),
    episode: z.object({
      /** The series mark shown top left, for example "Glimpse · S1 · E01 · The Napkin". */
      mark: z.string().min(1).max(80),
      /** Saved script origin survives changes to individual scenes and their names. */
      scriptInput: scriptInputSchema.optional(),
      creator: z.object({
        format: z.enum(["stick", "board", "story", "meme", "tutorial", "montage"]),
        energy: z.enum(["Quiet", "Build", "Drive", "Suspense", "Voice only"]),
      }).optional(),
      coverHeadline: z.string().trim().min(1).max(80).optional(),
      coverScene: sceneId.optional(),
      markFrom: sceneId.optional(),
      markTo: sceneId.optional(),
      noCaps: z.array(sceneId).default([]),
      hud: z.array(hudSchema).max(4).default([]),
      letterbox: z.boolean().optional(),
      /**
       * The frame: "16:9" (default), "9:16" (Shorts, Reels) or "1:1". Scenes are
       * still written for 1920 x 1080; recipes lay out natively for the frame.
       */
      aspect: z.enum(SERIES_ASPECTS).optional(),
      /**
       * Vary the backdrop per scene: every compose scene on a plain set (dark, night,
       * blueprint) takes a look from its number (see a scene set's `rotate`).
       */
      rotate: rotateSchema.optional(),
      /**
       * How captions read: `style` "line" (the default: the phrase in white), "karaoke"
       * (the word being spoken lit in `color` and a little bigger), "pop" (each word pops
       * in as it is spoken) or "comic" (a white comic caption box with dark ink); `speakers`
       * puts the speaker's name in front of a skit's lines, in their colour ("above": on a
       * tab above the line); `tint` writes each line in its speaker's colour; `box` sets
       * them on a dark box (for light sets).
       */
      captions: z
        .object({
          style: z.enum(["line", "karaoke", "pop", "comic"]).optional(),
          /** Bottom keeps the frame's platform-safe caption strip. */
          position: z.enum(["top", "middle", "bottom"]).optional(),
          /** Highlight these words on each appearance, independent of the active word. */
          emphasis: z.array(z.string().trim().min(1).max(60)).max(24).optional(),
          speakers: z.union([z.boolean(), z.literal("above")]).optional(),
          /** Each skit line in its speaker's cast colour. */
          tint: z.boolean().optional(),
          /** A dark box behind the captions, so they read on a light set (whiteboard, paper). */
          box: z.boolean().optional(),
          outline: z.boolean().optional(),
          color: z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/)
            .optional(),
        })
        .optional(),
      /**
       * How a skit's mouths move: "letters" (the default: read from the line's text) or
       * "phonemes" (from the phonemes the voice reads and the take's own pauses; renders and
       * voiced previews).
       */
      lipSync: z.enum(["letters", "phonemes"]).optional(),
      /** Per-scene background glow colours: [colour, colour, opacity]. */
      glows: z
        .record(
          sceneId,
          z.tuple([z.string(), z.string(), z.number().optional()]),
        )
        .optional(),
    }),
    voice: seriesVoiceSchema.default({ voiceId: "af_heart", speed: 1.04 }),
    /** The characters of a skit episode (stickman series); lines name them with `who`. */
    cast: z.array(castMemberSchema).max(6).optional(),
    /** The language its lines are in (M9.5), such as "es" or "pt-BR"; English when left out. */
    language: z.string().min(2).max(20).optional(),
    /** The brand the episode wears (colours, font, logo, handle, stings). */
    brand: seriesBrandSchema.optional(),
    /** The episode score: tempo, levels, and story moments over the scene moods. */
    score: z
      .object({
        bpm: z.number().min(60).max(180).default(100),
        soundtrack: cinematicTrack.optional(),
        musicVolume: z
          .number()
          .min(0)
          .max(2)
          .default(mixes.Balanced.musicVolume),
        sfxVolume: z.number().min(0).max(2).default(0.62),
        moments: z
          .array(
            z.object({
              /**
               * "mute" silences the music (bed, moments, sting and end pads; voice and sound
               * effects keep playing) from its place for `length` seconds or until `toLine`.
               */
              type: z.enum([
                "drone",
                "riser",
                "motif",
                "braam",
                "groove",
                "mute",
              ]),
              scene: sceneId,
              /** Where: a line of the scene, or from the scene start; "end" counts back from its end. */
              line: z.number().int().min(0).optional(),
              from: z.enum(["start", "end"]).default("start"),
              offset: z.number().min(-30).max(60).default(0),
              /** Seconds the moment lasts (drone, riser and mute); a drone or mute defaults to the rest of its scene. */
              length: z.number().min(0.1).max(120).optional(),
              /** Or: the moment lasts until this line of the same scene starts (plus toOffset). */
              toLine: z.number().int().min(0).optional(),
              toOffset: z.number().min(-30).max(30).default(0),
              /** Groove level 1 to 3 (groove moments). */
              level: z.number().int().min(1).max(3).optional(),
              /** Drone fade in and out, in seconds. */
              attack: z.number().min(0).max(10).optional(),
              release: z.number().min(0).max(10).optional(),
              gain: z.number().min(0).max(2).default(0.7),
              style: z.enum(["box", "broken", "low", "big"]).optional(),
              notes: z
                .array(z.number().int().min(12).max(108))
                .max(6)
                .optional(),
            }),
          )
          .max(60)
          .default([]),
      })
      .default({ bpm: 100, ...mixes.Balanced, moments: [] }),
    cut: cutProvenanceSchema.optional(),
    channel: channelRecordSchema.optional(),
    audience: z.literal("preschool").optional(),
    characters: z.array(characterBundleSchema).max(6).optional(),
    evidence: seriesEvidenceSchema.optional(),
    artwork: artPackSchema.optional(),
    scenes: z.array(sceneSchema).min(1).max(90),
  })
  .superRefine((ep, ctx) => {
    if (ep.world) {
      ep.scenes.forEach((scene,i)=>{
        if(scene.world?.storytime?.take && scene.lines.length!==1)
          ctx.addIssue({code:"custom",path:["scenes",i,"lines"],message:"Use one spoken line per recorded Storytime shot."});
      });
      if (ep.cafe || ep.series !== "stickman" || !ep.cast?.length || ep.scenes.some(s=>s.cafe))
        ctx.addIssue({code:"custom",path:["world"],message:"Use a Stickman cast with one illustrated stage."});
      for (const issue of checkActors(ep.world,ep.cast?.map(c=>c.id) ?? [],ep.scenes.map(s=>s.world ?? {}),ep.scenes.map(s=>s.lines[0]?.who)))
        ctx.addIssue({code:"custom",...issue});
    } else if (ep.scenes.some(s=>s.world)) {
      ctx.addIssue({code:"custom",path:["world"],message:"Enable the illustrated world for these scenes."});
    }
    if (ep.cafe && (ep.series !== "stickman" || !ep.cast || ep.cast.length < 2 || ep.cast.length > 3))
      ctx.addIssue({ code: "custom", path: ["cast"], message: "The illustrated café needs two baristas and an optional guest." });
    if (!ep.cafe && ep.scenes.some(scene => scene.cafe))
      ctx.addIssue({ code: "custom", path: ["cafe"], message: "Enable the illustrated café for these shots." });
    if (
      ep.score.soundtrack &&
      ep.scenes.some((s) => s.lines.length || s.hold == null)
    )
      ctx.addIssue({
        code: "custom",
        path: ["score", "soundtrack"],
        message: "A local beat grid needs timed shots without spoken lines.",
      });
    ep.scenes.forEach((scene, i) =>
      scene.lines.forEach((line, j) => {
        const voice =
          ep.cast?.find((c) => c.id === line.who)?.voice ?? ep.voice;
        const spanish =
          (!voice.provider || voice.provider === "kokoro") &&
          voice.language === "es";
        if (
          (spanish && (!line.ipa || !/^e[fm]_/.test(voice.voiceId))) ||
          (line.ipa && !spanish)
        )
          ctx.addIssue({
            code: "custom",
            path: ["scenes", i, "lines", j, "ipa"],
            message:
              "Localized Spanish speech requires a Spanish local voice and frozen phonemes for every line.",
          });
      }),
    );
    if (
      ep.evidence?.strict ||
      ep.scenes.some((s) => s.compose?.elements.some((e) => "history" in e))
    )
      for (const issue of seriesBibliography(ep).issues.filter(
        (i) => ep.evidence?.strict || i.required,
      ))
        ctx.addIssue({
          code: "custom",
          path: issue.path.slice(1).split("/"),
          message: issue.message,
        });
    for (const [i, scene] of ep.scenes.entries()) {
      const board = scene.compose?.elements.find(
        (e) =>
          (e.type === "lesson-board" ||
            (e.type === "recipe" && e.recipe === "worked-board")) &&
          e.lesson.practiceLanguage,
      );
      if (
        !board ||
        !(
          board.type === "lesson-board" ||
          (board.type === "recipe" && board.recipe === "worked-board")
        )
      )
        continue;
      const glyphs = practiceGlyphs(
        [
          board.lesson.question,
          ...board.lesson.steps.map((s) => s.text),
          ...scene.lines.map((l) => l.text),
        ].join(" "),
      );
      if (glyphs.length)
        ctx.addIssue({
          code: "custom",
          path: ["scenes", i, "lines"],
          message:
            "Unsupported glyphs in the bundled lesson fonts: " +
            glyphs.join(" "),
        });
      for (const [j, l] of scene.lines.entries()) {
        const voice = ep.cast?.find((c) => c.id === l.who)?.voice ?? ep.voice;
        try {
          if (voice.provider && voice.provider !== "kokoro")
            throw new Error("Choose a local Kokoro practice voice.");
          practiceVoice("en", voice.voiceId);
        } catch (e) {
          ctx.addIssue({
            code: "custom",
            path: ["scenes", i, "lines", j],
            message: (e as Error).message,
          });
        }
      }
    }
    const experiments = ep.scenes.flatMap(
      (s) => s.compose?.elements.filter((e) => "experiment" in e) ?? [],
    );
    if (experiments.length > 8)
      ctx.addIssue({
        code: "custom",
        path: ["scenes"],
        message: "Use at most eight experiments per episode.",
      });
    const ids = new Set(ep.scenes.map((s) => s.id));
    if (ids.size !== ep.scenes.length)
      ctx.addIssue({ code: "custom", message: "Scene ids must be unique" });
    const refs = [
      ep.episode.markFrom,
      ep.episode.markTo,
      ...ep.episode.noCaps,
      ...ep.episode.hud.flatMap((h) => h.keys.map((k) => k[0])),
      ...Object.keys(ep.episode.glows ?? {}),
      ...ep.score.moments.map((m) => m.scene),
    ].filter((r): r is string => Boolean(r));
    for (const ref of refs)
      if (!ids.has(ref))
        ctx.addIssue({
          code: "custom",
          message: `${ref} is referenced by the episode but is not one of its scenes`,
        });
    const cast = new Set((ep.cast ?? []).map((c) => c.id));
    if (cast.size !== (ep.cast ?? []).length)
      ctx.addIssue({
        code: "custom",
        path: ["cast"],
        message: "Cast ids must be unique",
      });
    ep.scenes.forEach((scene, i) =>
      scene.lines.forEach((line, n) => {
        if (line.who && !cast.has(line.who))
          ctx.addIssue({
            code: "custom",
            path: ["scenes", i, "lines", n, "who"],
            message: `"${line.who}" is not in the episode's cast`,
          });
      }),
    );
  });

export type SeriesEpisode = z.infer<typeof episodeSchema>;
export type SeriesScene = z.infer<typeof sceneSchema>;

/** The episode's timing, in the shape the series kit reads (`window.TIMELINE`). */
export const timelineSchema = z.object({
  total: z.number().positive(),
  scenes: z.array(
    z.object({
      id: sceneId,
      slug: z.string(),
      start: z.number().min(0),
      dur: z.number().positive(),
      lines: z.array(
        z.object({
          n: z.number().int().min(0),
          text: z.string(),
          /** The speaker (a cast id), when the episode has a cast. */
          who: z.string().optional(),
          start: z.number().min(0),
          end: z.number().min(0),
          /** The line's mouth shapes from its phonemes, 24 a second (`lipSync: "phonemes"`). */
          vis: z.string().optional(),
          mouthSource: z.literal("envelope").optional(),
          words: speechWordsSchema.optional(),
          timingSource: z.enum(["provider", "estimated"]).optional(),
        }),
      ),
    }),
  ),
});
export type SeriesTimeline = z.infer<typeof timelineSchema>;
