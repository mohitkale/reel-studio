/** Local recipes only show words supplied by the creator. A brief can guide
 * the illustration choice without appearing on screen as instructions. */
function illustrationFor(text: string) {
  const topics = [
    ["tech", /\b(app|software|api|code|website|server|browser|keyboard|shortcut|tabs?|computer|signups?|database|cache|phone)\b/i],
    ["food", /\b(recipe|kitchen|food|cook|coffee|bake|bread|flour)\b/i],
    ["science", /\b(science|moon|earth|planet|atom|experiment|physics|gravity|stars?)\b/i],
    ["travel", /\b(train|flight|hotel|journey|trip|travel|airport)\b/i],
    ["business", /\b(cost|price|budget|revenue|sales|money|profit)\b/i],
    ["sports", /\b(sport|cricket|football|match|score)\b/i],
    ["language", /\b(phrase|meaning|grammar|vocabulary|translation)\b/i],
    ["craft", /\b(craft|wood|repair|paint|knit|sew)\b/i],
  ] as const;
  return topics.find(([, pattern]) => pattern.test(text))?.[0];
}

/** Parse literal key combinations, never infer a shortcut from a topic. */
function shortcuts(text: string) {
  const found = text.matchAll(/\b(command|cmd|control|ctrl)(?:\s*[, +]\s*(?:and\s+)?(shift|option|alt))?\s*[, +]\s*(?:and\s+)?([a-z0-9])\b/gi);
  return [...found].map(([, first, modifier, key]) => {
    const command = /^c(?:ommand|md)$/i.test(first!);
    const name = command ? "Cmd" : "Ctrl";
    const extra = modifier && modifier[0]!.toUpperCase() + modifier.slice(1).toLowerCase();
    return { name, keys: [name, extra, key!.toUpperCase()].filter(Boolean).join(" + ") };
  });
}

export function suggestedVisual(title: string, narration: string, index: number, brief = "") {
  const subject = illustrationFor([title, narration, brief].join(" "));
  const accent = ["#79e7d6", "#ffcc69", "#b6b5ff"][index % 3]!;
  const line = narration.trim().replace(/\s+/g, " ");
  const keys = shortcuts(line);
  const pair = keys.length === 2 && keys[0]!.name !== keys[1]!.name && title.length <= 40;
  const points = line.split(/\s*(?:→|;)\s*/);
  const list = points.length >= 2 && points.length <= 5 && points.every((p) => p && p.length <= 22) && title.length <= 50;
  const recipe = pair
    ? { recipe: "versus", left: { title: keys[0]!.keys }, right: { title: keys[1]!.keys }, verdict: title }
    : keys.length === 1
    ? { recipe: "title-card", title: keys[0]!.keys, sub: title }
    : list
    ? { recipe: "steps", title, steps: points.map((point) => ({ title: point })) }
    : subject
    ? { recipe: "title-card", title, illustration: { subject } }
    : index > 0 && title.length <= 28 && line && line.length <= 120 && line !== title
      ? { recipe: "definition", term: title, meaning: line }
      : { recipe: "title-card", title };
  return {
    label: pair || keys.length === 1 ? keys.map((key) => key.keys).join(" / ") :
      list ? "Step by step" : subject ? "Illustrated · " + subject :
      recipe.recipe === "definition" ? "Key idea" : "Headline",
    compose: {
      set: { type: ["night", "blueprint", "stage"][index % 3]! },
      transition: index ? "fade" : "cut",
      elements: [{ type: "recipe", accent, ...recipe }],
    },
  };
}
