/**
 * The outline planner's store (V2 step 6). A planned episode is an ordinary
 * series episode plus `plan.json` in its folder: the outline, the episode it
 * continues from, which step it is at, and each scene's brief and status.
 *
 *   start   outline -> episode skeleton + the script prompt
 *   script  the writer's reply -> every scene voiced, as a plain title card
 *   scene   the writer's reply for one scene -> that scene's visuals
 *
 * The writer is anyone: a chat assistant the person pastes into, or Claude over
 * MCP. Replies are checked here and problems are returned with their JSON paths.
 */
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";

import { suggestedVisual } from "@/series/visual-suggestions";
import { composeSchema } from "@/series/compose/schema";
import { scriptSequel } from "@/series/script-sequel";
import { storyFormat } from "@/series/creator-story";
import { extractJson } from "@/lib/paste-storyboard";
import type { SeriesAspect } from "@/series/aspect";
import { ProviderError } from "@/providers/voice/types";
import { continuitySchema, continuityOf, continuityNote, type Continuity } from "@/series/outline-source";
import { parseSeriesOutline } from "@/series/outline";
import {
  buildScenePrompt,
  buildScriptPrompt,
  episodeFromScript,
  normaliseSceneReply,
  sceneReplySchema,
  roughCutCompose,
  scriptStart,
  scriptSchemaFor,
  manualScript,
  manualScriptSchema,
  manualStorySchema,
  similarScenes,
} from "@/series/plan";
import {
  castMemberSchema,
  episodeSchema,
  type CastMember,
  type SeriesEpisode,
} from "@/series/schema";
import { isSkitEpisode, skitScriptIssues } from "@/series/skit-plan";
import {
  checkSeriesEpisode,
  episodeRevision,
  continuationForEpisode,
  createSeriesEpisode,
  getSeriesEpisode,
  readSeriesExample,
  seriesEpisodeDir,
  updateSeriesEpisode,
  type SeriesEpisodeDetail,
  type SeriesIssue,
} from "@/library/series-episodes";

/** The bundled episode a new plan continues from when none is named. */
export const DEFAULT_PLAN_BASE = "glimpse-s1e03";
/** The bundled episode a stickman plan continues from when none is named. */
export const DEFAULT_SKIT_BASE = "stickman-pilot";
/** Finished episodes whose scenes teach the look (the examples in scene prompts). */
const SCENE_LIBRARY = ["glimpse-s1e01", "glimpse-s1e02", "glimpse-s1e03"];
/** The same for skits. */
const SKIT_LIBRARY = ["stickman-pilot", "stickman-demo"];

const planSchema = z.object({
  storyFormat: z.enum(["story", "chat"]).optional(),
  continuity: continuitySchema.optional(),
  outline: z.string(),
  seconds: z.number().positive().optional(),
  pace: z.enum(["auto", "quick", "standard"]).optional(),
  /** An episode id or a bundled example id. */
  from: z.string(),
  /** A cast that replaces the base episode's (a new skit or chat). */
  cast: z.array(castMemberSchema).min(1).max(6).optional(),
  /** A frame that replaces the base episode's (M9.1). */
  aspect: z.enum(["16:9", "9:16", "1:1"]).optional(),
  createdAt: z.string(),
  step: z.enum(["script", "visuals", "done"]),
  scenes: z
    .record(
      z.string(),
      z.object({
        title: z.string(),
        brief: z.string(),
        status: z.enum(["draft", "written"]),
        layout: z.string().optional(),
        review: z.boolean().optional(),
      }),
    )
    .default({}),
});
type Plan = z.infer<typeof planSchema>;

export interface SeriesPlanView {
  storyFormat?: Plan["storyFormat"];
  speakers?: string[];
  continuity?: Continuity;
  step: Plan["step"];
  from: string;
  outline: string;
  title: string;
  /** Target length in seconds, when the outline gives one. */
  seconds: number | null;
  scenes: Array<{
    id: string;
    slug: string;
    title: string;
    brief: string;
    status: "draft" | "written";
    layout?: string;
    review?: boolean;
  }>;
  /** Scenes still showing their title card. */
  remaining: number;
}

