import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseWav, pcmToWav, TARGET_SAMPLE_RATE as rate } from "@/lib/wav";
import { proposeMusicRhythm } from "@/production/music-map";
import { ProviderError } from "@/providers/voice/types";
import { cinematicTrack, cinematicUpload } from "@/series/cinematic-track";
import type { SeriesEpisode } from "@/series/schema";
import { readTrackBytes } from "./series-media-slots";

const formats = new Map([
  [".wav", "wav"],
  [".mp3", "mp3"],
  [".flac", "flac"],
  [".ogg", "ogg"],
]);
const frameBytes = 4; // Stereo, 16-bit.
const hash = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");

/** Decode the first audio stream only. No file, playlist or network input. */
function decode(bytes: Buffer, format: string) {
  return new Promise<Buffer>((resolve, reject) => {
    const child = execFile(
      "ffmpeg",
      [
        "-v",
        "error",
        "-xerror",
        "-protocol_whitelist",
        "pipe",
        "-f",
        format,
        "-i",
        "pipe:0",
        "-map",
        "0:a:0",
        "-t",
        "181",
        "-ar",
        String(rate),
        "-ac",
        "2",
        "-f",
        "s16le",
        "pipe:1",
      ],
      { encoding: "buffer", timeout: 20_000, maxBuffer: 32 * 1024 * 1024 },
      (e, out) => {
        if (e)
          reject(
            new ProviderError(
              "Could not decode this local track. Check its extension, audio data and FFmpeg.",
              400,
            ),
          );
        else resolve(out);
      },
    );
    // Invalid or oversized inputs may cause ffmpeg to close stdin early.
    child.stdin?.on("error", () => {}).end(bytes);
  });
}

/** Keep one immutable, sample-addressable local copy. Never adopt an estimated grid silently. */
export async function importSeriesTrack(
  root: string,
  bytes: Buffer,
  ext: string,
) {
  const format = formats.get(ext);
  if (!format) return;
  if (bytes.length > 25 * 1024 * 1024)
    throw new ProviderError("Choose an audio file of 25 MB or less.", 400);
  const pcm = await decode(bytes, format);
  const frames = pcm.length / frameBytes;
  if (frames < rate || frames > rate * 180)
    throw new ProviderError("Choose a track between one and 180 seconds.", 400);
  const samples = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const l = pcm.readInt16LE(i * frameBytes);
    const r = pcm.readInt16LE(i * frameBytes + 2);
    samples[i] = (Math.abs(l) >= Math.abs(r) ? l : r) / 32768;
  }
  const grid = proposeMusicRhythm(samples, rate);
  const wav = pcmToWav(pcm, { channels: 2 });
  const file = "media/beat-" + hash(wav) + ".wav";
  const media = path.join(root, "media");
  if ((await lstat(root)).isSymbolicLink())
    throw new ProviderError("Choose a local episode folder.", 400);
  await mkdir(media, { recursive: true });
  if ((await lstat(media)).isSymbolicLink())
    throw new ProviderError("Choose a local media folder.", 400);
  try {
    await writeFile(path.join(root, file), wav, { flag: "wx" });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    const saved = readTrackBytes(root, file);
    if (!saved?.equals(wav))
      throw new ProviderError(
        "Stored audio changed. Restore the original track.",
        409,
      );
  }
  return cinematicUpload.parse({
    kind: "audio",
    src: file,
    durationSeconds: frames / rate,
    ...(grid ? { proposal: { ...grid, bpm: Math.min(180, grid.bpm) } } : {}),
  });
}

/** Resolve the creator's downbeat and the last complete beat. A short recording repeats on the grid. */
export function resolveSeriesTrack(episode: SeriesEpisode, root: string) {
  if (!episode.score.soundtrack || !episode.score.musicVolume) return;
  const { file, downbeat } = cinematicTrack.parse(episode.score.soundtrack);
  const bytes = readTrackBytes(root, file);
  if (!bytes || file !== "media/beat-" + hash(bytes) + ".wav")
    throw new ProviderError(
      "Local soundtrack is missing or changed. Restore the original track or use the generated score.",
      409,
    );
  const info = parseWav(bytes);
  if (
    info.dataOffset !== 44 ||
    info.sampleRate !== rate ||
    info.channels !== 2 ||
    info.bitsPerSample !== 16 ||
    info.dataLength + 44 !== bytes.length ||
    bytes.readUInt16LE(20) !== 1 ||
    info.dataLength % frameBytes
  )
    throw new ProviderError(
      "Reimport the local soundtrack through Series media.",
      400,
    );
  const start = Math.round(downbeat * rate);
  const interval = (60 * rate) / episode.score.bpm;
  const beats = Math.floor(
    (info.dataLength / frameBytes - start + 0.5) / interval,
  );
  if (beats < 1)
    throw new ProviderError(
      "Leave at least one full beat after the first downbeat.",
      400,
    );
  return bytes.subarray(
    44 + start * frameBytes,
    44 + (start + Math.round(interval * beats)) * frameBytes,
  );
}

/** Start a preview at its position in the same continuous audio used by export. */
export function seriesTrackMix(
  episode: SeriesEpisode,
  root: string,
  seconds: number,
  start = 0,
) {
  const loop = resolveSeriesTrack(episode, root);
  if (!loop) return;
  const intro = episode.scenes[0]?.world?.routine?.offset ?? 0;
  let offset = (Math.round(Math.max(0,start-intro) * rate) * frameBytes) % loop.length;
  const pcm = Buffer.alloc(Math.round(seconds * rate) * frameBytes);
  for (let i = Math.round(Math.max(0,intro-start)*rate)*frameBytes; i < pcm.length;) {
    i += loop.copy(pcm, i, offset);
    offset = 0;
  }
  return pcmToWav(pcm, { channels: 2 });
}
