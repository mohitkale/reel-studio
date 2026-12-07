/**
 * Auto-fix layout (M8.1) and the review (M8.5), the loop the CLI, the REST
 * routes and MCP share:
 * build a draft project (word-count timing, nothing voiced), run the text check,
 * plan fixes, apply them to a copy and check again, up to three rounds. Returns
 * the fixes as field changes and a diff to show before saving; nothing is saved
 * here.
 */
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import type { SeriesAspect } from "@/series/aspect";
import { draftTimeline } from "@/series/draft";
import { ProviderError } from "@/providers/voice/types";
import {
  getSeriesEpisode,
  seriesEpisodeDir,
  updateSeriesEpisode,
} from "@/library/series-episodes";
import {
  applyFieldChanges,
  applyLayoutFixes,
  expandedSources,
  layoutDiff,
  planLayoutFixes,
  type LayoutFix,
  type LayoutSkip,
  type TextCheckResult,
  type TextIssue,
} from "@/series/layout-fix";
import { writeSeriesProject } from "@/series/project";
import { episodeSchema, type SeriesEpisode } from "@/series/schema";
import { checkSeriesProjectText } from "@/series/text-check.mjs";

export interface SceneIssues {
  scene: string;
  issues: Array<
    Pick<TextIssue, "kind" | "message" | "element" | "t"> & {
      /** The element's JSON path, when it is a plain element (not a recipe part). */
      path?: string;
    }
  >;
}

/** A frame of a scene at an issue's moment (JPEG, base64), from the review. */
export interface ReviewFrame {
  scene: string;
  t: number;
  jpeg: string;
}

export interface SeriesLayoutResult {
  /** Text issues before any fix. */
  before: SceneIssues[];
  /** Every change made, over all rounds (later rounds may change a field again). */
  fixes: LayoutFix[];
  skipped: LayoutSkip[];
  /** Issues still there after the last round. */
  after: SceneIssues[];
  rounds: number;
  /** The fixed episode (the input with `fixes` made). */
  episode: SeriesEpisode;
  diff: string;
  /** With `frames`: the frames at the first issues of each scene, before any fix. */
  frames?: ReviewFrame[];
}

const brief = (
  check: TextCheckResult,
  episode: SeriesEpisode,
  aspect: SeriesAspect,
): SceneIssues[] =>
  check.scenes
    .filter((s) => s.issues.length)
    .map((s) => {
      const index = episode.scenes.findIndex((x) => x.id === s.id);
      const sources =
        index >= 0 ? expandedSources(episode.scenes[index]!, aspect) : [];
      return {
        scene: s.id,
        issues: s.issues.map(({ kind, message, element, t }) => {
          const j = element == null ? null : sources[element];
          return {
            kind,
            message,
            element,
            t,
            ...(j != null
              ? { path: `scenes.${index}.compose.elements.${j}` }
              : {}),
          };
        }),
      };
    });

