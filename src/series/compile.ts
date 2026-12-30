import { cafeCamera, cafeTiming } from "./cafe";
import { directSeries, type SeriesShotSource } from "./visual-director";
import { flowCut } from "@/video/motion-flow";
import { routineGrid } from "@/video/routine";
import { checkActors, worldCamera, worldTiming } from "./world";
import { createSkitEdit } from "./skit-edit";
import { mixes } from "./audio-direction";
import { looks } from "./stick-looks";
import { directStickCamera } from "./stick-camera";
import {
  playStory,
  chooseStory,
  storyLine,
  type StoryChoice,
} from "./stick-stories";
import { directOpening } from "./opening";
import { stagePromo } from "./promo";
import { siteEpisode } from "./site-promo";
import { stageReaction } from "./reaction";
import { channelOpening } from "./channel";
import { cinematicTiming, directShots } from "./cinematic";
import { cinematicSettings } from "./cinematic-schema";
import { scienceModel } from "./science";
import { subscriptionStory } from "./subscription";
import { redactCaseSource, caseLesson } from "./case-files";
import { documentaryLook, documentaryPacks } from "./documentary-packs";
import { practiceVoice, practiceLesson } from "./practice";
import { teachingTrace } from "./teaching-trace";
import { workedMath, type LessonBoard } from "./worked-math";
import { essayPack, essaySelection } from "./essay";
import { seriesBibliography } from "./evidence";
import { animalCast, bundledAnimals, learningAnswer } from "./learning";
import { rigProblem, rigCapabilities } from "./rig";
import { z } from "zod";
import {
  videoStoryboardSchema,
  type VideoStoryboard,
} from "@/storyboard/schema";
import { hashSeed } from "@/video/variety";
import { findSeriesFormat, SERIES_FORMATS } from "./catalog";
import { framedScene } from "./formats";
import { initialContinuity, stageContinuity } from "./continuity";
import { comicElements } from "./comic";
import { directDialogue } from "./acting";
import { planBeat } from "./direction";
import { quickTiming } from "./reel-pace";
import { composeSchema } from "./compose/schema";
import { episodeSchema, sceneSchema, type SeriesEpisode } from "./schema";

type Scene = VideoStoryboard["scenes"][number];
type Issue = { path: string; message: string };
export class SeriesCompileError extends Error {
  readonly issues: Issue[];
  constructor(issues: Issue[]) {
    // The same feedback travels through Studio, CLI and text-only MCP clients.
    // One missing citation can otherwise repeat for every feature and date.
    const bounded = issues.slice(0, 20).map(({ path, message }) => ({
      path: path.slice(0, 240),
      message: message.replace(/[\r\n]+/g, " ").slice(0, 380),
    }));
    super(bounded.map((i) => i.path + " " + i.message).join("\n"));
    this.issues = bounded;
  }
}
function fail(path: string, message: string): never {
  throw new SeriesCompileError([{ path, message }]);
}
function validated<T>(schema: z.ZodType<T>, input: unknown, prefix = ""): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new SeriesCompileError(
    parsed.error.issues.map((i) => ({
      path:
        prefix +
        i.path
          .map(
            (k) => "/" + String(k).replaceAll("~", "~0").replaceAll("/", "~1"),
          )
          .join(""),
      message: i.message,
    })),
  );
}
function factualScene(scene: Scene, at: string) {
  if (scene.type === "definition") {
    if (!scene.definition)
      fail(at + "/definition", "Supply the term and meaning.");
    return { recipe: "definition", ...scene.definition };
  }
  if (scene.type === "comparison" || scene.type === "before-after") {
    if (!scene.compare) fail(at + "/compare", "Supply both sides.");
    const side = (v: { label: string; text: string }) => ({
      title: v.label,
      sub: v.text,
    });
    return scene.type === "comparison"
      ? {
          recipe: "versus",
          left: side(scene.compare.left),
          right: side(scene.compare.right),
        }
      : {
          recipe: "before-after",
          before: side(scene.compare.left),
          after: side(scene.compare.right),
        };
  }
  if (scene.type === "quote") {
    if (!scene.quote)
      fail(at + "/quote", "Supply the quotation and attribution.");
    return {
      recipe: "quote",
      text: scene.quote.text,
      by: scene.quote.attribution,
    };
  }
  if (scene.type === "steps" || scene.type === "list") {
    if (!scene.items) fail(at + "/items", "Supply the items in order.");
    return {
      recipe: "steps",
      title: scene.headline,
      steps: scene.items.map((title) => ({ title })),
    };
  }
  if (scene.type === "stat") {
    if (!scene.stat) fail(at + "/stat", "Supply the value and label.");
    return {
      recipe: "title-card",
      title: scene.stat.value,
      sub: scene.stat.label,
      kicker: scene.headline,
    };
  }
  if (!["hook", "statement", "cta", "kinetic-text"].includes(scene.type))
    fail(
      at + "/type",
      "Choose a supported factual recipe or supply staging.compose.",
    );
  return { recipe: "title-card", title: scene.headline, sub: scene.body };
}

export interface CompiledSeries {
  episode: SeriesEpisode;
  seed: string | number | null;
  defaults: string[];
  storyChoices?: StoryChoice[];
  opening?: ReturnType<typeof directOpening>;
  reactions?: ReturnType<typeof stageReaction>[];
  warnings: string[];
}

