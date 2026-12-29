import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { resolveSeriesTrack } from "./series-soundtrack";
import { hasSeriesRasters, resolveSeriesSlots } from "./series-media-slots";
import { ProviderError } from "@/providers/voice/types";
import {
  seriesAddons,
  seriesMediaFiles,
  episodeUsesDevanagari,
} from "@/series/project";
import type { SeriesEpisode } from "@/series/schema";
import {
  isCloudVoice,
  lineVoice,
  localHindiSpeech,
} from "@/series/voice-selection";
import { KOKORO_MODEL_FILES, voiceModelCacheDir } from "./voice-model";
import { readSeriesTake } from "./series-cloud-takes";

const exec = promisify(execFile);
const kit = "src/series/glimpse/kit";
interface Check {
  component: string;
  ready: boolean;
  remedy?: string;
}
export interface SeriesReadiness {
  ready: boolean;
  checks: Check[];
  mediaSlots?: ReturnType<typeof resolveSeriesSlots>["credits"];
}

async function nonempty(file: string) {
  const entry = await stat(file).catch(() => null);
  return Boolean(entry?.isFile() && entry.size);
}
async function commandCheck(
  component: string,
  command: string,
  args: string[],
  remedy: string,
): Promise<Check> {
  try {
    await exec(command, args, { timeout: 5000, windowsHide: true });
    return { component, ready: true };
  } catch {
    return { component, ready: false, remedy };
  }
}
async function fileCheck(
  component: string,
  dir: string,
  files: string[],
  remedy: string,
): Promise<Check> {
  const missing = (
    await Promise.all(
      [...new Set(files)].map(async (f) =>
        (await nonempty(path.resolve(dir, f))) ? null : f,
      ),
    )
  ).filter((f) => f !== null);
  return missing.length
    ? {
        component,
        ready: false,
        remedy: remedy + " Missing: " + missing.join(", "),
      }
    : { component, ready: true };
}
async function browserCheck(): Promise<Check> {
  let binary: string | undefined;
  try {
    const { resolveHeadlessShellPath } = await import("@hyperframes/engine");
    binary = resolveHeadlessShellPath();
    if (!binary) {
      const { default: puppeteer } = await import("puppeteer");
      binary = await puppeteer.executablePath();
    }
  } catch {
    /* An invalid explicit override must surface as missing. */
  }
  const remedy =
    "Set PRODUCER_HEADLESS_SHELL_PATH to an installed Chrome headless shell or run the browser setup.";
  return binary
    ? commandCheck("chrome", binary, ["--version"], remedy)
    : { component: "chrome", ready: false, remedy };
}

async function speechChecks(episode: SeriesEpisode): Promise<Check[]> {
  const voices = new Set<string>();
  const problems: string[] = [];
  for (const [i, scene] of episode.scenes.entries()) {
    if (scene.world?.storytime?.take) continue;
    for (const [j, line] of scene.lines.entries()) {
      const voice = lineVoice(episode, line.who);
      const text = line.say ?? line.text;
      const at = `scenes.${i}.lines.${j}`;
      if (isCloudVoice(voice)) {
        try {
          await readSeriesTake(voice, text, at);
        } catch {
          problems.push(at + ": restore the prepared local voice take.");
        }
      } else {
        voices.add(voice.voiceId);
        if (localHindiSpeech(voice, episode.language, text))
          problems.push(
            at +
              ": use a prepared Hindi take or English text for local Kokoro.",
          );
      }
    }
  }
  const checks: Check[] = [
    {
      component: "speech",
      ready: !problems.length,
      ...(problems.length ? { remedy: problems.join(" ") } : {}),
    },
  ];
  if (voices.size) {
    const cache = await voiceModelCacheDir();
    const files = [...KOKORO_MODEL_FILES] as string[];
    if (await nonempty(path.join(cache, "onnx/model.onnx")))
      files[files.length - 1] = "onnx/model.onnx";
    checks.push(
      await fileCheck(
        "kokoro",
        cache,
        files,
        "Restore the Kokoro cache or run npm run voice:download during setup.",
      ),
    );
    checks.push(
      await fileCheck(
        "voices",
        "node_modules/kokoro-js/voices",
        [...voices].map((v) => v + ".bin"),
        "Restore the bundled Kokoro voices or choose an installed voice.",
      ),
    );
  }
  return checks;
}

