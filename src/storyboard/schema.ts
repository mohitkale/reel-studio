import { motionFlowSchema } from "@/video/motion-flow";
/**
 * Storyboard v1: the single public contract between a writer (an LLM, a coding
 * agent or a person) and Reel Studio. It is the only thing a model writes.
 * Layout, motion, colour, transitions and timing are decided locally and
 * deterministically from it.
 *
 * Versioning: additive changes (new optional fields, new scene types) keep
 * `version: 1`. Anything breaking becomes `version: 2` with a converter.
 *
 * Every `.describe()` is written for a model: what the field is, its limit and
 * an example. Limits are enforced here, not by prompt text.
 */
import { z } from "zod";

import { packSceneSchema, seriesPackSchema } from "./series-pack";
import { VOICE_STYLE_IDS } from "@/lib/voice-styles";
import {
  PRESENTER_CHARACTER_IDS,
  VIDEO_PRESENTER_PLACEMENTS,
} from "@/video/presenter-config";

export const STORYBOARD_VERSION = 1 as const;

export const STORYBOARD_LIMITS = {
  title: 80,
  headline: 60,
  narration: 400,
  body: 200,
  itemCount: { min: 2, max: 6 },
  item: 60,
  statValue: 12,
  statLabel: 40,
  sideLabel: 24,
  sideText: 80,
  pointLabel: 24,
  pointText: 70,
  pointCount: { min: 2, max: 5 },
  term: 40,
  meaning: 160,
  chartLabels: { min: 2, max: 6 },
  chartSeries: { min: 1, max: 3 },
  chartLabel: 24,
  chartUnit: 8,
  chartSource: 80,
  quoteText: 160,
  quoteAttribution: 60,
  codeText: 600,
  codeLines: 12,
  mediaQuery: 80,
  mediaGenerate: 300,
  mediaPath: 200,
  icon: 40,
  emphasisCount: 3,
  emphasisWord: 24,
  durationHint: { min: 2, max: 30 },
  scenes: { min: 1, max: 120 },
  chapters: 20,
  chapterTitle: 60,
  sources: 12,
  publishTitle: 100,
  publishDescription: 1500,
  publishHashtags: 10,
  thumbnailText: 40,
  sourceTitle: 120,
  speakers: { min: 1, max: 3 },
  speakerName: 40,
  turns: { min: 1, max: 80 },
  turnText: 600,
} as const;

const L = STORYBOARD_LIMITS;

/** Scene types v1 can write. Later releases add types without a version bump. */
export const SCENE_TYPES = [
  "hook",
  "statement",
  "list",
  "stat",
  "chart",
  "quote",
  "code",
  "media",
  "cta",
  "kinetic-text",
  "steps",
  "comparison",
  "before-after",
  "timeline",
  "definition",
  "terminal",
  "diagram",
  "media-split",
  "device-mockup",
  "checklist",
  "recap",
  "pro-tip",
] as const;
export const sceneTypeSchema = z
  .enum(SCENE_TYPES)
  .describe(
    'What the scene is. hook: opening line that grabs attention. statement: one key idea. kinetic-text: a punchy line slammed word by word. list: 2-6 short points (needs items). steps: 2-6 numbered steps in order (needs items). checklist: 2-6 things to tick off (needs items). recap: 2-6 short lines that sum up what was just covered, good at the end of a chapter of a long video (needs items). stat: one big number (needs stat). comparison: two options side by side (needs compare). before-after: a change from one state to another (needs compare). timeline: 2-5 moments in order (needs points). diagram: 2-5 connected parts of a process or system (needs points). chart: compare values (needs chart; chart.kind bar, line or donut). quote: a quotation (needs quote). definition: a term and its meaning (needs definition). code: a code snippet (needs code). terminal: shell commands and output (needs code). media: a full-frame picture or clip (needs media). media-split: picture beside the headline (needs media). device-mockup: a phone screen showing a picture (media optional). cta: closing call to action. pro-tip: a lightbulb badge and 2-6 practical tips (needs items). Example: "statement".',
  );

