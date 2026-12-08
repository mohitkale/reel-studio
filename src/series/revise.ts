/**
 * Revise a series episode in place (M10.3): JSON Patch operations (RFC 6902:
 * add, remove, replace, move, copy, test) applied to the episode JSON, where a
 * path segment `@<sceneId>` right after `/scenes` names a scene by its id. With
 * a scope (scene ids), every operation must stay inside those scenes. The diff
 * says, scene by scene, what a revision did to the voice: a scene whose audio
 * key is unchanged keeps its voice and its preview, only the edited ones are
 * voiced again.
 */
import { sceneAudioKey } from "@/series/preview";
import { episodeSchema, type SeriesEpisode } from "@/series/schema";
import { type SeriesPatchOp } from "@/series/revise-patch";

export {
  readSeriesPatch,
  SERIES_PATCH_OPS,
  type SeriesPatchOp,
} from "@/series/revise-patch";

export class SeriesPatchError extends Error {
  constructor(
    readonly index: number,
    message: string,
  ) {
    super(`Operation ${index}: ${message}`);
  }
}

type Json = unknown;
const isObject = (v: Json): v is Record<string, Json> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Split a JSON pointer, unescaping ~1 and ~0, and turn `/scenes/@id` into the scene's index. */
function tokens(doc: Json, pointer: string, n: number): string[] {
  if (pointer === "") return [];
  if (!pointer.startsWith("/"))
    throw new SeriesPatchError(n, `"${pointer}" is not a JSON pointer`);
  const parts = pointer
    .slice(1)
    .split("/")
    .map((t) => t.replace(/~1/g, "/").replace(/~0/g, "~"));
  if (parts[0] === "scenes" && parts[1]?.startsWith("@")) {
    const id = parts[1].slice(1);
    const scenes = isObject(doc) && Array.isArray(doc.scenes) ? doc.scenes : [];
    const at = scenes.findIndex((s) => isObject(s) && s.id === id);
    if (at < 0) throw new SeriesPatchError(n, `no scene "${id}"`);
    parts[1] = String(at);
  }
  return parts;
}

function parentOf(
  doc: Json,
  parts: string[],
  n: number,
  pointer: string,
): Json {
  let at = doc;
  for (const key of parts.slice(0, -1)) {
    if (Array.isArray(at) && /^\d+$/.test(key) && Number(key) < at.length)
      at = at[Number(key)];
    else if (isObject(at) && key in at) at = at[key];
    else throw new SeriesPatchError(n, `"${pointer}" does not exist`);
  }
  return at;
}

function getAt(doc: Json, parts: string[], n: number, pointer: string): Json {
  if (!parts.length) return doc;
  const parent = parentOf(doc, parts, n, pointer);
  const key = parts[parts.length - 1];
  if (Array.isArray(parent) && /^\d+$/.test(key) && Number(key) < parent.length)
    return parent[Number(key)];
  if (isObject(parent) && key in parent) return parent[key];
  throw new SeriesPatchError(n, `"${pointer}" does not exist`);
}

function removeAt(doc: Json, parts: string[], n: number, pointer: string) {
  if (!parts.length) throw new SeriesPatchError(n, "cannot remove the root");
  const parent = parentOf(doc, parts, n, pointer);
  const key = parts[parts.length - 1];
  if (Array.isArray(parent) && /^\d+$/.test(key) && Number(key) < parent.length)
    return void parent.splice(Number(key), 1);
  if (isObject(parent) && key in parent) return void delete parent[key];
  throw new SeriesPatchError(n, `"${pointer}" does not exist`);
}

function addAt(
  doc: Json,
  parts: string[],
  value: Json,
  n: number,
  pointer: string,
  replace: boolean,
): Json {
  if (!parts.length) return value;
  const parent = parentOf(doc, parts, n, pointer);
  const key = parts[parts.length - 1];
  if (Array.isArray(parent)) {
    if (replace) {
      if (!/^\d+$/.test(key) || Number(key) >= parent.length)
        throw new SeriesPatchError(n, `"${pointer}" does not exist`);
      parent[Number(key)] = value;
    } else if (key === "-") parent.push(value);
    else if (/^\d+$/.test(key) && Number(key) <= parent.length)
      parent.splice(Number(key), 0, value);
    else throw new SeriesPatchError(n, `"${pointer}" is past the array's end`);
  } else if (isObject(parent)) {
    if (replace && !(key in parent))
      throw new SeriesPatchError(n, `"${pointer}" does not exist`);
    parent[key] = value;
  } else throw new SeriesPatchError(n, `"${pointer}" has no parent object`);
  return doc;
}

/** The scene index a resolved path is inside, or null when it is outside every scene. */
function sceneIndexOf(parts: string[]): number | null {
  return parts[0] === "scenes" && parts.length > 2 && /^\d+$/.test(parts[1])
    ? Number(parts[1])
    : null;
}

/**
 * Apply `ops` to a copy of the episode JSON. With `scope`, each operation's
 * path (and from) must be inside one of those scenes (by id). Throws
 * SeriesPatchError naming the operation that failed; the input is not changed.
 */
