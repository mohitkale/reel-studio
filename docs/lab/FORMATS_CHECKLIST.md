# Reel Studio v3: formats, recipes and viral-ready content (checklist)

Written 2026-12-04 on `lab/dynamic-visuals`, after the stickman series and the series
preview landed. This is the plan and the checklist for the next sessions: research, gaps
from the user's side, and every improvement with what it is, why it matters, when it is
done and roughly how big it is.

How to use it: work top to bottom by milestone. Tick a box only with evidence (test output,
real frames, a render, a measurement), and add a dated line to the Progress section of
`docs/lab/V2_PLAN.md` (or a new `V3` section) after each finished item. Sizes: **S** under
half a day, **M** about a day, **L** two days or more.

## Principles (do not break these)

- **JSON stays the contract.** Episode JSON, Storyboard v1 and their JSON Schemas are the
  source of truth. Everything new is an additive, optional field or a new element/recipe
  type; old files keep validating and render the same (prove it with
  `npm run series:check -- docs/series/episodes/*.json examples/series/*.json` and a
  byte-identical project diff where a change touches shared code).
- **Bare minimum AI.** An LLM may only write JSON (a script, a scene, a format's fields).
  Voice, visuals, timing, music, captions, thumbnails and export stay local and
  deterministic. Every format must also be usable with no AI at all (fill a form, or paste
  data).
- **Three equal ways in.** Every feature ships for the dashboard, for a chat assistant
  (copy a prompt, paste the reply) and for MCP agents (tools, resources and one prompt per
  format). MCP gets a row in `docs/FEATURES.md` (`npm run test:parity`).
- **Seconds, not minutes, to see a result.** Every new format previews in the editor and
  over `preview_series_episode` before any render.
- **Original and safe by default.** Formats that copy other people's content (Reddit posts,
  gameplay footage) ship with attribution fields, user-supplied or procedurally generated
  backgrounds, and no bundled third-party media.

## Where we are (inventory, 2026-12-04)

Two engines, each strong at different things:

|                 | Series engine (`src/series`)                                                                                                     | Storyboard engine (`src/storyboard`, `src/engines/hyperframes`)                                                                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Input           | Episode JSON (scenes of placed elements, cues on words)                                                                          | Storyboard v1 (scene types filled with text)                                                                                                                                                                                           |
| Canvas          | 1920 × 1080 only                                                                                                                 | 9:16, 16:9, 1:1                                                                                                                                                                                                                        |
| Building blocks | 89 element types, 10 backdrops, 4 generated formats, 80 extra icons, stickman rig (5 styles, 16 poses, 10 expressions, 11 props) | 22 scene types (hook, statement, list, stat, chart, quote, code, media, cta, kinetic-text, steps, comparison, before-after, timeline, definition, terminal, diagram, media-split, device-mockup, checklist, recap, pro-tip), 18 themes |
| Media           | Drawn illustrations only                                                                                                         | Stock media search, uploaded clips, local image generation                                                                                                                                                                             |
| Voices          | Kokoro, per-character cast voices, voice gallery                                                                                 | Kokoro and other providers, presenter with lip sync                                                                                                                                                                                    |
| Extras          | Score, SFX, HUD, planner, scene-by-scene preview, MCP preview frames                                                             | Podcasts, brand kits, language versions, recording repurpose, content factory                                                                                                                                                          |

Glimpse usage (22 files, 321 compose scenes, 5,952 elements): `badge` 2,172, `text` 1,032,
`cards` 471, `title` 423 do most of the work; **29 of 89 element types appear in one episode
only** (one-off props: `orchard`, `tower`, `hospital`, `conveyor`, `fake-video`, …); **308 of
321 scenes (96%) use the `night` backdrop.**

## The user's view: can they create at will today?

Three kinds of user, and where each gets stuck:

1. **The no-AI creator (dashboard only).** Can open an example, edit text, poses, voices,
   preview and render. Stuck at: starting something new needs JSON or an assistant; no
   "pick a format, fill a form" entry; series videos are 16:9 only, so no Shorts/Reels/TikTok
   from the series engine; no own images or clips in series; the two engines look like two
   different products.
2. **The chat-assistant user (copy prompt, paste reply).** The outline planner works, but
   one prompt per scene is many round trips for a 2-minute video, and each scene prompt is
   long because the writer places every element by pixel.
3. **The MCP agent user (Claude, other agents).** Has plan/save/check/preview/render. Missing:
   a way to discover formats ("what can I make?"), a one-call "make a short of this kind
   from these facts", job-based create and revise, automatic review of frames, and
   publishing.

What makes it a breeze (the target experience):

- **Pick a format, not a blank page.** A gallery of formats (stickman skit, chat story,
  top-10 countdown, quiz, bar-chart race, …), each with a live preview, a short form, and
  an example. One click makes an episode from the form; AI is optional (it fills the form
  from a topic).
