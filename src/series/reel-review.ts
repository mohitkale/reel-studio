import { directorSound } from "./visual-director";
import { episodeSchema } from "./schema";

export function openingChoices(script: string, alternative: string, speed: number) {
  const original = script.trim().split(/\r?\n/)[0]!;
  const prefix = original.match(/^[\p{L}][\p{L}\p{M} ’'-]{0,23}:\s+/u)?.[0] ?? "";
  const edited = alternative.trim();
  return [original, edited && prefix && !edited.startsWith(prefix) ? prefix + edited : edited]
    .map((line) => {
      const spoken = line.slice(line.startsWith(prefix) ? prefix.length : 0);
      const seconds = spoken ? spoken.split(/\s+/).length / (2.75 * speed) : 0;
      return {
        line, seconds,
        script: script.replace(/\S[^\r\n]*/, () => line),
      };
    });
}

/** Suggestions only. Repetition can be intentional and a quiet cut can be final. */
export function reelAdvice(raw: unknown) {
  const ep = episodeSchema.safeParse(raw).data;
  if (!ep) return [];
  const { scenes, score } = ep;
  const notes: string[] = [];
  const music = score.musicVolume > 0 && (score.soundtrack || scenes.some((s) => s.world?.routine || s.director?.musicBed) || score.moments.some((m) => m.type !== "mute" && m.gain > 0) ||
    scenes.some(({ mood }) => mood && (mood.pad > 0 || mood.level > 0)));
  const effects = score.sfxVolume > 0 && scenes.some((s) => directorSound(s).length);
  if (!music && !effects && !ep.brand?.intro && !ep.brand?.outro)
    notes.push("No backing music or effects. Keep it quiet or raise Music groove and the music volume.");
  const repeated = new Set<string>();
  let cards = 0;
  for (const [i, scene] of scenes.entries()) {
    const line = scene.lines.map((l) => l.text).join(" ").toLowerCase().trim();
    const parts = scene.compose?.elements ?? [];
    const card = parts.find((e) => e.type === "recipe" && e.recipe === "title-card");
    const where = "Scene " + (i + 1);
    if (card?.type === "recipe" && card.recipe === "title-card") {
      if (/^(?:scene|slide|title)\s*#?\d+$/i.test(card.title))
        notes.push(where + " still has a placeholder. Give it a headline.");
      if (card.title.trim().toLowerCase() === line)
        notes.push(where + " repeats the entire narration as a headline. Try showing the result.");
      if (!card.illustration && !scene.director?.illustration && parts.length === 1) cards++;
    }
    if (line && repeated.has(line)) notes.push(where + " repeats an earlier line. Check the cut.");
    repeated.add(line);
  }
  if (cards > 1 && cards >= scenes.length / 2)
    notes.unshift("Most visuals are plain title cards. Replace one with a screen capture, drawing or clip.");
  return notes;
}
