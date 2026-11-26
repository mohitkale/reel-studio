/**
 * Series episodes over MCP: write one episode JSON, save it, check it, render
 * it on the local worker and review the result. Everything goes through the
 * studio's /api/series-episodes routes, so the dashboard shows the same
 * episodes and renders.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { episodeSchema } from "@/series/schema";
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
    stage: r.stage,
    percent: r.percent,
    ...(r.etaSeconds != null ? { secondsLeft: r.etaSeconds } : {}),
    error: r.error,
    video: link(r.videoUrl),
    thumbnail: link(r.thumbnailUrl),
    contactSheet: link(r.contactSheetUrl),
    durationSeconds: r.durationSeconds,
    renderSeconds: r.seconds,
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

const TERMINAL = ["succeeded", "failed", "canceled", "missing"];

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

export const SERIES_INSTRUCTIONS =
  "For a series episode (a Glimpse-style explainer built from one JSON file: thumbnail card, sting, compose scenes with narration, visuals, music and sound effects), " +
  "read reel://series/guide, reel://series/schema and reel://series/example, write the episode JSON, call save_series_episode " +
  "(fix any issues it reports), then render_series_episode, and call it again with the jobId to follow the render and review its contact sheet. " +
  "From an outline, use plan_series_episode: it writes the episode in steps (the script, then each scene's visuals).";

const renderPath = (id: string, jobId?: string) =>
  `/api/series-episodes/${encode(id)}/renders${jobId ? `/${encode(jobId)}` : ""}`;

export function registerSeriesTools(server: McpServer): void {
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
        "Write a series episode from an outline, in steps. outline (+ optional from: the episode it continues) creates it and returns the script prompt. id + script applies your script JSON (every scene voiced, as a title card: a rough cut that renders). id + sceneId returns that scene's visuals prompt; id + sceneId + reply applies your scene JSON. id alone: the plan's status. Problems come back with paths and a fix message.",
      inputSchema: {
        outline: z.string().min(1).max(20_000).optional(),
        from: z.string().min(1).max(80).optional(),
        name: z.string().min(1).max(120).optional(),
        id: episodeId.optional(),
        script: z.unknown().optional(),
        sceneId: z
          .string()
          .regex(/^s\d{2}$/)
          .optional(),
        reply: z.unknown().optional(),
      },
    },
    guard(async ({ outline, from, name, id, script, sceneId, reply }) => {
      if (!id) {
        if (!outline) throw new Error("Give an outline to start, or an id.");
        const r = await apiPost<{
          episode: EpisodeDetail;
          plan: PlanView;
          prompt: string;
        }>("/api/series-episodes/plan", { outline, from, name });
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
      const result = (r: PlanResult) =>
        json({
          ok: r.ok,
          issues: r.issues,
          warnings: r.warnings,
          ...(r.fix ? { fix: r.fix } : {}),
          scenes: r.plan?.scenes.map((s) => `${s.id} ${s.slug}: ${s.status}`),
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
          await apiPost<PlanResult>(`${base}/${encode(sceneId)}`, {
            reply: stringify(reply),
          }),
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
    }),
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
    "render_series_episode",
    {
      description:
        "Render a saved series episode to an MP4 locally (a 5-minute episode takes tens of minutes; quality=check makes a fast 360p file to verify the JSON, quality=preview a 720p one) and return the jobId. With jobId: that render's progress, and once done its video, thumbnail and contact sheet image (one frame per scene) to review; cancel=true stops it. wait=true blocks up to waitSeconds.",
      inputSchema: {
        id: episodeId,
        jobId: z.string().min(1).optional(),
        quality: quality.optional(),
        cancel: z.boolean().optional(),
        wait: z.boolean().optional(),
        waitSeconds: z.number().int().min(10).max(3600).optional(),
      },
    },
    guard(async ({ id, jobId, quality: q, cancel, wait, waitSeconds }) => {
      if (cancel) {
        if (!jobId) throw new Error("Give the jobId of the render to cancel.");
        await apiPost(`/api/production-jobs/${encode(jobId)}/cancel`, {});
      }
      let view = jobId
        ? (await apiGet<{ render: RenderView }>(renderPath(id, jobId))).render
        : (
            await apiPost<{ render: RenderView }>(renderPath(id), {
              quality: q ?? "standard",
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
      return json(renderSummary(view), await sheet(view));
    }),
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
    "series-example",
    "reel://series/example",
    "Series episode example",
    "A short complete episode (thumbnail, sting and compose scenes) that uses the main element types.",
    "application/json",
    () => read("examples", "series", "glimpse-elements-demo.json"),
  );
}
