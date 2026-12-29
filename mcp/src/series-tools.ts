import { hookRequest } from "@/series/hook-request";
import { recipeQuery } from "@/series/recipe-query";
import { inspectPromo } from "@/series/promo-media";
import {
  performanceRequest,
  reactionQuery,
} from "@/series/performance-request";
/**
 * Series episodes over MCP: write one episode JSON, save it, check it, render
 * it on the local worker and review the result. Everything goes through the
 * studio's /api/series-episodes routes, so the dashboard shows the same
 * episodes and renders.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  compileRequestSchema,
  directionActionSchema,
} from "@/series/compile-request";
import { artQuerySchema } from "@/series/art";
import { starterQuery } from "@/series/channel-starters";
import { discoverySchema } from "@/series/discovery";
import { SERIES_FORMATS } from "@/series/catalog";
import { cinematicDirection } from "@/series/cinematic-schema";
import { cinematicGuide } from "./authoring.js";
import { geoPacks } from "@/series/geo-packs";
import type { geographyPlan } from "@/series/geo-plan";
import { seriesFormsFor } from "@/series/forms";
import { SERIES_ASPECTS } from "@/series/aspect";
import { SERIES_PLATFORMS } from "@/series/platforms";
import { anchorSchema, RECIPE_NAMES } from "@/series/compose/schema";
import { castMemberSchema, episodeSchema } from "@/series/schema";
import { recipeCatalog } from "@/series/plan";
import { seriesHelpCatalog } from "@/series/help";
import { skitVocabulary } from "@/series/skit-plan";
import {
  absoluteUrl,
  apiDelete,
  apiGet,
  apiGetBinary,
  apiPost,
  apiPut,
  encode,
} from "./client.js";

type ToolContent =
  | { type: "audio"; data: string; mimeType: string }
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string };
type ToolResult = { content: ToolContent[]; isError?: boolean };

const root = path.resolve(import.meta.dirname, "..", "..");
const read = (...parts: string[]) =>
  readFileSync(path.join(root, ...parts), "utf8");

const json = (data: unknown, image?: ToolContent): ToolResult => ({
  content: [
    { type: "text", text: JSON.stringify(data, null, 1) },
    ...(image ? [image] : []),
  ],
});

function guard<A>(fn: (args: A) => Promise<ToolResult>) {
  return async (args: A): Promise<ToolResult> => {
    try {
      return await fn(args);
    } catch (e) {
      return {
        isError: true,
        content: [
          { type: "text", text: e instanceof Error ? e.message : String(e) },
        ],
      };
    }
  };
}

const episodeId = z
  .string()
  .regex(/^ep_[a-z0-9]{10}$/, 'An episode id looks like "ep_1a2b3c4d5e"');
const quality = z.enum(["check", "preview", "draft", "standard", "high"]);

interface RenderView {
  jobId: string;
  state: string;
  stage: string | null;
  percent: number;
  error: string | null;
  videoUrl: string | null;
  thumbnailUrl: string | null;
  contactSheetUrl: string | null;
  durationSeconds: number | null;
  seconds: number | null;
  etaSeconds?: number | null;
  platform?: string | null;
  exports?: Array<{
    platform: string;
    name: string;
    videoUrl: string;
    thumbs: Array<{ name: string; label: string; url: string }>;
  }>;
}

interface EpisodeDetail {
  id: string;
  name: string;
  ok: boolean;
  issues: Array<{ path: string; message: string }>;
  stats?: unknown;
  coverUrl: string | null;
  json: unknown;
  renders: RenderView[];
}

/** Links become absolute so the agent can hand them to the person. */
function renderSummary(r: RenderView) {
  const link = (u: string | null) => (u ? absoluteUrl(u) : null);
  return {
    jobId: r.jobId,
    state: r.state,
    ...(r.state === "awaiting_approval"
      ? {
          next: "Approve the job in Studio Renders, then poll by jobId.",
          approval: absoluteUrl("/renders"),
        }
      : {}),
    stage: r.stage,
    percent: r.percent,
    ...(r.etaSeconds != null ? { secondsLeft: r.etaSeconds } : {}),
    error: r.error,
    video: link(r.videoUrl),
    thumbnail: link(r.thumbnailUrl),
    contactSheet: link(r.contactSheetUrl),
    durationSeconds: r.durationSeconds,
    renderSeconds: r.seconds,
    ...(r.platform ? { platform: r.platform } : {}),
    ...(r.exports?.length
      ? {
          exports: r.exports.map((e) => ({
            platform: e.platform,
            video: absoluteUrl(e.videoUrl),
            thumbs: Object.fromEntries(
              e.thumbs.map((t) => [t.name, absoluteUrl(t.url)]),
            ),
          })),
        }
      : {}),
  };
}

function summary(e: EpisodeDetail, withJson = false) {
  return {
    id: e.id,
    name: e.name,
    editor: absoluteUrl(`/series/${e.id}`),
    ok: e.ok,
    issues: e.issues,
    stats: e.stats,
    cover: e.coverUrl ? absoluteUrl(e.coverUrl) : null,
    renders: e.renders.slice(0, 5).map(renderSummary),
    ...(withJson ? { episode: e.json } : {}),
  };
}

/** The contact sheet (one frame per scene) as an image, for reviewing a render. */
async function sheet(r: RenderView): Promise<ToolContent | undefined> {
  if (!r.contactSheetUrl) return undefined;
  const bytes = await apiGetBinary(r.contactSheetUrl);
  if (!bytes || bytes.length > 1_500_000) return undefined;
  return {
    type: "image",
    data: bytes.toString("base64"),
    mimeType: "image/jpeg",
  };
}

const TERMINAL = [
  "awaiting_approval",
  "succeeded",
  "failed",
  "canceled",
  "missing",
];

interface PlanView {
  step: "script" | "visuals" | "done";
  title: string;
  scenes: Array<{ id: string; slug: string; title: string; status: string }>;
  remaining: number;
}
interface PlanResult {
  ok: boolean;
  issues: unknown[];
  warnings: unknown[];
  fix?: string;
  plan?: PlanView;
  episode?: EpisodeDetail;
}

interface PreviewView {
  ok: boolean;
  issues: unknown[];
  busy: boolean;
  scenes: Array<{
    id: string;
    slug: string;
    state: string;
    dur: number;
    error?: string;
  }>;
}

interface PreviewFrames {
  scene: string;
  timing: "voiced" | "draft";
  dur: number;
  frames: Array<{ t: number; label: string; jpeg: string }>;
}

/** What to do next with a plan, in one line for the agent. */
function nextStep(id: string, plan: PlanView | undefined): string {
  if (!plan) return "";
  if (plan.step === "script")
    return `Write the script JSON from the prompt, then call plan_series_episode with id "${id}" and script.`;
  const draft = plan.scenes.find((s) => s.status === "draft");
  return draft
    ? `${plan.remaining} scene(s) still show a title card. Next: plan_series_episode with id "${id}" and sceneId "${draft.id}" to get its prompt, then again with reply.`
    : `Every scene is written. Render it with render_series_episode (quality "preview" first).`;
}

const stringify = (v: unknown) =>
  typeof v === "string" ? v : JSON.stringify(v);

const GEO_INSTRUCTIONS =
  "For Geo Stories, call list_series_formats with format and gallery index 0, 1 or 2. " +
  geoPacks
    .map(
      ({ id, examples }) =>
        `For ${id} the examples are ${examples.map((e) => e.id).join(", ")}.`,
    )
    .join(" ") +
  " Adapt only the returned storyboard. Use staging.map with bundled places or [longitude, latitude], or keep dated-history in staging.compose for historical comparisons. Resolve ambiguity with an offered place ID. Keep pack.evidence and dated references current, label illustrations and never invent missing data. Check geography with create_series_episode using storyboard, dryRun:true and brief:true.";

