import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { authorizeRequest } from "@/server/auth";
import { marketingAction } from "@/server/marketing-growth";
import { readRequestJson, errorResponse } from "@/server/api-helpers";
import { hasMcpScope } from "@/production/mcp-access";
import { starterQuery } from "@/series/channel-starters";
import { cinematicSettings, cinematicShot } from "@/series/cinematic-schema";
import { stickExamples } from "@/series/stick-examples";
import { styles, routine } from "@/video/routine";
import { cinematicTemplates } from "@/series/cinematic-templates";
import { GET as formats } from "../series-formats/route";
import { POST as create } from "../series-episodes/start/route";
import { POST as review } from "../series-episodes/[id]/review/route";
import { POST as render } from "../series-episodes/[id]/renders/route";
import { GET as status } from "../series-episodes/renders/[jobId]/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const episodeId = z.string().regex(/^ep_[a-z0-9]{10}$/);
const requestKey = z.string().trim().min(1).max(120);
const summary = z.object({
  render: z.object({ jobId: z.string(), state: z.string() }),
});
function message(text: string, isError = false) {
  return { isError, content: [{ type: "text" as const, text }] };
}
async function reply(response: Response, select?: (v: unknown) => unknown) {
  if (!response.ok)
    return message(
      "Studio rejected this operation (HTTP " +
        response.status +
        "). Check permissions, input and local readiness.",
      true,
    );
  const raw: unknown = await response.json();
  return message(JSON.stringify(select ? select(raw) : raw));
}
// Stateless, intentionally narrower than stdio. Delegate to authenticated REST
// handlers in process without shared credentials or a second network listener.
export async function POST(req: Request) {
  if (process.env.REEL_MCP_HTTP !== "1")
    return new Response(null, { status: 404 });
  if (req.headers.has("origin")) return new Response(null, { status: 403 });
  const bearer = req.headers.get("authorization");
  if (!bearer) return new Response(null, { status: 401 });
  try {
    const auth = authorizeRequest(req, "studio:read");
    if (auth.origin !== "mcp" || auth.token.kind !== "named")
      return new Response(null, { status: 403 });
    const policy = auth.token.record;
    const body = await readRequestJson(req);
    if (!body || typeof body !== "object" || Array.isArray(body))
      return new Response(null, { status: 400 });
    const server = new McpServer(
      { name: "reel-studio", version: "1.0.0" },
      {
        instructions:
          "Discover a format, write compact Storyboard v1, dry run, save with a request key after approval and review. Return to Studio for preview and downloads.",
      },
    );
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const request = (path: string, input?: unknown) => {
      const headers = new Headers({
        authorization: bearer,
        "content-type": "application/json",
      });
      const host = req.headers.get("host");
      if (host) headers.set("host", host);
      return new Request(new URL(path, req.url), {
        headers,
        method: input ? "POST" : "GET",
        body: input ? JSON.stringify(input) : undefined,
        signal: req.signal,
      });
    };
    server.registerTool(
      "list_series_formats",
      {
        description:
          'Use starter alone with "all" or an id. For compact sampleJson use format plus gallery 0–2. For stickman-skit or cinematic-edits use example "all" to list named templates and shot schemas or pass an example id.',
        inputSchema: z.strictObject({
          starter: starterQuery.optional(),
          format: z
            .string()
            .regex(/^[a-z0-9-]{1,40}$/)
            .optional(),
          offset: z.number().int().min(0).max(10000).optional(),
          gallery: z.number().int().min(0).max(2).optional(),
          example: z
            .string()
            .regex(/^[a-z0-9-]{1,80}$/)
            .optional(),
        }),
      },
      async ({ starter, format, offset, gallery, example }) => {
        if (starter !== undefined) {
          if (
            format !== undefined ||
            offset !== undefined ||
            gallery !== undefined ||
            example !== undefined
          )
            return message("Supply one starter without other filters.", true);
          const response = await formats(
            request(
              "/api/series-formats?starter=" + encodeURIComponent(starter),
            ),
          );
          if (response.status === 400)
            return message(
              'Unknown starter. Use starter "all" for channel categories.',
              true,
            );
          return reply(response);
        }
        if (example !== undefined && format==="stickman-skit" && offset===undefined && gallery===undefined) {
          if (example==="all")
            return message(JSON.stringify({examples:stickExamples.map(t=>t.id),routinePresets:styles,
              routine:z.toJSONSchema(routine,{io:"input",reused:"ref"})}));
          const template=stickExamples.find(t=>t.id===example);
          return template ? message(JSON.stringify({sampleJson:template.board})) :
            message("Unknown illustrated example. Use example all for available IDs.", true);
        }
        if (example !== undefined) {
          if (
            format !== "cinematic-edits" ||
            offset !== undefined ||
            gallery !== undefined
          )
            return message(
              "Use example with stickman-skit or cinematic-edits and no other filters.",
              true,
            );
          if (example === "all") {
            const options = {
              io: "input",
              unrepresentable: "any",
              reused: "ref",
            } as const;
            return message(
              JSON.stringify({
                examples: cinematicTemplates.map((t) => t.id),
                settings: z.toJSONSchema(cinematicSettings, options),
                shot: z.toJSONSchema(cinematicShot, options),
                instructions:
                  "Choose an example id. Edit pack.cinematic and scenes[].staging.shot in the returned sampleJson. Keep 9:16, voice disabled and one shot per scene. Pass sampleJson as storyboard to create_series_episode with dryRun:true.",
              }),
            );
          }
          const template = cinematicTemplates.find((t) => t.id === example);
          return template
            ? message(JSON.stringify({ sampleJson: template.board }))
            : message(
                "Unknown cinematic template. Use example all to list ids.",
                true,
              );
        }
        if (gallery !== undefined) {
          if (!format || offset !== undefined)
            return message("Use gallery with one format and no offset.", true);
          return reply(
            await formats(
              request(
                "/api/series-formats?format=" + format + "&gallery=" + gallery,
              ),
            ),
            (raw) => ({
              sampleJson: z
                .object({ storyboard: z.record(z.string(), z.unknown()) })
                .parse(raw).storyboard,
            }),
          );
        }
        return reply(
          await formats(
            request(
              "/api/series-formats?" +
                (format
                  ? "sampleOnly=true&format=" + format
                  : "limit=10&offset=" + (offset ?? 0)),
            ),
          ),
        );
      },
    );
    const writable = hasMcpScope(policy, "studio:write");
    server.registerTool(
      "create_series_episode",
      {
        description: writable
          ? 'Check a compact storyboard. Set dryRun false and include requestKey to save a new episode. Use growth for marketing or highlights. To capture an authorized public page without rendering, send {growth:{action:"sitePromo",url,permission:true},dryRun:false}.'
          : "Dry run a compact storyboard or preview a growth plan. This token is read only.",
        inputSchema: {
          storyboard: z.record(z.string(), z.unknown()).optional(),
          growth: marketingAction.optional(),
          dryRun: z.boolean().default(true),
          requestKey: requestKey.optional(),
        },
      },
      async ({ storyboard, dryRun, requestKey, growth }) => {
        if (growth) {
          const writing = growth.action === "sitePromo" || (growth.action === "highlights" && Boolean(growth.accept));
          if (storyboard || requestKey || writing === dryRun || (writing && !writable))
            return message("Use growth alone. Set dryRun false with write access for website captures or approved highlight exports.", true);
          return reply(await create(request("/api/series-episodes/start", { growth })));
        }
        if (!storyboard) return message("Supply a storyboard or growth request.", true);
        if (!dryRun && (!writable || !requestKey))
          return message("Saving needs studio:write and a request key.", true);
        if (
          storyboard.version !== 1 ||
          !storyboard.pack ||
          storyboard.kind === "series-episode"
        )
          return message(
            "Use a compact version 1 storyboard with a pack.",
            true,
          );
        return reply(
          await create(
            request("/api/series-episodes/start", {
              storyboard,
              dryRun,
              requestKey,
            }),
          ),
          (v) =>
            z
              .object({
                id: episodeId.optional(),
                duration: z.number(),
                warnings: z.array(z.string()),
                diff: z.array(z.unknown()),
                routines: z.array(z.unknown()).optional(),
              })
              .parse(v),
        );
      },
    );
    server.registerTool(
      "review_series_episode",
      {
        description: "Check a saved draft without images or automatic changes.",
        inputSchema: {
          id: episodeId,
          offset: z.number().int().min(0).max(20000).optional(),
        },
      },
      async ({ id, offset }) =>
        reply(
          await review(
            request("/api/series-episodes/" + id + "/review", {
              production: { frames: false, offset },
            }),
            { params: Promise.resolve({ id }) },
          ),
        ),
    );
    if (hasMcpScope(policy, "production:submit")) {
      server.registerTool(
        "render_series_episode",
        {
          description:
            "Submit a saved episode once using requestKey. Reconnect with jobId. Local approval policy applies.",
          inputSchema: {
            id: episodeId.optional(),
            requestKey: requestKey.optional(),
            jobId: z
              .string()
              .regex(/^[A-Za-z0-9_-]{1,120}$/)
              .optional(),
            quality: z
              .enum(["check", "preview", "draft", "standard", "high"])
              .optional(),
          },
        },
        async ({ id, requestKey, jobId, quality }) => {
          if (jobId)
            return reply(
              await status(request("/api/series-episodes/renders/" + jobId), {
                params: Promise.resolve({ jobId }),
              }),
              (v) => summary.parse(v),
            );
          if (!id || !requestKey)
            return message("Supply id and requestKey or a jobId.", true);
          return reply(
            await render(
              request("/api/series-episodes/" + id + "/renders", {
                quality,
                requestKey,
              }),
              { params: Promise.resolve({ id }) },
            ),
            (v) => summary.parse(v),
          );
        },
      );
    }
    try {
      await server.connect(transport);
      const response = await transport.handleRequest(req, { parsedBody: body });
      response.headers.set("cache-control", "no-store");
      return response;
    } finally {
      await server.close();
    }
  } catch (e) {
    return errorResponse(e);
  }
}
