# Reel Studio v2.0 plan: a series studio

v2.0 turns Reel Studio from "one idea, one video" into **a studio for whole series**. You
describe the series once, outline each episode, and Claude (through MCP) writes a storyboard
that is mostly data. Everything that repeats from episode to episode is generated rather than
rewritten. Two kinds of series share one engine:

- **Faceless explainer series**, in the style of the Glimpse web series (two seasons, 20
  episodes): diagrams, boards, phone UI, charts and a cinematic look, with narration.
- **Stickman character series**: a recurring cast who explain tech and non-tech topics through
  short, light-hearted skits with dialogue, gestures and props.

Finished videos go to YouTube as unlisted uploads and are shared on Viva Engage as links,
which avoids Viva Engage's 5 GB storage limit.

## Ground rules (unchanged from v1)

1. **Open source and local.** No paid service is needed. Voice is Kokoro; rendering is
   HyperFrames in headless Chrome plus FFmpeg. Cloud providers stay optional.
2. **CPU only.** CSS, SVG, Canvas 2D and GSAP in the default path. WebGL is allowed only in
   `custom` scenes, never in built-in components (headless Chrome on a CPU falls back to
   SwiftShader). Render time per video second must not grow by more than 20% over v1.1.
3. **Deterministic.** The same storyboard and seed always give the same video. Every effect is
   a pure function of time and works when the renderer seeks to any frame.
4. **The storyboard is data.** The AI writes JSON validated by a schema. Code is written only
   for the few signature scenes that no component covers.

## Why v2.0

### What we measured in v1.1

- One 9-scene TLS storyboard went through the browser, the CLI and MCP. All three gave nearly
  the same video: the storyboard decides the content, the director decides the look.
- The director only chooses between three card layouts (outlined card, colour wash,
  accent-edged card, in `scenes/arrangements.ts`). Every scene is a box in the top 55% of a
  9:16 frame, and the bottom 40% is empty.
- v0.8.0 looked more premium because each of its six presets had its own art direction:
  frameless type at large scale (`120 → 180`), soft colour fields, an editorial serif look and
  a cinematic photo treatment. Those presets are still in `src/engines/hyperframes/presets/`,
  but storyboard videos never use them.
- A render takes about 10 to 12 seconds per video second at standard quality on the
  maintainer's laptop, and the one worker runs one job at a time.

### What we learned from Glimpse

| Measure                                   | Glimpse (two seasons)                                                                                                                                                |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Episodes                                  | 20, plus 2 trailers; about 6 minutes each                                                                                                                            |
| Scene files                               | 344, each 150 to 300 lines of hand-written HTML and JS                                                                                                               |
| Recurring series formats (same each time) | About 160 (45%): sting 20, cold open 20, app moment 20, call to action 20, end card 20, recap 19, cliffhanger 19, puzzle 12, map 7                                   |
| Topic scenes                              | About 180, built from roughly 15 recurring visual patterns                                                                                                           |
| Shared kit already parameterised          | Series sting, notification banner, procedural phone, skyline, iceberg                                                                                                |
| Data already structured                   | `narration.json` (lines per scene), `timeline.json` (line timings), `sfx/sNN.json` (`[time, sound, gain]` cues), `episode.json` (series mark and on-screen counters) |
| WebGL                                     | 31 of 344 scenes                                                                                                                                                     |

So at least half of every episode repeats, and most of the rest follows a handful of visual
patterns. That half should be generated, not rewritten. The 15 visual patterns are:
boards and columns, flow and architecture diagrams, sequence diagrams, charts with count-ups,
phone screens and notifications, pricing tiers, comparison cards, people and role maps, maps,
timelines, checklists, code and terminal, quote and callout cards, big-number moments, and
the iceberg or layered reveal.

## The model

```
series.json  ─┐
              ├─▶  planner  ─▶  storyboard.json (v2)  ─▶  render  ─▶  MP4 + posting kit
outline.md   ─┘     │                  ▲                                  │
                    └─ Claude via MCP ─┘                                  ▼
                       (narration, component                       YouTube (unlisted)
                        choice and data only)                      + Viva Engage post
```

### `series.json`: written once per series

- `kind`: `"faceless"` or `"stickman"`.
- `look`: one art direction (see Phase 1), format (16:9 or 9:16), fonts, palette.
- `voice`: the narrator voice, or each cast member's voice for stickman.
- `cast` (stickman): characters, each with a name, colour, voice, personality notes for the
  writer, and a catchphrase.
- `sets` (stickman): reusable backdrops (office, server room, coffee shop, street).
- `formats`: the recurring scenes and their defaults, such as the sting, cold open, recap,
  cliffhanger, call to action and end card, or for stickman the intro gag and sign-off.