export interface SeriesPlanResult {
  ok: boolean;
  /** Problems with the reply, with their JSON paths; nothing was saved. */
  issues: SeriesIssue[];
  /** Saved, but worth fixing (a cue word that is not in its line). */
  warnings: SeriesIssue[];
  episode?: SeriesEpisodeDetail;
  plan?: SeriesPlanView;
  /** A message to paste back to the writer when there are issues. */
  fix?: string;
}

const planFile = (id: string) => path.join(seriesEpisodeDir(id), "plan.json");

async function readPlan(id: string): Promise<Plan> {
  const file = planFile(id);
  if (!existsSync(file))
    throw new ProviderError(
      "This episode was not planned from an outline",
      404,
    );
  return planSchema.parse(JSON.parse(await fs.readFile(file, "utf8")));
}

async function writePlan(id: string, plan: Plan): Promise<void> {
  const file = planFile(id);
  await fs.writeFile(`${file}.tmp`, JSON.stringify(plan, null, 2));
  await fs.rename(`${file}.tmp`, file);
}

/** The episode a plan continues from, with the plan's own cast when it has one. */
async function planBase(plan: Pick<Plan, "from" | "cast" | "aspect" | "continuity">) {
  const loaded = await loadBase(plan.from);
  // loadBase parses a fresh copy. Set only existing counters on the new plan.
  for (const h of loaded.episode.hud) {
    const saved = plan.continuity?.counters.find((c) => c.label === h.label);
    const key = h.keys.at(-1);
    if (saved && key) key[1] = saved.value;
  }
  const base = plan.aspect
    ? { ...loaded, episode: { ...loaded.episode, aspect: plan.aspect } }
    : loaded;
  return plan.cast
    ? { ...base, series: storyFormat(base) === "chat" ? base.series : "stickman" as const, cast: plan.cast }
    : base;
}

async function loadBase(from: string): Promise<SeriesEpisode> {
  const raw = /^ep_/.test(from)
    ? (await getSeriesEpisode(from)).json
    : await readSeriesExample(from);
  const parsed = episodeSchema.safeParse(raw);
  if (!parsed.success)
    throw new ProviderError(
      `"${from}" is not a valid episode to continue from`,
      400,
    );
  const script = scriptSequel(raw);
  if (script) parsed.data.episode.scriptInput = script.scriptInput;
  return parsed.data;
}

function view(plan: Plan, episode: SeriesEpisode): SeriesPlanView {
  const outline = parseSeriesOutline(plan.outline);
  const scenes = episode.scenes
    .filter((s) => plan.scenes[s.id])
    .map((s) => ({
      id: s.id,
      slug: s.slug,
      title: plan.scenes[s.id]!.title,
      brief: plan.scenes[s.id]!.brief,
      status: plan.scenes[s.id]!.status,
      layout: plan.scenes[s.id]!.layout,
      review: plan.scenes[s.id]!.review,
    }));
  return {
    step: plan.step,
    continuity: plan.continuity,
    storyFormat: plan.storyFormat,
    speakers: isSkitEpisode(episode) || plan.storyFormat === "chat" ? episode.cast?.map((c) => c.name) : undefined,
    from: plan.from,
    outline: plan.outline,
    title: outline.title,
    seconds: plan.seconds ?? outline.seconds ?? null,
    scenes,
    remaining: scenes.filter((s) => s.status === "draft").length,
  };
}

const issuesOf = (error: z.ZodError, prefix = ""): SeriesIssue[] =>
  error.issues.slice(0, 30).map((i) => ({
    path: [prefix, ...i.path.map(String)].filter(Boolean).join("."),
    message: i.message,
  }));

/** What to paste back into the chat when a reply had problems. */
export function seriesFixRequest(issues: SeriesIssue[], what: string): string {
  return `The ${what} JSON has problems:\n${issues
    .map((i) => `- ${i.path || "(top level)"}: ${i.message}`)
    .join(
      "\n",
    )}\n\nReply with the complete corrected JSON object only, no other text.`;
}

