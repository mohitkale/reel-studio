/**
 * Minimal WAV (RIFF/PCM) utilities shared by the voice pipeline.
 *
 * The provider layer normalizes every vendor's audio to a 16-bit PCM WAV at
 * 44100 Hz. These helpers parse that WAV to measure exact duration (so caption
 * timing can be derived) and build WAVs from raw PCM or silence.
 */

export const TARGET_SAMPLE_RATE = 44100;
export const TARGET_BITS_PER_SAMPLE = 16;
export const TARGET_CHANNELS = 1;

export interface WavInfo {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  /** Byte offset where the data chunk's samples begin. */
  dataOffset: number;
  /** Number of bytes in the data chunk. */
  dataLength: number;
  /** Duration in seconds, derived from the data chunk size. */
  durationSeconds: number;
}

function readTag(buf: Buffer, offset: number) {
  return buf.toString("ascii", offset, offset + 4);
}

/**
 * Parse a WAV buffer's header and locate the data chunk. Throws if the buffer
 * is not a PCM WAV. Tolerates extra chunks (LIST, fact, etc.) before `data`.
 */
export function parseWav(buf: Buffer): WavInfo {
  if (
    buf.length < 12 ||
    readTag(buf, 0) !== "RIFF" ||
    readTag(buf, 8) !== "WAVE"
  ) {
    throw new Error("Not a RIFF/WAVE file");
  }

  let offset = 12;
  let fmt:
    | {
        audioFormat: number;
        channels: number;
        sampleRate: number;
        bitsPerSample: number;
      }
    | undefined;
  let dataLength: number | undefined;
  let dataOffset = 0;

  while (offset + 8 <= buf.length) {
    const id = readTag(buf, offset);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;

    if (id === "fmt ") {
      fmt = {
        audioFormat: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      // Clamp to the actual bytes present in case the header over-reports.
      dataLength = Math.min(size, buf.length - body);
      dataOffset = body;
      break;
    }

    // Chunks are word-aligned (padded to even length).
    offset = body + size + (size % 2);
  }

  if (!fmt) throw new Error("Missing fmt chunk");
  if (dataLength === undefined) throw new Error("Missing data chunk");

  const bytesPerSample = fmt.bitsPerSample / 8;
  const bytesPerFrame = bytesPerSample * fmt.channels;
  const durationSeconds =
    bytesPerFrame > 0 ? dataLength / (fmt.sampleRate * bytesPerFrame) : 0;

  return {
    sampleRate: fmt.sampleRate,
    channels: fmt.channels,
    bitsPerSample: fmt.bitsPerSample,
    dataOffset,
    dataLength,
    durationSeconds,
  };
}

/** Build a canonical 44-byte WAV header for the given PCM parameters. */
function wavHeader(opts: {
  dataLength: number;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
}): Buffer {
  const { dataLength, sampleRate, channels, bitsPerSample } = opts;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = channels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;

  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + dataLength, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // PCM fmt chunk size
  header.writeUInt16LE(1, 20); // audio format = PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(dataLength, 40);
  return header;
}

/** Wrap raw PCM samples in a WAV container. */
export function pcmToWav(
  pcm: Buffer,
  opts?: { sampleRate?: number; channels?: number; bitsPerSample?: number },
): Buffer {
  const sampleRate = opts?.sampleRate ?? TARGET_SAMPLE_RATE;
  const channels = opts?.channels ?? TARGET_CHANNELS;
  const bitsPerSample = opts?.bitsPerSample ?? TARGET_BITS_PER_SAMPLE;
  return Buffer.concat([
    wavHeader({ dataLength: pcm.length, sampleRate, channels, bitsPerSample }),
    pcm,
  ]);
}

/** Build a silent 16-bit PCM WAV of the given duration (used for placeholder takes). */
export function makeSilentWav(
  seconds: number,
  opts?: { sampleRate?: number; channels?: number },
): Buffer {
  const sampleRate = opts?.sampleRate ?? TARGET_SAMPLE_RATE;
  const channels = opts?.channels ?? TARGET_CHANNELS;
  const frames = Math.max(0, Math.round(seconds * sampleRate));
  const pcm = Buffer.alloc(frames * channels * (TARGET_BITS_PER_SAMPLE / 8));
  return pcmToWav(pcm, { sampleRate, channels });
}

/** Linear resample mono Float32 samples from srcRate to dstRate. */
export function resampleLinear(
  input: Float32Array,
  srcRate: number,
  dstRate: number,
): Float32Array {
  if (srcRate === dstRate || input.length === 0) return input;
  const ratio = srcRate / dstRate;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(i0 + 1, input.length - 1);
    const frac = pos - i0;
    out[i] = input[i0] * (1 - frac) + input[i1] * frac;
  }
  return out;
}