export const FORMATS = ["9:16", "16:9", "1:1"] as const;
export const formatSchema = z
  .enum(FORMATS)
  .describe(
    'Canvas shape. "9:16" vertical for Reels, Shorts and TikTok; "16:9" landscape for YouTube; "1:1" square. Default "9:16".',
  );

const slug = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9-]{0,39}$/,
    "Use lowercase letters, digits and hyphens",
  );

export const voiceSchema = z
  .strictObject({
    enabled: z
      .boolean()
      .default(true)
      .describe("Narrate the video with a local voice. Default true."),
    voiceId: z
      .string()
      .min(1)
      .max(60)
      .optional()
      .describe(
        'Voice name from the voice list, for example "af_heart". Omit to use the default voice.',
      ),
    speed: z
      .number()
      .min(0.7)
      .max(1.3)
      .optional()
      .describe("Speaking speed, 0.7 to 1.3. Omit for natural speed (1.0)."),
    style: z
      .enum(VOICE_STYLE_IDS)
      .optional()
      .describe(
        'How the voice reads: "calm", "energetic", "storyteller" or "news". Omit for the natural read.',
      ),
  })
  .describe("Narration settings. Omit to narrate with the default voice.");

export const musicSchema = z
  .union([z.literal("auto"), z.literal("none"), slug])
  .describe(
    'Background music. "auto" picks a fitting bundled track, "none" for silence, or a track id. Default "auto".',
  );

export const captionsSchema = z
  .enum(["auto", "off"])
  .describe(
    'Captions generated from the narration. "auto" shows them, "off" hides them. Default "auto".',
  );

export const chapterSchema = z.strictObject({
  title: z
    .string()
    .min(1)
    .max(L.chapterTitle)
    .describe(
      'Chapter title, at most 60 characters. Example: "How light scatters".',
    ),
  startScene: z
    .number()
    .int()
    .min(0)
    .describe(
      "Number of the scene where this chapter starts, counting from 0. The first chapter starts at 0. Start each chapter with a scene that names it.",
    ),
});

