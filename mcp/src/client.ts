/**
 * Authenticated HTTP client for the Reel Studio REST API.
 *
 * The MCP server NEVER touches the database or repository layer directly — it
 * speaks only to the running app over HTTP, presenting a bearer token. This
 * keeps the security boundary in one place (the app's per-route authorize()).
 */

export let BASE_URL = (
  process.env.REEL_STUDIO_URL ?? "http://127.0.0.1:3000"
).replace(/\/$/, "");

let TOKEN = process.env.REEL_STUDIO_MCP_TOKEN;

/** Point the client at a local engine found (or started) by the launcher. */
export function connectEngine(engine: {
  baseUrl: string;
  secret: string;
}): void {
  BASE_URL = engine.baseUrl.replace(/\/$/, "");
  TOKEN = engine.secret;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly issues?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Absolute URL for a possibly-relative path returned by the API (e.g. media URLs). */
export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return `${BASE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  if (!TOKEN) {
    throw new Error(
      "REEL_STUDIO_MCP_TOKEN is not set. Generate one in Reel Studio → Settings → AI tools / MCP and add it to your MCP config.",
    );
  }

  const res = await fetch(absoluteUrl(path), {
    method,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${TOKEN}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    const message =
      (json.error as string) ||
      (res.status === 401 || res.status === 403
        ? "Unauthorized — check that REEL_STUDIO_MCP_TOKEN matches the token in Settings."
        : `Request failed (HTTP ${res.status})`);
    throw new ApiError(message, res.status, json.errors);
  }
  return json as T;
}

export const apiGet = <T>(path: string) => request<T>("GET", path);
export const apiPost = <T>(path: string, body?: unknown) =>
  request<T>("POST", path, body ?? {});
export const apiPatch = <T>(path: string, body?: unknown) =>
  request<T>("PATCH", path, body ?? {});
export const apiPut = <T>(path: string, body?: unknown) =>
  request<T>("PUT", path, body ?? {});
export const apiDelete = <T>(path: string) => request<T>("DELETE", path);

/** GET an endpoint that returns plain text (e.g. an SRT/VTT subtitle file). */
export async function apiGetText(path: string): Promise<string> {
  if (!TOKEN) {
    throw new Error("REEL_STUDIO_MCP_TOKEN is not set.");
  }
  const res = await fetch(absoluteUrl(path), {
    headers: { authorization: `Bearer ${TOKEN}` },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new ApiError(
      text || `Request failed (HTTP ${res.status})`,
      res.status,
    );
  }
  return text;
}

/** GET a file (for example a contact sheet image); null when it is not there. */
export async function apiGetBinary(path: string): Promise<Buffer | null> {
  try {
    const res = await fetch(absoluteUrl(path), {
      headers: TOKEN ? { authorization: `Bearer ${TOKEN}` } : undefined,
    });
    return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export const encode = (s: string) => encodeURIComponent(s);
