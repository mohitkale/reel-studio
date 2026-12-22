import { directShots } from "./cinematic";
import { cinematicShot } from "./cinematic-schema";
import { sceneSchema, type SeriesEpisode, type SeriesScene } from "./schema";

export const montageExample = `My first run lasted ninety seconds.
I walked the rest of the way home.
The next morning, I ran ninety one.
That extra second was the win.`;

export const energies = ["Quiet", "Build", "Drive", "Suspense", "Voice only"] as const;
export type Energy = (typeof energies)[number];

const tempos = { Quiet: 82, Build: 106, Drive: 128, Suspense: 90, "Voice only": 100 };

const shots = [
  ["city", "neon", "tracking"],
  ["city", "neon", "pullback"],
  ["portal", "desert", "fpv-flight"],
  ["city", "desert", "crane"],
] as const;

/** Let the voice finish even if the take outlasts the estimated beat count. */
export function creatorMontage(lines: string[], energy: Energy = "Build"): SeriesScene[] {
  const bpm = tempos[energy];
  const entries = lines.map((text, index) => {
    const last = index === lines.length - 1;
    const [subject, environment, movement] = shots[last ? 3 : index % 3]!;
    const beats = Math.min(32, Math.max(2, Math.round(text.split(/\s+/).length * bpm / 180)));
    return {
      id: "s" + String(index + 1).padStart(2, "0"),
      shot: cinematicShot.parse({
        subject, environment, camera: { movement }, beats,
        light: last ? "dawn" : "midnight",
        effects: ["particles", "glow", "pulse", "haze"],
        cue: last ? "drop" : index === lines.length - 2 ? "rise" : "groove",
        transition: index === 0 ? "cut" : last ? "match" : "whip",
      }),
    };
  });
  const { scenes } = directShots(entries, {
    bpm, palette: energy === "Suspense" ? "noir" : "solar",
    motion: energy === "Quiet" ? 0.35 : 1,
  }, 216);
  return scenes.map(({ id, element, hold, sfx }, index) =>
    sceneSchema.parse({
      id, slug: "montage-" + (index + 1), format: "compose",
      compose: { set: { type: "dark" }, elements: [element], transition: "cut" },
      lines: [{ text: lines[index] }], lead: 0.06, tail: index === lines.length - 1 ? 0.48 : 0.1,
      hold, sfx,
    }),
  );
}

/** Apply to a new cut only. Changing the voice later must leave creator mixes intact. */
export function scoreCreatorReel(input: SeriesScene[], energy: Energy) {
  const suspense = energy === "Suspense";
  const off = energy === "Voice only";
  const quiet = energy === "Quiet";
  const score: SeriesEpisode["score"] = {
    bpm: tempos[energy],
    musicVolume: off ? 0 : quiet ? 0.22 : 0.42,
    sfxVolume: off ? 0 : quiet ? 0.36 : 0.54,
    moments: [],
  };
  const scenes = input.map((scene, i): SeriesScene => {
    if (off) return { ...scene, mood: undefined, sfx: [] };
    const arc = Math.floor((i / Math.max(1, input.length - 1)) * 2);
    const level = quiet ? 0 : energy === "Drive" ? 3 : suspense ? arc : 1 + arc;
    const mood = scene.mood ?? {
      level, pad: quiet ? 0.46 : 0.62, progression: suspense ? "dark" : quiet ? "warm" : "Am",
    };
    if (!quiet && input.length > 2 && i === input.length - 2)
      score.moments.push({
        scene: scene.id, type: "riser", from: "end", offset: -0.75,
        length: 0.75, toOffset: 0, gain: 0.44,
      });
    return { ...scene, mood };
  });
  return { score, scenes };
}
