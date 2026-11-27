# Glimpse episodes as JSON

Sample series episodes, one JSON file each, ready to render with no scene code.
The format is in [Series episodes](../../SERIES.md).

| Episode                         | File                                                              | How it was made                                        |
| ------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------ |
| S1E01 · The Napkin              | [glimpse-s1e01.json](../../../examples/series/glimpse-s1e01.json) | Rebuilt from the original, compared frame by frame     |
| S1E02 · Three Apps              | [glimpse-s1e02.json](../../../examples/series/glimpse-s1e02.json) | Rebuilt from the original, compared frame by frame     |
| S1E03 · The Engine Room         | [glimpse-s1e03.json](../../../examples/series/glimpse-s1e03.json) | Planned from its outline, checked by frames, previewed |
| S1E04 · Who Are You?            | [glimpse-s1e04.json](glimpse-s1e04.json)                          | Rebuilt from the original; first pass, not rendered    |
| S1E05 · Every Photo, Five Times | [glimpse-s1e05.json](glimpse-s1e05.json)                          | Rebuilt from the original; first pass, not rendered    |
| S1E06 · Typing…                 | [glimpse-s1e06.json](glimpse-s1e06.json)                          | Rebuilt from the original; first pass, not rendered    |

S1E01 to S1E03 ship in `examples/series/`, so they also appear as examples on
the **Series** page. The later episodes (S1E07, S1E08, S2E01 to S2E12) are not converted yet.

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
