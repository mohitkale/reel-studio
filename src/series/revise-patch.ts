/**
 * The JSON Patch a series revision takes (M10.3), and reading one out of a chat
 * reply. No imports, so the editor can use it in the browser.
 */
const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

export const SERIES_PATCH_OPS = [
  "add",
  "remove",
  "replace",
  "move",
  "copy",
  "test",
] as const;

export interface SeriesPatchOp {
  op: (typeof SERIES_PATCH_OPS)[number];
  path: string;
  from?: string;
  value?: unknown;
}

/** Read a JSON Patch out of a chat reply: the first JSON array in it. */
export function readSeriesPatch(reply: string): SeriesPatchOp[] | null {
  const at = reply.indexOf("[");
  const end = reply.lastIndexOf("]");
  if (at < 0 || end < at) return null;
  try {
    const ops = JSON.parse(reply.slice(at, end + 1)) as unknown;
    return Array.isArray(ops) &&
      ops.every(
        (o) =>
          isObject(o) &&
          typeof o.op === "string" &&
          (SERIES_PATCH_OPS as readonly string[]).includes(o.op) &&
          typeof o.path === "string",
      )
      ? (ops as SeriesPatchOp[])
      : null;
  } catch {
    return null;
  }
}