export const SERIES_INSTRUCTIONS =
  "Write only compact Storyboard v1 JSON. Call list_series_formats with starter set to all, then a category id for sampleJson. For any pack use list_options with workflow series and format to get compact JSON. Use list_options with field staging.shot for cinematic direction. Adapt the sample and call create_series_episode with storyboard and dryRun:true. Keep stable scene keys and locked cuts. Save approved work with requestKey, review_series_episode with production, check readiness and reconnect with the same jobId. " +
  GEO_INSTRUCTIONS +
  " " +
  "To make a quiz, countdown, fact or chat story from plain fields in one call, use create_series_episode with form and fields (many at once from a sheet: batch_series_episodes) (list_series_formats shows each form's columns); with a topic it plans any format. " +
  "To see what the series engine makes, call list_series_formats (or read reel://series/formats): each format has examples to start from in one call (save_series_episode with example) and an MCP prompt that writes a new one. " +
  "For existing expanded episodes, see reel://series/guide, reel://series/schema and reel://series/example. Use save_series_episode to import one, then render_series_episode with the returned id. Call it again with the jobId to review its contact sheet. " +
  "From an outline, use plan_series_episode: it writes the episode in steps (the script, then each scene's visuals). " +
  "For a stickman skit (a cast of stickmen talking, each in their own voice), give plan_series_episode a cast (or from: stickman-pilot); reel://series/stickman-example is a finished one. " +
  "To look at a scene before rendering, use preview_series_episode with sceneId: frames in seconds, voiced in the background; fix_series_layout finds text that overflows or collides and returns the fixes as a diff (apply=true saves them); review_series_episode adds empty and still frames and text over the captions, with frames to look at (plan_series_episode review=true runs it after each scene). " +
  `A compose element { type: "recipe", recipe: ... } lays out a whole scene from fields. The series-recipes prompt lists all ${RECIPE_NAMES.length} recipes. ` +
  'For Shorts or Reels, set episode.aspect to "9:16" (or "1:1"): recipes lay out for that frame, other scenes are reframed; render_series_episode with aspect makes a vertical cut of a 16:9 episode, and with platform (youtube, shorts, reels, tiktok, linkedin) renders and encodes it for that platform with its thumbnails. ' +
  "To put a brand kit on an episode (colours, font, logo, handle, stings), use brand_series_episode; for a translated copy, translate_series_episode; to change some scenes in place, revise_series_episode.";

/** Keep the verified beat plan small even when an episode carries its source,
 * reference frames and neighboring camera paths. */
function cinematicSummary(scenes: unknown[]) {
  const rendered = z.object({
    id: z.string(),
    compose: z.object({ elements: z.array(z.unknown()) }),
  });
  const directed = z.object({
    type: z.literal("cinematic"),
    direction: cinematicDirection,
  });
  const shots = scenes.flatMap((scene) => {
    const parsed = rendered.safeParse(scene).data;
    if (!parsed) return [];
    return parsed.compose.elements.flatMap((element) => {
      const d = directed.safeParse(element).data?.direction;
      if (!d) return [];
      const { shot, startBeat, bpm } = d;
      return [
        {
          sceneId: parsed.id,
          subject: shot.subject,
          environment: shot.environment,
          movement: shot.camera.movement,
          transition: shot.transition,
          cue: shot.cue,
          beats: shot.beats,
          startBeat,
          startSeconds: +((startBeat * 60) / bpm).toFixed(3),
        },
      ];
    });
  });
  return shots.length ? { cinematic: shots } : {};
}

const renderPath = (id: string, jobId?: string) =>
  `/api/series-episodes/${encode(id)}/renders${jobId ? `/${encode(jobId)}` : ""}`;

interface FormatView {
  id: string;
  name: string;
  description: string;
  family: string;
  aspects: string[];
  minutes: number;
  prompt: string;
  fields: Array<{ key: string; label: string; required?: boolean }>;
  uses: string[];
  examples: Array<{
    id: string;
    name: string;
    scenes: number;
    thumbUrl: string | null;
  }>;
}

interface ReviewView {
  before: unknown[];
  after: unknown[];
  fixes: unknown[];
  skipped: unknown[];
  rounds: number;
  diff: string;
  applied: boolean;
  frames?: Array<{ scene: string; t: number; jpeg: string }>;
}