/** Pure compilation. The expanded episode can be edited and rendered on its own. */
export function compileSeries(input: unknown): CompiledSeries {
  if (
    input &&
    typeof input === "object" &&
    "kind" in input &&
    input.kind === "series-episode"
  ) {
    const episode = validated(episodeSchema, input);
    return {
      episode,
      seed: null,
      defaults: [],
      warnings: seriesBibliography(episode).issues.map(
        (i) => i.path + " " + i.message,
      ),
    };
  }
  let clean: unknown;
  try {
    clean = redactCaseSource(input);
  } catch (e) {
    fail("/scenes", (e as Error).message);
  }
  const board = validated(videoStoryboardSchema, clean);
  const explicit = board.pack;
  if (!explicit) fail("/pack", "Choose a versioned Series pack.");
  if (explicit.sitePromo) {
    const episode = validated(episodeSchema, siteEpisode(board, explicit.sitePromo, fail));
    return { episode, seed: board.seed ?? board.title, defaults: [], warnings: [] };
  }
  const pin = explicit.channel,
    profile = pin?.profile;
  const pack = {
    ...explicit,
    id:
      explicit.id === "channel-default" && profile
        ? profile.preferredPack
        : explicit.id,
  };
  let inherited: ReturnType<typeof channelOpening> | undefined;
  if (pin && profile) {
    try {
      inherited = channelOpening(pin, explicit.continuity);
    } catch (e) {
      fail("/pack/channel/previous", (e as Error).message);
    }
    pack.profile = {
      set: profile.set,
      accent: profile.accent,
      ...explicit.profile,
    };
  }
  if (pack.world) {
    if (pack.id !== "stickman-skit" || !pack.cast?.length || pack.cafe)
      fail("/pack/world", "Choose stickman-skit, supply the cast and choose one illustrated stage.");
    if (pack.opening || pack.promo || pack.directShots || pack.autoStories || pack.acting || pack.continuity)
      fail("/pack/world", "Direct full-body shots through staging.world.");
  }
  const routines = board.scenes.flatMap(s=>s.staging?.world?.routine ?? []);
  if (pack.world && routines.length) {
    const errors = checkActors(pack.world, pack.cast!.map(c=>c.id), board.scenes.map(s=>s.staging?.world ?? {}), board.scenes.map(s=>s.staging?.speaker));
    if (errors.length) throw new SeriesCompileError(errors.map(({path,message})=>({
      path:"/"+(path[0]==="world"?["pack",...path]:[...path.slice(0,2),"staging",...path.slice(2)]).join("/"),message,
    })));
  }
  if (pack.world?.soundtrack && (!routines.length || board.voice?.enabled !== false))
    fail("/pack/world/soundtrack", "Use a routine with voice.enabled false for a local beat grid.");
  if (pack.cafe) {
    if (pack.id !== "stickman-skit" || !pack.cast || pack.cast.length < 2 || pack.cast.length > 3)
      fail("/pack/cafe", "Use stickman-skit with two baristas and an optional guest.");
    if (pack.opening || pack.promo || pack.directShots || pack.autoStories)
      fail("/pack/cafe", "Use staging.cafe for the opening, shots and actions.");
  }
  for (const [i, scene] of board.scenes.entries()) {
    const stage = scene.staging;
    const pointer = "/scenes/" + i + "/staging";
    if (stage?.world && !pack.world) fail(pointer + "/world", "Enable pack.world first.");
    if (stage?.cafe && !pack.cafe) fail(pointer + "/cafe", "Enable pack.cafe first.");
    if (pack.world) {
      if (stage?.physics || stage?.stick || stage?.compose || stage?.reaction || stage?.direction || stage?.acting || stage?.mediaSlot || stage?.rigActions || stage?.continuity)
        fail(pointer, "Use staging.world.actors and staging.world.physics on this stage.");
      continue;
    }
    if (!pack.cafe) continue;
    if (stage?.physics || stage?.stick || stage?.compose || stage?.reaction || stage?.direction || stage?.acting || stage?.mediaSlot)
      fail(pointer, "Use staging.cafe for illustrated shots and motion.");
    const shot = stage?.cafe;
    if (shot?.camera === "board" && !shot.card)
      fail(pointer + "/cafe/card", "Give the chalkboard a heading and text.");
    for (const [j,cue] of (shot?.actions ?? []).entries()) {
      const actor = cue.actor ?? (stage?.speaker === pack.cast?.[2]?.id && stage?.speaker ? "guest" : undefined);
      if (actor === "guest" && !["enter","exit","ring","rewind","reset"].includes(cue.action))
        fail(pointer + "/cafe/actions/" + j + "/actor", "Choose the left or right barista to perform this action.");
      if (cue.action === "throw" && cue.target && !["left","right"].includes(cue.target))
        fail(pointer + "/cafe/actions/" + j + "/target", "Throw to the left or right barista.");
    }
    if (pack.cast?.length === 2 && (shot?.camera === "guest" || shot?.look === "guest" ||
        shot?.actions?.some(a => a.actor === "guest" || a.target === "guest" || a.action === "enter")))
      fail(pointer + "/cafe", "Add a third cast member for the guest.");
  }
  if (pack.stickLook && pack.id !== "stickman-skit")
    fail("/pack/stickLook", "Choose the stickman-skit pack.");
  if (pack.autoStories && pack.id !== "stickman-skit")
    fail("/pack/autoStories", "Choose the stickman-skit pack.");
  if (pack.directShots && pack.id !== "stickman-skit")
    fail("/pack/directShots", "Choose the stickman-skit pack.");
  const edit = createSkitEdit();
  const storyChoices: StoryChoice[] = [];
  const art = pack.stickLook ? looks[pack.stickLook] : undefined;
  const registered = findSeriesFormat(pack.id);
  for (const [i, scene] of board.scenes.entries()) {
    const cue = scene.staging?.physics;
    if (!cue) continue;
    const path = "/scenes/" + i + "/staging/physics";
    if (pack.id !== "stickman-skit" && pack.id !== "recipe-explainer")
      fail(path, "Choose Stickman or Recipe Explainer for a physics scene.");
    if (scene.staging?.compose)
      fail(path, "Choose either a manual composition or a physics preset.");
    if (pack.id !== "stickman-skit" && (cue.actor || (cue.reaction && cue.reaction !== "none")))
      fail(path, "Choose Stickman for an actor reaction.");
  }
  // Earlier catalog formats can use their existing recipes as explicit storyboard scenes.
  const definition =
    registered?.compiler ??
    (registered &&
    board.scenes.every((s) => s.staging?.compose || s.staging?.map)
      ? findSeriesFormat("recipe-explainer")!.compiler
      : undefined);
  if (!definition)
    fail(
      "/pack/id",
      "Available compact packs: " +
        SERIES_FORMATS.filter((f) => f.compiler)
          .map((f) => f.id)
          .join(", "),
    );
  if (definition.version !== pack.version)
    fail("/pack/version", "Unsupported pack version.");
  if (pack.promo && (pack.id !== "stickman-skit" || !pack.acting))
    fail("/pack/promo", "Use a directed stickman-skit.");
  if (pack.opening) {
    const first = board.scenes[0]?.staging;
    if (
      pack.id !== "stickman-skit" ||
      !pack.acting ||
      first?.compose ||
      first?.continuity?.pass ||
      first?.rigActions
    )
      fail(
        "/pack/opening",
        "Use a directed stickman skit. Move manual actions, handoffs and rig cues outside the opening.",
      );
    if (first?.locked)
      fail(
        "/scenes/0/staging/locked",
        "Unlock the opening before replacing it.",
      );
  }
  if (definition.kind === "cinematic") return compileCinematic(board);
  const shotIndex = board.scenes.findIndex((s) => s.staging?.shot);
  if (shotIndex !== -1)
    fail(
      "/scenes/" + shotIndex + "/staging/shot",
      "Choose the cinematic-edits pack.",
    );
  if (pack.cinematic)
    fail("/pack/cinematic", "Choose the cinematic-edits pack.");
  if (board.scenes.length > 90)
    fail("/scenes", "A Series episode supports up to 90 scenes.");
  let essay: ReturnType<typeof essaySelection> | undefined;
  if (pack.id === essayPack.id) {
    try {
      essay = essaySelection(board);
    } catch (e) {
      fail("/scenes", (e as Error).message);
    }
  } else if (pack.essayCut || board.scenes.some((s) => s.staging?.essayBeat))
    fail("/pack/id", "Choose the question-led essay format.");
  const silent =
    (Boolean(definition.performance) || !!pack.world) &&
    (board.voice?.enabled === false ||
      (definition.performance === "silent" && board.voice?.enabled !== true));
  if (board.voice?.enabled === false && !silent)
    fail("/voice/enabled", "These narrated packs require a voice.");
  const dialogue = definition.kind === "dialogue";
  if (profile && inherited) {
    if ((profile.audience === "preschool") !== !!definition.activity)
      fail(
        "/pack/channel/profile/audience",
        "Choose a pack for the channel audience.",
      );
    if (dialogue) {
      pack.cast ??= profile.cast;
      if (
        inherited.opening.props.length ||
        inherited.opening.relationships.length ||
        explicit.continuity
      )
        pack.continuity = inherited.opening;
    } else if (explicit.continuity)
      fail(
        "/pack/continuity",
        "Use a dialogue pack to stage explicit cast continuity.",
      );
  }
  const hosted = board.scenes.some(
    (s) =>
      s.staging?.trace?.style === "character" ||
      s.staging?.practice?.kind === "conversation",
  );
  if (!dialogue && !hosted && pack.cast)
    fail("/pack/cast", "Choose a dialogue pack to use a cast.");
  const seed = board.seed ?? board.title;
  const defaults: string[] = [];
  if (board.seed === undefined) defaults.push("Seed derived from the title.");
  const child = definition.activity;
  if (pack.childPacing && !child)
    fail("/pack/childPacing", "Choose a preschool pack.");
  const characters = child
    ? [
        ...(pack.characters ?? []),
        ...bundledAnimals.filter(
          (b) => !pack.characters?.some((c) => c.id === b.id),
        ),
      ]
    : pack.characters;
  if (child && !board.scenes.some((s) => s.staging?.activity?.kind === child))
    fail("/scenes", "Include a " + child + " activity.");
  const exercises = board.scenes.flatMap((s) =>
    s.staging?.practice ? [s.staging.practice] : [],
  );
  function localVoice(id: string, speed = board.voice?.speed ?? 1) {
    let voiceId = id;
    for (const ex of exercises) {
      try {
        voiceId = practiceVoice(ex.language, voiceId, pack!.practiceFallback);
      } catch (e) {
        fail("/pack/practiceFallback", (e as Error).message);
      }
    }
    return {
      voiceId,
      speed,
      ...(exercises.length ? { language: "en" as const } : {}),
    };
  }
  const cast =
    dialogue || hosted
      ? (
          pack.cast ??
          (child ? animalCast : undefined) ?? [
            { id: "ana", name: "Ana", voiceId: "af_heart", color: "#22d3ee" },
            { id: "bob", name: "Bob", voiceId: "am_michael", color: "#ff9f43" },
          ]
        ).map((c, i) => ({
          id: c.id,
          name: c.name,
          color: art ? (pack.cast?.[i]?.color ?? art.colors[i % 2]) : c.color,
          style: ("style" in c ? c.style : undefined) ?? art?.style,
          appearance: c.appearance,
          rig: c.rig,
          voice: localVoice(c.voiceId, "speed" in c ? c.speed : undefined),
        }))
      : undefined;
  if (dialogue && !pack.cast)
    defaults.push(
      child ? "Bundled cast: Moss and Pip." : "Bundled cast: Ana and Bob.",
    );
  if (cast && new Set(cast.map((c) => c.id)).size !== cast.length)
    fail("/pack/cast", "Each cast id must be unique.");
  let opening;
  try {
    opening = pack.continuity
      ? initialContinuity(pack.continuity, cast?.map((c) => c.id) ?? [])
      : undefined;
  } catch (error) {
    const [path, message] = (error as Error).message.split(": ");
    fail(path!, message!);
  }
  for (const [i, c] of (cast ?? []).entries())
    if (c.rig) {
      const error = rigProblem(
        c.rig,
        characters?.find((b) => b.id === c.rig!.character),
      );
      if (error) {
        const [prop, msg] = error.split(": ");
        fail("/pack/cast/" + i + "/rig/" + prop, msg!);
      }
    }
  const comic = pack.id === "everyday-comic";
  if (pack.comicStyle && !comic)
    fail("/pack/comicStyle", "Choose the everyday comic pack.");
  const documentary = documentaryPacks.some((p) => p.id === pack.id);
  if (pack.documentaryStyle && !documentary)
    fail("/pack/documentaryStyle", "Choose a documentary pack for this style.");
  const initial = opening;
  let ongoing = initial;
  const keys = new Set<string>();
  let previousShot: ReturnType<typeof planBeat> | undefined;
  const reactions: NonNullable<CompiledSeries["reactions"]> = [];
  const quiet = board.reduceMotion || pack.motion === "reduced" ||
    pack.world?.reduced || pack.cafe?.reduced || (child && pack.motion !== "full");
  const auto = !quiet && !pack.promo && board.motionFlow === "auto";
  const sources = new Map<string, SeriesShotSource>();
  const flow = quiet || pack.promo || board.motionFlow === "auto" ? undefined : board.motionFlow;
  const automatic = new Set<string>();
  const allScenes = board.scenes.map((scene, i) => {
    const at = "/scenes/" + i,
      staging = scene.staging;
    const id = "s" + String(i + 1).padStart(2, "0");
    const slug = staging?.key ?? id;
    if (keys.has(slug))
      fail(at + "/staging/key", "Each scene key must be unique.");
    keys.add(slug);
    const look = {
      set:
        staging?.set ??
        (pack.stickLook ? "skit-" + pack.stickLook : pack.profile?.set) ??
        definition.look.set ??
        "night",
      accent:
        staging?.accent ??
        pack.profile?.accent ??
        definition.look.accent ??
        "#ffffff",
    };
    const host =
      staging?.trace?.style === "character" ||
      staging?.practice?.kind === "conversation";
    const lines: Array<{ text: string; who?: string; say?: string }> = [
      {
        text: scene.narration,
        who: staging?.speaker ?? staging?.world?.routine?.lead ??
          ((silent && pack.world) || child || host ? cast?.[0]?.id : undefined),
      },
      ...(staging?.additionalLines ?? []).map((l) => ({
        who: l.speaker,
        text: l.text,
      })),
    ];
    if ((staging?.world?.routine?.dialogueBeats?.length ?? 0) > lines.length)
      fail(at + "/staging/world/routine/dialogueBeats", "Use at most one beat per spoken line, starting with narration.");
    let lesson: LessonBoard | undefined;
    let holdLine = 0;
    if (
      [
        staging?.physics,
        staging?.map,
        staging?.math,
        staging?.trace,
        staging?.practice,
        staging?.caseFile,
        staging?.subscription,
        staging?.science,
        staging?.experiment,
      ].filter(Boolean).length > 1
    )
      fail(at + "/staging", "Choose one lesson per scene.");
    if (staging?.map && (staging.compose || dialogue || staging.activity))
      fail(
        at + "/staging/map",
        "Use a factual scene without a manual composition or activity.",
      );
    const science = staging?.science;
    if (science) {
      if (
        pack.id !== "scale-lab" ||
        staging?.compose ||
        staging?.additionalLines?.length
      )
        fail(
          at + "/staging/science",
          "Use the scale lab and let model events supply the spoken lines.",
        );
      lines.push(
        ...scienceModel(science).steps.map((s) => ({
          text: s.caption + ". " + s.detail + ".",
        })),
      );
    }
    const subscription = staging?.subscription
      ? subscriptionStory(staging.subscription)
      : undefined;
    if (subscription) {
      if (
        pack.id !== "concept-notebook" ||
        staging?.compose ||
        staging?.additionalLines?.length ||
        staging?.evidence?.kind !== "illustration"
      )
        fail(
          at + "/staging/subscription",
          "Use a hypothetical illustration in the concept notebook. The ledger supplies its lines and chart.",
        );
      lines.push(...subscription.lines);
    }
    if (staging?.caseFile) {
      if (
        pack.id !== "case-files" ||
        staging.compose ||
        staging.additionalLines?.length ||
        child
      )
        fail(
          at + "/staging/caseFile",
          "Use the narrated case-files pack and let the clues supply the lines.",
        );
      const cf = staging.caseFile;
      const earlier = board.scenes.slice(0, i);
      const cardClaims = earlier.flatMap((s) =>
        s.staging?.evidence?.card ? s.staging.evidence.claims : [],
      );
      const cited = pack.evidence?.claims
        .filter((c) => cardClaims.includes(c.id))
        .flatMap((c) =>
          c.references.flatMap(
            (ref) =>
              pack.evidence?.sources
                .find((src) => src.id === ref.sourceId)
                ?.excerpts.filter((x) => x.id === ref.excerptId)
                .map((x) => x.text) ?? [],
          ),
        );
      if (
        JSON.stringify([board.title, earlier, cited])
          .toLowerCase()
          .includes(cf.solution.answer.toLowerCase())
      )
        fail(
          at + "/staging/caseFile/solution",
          "The solution is visible in an earlier scene or the episode title.",
        );
      if (
        cf.mode === "evidence"
          ? staging.evidence?.kind !== "evidence"
          : staging.evidence?.kind !== "dramatization"
      )
        fail(
          at + "/staging/evidence",
          "Classify the scene as evidence or dramatization to match the case.",
        );
      try {
        const built = caseLesson(
          cf,
          scene.headline,
          scene.narration,
          staging.evidence?.claims ?? [],
          !!pack.evidence?.strict,
        );
        lesson = built.lesson;
        holdLine = built.holdLine;
        lines.push(...built.lines);
      } catch (e) {
        fail(at + "/staging/caseFile", (e as Error).message);
      }
    }
    if (staging?.practice) {
      if (
        staging.compose ||
        staging.additionalLines?.length ||
        staging.activity ||
        silent
      )
        fail(
          at + "/staging/practice",
          "Choose a narrated lesson and let the exercise supply its turns.",
        );
      try {
        const built = practiceLesson(staging.practice, lines[0]?.who);
        lesson = built.lesson;
        holdLine = built.holdLine;
        lines.push(...built.lines);
      } catch (e) {
        fail(at + "/staging/practice", (e as Error).message);
      }
    }
    if (staging?.math || staging?.trace) {
      if (
        staging.compose ||
        staging.additionalLines?.length ||
        staging.activity
      )
        fail(
          at + (staging.trace ? "/staging/trace" : "/staging/math"),
          "Use the lesson to supply the composition and answer lines.",
        );
      try {
        lesson = staging.trace
          ? teachingTrace(staging.trace)
          : workedMath(staging.math!);
      } catch (e) {
        fail(
          at + (staging.trace ? "/staging/trace" : "/staging/math"),
          (e as Error).message,
        );
      }
      lines.push(
        ...lesson.steps.map((s) => ({
          text: s.title + ". " + s.text,
          who: lines[0]?.who,
        })),
      );
    }
    const activity = staging?.activity;
    let answer = "";
    if (activity) {
      if (activity.kind !== child)
        fail(
          at + "/staging/activity/kind",
          "Choose the matching learning pack.",
        );
      try {
        answer = learningAnswer(activity);
      } catch (e) {
        const [k, msg] = (e as Error).message.split(": ");
        fail(at + "/staging/activity/" + k, msg!);
      }
      if (staging?.additionalLines?.length)
        fail(
          at + "/staging/additionalLines",
          "The activity supplies the answer line.",
        );
      lines.push({
        text: answer,
        who: cast?.find((c) => c.id !== lines[0]?.who)?.id ?? lines[0]?.who,
      });
    }
    for (const [n, line] of lines.entries()) {
      if (
        dialogue || host
          ? !cast?.some((c) => c.id === line.who)
          : line.who !== undefined
      )
        fail(
          at +
            (n === 0
              ? "/staging/speaker"
              : "/staging/additionalLines/" + (n - 1) + "/speaker"),
          dialogue
            ? "Name a speaker from the cast."
            : "Use a dialogue pack for speaker lines.",
        );
    }
    if (staging?.compose && (staging.set || staging.accent))
      fail(
        at + "/staging/compose",
        "Manual composition conflicts with scene set or accent.",
      );
    if (comic && !staging?.evidence)
      fail(
        at + "/staging/evidence",
        "Classify the dialogue as opinion, dramatization or sourced evidence.",
      );
    if (
      comic &&
      staging?.evidence?.kind === "evidence" &&
      !pack.evidence?.strict
    )
      fail(
        at + "/staging/evidence",
        "Supply reviewed sources in strict factual mode.",
      );
    let stick = staging?.stick;
    if (stick?.story)
      storyChoices.push({
        scene: id,
        story: stick.story,
        reason: "Selected explicitly.",
      });
    else if (stick?.auto ?? pack.autoStories) {
      const preserve =
        staging?.locked ||
        staging?.physics ||
        staging?.compose ||
        staging?.reaction ||
        staging?.acting ||
        staging?.continuity?.pass ||
        staging?.rigActions ||
        stick?.tracks ||
        (!i && pack.opening) ||
        cast?.some((c) => c.rig);
      const choice: StoryChoice = preserve
        ? { scene: id, reason: "Kept a locked scene or existing direction." }
        : chooseStory(id, lines.map((l) => l.text).join(" "), seed);
      storyChoices.push(choice);
      if (choice.story) stick = { ...stick, story: choice.story };
    }
    const still = pack.motion === "reduced" || !!board.reduceMotion;
    if (stick && pack.id !== "stickman-skit")
      fail(at + "/staging/stick", "Choose the stickman-skit pack.");
    const autoShot =
      pack.directShots &&
      !silent &&
      !staging?.physics &&
      !staging?.locked &&
      !staging?.compose &&
      !staging?.direction &&
      !staging?.acting &&
      !staging?.reaction &&
      !staging?.rigActions &&
      !staging?.continuity &&
      !pack.continuity &&
      !pack.promo &&
      !(i === 0 && pack.opening) &&
      !stick?.camera &&
      !stick?.cut &&
      !stick?.tracks &&
      stick?.auto !== false &&
      !cast?.some((c) => c.rig) &&
      !!cast &&
      cast.length <= 2;
    const directed =
      autoShot ||
      stick ||
      pack.acting ||
      staging?.acting ||
      definition.performance ||
      child ||
      comic;
    if (directed && !dialogue)
      fail(at + "/staging/acting", "Choose a dialogue pack for acting.");
    const performance =
      directed && !staging?.compose
        ? directDialogue(
            lines,
            staging?.acting ?? {},
            cast!.map((c) => c.id),
            i === board.scenes.length - 1,
          )
        : undefined;
    if (
      performance &&
      (pack.motion === "reduced" || (child && pack.motion !== "full"))
    ) {
      for (const cue of performance.skit.do ?? [])
        if (cue.pose) cue.pose = "stand";
    }
    if (performance && silent) {
      for (const cue of performance.skit.do ?? []) {
        if (typeof cue.at === "object" && cue.at.line !== undefined)
          cue.at = 0.25 + cue.at.line * 1.25 + (cue.at.at === "end" ? 0.82 : 0);
      }
    }
    if (performance && activity)
      performance.hold =
        staging?.acting?.hold ?? pack.childPacing?.answerHold ?? 2.5;
    const elements = () => {
      if (staging?.physics && !dialogue)
        return [{
          type: "title", text: scene.headline, size: 66,
          x: 960, y: 115, w: 1450, anchor: "center", color: look.accent,
        }];
      if (staging?.map)
        return [
          {
            type: "recipe",
            recipe: "vector-map",
            map: {
              ...(profile?.geo
                ? {
                    style: profile.geo.style,
                    labels: profile.geo.labels,
                    reducedMotion: profile.geo.reducedMotion,
                  }
                : {}),
              ...staging.map,
              ...(pack.motion === "reduced" ? { reducedMotion: true } : {}),
            },
          },
        ];
      return lesson
        ? [
            ...(host
              ? [
                  {
                    type: "skit",
                    scale: 0.78,
                    cast:
                      staging?.practice?.kind === "conversation"
                        ? [
                            ...new Set(
                              staging.practice.turns.map((t) => t.speaker),
                            ),
                          ].map((id, i) => ({
                            id,
                            at: 1260 + i * 250,
                            pose: "stand",
                          }))
                        : [{ id: lines[0]!.who, at: 1380, pose: "point" }],
                  },
                ]
              : []),
            {
              type: "recipe",
              recipe: "worked-board",
              lesson,
              hosted: host || undefined,
            },
          ]
        : performance
          ? [
              performance.skit,
              ...(activity
                ? [
                    {
                      type: "learning",
                      x: 240,
                      y: pack.childPacing?.largeObjects ? 64 : 120,
                      ...(pack.childPacing?.largeObjects
                        ? { largeObjects: true }
                        : {}),
                      w: 1440,
                      layer: "screen",
                      activity,
                      answer,
                      revealAt: { line: 1 },
                    },
                  ]
                : []),
              ...(silent
                ? [
                    {
                      type: "title",
                      text: scene.headline,
                      size: 58,
                      anchor: "center",
                      x: 960,
                      y: 150,
                      w: 1400,
                    },
                  ]
                : []),
            ]
          : dialogue
            ? [
                {
                  type: "skit",
                  cast: cast!.map((c, j) => ({
                    id: c.id,
                    at: Math.round(320 + (1280 * (j + 0.5)) / cast!.length),
                  })),
                },
                {
                  type: "title",
                  text: scene.headline,
                  x: 960,
                  y: 120,
                  w: 1500,
                  anchor: "center",
                  size: 72,
                  color: look.accent,
                },
              ]
            : [
                {
                  type: "recipe",
                  ...factualScene(scene, at),
                  accent: look.accent,
                  layout: 1 + (hashSeed(String(seed) + "|" + slug) % 2),
                },
              ];
    };
    if (staging?.experiment && (staging.compose || lesson || performance))
      fail(
        at + "/staging/experiment",
        "Use one experiment or a manual composition per scene.",
      );
    const compose = validated(
      composeSchema,
      staging?.compose ?? {
        set: { type: look.set },
        elements: science
          ? [
              {
                type: "recipe",
                recipe: "science-lab",
                title: scene.headline,
                science,
                reduced: pack.motion === "reduced",
              },
            ]
          : subscription
            ? [subscription.element]
            : staging?.experiment
              ? [
                  {
                    type: "recipe",
                    recipe: "experiment",
                    title: scene.headline,
                    experiment: staging.experiment,
                  },
                ]
              : comic && performance
                ? comicElements(
                    pack.comicStyle ?? "panels",
                    scene.headline,
                    staging!.evidence!.kind,
                    lines,
                    cast!,
                    performance.skit,
                  )
                : elements(),
      },
      at + "/staging/compose",
    );
    if (staging?.physics) {
      const cue = staging.physics;
      const skit = compose.elements.find((e) => e.type === "skit");
      const actor = cue.actor ?? lines[0]?.who ?? skit?.cast[0]?.id;
      if (dialogue && (!skit || !skit.cast.some((c) => c.id === actor)))
        fail(at + "/staging/physics/actor", "Choose an actor on stage.");
      if (skit && skit.cast.length <= 2 && !stick?.tracks && !staging.acting) {
        skit.cast.forEach((c, j) => { c.at = j ? 1330 : 590; });
      }
      compose.physics = {
        ...cue,
        ...(skit ? { actor } : {}),
      };
    }
    if (compose.physics && still) compose.physics.reduced = true;
    if (documentary && pack.documentaryStyle)
      documentaryLook(compose, pack.documentaryStyle);
    if (look.set === "skit-rooftop" && !staging?.compose) {
      const stage = compose.elements.find((e) => e.type === "skit");
      if (stage) stage.wardrobe = "rooftop";
    }
    const stickCamera =
      !!(stick?.camera || stick?.cut) &&
      !staging?.direction &&
      !staging?.compose;
    let editBeat: ReturnType<typeof edit.direct> | undefined;
    if (!autoShot) edit.reset();
    if (stick || autoShot) {
      stick ??= {};
      const skit = compose.elements.find((e) => e.type === "skit");
      const path = at + "/staging/stick";
      if (!skit) fail(path, "Include a skit on stage.");
      for (const [j, t] of (stick.tracks ?? []).entries()) {
        if (
          !skit.cast.some((c) => c.id === t.actor) ||
          cast?.find((c) => c.id === t.actor)?.rig
        )
          fail(
            path + "/tracks/" + j + "/actor",
            "Choose an onstage actor with a bundled rig.",
          );
        if (!still && t.walk)
          (skit.do ??= []).push({
            who: t.actor,
            at: t.walk.at,
            move: t.walk.x,
            dur: t.walk.duration,
          });
      }
      if (!still && stick.tracks) skit.tracks = stick.tracks;
      const cueLine =
        autoShot && stick.story ? storyLine(stick.story, lines) : 0;
      const lead = stick.actor ?? lines[cueLine]?.who ?? skit.cast[0].id;
      if (!skit.cast.some((c) => c.id === lead))
        fail(path + "/actor", "Choose an onstage actor.");
      if (autoShot) {
        const style = cast?.find((c) => c.id === lead)?.style ?? "classic";
        skit.scale = style === "chibi" ? 1.26 : 1.1;
        editBeat = edit.direct(compose, skit, {
          text: lines[cueLine].text,
          line: cueLine,
          headline: scene.headline,
          actor: lead,
          story: stick.story,
          single: lines.length === 1,
          last: i === board.scenes.length - 1,
          duration: scene.durationHint,
          reset: !!board.chapters?.some((c) => c.startScene === i),
          reduced: still,
          height: {
            classic: 306,
            round: 290,
            thick: 298,
            chibi: 230,
            robot: 298,
          }[style],
        });
        const choice = storyChoices.at(-1);
        if (choice?.scene === id) choice.reason += " " + editBeat.reason;
        else storyChoices.push({ scene: id, reason: editBeat.reason });
      }
      if (stick.story && !editBeat?.amount) {
        if (staging?.compose || staging?.reaction || staging?.continuity?.pass)
          fail(
            path + "/story",
            "Keep handoffs, manual scenes and reaction presets on a separate beat.",
          );
        playStory(skit, stick.story, lead, still, editBeat?.at);
      }
      if (stickCamera) directStickCamera(compose, skit, stick, lead, still);
    }
    if (staging?.rigActions) {
      const skit = compose.elements.find((e) => e.type === "skit");
      if (!skit) fail(at + "/staging/rigActions", "Choose a skit scene.");
      for (const [i, cue] of staging.rigActions.entries()) {
        const p = at + "/staging/rigActions/" + i;
        const rig = cast?.find((c) => c.id === cue.who)?.rig;
        if (!rig || !skit.cast.some((c) => c.id === cue.who))
          fail(p + "/who", "Choose a mapped character on stage.");
        if (cue.line >= lines.length || silent)
          fail(p + "/line", "Choose an existing spoken line.");
        if (!rigCapabilities(rig).includes(cue.action))
          fail(
            p + "/action",
            "Unsupported action. Available: " + rigCapabilities(rig).join(", "),
          );
      }
      skit.rigActions = staging.rigActions;
    }
    let continuity;
    if (staging?.continuity && !initial)
      fail(
        at + "/staging/continuity",
        "Declare the starting state in pack.continuity.",
      );
    if (initial && ongoing) {
      try {
        continuity = stageContinuity(
          initial,
          ongoing,
          staging?.continuity ?? {},
          compose,
          lines.length,
          at + "/staging/continuity",
        );
        ongoing = continuity.after;
      } catch (error) {
        const [path, message] = (error as Error).message.split(": ");
        fail(path!, message!);
      }
    }
    let direction;
    const camera =
      staging?.direction ??
      (performance && !stickCamera && !editBeat
        ? { beat: performance.cameraBeat }
        : undefined);
    if (camera && !silent) {
      const pointer = at + "/staging/direction";
      try {
        const baseline = planBeat(
          {
            ...camera,
            ...(pack.motion === "reduced" || (child && pack.motion !== "full")
              ? { reducedMotion: true }
              : {}),
            variant: undefined,
          },
          seed,
          slug,
          previousShot,
          lines,
          compose,
          pointer,
        );
        direction =
          camera.variant === undefined
            ? baseline
            : planBeat(
                {
                  ...camera,
                  ...(pack.motion === "reduced" ||
                  (child && pack.motion !== "full")
                    ? { reducedMotion: true }
                    : {}),
                },
                seed,
                slug,
                previousShot,
                lines,
                compose,
                pointer,
              );
        previousShot = baseline;
      } catch (error) {
        const [path, message] = (error as Error).message.split(": ");
        fail(path ?? pointer, message ?? "Invalid shot.");
      }
      const frame = { zoom: direction.zoom };
      compose.camera =
        direction.held || direction.reducedMotion
          ? [frame]
          : [{ zoom: 1 }, { ...frame, at: direction.at, dur: 0.45 }];
      compose.transition = direction.transition;
    }
    if (!direction) previousShot = undefined;
    if (quiet) delete compose.motionFlow;
    const protect = !!(staging?.locked || staging?.compose || staging?.reaction ||
      staging?.direction || direction || stickCamera || stick?.cut || editBeat || (i === 0 && pack.opening));
    if (auto) sources.set(id, { type: scene.type, headline: scene.headline, protect });
    if (flow && !protect) {
      automatic.add(id);
      compose.motionFlow = flow;
    }
    const cut = {
      id,
      slug,
      ...editBeat?.cut,
      chapter:
        essay?.chapterAt.get(i) ??
        (pack.directShots
          ? board.chapters?.find((c) => c.startScene === i)?.title
          : undefined),
      direction,
      evidence: staging?.evidence,
      mediaSlot: staging?.mediaSlot,
      ...(compose.immediate ? quickTiming : {}),
      ...(comic ? { tail: 1.2 } : {}),
      ...(child ? { tail: pack.childPacing?.readingHold ?? 1.5 } : {}),
      continuity,
      dialogueHolds: lesson
        ? [
            {
              line: holdLine,
              seconds:
                staging?.caseFile?.hold ??
                staging?.practice?.hold ??
                staging?.trace?.hold ??
                staging?.math?.hold ??
                2,
            },
          ]
        : !editBeat && performance?.hold
          ? [{ line: 0, seconds: performance.hold }]
          : undefined,
      format: "compose",
      lines: silent ? [] : lines,
      compose,
      hold: silent
        ? Math.max(scene.durationHint ?? 0, 2 + lines.length * 1.25)
        : direction?.minHold
          ? Math.max(scene.durationHint ?? 0, direction.minHold)
          : scene.durationHint,
      ...(pack.world ? {
        world: { ...staging?.world, camera:worldCamera(staging?.world ?? {},i) },
        ...worldTiming(staging?.world ?? {},scene.durationHint),
      } : {}),
      ...(pack.cafe ? {
        cafe: {
          ...staging?.cafe,
          camera: cafeCamera(staging?.cafe ?? {},
            cast?.[1]?.id === lines[0]?.who ? "right" : cast?.[2] && cast[2].id === lines[0]?.who ? "guest" : "left", i),
        },
        ...cafeTiming(staging?.cafe ?? {}, scene.durationHint),
      } : {}),
    };
    if (!staging?.reaction || (i === 0 && pack.opening)) return cut;
    const path = at + "/staging/reaction";
    const actor = cast?.find((c) => c.id === staging.reaction?.actor);
    if (!actor || actor.rig)
      fail(
        path + "/actor",
        "Select a bundled cast member. Omit optional rig and artwork to use the classic figure.",
      );
    const expanded = validated(sceneSchema, cut, at);
    reactions.push(
      stageReaction(expanded, staging.reaction, {
        reduced: pack.motion === "reduced" || !!board.reduceMotion,
        manual: !!staging.compose,
        fixed: stickCamera || !!staging.direction || !!staging.compose,
        path,
        fail,
      }),
    );
    return expanded;
  });
  const scenes = essay
    ? allScenes.filter((_, i) => !essay.omitted.has(i))
    : allScenes;
  if (essay) defaults.push(...essay.omitted.values());
  // Work on the final order. A locked or hand-directed scene owns both edges.
  if (flow && !pack.world && !pack.cafe) {
    let previous = 0;
    for (const [i, scene] of scenes.entries()) {
      const spec = scene.compose;
      if (!spec || !automatic.has(scene.id) || spec.transition) {
        previous = 0;
        continue;
      }
      const words = scene.lines.reduce((n, l) => n + l.text.trim().split(/\s+/).length, 0);
      const duration = scene.hold ?? Math.max(1, words / 3);
      if (i === 0) spec.fadeIn ??= 0;
      if (previous) {
        const cut = flowCut(flow, i, previous, duration);
        spec.transition = cut.kind === "cut"
          ? "cut"
          : {
              type: cut.kind === "zoom" ? "zoom-through" : cut.kind === "wipe" ? "wipe" : "match",
              dur: cut.seconds,
              continuous: true,
            };
      }
      previous = duration;
    }
  }
  const episode = validated(episodeSchema, {
    version: 1,
    kind: "series-episode",
    channel:
      profile && inherited
        ? {
            profile,
            continuation: {
              channel: profile.id,
              number: inherited.number,
              state: ongoing ?? inherited.opening,
              questions: inherited.questions,
            },
            effective: {
              pack: pack.id,
              number: inherited.number,
              set: pack.profile!.set,
              accent: pack.profile!.accent,
              audience: profile.audience,
              captionStyle: pin?.captionStyle ?? profile.captionStyle,
              cast: cast?.map((c) => c.id) ?? [],
            },
          }
        : undefined,
    brand: profile
      ? {
          name: profile.name,
          ...((pin?.signature ?? profile.handle)
            ? { handle: pin?.signature ?? profile.handle }
            : {}),
          colors: { accent: pack.profile!.accent },
        }
      : undefined,
    audience: child ? "preschool" : undefined,
    evidence: pack.evidence,
    artwork: pack.artwork,
    characters,
    series: dialogue || hosted ? "stickman" : "glimpse",
    ...(pack.world ? { world: { ...pack.world, reduced: !!(pack.world.reduced || pack.motion === "reduced" || board.reduceMotion) } } : {}),
    ...(pack.cafe ? { cafe: { ...pack.cafe, reduced: !!(pack.cafe.reduced || pack.motion === "reduced" || board.reduceMotion) } } : {}),
    episode: {
      mark: board.title,
      aspect: board.format,
      noCaps: board.captions === "off" ? scenes.map((s) => s.id) : [],
      ...(dialogue || hosted
        ? {
            captions: art
              ? {
                  style: art.caption,
                  ...(pack.stickLook === "rooftop" ? { outline: true } : {}),
                  speakers: pack.stickLook !== "rooftop",
                  box: pack.stickLook !== "rooftop" && art.caption !== "comic",
                  color: art.accent,
                }
              : { style: "comic", speakers: true },
            lipSync: "phonemes",
          }
        : {}),
      ...(profile
        ? {
            captions: {
              style: pin?.captionStyle ?? profile.captionStyle,
              speakers: dialogue,
            },
          }
        : {}),
    },
    scenes,
    cast,
    voice: localVoice(
      board.voice?.voiceId ?? profile?.cast[0]?.voiceId ?? "af_heart",
    ),
    language: board.language,
    score: {
      ...(routines.length ? { bpm:routineGrid(routines[0]!).bpm, soundtrack:pack.world?.soundtrack } : {}),
      musicVolume: board.music === "none" ? 0 : pack.world?.soundtrack ? .75 : mixes.Balanced.musicVolume,
      sfxVolume: board.sfx === "off" ? 0 : 0.62,
    },
  });
  const take = pack.opening
    ? directOpening(
        episode,
        pack.opening,
        pack.motion === "reduced" || !!board.reduceMotion,
        fail,
      )
    : undefined;
  if (take) {
    if (take.reaction) reactions.unshift(take.reaction);
    episode.scenes[0] = validated(sceneSchema, episode.scenes[0], "/scenes/0");
  }
  if (pack.promo) stagePromo(episode, pack.promo, fail);
  if (auto) {
    const shots = directSeries(episode, sources);
    episode.scenes.forEach((scene, i) => {
      const shot = shots[i]!;
      if (shot.keep) return;
      scene.director = shot;
      // Preserve action close-ups, explicit lenses and all choreography.
      const source = board.scenes[Number(scene.id.slice(1)) - 1]?.staging;
      const world = scene.world;
      if (world && (!source?.world?.camera || source.world.camera === "auto") &&
          !world.routine && !world.storytime && !world.physics && !world.handling &&
          !world.actors?.some(a => a.to !== undefined) && scene.lines.length) {
        shot.angle = shot.beat === "opening" || shot.beat === "close" ? "wide" : "speaker";
      }
      const cafe = scene.cafe;
      if (cafe && (!source?.cafe?.camera || source.cafe.camera === "auto") &&
          !cafe.card && !cafe.actions?.length && cafe.count === undefined && cafe.camera !== "guest") {
        shot.angle = shot.beat === "opening" || shot.beat === "close" ? "wide" :
          cast?.[1]?.id === scene.lines[0]?.who ? "right" : "left";
      }
    });
  }
  for (const [i, scene] of episode.scenes.entries()) {
    if (!scene.direction) continue;
    try {
      framedScene(scene, board.format ?? "16:9");
    } catch (e) {
      fail("/scenes/" + i + "/staging/direction", (e as Error).message);
    }
  }
  return {
    episode,
    seed,
    defaults,
    ...(storyChoices.length ? { storyChoices } : {}),
    ...(take ? { opening: take } : {}),
    ...(reactions.length ? { reactions } : {}),
    warnings: seriesBibliography(episode).issues.map(
      (i) => i.path + " " + i.message,
    ),
  };
}

