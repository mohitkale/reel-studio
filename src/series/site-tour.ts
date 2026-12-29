import { z } from "zod";

// Geometry uses fractions of the captured page, independent of JPEG resizing.
const fraction = z.number().min(0).max(1);
export const siteRect = z.tuple([fraction, fraction, fraction, fraction]);
export const subject = z.enum([
  "heading", "problem", "tool", "before", "after", "result", "detail", "feature", "action",
]);
const target = z.strictObject({
  kind: subject.describe("Role of this visible piece of page copy."),
  text: z.string().trim().min(1).max(120).describe("Exact visible words from the captured page."),
  desktop: siteRect.optional().describe("Left, top, width and height as fractions of the desktop image."),
  phone: siteRect.optional().describe("Left, top, width and height as fractions of the phone image."),
});
export const siteTour = z.strictObject({
  phone: z.number().min(0.2).max(5).describe("Phone picture height divided by width."),
  desktop: z.number().min(0.2).max(5).describe("Desktop picture height divided by width."),
  accent: z.string().regex(/^#[a-fA-F0-9]{6}$/).optional().describe("Accent sampled from a prominent page element."),
  targets: z.array(target).min(1).max(32).describe("Visible controls, illustrations and results. Index from zero."),
});
export const citation = z.union([
  z.enum(["headline", "description", "name", "button", "features.0", "features.1",
    "features.2", "features.3", "features.4", "features.5"]),
  z.string().regex(/^target\.(?:[0-9]|[12][0-9]|3[01])$/),
]);
export const movements = ["intro", "problem", "tap", "compare", "detail", "scroll", "finish"] as const;
const move = z.enum(movements);
const index = z.number().int().min(0).max(31);
export const siteShot = z.strictObject({
  motion: move.describe("Shot composition and camera movement."),
  focus: index.optional().describe("Index in site.tour.targets to frame and point at."),
  before: index.optional().describe("Index of the original example for a before and after shot."),
  also: z.array(citation).max(2).optional().describe("Additional exact quotes spoken after this scene's headline."),
});
export type SiteShot = z.infer<typeof siteShot>;
export type Tour = z.infer<typeof siteTour>;

// The compiler only sends this shot's geometry and verified copy to COMPOSE.
export const siteCamera = z.object({
  motion: move,
  ratio: z.number().min(0.2).max(5),
  focus: siteRect.optional(),
  before: siteRect.optional(),
  note: z.string().max(120).optional(),
  event: z.number().min(0).max(2),
});

export const eventTime = {
  intro: 0.26, problem: 0.43, tap: 0.92, compare: 0.68, detail: 0.38, scroll: 0.23, finish: 0.52,
};

export function interaction(shot: SiteShot, still: boolean) {
  const { motion } = shot;
  if (still && motion !== "finish") return [];
  const type = {
    intro: "pop", problem: "flip", tap: "pop", compare: "chime",
    detail: "notif", scroll: "whoosh", finish: "bell",
  }[motion];
  return [[eventTime[motion], type, type === "pop" ? 0.72 : 0.45, 0.38]];
}

export function connectQuotes(lines: string[]) {
  return lines.map((text, i) => i === lines.length - 1 || /[.?!…]$/.test(text) ? text : text + ".").join(" ");
}

export function pronounce(text: string) {
  return text.replace(/\b(\d+(?:\.\d+)?)\s*(KB|MB|GB)\b/g, (_, amount: string, unit: string) => {
    const name = unit === "KB" ? "kilobyte" : unit === "MB" ? "megabyte" : "gigabyte";
    return amount + " " + name + (Number(amount) === 1 ? "" : "s");
  }).replace(/\b(Before|After) (?=\d)/g, "$1, ");
}

// The voice track owns the cut. Holds are just enough for an interaction
// and a glance, even when a label takes less than a second to pronounce.
export function tourTiming(text: string, shot: SiteShot, voiced: boolean) {
  const last = shot.motion === "finish";
  const floor = last ? 2.65 : shot.motion === "compare" ? 2.45 : 1.85;
  const words = text.split(/\s+/).length;
  return {
    lead: 0.14, tail: last ? 0.68 : 0.28,
    hold: voiced ? floor : Math.max(floor, 0.85 + words / 2.7),
  };
}
