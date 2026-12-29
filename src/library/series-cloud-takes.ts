// Only prepareSeriesSpeech can reach a provider. Workers and previews use readSeriesTake.
import { createHash, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  seriesTakeDir as dir,
  seriesVoiceProfile,
} from "./series-voice-profile";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { getProvider } from "@/providers/voice/registry";
import { ProviderError } from "@/providers/voice/types";
import { parseWav, normalizeWavToTarget } from "@/lib/wav";
import { speechWordsSchema, speechWordsMatchText } from "@/lib/speech-words";
import type { SeriesEpisode } from "@/series/schema";
import {
  lineVoice,
  localHindiSpeech,
  isCloudVoice,
  type CloudVoice,
} from "@/series/voice-selection";

const hash = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
const key = (v: CloudVoice, t: string) =>
  hash([1, "mono-pcm16-24000", seriesVoiceProfile(v.provider), v, t]);
const file = (k: string) => path.join(dir(), k + ".json");
const takeSchema = z.object({
  audio: z.string(),
  checksum: z.string(),
  words: speechWordsSchema.optional(),
});
type Take = { wav: Buffer; words?: z.infer<typeof speechWordsSchema> };
async function read(k: string): Promise<Take | undefined> {
  try {
    const t = takeSchema.parse(JSON.parse(await fs.readFile(file(k), "utf8")));
    if (hash([t.audio, t.words]) !== t.checksum) return;
    const wav = Buffer.from(t.audio, "base64");
    const info = parseWav(wav);
    if (
      info.sampleRate !== 24000 ||
      info.channels !== 1 ||
      info.bitsPerSample !== 16 ||
      !info.dataLength ||
      info.dataLength % 2
    )
      return;
    return { wav, words: t.words };
  } catch (e) {
    if (e instanceof Error && "code" in e && e.code !== "ENOENT") throw e;
    return;
  }
}
export async function readSeriesTake(
  v: CloudVoice,
  text: string,
  location: string,
) {
  const take = await read(key(v, text));
  if (!take)
    throw new ProviderError(
      location +
        " has no reusable " +
        v.provider +
        " take. Review speech preflight and prepare this line.",
      409,
    );
  return take;
}
function requests(ep: SeriesEpisode) {
  return ep.scenes.flatMap((s, i) =>
    s.world?.storytime?.take ? [] : s.lines.flatMap((l, n) => {
      const v = lineVoice(ep, l.who);
      const text = l.say ?? l.text;
      return isCloudVoice(v)
        ? [
            {
              key: key(v, text),
              voice: v,
              text,
              path: `scenes.${i}.lines.${n}`,
            },
          ]
        : [];
    }),
  );
}
const unique = (ep: SeriesEpisode, line?: string) => [
  ...new Map(
    requests(ep)
      .filter((r) => !line || r.path === line)
      .map((r) => [r.key, r]),
  ).values(),
];
const permitSchema = z.strictObject({
  ticket: z.uuid(),
  revision: z.string().regex(/^[0-9a-f]{64}$/),
  maxRequests: z.number().int().min(0).max(200),
  providers: z.array(z.enum(["cartesia", "elevenlabs"])).max(2),
});
export { permitSchema };
export async function seriesSpeechPreflight(
  ep: SeriesEpisode,
  principal: string,
  line?: string,
) {
  const all = unique(ep, line),
    lines = [];
  for (const r of all)
    lines.push({
      path: r.path,
      text: r.text,
      provider: r.voice.provider,
      model: r.voice.modelId,
      language: r.voice.language,
      voiceId: r.voice.voiceId,
      cached: !!(await read(r.key)),
      configured: getProvider(r.voice.provider).isConfigured(),
    });
  const missing = lines.filter((r) => !r.cached);
  const ticket = randomUUID(),
    revision = hash([ep, all.map((r) => r.key)]),
    expires = Date.now() + 300_000;
  const providers = [...new Set(missing.map((r) => r.provider))];
  const permit = { ticket, revision, providers, maxRequests: missing.length };
  if (missing.length && missing.length <= 200) {
    await fs.mkdir(dir(), { recursive: true, mode: 0o700 });
    await fs.writeFile(
      path.join(dir(), ticket + ".grant"),
      JSON.stringify({ principal, expires, permit }),
      { flag: "wx", mode: 0o600 },
    );
  }
  return {
    lines,
    localLines: ep.scenes.flatMap((sc, i) =>
      sc.world?.storytime?.take ? [] : sc.lines.flatMap((l, j) => {
        const v = lineVoice(ep, l.who);
        return !isCloudVoice(v)
          ? [
              {
                path: `scenes.${i}.lines.${j}`,
                provider: "kokoro",
                voiceId: v.voiceId,
                language: "en",
                supported: !localHindiSpeech(v, ep.language, l.say ?? l.text),
              },
            ]
          : [];
      }),
    ),

    cacheHits: lines.length - missing.length,
    requests: missing.length,
    inputCharacters: missing.reduce((n, r) => n + [...r.text].length, 0),
    price: null,
    expires,
    permit,
  };
}
function tryTakeLock(file: string) {
  const db = new DatabaseSync(file, { timeout: 0 });
  try {
    db.exec("BEGIN IMMEDIATE");
    return db;
  } catch (e) {
    db.close();
    if (e instanceof Error && "errcode" in e && e.errcode === 5) return;
    throw e;
  }
}
export async function prepareSeriesSpeech(
  ep: SeriesEpisode,
  permit: z.infer<typeof permitSchema>,
  principal: string,
  reserve: (provider: CloudVoice["provider"]) => Promise<void>,
  signal?: AbortSignal,
  line?: string,
  checkAllowance?: (providers: CloudVoice["provider"][], count: number) => void,
) {
  permit = permitSchema.parse(permit);
  const all = unique(ep, line);
  if (hash([ep, all.map((r) => r.key)]) !== permit.revision)
    throw new ProviderError(
      "Episode changed. Review a fresh speech preflight.",
      409,
    );
  const missing = [];
  for (const r of all) if (!(await read(r.key))) missing.push(r);
  if (!missing.length) return { prepared: 0, reused: all.length };
  const grantPath = path.join(dir(), permit.ticket + ".grant");
  const grant = await fs
    .readFile(grantPath, "utf8")
    .then((v) => JSON.parse(v))
    .catch(() => null);
  if (
    !grant ||
    grant.principal !== principal ||
    grant.expires <= Date.now() ||
    grant.permit.revision !== permit.revision ||
    permit.maxRequests > grant.permit.maxRequests ||
    missing.length > permit.maxRequests ||
    missing.some(
      (r) =>
        !permit.providers.includes(r.voice.provider) ||
        !grant.permit.providers.includes(r.voice.provider),
    )
  )
    throw new ProviderError(
      "Missing, expired or insufficient speech consent. Review preflight again.",
      403,
    );
  checkAllowance?.(
    [...new Set(missing.map((r) => r.voice.provider))],
    missing.length,
  );
  if (missing.some((r) => !getProvider(r.voice.provider).isConfigured()))
    throw new ProviderError(
      "Configure the requested voice providers in Settings first.",
      409,
    );
  // Atomic one-shot claim across processes. Ambiguous errors require fresh consent.
  try {
    await fs.unlink(grantPath);
  } catch {
    throw new ProviderError("Speech consent already consumed.", 409);
  }
  let prepared = 0;
  for (const r of missing) {
    signal?.throwIfAborted();
    if (await read(r.key)) continue;
    // The OS releases SQLite locks even if the preparing process is killed.
    // Never unlink an active lock database or retry a failed owner's request.
    const lockPath = path.join(dir(), r.key + ".sqlite");
    const lock = tryTakeLock(lockPath);
    if (!lock) {
      const until = Math.min(grant.expires, Date.now() + 120_000);
      while (Date.now() < until) {
        await delay(100, undefined, { signal });
        if (await read(r.key)) break;
        const probe = tryTakeLock(lockPath);
        if (probe) {
          probe.close();
          break;
        }
      }
      if (await read(r.key)) continue;
      throw new ProviderError(
        r.path +
          " did not finish in another process. Review a fresh preflight.",
        409,
      );
    }
    try {
      if (await read(r.key)) continue;
      if (Date.now() >= grant.expires)
        throw new ProviderError("Speech consent expired.", 403);
      if (key(r.voice, r.text) !== r.key)
        throw new ProviderError(
          "Voice account changed. Review a new preflight.",
          409,
        );
      await reserve(r.voice.provider);
      if (key(r.voice, r.text) !== r.key)
        throw new ProviderError(
          "Voice account changed. Review a new preflight.",
          409,
        );
      seriesVoiceProfile(r.voice.provider, true);
      signal?.throwIfAborted();
      try {
        const result = await getProvider(r.voice.provider).synth!({
          ...r.voice,
          text: r.text,
          sampleRate: 24000,
          singleRequest: true,
          signal,
        });
        const wav = normalizeWavToTarget(result.wav, 24000),
          info = parseWav(wav);
        if (!(info.durationSeconds > 0) || info.dataLength % 2)
          throw new Error("Invalid audio");
        const aligned = speechWordsSchema.safeParse(result.words);
        const words =
          aligned.success &&
          aligned.data.every((w) => w.endSeconds <= info.durationSeconds) &&
          speechWordsMatchText(r.text, aligned.data)
            ? aligned.data
            : undefined;
        const audio = wav.toString("base64"),
          tmp = file(r.key) + "." + randomUUID();
        await fs.writeFile(
          tmp,
          JSON.stringify({ audio, words, checksum: hash([audio, words]) }),
          { mode: 0o600 },
        );
        await fs.rename(tmp, file(r.key));
        prepared++;
      } catch (e) {
        throw new ProviderError(
          r.path +
            " could not be prepared by " +
            r.voice.provider +
            ". Check credentials, quota and connection before approving a retry.",
          e instanceof ProviderError ? e.status : 502,
          r.voice.provider,
        );
      }
    } finally {
      lock.close();
    }
  }
  return { prepared, reused: all.length - prepared };
}

export async function cachedLineSample(ep: SeriesEpisode, line: string) {
  const r = requests(ep).find((r) => r.path === line);
  if (!r) throw new ProviderError("Select a cloud-voiced line.", 400);
  return (await readSeriesTake(r.voice, r.text, r.path)).wav;
}