/** Music owns the timeline. Keep all four shots in one scene so a seek or
 * preview never restarts the groove or adds a spoken pause between shots. */
function compileCinematic(board: VideoStoryboard): CompiledSeries {
  if (board.format !== "9:16")
    fail("/format", "Cinematic Edits use a 9:16 frame.");
  if (board.voice?.enabled)
    fail("/voice/enabled", "Disable narration for this music-only edit.");
  if (board.music !== "auto" && board.music !== "none")
    fail("/music", "Choose auto for the local score or none for no music.");
  const directed = board.scenes.some((s) => s.staging?.shot);
  if (!directed && board.scenes.length !== 1)
    fail("/scenes", "Supply staging.shot on every scene for a directed edit.");
  if (board.scenes.length > 30)
    fail("/scenes", "Use at most 30 directed shots.");
  if (!directed && board.pack?.cinematic?.loop !== undefined)
    fail(
      "/pack/cinematic/loop",
      "The vinyl pilot always loops. Use staging.shot to control looping.",
    );
  if (!directed && board.pack?.cinematic?.soundtrack)
    fail(
      "/pack/cinematic/soundtrack",
      "Use directed shots to sync a local soundtrack.",
    );
  board.scenes.forEach(({ staging }, i) => {
    const box = staging?.mediaSlot?.box;
    if (box && (box[0] + box[2] > 720 || box[1] + box[3] > 1280))
      fail(
        "/scenes/" + i + "/staging/mediaSlot/box",
        "Keep the inset within the 720 × 1280 portrait stage.",
      );
    if (directed && !staging?.shot)
      fail(
        "/scenes/" + i + "/staging/shot",
        "Supply a subject and environment for every shot.",
      );
    const extra = Object.keys(staging ?? {}).find(
      (k) =>
        !["locked", "key", "shot"].includes(k) &&
        !(directed && k === "mediaSlot"),
    );
    if (extra)
      fail(
        "/scenes/" + i + "/staging/" + extra,
        "Use staging.shot for direction. Add custom layers to the expanded episode.",
      );
  });
  const staging = board.scenes[0]!.staging;
  const packField = Object.keys(board.pack!).find(
    (k) => !["id", "version", "cinematic"].includes(k),
  );
  if (packField)
    fail("/pack/" + packField, "Only cinematic settings apply to this pack.");
  const settings = cinematicSettings.parse(board.pack?.cinematic ?? {});
  const seed = board.seed ?? board.title;
  const { bpm, palette, motion } = settings;
  if (directed) {
    const plan = directShots(
      board.scenes.map((s, i) => ({
        id: "s" + String(i + 1).padStart(2, "0"),
        shot: s.staging!.shot!,
      })),
      { ...settings, motion: board.reduceMotion ? 0 : motion },
      typeof seed === "number" ? seed : hashSeed(seed),
    );
    const episode = validated(episodeSchema, {
      version: 1,
      kind: "series-episode",
      series: "glimpse",
      episode: {
        mark: board.title,
        noCaps: plan.scenes.map((s) => s.id),
        letterbox: false,
        aspect: board.format,
      },
      score: {
        bpm,
        musicVolume: board.music === "none" ? 0 : 0.75,
        sfxVolume: board.sfx === "off" ? 0 : 0.36,
        moments: plan.moments,
        ...(settings.soundtrack && { soundtrack: settings.soundtrack }),
      },
      scenes: plan.scenes.map(({ id, hold, sfx, element }, i) => ({
        id,
        slug: board.scenes[i]!.staging?.key ?? id,
        ...(board.scenes[i]!.staging?.mediaSlot && {
          mediaSlot: board.scenes[i]!.staging!.mediaSlot,
        }),
        format: "compose",
        hold,
        sfx,
        lead: 0,
        tail: 0,
        lines: [],
        compose: {
          steadyCamera: true,
          fadeIn: 0,
          fadeOut: 0,
          elements: [element],
        },
      })),
    });
    return {
      episode,
      seed,
      defaults:
        board.seed === undefined ? ["Seed derived from the title."] : [],
      warnings: [],
    };
  }
  const id = "s01";
  const { hold, score, sfx } = cinematicTiming(bpm, id);
  if (board.music === "none") score.musicVolume = 0;
  if (board.sfx === "off") score.sfxVolume = 0;
  const episode = validated(episodeSchema, {
    version: 1,
    kind: "series-episode",
    series: "glimpse",
    episode: {
      mark: board.title,
      noCaps: [id],
      letterbox: false,
      aspect: board.format,
    },
    score,
    scenes: [
      {
        id,
        slug: staging?.key ?? id,
        format: "compose",
        hold,
        lead: 0,
        tail: 0,
        lines: [],
        sfx,
        compose: {
          steadyCamera: true,
          fadeIn: 0,
          fadeOut: 0,
          elements: [
            {
              type: "cinematic",
              palette,
              motion: board.reduceMotion ? 0 : motion,
              seed: typeof seed === "number" ? seed : hashSeed(seed),
              in: { t: 0, offset: -1 },
            },
          ],
        },
      },
    ],
  });
  return {
    episode,
    seed,
    defaults: board.seed === undefined ? ["Seed derived from the title."] : [],
    warnings: [],
  };
}
