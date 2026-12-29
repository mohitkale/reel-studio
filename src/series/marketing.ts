import { videoStoryboardSchema, type VideoStoryboard } from "../storyboard/schema";
import type { Reaction } from "./reaction";
import type { Marketing } from "../storyboard/marketing";
import { resultsByWindow, studyAds } from "./marketing-analysis";

type Channel = Marketing["platforms"][number];
type Treatment = Marketing["mix"][number];
type Cut = { day: number; date: string; treatment: Treatment; version: string; hook: string; call: string; reaction: Reaction["id"] };

const unique = (lines: string[]) => [...new Set(lines.map(s => s.trim()))];
const shorten = (s: string, n: number) =>
  s.length > n ? s.slice(0, n - 1).replace(/[\uD800-\uDBFF]$/, "").trimEnd() + "…" : s;

function socialCopy(platform: Channel, cut: Cut, source: VideoStoryboard, m: Marketing) {
  const [first, next, outcome] = source.scenes.slice(1, 4).map(s => s.narration);
  const proof = cut.treatment === "testimonial" && m.quote
    ? "“" + m.quote.words + "” — " + m.quote.credit
    : outcome;
  const angle = {demo:"Demo",cartoon:"Cartoon",lesson:"How to",testimonial:"In their words"}[cut.treatment];
  const title = shorten(cut.hook + " | " + source.title + " · " + angle, 100);
  const topic = source.title.replace(/[^\p{L}\p{N}_]/gu, "");
  const tags = unique([topic, ...(m.tags ?? []), {demo:"ProductDemo",cartoon:"Cartoon",lesson:"Tutorial",testimonial:"CustomerStory"}[cut.treatment]])
    .filter(t => t.length >= 2 && t.length <= 40);
  const platformTags = { shorts: ["Shorts"], reels: ["Reels"], tiktok: ["LearnOnTikTok"], x: [], linkedin: [] };
  const hashtags = unique([...platformTags[platform], ...tags]).slice(0, platform === "x" ? 1 : 4).map(t => "#" + t);
  const summary = {
    shorts: [cut.hook, first, next, proof, cut.call].join("\n"),
    reels: [cut.hook, "Save these steps for later.", "1. " + first, "2. " + next, proof, cut.call].join("\n"),
    tiktok: [cut.hook, "Watch the " + source.title + " " + cut.treatment + ".", cut.call].join(" "),
    linkedin: [cut.hook, source.title + " for " + m.audience, first + "\n" + next, proof, cut.call].join("\n\n"),
    x: [cut.hook, proof, cut.call].join("\n\n"),
  }[platform];
  return { platform, title, description: summary, tags, hashtags,
    caption: [summary, hashtags.join(" ")].join("\n\n"), thumbnailText: shorten(cut.hook, 40) };
}

function calendar(board: VideoStoryboard, m: Marketing) {
  const promo = board.pack!.promo!;
  const original = board.scenes[0]!;
  const name = board.title;
  const hooks = unique([original.narration, ...(m.hooks ?? []),
    "How does " + name + " work?", "Watch " + name + " in action.",
    "Try this in " + name + ".", "What happens inside " + name + "?",
    name + " in two steps.", "A quick tour of " + name + ".",
    "Where do you start with " + name + "?", "Let’s put " + name + " to work.",
    "Here’s how to get started.", "Can we do this differently?",
  ]).filter(h => h.length <= 60);
  const calls = unique([board.scenes[4]!.narration, ...(m.calls ?? []),
    "Try " + name + ".", "Save this walkthrough.", "What would you try first?"]);
  const reactions = [...new Set<Reaction["id"]>([original.staging!.reaction!.id, "aha", "double-take", "desk-sigh", "side-eye"])];
  const rows: Cut[] = [];
  const start = Date.parse(m.start);
  for (let i = 0; i < m.days; i++) {
    const cycle = Math.floor(i / m.mix.length);
    const treatment = m.mix[i % m.mix.length]!;
    // Offset the opening within each cycle so adjacent posts don't repeat it.
    const slot = i % m.mix.length;
    const pick = m.test ? i % 2 : cycle + Math.floor(slot * hooks.length / m.mix.length);
    const date = new Date(start + i * 86400000).toISOString().slice(0, 10);
    rows.push({ day: i + 1, date, treatment, version: m.test ? (pick ? "B" : "A") : String(i + 1),
      hook: hooks[m.test === "cta" ? 0 : pick % hooks.length]!,
      call: calls[m.test === "opening" ? 0 : m.test ? pick : (i + Math.floor(cycle / hooks.length)) % calls.length]!,
      reaction: reactions[m.test || promo.clips?.some(c => c.scene === promo.opening) ? 0 : i % reactions.length]!,
    });
  }
  return rows;
}