function parseReply(
  reply: string,
): { ok: true; value: unknown } | { ok: false; issues: SeriesIssue[] } {
  const extracted = extractJson(reply);
  return extracted.ok
    ? { ok: true, value: extracted.value }
    : { ok: false, issues: [{ path: "", message: extracted.reason }] };
}

function planPrompt(plan: Plan, base: SeriesEpisode) {
  const outline = parseSeriesOutline(plan.outline);
  outline.seconds = plan.seconds ?? outline.seconds;
  const note = continuityNote(plan.continuity ?? continuityOf(base));
  if (note) outline.text += "\n\nConfirmed continuity from the previous episode. Prefer these notes over voice samples.\n" + note;
  return buildScriptPrompt({ outline, base, pace: plan.pace });
}

/** Start an episode from an outline: a skeleton episode and the plan. */
export async function startSeriesPlan(input: {
  continuity?: Continuity;
  outline: string;
  seconds?: number;
  pace?: Plan["pace"];
  from?: string;
  name?: string;
  /** Characters for a stickman episode; they replace the base episode's cast. */
  cast?: CastMember[];
  /** The frame, when not the base episode's. */
  aspect?: SeriesAspect;
}): Promise<{
  episode: SeriesEpisodeDetail;
  plan: SeriesPlanView;
  prompt: string;
}> {
  const outline = parseSeriesOutline(input.outline);
  outline.seconds = input.seconds ?? outline.seconds;
  if (!outline.text) throw new ProviderError("The outline is empty", 400);
  const cast = input.cast?.length
    ? z.array(castMemberSchema).max(6).parse(input.cast)
    : undefined;
  const from =
    input.from?.trim() || (cast ? DEFAULT_SKIT_BASE : DEFAULT_PLAN_BASE);
  const base = await planBase({
    continuity: input.continuity,
    from,
    cast,
    ...(input.aspect ? { aspect: input.aspect } : {}),
  });
  const saved = from.startsWith("ep_") ? await getSeriesEpisode(from) : undefined;
  const format = storyFormat(base);
  // A bundled example supplies a look and voices, never a previous plot.
  const freshStory = format && !saved;
  if (freshStory && format === "chat" && !cast && base.cast?.length) {
    const names = /^Cast:[ \t]*(.+)$/im.exec(outline.text)?.[1]?.split(",")
      .map((s) => s.replace(/\s*\(.*?\)\s*$/, "").trim()).filter(Boolean);
    if (names?.length && names.length <= 6 && names.every((name) => name.length <= 24)) {
      const voices = base.cast;
      base.cast = names.map((name, i) => ({
        ...voices[i % voices.length]!, name, id: "sender-" + (i + 1), notes: undefined,
      }));
    }
  }
  outline.seconds ??= saved?.continuation?.targetSeconds;
  if (!outline.seconds && scriptSequel(base) && saved) {
    const length = saved.renders.find((r) => r.videoUrl)?.durationSeconds ?? saved.stats?.estimatedSeconds;
    if (length) outline.seconds = Math.max(1, Math.round(length));
  }
  // until the script arrives: the thumbnail card, the sting and the end card
  const skeleton = episodeFromScript({
    script: {
      thumb: {
        lines: outline.title
          .toUpperCase()
          .split(/\s+/)
          .reduce<string[]>((rows, w) => {
            const last = rows[rows.length - 1];
            if (last && `${last} ${w}`.length <= 18)
              rows[rows.length - 1] = `${last} ${w}`;
            else rows.push(w.slice(0, 24));
            return rows;
          }, [])
          .slice(0, 3),
      },
      scenes: [],
    },
    outline,
    base,
  });
  const episode = await createSeriesEpisode({
    episode: skeleton,
    continuation: saved
      ? continuationForEpisode(saved, base.episode.aspect ?? "16:9", outline.seconds)
      : { targetSeconds: outline.seconds },
    name: input.name?.trim() || skeleton.episode.mark,
  });
  const plan: Plan = {
    continuity: continuitySchema.parse(input.continuity ?? (freshStory
      ? { question: "", cliffhanger: "", counters: [] } : continuityOf(base))),
    storyFormat: format,
    outline: outline.text,
    pace: input.pace,
    ...(outline.seconds ? { seconds: outline.seconds } : {}),
    from,
    ...(format === "chat" ? { cast: base.cast } : cast ? { cast } : {}),
    ...(input.aspect ? { aspect: input.aspect } : {}),
    createdAt: new Date().toISOString(),
    step: "script",
    scenes: {},
  };
  await writePlan(episode.id, plan);
  // The episode was read before plan.json existed. The first navigation
  // uses this response directly, including the tab selected on mount.
  return {
    episode: { ...episode, planned: true, planStatus: "Needs script" },
    plan: view(plan, skeleton),
    prompt: planPrompt(plan, base),
  };
}