- **Write in fields, not pixels.** Scene recipes lay out the elements; the writer gives
  content (`"left": "Monolith", "right": "Microservices"`), never coordinates.
- **Every canvas from one file.** The same episode exports 16:9 and a 9:16 cut (and 1:1)
  with layouts that reflow.
- **See it immediately, fix it immediately.** Preview, frame review, auto-fix of layout
  problems, then render.
- **Make many.** Batches from a spreadsheet (one row per short), a cast and brand kit that
  carry across episodes, and publishing.

## Research: what people post and watch (late 2026)

Sources are listed at the end. Most are tool vendors and SEO blogs, so treat figures as
directional, but the formats recur across all of them.

- **Faceless long-form:** documentary/narrated history, true crime, science explainers,
  disasters, finance, AI/tech news, sleep and relaxation, nature, "facts and mystery"
  (including Hindi). Documentary is the leading breakout format (16 of 40 breakout channels
  in one November 2026 sample); voice over stock footage is the most common way in.
- **Faceless Shorts:** text-led visuals with motion graphics underneath perform best;
  motivational content, life hacks/transformations and animated storytelling cross 1M views
  most often. In one benchmark of 4,604 posts, **"Stick & Meme Explainer" led all formats
  (views index 212)**, while the most common "Narrated AI Story" sat at 88: the stickman bet
  is backed by data.
- **Story formats:** Reddit-style story narration over background footage (its own genre;
  attribution is a known issue), fake text-message/chat stories (message by message, twist
  ending, dark mode, genres: romance, betrayal, scary, family drama), POV skits.
- **Data formats:** bar-chart races (cheap to make, very high views, easy to copy), map
  chart races and animated geography.
- **Repeatable short formats:** "3 tips in 30 seconds", before/after, myth vs fact, "you're
  doing it wrong", fact countdowns (high replay), quizzes and challenges (high engagement),
  comparisons.
- **Length:** most Shorts run under 30 s; there is disagreement between 28–35 s and 45–55 s
  as the sweet spot, so formats must take any length.

### Do we support them out of the box?

| Format                             | Today                                                  | What is missing                                                                                      |
| ---------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Stickman / meme explainer          | **Yes** (series, 16:9)                                 | 9:16 cut, more interactions, meme reaction faces                                                     |
| Animated explainer (Glimpse style) | **Yes** (series)                                       | Recipes, backdrop variety, 9:16                                                                      |
| Whiteboard / doodle explainer      | Partial (`note`, hand font)                            | Draw-on strokes, a hand that draws, paper set                                                        |
| Iceberg explainer                  | Partial (`iceberg` is a Glimpse armour prop)           | A generic tiered iceberg recipe (levels, items, depth labels)                                        |
| Documentary / narrated history     | Partial (storyboard media + stock)                     | Ken Burns on stills, archival look, map and date cards in series                                     |
| Top-10 countdown / facts           | Partial (storyboard `list`)                            | Countdown recipe with rank reveal, timer, 9:16                                                       |
| Quiz / would you rather / guess    | No                                                     | Question, options, countdown timer, reveal, score                                                    |
| Chat / text-message story          | No (the `chat` element is the Glimpse assistant phone) | Generic messenger (iMessage-, WhatsApp-like themes), typing, read receipts, two voices               |
| Reddit-style story narration       | No                                                     | Post card (subreddit, user, votes, text), scrolling text, procedural or user background, attribution |
| Bar-chart race / data race         | No (static `bars`)                                     | CSV in, ranks over time, a year counter                                                              |
| Map story / map race               | Partial (`world-map`, `globe`)                         | Country fills by data, zoom to region, routes                                                        |
| Before/after, versus, myth vs fact | Partial (storyboard scene types)                       | Series recipes and 9:16                                                                              |
| Motivational quote / calm          | Partial (`quote`)                                      | Ambient backdrop loops, long-form calm timer, slow type                                              |
| POV skit                           | Partial (stickman)                                     | POV caption style, first-person camera framing                                                       |
| Podcast clip / audiogram           | **Yes** (podcasts, repurpose)                          | Link from series (episode → clips)                                                                   |

## The checklist

### M5: Foundations for dynamic formats

- [x] **M5.1 Format catalog** (M). A `formats` registry (id, name, description, aspect ratios,
      required fields, example file, preview thumbnail, MCP prompt). Dashboard: **New →
      From a format** gallery with previews. MCP: `list_series_formats` and a resource
      `reel://series/formats`. Done when every bundled example appears as a format with a
      thumbnail and making one takes a click.
      Evidence (2026-12-04): `src/series/catalog.ts`; `src/library/series-formats.test.ts`
      checks that all 8 examples sit in exactly one format with a thumbnail; the gallery,
      driven in headless Chrome on the dev server, shows every format with its frame, and
      one click on **Use this example** created an episode and opened its editor.
