/** Keep the text and its punctuation intact. Kokoro's style depends on take length. */
export function narrationPhrases(text: string): string[] {
  const words = text.trim().split(/\s+/);
  const phrases: string[] = [];
  let start = 0;
  while (start < words.length) {
    let end = start;
    let sentence = 0;
    let clause = 0;
    let length = 0;
    while (end < words.length && end - start < 26) {
      const word = words[end]!;
      length += word.length + 1;
      if (length > 176 && end > start) break;
      end++;
      // Keep a one-word address like "Ana!" with the sentence it introduces.
      if (
        /[?!…।]["'”’)]*$/.test(word) &&
        !(end === start + 1 && word.endsWith("!"))
      )
        break;
      if (end - start < 5) continue;
      if (
        /\.[”"')]*$/.test(word) &&
        !/^(?:[a-z]|dr|mr|mrs|ms|prof|e\.g|i\.e)\.$/i.test(word)
      )
        sentence = end;
      if (/[,;:—]$/.test(word)) clause = end;
    }
    if (end < words.length && !/[?!…।]["'”’)]*$/.test(words[end - 1]!)) {
      end = sentence || clause || end;
    }
    phrases.push(words.slice(start, end).join(" "));
    start = end;
  }
  return phrases;
}

/** A little extra space after a question or reveal, less inside a sentence. */
export function breathSeconds(text: string): number {
  if (/[?!…]["'”’)]*$/.test(text.trimEnd())) return 0.46;
  if (/[.।]["'”’)]*$/.test(text.trimEnd())) return 0.32;
  return 0.18;
}

/** A speed multiplier for a rushed take. Short interjections are intentionally quick. */
export function paceFactor(
  text: string,
  seconds: number,
  speed: number,
): number {
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  if (words < 7 || seconds <= 0) return 1;
  const wpm = (60 * words) / seconds;
  return wpm > 200 * speed ? Math.max(0.8, (180 * speed) / wpm) : 1;
}