/** Build a draft project of the episode in a temp folder and run the text check on it. */
export async function checkEpisodeText(input: {
  episode: SeriesEpisode;
  episodeDir: string;
  scenes?: string[];
  aspect?: SeriesAspect;
  /** Also the review's heuristics (empty frame, still frame, text over captions). */
  review?: boolean;
  /** A JPEG of up to this many issue moments per scene. */
  frames?: number;
}): Promise<TextCheckResult> {
  const dir = mkdtempSync(path.join(os.tmpdir(), "reel-text-check-"));
  try {
    writeSeriesProject({
      episode: input.episode,
      timeline: draftTimeline(input.episode),
      episodeDir: input.episodeDir,
      dir,
      ...(input.aspect ? { aspect: input.aspect } : {}),
    });
    return (await checkSeriesProjectText(dir, {
      only: input.scenes ?? [],
      ...(input.review ? { review: true } : {}),
      ...(input.frames ? { frames: input.frames } : {}),
      launch: process.env.REEL_VERIFY_CHROME
        ? { executablePath: process.env.REEL_VERIFY_CHROME }
        : {},
    })) as TextCheckResult;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function fixSeriesLayout(input: {
  episode: SeriesEpisode;
  episodeDir: string;
  scenes?: string[];
  aspect?: SeriesAspect;
  maxRounds?: number;
  review?: boolean;
  frames?: number;
}): Promise<SeriesLayoutResult> {
  const aspect = input.aspect ?? input.episode.episode.aspect ?? "16:9";
  let episode = input.episode;
  const first = await checkEpisodeText({ ...input, aspect });
  let check: TextCheckResult = first;
  const before = brief(check, input.episode, aspect);
  const frames: ReviewFrame[] = first.scenes.flatMap((s, i) =>
    (s.frames ?? []).map((f) => ({ scene: check.scenes[i]!.id, ...f })),
  );
  const fixes: LayoutFix[] = [];
  let skipped: LayoutSkip[] = [];
  let rounds = 0;
  while (rounds < (input.maxRounds ?? 3)) {
    const plan = planLayoutFixes(episode, check, aspect);
    skipped = plan.skipped;
    if (!plan.fixes.length) break;
    rounds += 1;
    episode = applyLayoutFixes(episode, plan.fixes);
    fixes.push(...plan.fixes);
    // check again only the scenes that changed
    const touched = [...new Set(plan.fixes.map((f) => f.scene))];
    const again = await checkEpisodeText({
      episode,
      episodeDir: input.episodeDir,
      scenes: touched,
      aspect,
      ...(input.review ? { review: true } : {}),
    });
    check = {
      ...check,
      scenes: [
        ...check.scenes.filter((s) => !touched.includes(s.id)),
        ...again.scenes,
      ],
    };
  }
  // the diff shows each field once: from the original value to the last one
  const merged = new Map<string, LayoutFix>();
  for (const f of fixes) {
    const had = merged.get(f.path);
    if (!had) {
      merged.set(f.path, { ...f, changes: [...f.changes] });
      continue;
    }
    for (const c of f.changes) {
      const same = had.changes.find((x) => x.path === c.path);
      if (same) same.to = c.to;
      else had.changes.push(c);
    }
    had.reason = `${had.reason}; then ${f.reason}`;
  }
  const order = (id: string) =>
    input.episode.scenes.findIndex((s) => s.id === id);
  return {
    before,
    fixes,
    skipped,
    after: brief(check, episode, aspect).sort(
      (a, b) => order(a.scene) - order(b.scene),
    ),
    rounds,
    episode,
    diff: layoutDiff(input.episode, [...merged.values()]),
    ...(frames.length ? { frames } : {}),
  };
}

export interface SeriesLayoutView extends Omit<SeriesLayoutResult, "episode"> {
  /** The episode JSON with the fixes made (only the changed fields differ). */
  json: unknown;
  /** True when the fixed JSON was saved. */
  applied: boolean;
}

/**
 * Auto-fix a saved episode's layout (or a draft of it). Nothing is saved
 * unless `apply`; the diff shows what would change.
 */
export async function fixSavedSeriesLayout(
  id: string,
  input: {
    episode?: unknown;
    scenes?: string[];
    aspect?: SeriesAspect;
    apply?: boolean;
    review?: boolean;
    frames?: number;
  } = {},
): Promise<SeriesLayoutView> {
  const raw = input.episode ?? (await getSeriesEpisode(id)).json;
  const parsed = episodeSchema.safeParse(raw);
  if (!parsed.success)
    throw new ProviderError(
      `The episode has issues; fix them first: ${parsed.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`,
      422,
    );
  const { episode: _fixed, ...result } = await fixSeriesLayout({
    episode: parsed.data,
    episodeDir: seriesEpisodeDir(id),
    ...(input.scenes?.length ? { scenes: input.scenes } : {}),
    ...(input.aspect ? { aspect: input.aspect } : {}),
    ...(input.review ? { review: true } : {}),
    ...(input.frames ? { frames: input.frames } : {}),
  });
  void _fixed;
  const json = applyFieldChanges(raw, result.fixes);
  const applied = Boolean(input.apply && result.fixes.length);
  if (applied) await updateSeriesEpisode(id, { episode: json });
  return { ...result, json, applied };
}

/**
 * The review (M8.5): the text check plus its heuristics (nothing on screen for
 * a second, nothing moving for more than 2 s, text over the captions) on a
 * draft build, with a frame at the first issues of each scene and the fixes
 * it can make (moves off the captions, a pulse in a still stretch, the layout
 * fixes). Saved only with `apply`.
 */
export function reviewSavedSeriesEpisode(
  id: string,
  input: {
    episode?: unknown;
    scenes?: string[];
    aspect?: SeriesAspect;
    apply?: boolean;
    /** Frames per scene (0 for none); default 1. */
    frames?: number;
  } = {},
): Promise<SeriesLayoutView> {
  return fixSavedSeriesLayout(id, {
    ...input,
    review: true,
    frames: input.frames ?? 1,
  });
}
