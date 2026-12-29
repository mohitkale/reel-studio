import type { Marketing, Observation } from "../storyboard/marketing";

const tokens = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
function phrases(text: string) {
  const words = tokens(text);
  return words.slice(4).map((_, i) => words.slice(i, i + 5).join(" "));
}

// Treat references only as data. No URLs, snippets or third-party claims feed the script.
export function studyAds(references: Marketing["references"] = [], own: string[] = []) {
  const patterns = references.map(({ label, text }) => {
    const lines = text.split(/[.!?\n]+(?:\s+|$)/).filter(Boolean);
    const opening = /^[^.!?\n]+[?]/.test(text) ? "question"
      : /^\d/.test(text) ? "number"
      : /^(watch|see|try|look|here|how to)\b/i.test(text) ? "demonstration" : "statement";
    const evidence = /\b(before|after|versus|vs)\b/i.test(text) ? "comparison"
      : /\b(step|click|drag|select|tap|first|next)\b/i.test(text) ? "walkthrough"
      : /\d/.test(text) ? "numeric claim" : "no explicit evidence";
    const close = /\b(sign up|register|subscribe|download|try|get|buy|join|start|visit)\b/i.test(lines.at(-1) ?? "")
      ? "direct invitation" : "open ending";
    const seen = new Set(phrases(text));
    const overlaps = own.flatMap((line, i) => phrases(line).some(p => seen.has(p)) ? [i + 1] : []);
    return { label, opening, evidence, close, words: tokens(text).length, overlaps };
  });
  const suggestions: string[] = [];
  if (patterns.length) {
    if (!patterns.some(p => p.opening === "question")) suggestions.push("Open with the viewer’s own problem as a question.");
    if (!patterns.some(p => p.evidence === "walkthrough")) suggestions.push("Show a real two-step walkthrough before the result.");
    if (!patterns.some(p => p.evidence === "comparison")) suggestions.push("Film the same task before and after using your product.");
    if (!patterns.some(p => p.close === "direct invitation")) suggestions.push("End with one action viewers can take.");
    if (!suggestions.length) suggestions.push("Test a two-character dialogue against your demonstration.");
  }
  return { patterns, suggestions };
}

function totals(rows: Observation[], metric: Marketing["metric"]) {
  const views = rows.reduce((sum, r) => sum + r.views, 0);
  const clicks = rows.reduce((sum, r) => sum + r.clicks, 0);
  const signups = rows.reduce((sum, r) => sum + r.signups, 0);
  const [num, den] = metric === "signups/clicks" ? [signups, clicks] : [clicks, views];
  return { posts: rows.length, views, clicks, signups, rate: den ? num / den : null };
}

export function resultsByWindow(m: Marketing) {
  const groups = new Map<string, Observation[]>();
  for (const row of m.results ?? []) {
    const key = row.platform + "/" + row.hours;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return Array.from(groups.values(), rows => {
    const { platform, hours } = rows[0]!;
    const metric = m.metric ?? "clicks/views";
    const overall = totals(rows, metric);
    if (!m.test) return { platform, hours, metric, overall,
      advice: "Several elements can vary here. Isolate one opening or CTA in a controlled test." };
    const a = totals(rows.filter(r => r.day % 2), metric);
    const b = totals(rows.filter(r => !(r.day % 2)), metric);
    const enough = Math.min(a.posts, b.posts) >= 3 && a.posts === b.posts;
    const advice = !enough ? "Collect equal samples with at least three posts per version in this window."
      : a.rate === null || b.rate === null ? "No eligible denominator for one version. Collect more observations."
      : a.rate === b.rate ? "Rates are tied. Test a different " + m.test + "."
      : "Retest " + (a.rate > b.rate ? "A" : "B") + " as the next control. Its observed rate is higher in this sample.";
    return { platform, hours, metric, overall, a, b, advice };
  });
}
