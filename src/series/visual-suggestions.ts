/** Local recipes only show words supplied by the creator. A brief can guide
 * the illustration choice without appearing on screen as instructions. */
function illustrationFor(text: string, context: string) {
  const topics = [
    ["tech", /\b(app|software|api|code|website|server|browser|keyboard|shortcut|tabs?|computer|address bar|web page|press enter|signups?|database|cache|phone)\b/i],
    ["food", /\b(recipe|kitchen|food|cook|coffee|bake|bread|flour)\b/i],
    ["science", /\b(science|moon|earth|planet|atom|experiment|physics|gravity|astronomy)\b/i],
    ["travel", /\b(train|flight|hotel|journey|trip|travel|airport)\b/i],
    ["business", /\b(cost|price|budget|revenue|sales|money|profit)\b/i],
    ["sports", /\b(sports?|cricket|football|soccer|stadium|goalkeeper|basketball|tennis)\b/i],
    ["language", /\b(phrase|meaning|grammar|vocabulary|translation)\b/i],
    ["craft", /\b(craft|wood|repair|paint|knit|sew)\b/i],
  ] as const;
  // Independent evidence wins. Ambiguous nouns alone should never switch domains.
  const hits = topics.filter(([, pattern]) => pattern.test(text));
  if (hits.length === 1) return hits[0]![0];
  if (hits.length > 1) return;
  const related = [
    ["sports", /\b(match(?:es)?|score|pitch|league table)\b/i],
    ["science", /\bstars?\b/i],
    ["tech", /\b(find|search|matches|keys?|click|scroll)\b/i],
  ] as const;
  const domains = topics.filter(([, pattern]) => pattern.test(context));
  if (domains.length !== 1) return;
  return related.find(([domain, cue]) =>
    domains[0]![0] === domain && cue.test(text),
  )?.[0];
}

/** Parse literal key combinations, never infer a shortcut from a topic. */
function shortcuts(text: string) {
  const found = text.matchAll(/\b(command|cmd|control|ctrl)(?:\s*[, +]\s*(?:and\s+)?(shift|option|alt))?\s*[, +]\s*(?:and\s+)?([a-z0-9])\b/gi);
  return [...found].map((match) => {
    const [, first, modifier, key] = match;
    // Bind each platform to its own shortcut, even when both share one sentence.
    const platform = text.slice(match.index + match[0].length).match(/^\s+on\s+(?:a\s+)?(macOS|Mac|Windows)\b/i)?.[1] ??
      text.slice(0, match.index).match(/\b(macOS|Mac|Windows)[,:]?\s+(?:(?:press|use)\s+)?$/i)?.[1];
    const command = /^c(?:ommand|md)$/i.test(first!);
    const name = command ? "Cmd" : "Ctrl";
    const extra = modifier && modifier[0]!.toUpperCase() + modifier.slice(1).toLowerCase();
    const keys = [name, extra, key!.toUpperCase()].filter(Boolean).join(" + ");
    return { name, keys, side: { title: keys, ...(platform ? { sub: platform } : {}) } };
  });
}

function tabAction(text: string, context: string) {
  if (!/\btabs?\b/i.test(text) || /\b(?:bar|guitar|restaurant) tabs?\b/i.test(text)) return;
  const script = text + " " + context;
  if (!/\bbrowser\b/i.test(script) &&
    !shortcuts(script).some(({ keys }) => keys.endsWith(" + Shift + T"))) return;
  if (/\b(?:reopen(?:ing|ed)?|restore[sd]?|restoring|bring(?:ing)? (?:\w+ ){0,3}back)\b/i.test(text))
    return "tab-restore";
  if (/\b(?:close[ds]?|closing|lost)\b/i.test(text)) return "tab-close";
}