export function registerSeriesTools(server: McpServer): void {
  server.registerTool(
    "series_cast",
    {
      description:
        "List, save or remove reusable Stickman characters and their complete voice settings. Pass saved ids as castFrom when planning.",
      inputSchema: {
        save: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            "Cast JSON: id, name and optional style, voice, appearance or rig.",
          ),
        remove: z.string().min(1).max(24).optional(),
      },
    },
    guard(async ({ save, remove }) => {
      if (save)
        return json(
          await apiPost("/api/series-cast", castMemberSchema.parse(save)),
        );
      if (remove)
        return json(await apiDelete(`/api/series-cast/${encode(remove)}`));
      return json((await apiGet<{ cast: unknown[] }>("/api/series-cast")).cast);
    }),
  );

  server.registerTool(
    "list_series_formats",
    {
      description:
        'Use starter alone ("all" or id). Page packs with limit and offset. Choose format with schema, sampleOnly or gallery 0–2. Use graphics for art.',
      inputSchema: z.strictObject({
        ...discoverySchema.shape,
        promo: z.literal(true).optional(),
        recipes: z.record(z.string(), z.unknown()).optional(),
        reactions: z.record(z.string(), z.unknown()).optional(),
        starter: starterQuery.optional(),
        gallery: z.number().int().min(0).max(2).optional(),
        graphics: artQuerySchema.optional(),
      }),
    },
    guard(async (query) => {
      if (query.recipes) {
        if (Object.keys(query).length !== 1)
          throw Error("Supply recipes alone.");
        const params = new URLSearchParams({ recipes: "true" });
        for (const [k, v] of Object.entries(recipeQuery.parse(query.recipes)))
          params.set(k, String(v));
        return json(await apiGet("/api/series-formats?" + params));
      }
      if (query.promo) {
        if (Object.keys(query).length !== 1) throw Error("Supply promo alone.");
        return json(await apiGet("/api/series-formats?promo=true"));
      }
      if (query.reactions) {
        if (Object.keys(query).length !== 1)
          throw Error("Supply reactions alone.");
        const params = new URLSearchParams({ reactions: "true" });
        for (const [k, v] of Object.entries(
          reactionQuery.parse(query.reactions),
        ))
          params.set(k, String(v));
        return json(await apiGet("/api/series-formats?" + params));
      }
      if (query.starter !== undefined) {
        if (Object.keys(query).length !== 1)
          throw new Error("Supply one starter without other filters.");
        return json(
          await apiGet("/api/series-formats?starter=" + encode(query.starter)),
        );
      }
      if (query.gallery !== undefined)
        return json(
          await apiGet(
            "/api/series-formats?" +
              new URLSearchParams({
                format: query.format ?? "",
                gallery: String(query.gallery),
              }),
          ),
        );
      if (query.graphics) {
        const params = new URLSearchParams({
          graphics: "true",
          ...query.graphics,
        });
        return json(await apiGet("/api/series-formats?" + params));
      }
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query))
        if (value !== undefined)
          params.set(
            key,
            Array.isArray(value) ? value.join(",") : String(value),
          );
      if (
        query.limit !== undefined ||
        query.offset !== undefined ||
        query.sampleOnly
      )
        return json(await apiGet("/api/series-formats?" + params));
      const r = await apiGet<{ formats: FormatView[] }>(
        "/api/series-formats" + (params.size ? "?" + params : ""),
      );
      return json(
        r.formats.map((f) => ({
          ...f,
          examples: f.examples.map((e) => ({
            id: e.id,
            name: e.name,
            scenes: e.scenes,
            thumbnail: e.thumbUrl ? absoluteUrl(e.thumbUrl) : null,
          })),
          // forms build an episode from fields at once (create_series_episode { form, fields })
          forms: seriesFormsFor(f.id).map((form) => ({
            id: form.id,
            name: form.name,
            description: form.description,
            // numbered columns repeat (q1..q5, item1..item10): the first group shows the pattern
            columns: form.columns
              .filter((c) => !/^(q|item|why|icon)([2-9]|1\d)/.test(c.key))
              .map(({ key, label, required, help }) => ({
                key,
                label,
                ...(required ? { required } : {}),
                ...(help ? { help } : {}),
              })),
          })),
        })),
      );
    }),
  );

  server.registerTool(
    "create_series_episode",
    {
      description:
        "Storyboard v1 accepts dryRun, requestKey and revision. brief keeps maps and shots. Send hook or performance separately. Topics and forms save immediately.",
      inputSchema: {
        // A temporary override belongs to the starter form, outside Storyboard v1.
        ...compileRequestSchema.omit({ starterDefaults: true }).partial().shape,
        brief: z.boolean().optional(),
        cut: z.record(z.string(), z.unknown()).optional(),
        channel: z.record(z.string(), z.unknown()).optional(),
        hook: z.record(z.string(), z.unknown()).optional(),
        growth: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            'Local creator actions. Use {action:"sitePromo",url,permission:true,format:"9:16"} for an authorized public website capture and reviewable storyboard (no render). Use {action:"marketingStarter"} for an editable promo, {action:"marketing",storyboard,day,platform} for a campaign cut and social copy, {action:"highlights",recordingId,storyboard} to preview clips, or {action:"schema"} for the contract.',
          ),
        promoFile: z.string().optional(),
        performance: z.record(z.string(), z.unknown()).optional(),
        direction: z.record(z.string(), z.unknown()).optional(),
        character: z
          .discriminatedUnion("action", [
            z.strictObject({
              action: z.literal("import"),
              source: z.record(z.string(), z.unknown()),
            }),
            z.strictObject({
              action: z.literal("inspect"),
              bundle: z.record(z.string(), z.unknown()),
            }),
          ])
          .optional(),
        validateArtPack: z.record(z.string(), z.unknown()).optional(),
        topic: z.string().min(1).max(4000).optional(),
        format: z.string().min(1).max(40).optional(),
        form: z.enum(["quiz", "countdown", "fact", "chat"]).optional(),
        fields: z.record(z.string().max(60), z.string().max(8000)).optional(),
        minutes: z.number().positive().max(60).optional(),
        aspect: z.enum(SERIES_ASPECTS).optional(),
        title: z.string().min(1).max(120).optional(),
        cast: z.string().min(1).max(400).optional(),
        render: quality.optional(),
        platform: z.enum(SERIES_PLATFORMS).optional(),
      },
    },
    guard(async (input) => {
      if (input.storyboard) {
        const { brief, ...body } = input;
        const result = await apiPost<{
          id?: string;
          revision?: string;
          duration: number;
          diff: unknown[];
          warnings: string[];
          animationReview?: {
            scene: string;
            rule: string;
            path: string;
            suggestion?: string;
          }[];
          storyChoices?: { scene: string; story?: string; reason: string }[];
          geography?: ReturnType<typeof geographyPlan>;
          episode: { scenes: unknown[] };
        }>("/api/series-episodes/start", compileRequestSchema.parse(body));
        const pack = input.storyboard.pack;
        const website = pack && typeof pack === "object" && "sitePromo" in pack;
        return json(
          brief || website
            ? {
                id: result.id,
                revision: result.revision,
                duration: result.duration,
                scenes: result.episode.scenes.length,
                changed: result.diff.length,
                warnings: result.warnings.slice(0, 5),
                ...(result.animationReview
                  ? {
                      animationReview: result.animationReview.slice(0, 8),
                      animationFindingCount: result.animationReview.length,
                    }
                  : {}),
                ...(result.storyChoices
                  ? { storyChoices: result.storyChoices }
                  : {}),
                ...(result.geography ? { geography: result.geography } : {}),
                ...cinematicSummary(result.episode.scenes),
              }
            : result,
        );
      }
      // Some actions forward only a nested payload. Never drop a preview or retry guard.
      if (input.dryRun !== undefined || input.requestKey !== undefined)
        throw new Error(
          "dryRun and requestKey require a storyboard. No changes were made.",
        );
      if (input.growth)
        return json(await apiPost("/api/series-episodes/start", input));
      if (input.promoFile !== undefined)
        return json(
          await apiPost(
            "/api/series-episodes/start",
            inspectPromo.parse(input),
          ),
        );
      if (input.hook)
        return json(
          await apiPost("/api/series-episodes/start", hookRequest.parse(input)),
        );
      if (input.performance)
        return json(
          await apiPost(
            "/api/series-episodes/start",
            performanceRequest.parse(input),
          ),
        );
      if (input.cut)
        return json(
          await apiPost("/api/series-episodes/start", { cut: input.cut }),
        );
      if (input.channel)
        return json(
          await apiPost("/api/series-episodes/start", {
            channel: input.channel,
          }),
        );
      if (input.character)
        return json(
          await apiPost("/api/series-episodes/start", {
            character: input.character,
          }),
        );
      if (input.validateArtPack)
        return json(
          await apiPost("/api/series-episodes/start", {
            validateArtPack: input.validateArtPack,
          }),
        );
      if (input.direction) {
        const r = await apiPost<{
          choices?: Array<{ jpeg: string; variant: number; shot: unknown }>;
          revision: string;
        }>("/api/series-episodes/start", directionActionSchema.parse(input));
        if (!r.choices) return json(r);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                revision: r.revision,
                choices: r.choices.map((c) => ({
                  variant: c.variant,
                  shot: c.shot,
                })),
              }),
            },
            ...r.choices.map((c) => ({
              type: "image" as const,
              mimeType: "image/jpeg",
              data: c.jpeg,
            })),
          ],
        };
      }
      const r = await apiPost<{
        render?: RenderView;
        renderError?: string;
        mode: "built" | "planned" | "example";
        format: string;
        suggested: boolean;
        aspect: string;
        episode: EpisodeDetail;
        prompt?: string;
        next: string;
      }>("/api/series-episodes/start", input);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              mode: r.mode,
              format: r.format,
              ...(r.suggested ? { formatPickedFromTopic: true } : {}),
              aspect: r.aspect,
              ...summary(r.episode, false),
              ...(r.render ? { jobId: r.render.jobId } : {}),
              ...(r.renderError ? { renderError: r.renderError } : {}),
              next:
                r.mode === "planned"
                  ? `Write the script JSON from the prompt below, then call plan_series_episode with id "${r.episode.id}" and script.`
                  : r.render
                    ? `Rendering: call render_series_episode { jobId: "${r.render.jobId}" } (wait=true to block) for progress, then the video and its frames.`
                    : r.next,
            }),
          },
          ...(r.prompt ? [{ type: "text" as const, text: r.prompt }] : []),
        ],
      };
    }),
  );

  server.registerTool(
    "batch_series_episodes",
    {
      description:
        "Compile a season with check, run, status, cancel or resume. For form batches, give a sheet or rows. check=true previews errors. Valid rows create episodes; render optionally queues jobs.",
      inputSchema: {
        season: z.record(z.string(), z.unknown()).optional(),
        form: z.enum(["quiz", "countdown", "fact", "chat"]).optional(),
        sheet: z.string().min(1).max(400_000).optional(),
        rows: z
          .array(z.record(z.string().max(60), z.string().max(8000)))
          .min(1)
          .max(50)
          .optional(),
        aspect: z.enum(SERIES_ASPECTS).optional(),
        render: quality.optional(),
        check: z.boolean().optional(),
      },
    },
    guard(async (input) => {
      if (input.season)
        return json(
          await apiPost("/api/series-episodes/batch", { season: input.season }),
        );
      if (!input.form)
        throw new Error("Choose a form or supply a season action.");
      if (input.sheet === undefined && input.rows === undefined)
        throw new Error("Give the sheet (CSV or TSV) or the rows.");
      const r = await apiPost<{
        checked: boolean;
        created: number;
        queued: number;
        unknownColumns: string[];
        rows: Array<{
          row: number;
          title: string;
          ok: boolean;
          issues: Array<{ column: string; message: string }>;
          id?: string;
          jobId?: string;
          renderError?: string;
        }>;
      }>("/api/series-episodes/batch", input);
      return json({
        checked: r.checked,
        created: r.created,
        queued: r.queued,
        ...(r.unknownColumns.length
          ? { unknownColumns: r.unknownColumns }
          : {}),
        rows: r.rows.map((row) => ({
          ...row,
          ...(row.id ? { editor: absoluteUrl(`/series/${row.id}`) } : {}),
        })),
        next: r.checked
          ? "Fix the rows with issues, then call again without check to make them."
          : r.queued
            ? "Follow each render with render_series_episode { id, jobId }."
            : "Preview or render each with its id.",
      });
    }),
  );

  server.registerTool(
    "brand_series_episode",
    {
      description:
        "Apply kitId to an episode for colours, font, logo, handle and audio stings. Omit kitId to list kits and current branding. Pass null to restore the series look.",
      inputSchema: {
        id: episodeId,
        kitId: z.string().min(1).max(60).nullable().optional(),
      },
    },
    guard(async ({ id, kitId }) => {
      if (kitId === undefined) {
        const [kits, detail] = await Promise.all([
          apiGet<
            Array<{
              id: string;
              name: string;
              isDefault: boolean;
              handle: string | null;
            }>
          >("/api/brandkits"),
          apiGet<{ episode: { json: { brand?: unknown } | null } }>(
            `/api/series-episodes/${encode(id)}`,
          ),
        ]);
        return json({
          brand: detail.episode.json?.brand ?? null,
          kits: kits.map((k) => ({
            id: k.id,
            name: k.name,
            isDefault: k.isDefault,
            handle: k.handle,
          })),
          next: "Call again with kitId to put one on the episode.",
        });
      }
      const r = await apiPost<{
        id: string;
        ok: boolean;
        issues: unknown[];
        brand: unknown;
      }>(`/api/series-episodes/${encode(id)}/brand`, { kitId });
      return json({
        id: r.id,
        ok: r.ok,
        issues: r.issues,
        brand: r.brand,
        editor: absoluteUrl(`/series/${r.id}`),
        next: "Preview a scene or render the episode to see it.",
      });
    }),
  );

  server.registerTool(
    "translate_series_episode",
    {
      description:
        "Get ordered lines and on-screen text with id and language. Submit translated lines and screen, or select an AI provider. Creates a copy, preserves compatible cloud voices and reports converted word cues. Local Series phonemes are English.",
      inputSchema: {
        id: episodeId,
        language: z.string().min(2).max(40),
        lines: z
          .array(
            z.union([
              z.string().min(1).max(600),
              z.object({
                text: z.string().min(1).max(600),
                say: z.string().min(1).max(600).optional(),
              }),
            ]),
          )
          .max(2000)
          .optional(),
        screen: z.record(z.string().max(200), z.string().max(600)).optional(),
        voiceId: z.string().min(1).max(40).optional(),
        providerId: z.string().min(1).max(40).optional(),
        name: z.string().max(120).optional(),
      },
    },
    guard(async ({ id, language, ...rest }) => {
      const path = `/api/series-episodes/${encode(id)}/language`;
      if (!rest.lines && !rest.providerId) {
        const src = await apiGet<{
          voiceId: string | null;
          lines: Array<{ scene: string; text: string; say?: string }>;
          screen: Array<{ path: string; text: string }>;
        }>(`${path}?language=${encodeURIComponent(language)}`);
        return json({
          language,
          voiceId: src.voiceId,
          lines: src.lines.map((l) => l.text),
          screen: Object.fromEntries(src.screen.map((s) => [s.path, s.text])),
          next: "Translate lines (same order and count) and screen (same keys), then call again with them.",
        });
      }
      const r = await apiPost<{
        episode: EpisodeDetail;
        voiceId: string | null;
        cues: number;
      }>(path, { language, ...rest });
      return json({
        ...summary(r.episode),
        warnings: (r.episode as { warnings?: unknown[] }).warnings ?? [],
        voiceId: r.voiceId,
        wordCuesMovedToLines: r.cues,
        next: "Preview or render the new episode with its id.",
      });
    }),
  );

  server.registerTool(
    "revise_series_episode",
    {
      description:
        "Get a revision prompt with id and instructions. Submit an RFC 6902 patch, optionally limited to scenes. Use /scenes/@s01 for a scene by id. checkOnly validates without saving. Returns changed scenes and which previews need voicing.",
      inputSchema: {
        id: episodeId,
        instructions: z.string().min(1).max(4000).optional(),
        scenes: z.array(z.string().min(1).max(80)).max(100).optional(),
        patch: z
          .array(
            z.object({
              op: z.enum(["add", "remove", "replace", "move", "copy", "test"]),
              path: z.string().max(400),
              from: z.string().max(400).optional(),
              value: z.unknown().optional(),
            }),
          )
          .min(1)
          .max(200)
          .optional(),
        checkOnly: z.boolean().optional(),
      },
    },
    guard(async ({ id, ...rest }) => {
      if (!rest.patch && !rest.instructions)
        throw new Error("Give instructions (to see the scenes) or a patch");
      const r = await apiPost<{
        mode: "prompt" | "invalid" | "checked" | "revised";
        prompt?: string;
        scenes?: string[];
        saved?: boolean;
        issues?: unknown[];
        changes?: Record<string, string[]>;
        warnings?: unknown[];
        preview?: boolean;
      }>(`/api/series-episodes/${encode(id)}/revise`, rest);
      if (r.mode === "prompt")
        return json({
          id,
          scenes: r.scenes,
          prompt: r.prompt,
          next: "Write the JSON Patch the prompt asks for and call again with patch (and the same scenes).",
        });
      if (r.mode === "invalid")
        return json({
          id,
          saved: false,
          issues: r.issues,
          next: "Nothing was saved: fix the patch and call again.",
        });
      return json({
        id,
        saved: r.saved,
        changes: r.changes,
        warnings: r.warnings ?? [],
        previewRefreshed: r.preview,
        next: r.saved
          ? "Preview the changed scenes with preview_series_episode { sceneId }, or render."
          : "Call again without checkOnly to save it.",
      });
    }),
  );

  server.registerTool(
    "get_series_episode",
    {
      description:
        "Without id: the saved series episodes and the bundled examples to start from. With id: that episode's issues, stats, cover, recent renders and (unless includeJson=false) its JSON to edit.",
      inputSchema: {
        id: episodeId.optional(),
        includeJson: z.boolean().optional(),
      },
    },
    guard(async ({ id, includeJson }) => {
      if (id) {
        const { episode } = await apiGet<{ episode: EpisodeDetail }>(
          `/api/series-episodes/${encode(id)}`,
        );
        return json(summary(episode, includeJson !== false));
      }
      const data = await apiGet<{
        episodes: Array<{
          id: string;
          name: string;
          valid: boolean;
          scenes: number;
          estimatedSeconds: number | null;
          latestVideoUrl: string | null;
        }>;
        examples: unknown[];
      }>("/api/series-episodes");
      return json({
        episodes: data.episodes.map((e) => ({
          id: e.id,
          name: e.name,
          ready: e.valid,
          scenes: e.scenes,
          estimatedSeconds: e.estimatedSeconds,
          latestVideo: e.latestVideoUrl ? absoluteUrl(e.latestVideoUrl) : null,
        })),
        examples: data.examples,
      });
    }),
  );

  server.registerTool(
    "save_series_episode",
    {
      description:
        "Save series episode JSON (read reel://series/guide first): new, or replace the one with id; or start from a bundled example id. checkOnly=true only validates. Returns the id, editor link, issues (fix before rendering), warnings and estimated length.",
      inputSchema: {
        id: episodeId.optional(),
        episode: z.record(z.string(), z.unknown()).optional(),
        example: z.string().min(1).max(80).optional(),
        name: z.string().min(1).max(120).optional(),
        checkOnly: z.boolean().optional(),
      },
    },
    guard(async ({ id, episode, example, name, checkOnly }) => {
      if (checkOnly) {
        if (!episode) throw new Error("Give the episode JSON to check.");
        return json(await apiPost("/api/series-episodes/check", { episode }));
      }
      if (id) {
        if (!episode && !name)
          throw new Error("Give the episode JSON (or a new name) to save.");
        const r = await apiPut<{ episode: EpisodeDetail }>(
          `/api/series-episodes/${encode(id)}`,
          { episode, name },
        );
        return json(summary(r.episode));
      }
      if (!episode === !example)
        throw new Error("Give either the episode JSON or an example id.");
      const r = await apiPost<{ episode: EpisodeDetail }>(
        "/api/series-episodes",
        { episode, example, name },
      );
      return json(summary(r.episode));
    }),
  );

  server.registerTool(
    "plan_series_episode",
    {
      description:
        "Start with outline and optional from, aspect, cast or castFrom. Apply script to the returned id. Request a scene prompt with sceneId and submit its JSON with reply. review adds frame and layout checks. An id alone reports progress.",
      inputSchema: {
        outline: z.string().min(1).max(20_000).optional(),
        aspect: z.enum(SERIES_ASPECTS).optional(),
        from: z.string().min(1).max(80).optional(),
        name: z.string().min(1).max(120).optional(),
        cast: z.array(castMemberSchema).min(1).max(6).optional(),
        castFrom: z.array(z.string().min(1).max(24)).min(1).max(6).optional(),
        id: episodeId.optional(),
        script: z.unknown().optional(),
        sceneId: z
          .string()
          .regex(/^s\d{2}$/)
          .optional(),
        reply: z.unknown().optional(),
        review: z.boolean().optional(),
      },
    },
    guard(
      async ({
        outline,
        aspect,
        from,
        name,
        cast,
        castFrom,
        id,
        script,
        sceneId,
        reply,
        review,
      }) => {
        if (!id) {
          if (!outline) throw new Error("Give an outline to start, or an id.");
          const r = await apiPost<{
            episode: EpisodeDetail;
            plan: PlanView;
            prompt: string;
          }>("/api/series-episodes/plan", {
            outline,
            aspect,
            from,
            name,
            cast,
            castFrom,
          });
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  id: r.episode.id,
                  editor: absoluteUrl(`/series/${r.episode.id}`),
                  next: nextStep(r.episode.id, r.plan),
                }),
              },
              { type: "text", text: r.prompt },
            ],
          };
        }
        const base = `/api/series-episodes/${encode(id)}/plan`;
        const result = (r: PlanResult & { review?: ReviewView }) =>
          json({
            ok: r.ok,
            issues: r.issues,
            warnings: r.warnings,
            ...(r.fix ? { fix: r.fix } : {}),
            scenes: r.plan?.scenes.map((s) => `${s.id} ${s.slug}: ${s.status}`),
            ...(r.review
              ? {
                  review: {
                    issues: r.review.before,
                    diff: r.review.diff,
                    skipped: r.review.skipped,
                    left: r.review.after,
                  },
                }
              : {}),
            next: r.ok
              ? nextStep(id, r.plan)
              : "Fix the issues and send the corrected JSON again.",
          });
        if (script !== undefined)
          return result(
            await apiPost<PlanResult>(base, { script: stringify(script) }),
          );
        if (sceneId && reply !== undefined)
          return result(
            await apiPost<PlanResult & { review?: ReviewView }>(
              `${base}/${encode(sceneId)}`,
              { reply: stringify(reply), ...(review ? { review } : {}) },
            ),
          );
        if (sceneId) {
          const r = await apiGet<{ prompt: string }>(
            `${base}/${encode(sceneId)}`,
          );
          return { content: [{ type: "text", text: r.prompt }] };
        }
        const r = await apiGet<{ plan: PlanView; scriptPrompt: string }>(base);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                step: r.plan.step,
                scenes: r.plan.scenes.map(
                  (s) => `${s.id} ${s.slug}: ${s.status}`,
                ),
                next: nextStep(id, r.plan),
              }),
            },
            ...(r.plan.step === "script"
              ? [{ type: "text" as const, text: r.scriptPrompt }]
              : []),
          ],
        };
      },
    ),
  );

  server.registerTool(
    "set_series_cover",
    {
      description:
        "Set a series episode's cover from an image file on this computer (JPEG, PNG or WebP, ideally 1920x1080). It replaces the thumbnail card as the first frame and the thumbnail; clear=true removes it.",
      inputSchema: {
        id: episodeId,
        path: z.string().min(1).max(4096).optional(),
        clear: z.boolean().optional(),
      },
    },
    guard(async ({ id, path: file, clear }) => {
      if (clear) {
        const r = await apiDelete<{ episode: EpisodeDetail }>(
          `/api/series-episodes/${encode(id)}/cover`,
        );
        return json(summary(r.episode));
      }
      if (!file) throw new Error("Give the image path, or clear=true.");
      const ext = path.extname(file).toLowerCase();
      if (![".jpg", ".jpeg", ".png", ".webp"].includes(ext))
        throw new Error("The cover must be a .jpg, .png or .webp file.");
      const bytes = readFileSync(path.resolve(file));
      const r = await apiPost<{ episode: EpisodeDetail }>(
        `/api/series-episodes/${encode(id)}/cover`,
        { imageBase64: bytes.toString("base64"), ext },
      );
      return json(summary(r.episode));
    }),
  );

  server.registerTool(
    "add_series_media",
    {
      description:
        "Import image, muted video or audio by path or assetId. Bind visuals with scene, slot and revision. Omit bind for WAV, MP3, OGG or FLAC. Review proposal before setting pack.cinematic.bpm and soundtrack {file:src,downbeat:seconds}.",
      inputSchema: {
        id: episodeId,
        path: z.string().min(1).max(4096).optional(),
        assetId: z.string().min(1).max(64).optional(),
        keepAudio: z
          .boolean()
          .optional()
          .describe(
            "Preserve promo sound for an explicit mix. Playback starts muted.",
          ),
        bind: z
          .strictObject({
            scene: z.string().min(1).max(40),
            slot: z.string().min(1).max(40),
            revision: compileRequestSchema.shape.revision.unwrap(),
          })
          .optional(),
      },
    },
    guard(async ({ id, path: file, assetId, bind, keepAudio }) => {
      if (!file === !assetId)
        throw new Error("Give either the file's path or an assetId.");
      const base = "/api/series-episodes/" + encode(id);
      const sourceSchema = z.looseObject({
        scenes: z.array(
          z.looseObject({
            staging: z
              .looseObject({
                key: z.string().optional(),
                locked: z.boolean().optional(),
                mediaSlot: z
                  .looseObject({ id: z.string(), file: z.string().optional() })
                  .optional(),
              })
              .optional(),
          }),
        ),
      });
      let source: z.infer<typeof sourceSchema> | undefined;
      let slot: { file?: string } | undefined;
      if (bind) {
        const saved = await apiGet<{ episode: EpisodeDetail }>(base);
        const { authoring } = z
          .object({
            authoring: z.object({
              source: sourceSchema,
              lockedScenes: z.array(z.string()),
            }),
          })
          .parse(saved.episode.json);
        source = authoring.source;
        const scene = source.scenes.find(
          (s, i) =>
            (s.staging?.key ?? "s" + String(i + 1).padStart(2, "0")) ===
            bind.scene,
        );
        if (
          !scene?.staging?.mediaSlot ||
          scene.staging.mediaSlot.id !== bind.slot
        )
          throw new Error("No matching scene and media slot.");
        if (scene.staging.locked || authoring.lockedScenes.includes(bind.scene))
          throw new Error("Unlock the scene before binding media.");
        await apiPost("/api/series-episodes/start", {
          id,
          storyboard: source,
          dryRun: true,
          revision: bind.revision,
        });
        slot = scene.staging.mediaSlot;
      }
      if (bind && file && /\.(wav|mp3|ogg|flac)$/i.test(file))
        throw new Error("Import the track without bind, then review the grid.");
      let upload;
      if (assetId) upload = { assetId };
      else {
        const bytes = readFileSync(path.resolve(file!));
        if (bytes.length > 25 * 1024 * 1024)
          throw new Error(
            "Files over 25 MB go through the editor or asset library.",
          );
        upload = {
          base64: bytes.toString("base64"),
          name: path.basename(file!),
        };
      }
      const { media } = await apiPost<{
        media: { src: string; url: string; kind: string };
      }>(base + "/media", { ...upload, keepAudio });
      if (bind && media.kind === "audio")
        return json({
          ...media,
          warning:
            "Track imported. No visual slot changed. Review the grid before applying the soundtrack.",
        });
      if (bind && slot && source) {
        slot.file = media.src;
        const result = await apiPost<{ revision: string; mediaSlots: unknown }>(
          "/api/series-episodes/start",
          { id, revision: bind.revision, storyboard: source },
        );
        return json({
          ...media,
          revision: result.revision,
          mediaSlots: result.mediaSlots,
        });
      }
      return json(media);
    }),
  );

  server.registerTool(
    "preview_series_episode",
    {
      description:
        "Preview a saved Series or Stickman episode, optionally with draft JSON. sceneId and at return frames. For optional cloud speech use speech=preflight, review the listed text and costs with the user, then prepare with the returned permit. Set line to scenes.0.lines.0 for one audition. sample returns cached audio. Normal preview never spends credits.",
      inputSchema: {
        speech: z.enum(["preflight", "prepare", "sample"]).optional(),
        line: z.string().optional(),
        permit: z.unknown().optional(),
        id: episodeId,
        episode: z.unknown().optional(),
        sceneId: z
          .string()
          .regex(/^s\d{2}$/)
          .optional(),
        at: z.array(anchorSchema).max(8).optional(),
        wait: z.boolean().optional(),
        waitSeconds: z.number().int().min(5).max(600).optional(),
      },
    },
    guard(
      async ({
        id,
        episode,
        sceneId,
        at,
        wait,
        waitSeconds,
        speech,
        line,
        permit,
      }) => {
        const base = `/api/series-episodes/${encode(id)}/preview`;
        const draft =
          episode === undefined
            ? (
                await apiGet<{ episode: { json: unknown } }>(
                  `/api/series-episodes/${encode(id)}`,
                )
              ).episode.json
            : typeof episode === "string"
              ? (JSON.parse(episode) as unknown)
              : episode;
        if (speech) {
          const body = { action: speech, episode: draft, line, permit };
          if (speech === "sample") {
            const sample = await apiPost<{ audio: string; mimeType: string }>(
              "/api/series-episodes/speech",
              body,
            );
            return {
              content: [
                {
                  type: "audio" as const,
                  data: sample.audio,
                  mimeType: sample.mimeType,
                },
              ],
            };
          }
          return json(await apiPost("/api/series-episodes/speech", body));
        }
        let view = await apiPost<PreviewView>(base, {
          episode: draft,
          ...(sceneId ? { focus: sceneId } : {}),
        });
        if (!view.ok)
          return json({
            ok: false,
            issues: view.issues,
            next: "Fix the issues (save_series_episode with checkOnly shows them all) and preview again.",
          });
        const stateOf = () => view.scenes.find((s) => s.id === sceneId)?.state;
        if (sceneId && !view.scenes.some((s) => s.id === sceneId))
          throw new Error(`The episode has no scene ${sceneId}.`);
        if (sceneId && wait) {
          const deadline = Date.now() + (waitSeconds ?? 90) * 1000;
          while (
            stateOf() !== "ready" &&
            stateOf() !== "error" &&
            Date.now() < deadline
          ) {
            await new Promise((resolve) => setTimeout(resolve, 1500));
            view = await apiGet<PreviewView>(base);
          }
        }
        const status = {
          ok: true,
          scenes: view.scenes.map(
            (s) =>
              `${s.id} ${s.slug}: ${s.state === "ready" ? "voiced" : s.state} ${s.dur.toFixed(1)}s${s.error ? ` (${s.error})` : ""}`,
          ),
          voicing: view.busy,
          watch: `${absoluteUrl(`/series/${id}`)} (press Preview to play it with sound)`,
        };
        if (!sceneId) return json(status);
        const shots = await apiPost<PreviewFrames>(
          `${base}/${encode(sceneId)}/frames`,
          at ? { at } : {},
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  ...status,
                  scene: shots.scene,
                  timing:
                    shots.timing === "voiced"
                      ? "voiced (real timing)"
                      : "draft (estimated from the words; wait=true for real timing)",
                  frames: shots.frames.map((f) => `${f.t}s: ${f.label}`),
                },
                null,
                1,
              ),
            },
            ...shots.frames.map((f): ToolContent => ({
              type: "image",
              data: f.jpeg,
              mimeType: "image/jpeg",
            })),
          ],
        };
      },
    ),
  );

  server.registerTool(
    "fix_series_layout",
    {
      description:
        "Auto-fix a series episode's layout (M8.1): builds a draft (no voice), runs the text check (text wider than its box, cut off, outside a 9:16 or 1:1 safe area, across a dashed frame, half on another element's box, on other text) and returns fixes as a diff of the episode JSON: widen (w), shrink (size, scale) or move (x, y; a move above a bigger element says so), checked again after each round (up to three). Returns the issues before and after, the fixes with their JSON paths, what it could not fix and why (elements a recipe lays out: explode the recipe first). Nothing is saved unless apply=true. episode: check a draft instead of the saved JSON; scenes: only these.",
      inputSchema: {
        id: episodeId,
        episode: z.unknown().optional(),
        scenes: z
          .array(z.string().regex(/^s\d{2}$/))
          .max(99)
          .optional(),
        aspect: z.enum(SERIES_ASPECTS).optional(),
        apply: z.boolean().optional(),
      },
    },
    guard(async ({ id, episode, scenes, aspect, apply }) => {
      const { layout } = await apiPost<{
        layout: {
          before: unknown[];
          after: unknown[];
          fixes: unknown[];
          skipped: unknown[];
          rounds: number;
          diff: string;
          applied: boolean;
        };
      }>(`/api/series-episodes/${encode(id)}/layout`, {
        ...(episode !== undefined ? { episode } : {}),
        ...(scenes ? { scenes } : {}),
        ...(aspect ? { aspect } : {}),
        ...(apply ? { apply } : {}),
      });
      return json({
        applied: layout.applied,
        rounds: layout.rounds,
        diff: layout.diff,
        fixes: layout.fixes,
        skipped: layout.skipped,
        issuesBefore: layout.before,
        issuesAfter: layout.after,
        next: layout.applied
          ? "Saved. Check it with preview_series_episode."
          : "Nothing saved: call again with apply=true to save these changes.",
      });
    }),
  );

  server.registerTool(
    "review_series_episode",
    {
      description:
        "Review layout, preschool (childReview) or production metrics (production: {offset, overrides, priorEpisodes}). Apply a production patch with its revision.",
      inputSchema: {
        production: z.record(z.string(), z.unknown()).optional(),
        childReview: z.boolean().optional(),
        id: episodeId,
        episode: z.unknown().optional(),
        scenes: z
          .array(z.string().regex(/^s\d{2}$/))
          .max(99)
          .optional(),
        aspect: z.enum(SERIES_ASPECTS).optional(),
        apply: z.boolean().optional(),
        frames: z.number().int().min(0).max(4).optional(),
      },
    },
    guard(
      async ({
        id,
        episode,
        scenes,
        aspect,
        apply,
        frames,
        childReview,
        production,
      }) => {
        if (production)
          return json(
            await apiPost("/api/series-episodes/" + encode(id) + "/review", {
              production,
              apply,
            }),
          );
        if (childReview) {
          if (apply)
            throw new Error("Preschool review accepts read-only input.");
          return json(
            await apiPost("/api/series-episodes/" + encode(id) + "/review", {
              childReview: true,
              ...(episode === undefined ? {} : { episode }),
            }),
          );
        }
        const { review } = await apiPost<{ review: ReviewView }>(
          `/api/series-episodes/${encode(id)}/review`,
          {
            ...(episode !== undefined ? { episode } : {}),
            ...(scenes ? { scenes } : {}),
            ...(aspect ? { aspect } : {}),
            ...(apply ? { apply } : {}),
            ...(frames !== undefined ? { frames } : {}),
          },
        );
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                applied: review.applied,
                issues: review.before,
                diff: review.diff,
                fixes: review.fixes,
                skipped: review.skipped,
                left: review.after,
                next: review.applied
                  ? "Saved. Check it with preview_series_episode."
                  : review.fixes.length
                    ? "Nothing saved: call again with apply=true to save these fixes."
                    : "Nothing to fix automatically; see skipped for suggestions.",
              }),
            },
            ...(review.frames ?? []).map((f) => ({
              type: "image" as const,
              data: f.jpeg,
              mimeType: "image/jpeg",
            })),
          ],
        };
      },
    ),
  );

  server.registerTool(
    "render_series_episode",
    {
      description:
        "Queue an MP4 by id and requestKey. readiness checks local prerequisites. Poll, wait or cancel by jobId. Use bundle=true for a creator folder or platform for a platform encode. fileAction returns the local MP4 path or permanently deletes one finished render and its associated outputs.",
      inputSchema: {
        id: episodeId.optional(),
        jobId: z.string().min(1).optional(),
        requestKey: z.string().min(1).max(120).optional(),
        bundle: z.boolean().optional(),
        fileAction: z.enum(["path", "delete"]).optional(),
        readiness: z.boolean().optional(),
        quality: quality.optional(),
        aspect: z.enum(SERIES_ASPECTS).optional(),
        platform: z.enum(SERIES_PLATFORMS).optional(),
        cancel: z.boolean().optional(),
        wait: z.boolean().optional(),
        waitSeconds: z.number().int().min(10).max(3600).optional(),
      },
    },
    guard(
      async ({
        id,
        jobId,
        bundle,
        fileAction,
        readiness,
        quality: q,
        requestKey,
        aspect,
        platform,
        cancel,
        wait,
        waitSeconds,
      }) => {
        if (
          fileAction &&
          (!jobId ||
            cancel ||
            wait ||
            readiness ||
            bundle ||
            platform ||
            q ||
            aspect ||
            requestKey ||
            waitSeconds)
        )
          throw new Error(
            "Use fileAction with only the completed jobId and optionally its episode id.",
          );
        if (readiness) {
          if (!id || jobId || cancel || wait || platform || q || aspect)
            throw new Error("Use readiness with only the saved episode id.");
          return json(await apiGet(renderPath(id) + "?readiness=true"));
        }
        // a render followed by its jobId alone: find its episode first
        if (!id) {
          if (!jobId)
            throw new Error("Give the episode id, or a render's jobId.");
          id = (
            await apiGet<{ episodeId: string }>(
              `/api/series-episodes/renders/${encode(jobId)}`,
            )
          ).episodeId;
        }
        if (fileAction && jobId) {
          const url = renderPath(id, jobId);
          return json(
            fileAction === "delete"
              ? await apiDelete(url)
              : await apiGet(url + "?path=true"),
          );
        }
        if (bundle) {
          if (!jobId || cancel || platform)
            throw Error("Export a bundle with a completed jobId.");
          return json(
            await apiPost(renderPath(id, jobId) + "/export", { bundle: true }),
          );
        }
        if (jobId && platform && !cancel) {
          const r = await apiPost<{ render: RenderView }>(
            `${renderPath(id, jobId)}/export`,
            { platform },
          );
          return json(renderSummary(r.render));
        }
        if (cancel) {
          if (!jobId)
            throw new Error("Give the jobId of the render to cancel.");
          await apiPost(`/api/production-jobs/${encode(jobId)}/cancel`, {});
        }
        let view = jobId
          ? (await apiGet<{ render: RenderView }>(renderPath(id, jobId))).render
          : (
              await apiPost<{ render: RenderView }>(renderPath(id), {
                quality: q ?? "standard",
                ...(requestKey ? { requestKey } : {}),
                ...(aspect ? { aspect } : {}),
                ...(platform ? { platform } : {}),
              })
            ).render;
        if (wait) {
          const deadline = Date.now() + (waitSeconds ?? 600) * 1000;
          while (!TERMINAL.includes(view.state) && Date.now() < deadline) {
            await new Promise((resolve) => setTimeout(resolve, 5000));
            view = (
              await apiGet<{ render: RenderView }>(renderPath(id, view.jobId))
            ).render;
          }
        }
        return json({ id, ...renderSummary(view) }, await sheet(view));
      },
    ),
  );
}