function direct(source: VideoStoryboard, cut: Cut, m: Marketing) {
  const board = structuredClone(source);
  const pack = board.pack!;
  const promo = pack.promo!;
  // Only the master holds references, measurements and recording preferences.
  delete pack.marketing;
  const lines = board.scenes;
  function say(i: number, text: string) {
    lines[i]!.narration = text;
    lines[i]!.headline = shorten(text, 60);
  }
  say(0, cut.hook);
  say(4, cut.call);
  const reaction = lines[0]!.staging!.reaction!;
  reaction.id = cut.reaction;
  if (cut.treatment === "cartoon") {
    // Keep the timing, words and cast. Let the second character answer the host.
    if (!promo.clips?.length) delete pack.promo;
    pack.stickLook = "cartoon";
    for (const i of [1, 3]) lines[i]!.staging!.speaker = promo.character;
  } else if (cut.treatment === "lesson") {
    for (const i of [1, 2]) {
      promo.demo[i - 1]!.label = "Step " + i;
      const instruction = (i === 1 ? "First. " : "Next. ") + lines[i]!.narration;
      if (instruction.length <= 60) say(i, instruction);
    }
    promo.demo[2]!.label = "Result";
  } else if (cut.treatment === "testimonial") {
    const quote = m.quote!;
    promo.demo[2]!.label = quote.credit;
    const spoken = "From " + quote.credit + ". “" + quote.words + "”";
    if (spoken.length > 60 && promo.clips?.some(c => !c.fallback && c.scene === promo.demo[2]!.scene))
      throw new Error("With recorded footage, keep the spoken quote and credit together under 60 characters.");
    say(3, spoken.length <= 60 ? spoken : quote.words);
  }
  return board;
}

/** Materialize just the requested day. A 30-day plan never duplicates media 30 times. */
export function marketingPlan(input: unknown, day = 1, destination?: Channel) {
  const board = videoStoryboardSchema.parse(input);
  const pack = board.pack;
  const m = pack?.marketing;
  if (!m || !pack.promo || pack.id !== "stickman-skit" || pack.acting !== "directed" ||
      !board.scenes[0]?.staging?.reaction || board.scenes.length !== 5 || pack.promo.demo.length !== 3 ||
      board.scenes.some(s => !s.staging || s.staging.locked || !s.narration.trim() || s.narration.length > 60) ||
      board.title.length > 26)
    throw new Error("Use the Marketing starter with a product name up to 26 characters and five unlocked lines up to 60 characters each.");
  if (!Number.isInteger(day) || day < 1 || day > m.days || (destination && !m.platforms.includes(destination)))
    throw new Error("Choose a scheduled day and platform.");
  const days = calendar(board, m);
  const cut = days[day - 1]!;
  const storyboard = direct(board, cut, m);
  const posts = m.platforms.map(platform => socialCopy(platform, cut, board, m));
  const selected = posts.find(p => p.platform === destination) ?? posts[0]!;
  const {title, description, hashtags, thumbnailText} = selected;
  storyboard.publish = { title, description, hashtags, thumbnailText };
  const inspiration = studyAds(m.references, storyboard.scenes.map(s => s.narration));
  const briefs = inspiration.suggestions.map((direction, index) => {
    const alternate = days[(day + index) % days.length]!;
    const hook = !inspiration.patterns.some(p => p.opening === "question") && !alternate.hook.endsWith("?")
      ? "How does " + board.title + " work?" : alternate.hook;
    return { direction, audience:m.audience, hook, call:alternate.call,
      demonstrate: board.scenes.slice(1,4).map(s => s.narration) };
  });
  return { days, cut, posts, inspiration:{ ...inspiration, briefs }, insights: resultsByWindow(m),
    storyboard: videoStoryboardSchema.parse(storyboard) };
}
