/** Shared by the platform converter and the HyperFrames streaming encoder. */
export function platformVideoArgs(kbps: number, preset = "medium") {
  return [
    ...["-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p"],
    ...["-preset", preset, "-r", "30", "-g", "60"],
    ...["-b:v", `${kbps}k`, "-maxrate", `${Math.round(kbps * 1.5)}k`],
    ...["-bufsize", `${kbps * 2}k`],
  ];
}

export const platformHandler = (kbps: number) => "Reel Studio H264 " + kbps;

/**
 * Match only the producer's full-size SDR screenshot pipe. Leave probes,
 * audio passes, alternate codecs and unfamiliar producer versions alone.
 * Keep its JPEG → limited BT.709 conversion and its provenance metadata.
 */
export function platformStreamArgs(args: string[], kbps: number) {
  const input = [
    "-f",
    "image2pipe",
    "-vcodec",
    "mjpeg",
    "-framerate",
    "30",
    "-i",
    "-",
  ];
  const options = args.slice(input.length, -2);
  const preset = options[options.indexOf("-preset") + 1];
  if (
    !Number.isSafeInteger(kbps) ||
    kbps <= 0 ||
    !input.every((value, index) => args[index] === value) ||
    options.length % 2 !== 0 ||
    (preset !== "medium" && preset !== "slow") ||
    args.at(-2) !== "-y" ||
    !args.at(-1)?.endsWith(".mp4")
  )
    return args;
  const replace = new Map([
    ["-r", "30"],
    ["-c:v", "libx264"],
    ["-preset", preset],
    ["-crf", preset === "medium" ? "18" : "15"],
    ["-bf", "0"],
    ["-pix_fmt", "yuv420p"],
    ["-avoid_negative_ts", "make_zero"],
  ]);
  const keep = new Set([
    "-colorspace:v",
    "-color_primaries:v",
    "-color_trc:v",
    "-color_range",
    "-vf",
    "-video_track_timescale",
    "-metadata",
    "-movflags",
  ]);
  const retained: string[] = [];
  for (let i = 0; i < options.length; i += 2) {
    const key = options[i]!,
      value = options[i + 1]!;
    if (keep.has(key)) retained.push(key, value);
    else if (key === "-x264-params" && value.endsWith("colormatrix=bt709"))
      continue;
    else if (replace.get(key) === value) replace.delete(key);
    else return args;
  }
  if (replace.size || !retained.includes("bt709") || !retained.includes("-vf"))
    return args;
  // With B frames use MP4 edit lists (the platform default). Shifting DTS
  // to zero here would delay the first video frame relative to narration.
  return [
    ...input,
    ...platformVideoArgs(kbps, preset),
    ...retained,
    "-metadata:s:v:0",
    "handler_name=" + platformHandler(kbps),
    ...args.slice(-2),
  ];
}