export const publishSchema = z
  .strictObject({
    title: z
      .string()
      .min(1)
      .max(L.publishTitle)
      .optional()
      .describe(
        'Title for posting, at most 100 characters. A clear promise, not clickbait. Example: "Why the sky is blue".',
      ),
    description: z
      .string()
      .min(1)
      .max(L.publishDescription)
      .optional()
      .describe(
        "Post description: one or two sentences of what the viewer gets. No hashtags here; they go in hashtags.",
      ),
    hashtags: z
      .array(z.string().regex(/^#?[\p{L}\p{N}_]{2,40}$/u))
      .max(L.publishHashtags)
      .optional()
      .describe("Up to ten hashtags, with or without the # sign."),
    thumbnailText: z
      .string()
      .min(1)
      .max(L.thumbnailText)
      .optional()
      .describe(
        'Three to six big words for the thumbnail, at most 40 characters. Example: "Why is the sky blue?".',
      ),
  })
  .describe(
    "How to post the video: title, description, hashtags and thumbnail text. Leave out what you are unsure of.",
  );

export const sourceSchema = z.strictObject({
  title: z
    .string()
    .min(1)
    .max(L.sourceTitle)
    .describe('Title of the page or document. Example: "WHO sleep guidance".'),
  url: z
    .url({ protocol: /^https?$/, hostname: z.regexes.domain })
    .describe("Public http(s) address of the source."),
  accessed: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .describe('Date you read it, YYYY-MM-DD. Example: "2026-11-13".'),
});

const textLine = (max: number, what: string) =>
  z.string().trim().min(1).max(max).describe(what);

export const chartSchema = z
  .strictObject({
    labels: z
      .array(textLine(L.chartLabel, "One category label."))
      .min(L.chartLabels.min)
      .max(L.chartLabels.max)
      .describe(
        'Category labels along the axis. Example: ["2023", "2024", "2025"].',
      ),
    series: z
      .array(
        z.strictObject({
          label: textLine(
            L.chartLabel,
            'Name of this data series. Example: "Users".',
          ),
          values: z
            .array(z.number().finite())
            .min(L.chartLabels.min)
            .max(L.chartLabels.max)
            .describe(
              "One number per label, in the same order. Use real figures only.",
            ),
          unit: z
            .string()
            .max(L.chartUnit)
            .optional()
            .describe('Unit shown with the numbers, for example "%" or "k".'),
        }),
      )
      .min(L.chartSeries.min)
      .max(L.chartSeries.max)
      .describe("One to three data series. Each needs one value per label."),
    source: z
      .string()
      .max(L.chartSource)
      .optional()
      .describe(
        'Where the numbers come from. Example: "Company report, 2025".',
      ),
    kind: z
      .enum(["bar", "line", "donut"])
      .optional()
      .describe(
        'How to draw it: "bar" to compare, "line" for change over time, "donut" for shares of a whole (first series only). Default "bar".',
      ),
  })
  .refine(
    (chart) =>
      chart.series.every((s) => s.values.length === chart.labels.length),
    { message: "Every series needs exactly one value per label" },
  )
  .describe("Data for a chart scene. Never invent numbers.");

export const mediaSchema = z
  .strictObject({
    query: z
      .string()
      .min(2)
      .max(L.mediaQuery)
      .optional()
      .describe(
        'Plain-words search for a fitting stock picture or clip. Example: "sunrise over a quiet city street".',
      ),
    assetId: z
      .string()
      .min(1)
      .max(80)
      .optional()
      .describe("Id of an asset already in the project's library."),
    generate: z
      .string()
      .min(4)
      .max(L.mediaGenerate)
      .optional()
      .describe(
        'Describe a picture to make with a local image model, in plain words. Only used when the person has set one up; otherwise "query" (or the headline) finds a stock picture instead. Example: "a lighthouse on a cliff at dusk, calm sea".',
      ),
    path: z
      .string()
      .min(1)
      .max(L.mediaPath)
      .refine(isSafeRelativePath, {
        message: "Use a relative path inside the project, without '..'",
      })
      .optional()
      .describe('Relative path of a supplied file. Example: "media/demo.mp4".'),
  })
  .refine(
    // A query may sit beside generate: it is the stock search used when no image model is set up.
    (m) =>
      [m.query ?? m.generate, m.assetId, m.path].filter((v) => v !== undefined)
        .length === 1,
    { message: "Give exactly one of query, assetId, path or generate" },
  )
  .describe(
    "Picture or clip for the scene. Provide exactly one of query, assetId, path or generate (generate may also carry a query as its fallback).",
  );

function isSafeRelativePath(value: string): boolean {
  if (/^([a-z][a-z0-9+.-]*:|[\\/])/i.test(value)) return false;
  return !value.split(/[\\/]/).includes("..");
}

const sideSchema = z.strictObject({
  label: z
    .string()
    .trim()
    .min(1)
    .max(L.sideLabel)
    .describe('Short title of this side. Example: "Before".'),
  text: z
    .string()
    .trim()
    .min(1)
    .max(L.sideText)
    .describe("One short sentence about this side, at most 80 characters."),
});

const pointSchema = z.strictObject({
  label: z
    .string()
    .trim()
    .min(1)
    .max(L.pointLabel)
    .describe('A date, name or step title. Example: "2024".'),
  text: z
    .string()
    .trim()
    .min(1)
    .max(L.pointText)
    .optional()
    .describe("Optional short detail, at most 70 characters."),
});

export const sceneSchema = z
  .strictObject({
    type: sceneTypeSchema,
    staging: packSceneSchema
      .optional()
      .describe("Optional Series scene settings and dialogue."),
    headline: textLine(
      L.headline,
      'Short on-screen text, at most 60 characters, a complete phrase that is not cut off. Example: "Sleep is a skill".',
    ),
    narration: z
      .string()
      .trim()
      .min(1)
      .max(L.narration)
      .describe(
        'What the voice says: full sentences, at most 400 characters, written to be heard. Do not repeat the headline word for word. Example: "Most adults need seven to nine hours. Treat sleep like training, not an afterthought."',
      ),
    body: textLine(
      L.body,
      "Optional supporting line shown under the headline, at most 200 characters.",
    ).optional(),
    items: z
      .array(textLine(L.item, "One short point, at most 60 characters."))
      .min(L.itemCount.min)
      .max(L.itemCount.max)
      .optional()
      .describe(
        'Points for a list scene, 2 to 6. Example: ["Same bedtime", "No screens", "Cool room"].',
      ),
    stat: z
      .strictObject({
        value: textLine(
          L.statValue,
          'The big figure, at most 12 characters. Example: "73%".',
        ),
        label: textLine(
          L.statLabel,
          'What the figure measures, at most 40 characters. Example: "report better focus".',
        ),
      })
      .optional()
      .describe("Key number for a stat scene."),
    chart: chartSchema.optional(),
    compare: z
      .strictObject({
        left: sideSchema.describe(
          'The first option, or the before state. Example: {"label":"Before","text":"One hour per edit"}.',
        ),
        right: sideSchema.describe(
          'The second option, or the after state. Example: {"label":"After","text":"One minute"}.',
        ),
      })
      .optional()
      .describe(
        "Two sides for a comparison or before-after scene: left is the first option or the before state.",
      ),
    points: z
      .array(pointSchema)
      .min(L.pointCount.min)
      .max(L.pointCount.max)
      .optional()
      .describe(
        'Two to five moments (timeline) or parts (diagram), in order. Example: [{"label":"2019","text":"Launch"},{"label":"2024","text":"1M users"}].',
      ),
    definition: z
      .strictObject({
        term: textLine(L.term, 'The word being defined. Example: "Latency".'),
        meaning: textLine(
          L.meaning,
          "Plain-words meaning, at most 160 characters.",
        ),
      })
      .optional()
      .describe("Term and meaning for a definition scene."),
    quote: z
      .strictObject({
        text: textLine(
          L.quoteText,
          "The quotation, at most 160 characters, exactly as said.",
        ),
        attribution: textLine(
          L.quoteAttribution,
          'Who said it. Example: "Dr. Mara Lin, sleep researcher".',
        ),
      })
      .optional()
      .describe("Quotation for a quote scene. Only real, attributed quotes."),
    code: z
      .strictObject({
        language: z
          .string()
          .regex(/^[a-z0-9+#-]{1,20}$/i)
          .describe('Language name. Example: "typescript".'),
        text: z
          .string()
          .min(1)
          .max(L.codeText)
          .refine((t) => t.split("\n").length <= L.codeLines, {
            message: `At most ${L.codeLines} lines`,
          })
          .describe("The snippet, at most 12 lines and 600 characters."),
      })
      .optional()
      .describe("Code for a code scene."),
    media: mediaSchema.optional(),
    icon: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{0,39}$/)
      .optional()
      .describe(
        'Optional icon name in lowercase words joined by hyphens. Example: "moon".',
      ),
    illustration: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{0,39}$/)
      .optional()
      .describe(
        'Optional looping background illustration: one of 65 names such as "stars-2" or "bars-1", a motif ("orbits", "waves", "bubbles", "network", "bars", "rays", "leaves", "skyline", "gears", "dots", "stars", "spiral", "clouds") or a related word like "space" or "growth". Decorative only.',
      ),
    emphasis: z
      .array(
        textLine(
          L.emphasisWord,
          "A word or short phrase copied from the headline or body.",
        ),
      )
      .max(L.emphasisCount)
      .optional()
      .describe(
        'Up to three words from the headline or body to highlight. Example: ["skill"].',
      ),
    presenter: z
      .literal("off")
      .optional()
      .describe(
        'Set to "off" on a scene where the video-level presenter should not appear (a full-bleed picture, for example).',
      ),
    pace: z
      .enum(["slow", "normal", "fast"])
      .optional()
      .describe(
        'How fast this scene is read: "slow" for a key idea or a number that should land, "fast" for a quick aside. Omit for the normal pace.',
      ),
    durationHint: z
      .number()
      .min(L.durationHint.min)
      .max(L.durationHint.max)
      .optional()
      .describe(
        "Rough seconds for the scene, 2 to 30. Only a hint: real timing follows the narration length. Omit unless you need a longer pause.",
      ),
  })
  .superRefine((scene, ctx) => {
    const need: Partial<
      Record<(typeof SCENE_TYPES)[number], keyof typeof scene>
    > = {
      list: "items",
      steps: "items",
      checklist: "items",
      recap: "items",
      "pro-tip": "items",
      stat: "stat",
      chart: "chart",
      comparison: "compare",
      "before-after": "compare",
      timeline: "points",
      diagram: "points",
      quote: "quote",
      definition: "definition",
      code: "code",
      terminal: "code",
      media: "media",
      "media-split": "media",
    };
    const field = need[scene.type];
    if (field && scene[field] === undefined) {
      ctx.addIssue({
        code: "custom",
        path: [field],
        message: `A ${scene.type} scene needs "${field}"`,
      });
    }
  })
  .describe("One scene: what is shown and what is said.");

const base = {
  version: z.literal(STORYBOARD_VERSION).describe("Schema version. Always 1."),
  title: textLine(
    L.title,
    'Title of the video or episode. Example: "Why sleep is a skill".',
  ),
  music: musicSchema.default("auto"),
  variety: z
    .enum(["low", "medium", "high"])
    .optional()
    .describe(
      'How much the look varies from scene to scene inside the theme: "low", "medium" (default) or "high".',
    ),
  seed: z
    .union([z.string().min(1).max(40), z.number().int().min(0).max(999999999)])
    .optional()
    .describe(
      "Look seed. The same storyboard and seed always give the same video; a new seed gives a different cut. Omit to derive one from the title.",
    ),
  series: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .optional()
    .describe(
      "Series name. Videos in one series share a look family (the same seed unless a seed is given) so they read as one show, and the look stays locked against Shuffle.",
    ),
  reduceMotion: z
    .boolean()
    .optional()
    .describe(
      "Calmer output: no camera moves and gentler entrances. Default false.",
    ),
  sfx: z
    .enum(["auto", "off"])
    .optional()
    .describe(
      'Sound effects (a whoosh on transitions, a tick on list items, a pop on emphasis) at a low level under the narration. "auto" (default) adds them, "off" leaves them out.',
    ),
  stings: z
    .enum(["auto", "off"])
    .optional()
    .describe(
      'A short chime at the start and another at the end of the video. "auto" adds them; omit for none.',
    ),
  beatSync: z
    .enum(["auto", "off"])
    .optional()
    .describe(
      'Start each scene on a beat of the music. "auto" changes only the silence between scenes (by a fraction of a second); narration is never stretched. Omit for the usual even gaps.',
    ),
  sources: z
    .array(sourceSchema)
    .max(L.sources)
    .optional()
    .describe(
      "Pages you used for facts. Leave out if you used none. Never invent sources.",
    ),
  publish: publishSchema.optional(),
  language: z
    .enum(["en-US", "en-GB", "es", "fr", "hi", "it", "ja", "pt-BR", "zh"])
    .optional()
    .describe(
      'The language the narration is written in, when it is not American English: "en-GB", "es", "fr", "hi", "it", "ja", "pt-BR" or "zh". The voice is chosen to match.',
    ),
};

export const videoStoryboardSchema = z
  .strictObject({
    ...base,
    kind: z
      .literal("video")
      .default("video")
      .describe('"video" (default) for a video.'),
    format: formatSchema.default("9:16"),
    motionFlow: motionFlowSchema.optional(),
    pack: seriesPackSchema
      .optional()
      .describe(
        "Versioned Series authoring settings. Compile this storyboard in the Series editor or with create_series_episode.",
      ),
    theme: slug
      .optional()
      .describe(
        'Optional visual theme: "bold-pop", "clean-minimal", "midnight-tech", "editorial-paper", "neon", "warm-documentary", "corporate-blue", "playful-pastel", "mono-brutalist", "cinematic", "sunset", "forest", "high-contrast", "retro-terminal" or "glimpse". Omit or use "auto" to let Reel Studio choose a theme that fits the content.',
      ),
    voice: voiceSchema.optional(),
    presenter: z
      .strictObject({
        character: z
          .enum(PRESENTER_CHARACTER_IDS)
          .describe(
            'A drawn host who speaks the narration with lip sync: "maya", "sam", "ada", "rex", "orb" or "bolt".',
          ),
        placement: z
          .enum(VIDEO_PRESENTER_PLACEMENTS)
          .default("corner")
          .describe(
            '"corner" (a round bubble, default) or "full" (a large host over the middle of the frame).',
          ),
      })
      .optional()
      .describe("An animated presenter over the video. Omit for none."),
    captions: captionsSchema.default("auto"),
    chapters: z
      .array(chapterSchema)
      .max(L.chapters)
      .optional()
      .describe(
        "Long videos only (over about three minutes): where each chapter starts, so the description gets timestamps. Leave out for short videos.",
      ),
    scenes: z
      .array(sceneSchema)
      .min(L.scenes.min)
      .max(L.scenes.max)
      .describe(
        "Scenes in order. About 8 scenes make a 60-second video; a long video can use up to 120. Start with a hook and end with a cta or a statement that closes the idea.",
      ),
  })
  .describe("A video storyboard.");

export const speakerSchema = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z][a-z0-9-]{0,19}$/)
    .describe('Short id used by turns. Example: "host".'),
  name: textLine(L.speakerName, 'Display name. Example: "Maya".'),
  voiceId: z
    .string()
    .min(1)
    .max(60)
    .optional()
    .describe("Voice name. Omit for the default voice."),
});