/** Only repeat an explicit, complete example word from narration. */
export function searchWord(line: string) {
  return line.match(/\b(?:type|enter) (?:a |the )?(?:word|term) (?:like|such as) ([\p{L}\p{N}]{1,12})(?=[.,!?;:](?:\s|$)|$)/iu)?.[1] ??
    line.match(/\b(?:type|enter) (?:(?:the )?(?:word|term) )?["“'‘]([\p{L}\p{N}]{1,12})["”'’]/iu)?.[1];
}

function searchAction(text: string, context: string, query?: string) {
  const script = text + " " + context;
  if (!/\b(?:browser|web page|press enter|find on page|(?:command|cmd|control|ctrl)\s*\+?\s*f)\b/i.test(script)) return;
  if (/\b(?:next match|between matches|search results?)\b/i.test(text)) return "page-match";
  if (/\bhighlight(?:s|ed|ing)? (?:each |all |the )?match(?:es)?\b/i.test(text) ||
    (query && /\b(?:find|search)\b/i.test(script))) return "page-highlight";
  if (/\b(?:find|search)\b/i.test(text)) return "page-search";
}

/** Recognise the requested action before looking for a broad topic. */
function drawingFor(brief: string) {
  if (/\b(?:phone|mobile|screen)\b/i.test(brief) && /\b(?:dots?|updates?|loading)\b/i.test(brief))
    return "updates";
  if (/\bthird (?:card|profile|account)\b/i.test(brief) && /\b(?:pair|match\w*|behind|reveal)\b/i.test(brief))
    return "reveal";
  const people = /\b(?:profiles?|avatars?|accounts?|faces?)\b/i.test(brief);
  const list = /\b(?:signup|sign-up|guest|address|email|contact) list\b/i.test(brief);
  if (people && list && /\bquestion\b/i.test(brief)) return "identity-check";
  if (list) return "guest-list";
  if (people && /\b(?:two|pair|side by side|both)\b/i.test(brief)) {
    if (/\b(?:pause|freeze|suspend)\b/i.test(brief)) return "paused";
    if (/\b(?:identical|matching|same|duplicate)\b/i.test(brief)) return "profiles";
  }
  if (/\bquestion mark\b/i.test(brief)) return "question";
}

export function suggestedVisual(title: string, narration: string, index: number, brief = "", context = "") {
  const text = [title, narration, brief].join(" ");
  const topic = illustrationFor(text, context);
  const accent = ["#79e7d6", "#ffcc69", "#b6b5ff"][index % 3]!;
  const line = narration.trim().replace(/\s+/g, " ");
  const keys = shortcuts(line);
  const tab = !keys.length && topic === "tech" ? tabAction(text, context) : undefined;
  const query = searchWord(line);
  const search = !keys.length && (!topic || topic === "tech") ? searchAction(text, context, query) : undefined;
  const bar = /\b(?:address|url|location) bar\b/i;
  const address = !keys.length && (!topic || topic === "tech") && bar.test(text + " " + context)
    ? /\b(?:type|paste|enter|replace|selected|highlighted)\b/i.test(text) &&
      /\b(?:address|url|link|new one|web site|website)\b/i.test(text)
      ? "address-entry"
      : bar.test(text) ? "address-bar" : undefined
    : undefined;
  const drawing = drawingFor(brief) ?? tab ?? address ?? search;
  const subject = drawing ?? topic;
  const pair = keys.length === 2 && keys[0]!.name !== keys[1]!.name && title.length <= 40;
  const points = line.split(/\s*(?:→|;)\s*/);
  const list = points.length >= 2 && points.length <= 5 && points.every((p) => p && p.length <= 22) && title.length <= 50;
  // Only show a definition when the creator defines the supplied headline.
  const definition = line.match(/^(.{1,28}?)\s+(?:means|stands for)\s+(.{1,120})$/i);
  const meaning = definition && definition[1]!.toLowerCase() === title.trim().toLowerCase()
    ? definition[2] : undefined;
  const framing = subject === "tab-restore" ? "focus" : [undefined, "reverse", "focus"][index % 3];
  const illustration = {
    subject,
    ...(framing ? { framing } : {}),
    ...(subject === "page-highlight" && query ? { query } : {}),
  };
  const platform = keys[0]?.side.sub;
  const recipe = drawing
    ? { recipe: "title-card", title, illustration }
    : pair
    ? { recipe: "versus", left: keys[0]!.side, right: keys[1]!.side, verdict: title }
    : keys.length === 1
    ? { recipe: "title-card", title: keys[0]!.keys, sub: title,
      ...(platform && !title.toLowerCase().includes(platform.toLowerCase()) ? { kicker: platform } : {}) }
    : list
    ? { recipe: "steps", title, steps: points.map((point) => ({ title: point })) }
    : meaning && title.length <= 28
    ? { recipe: "definition", term: title, meaning }
    : subject
    ? { recipe: "title-card", title, illustration }
    : { recipe: "title-card", title };
  return {
    review: !drawing && recipe.recipe === "title-card" && keys.length !== 1,
    label: drawing ? drawing.replaceAll("-", " ") : pair || keys.length === 1 ? keys.map((key) => key.keys).join(" / ") :
      list ? "Step by step" : recipe.recipe === "definition" ? "Definition" :
      subject ? "Illustrated · " + subject : "Headline",
    compose: {
      set: { type: tab || search || address ? "night" : ["night", "blueprint", "stage"][index % 3]! },
      transition: index ? "fade" : "cut",
      elements: [{ type: "recipe", accent, ...recipe }],
    },
  };
}