export async function getSeriesPlan(
  id: string,
): Promise<{ plan: SeriesPlanView; scriptPrompt: string }> {
  const plan = await readPlan(id);
  const detail = await getSeriesEpisode(id);
  const episode = episodeSchema.safeParse(detail.json);
  const base = await planBase(plan);
  return {
    plan: view(plan, episode.success ? episode.data : base),
    scriptPrompt: planPrompt(plan, base),
  };
}

/** Apply the writer's script: every scene voiced, shown as a plain title card. */
export async function applySeriesScript(
  id: string,
  reply: string,
  format: "reply" | "plain" = "reply",
): Promise<SeriesPlanResult> {
  const plan = await readPlan(id);
  const base = await planBase(plan);
  const outline = parseSeriesOutline(plan.outline);
  outline.seconds = plan.seconds ?? outline.seconds;
  const manual = format === "plain" ? manualScript(reply, outline.title, base) : undefined;
  const parsed = manual ? { ok: true as const, value: manual } : parseReply(reply);
  if (!parsed.ok)
    return {
      ok: false,
      issues: parsed.issues,
      warnings: [],
      fix: seriesFixRequest(parsed.issues, "script"),
    };
  const story = storyFormat(base);
  const schema = format === "plain" ? (story ? manualStorySchema : manualScriptSchema) : scriptSchemaFor(base, outline.seconds);
  const script = schema.safeParse(parsed.value);
  if (!script.success) {
    if (manual) {
      if (story) return {
        ok: false, warnings: [], issues: [{
          path: "Script",
          message: script.error.issues[0]?.path[0] === "credit"
            ? "Keep the story credit to 60 characters."
            : "Use 1 to 30 scenes, with a blank line between scenes. Each can have up to eight lines of 600 characters each.",
        }],
      };
      const index = script.error.issues[0]?.path[1];
      return { ok: false, warnings: [], issues: [{
        path: typeof index === "number" ? "Scene " + (index + 1) : "Script",
        message: manual.scenes.length < 2 || manual.scenes.length > 30
          ? "Separate 2 to 30 scenes with blank lines."
          : "Use a headline of up to 48 characters and up to eight lines of 600 characters each.",
      }] };
    }
    const issues = issuesOf(script.error);
    return {
      ok: false,
      issues,
      warnings: [],
      fix: seriesFixRequest(issues, "script"),
    };
  }
  // a skit's lines all need a speaker from the cast
  if (isSkitEpisode(base)) {
    const issues = skitScriptIssues(script.data, base.cast ?? []);
    if (issues.length)
      return {
        ok: false,
        issues,
        warnings: [],
        fix: seriesFixRequest(issues, "script"),
      };
  }
  const episode = episodeFromScript({
    credit: "credit" in script.data && typeof script.data.credit === "string" ? script.data.credit : undefined,
    script: script.data,
    pace: plan.pace,
    outline,
    base,
  });
  const check = checkSeriesEpisode(episode);
  if (!check.ok)
    return {
      ok: false,
      issues: check.issues,
      warnings: [],
      fix: seriesFixRequest(check.issues, "script"),
    };
  const next: Plan = {
    ...plan,
    step: "visuals",
    scenes: Object.fromEntries(
      script.data.scenes.map((s, i) => [
        episode.scenes[i + scriptStart(base, outline.seconds)]!.id,
        { title: s.title, brief: s.visual, status: "draft" as const },
      ]),
    ),
  };
  await updateSeriesEpisode(id, { episode });
  await writePlan(id, next);
  return {
    ok: true,
    issues: [],
    warnings: check.warnings,
    episode: await getSeriesEpisode(id),
    plan: view(next, episode),
  };
}