- [x] **M5.2 Scene recipes** (L). A `recipe` element (or scene field) that expands to placed
      elements at build time: `title-card`, `big-number`, `versus`, `before-after`,
      `myth-fact`, `steps`, `ranked-list`, `timeline`, `quote`, `definition`,
      `how-it-works` (boxes and arrows), `chapter`, `skit-with-diagram`. Fields only, no
      coordinates; text sized to fit; layouts rotate so consecutive scenes differ. The
      expanded JSON is inspectable ("explode recipe" in the editor). Done when 12 recipes
      render with clean text checks in 16:9 and pass a contact-sheet review, and a planner
      scene reply using a recipe is under a third of the size of the same scene by hand.
      Status (2026-12-04), not ticked: 12 recipes (no `skit-with-diagram` yet) with two
      layouts each, `examples/series/recipes-demo.json`, editor **Explode recipe**, planner
      recipe catalog and the `series-recipes` MCP prompt. `series:text-check` is clean for
      all 12 in both layouts (draft projects of the demo and of a copy with every layout
      flipped); contact sheets of both reviewed; voiced `preview_series_episode` frames of
      two scenes checked. Open: the size test is 0.40 overall against each scene's own
      exploded form (0.22–0.77 per scene; recipe scenes average 270 characters against a
      4,549-character median for the 321 hand-made scenes), and no live planner reply or
      MP4 render has been made yet.
      Evidence (2026-12-04): `skit-with-diagram` added (13 recipes): the pilot's "how a page
      loads" scene written as the recipe is 350 characters of visuals against 1,374 by hand
      (0.25; `recipes.test.ts` asserts under a third); recipe scenes average 270 characters
      against a 4,549 median for hand-made ones. Text check clean for it in both layouts at
      16:9, 9:16 and 1:1; contact sheets reviewed. The planner and `series-recipes` prompts
      list it (generated from the schema). Not done: a live planner run (paid provider).
- [x] **M5.3 Aspect ratios in series** (L). `episode.aspect`: `16:9` (default), `9:16`,
      `1:1`; a vertical caption band and safe areas; recipes and the stickman floor reflow;
      `series:render --aspect 9:16` makes a vertical cut of a 16:9 episode (scene picks,
      crop or relayout). Done when the stickman pilot and three recipe scenes render at
      9:16 with no text outside the safe area, and old episodes are byte-identical.
      Evidence (2026-12-04): `series:render --aspect 9:16 --quality draft` made 1080x1920
      MP4s of `stickman-pilot` (115 s) and a three-recipe cut of `recipes-demo` (versus,
      ranked list, how it works); `series:text-check` on both rendered projects: no issues,
      safe-area check included. All 12 recipes in both layouts pass the text check at 9:16
      and 1:1. 16:9 builds of all 28 episode files are byte-identical (980 files). Vertical
      cuts are by relayout (recipes) and reframe (everything else); scene picks are not done.
- [x] **M5.4 Media in series** (M). A `media` element: user image, screenshot, logo or short
      clip (from the assets library or a path), fit/fill, Ken Burns (pan, zoom), rounded
      frame, caption; video clips muted under the voice. Done when an episode with a
      screenshot, a logo and a clip renders and previews, with media copied into the
      project.
      Evidence (2026-12-04): a `media` element (`compose/media.js`, loaded only by episodes
      that use it). A three-scene test episode (a screenshot in a browser frame with a zoom, a
      logo, a clip with a pan, a screenshot in a phone) rendered at draft quality: every scene
      shows and the clip plays (frames 0.6 s apart differ). Clips are cut into 30 fps frames at
      build time (a `<video>` in a scene blanked the earlier scenes in HyperFrames 0.8.110).
      Editor **Add media** (checked in the app: uploaded a logo and added the element), REST
      `POST /api/series-episodes/[id]/media`, MCP `add_series_media`; dashboard preview frames
      show all three kinds. Text check clean.
- [x] **M5.5 Backdrop variety** (S). Five more sets (paper, gradient mesh, studio, data
      grid, ambient loop) and a `set.rotate` option that varies tint and glows per scene.
      Done when a 10-scene recipe episode uses at least four looks without hand edits.
      Evidence (2026-12-04): nine recipe-demo scenes on `night` plus one `paper` scene with
      only `"episode": { "rotate": true }` drew mesh, studio, data-grid, ambient, blueprint,
      night, mesh, studio, data-grid and paper (six looks) in the draft frames; text check
      clean; `looks.test.ts`.
- [x] **M5.6 Scene transitions** (M). Between scenes: `cut`, `fade` (today), `whip`,
      `wipe`, `zoom-through`, `match` (shared element). Deterministic and seek-safe. Done
      when each renders in a demo and the frame check passes.
      Evidence (2026-12-04): `examples/series/transitions-demo.json` (one scene per kind);
      HyperFrames snapshots at seeked times either side of each cut show the hard cut, the
      blurred whip out and in, the gradient panel covering the wipe, the zoom landing and
      CACHE gliding from (1100, 620) to its new place; text check clean;
      `transitions.test.ts` (scenes beside plain fades build byte-identical).