- `hud`: persistent on-screen counters (Glimpse's DAY and WAITLIST) with their starting values.
- `music`: the mood table, which maps each scene's mood to a bundled track style.

### Storyboard v2

Storyboard v2 is a superset of v1: every v1 storyboard stays valid. New fields:

- `series` and `episode`: link to a series file and give the episode number and title. The
  planner then fills the recurring formats; the storyboard only overrides them (for example
  the recap's three points, or the cliffhanger line).
- **Beat cues** on any scene: `"cues": [{ "on": "API gateway", "do": "reveal", "target": 2 }]`.
  The element appears on the spoken word, using the word timings the voice step already
  measures. Without voice, the estimated timing is used.
- `sfx` per cue: a sound on every visual event, as in Glimpse's cue files.
- `hud` changes: `"hud": { "WAITLIST": 2400 }` animates the counter at that scene.
- New scene types: the component library (Phase 2), `skit` (Phase 4) and `custom` (Phase 3).

## Phases

Each phase ends with something usable, in this order.

### Phase 1: Looks and compositions

The biggest visual gain, and the base every later phase builds on.

- New layout families for the director: `hero-type` (frameless headline at 2 to 3 times the
  usual scale), `split-band` (headline band and visual band), `asymmetric` (off-centre, with a
  large numeral or icon), `full-bleed` (picture or illustration edge to edge, type on a scrim)
  and `card`, kept for about one scene in four.
- A layout grid for 9:16 that always uses the full height, and a 16:9 cinematic grid (Glimpse
  is 16:9). Captions get a fixed band in both.
- **Looks** a storyboard or series can ask for: bring back the v0.8 art directions
  (`creator-punch`, `editorial`, `cinematic`, `data-story`, `developer`), and add a `glimpse`
  look modelled on the series: dark gradient fields, mono kicker labels, Bebas headlines, an
  Instrument Serif italic for asides, and glowing outlined panels. Each look sets its own type
  scale, layout weights, backgrounds and transition personality.
- Background systems that cost little on a CPU: soft colour fields, gradient meshes, film
  grain and vignette.

Done when the TLS storyboard's contact sheet in the `glimpse` and `developer` looks is clearly
better than v1.1's, at no more than +20% render time.

### Phase 2: The component library and beat sync

- Build the 15 Glimpse patterns as data-driven scene types, porting the Glimpse kit
  (`glimpse-series/kit/js`) where it already exists:
  `board`, `architecture`, `sequence`, `chart` (with count-up), `phone`, `notification`,
  `pricing`, `compare`, `roles`, `map`, `timeline`, `checklist`, `code` and `terminal`
  (type-on, then highlight the line being spoken), `callout` and `layers` (iceberg).
- Beat cues: elements, connectors (drawn as SVG strokes) and packets moving along paths all
  start on the spoken word.
- Sound cues tied to the same events, from the bundled effects set.
- Kinetic type by default for hooks and statements.

Done when one Glimpse episode (S1E01 "The Napkin") rebuilt as a storyboard covers at least 12
of its 17 scenes with components alone.

### Phase 3: The series layer and the planner

- `series.json` and the recurring formats: sting, cold open, recap, cliffhanger, call to
  action, end card and puzzle letter, plus the HUD counters.
- The **planner**: given `series.json` and an outline (the shape of Glimpse's `EP.md`), it
  fills every recurring scene and leaves the topic scenes as briefs for the writer.
- A `custom` scene type: a HyperFrames sub-composition written in the Glimpse scene contract
  (scoped ids, `draw(t)`, safe zones). It is the outlet for signature moments, and it reuses
  the existing import path for HyperFrames blocks.
- Continuity: transitions that match on a shared element, a slow camera across the episode,
  and a recurring motif.
- Chapters for long episodes, which already render in reusable sections.

Done when S1E01 is rebuilt from `series.json`, an outline and one storyboard, with at most
three `custom` scenes, and the writing step takes under 15 minutes of Claude time.

### Phase 4: Stickman series

- **Rig:** an SVG stickman with a head and torso and jointed arms and legs (shoulder, elbow,
  hip, knee), drawn with clean strokes so it renders fast. Keeps the existing presenter parts:
  12 mouth shapes timed to phonemes, blinks, raised brows on a question.
- **Pose library**, each a set of joint angles blended in and out: stand, point, wave, shrug,
  think, facepalm, type, walk, run, jump, celebrate, fall over, sit, hold an object.
- **Expressions:** neutral, happy, confused, shocked, smug, worried, angry.
- **Props and sets** in SVG: laptop, phone, server rack, padlock, cloud, database, whiteboard,
  coffee cup, desk; and backdrops for office, server room, coffee shop, street and stage.
- **The `skit` scene type:**
  ```json
  {
    "type": "skit",
    "set": "office",
    "cast": ["bob", "ana"],
    "lines": [
      {
        "who": "ana",
        "say": "Why is the site down again?",
        "do": [{ "on": "down", "pose": "facepalm" }]
      },
      {
        "who": "bob",
        "say": "No idea. It works on my machine.",
        "do": [{ "on": "No idea", "pose": "shrug" }]
      }
    ],
    "props": [{ "id": "server", "at": "right", "on": "machine", "do": "smoke" }]
  }
  ```
  Each line is spoken in its character's voice, the mouth moves only for the speaker, and
  others react (look at the speaker, idle breathing).
- Skits mix with explainer scenes: a character can walk on and point at a diagram.
- Light-hearted beats: entrances and exits, a few comic sound effects, and a "freeze and label"
  moment for jargon (the frame freezes and the term is defined on screen).

Done when a 2-minute, two-character stickman episode on a tech topic renders from one
storyboard, with no custom code, and a viewer can follow it with the sound off (captions on).

### Phase 5: Claude and MCP as the main way in

- MCP tools for series: `create_series`, `plan_episode` (outline in, storyboard draft out),
  `create_episode`, plus series-aware `review_video` and `revise_video`.
- Make `review_video`'s frame check work without voice (it reported "unavailable" in v1.1),
  and add checks for: content filling less than 70% of the safe area, text wrapping in the
  middle of a word, text colliding with captions, and scenes where nothing moves for more
  than 2 seconds.
- Fix the gaps found in v1.1's MCP run:
  - `create_video` and `revise_video` stop waiting after 10 minutes, so return a job
    immediately and report progress;
  - `revise_video` should update the same project, not create a new one;
  - edits beyond headlines should still reuse unchanged render sections.
- An MCP prompt per series type, so Claude has the rules and the component catalogue in one
  short read.

### Phase 6: Publishing

- An export preset for YouTube: a high-quality master (YouTube re-encodes it anyway), chapters
  in the description, and a 1280×720 thumbnail. These already exist in v1.1's posting folder.
- Optional uploader, off by default: the YouTube Data API with your own OAuth sign-in, upload
  as `unlisted`, return the link.
- A Viva Engage post draft per episode: hook line, three takeaways, the YouTube link, hashtags.
- The video file stays local; nothing is published without an explicit action.

## Quality and test plan

- **Golden set:** the TLS storyboard, three Glimpse episodes converted to storyboards (S1E01,
  S1E03, S2E05) and one stickman pilot. Rendered on every visual change, with contact sheets
  compared side by side.
- Existing unit and scene tests keep passing; every new component gets a scene sheet in all
  formats and a seek test (same frame at any seek order).
- Track per episode: render time, share of scenes generated from formats, share from
  components, number of `custom` scenes, and Claude time spent writing.

## Measures of success

| Measure                          | Glimpse today                           | v2.0 target                                       |
| -------------------------------- | --------------------------------------- | ------------------------------------------------- |
| Hand-written code per episode    | 17 scene files, about 3,000 lines       | At most 3 `custom` scenes                         |
| Recurring scenes written by hand | About half of every episode             | None: generated from `series.json`                |
| Writing an episode               | Several agents and review rounds        | One storyboard from an outline, then one revision |
| Changing a line                  | Edit code, re-render the whole episode  | Edit JSON, re-render only the changed sections    |
| Where the video lives            | Viva Engage (150 to 250 MB per episode) | YouTube unlisted, shared as a link                |

## Risks

- **Ceiling of templates.** Components will not match the best hand-made Glimpse scenes. The
  `custom` scene type is the outlet; the library grows from whatever custom scenes keep
  repeating.
- **Render time.** More motion and longer episodes cost CPU time. Section reuse, draft
  previews and the +20% budget keep it in check; three episodes can render in parallel on a
  machine with enough cores.
- **Stickman animation quality.** Poses blended by joint angles can look stiff. Easing,
  overshoot and small secondary motion (head bob, follow-through) are part of Phase 4, not
  polish for later.
- **Schema growth.** Storyboard v2 stays a superset of v1, and the MCP prompts list only what
  each series type needs, so the writer's context stays small.

## Order and milestones

| Milestone | Contents       | Proof                                                         |
| --------- | -------------- | ------------------------------------------------------------- |
| M1        | Phase 1        | TLS storyboard in `glimpse` and `developer` looks             |
| M2        | Phase 2        | S1E01 as a storyboard, at least 12 of 17 scenes by components |
| M3        | Phase 3        | S1E01 from `series.json` and an outline                       |
| M4        | Phase 4        | Two-character stickman pilot, about 2 minutes                 |
| M5        | Phases 5 and 6 | One episode of each type made end to end through MCP          |

## Progress

### M1 (looks and compositions): first cut done

- New `glimpse` theme: Bebas Neue, DM Sans and Instrument Serif bundled (OFL-1.1), an
  `aurora` stage (two soft glows, a dot grid, a vignette; gradients only), glowing headlines,
  dark glass panels and a gradient-edged peak card.
- Themes can weight the director's layouts. The new frameless `hero` layout is given only to
  text-only scenes, whose headlines pack into short lines and may grow to 20% of the frame
  height (26% in 16:9). Themes without weights keep the classic director exactly.
- Frame lint counts gradient-filled panels as filled.
- TLS storyboard: every frame check passes in 16:9; in 9:16 two hero title cards measure
  0.42 and 0.44 against the 0.45 fill threshold (a tall, narrow title cannot cover as much of
  the safe area as a card box).
- Draft render of the 16:9 TLS storyboard: 103 s for `glimpse` against 153 s for
  `midnight-tech` (an earlier commit message said 128 s; that run used the wrong theme).
  Standard quality with voice: 724 s for 81 s of video.
- Not yet: the other v0.8 looks, `split-band`, `asymmetric` and `full-bleed` layouts, and
  kicker labels. They move to the next M1 pass or fold into M2.

### Quality fixes (after M1)

- Voice: narration was upsampled from 24 kHz to 44.1 kHz by linear interpolation, leaving a
  hiss above 12.5 kHz at -22 dB against the voice. A band-limited (Kaiser-windowed sinc)
  resampler brings it to -83 dB. The server uses the full-precision Kokoro model when it is
  installed, as the Glimpse pipeline does.
- Fonts: un-aliasing DM Sans in M1 changed the body font of every theme (older compositions
  say "DM Sans" and mean Inter). The bundled faces are now `DMSans` and `InstrumentSerif`.
- Glimpse text: no wide glow on headlines, series-sized captions, and the `high` export
  quality (CRF 15, as the Glimpse masters use).

## Direction change: a Glimpse series engine, not a skin

The goal is now explicit: every Glimpse episode generated from JSON, looking and sounding
the same as the hand-made ones. M1 showed that a theme on the generic engine cannot get
there: that engine places one card or one stack of type in a region and fits the text to
it, while Glimpse scenes are art-directed 1920 by 1080 compositions whose every element is
placed and timed to the spoken line.

So from M2 on, the series path renders with **Glimpse's own kit and scene contract**:

1. **Series engine.** A new composition builder for `series` storyboards that reuses the
   Glimpse kit (`kit.js`, `series.js`, `glimpse.js`, `root.js`): the root timeline with the
   colour glows, grain, series mark, HUD counters and captions, and one sub-composition per
   scene. Generic storyboards keep the existing engine.
2. **Voice and timing like the series.** Kokoro `af_heart` at the series speed, each line
   timed (`timeline.json` shape), scene lead and tail, and cues that fire on a line or a word.
3. **Templates made from the real scenes.** Each recurring format (sting, cold open, recap,
   cliffhanger, call to action, end card, app moment, iceberg, map) and each common topic
   pattern becomes a parameterised template derived from the Glimpse compositions that
   already use it, filled from the storyboard's data.
4. **Parity tests.** For a slice of a real episode, render the original and the JSON version
   and compare frames side by side at the same times. Short slices only (6 to 10 scenes, 30
   to 40 seconds) while iterating.

Parity is reached format by format, starting with S1E01's sting, cold open and the scenes
that recur in every episode, then the topic patterns, until whole episodes rebuild.

### M2, slice 1: S1E01 sting and cold open

- Series engine (`src/series/`): the episode schema, the vendored Glimpse kit (unchanged),
  the project writer (a port of the series build step), generated `sting` and `end` formats,
  custom scenes, and series voicing (flow takes, line boundaries from pauses, cached takes).
  `node --import tsx scripts/series-render.ts <episode.json> -o out.mp4`.
- Measured how much each recurring format really repeats across episodes: sting 96% and end
  card 100% of lines shared; call to action 61%; iceberg 60%; map 48%; app moment 40%;
  recap 38%; cliffhanger 27%; cold open 18%. Only the sting and end card are true templates;
  the rest are written per episode, so they stay `custom` scenes (or become components where
  patterns repeat).
- Parity, 27.6 s slice (sting from JSON, cold open as a custom scene):
  - with the original timing and mix: SSIM 0.985 to 0.996 per 3 s, worst frame 0.978;
  - voiced by Reel Studio (Kokoro fp32, native 24 kHz): every line within 0.3 s of the
    original, scene 23.35 s against 23.20 s, Whisper transcript word for word, SSIM 0.95 to
    0.996 (events follow the new line times).
- Not yet: the series music and sound-effect score (the slice has voice only), and the
  episode outline planner.

### M2, slice 2: score and the thumbnail card

- Score from JSON (`src/series/score.ts`): the series synth (`kit/tools/audio.mjs`, vendored
  unchanged) plays a bed from each scene's `mood`, the episode's `score.moments` (drone,
  riser, motif, braam), the series sting and end card, and each scene's `sfx` cues (seconds
  into the scene as the series cue files write them, or anchored to a line or a word). The
  series mix ducks only the music under the voice and normalises to -16 LUFS.
  On the S1E01 slice: -16.3 LUFS against the original's -16.2, the same loudness range and
  peak, and a music envelope that correlates 0.998 with the original.
- `thumb` format: a scroll-stopping first frame, complete on frame 0 (big condensed claim
  with highlighted words, the series bot with an expression, a prop icon, a sticker badge,
  a hot glow), held about 1.2 s and punched out into the next scene on a whoosh. The render
  saves that frame as `<video>.thumbnail.jpg` (1280 by 720).

### M2, slice 3: no-code scenes (`compose`)

- A scene can be pure JSON: `"format": "compose"` with a backdrop (`set`: `desk`, `dark`),
  camera keyframes, and elements (`note` with `stamps`, `icon-grid`, `code`, `counter`,
  `aside`, `slam`, `roadmap`, `text`) placed in 1920 by 1080 pixels and timed to a spoken
  line or word. `src/series/compose/runtime.js` builds and animates them; the schema
  (`src/series/compose/schema.ts`) validates every element.
- S1E01's cold open is rebuilt with no HTML: `examples/series/glimpse-s1e01-opening.json`
  (thumbnail card, sting and cold open). It matches the original frames closely; the
  graveyard tiles are flatter and the code panel's status pill needs a check.
- HyperFrames drops a scene root's id when it inlines the scene, so compose renders into a
  `#<id>-stage` child.

### M2, slice 4: the compose element library and S1E01 from JSON

- Parity polish on the cold open (tile colour, status pill, grid dimming, the grid label
  above the vignette) and an optional uploaded cover on the thumbnail card (`data.image`).
- Element library (`src/series/compose/elements/`, plug-ins the runtime places and
  times): title, kicker, quote, phone, bars (stacked, hidden values), stat, cards, board
  (pool to columns, card chips, column highlight), diagram (links, frame, padlocks that open
  into the gradient), browser, list, people, notes, line-chart, dots, timeline, receipt,
  ticket, checklist, badge, gauge, logo, and wrappers for the kit's notification, app phone
  screens, iceberg and skyline. Backdrops `night` (tinted, grid, lines, glows) and
  `blueprint`. Any element can `moves` (glide, scale, fade on a beat), `pulse`, `float`, and
  use the series gradient as a colour.
- Score: `groove` moments and moments that run from one line to another (`toLine`).
- All of S1E01 is JSON: `examples/series/glimpse-s1e01.json` (18 scenes, no scene code),
  built scene by scene against the original render (frames compared at every spoken line).
  Remaining differences are effects the library does not have yet: the s03 card flip and
  pencil writing, s04 notes flying in, s05 scissors cut, s10 connectors with packets, s11
  drafting intro and wire packets, s12 building with crane, s16 hub lines and light cone.
- Tests: every element type must appear in a demo or the S1E01 episode, and no two elements
  may define the same CSS class (two clashes were found that way).

### M2, slice 5: S1E01 timing, loudness and text fit

- Voice pace: the series was voiced with kokoro_onnx, which cuts a scene's phonemes into the
  longest batches under 510 at punctuation; Kokoro picks its speaking style from each batch's
  length. Our 320-character cut made long scenes about 2 s slower each (the episode ran 15 s
  long). The voicing now ports that batching exactly (`phonemesOf`, `splitPhonemes`): the
  episode is 362.2 s against the original's 360.8 s plus the 1.6 s thumbnail card.
- Loudness: the producer's audio pass left the export 0.9 dB under the mix with hotter peaks;
  the series CLI now muxes the finished mix itself (-16.1 LUFS, -1.3 dBTP).
- Text: the runtime shrinks nowrap text wider than its box once the series fonts are in.
  `npm run series:text-check -- <projectDir>` loads each compose scene, steps through its lines
  and reports text that overflows, straddles another element's edge, shows through a
  see-through box, or overlaps other text (deliberate overlays are marked `overlay`). All of
  S1E01 passes.

### M2, slice 6: S1E02 from JSON, and series episodes in the studio and over MCP

- `examples/series/glimpse-s1e02.json` is all of S1E02 (19 scenes, 388 elements), written from
  the original episode with the existing element library; every scene passes the schema and the
  text check. Its estimated length is 5:25 against the original's 5:23.
- Step 5 (editor + MCP) is in: a **Series** page (`/series`, `/series/[id]`) to create an
  episode from pasted or uploaded JSON or an example, edit scenes (narration, pauses, mood, SFX,
  visuals), episode settings (mark, voice, volumes, HUD, music moments), the cover image, and the
  raw JSON, with a live check (issues block a render, warnings such as a cue word missing from
  its line do not). Renders run as `series_episode` production jobs on the worker, with progress,
  cancel, the video, its thumbnail and a contact sheet. MCP has four default tools
  (`get_series_episode`, `save_series_episode`, `set_series_cover`, `render_series_episode`) and
  the resources `reel://series/guide`, `reel://series/schema`, `reel://series/example`. The CLI
  and the job share `src/library/series-render.ts`. Guide: `docs/SERIES.md`.

### Step 6: the outline planner

- An outline (`src/series/outline.ts` reads Glimpse's `EP.md` shape: code, title, length,
  topics, recap, call, cliffhanger, hidden letter, facts table) becomes an episode in two writing
  steps, each one JSON reply from any writer (`src/series/plan.ts`,
  `src/library/series-planner.ts`, `plan.json` beside the episode):
  1. the script: narration, title and visual brief per scene; the planner adds the thumbnail,
     sting, end card, mark, voice and HUD (carried from the previous episode) and a title card per
     scene, so the rough cut renders;
  2. each scene's visuals: the exact lines, the brief, the element catalogue generated from the
     schema, the guide's compose section and the two most similar finished scenes.
- Dashboard: **New episode → An outline** and the **Plan** tab (copy prompt, paste reply, fix
  request). REST: `POST /api/series-episodes/plan`, `GET|POST /api/series-episodes/[id]/plan`,
  `GET|POST /api/series-episodes/[id]/plan/[sceneId]`. MCP: `plan_series_episode`.
- Tried on S1E03's real outline: the script (17 scenes, 872 words, estimated 5:17 against the
  outline's 5:29) and one scene's visuals applied with no issues; the rough cut builds.
- Not yet: running a configured AI provider (Gemini, OpenAI, a local model) automatically; its
  structured call is shaped for Storyboard v1, so it needs a per-call JSON Schema first.

### M4: the stickman series (started 2026-11-30)

- 2026-11-30, cast and voices: episode JSON takes an optional `cast` (id, name, colour, style,
  Kokoro voice and speed, planner notes) and lines an optional `who`; `series` also accepts
  `"stickman"`. Voicing reads each run of one speaker's lines in that speaker's voice with a
  0.3 s turn gap and keeps `who` on the timeline. Episodes without a cast voice exactly as
  before (unit test compares the timelines).
- 2026-11-30, rig, skit, props and sets: `src/series/compose/stickman.js` (one rig, five styles,
  sixteen poses, ten expressions, letter-timed mouths, blinks, breathing, listeners turning to
  the speaker, lit name tags) and the `skit` compose element (cues on lines and words, eleven
  props with effects, entrances, exits, bubbles, freeze-and-label). Sets office, server-room,
  coffee-shop, street, stage; comic sound effects boing, thud, scratch, slip, alarm, error.
  Verified on `examples/series/stickman-demo.json` (51.7 s): build-only project, frames at the
  beats, text check clean; all 25 existing episode files still validate.
- 2026-11-30, the pilot: `examples/series/stickman-pilot.json` ("Why is the site down?", Ana
  and Bob, 35 lines, 297 words) voices to 1:54 plus the end card. It mixes skits with a
  diagram, a code panel, a checklist and a title card that is also the thumbnail (a compose
  scene with `data.thumbnail`). Verified by a build-only project, frames at every beat and
  inside each freeze-and-label window, and a clean text check. Not rendered to MP4 yet.
- 2026-11-30, planner: a plan with a `cast` (or continuing from `stickman-pilot`) asks for
  dialogue with `who` on every line, refuses lines without a known speaker (with their paths),
  and makes a talking rough cut (title card and thumbnail, each scene's speakers on the set its
  brief names, end card). Scene prompts carry the cast, the skit rules and vocabulary, the
  guide's new "Stickman skits" part and pilot/demo scenes as examples. Glimpse prompts are
  unchanged (tested). Verified by unit tests and an integration test on real files; not tried
  with a live writer yet.
- 2026-11-30, MCP: `plan_series_episode` takes `cast`; new resource
  `reel://series/stickman-example`; MCP prompts `series-explainer` and `series-stickman` (the
  steps, the rules and the vocabulary in one read). `render_series_episode` unchanged (a job at
  once, then progress and the contact sheet). test:parity passes.
- 2026-11-30, dashboard: a **Cast** tab (add a character; name, style, colour, Kokoro voice
  and speed, notes) and, on every line of an episode with a cast, a speaker picker; in a skit
  scene also a pose and an expression picker that write a `do` cue at the line's start. Checked
  in the app on the pilot (no console errors) and by component tests.
- 2026-11-30, docs: `docs/SERIES.md` "Stickman skits" (the cast, the skit element, vocabulary
  tables, mixing, the title card, planning), the pilot's row and known gaps in
  `docs/series/episodes/README.md`, the README and `docs/FEATURES.md`.
- Done when (Phase 4): the two-character, two-minute pilot builds from one JSON with no scene
  code and reads with the sound off in its frames (lit name tags, mouths, freeze-and-label
  cards, captions on). Claude can plan, save, check and render the same kind of episode over
  MCP (`plan_series_episode` with a cast, `save_series_episode` with `checkOnly`,
  `render_series_episode`).
- 2026-11-30, check render of the pilot: 3:28 for 1:54.5 at 640x360, 15 fps; -16.0 LUFS,
  -1.4 dBFS peak, no silence over 2 s. Frames from the video at speaker turns and inside each
  freeze-and-label window show the captions, lit name tags, grey frozen set and term cards; the
  contact sheet and thumbnail are as planned.
- 2026-12-03, voices: the episode and cast voice pickers list all 54 local Kokoro voices by
  language and play the podcast editor's cached sample (`/api/voice-preview`). Checked in the
  app. An MCP smoke test over stdio against the running studio listed the `series-stickman`
  prompt, read `reel://series/stickman-example` and started a plan with a cast.
- 2026-12-04, voice modal: "View all" next to each series voice field opens every voice as a
  table per language (the Voices page gallery in a new grouped mode) with a sample and Use.
- 2026-12-04, preview before render: **Preview** in the series editor plays the draft (saved or
  not) scene by scene in the render's own page. Every scene plays at once with draft timing
  from its word count; scenes are voiced, scored and mixed one at a time in the studio server
  (the watched one first), and a voiced scene plays with its real timing and sound from its next
  start. The next scene is loaded behind the current one, so scenes follow without a gap. A
  scene's audio key covers only what is heard, so visual edits keep its sound. Measured on the
  sample comedy night: the player opened in 0.9 s with cached voice; a reworded line was voiced
  again in about 7.5 s; a pose change showed in about 1 s; the audio clock and the scene clock
  stayed equal (5.96 s / 5.96 s); a preview frame matched the render project's frame at 12.5 s.
  Also: the series page head is shared between the project and the preview (project output
  byte-identical, checked by diff), the series voice is its own module so the studio server
  does not load frame capture, and the scorer's runtime import is left unbundled.
- Not yet: a full-quality render of the pilot, any render of the demo, a listen-through of the
  two voices and the comic sound effects, a live writer run of the stickman
  planner, speaker names in captions (needs a kit change), the narration pausing during a
  freeze, phoneme-timed lip sync, a preview over MCP, and a preview for `custom` scenes. Still pending after
  this feature, not started: Phase 6 publishing (YouTube unlisted upload with your own OAuth
  sign-in, a Viva Engage post draft) and the Phase 5 MCP gaps (job-based create and revise,
  `review_video` checks).
- 2026-12-04, next: the plan for formats, scene recipes, 9:16 series, media and viral format
  packs (chat story, quiz, countdown, story narration, data race, iceberg, whiteboard,
  documentary, calm), with research on what people post and the gaps from the user's side, is
  in [FORMATS_CHECKLIST.md](FORMATS_CHECKLIST.md).

### V3 (formats, recipes, aspect ratios): see [FORMATS_CHECKLIST.md](FORMATS_CHECKLIST.md)

- 2026-12-04, M5.1 format catalog: `src/series/catalog.ts` lists four formats (narrated
  explainer, cold open, stickman skit, building blocks) that hold all 8 bundled examples.
  **From a format** on the Series page shows each with a frame of its draft preview
  (`npm run series:thumbs`, 31 s for all eight, no voice), its aspect ratios, length and
  MCP prompt; **Use this example** makes an episode in one click and **New one like this…**
  plans one from a title, topic, length (and cast) with the example as `from`. MCP:
  `list_series_formats` and `reel://series/formats`. New fast-loop tool:
  `npm run series:draft` builds a project timed from the word count and takes frames or a
  contact sheet in seconds (two scenes: 5 s).
- 2026-12-04, M5.2 scene recipes: a `recipe` compose element (`src/series/compose/recipes.ts`)
  expands at build time into placed elements, in 12 recipes (title card, big number, versus,
  before/after, myth vs fact, steps, ranked list with countdown, timeline, quote,
  definition, how it works, chapter), two layouts each that alternate by scene. Parts
  appear on the lines in order; text is sized from its length. `recipes-demo.json` (2:00,
  every recipe) is the new **Recipe explainer** format. The text check is clean for all 12
  in both layouts; the 27 existing episodes build byte-identical draft projects (947 files)
  with and without the change. Editor: **Explode recipe** (checked in the app: one recipe
  became its 8 elements). Planner scene prompts list the recipes first; MCP prompt
  `series-recipes`. Not done: the size target (0.40 of the exploded scene, aim was under a
  third), a live planner run, an MP4 render, `skit-with-diagram`.

- 2026-12-04, M5.3 aspect ratios: `episode.aspect` ("16:9" default, "9:16", "1:1";
  `src/series/aspect.ts`). Recipes lay out natively in one column on a canvas scaled 1.5x
  (1.25x square) with a shrink pass (`recipes-column.ts`); skits stand full size on a lower
  floor with cast and props moved in and bubbles kept in frame; other scenes and cards show
  their 16:9 stage at the frame's width. The framing runs in `compose/aspect.js`, loaded only
  by 9:16 and 1:1 pages, so 16:9 builds are unchanged (28 projects, 980 files identical).
  `series:render|draft --aspect`, Renders tab **Frame**, Episode tab **Frame**,
  `render_series_episode` `aspect`; the text check reports text outside the frame's safe area.
  Real draft renders at 1080x1920: stickman pilot (115 s, 5 min 29 s) and three recipe scenes
  (27 s, 1 min 51 s), both text-check clean.

- 2026-12-04, M5.2 closed: `skit-with-diagram` recipe (the explainer points at each box as it
  appears, then stands; the second character listens; in 9:16 and 1:1 the pointing aims where the
  fitted diagram lands). The recipe form of the pilot's s02 is 0.25 the size of the hand-made
  scene. 1:1 skits stand 18 px higher so name tags stay inside the safe area.

- 2026-12-04, M5.4 media: `media` element for images and clips (fit, frame: rounded, browser,
  phone; Ken Burns zoom and pan; caption; clip `start`). Files live in the episode's `media/`
  folder (editor **Add media**, `add_series_media`, `POST .../media`; clips re-encoded with a
  keyframe a second) and are copied into the project; the render shows clips as 30 fps JPEG
  frames because a `<video>` in a scene composition made HyperFrames blank earlier scenes.
  `media.js` loads only for episodes with media, so other projects are unchanged. Fixed in
  passing: the 9:16/1:1 scene spec did not escape `<`.

- 2026-12-04, M5.5 backdrops: `paper`, `mesh`, `studio`, `data-grid` and `ambient` sets in
  `sets.js` (loaded only by episodes that use one), and `rotate` on a scene's set or the
  episode: look, tint and glows from the scene number. Dashboard: Episode, Backdrops.

- 2026-12-04, M5.6 transitions: `compose.transition` (fade, cut, whip, wipe, zoom-through,
  match). Each side of a cut plays its half from a hidden `transition` element run by
  `transitions.js` (loaded only when used). Dashboard: a compose scene's Way in.

- 2026-12-04, M5.7 captions: `episode.captions` (`style` line or karaoke, `speakers`,
  `color`) drawn by an overlay after root.js, so episodes without it build as before.
  Dashboard: Episode, Captions.

- 2026-12-04, M5.8 props: `meter`, `device`, `place` and `prop` in `props.js` (loaded only
  when used); house, gauge, phone and progress rebuilt from them in JSON.

- 2026-12-04, M5 closed. Milestone checks: every bundled and docs episode built at 0a4bec0
  (before M5.2) and at HEAD in 16:9: 26 of 27 projects byte-identical, the 27th
  (glimpse-elements-demo-2) differs only by its new scenes s83 (media) and s84 (props).
  Unit suite 1743 passed; integration 353 passed. The failures are not from M5: the glossary
  wording in paste-storyboard (older commit c36ba0c), symlink tests (EPERM on this machine),
  process supervision and FFmpeg cancellation on Windows. Real draft render of the
  transitions demo plus a props scene with karaoke captions (25.7 s, 1080p, 107 s): frames
  from the MP4 show each transition, the props and the lit words. Parity OK, secret scan
  passed.

- 2026-12-04, M6.1 chat story: format packs get one aspect-aware recipe module
  (`recipes-packs.ts`), add-on files loaded per element, a `guide` per format (outline and
  `series-<pack>` prompt) and a planner that keeps an example's cast and frame. First pack:
  the `messenger` element (`chat.js`) and `chat` recipe, `chat-story-demo`.

- 2026-12-04, M6.2 story narration: `post` element (body lit word by word from the voice
  timings) and generated `satisfying` loops (marbles, runner, slime) in `story.js`; `story`
  recipe with an optional clip; `story-demo`.

- 2026-12-04, M6.3 quiz: `quiz` element (`quiz.js`) and recipe with choice, true/false,
  emoji and would-you-rather variants, a countdown ring, a running score and a comment
  prompt; `quiz-demo`.

- 2026-12-04, M6.4 top-N and facts: `rank` element (`topn.js`) with a ladder and a gold
  final, `countdown` and `fact` recipes (label, icon, fact, source, replay hook); `topn-demo`.

- 2026-12-04, M6.5 data race: `race` element (`race.js`) from rows or CSV with smooth
  overtaking, value labels, flags or icons, a period counter, commentary, and a map style;
  `race` recipe; `race-demo`.

- 2026-12-04, M6.6 iceberg: `iceberg` recipe over the Glimpse iceberg art, tiers with depth
  labels and items, the view sinking tier by tier in 16:9; `iceberg-demo`.
- 2026-12-04, M6.7 whiteboard: `sketch` element (stroke-drawn icons, written text, arrows,
  circles, a drawing hand), `whiteboard` set and recipe, `captions.box` for light sets,
  `whiteboard-demo` and the new `glimpse-elements-demo-3`.
- 2026-12-05, M6.8 documentary: `archival`, `dateline`, `atlas` and `chronicle` elements,
  the `archive` set, `dateline` and `chronicle` recipes; `docu-demo`.
- 2026-12-05, M6.9 calm: `verse` and `breathe` elements, the `calm` set (aurora, rain,
  stars, waves), the `verse` recipe and a scene `hold` for long music-only scenes;
  `calm-demo`.
- 2026-12-05, M6.10 quick formats: `versus`, `before-after`, `myth-fact` and `pov` formats
  with examples, and the `pov` recipe.
- 2026-12-05, M6 closed: 28 of 29 pre-M6 example projects build byte-identical to the
  pre-M6 base (`c97a0a9`); the 29th, `glimpse-elements-demo-2`, only gained scenes
  s85–s89 and their add-ons. `npm run test:parity` OK (103 MCP tools); unit suite 1763
  passed. Of the 4 unit failures, 3 were timeouts under load that pass on rerun, and 1
  was a glossary wording failure from before M6, fixed in `ad4bb3e`. Integration suite
  355 passed; its 3 failures happen at the base too (Windows symlink EPERM and FFmpeg
  cancellation timing on this host). A real draft render of `calm-demo` (9:16, 58.18 s,
  as planned from the scene holds) took 2m25s, and music plays through the held scenes.
  Dashboard: **Caption box** and **Lasts at least** update the episode JSON and the
  length estimate.
- 2026-12-05, M7.1 skit captions: `pop` and `comic` caption styles, the speaker's name on a
  tab above the line, and lines tinted in the speaker's colour (`captions-plus.js`, loaded
  only when used); new example `stickman-two-demo`.
- 2026-12-05, M7.2 freeze that pauses the voice: a skit label's `pause` inserts silence after
  its line (voice, draft timing, preview key) and holds the freeze through it; the first
  feature of the skit add-on `skit-plus.js`.
- 2026-12-05, M7.3 two-character actions: hand-over, high-five, handshake, push, hug, a call
  in split view and a shared table, compiled into the rig's own cues plus arm reaches drawn
  after it.
- 2026-12-05, M7.4 sets and props: six stickman sets and seven props with door, drive,
  launch and money-rain effects, in the skit add-on.
- 2026-12-05, M7.5 meme reactions: big-eyes, sweat, record-scratch, shake and speed-lines
  on a skit, with a dashboard Reaction picker.
- 2026-12-05, M7.6 phoneme lip sync: an opt-in `lipSync: "phonemes"` gives each voiced line a
  mouth track from Kokoro's phonemes and the take's pauses.
- 2026-12-05, M7.7 cast library: characters saved once in `media/series/cast.json`, on the
  Cast tab, over REST and the `series_cast` MCP tool, and in planning with `castFrom`.
- 2026-12-05, M7 closed: all 24 pre-M7 example projects build identical to the pre-M7 base
  (`ad43a88`), 798 files. The only byte differences are two kit files that are CRLF in this
  checkout's working copy and unchanged in git. All 25 examples pass `series:check`.
  Unit suite: 1800 passed. Integration suite: 349 passed plus the preview test after its
  voice mock gained `seriesPhonemes`; its 3 other failures also happen at the base
  (Windows symlink EPERM, FFmpeg cancellation). `npm run test:parity` OK (104 MCP tools).
  A real draft render of `stickman-two-demo` (16:9, 70.6 s, 3 min, Kokoro with phoneme
  lip sync on all 30 lines) showed a big-eyes punch-in running into a record-scratch
  freeze; reactions now pause while a freeze holds the picture.
- 2026-12-05, M8.3 split `elements.js`: the element library is 12 part files by group in
  `src/series/compose/elements/` (README lists them), assembled in name order by
  `compose/elements-source.ts` into the same `_kit/compose.js`. Draft projects of all 25
  examples: 823 files byte-identical to the pre-M8 base `fab3e17`. A unit test checks that the
  assembled script is prettier-clean, every part parses and each element type lives in one part.
- 2026-12-05, M8.6 warnings that matter: the check (editor check bar, `series:check`,
  `save_series_episode`) now warns about a skit character not in the episode's cast, a beat's
  `who` not on its skit's stage, a `point` target off the 1920 x 1080 stage, a freeze card shown
  under 1 s (draft timing) and a cue word said twice in its line or matched inside a longer word.
  All 25 examples pass `series:check` (25 ok, 9 warnings); real finds: the 0.5 s "LATENCY" card
  in `stickman-demo` s05 and seven cues on the first of a repeated word, which the original
  episodes meant (pinned in the unit test).
- 2026-12-05, M8.2 error placeholders in preview: `src/series/compose/guard.js`, a preview-only
  add-on, wraps each element's markup, setup and per-frame update (and COMPOSE itself) so a
  throwing element draws a red labelled box in its place, lists the failure on
  `window.COMPOSE_ERRORS` and posts it to the player, which shows it above the picture.
  Projects never load it, so renders and the text check still fail loudly. Test scene: three
  elements with `stat` forced to throw: one box, title and list still play, no page error;
  the same page unbroken has no box. Text check clean. No MCP part: MCP has no preview, and
  its render still stops on the error.
- 2026-12-07, M8.1 auto-fix layout: the text check is a module (`src/series/text-check.mjs`,
  the CLI is a wrapper with the same output plus `--json`) whose issues name the compose
  element, its rectangle, the element it runs into and the frame scale. `src/series/layout-fix.ts`
  turns them into field changes: widen `w` when the wider box fits the frame, else shrink
  `size` or `scale`; move text off other text, boxes and dashed frames by the shortest move that
  stays in frame and lands on nothing else (reported as "move above" over a bigger element);
  move or shrink back into a 9:16 or 1:1 safe area. `src/library/series-layout.ts` builds a
  draft, checks, fixes and checks again (up to three rounds) and returns a diff. Editor:
  **Fix layout** shows the diff and **Use these changes** puts it into the draft (checked in
  the app: 3 fixes shown in 9 s, re-check clean, no console errors). REST `POST
/api/series-episodes/[id]/layout` (`apply` saves), MCP `fix_series_layout`, CLI
  `npm run series:fix`. Test scene (a too-wide title, two overlapping kickers, a caption on a
  card row): 3 issues to 0 in one round in 16:9; the same scene in 9:16 with a big stat: 10 to
  0 in two rounds; frames checked by contact sheet. Skipped, with the reason: elements a recipe
  lays out and types that place their own parts. Parity OK (105 MCP tools).
- 2026-12-07, M8.5 automatic review loop: the text check's `review` option steps each scene
  every 0.5 s and adds three heuristics: an empty frame (nothing on screen for 1 s or more),
  a still frame (no style, text or path changes for more than 2 s, with the biggest element
  in the middle) and text on the 16:9 caption band while a line plays; `frames: n` adds a
  JPEG at each scene's first issues. The fixer moves text up off the captions, adds a `pulse`
  (appended to any already there) in the middle of a still stretch, and lists an empty frame
  as a suggestion. Issues carry their element's JSON path. `reviewSavedSeriesEpisode`; REST
  `POST /api/series-episodes/[id]/review`; MCP `review_series_episode` (frames as images;
  also M10.4) and `plan_series_episode review: true`, which reviews a scene after its visuals
  are applied (`POST .../plan/[sceneId] { review }`); Plan tab: the review opens after a scene
  is applied (**Review** on any written scene, **Save these changes**); editor: **Motion and
  captions** in the Fix layout panel; CLI `series:fix --review --frames <dir>`. Test scene: 4
  issues (with a 4.3–6.8 s still stretch) to 0 in one round, the pulse checked in draft frames
  at 5.6 and 6.2 s; in the app a planned episode's s05 with text at y 920: one over-captions
  issue, saved as y 863 from the Plan tab, no console errors. Pilot reviewed clean in 3.4 s.
  Parity OK (106 MCP tools, 249 REST handlers).
- 2026-12-07, M8.4 visual regression: `npm run series:visual` builds the 20 demo episodes as
  drafts and shoots each scene at up to three line middles (288 frames at an eighth of the
  frame), compared tile by tile with the sheets in `tests/visual/series` (1.4 MB) by
  `src/series/visual-diff.ts`: a tile fails when over 1 % of its pixels move by more than 48.
  Page errors and elements boxed by the preview guard fail too; failing tiles are written as
  baseline | now | changed pixels. A clean run passes (292 s); a title `line-height` of 1.25
  instead of 0.95 fails 25 frames in `glimpse-elements-demo` and `recipes-demo`, with the
  diff pictures showing the moved heading. CI: `.github/workflows/series-visual.yml` on pull
  requests touching `src/series/`, the examples or the baseline, with a manual `update` run
  that uploads a Linux baseline. Not run in CI yet (nothing is pushed); the baseline was made
  on Windows, so the first Linux run may need that update.
- 2026-12-07, M8 closed (M8.1 to M8.6; M10.4 came with M8.5): all 25 pre-M8 example projects
  build identical to the pre-M8 base (`fab3e17`), 823 files, compared with CRs stripped. All 25
  examples pass `series:check` (4 with the warnings M8.6 pinned). Unit suite: 1824 passed, 1
  skipped (a first run under load from the byte comparison had 3 failures in 2 files; the
  rerun was clean). Integration suite: 355 passed, and the 3 failures are the known ones on
  this host (2 symlink EPERM, 1 FFmpeg cancellation). `npm run test:parity` OK (106 MCP tools,
  249 REST handlers); `security:scan` clean. `series:visual` clean on all 20 demos. A real draft
  render of `glimpse-elements-demo` (16:9, 44.3 s, 117 s, H.264 and AAC) gave a contact sheet
  with every scene drawn.
- 2026-12-08, M9.1 one box to start: **What do you want to make?** on the Series page takes
  a topic and, optionally, a format (picked from the words when left on "Pick for me":
  `src/series/start.ts`), minutes, a frame and a title. Text-led formats can be filled in as
  a form (`src/series/forms.ts`: quiz with up to five questions of four variants, top-N
  countdown, "did you know" fact, chat story as "Name: message" lines) and are built at once
  from the fields, no AI, on the format example's look, voice and music; any other topic is
  planned (the planner now keeps a chosen frame, `aspect` in plan.json) and a showcase starts
  as its example. `startSeriesEpisode`, `POST /api/series-episodes/start`, MCP
  `create_series_episode`, and the forms with their columns in `list_series_formats`. "AI
  optional" here means the planner's prompts: no model runs in the studio. In the app a
  two-question quiz form built a ready episode; draft frames show the countdown, reveal and
  score, `series:check` ok, text check clean apart from a review still stretch during the
  reveal line (the demo holds the same way). Parity OK (107 MCP tools, 250 REST handlers).
- 2026-12-08, M9.2 batch from a sheet (and M10.5): `batchSeriesEpisodes` reads a CSV, or
  cells pasted from a spreadsheet (tab separated), with a form's fields as columns, one row
  per short, up to 50; each row is built with the M9.1 form builder and checked by the
  schema, problems come back by column, columns the form does not use are named, and
  `check` saves nothing. Valid rows become episodes and, with `render`, queued renders.
  Dashboard: **From a sheet** (form, frame, "then render", a CSV template download, **Check
  the rows**, **Make N episodes**); REST `POST /api/series-episodes/batch`; MCP
  `batch_series_episodes`. In the app a two-row countdown sheet (one row missing number two)
  made one episode and queued a check render. Its first attempt failed when the worker's
  Chrome crashed on launch (0xC0000005); a second render of the same episode succeeded:
  15.2 s, contact sheet with the three places, the ladder and the captions. `series:check`
  ok and text check clean on the built episode. Parity OK (108 MCP tools, 251 REST handlers).
- 2026-12-08, M9.3 brand kits in series: an optional `brand` on the episode (kit, name,
  colours, font, logo, handle, intro and outro stings). The page head adds the brand's
  `:root` colours, font and logo only when it is there, and a `brand.js` add-on (loaded only
  by branded episodes) swaps the series' fixed orange, pink and violet in built scenes for
  the brand's; `mixEpisode` mixes the intro from 0 s and ends the outro with the episode.
  Applying a kit copies its logo and stings into `media/brand-*` and signs end cards with
  its handle. Dashboard: **Brand kit** under Episode, voice & cover (applies to the unsaved
  draft and saves); REST `POST /api/series-episodes/[id]/brand`; MCP `brand_series_episode`.
  Test scene: topn-demo with a teal/blue brand and a logo; draft sheet shows the logo in the
  mark, blue badges and teal chips in place of pink and orange; text check with review
  clean. FFmpeg test: intro loud at 0.1 s, silence at 2.5 s, outro loud at 5.2 s of 6 s. In
  the app Coral Harbor applied (swatches, font, handle) and removed with no unsaved edits.
  Parity OK (109 MCP tools, 252 REST handlers).
- 2026-12-08, M9.4 platform export presets: `src/series/platforms.ts` holds YouTube (16:9),
  Shorts, Reels, TikTok (9:16) and LinkedIn (1:1): frame, longest upload, words' safe area,
  a default caption style, bitrates and thumbnail sizes (Reels adds a 1080x1440 grid crop).
  A render with `platform` takes its frame (a cut when needed) and caption style (only when
  the episode sets none), then is encoded (H.264 high, yuv420p, 30 fps, AAC 48 kHz,
  faststart) with its thumbnails next to the render; a finished render can be exported for
  another platform of its frame (**Export**, `render_series_episode { jobId, platform }`,
  `POST .../renders/[jobId]/export`). `series-text-check --platform <id>` uses the
  platform's safe area. Real draft render of the M9.2 countdown for Reels: 72 s, video
  1080x1920 yuv420p at 4.9 Mbit/s, AAC 48 kHz, pop captions in the frames, cover 1080x1920
  and grid 1080x1440; then Export for Shorts in the app: 1080x1920 at 6.2 Mbit/s plus cover.
  The TikTok text check of the branded 9:16 test scene reports 3 lines that pass the
  general 9:16 area but cross TikTok's right edge (x 930), as intended; recipes still lay
  out to the general area. Parity OK (109 MCP tools, 253 REST handlers).
- 2026-12-08, M9.5 language versions (not ticked): **Language version** makes a translated
  copy as a new episode: spoken lines and words on screen (mark, titles, cards, labels, a
  countdown's earlier places) by path, typed over, or pasted back from a chat assistant's
  JSON reply to the copied prompt, or translated by a configured AI provider (the storyboard
  translator, 20 at a time); the language's Kokoro voice; the source's media copied; word
  cues turned into line cues moved by the words before them. REST GET/POST
  `/api/series-episodes/[id]/language`, MCP `translate_series_episode`. In the app a Spanish
  copy of the M9.2 countdown checked out (no issues), its draft sheet shows the Spanish
  titles, cards, ladder, mark and captions, text check with review clean. Not done: the
  series voice cannot speak it. `vendor/phonemizer` is espeak-ng built with the English
  dictionary only (`scripts/build-phonemizer.sh` deletes the rest), so `series:check` warns
  on any non-English voice. Voicing other languages needs that build redone with the other
  dictionaries (Emscripten 3.1.30): a maintainer decision.
- 2026-12-08, M9.6 inline help: **Help** in the episode toolbar lists 106 elements, 25
  recipes and 18 formats with their own fields (from the schema), the JSON of their first
  use in the bundled examples (demos first) with **Copy JSON**, and a frame of that scene: a
  tile cropped from the visual-regression sheet (139 of 149) or the example's thumbnail.
  Every element and recipe snippet from an example parses as an element (unit test); one
  recipe (skit-with-diagram) has no example use yet and shows its bare shape. REST `GET
/api/series-help` and `/api/series-help/sheets/[name]`, MCP resource
  `reel://series/snippets`. In the app the search ("chart") and the recipe tab (versus,
  before-after, myth-fact tiles) showed the right frames.
- 2026-12-08, M9 closed (M9.1 to M9.4 and M9.6 ticked; M9.5 shipped but not ticked, since the
  bundled phonemizer speaks English only; M10.5 came with M9.2): all 25 example projects build
  identical to `2e2663e`, 823 files, 0 differing, compared with CRs stripped. Unit suite: 1850
  passed (2 `registry-refresh` timeouts under load pass alone). Integration suite: 362 passed,
  2 skipped; 4 failures, the 3 known on this host (2 symlink EPERM, 1 FFmpeg cancellation) and
  1 `worker-supervision` timeout under load that passes alone. `npm run test:parity` OK (110
  MCP tools, 257 REST handlers, 16 resources); `series:visual` clean on all demos. Real draft
  render: the M9.2 countdown for Reels (M9.4), 72 s, 1080x1920, H.264 and AAC 48 kHz.
- 2026-12-08, M10.1 format discovery: `list_series_formats` and `reel://series/formats` were
  already served; a unit test now checks that each of the 18 formats names a prompt the MCP
  server registers (all do).
- 2026-12-08, M10.2 one-call create: `create_series_episode` (and `POST
/api/series-episodes/start`) take `render` (check, preview or draft) and `platform`; a built
  form or a showcase queues its render at once and returns the `jobId`, a planned episode
  returns `renderError` instead. `render_series_episode { jobId }` finds the episode itself
  through the new `GET /api/series-episodes/renders/[jobId]` (404 for an unknown job) and
  returns progress, the contact sheet and the episode id. The Series box has **Then** (just
  make it, or render a check, preview or draft). In the app a "did you know" form with a check
  render queued at once and was followed by its job alone (90%, encode); **Plan it** with a
  render showed "Not rendering yet". Unit and integration tests cover both paths.
- 2026-12-08, M10.3 revise in place: `revise_series_episode` (REST `POST
/api/series-episodes/[id]/revise`, **Revise** in the episode toolbar) takes instructions and
  scene ids (a prompt for any chat assistant or agent, which answers with a JSON Patch) or a
  patch (RFC 6902; `/scenes/@<id>/…` names a scene; with scenes, operations must stay inside
  them). The result is checked like a render reads it and saved, or nothing is saved; the
  answer lists the scenes kept (unchanged, or changed on screen only: same audio key) and those
  voiced again. In the app, on the M9.2 countdown, a two-operation patch for s02 checked as
  "keep s01, s03; voiced again s02", an s01 operation scoped to s02 was refused, and Apply
  saved it. With a preview made, a REST revise of s03's line kept the s01 and s02 preview
  folders (their first-preview times) and voiced only s03 into a new one. `series:check` ok,
  draft frames of s02 and s03 show the new line and title, text check with `--review` clean.
- 2026-12-08, M10 closed (M10.1 to M10.3 here, M10.4 with M8.5, M10.5 with M9.2; M10.6
  publish not started, by the maintainer's decision: nothing leaves this computer yet): all 25
  example projects build identical to `2e2663e`, 823 files, 0 differing, compared with CRs
  stripped. Unit suite: 1854 passed, 1 skipped; of 4 failures, the default-toolset count
  (fixed for the new revise tool) and 3 timeouts under load (`zip`, 2 `registry-refresh`)
  that pass alone. Integration suite: 366 passed, 2 skipped, only the 3 known failures on this
  host (2 symlink EPERM, 1 FFmpeg cancellation). `npm run test:parity` OK (111 MCP tools, 259
  REST handlers, 16 resources); `series:visual` clean on all demos. Real draft render of the
  revised M9.2 countdown: 18 s, 1080x1920, H.264 and AAC 48 kHz, every scene drawn.
- 2026-12-08, M9.5 skipped by the maintainer's decision: the language copies, prompt, MCP tool
  and cue conversion stay as shipped; rebuilding the phonemizer for other languages is not
  pursued for now.