/** Zeroth-order modified Bessel function of the first kind (for the Kaiser window). */
function besselI0(x: number): number {
  let sum = 1;
  let term = 1;
  const q = (x * x) / 4;
  for (let k = 1; k < 32; k++) {
    term *= q / (k * k);
    sum += term;
    if (term < sum * 1e-12) break;
  }
  return sum;
}

/**
 * Band-limited resampling: a Kaiser-windowed sinc low-pass at the lower of the
 * two Nyquist frequencies. Linear interpolation from 24 kHz speech to 44.1 kHz
 * leaves mirror images above 12 kHz about 20 dB under the voice, which is heard
 * as a metallic hiss; this keeps them more than 70 dB down. Deterministic and
 * dependency-free.
 */
export function resampleSinc(
  input: Float32Array,
  srcRate: number,
  dstRate: number,
  halfTaps = 32,
): Float32Array {
  if (srcRate === dstRate || input.length === 0) return input;
  const ratio = srcRate / dstRate;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLength);
  // Cut a little below the lower Nyquist so the transition band stays inside it.
  const cutoff = 0.94 * Math.min(1, dstRate / srcRate);
  const beta = 8.6;
  const norm = besselI0(beta);
  const span = halfTaps / cutoff;
  for (let i = 0; i < outLength; i++) {
    const center = i * ratio;
    const first = Math.max(0, Math.ceil(center - span));
    const last = Math.min(input.length - 1, Math.floor(center + span));
    let acc = 0;
    let weight = 0;
    for (let j = first; j <= last; j++) {
      const t = (j - center) * cutoff;
      const w = t / halfTaps;
      if (w <= -1 || w >= 1) continue;
      const sinc = t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
      const k = (besselI0(beta * Math.sqrt(1 - w * w)) / norm) * sinc;
      acc += input[j]! * k;
      weight += k;
    }
    out[i] = weight !== 0 ? acc / weight : 0;
  }
  return out;
}

function pcm16ToFloat(pcm: Buffer, channels: number): Float32Array {
  const frames = Math.floor(pcm.length / (2 * channels));
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let sample = 0;
    for (let c = 0; c < channels; c++) {
      sample += pcm.readInt16LE((i * channels + c) * 2) / 32768;
    }
    out[i] = sample / channels;
  }
  return out;
}

function floatToPcm16(samples: Float32Array): Buffer {
  const buf = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s < 0 ? s * 0x8000 : s * 0x7fff), i * 2);
  }
  return buf;
}

/**
 * Convert a PCM WAV to the pipeline target (mono 16-bit @ TARGET_SAMPLE_RATE).
 * No-op when already in that format. Used when a vendor returns a free-tier
 * sample rate (e.g. ElevenLabs wav_24000) that still needs to match Cartesia/etc.
 */
export function normalizeWavToTarget(
  wav: Buffer,
  targetRate = TARGET_SAMPLE_RATE,
): Buffer {
  const info = parseWav(wav);
  if (
    info.sampleRate === targetRate &&
    info.channels === TARGET_CHANNELS &&
    info.bitsPerSample === TARGET_BITS_PER_SAMPLE
  ) {
    return wav;
  }
  if (info.bitsPerSample !== 16) {
    throw new Error(
      `Unsupported WAV bit depth ${info.bitsPerSample}; expected 16-bit PCM`,
    );
  }
  const pcm = wav.subarray(info.dataOffset, info.dataOffset + info.dataLength);
  const mono = pcm16ToFloat(pcm, info.channels);
  const resampled = resampleLinear(mono, info.sampleRate, targetRate);
  return pcmToWav(floatToPcm16(resampled), {
    sampleRate: targetRate,
    channels: TARGET_CHANNELS,
    bitsPerSample: TARGET_BITS_PER_SAMPLE,
  });
}