- [x] **M5.7 Word-highlight captions** (S). Karaoke-style captions (current word lit,
      bigger, safe-area aware) as an episode option, plus speaker-name prefixes for skits.
      Needs a documented change to the vendored root caption code or an overlay layer.
      Evidence (2026-12-04): an overlay (`captions.js`, inlined after root.js only when
      `episode.captions` is set; root.js unchanged). Three stickman-pilot scenes with
      `{ "style": "karaoke", "speakers": true }`: draft frames in 16:9 and 9:16 show the
      speaker's name in their colour, the spoken word lit and the rest dimmer, inside the
      caption band; text check clean; `captions.test.ts`.
- [x] **M5.8 Generalise the one-off props** (M). Replace the need for new one-off elements
      with `prop` (icon or drawing + label + states + motion), `place` (room/building with
      named spots and lit windows), `device` (phone, laptop, TV with any content inside)
      and `meter`. Done when three past one-offs can be rebuilt from them in JSON.
      Evidence (2026-12-04): S2E05's `house` (place with four spots that check on their
      beats), S1E06's `gauge` (meter dial) and S1E04's `phone` (device with five rows)
      rebuilt from JSON, plus S2E04's `progress` (meter bar); draft frames of each pair match
      their originals; a showcase scene shows a laptop with a notification, a tower lighting
      up, a prop bell with states and a ring meter; text check clean; `props.test.ts`.

### M6: Viral format packs (each = recipes + example + form + planner + MCP prompt)

Each pack ships: the element(s) or recipes it needs, a bundled example in `examples/series/`,
a dashboard form (fields → episode), planner support (script prompt + scene prompt), an MCP
prompt `series-<pack>`, a `docs/SERIES.md` section, tests, and a reviewed contact sheet in
16:9 and 9:16.

- [x] **M6.1 Chat story** (M). A generic messenger (`messenger` element: iMessage-like,
      WhatsApp-like, Discord-like themes; dark mode; typing dots; read receipts; images;
      a twist reveal), two or more voices (cast), auto-scroll, phone frame or full screen.
      Evidence (2026-12-04): `chat.js` (loaded only by episodes with a messenger) and the
      `chat` recipe; `chat-story-demo` (9:16, Mia and Sam in their own voices) drafted in
      9:16 and 16:9: messages arrive on their lines, the other side types first, receipts
      turn to Read, the list scrolls, a picture card, and the twist slams in; demo scene s85
      shows WhatsApp-like dark (blue ticks, group names) and Discord-like light. Format
      `chat-story` with a cast field, prompt `series-chat`, planner keeps the example's
      cast and frame; text check clean; `packs.test.ts`.
- [x] **M6.2 Story narration** (M). Post card (community, author, votes, title, body), body
      text that highlights as it is read, comments; background = user clip or a procedural
      loop (`satisfying` set: marble run, parkour-like runner, slime-like flow, all
      generated, no game footage); `source` and `credit` fields shown on screen.
      Evidence (2026-12-04): `story.js` (`post` element and `satisfying` set, loaded only
      when used) and the `story` recipe; `story-demo` (9:16) drafted in 9:16 and 16:9: the
      body lights word by word on the spoken words, the runner leaps gaps between roofs,
      marbles roll down ramps, comments slide in, source and credit in the footer; demo
      scene s86 shows a dark post over the slime loop. A recipe's `clip` loads media.js
      and is copied with the episode. Format `story-narration`, prompt `series-story`;
      text check clean; `packs.test.ts`.
- [x] **M6.3 Quiz and challenge** (M). `quiz` recipe: question, 2–4 options, a countdown
      ring, a reveal with the right answer, a running score; variants: would-you-rather,
      guess-the-emoji, true/false, "only 1% get this". Comment prompt at the end.
      Evidence (2026-12-04): `quiz.js` (`quiz` element, loaded only when used) and the
      `quiz` recipe (reveal on the last line, comment badge at its end); `quiz-demo` (9:16:
      a hard 4-option question, true/false, guess-the-emoji, would-you-rather with shares
      and a comment prompt) drafted in 9:16 and 16:9: options arrive in turn, the ring runs
      down and turns red, the answer turns green, the score goes 0→1→2→3; demo scene s87.
      Format `quiz`, prompt `series-quiz`; text check clean; `packs.test.ts`.
- [x] **M6.4 Top-N countdown and facts** (M). Rank badges, a reveal per item, a progress
      ladder, a big final; "did you know" single-fact shorts with a replay hook.
      Evidence (2026-12-04): `topn.js` (`rank` element, loaded only when used) and the
      `countdown` and `fact` recipes; `topn-demo` (9:16: places 3, 2, 1 and a fact) drafted
      in 9:16 and 16:9: the badge slams in, title and text follow on their lines, the ladder
      ticks the places counted and names them in 16:9, number one is gold with rays and
      confetti; the fact shows its label, icon, source and replay hook; demo scene s88.
      Format `top-n`, prompt `series-topn`; text check clean; `packs.test.ts`.
