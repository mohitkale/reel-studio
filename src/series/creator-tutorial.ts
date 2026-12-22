import { quickVisual } from "./reel-pace";
import { sceneSchema, type SeriesScene } from "./schema";
import { searchWord, suggestedVisual } from "./visual-suggestions";

export const tutorialExample = `Find every mention of delivery without scrolling.
On Windows, press Control F.
On a Mac, press Command F.
Type a word like delivery. Your browser highlights each match.
Press Enter to jump to the next match.`;

/** A shortcut or a spoken search is more useful than a generic title. */
export function creatorTutorial(lines: string[]): SeriesScene[] {
  const context = lines.join(" ");
  const query = lines.map(searchWord).find(Boolean);
  return lines.map((text, index) => {
    const last = index === lines.length - 1;
    const clause = text.split(/[.!?]\s|[,;]\s/)[0]!.replace(/[.!?]$/, "");
    const title = /press enter/i.test(text) ? "Enter" :
      clause.length <= 40 && clause ? clause :
      clause.slice(0, 39).replace(/\s+\S*$/, "").replace(/\s+(the|and|to|an?|without|of|in|your)$/i, "") + "…";
    const { compose, label } = suggestedVisual(title, text, index, "", context);
    const part = compose.elements[0]!;
    const keys = /^(Cmd|Ctrl) \+ /.test(label);
    const shortcut = keys && !label.includes(" / ");
    const platform = text.match(/\b(?:Windows|Mac(?:OS)?)\b/i)?.[0];
    const find = !index && query && /\b(find|search)\b/i.test(text) &&
      text.toLowerCase().includes(query.toLowerCase()) && /\b(browser|web page)\b/i.test(context);
    const card = find
      ? { recipe: "title-card", title: "Find “" + query + "”", illustration: { subject: "page-highlight", query, framing: "focus", still: true } }
      : shortcut
        ? { recipe: "title-card", title: label, kicker: platform, highlight: [label.split(" ").at(-1)] }
        : part;
    return sceneSchema.parse({
      id: "s" + String(index + 1).padStart(2, "0"),
      slug: "tutorial-" + (index + 1),
      format: "compose",
      lead: 0, tail: last ? 0.35 : 0.09,
      lines: [{ text }],
      compose: {
        set: { type: "night" }, ...quickVisual,
        elements: [{ ...card, type: "recipe", accent: "#79e7d6" }],
      },
      sfx: keys ? [[0.12, "type", 0.45, 0.25]] : last ? [[0.1, "chime", 0.48, 0.45]] : [],
    });
  });
}

export type ClipFraming = {
  fit: "cover" | "contain";
  focus: [number, number];
  start: number;
  trimEnd?: number;
};

export function defaultFraming(tutorial = false): ClipFraming {
  return { fit: tutorial ? "contain" : "cover", focus: [0.5, 0.5], start: 0 };
}

/** The stock stage is wide. Centre a portrait crop at full frame height.
 * The creator deliberately replaces the visual, keeping their voice and cues. */
export function placeCreatorClip(scene: SeriesScene, src: string, framing: ClipFraming): SeriesScene {
  if (framing.trimEnd !== undefined && framing.trimEnd <= framing.start)
    throw new Error("End the clip after its start.");
  const clip = /\.(mp4|webm)$/i.test(src);
  const punch = scene.slug.includes("meme");
  return sceneSchema.parse({
    ...scene, format: "compose", src: undefined, mediaSlot: undefined,
    hold: scene.hold === undefined ? undefined : Math.max(1, scene.hold),
    compose: {
      set: { type: "night" }, ...quickVisual,
      reframe: { scale: 1.8, focus: [960, 540] },
      elements: [{
        type: "media", src, x: 660, y: 0, w: 600, h: 1080, frame: "none",
        in: { t: 0, offset: -1 }, layer: "screen", ...framing,
        move: punch || (!clip && framing.fit === "cover") ? "zoom-in" : "none",
        amount: punch ? 0.26 : 0.1,
      }],
    },
  });
}