/** Build placeholders, validate the entire result and save it once. */
export async function finishSeriesVisuals(id: string): Promise<SeriesPlanResult> {
  const plan = await readPlan(id);
  if (plan.step === "script") throw new ProviderError("Apply a script first.", 409);
  const saved = await getSeriesEpisode(id);
  const episode = episodeSchema.parse(saved.json);
  const raw = z.looseObject({ scenes: z.array(z.record(z.string(), z.unknown())) }).parse(saved.json);
  const statuses = { ...plan.scenes };
  const context = episode.scenes.flatMap((s) => s.lines.map((line) => line.text)).join(" ");
  for (const [index, scene] of episode.scenes.entries()) {
    const entry = statuses[scene.id];
    if (!entry || entry.status !== "draft") continue;
    const elements = scene.compose?.elements ?? [];
    const draft = elements.some((el) => el.type === "kicker" && el.label.startsWith("DRAFT · "));
    const native = elements.find((el) => el.type === "recipe" &&
      (el.recipe === "chat" || el.recipe === "story"));
    let layout = native?.type === "recipe" ? (native.recipe === "chat" ? "Chat" : "Story post") : "Custom";
    let review = false;
    // A manual replacement in Scenes is already a finished composition.
    if (draft && scene.compose) {
      const spoken = scene.lines.map((l) => l.text).join(" ");
      const recipe = suggestedVisual(entry.title, spoken, index, entry.brief, context);
      const brief = entry.brief.length > 180 ? entry.brief.slice(0, 177).trimEnd() + "…" : entry.brief;
      const keep = elements.filter((el) =>
        !(el.type === "kicker" && el.label.startsWith("DRAFT · ")) &&
        !(el.type === "text" && el.text === brief));
      const placeholder = roughCutCompose({ slug: scene.slug, title: entry.title, visual: entry.brief }, index);
      const plain = JSON.stringify(keep) === JSON.stringify([placeholder.elements[1]]);
      // Keep skit stages, cast blocking and any manually placed elements.
      let compose = { ...scene.compose, elements: keep };
      if (plain && !isSkitEpisode(episode)) {
        compose = composeSchema.parse({ ...scene.compose, elements: recipe.compose.elements });
        layout = recipe.label;
        review = recipe.review;
      }
      raw.scenes[index] = { ...raw.scenes[index], compose };
    }
    statuses[scene.id] = { ...entry, status: "written", layout, review };
  }
  const check = checkSeriesEpisode(raw);
  if (!check.ok || !check.episode) return { ok: false, issues: check.issues, warnings: check.warnings };
  const next: Plan = { ...plan, scenes: statuses, step: "done" };
  await updateSeriesEpisode(id, { episode: raw, revision: episodeRevision(saved.json) });
  await writePlan(id, next);
  return {
    ok: true, issues: [], warnings: check.warnings,
    episode: await getSeriesEpisode(id), plan: view(next, check.episode),
  };
}

/** A part of the series guide (docs/SERIES.md), from one heading to the next. */
async function guidePart(fromHeading: string, toHeading: string) {
  const doc = await fs.readFile(
    path.join(process.cwd(), "docs", "SERIES.md"),
    "utf8",
  );
  const from = doc.indexOf(fromHeading);
  const to = doc.indexOf(toHeading, from + 1);
  return from >= 0 ? doc.slice(from, to > from ? to : undefined) : doc;
}

let guideCache: string | null = null;
/** The compose part of the series guide, given to the writer with each scene. */
async function composeGuide(): Promise<string> {
  // up to the stickman part, so explainer prompts stay as they were
  guideCache ??= await guidePart("### Compose scenes", "## Stickman skits");
  return guideCache;
}