export const turnSchema = z.strictObject({
  speaker: z.string().describe("The id of a speaker listed in speakers."),
  text: z
    .string()
    .trim()
    .min(1)
    .max(L.turnText)
    .describe(
      "What this speaker says, at most 600 characters, written to be heard.",
    ),
});

export const podcastStoryboardSchema = z
  .strictObject({
    ...base,
    kind: z.literal("podcast").describe('"podcast" for an audio episode.'),
    speakers: z
      .array(speakerSchema)
      .min(L.speakers.min)
      .max(L.speakers.max)
      .describe(
        "One to three speakers: solo narration, a two-host talk or an interview.",
      ),
    turns: z
      .array(turnSchema)
      .min(L.turns.min)
      .max(L.turns.max)
      .describe("The dialogue in order."),
  })
  .superRefine((podcast, ctx) => {
    const ids = new Set<string>();
    for (const [index, speaker] of podcast.speakers.entries()) {
      if (ids.has(speaker.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["speakers", index, "id"],
          message: `Duplicate speaker id "${speaker.id}"`,
        });
      }
      ids.add(speaker.id);
    }
    for (const [index, turn] of podcast.turns.entries()) {
      if (!ids.has(turn.speaker)) {
        ctx.addIssue({
          code: "custom",
          path: ["turns", index, "speaker"],
          message: `Unknown speaker "${turn.speaker}"; use one of ${[...ids].join(", ")}`,
        });
      }
    }
  })
  .describe("A podcast storyboard: speakers and their turns.");