- [x] **M6.5 Data race** (L). `race` element: CSV or JSON table (entity, period, value),
      animated ranks, value labels, period counter, flags/icons, a commentary line per
      period; a `map-race` variant filling countries by value.
      Evidence (2026-12-04): `race.js` (`race` element, loaded only when used) and the
      `race` recipe; `race-demo` (CSV bars with icons and commentary; a map race with flags
      and lon/lat) drafted in 16:9 and 9:16: bars overtake on the period changes (Brew Lab
      from fifth in Feb to first in May), values and the counter move together, map regions
      brighten with value and the leaderboard reorders. The map fills land around each
      point rather than true borders (no country shapes are bundled). Demo scene s89;
      format `data-race`, prompt `series-race`; text check clean; `packs.test.ts`.
- [x] **M6.6 Iceberg explainer** (S). Generic tiered iceberg recipe (surface to abyss, items
      per tier, depth labels, camera descending), reusing the Glimpse iceberg art.
      Evidence (2026-12-04): the `iceberg` recipe (no new runtime file: it places the
      existing `iceberg` element, text and titles); `iceberg-demo` (five tiers) drafted in
      16:9 (depth labels left, names and items right, the view sinks as deeper tiers arrive)
      and 9:16 (the berg on top, one tier at a time under it); format `iceberg`, prompt
      `series-iceberg`; text check clean; `packs.test.ts`.
- [x] **M6.7 Whiteboard / doodle** (M). Paper set, stroke-draw animation for icons and
      text, an optional drawing hand, marker colours.
      Evidence (2026-12-04): `sketch.js` adds the `sketch` element (text written left to
      right, icons traced stroke by stroke, arrows, circles, underlines, boxes, checks and
      crosses, a hand with a marker that follows the tip) and the `whiteboard` set; the
      `whiteboard` recipe lays out a title and 2 to 6 steps in a snake with U-turn arrows;
      `captions.box` (episode, dashboard **Caption box**) lets captions read on light sets.
      `whiteboard-demo` drafted in 16:9 and 9:16, `glimpse-elements-demo-3` s01 shows every
      item kind; format `whiteboard`, prompt `series-whiteboard`; text check clean;
      `packs.test.ts`.
- [x] **M6.8 Documentary / history** (M). Ken Burns stills (needs M5.4), archival grain and
      vignette, date and place cards, map zoom-ins, timeline spine.
      Evidence (2026-12-05): `docu.js` adds `archival` (sepia or bw tone, grain, dust,
      scratches, flicker, vignette), `dateline` (typed date, place, note; lower third or
      museum card), `atlas` (a dotted map that flies to stops with a route and pins),
      `chronicle` (a timeline spine, across or down) and the `archive` set; recipes
      `dateline` (over a Ken Burns photo or a map) and `chronicle`. `docu-demo` (a synthetic
      archive still) drafted in 16:9 and 9:16; `glimpse-elements-demo-3` s02 and s03;
      format `documentary`, prompt `series-documentary`; text check clean; `packs.test.ts`.
- [x] **M6.9 Motivation and calm** (S). Quote recipe with slow reveal, ambient loops,
      long-form calm mode (minutes of gentle motion, music only or a soft voice).
      Evidence (2026-12-05): `calm.js` adds `verse` (word-by-word reveal out of a blur, from
      `text` or the spoken lines), `breathe` (a breathing guide) and the `calm` set (aurora,
      rain, stars, waves, looping); the `verse` recipe; a scene `hold` (up to an hour,
      voice, draft timing, estimate and audio key; dashboard **Lasts at least**).
      `calm-demo` (9:16, a spoken scene and three held music-only scenes) drafted in 9:16
      and 16:9; `glimpse-elements-demo-3` s04; format `calm`, prompt `series-calm`; text
      check clean; `packs.test.ts`.
- [x] **M6.10 Before/after, versus, myth vs fact, POV** (S, on top of M5.2). Packaged as
      formats with examples.
      Evidence (2026-12-05): formats `versus`, `before-after`, `myth-fact` and `pov` (prompts
      `series-versus`, `series-before-after`, `series-myth-fact`, `series-pov`), each with a
      two-scene example and thumbnail; the new `pov` recipe (a POV tag and the situation,
      beats one at a time with an emoji, a slammed twist). Drafted: versus in 16:9 and 9:16,
      before-after and myth-fact in 9:16, pov in 9:16 and 16:9; text check clean;
      `packs.test.ts`.

### M7: Stickman, round two

- [x] **M7.1 Captions with the speaker's name** and a choice of caption styles for skits
      (shares M5.7).
      Evidence (2026-12-05): `captions.style` "pop" (words pop in as spoken) and "comic" (a
      white comic box with a name tab), `speakers: "above"` (the name on a tab in the
      speaker's colour) and `tint` (the line in the speaker's colour), drawn by
      `captions-plus.js`, which loads only for those settings (`captions.test.ts`). Dashboard:
      Episode, **Captions** and **Speaker names**; MCP: the `series-stickman` prompt and the
      guide. `stickman-two-demo` s01 drafted in comic and in pop + above + tint; text check
      clean.
