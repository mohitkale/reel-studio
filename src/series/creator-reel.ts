import { directExpanded } from "./visual-director";
import { creatorMeme, memeExample } from "./creator-meme";
import {
  creatorMontage,
  montageExample,
  scoreCreatorReel,
  type Energy,
} from "./creator-montage";
import {
  creatorBoard,
  creatorCast,
  creatorStick,
  boardExample,
  stickExample,
} from "./creator-stick";
import { creatorStory } from "./creator-story";
import { creatorTutorial, tutorialExample } from "./creator-tutorial";
import { episodeSchema, type SeriesEpisode } from "./schema";

export const creatorFormats = [
  "stick",
  "story",
  "montage",
  "tutorial",
  "meme",
] as const;
export type CreatorFormat = (typeof creatorFormats)[number] | "board";
export type ReelInput = {
  format: CreatorFormat;
  title: string;
  script: string;
  voice: string;
  speed: number;
  energy: Energy;
  credit?: string;
  previous?: SeriesEpisode;
  autoDirector?: boolean;
};
const storyExample = `My roommate charged me rent for a room she got for free.
For eight months, I sent her half my paycheck.
Yesterday, her grandma showed up with a birthday cake.
Update: She asked if I was enjoying the free apartment.`;

export const creatorStyles: Record<
  CreatorFormat,
  { label: string; tip: string }
> = {
  stick: {
    label: "Stickman",
    tip: "Narrate solo or write two parts. Begin each turn with a name and a colon.",
  },
  board: {
    label: "Whiteboard",
    tip: "Teach one idea per line. Your voice explains each mark as it appears.",
  },
  story: {
    label: "Storytime",
    tip: "Give the post a spoiler-free title. Start a reply with Comment: or the twist with Update:.",
  },
  montage: {
    label: "Motivation",
    tip: "Start with a setback and end with a win. Add your own workout or outdoor clips below.",
  },
  tutorial: {
    label: "Tech & AI",
    tip: "Show the result on line one. Use your screenshots or recordings for specific tools.",
  },
  meme: {
    label: "Meme",
    tip: "Put the setup first and the payoff last. Try two speakers or add your own reaction clip.",
  },
};

export function reelExample(format: CreatorFormat): ReelInput {
  const make = (
    title: string,
    script: string,
    voice: string,
    speed: number,
    energy: Energy,
  ): ReelInput => ({ format, title, script, voice, speed, energy });
  switch (format) {
    case "stick":
      return make("Double pay", stickExample, "af_heart", 1.12, "Build");
    case "board":
      return make("Close the book", boardExample, "af_heart", 1.08, "Quiet");
    case "story":
      return make("The rent check", storyExample, "af_heart", 1.1, "Suspense");
    case "montage":
      return make("One more second", montageExample, "am_michael", 1, "Build");
    case "tutorial":
      return make("Find it fast", tutorialExample, "af_heart", 1.1, "Quiet");
    case "meme":
      return make(
        "My brain at midnight",
        memeExample,
        "af_heart",
        1.12,
        "Quiet",
      );
  }
}

/**
 * Whether a pasted script reads as a conversation ("Maya: You got a
 * promotion?"), which the Stickman reel acts out with a cast and voices,
 * rather than narration that suits text scenes.
 */
export function looksLikeDialogue(script: string): boolean {
  const turns = reelLines(script)
    .map((line) => line.match(/^([\p{Lu}][\p{L}\p{N} .'-]{0,23}):\s+\S/u)?.[1])
    .filter((name): name is string => Boolean(name));
  return turns.length >= 2 && new Set(turns).size >= 2;
}

export function reelLines(script: string) {
  return script
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function creatorReel(input: ReelInput): SeriesEpisode {
  const { format, voice, speed, energy, credit } = input;
  const title = input.title.trim();
  const lines = reelLines(input.script);
  if (!title || title.length > 80)
    throw Error("Name the reel in 80 characters or fewer.");
  if (!lines.length || lines.length > 30)
    throw Error("Write one to thirty lines.");
  if (lines.some((line) => line.length > 400))
    throw Error("Break long lines into beats of up to 400 characters.");
  if (format === "meme" && lines.length < 2)
    throw Error("Put the payoff on a second line.");
  const directed = format === "stick" || format === "meme";
  const scenes = {
    stick: () => creatorStick(lines),
    board: () => creatorBoard(lines),
    story: () => creatorStory(lines, { title, credit }),
    tutorial: () => creatorTutorial(lines),
    montage: () => creatorMontage(lines, energy),
    meme: () => creatorMeme(lines),
  }[format]();
  const cast = directed ? creatorCast(lines) : undefined;
  if (cast?.[1]?.voice?.voiceId === voice)
    cast[1].voice = { voiceId: "af_heart", speed };
  const cut = episodeSchema.parse({
    version: 1,
    kind: "series-episode",
    series: directed ? "stickman" : "glimpse",
    voice: { voiceId: voice, speed },
    cast,
    episode: {
      mark: title,
      creator: { format, energy },
      aspect: "9:16",
      lipSync: "phonemes",
      noCaps: format === "story" ? scenes.map(({ id }) => id) : [],
      captions: {
        style: format === "montage" || format === "meme" ? "pop" : "karaoke",
        outline: true,
        box: format === "board",
        speakers: false,
        color: format === "montage" ? "#ffda78" : "#7affea",
      },
    },
    ...scoreCreatorReel(scenes, energy),
  });
  const previous = input.previous;
  if (previous?.episode.creator?.format === format) {
    cut.episode.captions = {
      ...previous.episode.captions,
      emphasis: undefined,
    };
    if (previous.episode.creator.energy === energy) {
      cut.score.musicVolume = previous.score.musicVolume;
      cut.score.sfxVolume = previous.score.sfxVolume;
      cut.score.bpm = previous.score.bpm;
    }
    for (const actor of cut.cast ?? []) {
      const original = previous.cast?.find((a) => a.name === actor.name);
      if (
        original &&
        (!original.voice?.provider || original.voice.provider === "kokoro")
      )
        actor.voice = original.voice;
    }
  }
  if (input.autoDirector) cut.scenes = directExpanded(cut);
  return cut;
}

/** Keep the recipe and sound across episodes. Never copy media or old story beats. */
export function nextCreatorReel(saved: unknown): ReelInput | undefined {
  const previous = episodeSchema.safeParse(saved).data;
  const creator = previous?.episode.creator;
  if (!previous || !creator) return;
  const { voiceId, provider, speed } = previous.voice;
  const label = previous.episode.mark.replace(/ · Part \d+$/, "").slice(0, 64);
  const part =
    Number(previous.episode.mark.match(/ · Part (\d{1,5})$/)?.[1] ?? 1) + 1;
  return {
    ...(previous.scenes.some((s) => s.director) ? { autoDirector: true } : {}),
    ...creator,
    title: label + " · Part " + part,
    previous,
    speed,
    voice: provider && provider !== "kokoro" ? "af_heart" : voiceId,
    script: "",
  };
}
