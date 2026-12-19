import { z } from "zod";
import {
  SERIES_PLATFORM_PRESETS as presets,
  SERIES_PLATFORMS,
} from "@/series/platforms";
export const schedulerAccount = z.object({
  id: z.string().min(1).max(200),
  name: z.string().min(1).max(300),
  identifier: z.string().min(1).max(50),
  profile: z.string().max(300).nullish(),
});
export const deliveryAction = z.strictObject({
  action: z.enum(["check", "package", "handoff", "accounts", "schedule"]),
  account: schedulerAccount.optional(),
  confirmSchedule: z.literal(true).optional(),
  discloseAI: z.boolean().optional(),
  id: z.uuid(),
  revision: z.number().int().positive(),
  destination: z.enum(SERIES_PLATFORMS),
  evidence: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  rights: z.boolean().default(false),
});
export type DeliveryAction = z.infer<typeof deliveryAction>;
export type Notice = { blocking: boolean; where: string; message: string };
export type DeliveryReport = {
  evidence: string;
  notices: Notice[];
  files: string[];
  copy: string;
  folder?: string;
  receipt?: string;
  approved: boolean;
  schedulerEnabled?: boolean;
  accounts?: z.infer<typeof schedulerAccount>[];
  scheduled?: { account: string; at: string; postId: string | null };
};
export type DeliverySource = {
  aspect: string;
  seconds: number;
  handle?: string;
  accent?: string;
  scenes: { id: string; text: string; layout: string }[];
};
export function checkDelivery(
  source: DeliverySource,
  destination: DeliveryAction["destination"],
  files: string[],
  brand?: { handle?: string | null; accent?: string | null },
) {
  const notices: Notice[] = [];
  const flag = (where: string, message: string, blocking = false) =>
    notices.push({ where, message, blocking });
  const preset = presets[destination];
  if (source.aspect !== preset.aspect)
    flag(
      "video.mp4",
      "This cut is " +
        source.aspect +
        ". The " +
        preset.name +
        " preset recommends " +
        preset.aspect +
        ". Check cropping before upload.",
    );
  if (source.seconds > preset.maxSeconds)
    flag(
      "video.mp4",
      "Trim to " + preset.maxSeconds + " seconds for " + preset.name + ".",
      true,
    );
  if (
    (brand?.handle && source.handle !== brand.handle) ||
    (brand?.accent &&
      source.accent?.toLowerCase() !== brand.accent.toLowerCase())
  )
    flag(
      "Brand kit",
      "The rendered handle or accent differs from the campaign. Check the kit and render a new cut.",
      true,
    );
  if (!files.some((n) => /^thumbnail.*\.(png|jpg)$/.test(n)))
    flag(
      "Thumbnail",
      "Generate or restore a thumbnail for this version.",
      true,
    );
  for (const name of ["video.mp4", "title.txt", "description.txt"])
    if (!files.includes(name))
      flag(name, "Restore the missing file for this cut.", true);
  if (!files.some((n) => n.endsWith(".srt")))
    flag(
      "Captions",
      "No separate subtitle cues. Check on-screen text or export captions.",
    );
  let run = 0,
    previous = "";
  for (const scene of source.scenes) {
    run = previous === scene.layout ? run + 1 : 1;
    previous = scene.layout;
    if (run === 3)
      flag(
        scene.id,
        "Three similar layouts. Try a different shot in this scene.",
      );
    if (
      !scene.text.trim() ||
      /\b(?:TODO|TBD|lorem ipsum)\b|\{\{.+?\}\}/i.test(scene.text)
    )
      flag(scene.id, "Check empty text or unfinished placeholders.");
    if (/(?:^|\s)\S{28,}/u.test(scene.text))
      flag(scene.id, "Check long words against the caption safe area.");
  }
  return notices;
}