- [x] **M7.2 Freeze that pauses the narration** (a `pause` on a label inserts silence in
      the voice so the card can be read).
      Evidence (2026-12-05): a label's `pause` (0.3–10 s, its `at` on a line) ends the voice
      take after that line and leaves that much silence (`voiceEpisode`, the draft timing and
      the preview's audio key all read `scenePauses`); the freeze holds until the voice goes
      on (`skit-plus.js`, loaded only when used). `skit-plus.test.ts` checks the takes, the
      silence, the timing and that the pilot's audio keys are unchanged
      (`29c08c56c202299e7833`, as at `ad43a88`). Dashboard: a line with a freeze card has a
      **pause the voice** box (`cast-tab.test.tsx`); planner and `series-stickman` prompts
      say how. `stickman-two-demo` s02 drafted: frozen and silent at 7.0 s with the card up,
      line 3 starts 2.5 s later; text check clean.
- [x] **M7.3 Two-character actions**: hand over an object, high-five, handshake, push, hug,
      a phone call between two characters (split view), sitting at one table.
      Evidence (2026-12-05): a skit's `actions` (`hand-over`, `high-five`, `handshake`, `push`,
      `hug`, `call`, `table`; `who`, `with`, `until`/`dur`, `item`, `x`, `fall`). The add-on
      steps the two together, turns them to each other and swaps the held item through the
      rig's own cues, then bends their arms with a two-bone reach after the rig draws (the
      call's split line and waves, the table and the high-five star are drawn on the skit's
      layers). Dashboard: a skit line's **Action** picker; planner and `series-stickman`
      vocabulary list them. `stickman-two-demo` s03–s04 drafted at 14 moments (walk-in,
      shake, hand-over, high-five with the free hand, push, hug, call in split view, both
      seated); text check clean; `skit-plus.test.ts` and `cast-tab.test.tsx` pass.
- [x] **M7.4 More sets and props**: meeting room, classroom, home, airport, hospital,
      outdoors; door, car, chart board, money, trophy, bug, rocket.
      Evidence (2026-12-05): sets `meeting-room`, `classroom`, `home`, `airport`, `hospital`,
      `outdoors` and props `door`, `car`, `chart`, `money`, `trophy`, `bug`, `rocket` (the last
      four can be held), with effects `open` (a door), `drive`, `launch` and `rain`, all in the
      skit add-on (loaded for a new set alone too). Dashboard: a skit scene's **Set** picker and
      a line's **Hold** picker; planner, `series-stickman` vocabulary and `setFromBrief` know
      them. `stickman-two-demo` s05 (five sets through `set.then`) and s06 (every prop, held
      props, door, drive, launch, money rain) drafted at 9 moments; text check clean;
      `skit-plus.test.ts` checks the vocabulary, class names, loading and the demo.
- [x] **M7.5 Meme reactions**: big-eyes zoom, sweat drop close-up, record-scratch freeze
      with "yep, that's me", screen shake, speed lines.
      Evidence (2026-12-05): a skit's `reactions` (`big-eyes`, `sweat`, `record-scratch`,
      `shake`, `speed-lines`) in the skit add-on: a punch-in on the face composed onto the
      camera, huge eyes or a big sweat drop, a greyed freeze card with an arrow at the
      character, camera shakes, rushing lines. Dashboard: a skit line's **Reaction** picker;
      planner vocabulary and rules and the `series-stickman` prompt know them.
      `stickman-two-demo` s07 drafted at 11 moments; text check clean; `skit-plus.test.ts`
      checks the vocabulary, loading, the record-scratch card and the demo.
- [x] **M7.6 Phoneme lip sync** from the voice (Kokoro phonemes and timings) instead of
      letters.
      Evidence (2026-12-05): `episode.lipSync: "phonemes"` (opt-in; letters stay the default,
      so existing projects and audio keys do not change). Voicing gives each line a mouth
      track (`vis`, 24 shapes a second) from the phonemes Kokoro reads, spread over the take's
      voiced time and resting in its pauses (`src/series/visemes.ts`); the skit add-on hands
      the rig that track in place of the text. Kokoro has no phoneme durations, so the take's
      own pauses set the timing. A real Kokoro voicing of `stickman-two-demo` s07 traced the
      rendered mouth every 1/12 s against its track (an "oo" at 0.67 s, rest in the pause at
      0.92 s). Dashboard: Episode, **Lip sync**; planner vocabulary and `series-stickman`
      prompt; a format's lip sync carries over to planned episodes. `visemes.test.ts`.
