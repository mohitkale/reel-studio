/** An outline and a matching script, for the planner tests. */
import type { SeriesScript } from "./plan";

export const OUTLINE = `# S1E03 · The Engine Room — airs Thu 5 Nov 2026 · 5:29
Covers: what happens in one tap (request journey), APIs (waiter analogy), cache (the fridge).
Recap answers E02's call (most new teams pick one shared codebase). Your call: ship small many times a day, or one big release a month? Cliffhanger: 10,000 overnight sign-ups, 9,000 are bots → S1E04 "Who Are You?".
Hidden letter: **E** (s07, fridge magnet)

## Real facts (public sources)
| Claim | Source |
|---|---|
| Deploys backend code 30–50 times a day | Instagram Engineering (2016) |
Glimpse numbers are illustrative.`;

export const MYSTERY = [
  ["Update ready", "Show a phone with a row of small update dots. Light them up one by one.", "updates"],
  ["One face, two names", "Two profile cards turn over to reveal identical faces.", "profiles"],
  ["Pause both accounts", "Freeze the two profiles side by side and add a pause symbol.", "paused"],
  ["Check the guest list", "A signup list highlights the two addresses belonging to the same tester.", "guest-list"],
  ["Your call", "Put a question mark between the profile picture and the guest list.", "identity-check"],
  ["A third profile", "A third card slides out from behind the matching pair.", "reveal"],
] as const;

export const SCRIPT: SeriesScript = {
  thumb: {
    lines: ["ONE TAP", "TEN SERVERS"],
    highlight: ["TAP"],
    badge: "0.2 SECONDS",
    expression: "shock",
  },
  scenes: [
    ["recap", "Previously on Glimpse.", { DAY: 51 }],
    ["cold", "Now tap the heart on a photo."],
    ["api", "It starts with an API, a waiter for your app."],
    ["cache", "A cache is the fridge by the door.", { DAY: 53 }],
    ["call", "Your call. Ship small every day, or one big release a month?"],
    [
      "cliff",
      "Overnight, ten thousand people sign up. Nine thousand are bots.",
    ],
  ].map(([slug, text, hud]) => ({
    slug: slug as string,
    title: (slug as string).toUpperCase(),
    lines: [{ text: text as string }],
    visual: `The ${slug as string} scene.`,
    ...(hud ? { hud: hud as Record<string, number> } : {}),
  })),
};
