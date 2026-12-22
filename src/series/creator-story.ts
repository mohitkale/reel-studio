import { quickTiming, quickVisual } from "./reel-pace";
import type { SeriesEpisode } from "./schema";

type Scene = SeriesEpisode["scenes"][number];
type Composition = NonNullable<Scene["compose"]>;
type Post = { title?: string; credit?: string };

/** A single post or phone in a mixed explainer doesn't make the whole show a thread. */
export function storyFormat(base: SeriesEpisode) {
  const scenes = base.scenes.filter((s) => s.format === "compose");
  for (const format of ["story", "chat"] as const) {
    if (scenes.length && scenes.every((s) =>
      s.compose?.elements.some((e) => e.type === "recipe" && e.recipe === format),
    )) return format;
  }
}

/** "Update:" and "Comment:" start their own beats and remain in the spoken script. */
export function storyHeading(line: string, index: number, count: number, title?: string) {
  if (/^update\s*:/i.test(line)) return "Update";
  if (/^(comment|reply)\s*:/i.test(line)) return "Reader reply";
  if (!index) return title && !/^new episode$/i.test(title) ? title : "Original post";
  return `Thread · ${index + 1} of ${count}`;
}

/** No copied body or messages. The renderer reads the latest text and timing of each line. */
export function storyComposition(
  format: "story" | "chat",
  line: string,
  index: number,
  count: number,
  post: Post = {},
  cast: SeriesEpisode["cast"] = [],
): Composition {
  if (format === "chat") return {
    set: { type: "mesh", tint: "violet" },
    camera: [],
    elements: [{
      type: "recipe", recipe: "chat", theme: "imessage",
      ...(cast[0] ? { me: cast[0].id } : {}),
      ...(cast.length === 2 ? { name: cast[1]!.name } : {}),
    }],
  };
  const title = storyHeading(line, index, count, post.title?.trim());
  const reply = title === "Reader reply";
  return {
    set: { type: "satisfying", kind: "runner" },
    camera: [],
    elements: [{
      type: "recipe", recipe: "story",
      title: title.slice(0, 160),
      author: reply ? "u/reader" : "OP",
      theme: reply || title === "Update" ? "dark" : "light",
      ...(post.credit?.trim() ? { credit: post.credit.trim() } : {}),
    }],
  };
}

/** Guided creation takes a first-person script, one paragraph per scene. */
export function creatorStory(lines: string[], post: Post = {}): SeriesEpisode["scenes"] {
  return lines.map((text, index) => ({
    id: "s" + String(index + 1).padStart(2, "0"),
    slug: "post-" + (index + 1),
    format: "compose",
    lines: [{ text }],
    compose: { ...storyComposition("story", text, index, lines.length, post), ...quickVisual },
    ...quickTiming,
    data: {},
    sfx: [],
  }));
}