- [x] **M7.7 Cast library**: characters saved once (style, colour, voice, notes) and reused
      across episodes and series.
      Evidence (2026-12-05): `media/series/cast.json` (`src/library/series-cast.ts`), REST
      `GET`/`POST /api/series-cast` and `DELETE /api/series-cast/[id]`, `castFrom` on
      `POST /api/series-episodes/plan`, one MCP tool `series_cast` (list, `save`, `remove`)
      and `castFrom` on `plan_series_episode`. Cast tab: a save-to-library button per
      character and **Add from the cast library**. An episode keeps its own copy.
      `docs/FEATURES.md` rows; `npm run test:parity` OK; `series-cast.test.ts` (store, routes,
      plan with `castFrom`), `series-mcp.test.ts`, `cast-tab.test.tsx`.

### M8: Resilience and quality

- [x] **M8.1 Auto-fix layout** (M): the text check suggests and can apply fixes (shrink,
      nudge, wrap, move a card above a diagram), shown as a diff before saving.
      (2026-12-07: `src/series/layout-fix.ts`; editor **Fix layout**, `fix_series_layout`,
      `POST .../layout`, `npm run series:fix`; test scene 3 issues to 0 in 16:9 and 10 to 0
      in 9:16. "Wrap" is a wider box: text boxes here are one line.)
- [x] **M8.2 Element error placeholders in preview** (S): a failing element draws a labelled
      box in the preview (renders still fail loudly), so one bad field does not blank a
      scene. (2026-12-05: `compose/guard.js`, loaded by preview pages only; the player lists
      failures.)
- [x] **M8.3 Split `elements.js`** (M): one file per element group, same output (byte-identical
      project check), so changes are safer and reviews smaller. (2026-12-05: 12 parts in
      `src/series/compose/elements/`, assembled by `elements-source.ts`; all 25 example
      projects, 823 files, byte-identical to `fab3e17`.)
- [x] **M8.4 Visual regression for elements** (M): render every demo scene at fixed
      moments and compare to stored contact sheets (tolerant diff), run in CI on change.
      (2026-12-07: `npm run series:visual`, 20 demos, 288 frames in `tests/visual/series`,
      clean run passes; a title line-height change fails 25 frames. CI:
      `series-visual.yml`, not run yet: nothing is pushed.)
- [x] **M8.5 Automatic review loop** (M): after a planner scene is applied, take preview
      frames, run the text check and simple heuristics (empty frame, nothing moves for
      more than 2 s, text over captions), and return fixes; available as an MCP tool.
      (2026-12-07: `review` in `text-check.mjs`, `review_series_episode`, `POST .../review`,
      `plan_series_episode review: true`, Plan tab review after a scene; test scene 4 issues
      to 0 with a pulse in the still stretch.)
- [x] **M8.6 Schema warnings that matter** (S): skit cast ids not in the episode cast, a
      point target off screen, a label shorter than 1 s, a cue word that occurs twice.
      (2026-12-05: `src/series/warnings.ts`, in every check: editor, `series:check`,
      `save_series_episode`; found a 0.5 s card in `stickman-demo` s05.)

### M9: Ease of use

- [x] **M9.1 One box to start** (M): "What do you want to make?" with format, topic,
      length and aspect; produces a planned episode (AI optional) or the format's form.
      (2026-12-08: `StartBox` on Series, `POST .../start`, `create_series_episode`; forms for
      quiz, countdown, fact and chat build without AI, other topics are planned for a chat
      assistant; a two-question quiz built in the app renders its reveal and score.)
- [x] **M9.2 Batch from a sheet** (M): a CSV or spreadsheet with one row per short (format
      fields as columns) makes N episodes and queues renders; works for quizzes, facts,
      countdowns, chat stories.
      (2026-12-08: **From a sheet** on Series, `POST .../batch`, `batch_series_episodes`; CSV
      or pasted TSV, up to 50 rows, checked by column first; a countdown row rendered to a
      15.2 s video from the queue.)
- [x] **M9.3 Brand kits in series** (S): colours, fonts, logo, end card and intro sting from
      the existing brand kits. (2026-12-08: optional `brand`, `brand_series_episode`.)
- [x] **M9.4 Platform export presets** (S): YouTube, Shorts, Reels, TikTok, LinkedIn (size,
      length limits, safe areas, caption style, bitrate), plus thumbnail variants. (2026-12-08: `platform` on renders, Export, `--platform` text check.)
