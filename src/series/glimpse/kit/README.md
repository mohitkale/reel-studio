# Glimpse series kit (vendored)

The runtime kit of the Glimpse web series, copied unchanged from the series
project so that episodes built from JSON render exactly as the hand-made ones.

| File            | What it is                                                                   |
| --------------- | ---------------------------------------------------------------------------- |
| `js/kit.js`     | Scene helpers: easing, seeded random, line timing (`KIT.scene`), bot avatars |
| `js/glimpse.js` | The fictional Glimpse app drawn in code: phone, snapshot card, logo, art     |
| `js/series.js`  | Series blocks: the sting, notification banner, skyline, iceberg, icons       |
| `js/root.js`    | Root timeline: colour glows, grain, captions, series mark and HUD counters   |
| `fonts/*`       | Bebas Neue, Caveat, Archivo Black, JetBrains Mono, Instrument Serif, DM Sans |

The code is the series author's own work, under the repository's MIT licence.
The fonts are under the SIL Open Font License 1.1 (see `docs/LICENSING.md`).

Every scene is a pure function of time: no `Math.random`, `Date`,
`requestAnimationFrame` or timers; GSAP timelines are paused and seeked by the
renderer. Scene compositions follow the series scene contract: ids and classes
prefixed with the scene id, `KIT.scene(id)` for line timing, and
`window.__timelines[id]` for the scene timeline.
