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

export function suggestedVisual(title: string, narration: string, index: number, brief = "") {
  const subject = illustrationFor([title, narration, brief].join(" "));
  const accent = ["#79e7d6", "#ffcc69", "#b6b5ff"][index % 3]!;
  const line = narration.trim().replace(/\s+/g, " ");
  const recipe = subject
    ? { recipe: "title-card", title, illustration: { subject } }
    : index > 0 && title.length <= 28 && line && line.length <= 120 && line !== title
      ? { recipe: "definition", term: title, meaning: line }
      : { recipe: "title-card", title };
  return {
    label: subject ? "Illustrated · " + subject : recipe.recipe === "definition" ? "Key idea" : "Headline",
    compose: {
      set: { type: ["night", "blueprint", "stage"][index % 3]! },
      transition: index ? "fade" : "cut",
      elements: [{ type: "recipe", accent, ...recipe }],
    },
  };
}