let skitGuideCache: string | null = null;
/** For a skit: the stickman part of the guide, then the compose part. */
async function skitGuide(): Promise<string> {
  skitGuideCache ??= `${await guidePart("## Stickman skits", "## Checking an episode")}\n${await composeGuide()}`;
  return skitGuideCache;
}

async function currentEpisode(id: string): Promise<SeriesEpisode> {
  const parsed = episodeSchema.safeParse((await getSeriesEpisode(id)).json);
  if (!parsed.success)
    throw new ProviderError(
      "The episode has issues; fix them on the JSON tab before writing scenes",
      409,
    );
  return parsed.data;
}

/** The prompt for one scene's visuals. */
export async function seriesScenePrompt(
  id: string,
  sceneId: string,
): Promise<{ prompt: string }> {
  const plan = await readPlan(id);
  const entry = plan.scenes[sceneId];
  if (!entry)
    throw new ProviderError(
      `${sceneId} is not one of the planned scenes${plan.step === "script" ? " (apply the script first)" : ""}`,
      404,
    );
  const episode = await currentEpisode(id);
  const scene = episode.scenes.find((s) => s.id === sceneId)!;
  const skit = isSkitEpisode(episode);
  const library = (
    await Promise.all(
      (skit ? SKIT_LIBRARY : SCENE_LIBRARY).map(async (e) => {
        const parsed = episodeSchema.safeParse(await readSeriesExample(e));
        return parsed.success ? parsed.data.scenes : [];
      }),
    )
  ).flat();
  return {
    prompt: buildScenePrompt({
      episode,
      sceneId,
      brief: entry.brief,
      examples: similarScenes(
        { slug: scene.slug, lines: scene.lines, brief: entry.brief },
        library,
      ),
      guide: skit ? await skitGuide() : await composeGuide(),
    }),
  };
}

/** Apply the writer's visuals for one scene. */
export async function applySeriesScene(
  id: string,
  sceneId: string,
  reply: string,
): Promise<SeriesPlanResult> {
  const plan = await readPlan(id);
  if (!plan.scenes[sceneId])
    throw new ProviderError(`${sceneId} is not one of the planned scenes`, 404);
  const parsed = parseReply(reply);
  if (!parsed.ok)
    return {
      ok: false,
      issues: parsed.issues,
      warnings: [],
      fix: seriesFixRequest(parsed.issues, "scene"),
    };
  const scene = sceneReplySchema.safeParse(normaliseSceneReply(parsed.value));
  if (!scene.success) {
    const issues = issuesOf(scene.error);
    return {
      ok: false,
      issues,
      warnings: [],
      fix: seriesFixRequest(issues, "scene"),
    };
  }
  const json = (await getSeriesEpisode(id)).json as {
    scenes: Array<Record<string, unknown>>;
  };
  const index = json.scenes.findIndex((s) => s.id === sceneId);
  if (index < 0) throw new ProviderError(`No scene ${sceneId}`, 404);
  const next = structuredClone(json);
  next.scenes[index] = {
    ...next.scenes[index],
    compose: scene.data.compose,
    ...(scene.data.sfx ? { sfx: scene.data.sfx } : {}),
  };
  const check = checkSeriesEpisode(next);
  const mine = (i: SeriesIssue) => i.path.startsWith(`scenes.${index}.`);
  const issues = check.issues.filter(mine);
  if (issues.length)
    return {
      ok: false,
      issues,
      warnings: [],
      fix: seriesFixRequest(issues, "scene"),
    };
  const scenes = {
    ...plan.scenes,
    [sceneId]: { ...plan.scenes[sceneId]!, status: "written" as const, layout: "Custom", review: false },
  };
  const done = Object.values(scenes).every((s) => s.status === "written");
  const nextPlan: Plan = { ...plan, scenes, step: done ? "done" : "visuals" };
  await updateSeriesEpisode(id, { episode: next });
  await writePlan(id, nextPlan);
  const warnings = check.warnings.filter(mine);
  return {
    ok: true,
    issues: [],
    warnings,
    episode: await getSeriesEpisode(id),
    plan: view(nextPlan, episodeSchema.parse(next)),
    ...(warnings.length ? { fix: seriesFixRequest(warnings, "scene") } : {}),
  };
}
