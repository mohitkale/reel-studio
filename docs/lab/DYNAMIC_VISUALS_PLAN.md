# Dynamic visuals plan (lab)

Goal: storyboard videos that look art-directed and move like edited motion design, not
slides, while staying open source and rendering on a CPU-only laptop.

## What we measured

The same 9-scene storyboard (TLS handshake, 9:16) through the browser, the CLI and MCP gave
near-identical videos: the storyboard decides the content, the director decides the look.

| v0.8.0 release frames                                        | v1.1.0 output today                                               |
| ------------------------------------------------------------ | ----------------------------------------------------------------- |
| Six presets, each a distinct art direction                   | One look; themes are mostly palette swaps                         |
| Frameless type, huge scale contrast (`120 → 180`)            | Every scene inside a bordered card                                |
| Ambient colour fields, cinematic photo with organic mask     | Faint grid, small decorative circles                              |
| Content uses the full 9:16 height; captions in a bottom band | Card in the top ~55%; bottom 40% empty (captions only with voice) |

Root cause in code: the storyboard director picks one of three layouts per scene, all card
variants (`outlined card`, `colour wash`, `accent-edged card`; `scenes/arrangements.ts`).
The v0.8 presets still exist in `src/engines/hyperframes/presets/` but storyboard videos do
not use them.

## Principles

1. **Type first, frames optional.** A card is one composition among many, never the default.
2. **Fill the format.** 9:16 is three bands: headline, visual, captions. Every layout fills them.
3. **Motion carries meaning.** Things move because the idea moves (a packet travels, a key
   is shared, a number grows), not as decoration.
4. **Continuity between scenes.** Shared elements, match cuts and a camera that travels,
   so 9 scenes read as one film.
5. **CPU budget.** CSS, SVG, Canvas 2D and GSAP only; no WebGL shaders in the default path
   (headless Chrome on CPU falls back to SwiftShader). Target at most +20% render time.
6. **Deterministic.** Same storyboard and seed, same video; every effect is seek-safe.

## Work, in order

### Phase 1: Compositions (biggest visual win)

- New layout families for the director, chosen per scene type and beat:
  `hero-type` (frameless, 2 to 3x headline scale), `split-band` (headline band, visual band),
  `asymmetric` (off-centre with a large numeral or icon), `full-bleed` (picture or
  illustration edge to edge, type on a scrim), `card` (kept, now about one scene in four).
- A vertical layout grid for 9:16 that always uses the full height; captions get a fixed band.
- Bring the v0.8 art directions back as **looks** a storyboard can ask for
  (`look: "creator-punch" | "editorial" | "cinematic" | "data-story" | "developer"`), each with
  its own type scale, layout weights, background system and transition personality.

### Phase 2: Motion that explains

- Kinetic typography for hooks and statements by default (word or line reveals, emphasis
  words scale and colour on the beat).
- Animated diagrams: connectors draw (SVG stroke), nodes pop in order, and a **packet** moves
  along the path with the narration.
- A new `sequence` scene type: two or three actors and timed messages between them (client,
  server, CA). The TLS handshake, OAuth and API calls are this shape.
- Count-up numbers and growing charts for `stat` and `chart`.
- Code and terminal: type-on with a cursor, then highlight the line being talked about.

### Phase 3: Continuity and camera

- Transitions between scenes: match cut on a shared element, zoom-through, whip pan, mask wipe.
- One camera per video: slow drift, push-in on key beats, parallax between background,
  midground and type.
- Recurring motif per video (for example the padlock) that travels between scenes.

### Phase 4: Backgrounds and texture (CPU-safe)

- Animated gradient meshes and soft colour fields (CSS and Canvas 2D), film grain, vignette.
- Bundled open-source Lottie and SVG illustration packs, licence-checked (CC0, MIT).

### Phase 5: Quality gates

- Frame lint: flag a frame whose content uses less than 70% of the safe area, text that
  wraps mid-token, and text that collides with captions.
- Make `review_video`'s frame check work without voice (it reported "unavailable" in our run),
  so an agent can catch layout faults and revise.
- A golden set: the TLS storyboard plus five others, rendered on every visual change, with
  contact sheets compared side by side.

## First milestone

Phase 1 on the TLS storyboard: `hero-type` and `split-band` layouts, a full-height 9:16 grid
and one v0.8 look (`developer`). Done when its contact sheet beats today's at the same
render time (within +20%) and every existing scene test still passes.
