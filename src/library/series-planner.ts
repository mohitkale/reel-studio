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

import { extractJson } from "@/lib/paste-storyboard";
import { ProviderError } from "@/providers/voice/types";
import { parseSeriesOutline } from "@/series/outline";
import {
  buildScenePrompt,
  buildScriptPrompt,
  episodeFromScript,
  normaliseSceneReply,
  sceneReplySchema,
  seriesScriptSchema,
  similarScenes,
} from "@/series/plan";
import { episodeSchema, type SeriesEpisode } from "@/series/schema";
import {
  checkSeriesEpisode,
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
/** Finished episodes whose scenes teach the look (the examples in scene prompts). */
const SCENE_LIBRARY = ["glimpse-s1e01", "glimpse-s1e02", "glimpse-s1e03"];

const planSchema = z.object({
  outline: z.string(),
  /** An episode id or a bundled example id. */
  from: z.string(),
  createdAt: z.string(),
  step: z.enum(["script", "visuals", "done"]),
  scenes: z
    .record(
      z.string(),
      z.object({
        title: z.string(),
        brief: z.string(),
        status: z.enum(["draft", "written"]),
      }),
    )
    .default({}),
});
type Plan = z.infer<typeof planSchema>;

export interface SeriesPlanView {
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
    }));
  return {
    step: plan.step,
    from: plan.from,
    outline: plan.outline,
    title: outline.title,
    seconds: outline.seconds ?? null,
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

/** Start an episode from an outline: a skeleton episode and the plan. */
export async function startSeriesPlan(input: {
  outline: string;
  from?: string;
  name?: string;
}): Promise<{
  episode: SeriesEpisodeDetail;
  plan: SeriesPlanView;
  prompt: string;
}> {
  const outline = parseSeriesOutline(input.outline);
  if (!outline.text) throw new ProviderError("The outline is empty", 400);
  const from = input.from?.trim() || DEFAULT_PLAN_BASE;
  const base = await loadBase(from);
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
    name: input.name?.trim() || skeleton.episode.mark,
  });
  const plan: Plan = {
    outline: outline.text,
    from,
    createdAt: new Date().toISOString(),
    step: "script",
    scenes: {},
  };
  await writePlan(episode.id, plan);
  return {
    episode,
    plan: view(plan, skeleton),
    prompt: buildScriptPrompt({ outline, base }),
  };
}

export async function getSeriesPlan(
  id: string,
): Promise<{ plan: SeriesPlanView; scriptPrompt: string }> {
  const plan = await readPlan(id);
  const detail = await getSeriesEpisode(id);
  const episode = episodeSchema.safeParse(detail.json);
  const base = await loadBase(plan.from);
  return {
    plan: view(plan, episode.success ? episode.data : base),
    scriptPrompt: buildScriptPrompt({
      outline: parseSeriesOutline(plan.outline),
      base,
    }),
  };
}

/** Apply the writer's script: every scene voiced, shown as a plain title card. */
export async function applySeriesScript(
  id: string,
  reply: string,
): Promise<SeriesPlanResult> {
  const plan = await readPlan(id);
  const parsed = parseReply(reply);
  if (!parsed.ok)
    return {
      ok: false,
      issues: parsed.issues,
      warnings: [],
      fix: seriesFixRequest(parsed.issues, "script"),
    };
  const script = seriesScriptSchema.safeParse(parsed.value);
  if (!script.success) {
    const issues = issuesOf(script.error);
    return {
      ok: false,
      issues,
      warnings: [],
      fix: seriesFixRequest(issues, "script"),
    };
  }
  const base = await loadBase(plan.from);
  const episode = episodeFromScript({
    script: script.data,
    outline: parseSeriesOutline(plan.outline),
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
        episode.scenes[i + 2]!.id,
        { title: s.title, brief: s.visual, status: "draft" as const },
      ]),
    ),
  };
  const saved = await updateSeriesEpisode(id, { episode });
  await writePlan(id, next);
  return {
    ok: true,
    issues: [],
    warnings: check.warnings,
    episode: saved,
    plan: view(next, episode),
  };
}

let guideCache: string | null = null;
/** The compose part of the series guide, given to the writer with each scene. */
async function composeGuide(): Promise<string> {
  if (guideCache) return guideCache;
  const doc = await fs.readFile(
    path.join(process.cwd(), "docs", "SERIES.md"),
    "utf8",
  );
  const from = doc.indexOf("### Compose scenes");
  const to = doc.indexOf("## Checking an episode");
  guideCache = from >= 0 ? doc.slice(from, to > from ? to : undefined) : doc;
  return guideCache;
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
  const library = (
    await Promise.all(
      SCENE_LIBRARY.map(async (e) => {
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
      guide: await composeGuide(),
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
    [sceneId]: { ...plan.scenes[sceneId]!, status: "written" as const },
  };
  const done = Object.values(scenes).every((s) => s.status === "written");
  const nextPlan: Plan = { ...plan, scenes, step: done ? "done" : "visuals" };
  const saved = await updateSeriesEpisode(id, { episode: next });
  await writePlan(id, nextPlan);
  const warnings = check.warnings.filter(mine);
  return {
    ok: true,
    issues: [],
    warnings,
    episode: saved,
    plan: view(nextPlan, episodeSchema.parse(next)),
    ...(warnings.length ? { fix: seriesFixRequest(warnings, "scene") } : {}),
  };
}