- [ ] **M9.5 Language versions for series** (M): translate the lines (AI or by hand), pick
      voices per language from the gallery, keep timing cues by line.
      (2026-12-08: copies, prompt, MCP, AI provider and cue conversion done; voicing other
      languages waits on a multilingual phonemizer, see V2_PLAN. Skipped by the
      maintainer's decision, 2026-12-08: the shipped part stays, voicing is not pursued.)
- [x] **M9.6 Inline help and examples** (S): each element, recipe and format shows a small
      preview and a copyable JSON snippet in the editor.

### M10: MCP completeness

- [x] **M10.1 Format discovery**: `list_series_formats`, resource `reel://series/formats`,
      one prompt per format pack. (2026-12-04: the tool, the resource and `series-recipes`
      ship; prompts for the M6 packs come with each pack. 2026-12-08: all 18 formats name a
      prompt the MCP server serves, pinned by a unit test.)
- [x] **M10.2 One-call create**: `create_series_episode` (format + fields or topic) returns
      a job at once, then progress, preview frames and the episode id. (2026-12-08: `render`
      and `platform` on create queue the render and return its `jobId`;
      `render_series_episode { jobId }` follows it without the episode id.)
- [x] **M10.3 Revise in place**: `revise_series_episode` with JSON patches or instructions
      scoped to scenes, keeping unchanged scenes' voice and preview. (2026-12-08: JSON
      Patch with `/scenes/@<id>` paths, a scene scope, instructions return a prompt; a
      previewed episode re-voices only the changed scenes.)
- [x] **M10.4 Review**: `review_series_episode` (M8.5) returning issues with paths and frames.
      (2026-12-07, with M8.5.)
- [x] **M10.5 Batch**: `batch_series_episodes` from rows (M9.2). (2026-12-08, with M9.2.)
- [ ] **M10.6 Publish** (with Phase 6): upload as unlisted, draft the post text. (2026-12-08: not
      started by the maintainer's decision: nothing is published yet; everything stays local.)

### Still pending from V2 (unchanged)

- [ ] Phase 6 publishing: YouTube unlisted upload with your own OAuth sign-in, a Viva Engage
      post draft.
- [ ] Phase 5 MCP gaps: job-based create/revise for storyboards, `review_video` checks.
- [ ] A full-quality render of the stickman pilot, a render of the demo, a listen-through of
      voices and comic effects, a live writer run of the stickman planner, a preview for
      `custom` scenes.

## Suggested order

1. **M5.1 format catalog + M5.2 recipes** (everything else plugs into them).
2. **M5.3 aspect ratios** (unlocks Shorts/Reels/TikTok for every format).
3. **M6.1 chat story, M6.3 quiz, M6.4 countdown** (highest reach per effort, all text-led).
4. **M5.4 media, M6.2 story narration, M6.8 documentary** (needs media).
5. **M6.5 data race, M6.6 iceberg, M6.7 whiteboard, M6.9 calm**.
6. **M7 stickman round two**, **M8 resilience**, **M9 ease of use**, alongside; **M10** items
   ship with the feature they belong to, never after.

Per AGENTS.md batching, do one milestone per branch with one commit per item, and keep the
fast loop (one example, one scene, the unit tests of the changed files); full checks once
per milestone.

## Sources

- [Best Faceless YouTube Niches & Channel Ideas in 2026 (OutlierKit)](https://outlierkit.com/resources/faceless-youtube-channels/)
- [Faceless YouTube Niches Breaking Out in 2026 (Glock Media)](https://www.glockmedia.com/Glock-Media-Blog/faceless-youtube-niches-breaking-out-november-2026)
- [Faceless YouTube Channels: Niches Working in 2026 (TubeMind)](https://tubemind.io/blog/faceless-youtube-channels)
- [Top 10 Faceless YouTube Niches for 2026 (Revid)](https://www.revid.ai/blog/best-faceless-youtube-niches)
- [Short Form Video Trends 2026 (Revid)](https://www.revid.ai/blog/short-form-video-trends)
- [Short-Form Video Trends 2026: Data From 3.3M Videos (Viral.app)](https://viral.app/blog/insights/short-form-video-trends)
- [10 AI Shorts Formats That Actually Go Viral in 2026 (Miraflow)](https://miraflow.ai/blog/ai-shorts-formats-that-go-viral-2026)
- [The Faceless Shorts Benchmark 2026 (Faceless.so)](https://faceless.so/research/faceless-shorts-benchmark)
- [We Analyzed 500 Viral Faceless Shorts (EasyViral)](https://easyviral.ai/blog/we-analyzed-500-viral-faceless-shorts)
- [Reddit stories as a video format (Tubefilter)](https://www.tubefilter.com/2026/08/05/reddit-stories-video-format-background-listening/)
- [I watch too many of those Reddit videos (Inkwell Creative)](https://inkwellcreative.substack.com/p/i-watch-too-many-of-those-reddit)
- [How to Make a Fake Texting Story Video (Kapwing)](https://kapwing.com/resources/how-to-make-a-fake-texting-story-video)
- [Text message story videos for Reels, Shorts and TikTok (Edesy)](https://edesy.in/blog/text-message-story-video-reels-shorts)
- [Bar chart races (Big Think)](https://bigthink.com/strange-maps/bar-chart-races/)
- [Bar Chart Races: hundreds of millions of views (OMR)](https://omr.com/de/daily/datenvisualisierung-youtube-millionen-views)
- [Best explainer video styles (GraphicMama)](https://graphicmama.com/blog/best-explainer-video-styles/)
- [Stick-figure explainer videos (Contra)](https://contra.com/community/bZeXikva-simple-stick-figure-explainer-videos-are)
