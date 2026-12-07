# Compose element library parts

The compose elements (`window.COMPOSE_ELEMENTS`) are written as one function split into
files by element group. `src/series/compose/elements-source.ts` assembles them, in
file-name order, into the `_kit/compose.js` every series project loads:
`00-intro.js`, then `(function () {`, the other parts, then `})();`.

| Part                   | What it holds                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------------- |
| `00-intro.js`          | The library's header comment.                                                                       |
| `01-helpers.js`        | Shared helpers (`X`, `stagger`, colours, seeded random), icons, the typer.                          |
| `02-basics.js`         | title, kicker, quote, phone, bars, stat, cards, board, diagram, browser, list.                      |
| `03-charts-cards.js`   | logo, gauge, people, notes, line-chart, dots, timeline, receipt, ticket, checklist, badge.          |
| `04-photo-map-apps.js` | photo, world-map, notification, app-phone.                                                          |
| `05-scenery.js`        | vault art, iceberg, skyline, shopfront, crack, toggle, ekg, globe.                                  |
| `06-cloud-breach.js`   | pipe, vehicle, progress, pass, boxes, minibar, vault, email, house, highlight, clock, qr, letter.   |
| `07-feed-figures.js`   | feed, funnel, figure, ab-split, survey, waveform, umbrella, confetti, chat-bubbles.                 |
| `08-ai-lessons.js`     | chat, predict, tokens, exam, taxi, fake-video.                                                      |
| `09-operations.js`     | office, conveyor, balance, magnifier, agent, regions, logbook, pyramid, idbadge, sandbox, hospital. |
| `10-s2e12-props.js`    | The S2E12 props: tower, call, clipboard, exhibit, orchard, passport, tiles, coin.                   |
| `11-backdrops.js`      | The backdrops (`window.COMPOSE_SETS`).                                                              |

Rules:

- The parts share one closure: a helper in `01-helpers.js` is visible to every later part.
  Add a helper before the first part that uses it.
- Keep the two-space indent the function body has. Prettier does not format the parts on
  their own; `elements-source.test.ts` checks the assembled script instead.
- Every existing project must stay byte-identical: moving code between parts changes
  nothing as long as the order of the code does not change.
- A change to how an element looks is checked by frames, not strings:
  `npm run series:visual -- --only glimpse-elements-demo` compares the demo episodes'
  frames with `tests/visual/series` (see [docs/SERIES.md](../../../../docs/SERIES.md#visual-regression)).