/**
 * One file, one version: a video (the default) or a podcast. `kind` may be
 * omitted for a video.
 */
export const storyboardSchema = z.union([
  videoStoryboardSchema,
  podcastStoryboardSchema,
]);

export type Scene = z.infer<typeof sceneSchema>;
export type VideoStoryboard = z.infer<typeof videoStoryboardSchema>;
export type PodcastStoryboard = z.infer<typeof podcastStoryboardSchema>;
export type Storyboard = z.infer<typeof storyboardSchema>;
export type StoryboardInput = z.input<typeof storyboardSchema>;

/** Parse untrusted JSON (a string or a value) into a validated storyboard. */
export function parseStoryboard(input: unknown): Storyboard {
  const value =
    typeof input === "string" ? (JSON.parse(input) as unknown) : input;
  const kind =
    value && typeof value === "object" && "kind" in value
      ? (value as { kind?: unknown }).kind
      : undefined;
  // Validate against the matching variant so errors name the real problem
  // instead of "no union member matched".
  return kind === "podcast"
    ? podcastStoryboardSchema.parse(value)
    : videoStoryboardSchema.parse(value);
}

/** The published JSON Schema (draft-07). Defaults are optional on input. */
export function storyboardJsonSchema(): Record<string, unknown> {
  const schema = z.toJSONSchema(storyboardSchema, {
    target: "draft-7",
    io: "input",
  }) as Record<string, unknown>;
  return {
    ...schema,
    $id: "https://github.com/mohitkale/reel-studio/blob/main/schemas/storyboard.v1.json",
    title: "Reel Studio Storyboard v1",
  };
}