export function registerSeriesResources(server: McpServer): void {
  const add = (
    name: string,
    uri: string,
    title: string,
    description: string,
    mimeType: string,
    text: () => string,
  ) =>
    server.registerResource(
      name,
      uri,
      { title, description, mimeType },
      async (url) => ({
        contents: [{ uri: url.href, mimeType, text: text() }],
      }),
    );
  add(
    "series-guide",
    "reel://series/guide",
    "Series episode guide",
    "How a series episode JSON is put together: scenes, narration, compose elements, timing anchors, music, sound effects, cover and rendering.",
    "text/markdown",
    () => read("docs", "SERIES.md"),
  );
  add(
    "series-schema",
    "reel://series/schema",
    "Series episode JSON Schema",
    "The exact shape of the episode JSON that save_series_episode accepts, with every compose element and its fields.",
    "application/json",
    () =>
      JSON.stringify(
        z.toJSONSchema(episodeSchema, { io: "input", unrepresentable: "any" }),
      ),
  );
  add(
    "series-formats",
    "reel://series/formats",
    "Series formats",
    "The format catalog: every kind of series video with its description, aspect ratios, length, form fields, MCP prompt and bundled example ids (use one with save_series_episode { example }).",
    "application/json",
    () =>
      JSON.stringify(
        SERIES_FORMATS.map((format) => ({
          ...format,
          forms: seriesFormsFor(format.id),
        })),
        null,
        1,
      ),
  );
  add(
    "series-example",
    "reel://series/example",
    "Series episode example",
    "A short complete episode (thumbnail, sting and compose scenes) that uses the main element types.",
    "application/json",
    () => read("examples", "series", "glimpse-elements-demo.json"),
  );
  add(
    "series-snippets",
    "reel://series/snippets",
    "Series snippets",
    "Every compose element, scene recipe and format with its fields and a JSON snippet from its first use in the bundled examples (example and scene named): copy one into a scene.",
    "application/json",
    () => {
      const dir = path.join(root, "examples", "series");
      const examples = readdirSync(dir)
        .filter((f) => f.endsWith(".json"))
        .sort(
          (a, b) =>
            Number(!/demo/.test(a)) - Number(!/demo/.test(b)) ||
            a.localeCompare(b),
        )
        .map((f) => ({
          id: f.replace(/\.json$/, ""),
          json: JSON.parse(readFileSync(path.join(dir, f), "utf8")) as unknown,
        }));
      return JSON.stringify(
        seriesHelpCatalog(
          examples,
          SERIES_FORMATS.map((f) => ({
            id: f.id,
            name: f.name,
            examples: f.examples.map((e) => e.id),
          })),
        ).map((e) => ({
          ...e,
          snippet: e.snippet ? JSON.parse(e.snippet) : null,
        })),
        null,
        1,
      );
    },
  );
  add(
    "series-stickman-example",
    "reel://series/stickman-example",
    "Stickman skit example",
    "A finished two-character stickman episode (about two minutes): a cast with voices, skit scenes with poses, faces, props, freeze-and-label beats, and explainer elements in the same scenes.",
    "application/json",
    () => read("examples", "series", "stickman-pilot.json"),
  );
}

