/**
 * An episode outline, the short Markdown a series is planned from (the shape of
 * Glimpse's EP.md):
 *
 *   # S1E03 · The Engine Room — airs Thu 5 Nov 2026 · 5:29
 *   Covers: what happens in one tap, APIs (waiter analogy), ...
 *   Recap answers E02's call (...). Your call: ...? Cliffhanger: ... → S1E04 "Who Are You?"
 *   Hidden letter: **E** (s07, fridge magnet)
 *   ## Real facts (public sources)
 *   | Claim | Source |
 *
 * Only the title is required. Everything else is optional and the whole text
 * also goes to the writer as it is, so a free-form outline works too.
 */
export interface SeriesOutline {
  /** "S1E03" when the heading says so. */
  code?: string;
  season?: number;
  number?: number;
  title: string;
  /** Target length in seconds, from "5:29" or "5 minutes". */
  seconds?: number;
  covers?: string;
  recap?: string;
  call?: string;
  cliffhanger?: string;
  /** The hidden letter of the season puzzle, when the series has one. */
  letter?: string;
  facts: Array<{ claim: string; source: string }>;
  /** The outline as written. */
  text: string;
}

const clean = (s: string) => s.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

/** Only read the heading or an explicit time cue. Facts may contain times too. */
function durationIn(text: string) {
  const clock = /\b(\d{1,3}):([0-5]\d)\b/.exec(text);
  if (clock) return { value: +clock[1]! * 60 + +clock[2]!, raw: clock[0] };
  const unit = /\b(?:(\d{1,3}(?:\.\d+)?)\s*[- ]?\s*(?:min(?:ute)?s?|m)\b(?:\s+(?:and\s+)?)?)?(\d{1,4})\s*[- ]?\s*(?:sec(?:ond)?s?|s)\b/i.exec(text);
  if (unit) return { value: Math.round(Number(unit[1] ?? 0) * 60 + +unit[2]!), raw: unit[0] };
  const minutes = /\b(\d{1,3}(?:\.\d+)?)\s*[- ]?\s*(?:min(?:ute)?s?|m)\b/i.exec(text);
  if (minutes) return { value: Math.round(+minutes[1]! * 60), raw: minutes[0] };
}

/** The sentence or clause that starts with a label ("Your call: ...?"). */
function labelled(text: string, label: RegExp): string | undefined {
  const m = label.exec(text);
  if (!m) return undefined;
  const rest = text.slice(m.index + m[0].length);
  // up to the next labelled clause or the end of the paragraph
  const end = rest.search(
    /\n\s*\n|(?:^|(?<=[.;?!])\s+)(?:Your call|Cliffhanger|Recap|Covers|Hidden letter)\b/i,
  );
  const value = clean(end >= 0 ? rest.slice(0, end) : rest);
  return value.replace(/^[:\s-]+/, "") || undefined;
}

export function parseSeriesOutline(text: string): SeriesOutline {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const headingLine =
    lines.find((l) => /^#\s+/.test(l)) ??
    lines.find((l) => l.trim()) ??
    "Untitled episode";
  const heading = clean(headingLine.replace(/^#+\s*/, ""));
  const code = /\bS(\d{1,2})\s*E(\d{1,3})\b/i.exec(heading);
  // "S1E03 · The Engine Room — airs ... · 5:29": the title is the part after the code
  const time = durationIn(heading);
  const cue = text.match(/(?:^|\n|,)\s*(?:duration|target(?: length)?|length|runtime|aim for|make (?:it|this))\s*[:=-]?\s*([^\n]+)/i);
  const duration = time ?? durationIn(cue?.[1] ?? "") ??
    durationIn(text.match(/,\s*(\d+(?:\.\d+)?\s*(?:minutes?|mins?|seconds?|secs?))\s*$/im)?.[1] ?? "");
  const cleanHeading = time && heading.endsWith("(" + time.raw + ")")
    ? heading.slice(0, -time.raw.length - 2).trim()
    : heading;
  const parts = cleanHeading
    .split(/\s+[·|—–-]\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const title =
    parts.find(
      (p) =>
        !/^S\d+\s*E\d+$/i.test(p) &&
        !/^airs\b/i.test(p) &&
        p !== time?.raw,
    ) ?? heading;
  const facts: SeriesOutline["facts"] = [];
  for (const l of lines) {
    const cells = l
      .split("|")
      .map((c) => c.trim())
      .filter((c, i, a) => i > 0 && i < a.length - 1);
    if (
      cells.length >= 2 &&
      !/^-+$/.test(cells[0]!) &&
      !/^claim$/i.test(cells[0]!)
    )
      facts.push({ claim: clean(cells[0]!), source: clean(cells[1]!) });
  }
  const body = lines.filter((l) => !l.trim().startsWith("|")).join("\n");
  const letter = /Hidden letter:\s*\**([A-Z])\**/i.exec(text);
  return {
    code: code ? `S${+code[1]!}E${code[2]!.padStart(2, "0")}` : undefined,
    season: code ? +code[1]! : undefined,
    number: code ? +code[2]! : undefined,
    title: title.replace(/\s+[—–-]\s+airs\b.*$/i, "").trim(),
    seconds: duration?.value || undefined,
    covers: labelled(body, /\bCovers\s*:/i),
    recap: labelled(body, /\bRecap\b/i),
    call: labelled(body, /\bYour call\s*:/i),
    cliffhanger: labelled(body, /\bCliffhanger\s*:/i),
    letter: letter?.[1]?.toUpperCase(),
    facts,
    text: text.trim(),
  };
}
