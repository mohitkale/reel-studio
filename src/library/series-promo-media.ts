import { z } from "zod";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { safeBytes } from "./series-media-slots";
import { promoFile, promoPin, cropNote } from "@/series/promo-media";
import type { SeriesEpisode, SeriesTimeline } from "@/series/schema";
import { ProviderError } from "@/providers/voice/types";
const stream = z.object({
  codec_type: z.string(),
  width: z.number().optional(),
  height: z.number().optional(),
  duration: z.coerce.number().optional(),
  side_data_list: z
    .array(z.object({ rotation: z.number().optional() }))
    .optional(),
});
const probe = z.object({
  streams: z.array(stream),
  format: z.object({ duration: z.coerce.number().optional() }),
});
const repair =
  "Relink an approved local file or choose the generated fallback.";
export function inspectPromoFile(root: string, src: string) {
  const file = promoFile.parse(src);
  try {
    const bytes = safeBytes(root, file, "/pack/promo/clips");
    if (!bytes) throw Error();
    const video = /\.(mp4|webm)$/i.test(file);
    const format = video
      ? /\.mp4$/i.test(file)
        ? "mov"
        : "matroska"
      : "image2pipe";
    const args = [
      "-v",
      "error",
      "-protocol_whitelist",
      "file",
      "-f",
      format,
      "-i",
      path.join(root, file),
    ];
    const meta = probe.parse(
      JSON.parse(
        execFileSync(
          "ffprobe",
          [...args, "-show_streams", "-show_format", "-of", "json"],
          {
            encoding: "utf8",
            timeout: 10000,
            stdio: ["ignore", "pipe", "pipe"],
          },
        ),
      ),
    );
    const v = meta.streams.find((s) => s.codec_type === "video");
    if (!v?.width || !v.height || v.width * v.height > 9000000) throw Error();
    const rotation =
      (((v.side_data_list?.find((s) => s.rotation)?.rotation ?? 0) % 360) +
        360) %
      360;
    const pin = promoPin.parse({
      file,
      width: rotation % 180 ? v.height : v.width,
      height: rotation % 180 ? v.width : v.height,
      rotation,
      duration: video ? (v.duration ?? meta.format.duration) : 0,
      audio: video && meta.streams.some((s) => s.codec_type === "audio"),
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
    if (video && pin.duration < 0.1) throw Error();
    execFileSync(
      "ffmpeg",
      [
        "-xerror",
        ...args,
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-t",
        "120",
        "-f",
        "null",
        "-",
      ],
      { timeout: 30000, stdio: ["ignore", "ignore", "pipe"] },
    );
    return pin;
  } catch {
    throw new ProviderError(
      "/pack/promo/clips: Missing or unreadable image or clip. Use a decodable file up to 120 seconds and 4096 pixels per side. " +
        repair,
      400,
    );
  }
}
export function checkPromoFiles(ep: SeriesEpisode, root?: string) {
  const scenes = new Set<string>();
  return (ep.promo?.clips ?? []).map((c, i) => {
    const at = "/pack/promo/clips/" + i;
    if (
      scenes.has(c.scene) ||
      (c.duration === 0
        ? c.start !== 0 || c.end !== 0
        : c.end - c.start < 0.1 || c.end > c.duration) ||
      (c.volume && (!c.audio || ep.promo?.sound === "silent"))
    )
      throw new ProviderError(
        at + ": Check the single source per scene, trim and audio settings.",
        400,
      );
    scenes.add(c.scene);
    if (c.fallback)
      return {
        scene: c.scene,
        substitution: "Generated fallback selected",
        approved: c.sha256,
      };
    if (!root)
      throw new ProviderError(
        at + ": Save the generated example first, then import the file.",
        400,
      );
    const pin = inspectPromoFile(root, c.file);
    if (Object.entries(pin).some(([k, v]) => c[k as keyof typeof pin] !== v))
      throw new ProviderError(at + ": Source changed. " + repair, 409);
    const scene = ep.scenes.find((s) => s.slug === c.scene);
    const element = scene?.compose?.elements.find(
      (e) => e.type === "media" && e.src === c.file,
    );
    if (
      !element ||
      element.type !== "media" ||
      element.start !== c.start ||
      element.trimEnd !== c.end
    )
      throw new ProviderError(
        at + ": Recompile the matching visual trim.",
        400,
      );
    return {
      scene: c.scene,
      source: pin,
      note: cropNote(c, c.scene === ep.promo!.opening),
      ready: true,
    };
  });
}
export function promoAudio(
  ep: SeriesEpisode,
  root: string,
  timeline: SeriesTimeline,
) {
  return (ep.promo?.clips ?? []).flatMap((c) => {
    const scene = ep.scenes.find((s) => s.slug === c.scene),
      t = timeline.scenes.find((s) => s.id === scene?.id);
    if (!t || c.fallback || !c.volume || !c.audio) return [];
    return [
      {
        file: path.join(root, c.file),
        gain: c.volume,
        start: c.start,
        duration: Math.min(t.dur, c.end - c.start),
        at: t.start,
        lines: t.lines.map((l) => ({ start: l.start, end: l.end })),
      },
    ];
  });
}