const promptText = (text: string) => ({
  messages: [
    { role: "user" as const, content: { type: "text" as const, text } },
  ],
});

/** One prompt per series type: the rules and the vocabulary in one short read. */
export function registerSeriesPrompts(server: McpServer): void {
  server.registerPrompt(
    "series-explainer",
    {
      title: "Glimpse-style explainer episode",
      description:
        "A narrated series episode (one narrator, compose scenes of diagrams, phones, charts and props) from a topic or an outline.",
      argsSchema: { topic: z.string(), minutes: z.string().optional() },
    },
    ({ topic, minutes }) =>
      promptText(`Make a Glimpse-style series episode of about ${minutes ?? "3"} minutes about: ${topic}

How:
1. Read reel://series/guide (the compose section is the element catalogue) and reel://series/example.
2. Write a short outline (a title line "# S1E01 · Title · m:ss", what it covers, the viewer's question, a cliffhanger) and call plan_series_episode with it. It returns the script prompt: reply with the script JSON (plan_series_episode with id and script).
3. For each scene it lists, get its prompt (id + sceneId) and reply with the scene JSON (id + sceneId + reply). Fix any issues it returns by their JSON paths.
4. Before rendering, preview_series_episode with a sceneId shows that scene's frames in seconds (at its lines, or at { line, word } beats); fix what looks wrong and preview again.
5. render_series_episode with quality "check" or "preview" returns a jobId at once; call it again with the jobId for progress, then review the contact sheet it returns.

Rules: one narrator, short spoken sentences, one everyday comparison per idea; every element appears on the word that says it ("in": { "line": 1, "word": "waiter" }); words between x 120 and 1800, between y 110 and 900; a cue word must be copied exactly from its line.`),
  );
  server.registerPrompt(
    "series-recipes",
    {
      title: "Recipe explainer episode",
      description: `Choose pack geo-stories or geo-change for a map storyboard. Explainer recipes include ${RECIPE_NAMES.join(", ")}.`,
      argsSchema: {
        topic: z.string(),
        pack: z.enum(["geo-stories", "geo-change"]).optional(),
        minutes: z.string().optional(),
        aspect: z.string().optional(),
      },
    },
    ({ topic, minutes, aspect, pack }) =>
      pack
        ? promptText(
            `Write only a Storyboard v1 JSON about ${topic}. Use pack.id "${pack}", pack.version 1 and format "${aspect ?? "9:16"}". Read reel://storyboard/schema. ${GEO_INSTRUCTIONS}`,
          )
        : promptText(`Make a recipe explainer episode of about ${minutes ?? "2"} minutes about: ${topic}
${
  aspect && aspect !== "16:9"
    ? `Frame: ${aspect}. Set "episode": { "aspect": "${aspect}" } in the JSON; every recipe lays out for that frame (keep titles and items short: the column is narrow).
`
    : ""
}
How:
1. Read reel://series/formats (format "recipe-explainer") and the "Scene recipes" part of reel://series/guide; examples/series/recipes-demo.json demonstrates the general explainer recipes (start from it with save_series_episode { example: "recipes-demo" } if you like).
2. plan_series_episode with an outline ("# Title · 2:00", what it covers) and from "recipes-demo". Reply to the script prompt with the script JSON.
3. For each scene, reply with { "compose": { "set": { "type": "night", "tint": "..." }, "elements": [ { "type": "recipe", "recipe": "...", ...fields } ] } }: one recipe per scene, the parts appear on the lines in order, so write one line per part (a title line, then one line per step or item).
4. preview_series_episode with a sceneId shows its frames in seconds; render_series_episode when it reads well.

Rules: fields only, never x/y; keep within the field lengths (text is sized to fit); vary the recipe and the backdrop tint from scene to scene, or set "episode": { "rotate": true } to vary the backdrops for you (layouts alternate on their own); a scene may set "transition" (cut, whip, wipe, zoom-through, match) instead of the default fade; a cue "at" on a part must point at a word copied exactly from its line.

Recipes:
${recipeCatalog()}`),
  );
  server.registerPrompt(
    "series-stickman",
    {
      title: "Stickman skit episode",
      description:
        "A stickman comedy that explains a tech idea: a cast of stickmen with their own voices, poses, faces, props and sets, rendered offline from one JSON.",
      argsSchema: {
        topic: z.string(),
        minutes: z.string().optional(),
        cast: z.string().optional(),
      },
    },
    ({ topic, minutes, cast }) =>
      promptText(`Make a stickman skit episode of about ${minutes ?? "2"} minutes about: ${topic}
${cast ? `Cast wanted: ${cast}\n` : ""}
How:
1. Read reel://series/stickman-example (a finished skit) and the "Stickman skits" part of reel://series/guide.
2. Call plan_series_episode with an outline ("# Title · 2:00" and what it covers) and either cast (2 to 4 characters: id, name, style, color "#rrggbb", voice { voiceId, speed }, notes for their personality) or from "stickman-pilot" to reuse Ana and Bob, or castFrom with ids from the cast library (series_cast). Reply to the script prompt with dialogue: every line has "who".
3. The rough cut already shows the cast talking on a set. For each scene, get its prompt (id + sceneId) and reply with the scene JSON: a stickman set, one "skit" element, explainer elements where someone explains, "do" cues and at most one freeze-and-label (a label's "pause": 2 stops the voice after its line so the card can be read), and a meme reaction ("reactions") on a punchline at most.
4. save_series_episode with checkOnly validates any edit. preview_series_episode with a sceneId shows that scene's frames in seconds (wait=true for the voiced timing), so check poses, props and labels there before rendering.
5. render_series_episode returns a jobId at once, then its progress and the contact sheet to review.

Rules: a viewer must follow it with the sound off (captions are on, the speaker's name tag lights up, so each line names what it is about; "episode": { "captions": { "style": "karaoke", "speakers": true } } lights each word and names the speaker in the caption; "style" "pop" builds the caption word by word, "comic" puts it in a comic box, "speakers": "above" puts the name on a tab above the line and "tint": true colours each line as its speaker; "lipSync": "phonemes" moves the mouths from the voice's phonemes); one cue or two per line, on the word that motivates it; mouths, blinks, breathing and turning to the speaker are automatic; characters stand on y 820 with heads near y 480, so keep diagrams and code above y 460 or beside them.

Vocabulary:
${skitVocabulary()}`),
  );
  // the format packs (M6): one prompt each, written from the catalog
  const done = new Set([
    "series-explainer",
    "series-recipes",
    "series-stickman",
  ]);
  for (const f of SERIES_FORMATS) {
    if (!f.guide || done.has(f.prompt)) continue;
    done.add(f.prompt);
    const example = f.examples[0]!.id;
    const withCast = f.fields.some((x) => x.key === "cast");
    server.registerPrompt(
      f.prompt,
      {
        title: `${f.name} episode`,
        description: f.description,
        argsSchema: {
          topic: z.string(),
          minutes: z.string().optional(),
          aspect: z.string().optional(),
          cast: z.string().optional(),
        },
      },
      ({ topic, minutes, aspect, cast }) =>
        f.compiler
          ? promptText(
              `Write a Storyboard v1 JSON for ${f.name} about ${topic}. Use pack.id "${f.id}", pack.version 1 and frame ${aspect ?? f.aspects[0]}. Call list_options with workflow series and format "${f.id}" for a compact sample. ${f.id === "cinematic-edits" ? cinematicGuide : f.guide} Submit only the adapted storyboard to create_series_episode with dryRun:true and inspect warnings. Keep the source editable. Save approved work with a unique requestKey, preview_series_episode with id and sceneId and render_series_episode with id and quality draft.`,
            )
          : promptText(`Make a ${f.name.toLowerCase()} of about ${minutes ?? f.minutes} minute${(minutes ?? String(f.minutes)) === "1" ? "" : "s"} about: ${topic}
Frame: ${aspect ?? f.aspects[0]} (set "episode": { "aspect": ... } in the JSON when it is not 16:9; the pack's recipes lay out for any of ${f.aspects.join(", ")}).
${
  withCast && cast
    ? `Cast wanted: ${cast}
`
    : ""
}
How:
1. Read reel://series/formats (format "${f.id}") and the "${f.name}" part of reel://series/guide; examples/series/${example}.json is a finished one (start from it with save_series_episode { example: "${example}" } if you like).
2. plan_series_episode with an outline ("# Title · 1:00", what it covers, and the format's instructions below) and from "${example}"${withCast ? " (or a cast of your own: id, name, color, voice)" : ""}. Reply to the script prompt with the script JSON.
3. For each scene, reply with its compose JSON: one of the pack's recipes (fields only, no coordinates), the parts appearing on the lines.
4. preview_series_episode with a sceneId shows its frames in seconds; render_series_episode when it reads well.

The format: ${f.guide}
It uses: ${f.uses.join(", ")}.

Recipes:
${recipeCatalog()}`),
    );
  }
}