export function applySeriesPatch(
  episode: Json,
  ops: SeriesPatchOp[],
  scope?: string[],
): Json {
  let doc = clone(episode);
  ops.forEach((op, n) => {
    const parts = tokens(doc, op.path, n);
    const fromParts =
      op.from !== undefined ? tokens(doc, op.from, n) : undefined;
    if (scope?.length) {
      const scenes =
        isObject(doc) && Array.isArray(doc.scenes) ? doc.scenes : [];
      const checks: Array<[string[], string]> = [[parts, op.path]];
      if (fromParts) checks.push([fromParts, op.from!]);
      for (const [p, pointer] of checks) {
        const at = sceneIndexOf(p);
        const id =
          at === null ? null : (scenes[at] as { id?: unknown } | undefined)?.id;
        if (typeof id !== "string" || !scope.includes(id))
          throw new SeriesPatchError(
            n,
            `"${pointer}" is outside the scenes in scope (${scope.join(", ")})`,
          );
      }
    }
    switch (op.op) {
      case "add":
      case "replace":
        if (op.value === undefined)
          throw new SeriesPatchError(n, `${op.op} needs a value`);
        doc = addAt(
          doc,
          parts,
          clone(op.value),
          n,
          op.path,
          op.op === "replace",
        );
        break;
      case "remove":
        removeAt(doc, parts, n, op.path);
        break;
      case "test":
        if (
          JSON.stringify(getAt(doc, parts, n, op.path)) !==
          JSON.stringify(op.value)
        )
          throw new SeriesPatchError(n, `"${op.path}" is not the value tested`);
        break;
      case "move":
      case "copy": {
        if (!fromParts) throw new SeriesPatchError(n, `${op.op} needs from`);
        const value = clone(getAt(doc, fromParts, n, op.from!));
        if (op.op === "move") removeAt(doc, fromParts, n, op.from!);
        doc = addAt(doc, parts, value, n, op.path, false);
        break;
      }
      default:
        throw new SeriesPatchError(n, `unknown op "${String(op.op)}"`);
    }
  });
  return doc;
}

export interface SeriesRevision {
  /** Scenes whose JSON did not change. */
  unchanged: string[];
  /** Changed on screen only: their voice and preview audio are kept. */
  visual: string[];
  /** Their lines, timing, sound or voice changed: voiced again. */
  revoiced: string[];
  added: string[];
  removed: string[];
  /** Top-level keys other than scenes that changed (voice, score, brand, …). */
  episode: string[];
}

const parse = (json: Json): SeriesEpisode | null => {
  const r = episodeSchema.safeParse(json);
  return r.success ? r.data : null;
};

/** What a revision changed, scene by scene. */
export function seriesRevision(before: Json, after: Json): SeriesRevision {
  const a = parse(before);
  const b = parse(after);
  const out: SeriesRevision = {
    unchanged: [],
    visual: [],
    revoiced: [],
    added: [],
    removed: [],
    episode: [],
  };
  const keys = new Set([
    ...Object.keys(isObject(before) ? before : {}),
    ...Object.keys(isObject(after) ? after : {}),
  ]);
  for (const k of keys)
    if (
      k !== "scenes" &&
      JSON.stringify(isObject(before) ? before[k] : undefined) !==
        JSON.stringify(isObject(after) ? after[k] : undefined)
    )
      out.episode.push(k);
  const rawScenes = (j: Json) =>
    new Map(
      (isObject(j) && Array.isArray(j.scenes) ? j.scenes : [])
        .filter(isObject)
        .map((s) => [String(s.id), s] as const),
    );
  const was = rawScenes(before);
  const now = rawScenes(after);
  for (const [id, scene] of now) {
    const old = was.get(id);
    if (!old) out.added.push(id);
    else if (JSON.stringify(old) === JSON.stringify(scene))
      out.unchanged.push(id);
    else {
      const sa = a?.scenes.find((s) => s.id === id);
      const sb = b?.scenes.find((s) => s.id === id);
      if (a && b && sa && sb && sceneAudioKey(a, sa) === sceneAudioKey(b, sb))
        out.visual.push(id);
      else out.revoiced.push(id);
    }
  }
  for (const id of was.keys()) if (!now.has(id)) out.removed.push(id);
  // an episode-wide change (the voice, say) re-voices scenes left as they were
  if (a && b)
    for (const id of [...out.unchanged])
      if (
        sceneAudioKey(
          a,
          a.scenes.find((s) => s.id === id)!,
        ) !==
        sceneAudioKey(
          b,
          b.scenes.find((s) => s.id === id)!,
        )
      ) {
        out.unchanged.splice(out.unchanged.indexOf(id), 1);
        out.revoiced.push(id);
      }
  return out;
}

/**
 * A prompt for any chat assistant (or an MCP agent): the instructions, the
 * scenes in scope (or the whole episode) and how to answer, a JSON Patch.
 */
export function seriesRevisePrompt(
  episode: Json,
  instructions: string,
  scope?: string[],
): string {
  const scenes = (
    isObject(episode) && Array.isArray(episode.scenes) ? episode.scenes : []
  ).filter(isObject);
  const inScope = scope?.length
    ? scenes.filter((s) => scope.includes(String(s.id)))
    : null;
  return [
    "Revise this video episode. It is JSON that a local engine turns into a narrated video;",
    "you change the JSON only, and only as the instructions ask.",
    "",
    `Instructions: ${instructions.trim()}`,
    "",
    inScope
      ? `Change only these scenes (${inScope.map((s) => String(s.id)).join(", ")}); every other scene stays as it is.`
      : "The whole episode may change, but keep everything the instructions do not touch.",
    "Changing a scene's lines, lead, tail, mood or sfx voices it again; changing what is on",
    "screen (compose, data, layout) keeps its voice. Keep each scene's id.",
    "",
    "Answer with a JSON array of JSON Patch operations (RFC 6902) and nothing else, such as:",
    '[{ "op": "replace", "path": "/scenes/@intro/lines/0/text", "value": "New line." }]',
    "A path segment @<scene id> right after /scenes names a scene by its id.",
    "",
    inScope ? "The scenes:" : "The episode:",
    JSON.stringify(inScope ?? episode, null, 2),
  ].join("\n");
}