/** Read-only. Runs the same local executable and file checks before queueing and exporting. */
export async function seriesReadiness(
  episode: SeriesEpisode,
  dir: string,
  recordedTimeline = false,
): Promise<SeriesReadiness> {
  const [major, minor] = process.versions.node.split(".").map(Number);
  const nodeReady = major! > 24 || (major === 24 && minor! >= 15);
  const assets = [
    ...seriesMediaFiles(episode),
    ...[episode.brand?.intro, episode.brand?.outro].filter(
      (v) => v !== undefined,
    ),
  ];
  for (const scene of episode.scenes) {
    if (scene.format === "custom" && scene.src) assets.push(scene.src);
    if (scene.format === "thumb" && typeof scene.data.image === "string")
      assets.push(scene.data.image);
  }
  const checks: Check[] = [
    {
      component: "node",
      ready: nodeReady,
      ...(!nodeReady ? { remedy: "Use Node 24.15 or newer." } : {}),
    },
    ...(await Promise.all([
      commandCheck("ffmpeg", "ffmpeg", ["-version"], "Put FFmpeg on PATH."),
      commandCheck("ffprobe", "ffprobe", ["-version"], "Put FFprobe on PATH."),
      browserCheck(),
      fileCheck(
        "fonts",
        kit + "/fonts",
        [
          "bebas-neue.woff2",
          "caveat.woff2",
          "archivo-black-latin-400-normal.woff2",
          "jetbrains-mono-latin-500-normal.woff2",
          "instrument-serif-latin-400-italic.woff2",
          ...["Regular", "Medium", "SemiBold", "Bold"].map(
            (w) => "DMSans-" + w + ".ttf",
          ),
          ...(episodeUsesDevanagari(episode) ? ["NotoSansDevanagari.ttf"] : []),
        ],
        "Restore the bundled Series fonts.",
      ),
      fileCheck(
        "runtime",
        ".",
        [
          "public/reel-runtime/gsap.min.js",
          ...["kit", "root", "series", "glimpse"].map(
            (f) => kit + "/js/" + f + ".js",
          ),
          ...[
            "aspect.js",
            "runtime.js",
            "stickman.js",
            ...seriesAddons(episode),
          ].map((f) => "src/series/compose/" + f),
        ],
        "Restore the bundled Series runtime.",
      ),
      fileCheck("assets", dir, assets, "Restore the episode's local assets."),
    ])),
    ...(!recordedTimeline ? await speechChecks(episode) : []),
  ];
  if (episode.score.soundtrack && episode.score.musicVolume) {
    try {
      resolveSeriesTrack(episode, dir);
      checks.push({ component: "soundtrack", ready: true });
    } catch (e) {
      checks.push({
        component: "soundtrack",
        ready: false,
        remedy: (e as Error).message,
      });
    }
  }
  let mediaSlots;
  if (episode.scenes.some((s) => s.mediaSlot) || hasSeriesRasters(episode)) {
    try {
      const slots = resolveSeriesSlots(episode, dir);
      mediaSlots = slots.credits;
      checks.push({ component: "media slots", ready: true });
      for (const issue of slots.vectorFallbacks)
        checks.push({
          component: "Vector fallback · " + issue,
          ready: true,
          remedy: "Relink the pinned PNG to restore the original imagery.",
        });
    } catch (e) {
      checks.push({
        component: "media slots",
        ready: false,
        remedy: (e as Error).message,
      });
    }
  }
  return {
    ...(mediaSlots ? { mediaSlots } : {}),
    ready: checks.every((c) => c.ready),
    checks,
  };
}

export async function requireSeriesReadiness(
  episode: SeriesEpisode,
  dir: string,
  recordedTimeline = false,
) {
  const report = await seriesReadiness(episode, dir, recordedTimeline);
  if (!report.ready)
    throw new ProviderError(
      report.checks
        .filter((c) => !c.ready)
        .map((c) => c.component + ": " + c.remedy)
        .join("\n"),
      409,
    );
}
