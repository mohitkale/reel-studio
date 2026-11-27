# Glimpse episodes as JSON

Sample series episodes, one JSON file each, ready to render with no scene code.
The format is in [Series episodes](../../SERIES.md).

| Episode                              | File                                                              | How it was made                                        |
| ------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------ |
| S1E01 · The Napkin                   | [glimpse-s1e01.json](../../../examples/series/glimpse-s1e01.json) | Rebuilt from the original, compared frame by frame     |
| S1E02 · Three Apps                   | [glimpse-s1e02.json](../../../examples/series/glimpse-s1e02.json) | Rebuilt from the original, compared frame by frame     |
| S1E03 · The Engine Room              | [glimpse-s1e03.json](../../../examples/series/glimpse-s1e03.json) | Planned from its outline, checked by frames, previewed |
| S1E04 · Who Are You?                 | [glimpse-s1e04.json](glimpse-s1e04.json)                          | Rebuilt from the original; first pass, not rendered    |
| S1E05 · Every Photo, Five Times      | [glimpse-s1e05.json](glimpse-s1e05.json)                          | Rebuilt from the original; first pass, not rendered    |
| S1E06 · Typing…                      | [glimpse-s1e06.json](glimpse-s1e06.json)                          | Rebuilt from the original; first pass, not rendered    |
| S1E07 · Waiting for Apple            | [glimpse-s1e07.json](glimpse-s1e07.json)                          | Rebuilt from the original; first pass, not rendered    |
| S1E08 · The 30% Question             | [glimpse-s1e08.json](glimpse-s1e08.json)                          | Rebuilt from the original; first pass, not rendered    |
| Season 1 trailer                     | [glimpse-s1-trailer.json](glimpse-s1-trailer.json)                | Rebuilt from the shipped v4 teaser; not rendered       |
| S2E01 · Refunds, Chargebacks & Fraud | [glimpse-s2e01.json](glimpse-s2e01.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E02 · 2:14 AM                      | [glimpse-s2e02.json](glimpse-s2e02.json)                          | Rebuilt from the original; first pass, not rendered    |
| Season 2 trailer                     | [glimpse-s2-trailer.json](glimpse-s2-trailer.json)                | Rebuilt from the original; not rendered                |

S1E01 to S1E03 ship in `examples/series/`, so they also appear as examples on
the **Series** page. Season 1 is complete. Season 2 has S2E01, S2E02 and its trailer; S2E03 to S2E12 are not converted yet.

## Render one

Check the JSON, then render a fast 360p check before a full render:

```bash
npm run series:check -- docs/series/episodes/glimpse-s1e04.json
npm run series:render -- docs/series/episodes/glimpse-s1e04.json -o out/s1e04-check.mp4 --quality check
npm run series:render -- docs/series/episodes/glimpse-s1e04.json -o out/s1e04.mp4 --quality standard
```

Or open **Series → New episode** and paste or upload the file.

## S1E04 known gaps

S1E04 has not been rendered yet. Things that differ from the original, the
biggest first:

- Hand-drawn illustrations (the door and envelope, the club bouncer, the side
  door, the phone shop) are round icon badges.
- The SMS price map is a globe badge with price pins, not a dotted world map.
- The cliffhanger's photo storm is twelve floating photo badges, and the
  background does not turn red.
- Some scenes are sparse at points (s09, s11, s12) and the s03 invoice runs past
  its paper. Review them on the first check render.

## S1E05 known gaps

- No film-strip backdrop; scenes use the night set with glows.
- The seesaw (s08), tap and jar (s10) and bike are still icons, not animated props.
- Uploads show chunk pills on a track, not flying chunk boxes (s04); the 95
  million photo wall is a grid of dots (s13).
- The original's sustained pads in s16 and the end card are not in the score.

## S1E06 known gaps

- The car (s04), switchboard (s05), hotel (s09), balance scale (s10), keyboard
  (s06) and envelope (s07) are stand-ins made from cards, icons and notes.
- Diagram links are straight and static: no curved open line, no arcs around the
  globe, no bubble travelling along a link.
- The backdrop is darker and flatter than the original's teal constellation.
- A few lines start sparse for 2 to 3 seconds while words build in (s03, s05, s06).

## S1E07 known gaps

- The leaking pipe and funnel (s13) are boxes and dots, with no water or falling dots.
- No robot mascot in s12, and its midnight clock stays at 00:00.
- The feature-flag switch (s09) swaps pills instead of sliding; the barrier gate (s04) does not move.
- People are icons or small faces, not characters (s04, s06, s11).

## S1E08 known gaps

- The season-recap iceberg (s14) has no coloured E1 to E8 bands; the layers are pills beside it.
- No coin pie chart for 30% and 15% (s03 to s05, s16); a 100-dot grid and stats stand in.
- No Greek-columns bank, toll gate, gavel or courthouse (s08, s12, s17).
- The closing sky does not change from night to sunrise (s17).

## Season 1 trailer known gaps

- The iceberg (s04) has no sky, sea or waterline.
- At 02:14 (s07) the city windows do not turn red or black out, and the red alarm glow is missing.
- The opening x-ray wipe is a cross-fade; the closing logo animation is simplified.
- The two dead stops (before the drop, after the 2:14 cut) are only partly silent.

## S2E01 known gaps

- The sting lacks the Season 2 red rim glow and red kicker (they live in the sting format, not the JSON).
- No stick figures, scanner arch, judge or robot shopkeeper (s06, s08, s13); icons and boxes stand in.
- The season iceberg (s16) has no coloured strata inside; layers are badges beside it.
- The lock-screen clock and calendar (s04, s11) are a phone list and cards.

## S2E02 known gaps

- Rooms, fire, toaster, database cylinders and token buckets are boxes and icons (s04, s05, s07, s09, s10).
- Toggles and dashboard cards do not change state; a second set is laid over the first.
- No dawn or daylight sky (s12, s17), and no packets moving along links.
- On the s07 trace card, "in transit" is clipped at the card edge.

## Season 2 trailer known gaps

- The opening tunnel of memory cards is a drifting scatter; the globe is a flat world map.
- The last second before the title is not silent (the score cannot mute).
- The AI reply appears in chunks rather than typing; alert rings are filled discs.
