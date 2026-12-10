/**
 * Phoneme lip sync (M7.6): a line's mouth shapes from the phonemes Kokoro read
 * and the take's own voiced stretches, instead of from the letters of the text.
 *
 * The track is a string of mouth shapes, VIS_RATE a second over the line, in the
 * letters the stickman rig already reads ("a" an open mouth, "m" closed lips,
 * " " rest...), so the rig needs no change: the skit add-on hands it this string
 * in place of the line's text.
 */
import { quietRuns, SERIES_VOICE_RATE } from "./voice";

/** Mouth shapes a second in a track. */
export const VIS_RATE = 24;

/** IPA symbol -> the rig's letter for that mouth shape. */
const IPA: Record<string, string> = {};
const put = (letter: string, symbols: string) =>
  [...symbols].forEach((s) => (IPA[s] = letter));
put("a", "ɑaæʌɐ"); // ah
put("e", "ɛeəɜɚᵻkɡghŋʔx"); // eh (and the back of the mouth)
put("i", "iɪjy"); // ee
put("o", "oɔɒ"); // oh
put("u", "uʊwɯ"); // oo
put("m", "mbp"); // closed lips
put("f", "fv"); // lip on teeth
put("l", "lndtɾθðɫ"); // tongue up
put("s", "sz"); // teeth
put("r", "ɹrɝ"); // rounded r
put("j", "ʃʒʧʤ"); // sh
const VOWELS = new Set("ɑaæʌɐɛeəɜɚᵻiɪyoɔɒuʊɯɝ");

/** A phoneme string as weighted mouth shapes (vowels longer, a length mark longer still). */
export function phonemeShapes(
  phonemes: string,
): Array<{ v: string; w: number }> {
  const out: Array<{ v: string; w: number }> = [];
  for (const ch of phonemes) {
    if (ch === "ː") {
      if (out.length) out[out.length - 1]!.w += 0.5;
      continue;
    }
    const v = IPA[ch];
    if (v) out.push({ v, w: VOWELS.has(ch) ? 1 : 0.6 });
  }
  return out;
}

/**
 * The track for a stretch [a, b] (seconds) of a take: the phonemes spread over
 * its voiced time in order, rest where the take is quiet.
 */
export function visemeTrack(
  phonemes: string,
  take: Float32Array,
  a: number,
  b: number,
  rate = SERIES_VOICE_RATE,
): string {
  const n = Math.max(1, Math.round((b - a) * VIS_RATE));
  const quiet = quietRuns(take, rate)
    .map(([x, y]) => [Math.max(a, x), Math.min(b, y)] as [number, number])
    .filter(([x, y]) => y > x);
  const isQuiet = (t: number) => quiet.some(([x, y]) => t >= x && t < y);
  // voiced seconds up to t
  const voicedTo = (t: number) =>
    t - a - quiet.reduce((s, [x, y]) => s + clamp(t, x, y) - x, 0);
  const total = Math.max(1e-6, voicedTo(b));
  const shapes = phonemeShapes(phonemes);
  const weight = shapes.reduce((s, p) => s + p.w, 0);
  let track = "";
  for (let k = 0; k < n; k++) {
    const t = a + ((k + 0.5) / n) * (b - a);
    if (!shapes.length || isQuiet(t)) {
      track += " ";
      continue;
    }
    // where this moment falls in the phonemes, by weight
    const at = (voicedTo(t) / total) * weight;
    let s = 0;
    let v = shapes[shapes.length - 1]!.v;
    for (const p of shapes) {
      if (at < s + p.w) {
        v = p.v;
        break;
      }
      s += p.w;
    }
    track += v;
  }
  return track;
}

const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x));

/** Audio-energy fallback for a voice without local phonemes, including quiet ends. */
export function envelopeMouth(take: Float32Array): string {
  const hop = SERIES_VOICE_RATE / VIS_RATE;
  let track = "";
  for (let start = 0; start < take.length; start += hop) {
    const end = Math.min(start + hop, take.length);
    let power = 0;
    for (let i = start; i < end; i++) power += take[i]! ** 2;
    const rms = Math.sqrt(power / (end - start));
    track += rms < 0.008 ? " " : rms < 0.04 ? "m" : rms < 0.12 ? "e" : "a";
  }
  return track;
}
