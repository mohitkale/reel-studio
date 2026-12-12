import { z } from "zod";
import { SERIES_ASPECTS } from "./aspect";
import { channelRecordSchema, type ChannelProfile } from "./channel";

// All starters produce compact Storyboard v1. No topic expansion or remote media.
export const channelLooks = {
  Studio: { set: "night", accent: "#71e2bd" },
  Blueprint: { set: "blueprint", accent: "#66d7ff" },
  Spotlight: { set: "stage", accent: "#ffbb64" },
  Daybook: { set: "desk", accent: "#ffa58b" },
} as const;
type Recipe =
  | "steps"
  | "how-it-works"
  | "timeline"
  | "definition"
  | "myth-fact"
  | "before-after"
  | "versus"
  | "ranked-list"
  | "story";
export type Starter = {
  id: string;
  name: string;
  tags: string;
  look: keyof typeof channelLooks;
  recipe: Recipe;
  title: string;
  points: [string, string][];
  ending: string;
};
export const starters: Starter[] = [
  {
    id: "tech",
    name: "Tech & AI",
    tags: "apps coding tutorial workflow software tools",
    look: "Blueprint",
    recipe: "how-it-works",
    title: "Turn notes into a short",
    points: [
      ["Input", "Collect notes"],
      ["Process", "Group ideas"],
      ["Output", "Record a take"],
    ],
    ending: "Read it aloud once. You’ll hear which words to cut.",
  },
  {
    id: "food",
    name: "Food & recipes",
    tags: "cooking baking kitchen meals how to",
    look: "Daybook",
    recipe: "steps",
    title: "A three-layer breakfast",
    points: [
      ["First step", "Spoon in yogurt"],
      ["Second step", "Add sliced mango"],
      ["Third step", "Top with granola"],
    ],
    ending: "Add the crunch just before you eat.",
  },
  {
    id: "travel",
    name: "Travel guides",
    tags: "vlog cities itinerary places tourism",
    look: "Studio",
    recipe: "timeline",
    title: "A day by the harbour",
    points: [
      ["Morning", "Walk the pier"],
      ["Afternoon", "Visit the market"],
      ["Sunset", "Ride the ferry"],
    ],
    ending: "Leave time for the last crossing back.",
  },
  {
    id: "review",
    name: "Product reviews",
    tags: "comparison shopping gear versus gadgets buyer product demo",
    look: "Spotlight",
    recipe: "versus",
    title: "Which travel bag would I take?",
    points: [
      ["Option A", "Backpack"],
      ["Option B", "Rolling case"],
    ],
    ending: "For a trip with stairs, I’d take the backpack.",
  },
  {
    id: "mystery",
    name: "Mystery stories",
    tags: "fiction suspense horror detective puzzle crime storytime",
    look: "Studio",
    recipe: "story",
    title: "The silent bell",
    points: [
      ["Clue", "Every night, the bell moved."],
      ["Twist", "Nobody in town heard it ring."],
    ],
    ending: "The clockmaker’s cat had stolen the clapper.",
  },
  {
    id: "business",
    name: "Business & money",
    tags: "finance budgeting economics productivity marketing startup",
    look: "Blueprint",
    recipe: "before-after",
    title: "Where did my budget go?",
    points: [
      ["Before", "All costs in one list"],
      ["After", "Separate fixed and flexible costs"],
    ],
    ending: "I can finally see which costs changed this month.",
  },
  {
    id: "science",
    name: "Science & facts",
    tags: "myth fact space nature animals education trivia",
    look: "Studio",
    recipe: "myth-fact",
    title: "Does the Moon make its own light?",
    points: [
      ["Myth", "The Moon shines like a star."],
      ["Fact", "Moonlight is reflected sunlight."],
    ],
    ending: "Next time you see a crescent, look for the direction of the Sun.",
  },
  {
    id: "language",
    name: "Word of the day",
    tags: "language vocabulary learning english dictionary definition",
    look: "Daybook",
    recipe: "definition",
    title: "A word for a perfect accident",
    points: [
      ["Term", "Serendipity"],
      ["Meaning", "Finding something good by chance."],
    ],
    ending: "I took the wrong train and found my favourite bookshop.",
  },
  {
    id: "sports",
    name: "Sports recap",
    tags: "match football cricket highlights breakdown analysis",
    look: "Spotlight",
    recipe: "timeline",
    title: "How they came back to win",
    points: [
      ["First half", "Two goals down"],
      ["Second half", "Scores level"],
      ["Final minute", "A winning header"],
    ],
    ending: "The substitute scored with his very first touch.",
  },
  {
    id: "gaming",
    name: "Gaming guides",
    tags: "games walkthrough leaderboard strategy tips esport",
    look: "Blueprint",
    recipe: "ranked-list",
    title: "Three things I carry in a cave",
    points: [
      ["Number one", "A spare torch"],
      ["Number two", "A map"],
      ["Number three", "Extra food"],
    ],
    ending: "Keep one torch for the journey out.",
  },
  {
    id: "culture",
    name: "Film, music & books",
    tags: "entertainment movies cinema songs pop culture recommendations rankings",
    look: "Spotlight",
    recipe: "ranked-list",
    title: "Three sounds that build suspense",
    points: [
      ["Number one", "A sudden silence"],
      ["Number two", "A ticking clock"],
      ["Number three", "Distant footsteps"],
    ],
    ending: "Play the same scene on mute and see how it feels.",
  },
  {
    id: "motivation",
    name: "Habits & motivation",
    tags: "quotes self improvement inspiration fitness lifestyle routines wellness",
    look: "Daybook",
    recipe: "before-after",
    title: "How I got back to reading",
    points: [
      ["Before", "Wait for a free hour"],
      ["After", "Read a page after breakfast"],
    ],
    ending: "I made the first step smaller than my excuse.",
  },
  {
    id: "news",
    name: "News & history",
    tags: "documentary reports current events updates headlines biography",
    look: "Studio",
    recipe: "timeline",
    title: "The old cinema returns",
    points: [
      ["Then", "Doors close"],
      ["Last year", "Repairs begin"],
      ["Today", "Opening night"],
    ],
    ending: "The first screening celebrates the people who restored it.",
  },
  {
    id: "craft",
    name: "DIY & how-to",
    tags: "craft art design tutorial creative photography building",
    look: "Daybook",
    recipe: "steps",
    title: "Make a paper bookmark",
    points: [
      ["First step", "Fold a paper strip"],
      ["Second step", "Round the corners"],
      ["Third step", "Draw a pattern"],
    ],
    ending: "Write a note on the back for the next reader.",
  },
];
export const starterLimits = {
  name: 40,
  handle: 40,
  title: 50,
  ending: 110,
  // Three spoken points plus the longest starter prefixes fit one 400-character scene.
  spoken: 110,
} as const;
export const starterStyleSchema = z.object({
  look: z.enum(["Studio", "Blueprint", "Spotlight", "Daybook"]),
  voiceId: z.string().regex(/^[a-z][fm]_[a-z0-9_]+$/),
  speed: z.number().min(0.7).max(1.3),
  format: z.enum(SERIES_ASPECTS),
  captionStyle: z.enum(["line", "pop", "karaoke", "comic"]),
  music: z.boolean(),
  motion: z.enum(["illustrated", "still", "classic"]).optional(),
  accent: z
    .string()
    .regex(/^#[a-f0-9]{6}$/i)
    .optional(),
  handle: z
    .string()
    .trim()
    .max(starterLimits.handle)
    .regex(/^[^\r\n]*$/)
    .optional(),
});
export type StarterStyle = z.infer<typeof starterStyleSchema>;
export function defaultStyle(starter: Starter): StarterStyle {
  return {
    look: starter.look,
    voiceId: "af_heart",
    speed: 1,
    format: "9:16",
    captionStyle: "line",
    music: true,
  };
}
/** Real 16:9 sample frames from the local illustrated and classic title recipes. */
export function starterLooks(starter: Starter) {
  const alternate = {
    Studio: "Daybook",
    Blueprint: "Spotlight",
    Daybook: "Blueprint",
    Spotlight: "Studio",
  } as const;
  const base = "/channel-starters/" + starter.id;
  return [
    { look: starter.look, motion: "illustrated", src: base + ".jpg" },
    {
      look: alternate[starter.look],
      motion: "classic",
      src: base + "-classic.jpg",
    },
  ] as const;
}

/** Only an intentional one-off change needs separate defaults. Otherwise
 * continue from the saved episode, including changes made in the editor. */
export function hasStyleChanges(prior: StarterStyle, style: StarterStyle) {
  return starterStyleSchema
    .keyof()
    .options.some((key) =>
      key === "motion"
        ? (prior[key] ?? "illustrated") !== (style[key] ?? "illustrated")
        : prior[key] !== style[key],
    );
}
export function pointLimit(recipe: Recipe, index: number) {
  switch (recipe) {
    case "timeline":
      return 20;
    case "steps":
    case "ranked-list":
      return 22;
    case "how-it-works":
      return 16;
    case "versus":
      return 24;
    case "before-after":
      return 40;
    case "definition":
      return index ? 100 : 28;
    case "myth-fact":
    case "story":
      return 80;
  }
}
export type StarterCopy = {
  title: string;
  points: string[];
  /** Blank entries use the on-screen point. Only the compiled narration is saved. */
  spoken?: string[];
  separateSteps?: boolean;
  ending: string;
};
export function exampleCopy(s: Starter): StarterCopy {
  return {
    title: s.title,
    points: s.points.map(([, v]) => v),
    ending: s.ending,
  };
}
function required(v: string, max: number, label: string) {
  const value = v.trim();
  if (!value || value.length > max)
    throw Error(label + " needs 1–" + max + " characters.");
  return value;
}
function middle(s: Starter, points: string[], title: string, spoken: string[]) {
  const { recipe } = s;
  const [a, b] = points;
  // Anchor each reveal to the words the creator actually wrote.
  const at = (index: number) => ({ line: 0, word: sentence(spoken[index]) });
  switch (recipe) {
    case "definition":
      return { recipe, term: a, meaning: b, meaningAt: at(1) };
    case "myth-fact":
      return { recipe, myth: a, fact: b, factAt: at(1) };
    case "before-after":
      return {
        recipe,
        before: { title: "Before", sub: a },
        after: { title: "After", sub: b, at: at(1) },
      };
    case "versus":
      return { recipe, left: { title: a }, right: { title: b, at: at(1) } };
    case "steps":
      return {
        recipe,
        title,
        steps: points.map((text, i) => ({ title: text, at: at(i) })),
      };
    case "ranked-list":
      return {
        recipe,
        title,
        countdown: true,
        items: points.map((text, i) => ({ title: text, at: at(i) })),
      };
    case "timeline":
      return {
        recipe,
        title,
        events: points.map((text, i) => ({
          title: text,
          when: s.points[i][0],
          at: at(i),
        })),
      };
    case "how-it-works":
      return {
        recipe,
        title,
        boxes: points.map((text, i) => ({ text, at: at(i) })),
      };
    case "story":
      return { recipe, title, theme: "dark", body: points.join(" ") };
  }
}
const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : s + ".");
function narration(s: Starter, points: string[]) {
  const phrases = points.map((p, i) => {
    const line = sentence(p);
    if (s.recipe === "ranked-list") return "Number " + (i + 1) + ". " + line;
    if (["myth-fact", "before-after", "timeline"].includes(s.recipe))
      return s.points[i][0] + ". " + line;
    return line;
  });
  return (s.recipe === "ranked-list" ? phrases.reverse() : phrases).join(" ");
}
type Pin = z.infer<typeof channelRecordSchema>;
/** Allocate once per new draft. Retries and saved boards reuse this identity. */
export function newStarterId() {
  return "series-" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
}
export function starterBoard(
  s: Starter,
  copy: StarterCopy,
  style: StarterStyle,
  show = "",
  previous?: Pin,
  draftId?: string,
) {
  const title = required(copy.title, starterLimits.title, "Title");
  if (copy.points.length !== s.points.length)
    throw Error("Fill in each part of the story.");
  const points = copy.points.map((v, i) =>
    required(v, pointLimit(s.recipe, i), s.points[i][0]),
  );
  const ending = required(copy.ending, starterLimits.ending, "Closing line");
  if (new Set(points.map((p) => p.toLowerCase())).size !== points.length)
    throw Error("Give each part different words.");
  const spoken = points.map((point, i) => {
    const line = copy.spoken?.[i]?.trim();
    return line
      ? required(
          line,
          starterLimits.spoken,
          "Spoken line for " + s.points[i][0],
        )
      : point;
  });
  const body = narration(s, spoken);
  // The player finds the first occurrence of each cue in the body narration.
  if (s.recipe !== "story" && copy.spoken?.some((line) => line.trim())) {
    for (const [i, phrase] of spoken.entries()) {
      const cue = sentence(phrase);
      if (body.indexOf(cue) !== body.lastIndexOf(cue))
        throw Error(
          "Give " +
            s.points[i][0] +
            " a distinct spoken line so its visual appears on time.",
        );
    }
  }
  const { set, accent: defaultAccent } = channelLooks[style.look];
  const accent = style.accent ?? defaultAccent;
  const parsed = starterStyleSchema.shape.handle.safeParse(style.handle);
  if (!parsed.success)
    throw Error(
      "Use a single line of up to " +
        starterLimits.handle +
        " characters for the handle under Style & voice.",
    );
  const handle = parsed.data || undefined;
  const number = (previous?.continuation.number ?? 0) + 1;
  const name = previous?.profile.name ?? show.trim();
  if (name.length > starterLimits.name || /[/\\\r\n]/.test(name))
    throw Error(
      "Use a channel name of up to " +
        starterLimits.name +
        " characters without slashes.",
    );
  const id =
    previous?.profile.id ?? draftId ?? (name ? newStarterId() : "one-off");
  const prior = previous?.profile;
  const changed =
    prior &&
    (prior.set !== set ||
      prior.accent !== accent ||
      prior.handle !== handle ||
      prior.captionStyle !== style.captionStyle ||
      prior.cast[0]?.voiceId !== style.voiceId);
  const profile: ChannelProfile =
    prior && !changed
      ? prior
      : {
          version: 1,
          id,
          revision: (prior?.revision ?? 0) + 1,
          name,
          audience: "general",
          preferredPack: "recipe-explainer",
          ...(handle ? { handle } : {}),
          set,
          accent,
          captionStyle: style.captionStyle,
          cast: [
            { id: "host", name: "Host", voiceId: style.voiceId, color: accent },
          ],
          opening: { props: [], relationships: [] },
          questions: [],
        };
  const scene = (
    key: string,
    type: string,
    narration: string,
    element: object,
  ) => ({
    type,
    headline: title,
    narration,
    staging: {
      key,
      compose: {
        set: { type: set },
        transition: key === "close" ? "fade" : "cut",
        elements: [{ type: "recipe", accent, ...element }],
      },
    },
  });
  return {
    version: 1,
    title,
    format: style.format,
    voice: { voiceId: style.voiceId, speed: style.speed },
    ...(!style.music ? { music: "none", sfx: "off" } : {}),
    pack: {
      id: "recipe-explainer",
      version: 1,
      ...(name
        ? {
            channel: {
              profile,
              ...(previous ? { previous: previous.continuation } : {}),
            },
          }
        : {}),
    },
    scenes: [
      scene("starter-" + s.id, "hook", sentence(title), {
        recipe: "title-card",
        title,
        kicker: name || s.name,
        ...(style.motion === "classic"
          ? {}
          : {
              illustration: {
                subject: s.id,
                ...(name ? { episode: number } : {}),
                ...(style.motion === "still" ? { still: true } : {}),
              },
            }),
      }),
      ...(copy.separateSteps &&
      (s.recipe === "steps" || s.recipe === "how-it-works")
        ? points.map((point, i) =>
            scene("step-" + (i + 1), "statement", sentence(spoken[i]), {
              recipe: "title-card",
              kicker: s.points[i][0],
              title: point,
            }),
          )
        : [scene("body", "statement", body, middle(s, points, title, spoken))]),
      scene("close", "statement", ending, {
        recipe: "quote",
        text: ending,
        ...(handle || name ? { by: handle || name } : {}),
      }),
    ],
  };
}
function keywords(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}
const catalog = starters.map((s) => ({
  starter: s,
  terms: new Set(keywords([s.id, s.name, s.tags, s.recipe].join(" "))),
}));
export function searchStarters(query: string) {
  const tokens = keywords(query);
  return catalog
    .filter(({ terms }) =>
      tokens.every((t) => [...terms].some((w) => w.startsWith(t))),
    )
    .map((c) => c.starter);
}
export function suggestStarter(topic: string) {
  const words = [...new Set(keywords(topic))].filter(
    (w) =>
      (w.length > 2 || w === "ai") &&
      ![
        "day",
        "the",
        "how",
        "and",
        "before",
        "after",
        "story",
        "works",
      ].includes(w),
  );
  let score = 0,
    best: Starter | undefined;
  for (const { starter, terms } of catalog) {
    const hits = words.filter((w) => terms.has(w)).length;
    if (hits > score) {
      score = hits;
      best = starter;
    }
  }
  return best;
}
export const starterQuery = z.string().regex(/^[a-z-]{1,32}$/);
export function starterExamples(id: string) {
  if (id === "all")
    return {
      starters: starters.map(({ id, name, tags, recipe }) => ({
        id,
        name,
        tags,
        recipe,
      })),
    };
  const starter = starters.find((s) => s.id === id);
  if (!starter) return;
  return {
    starter: id,
    sampleJson: starterBoard(
      starter,
      exampleCopy(starter),
      defaultStyle(starter),
    ),
    instructions:
      "Keep the scene keys, illustration subject and episode number. Update both narration and matching visual text and word cues. Call create_series_episode with storyboard and dryRun true first.",
  };
}
