# Glimpse episodes as JSON

Sample series episodes, one JSON file each, ready to render with no scene code.
The format is in [Series episodes](../../SERIES.md).

| Episode                 | File                                                              | How it was made                                        |
| ----------------------- | ----------------------------------------------------------------- | ------------------------------------------------------ |
| S1E01 · The Napkin      | [glimpse-s1e01.json](../../../examples/series/glimpse-s1e01.json) | Rebuilt from the original, compared frame by frame     |
| S1E02 · Three Apps      | [glimpse-s1e02.json](../../../examples/series/glimpse-s1e02.json) | Rebuilt from the original, compared frame by frame     |
| S1E03 · The Engine Room | [glimpse-s1e03.json](../../../examples/series/glimpse-s1e03.json) | Planned from its outline, checked by frames, previewed |
| S1E04 · Who Are You?    | [glimpse-s1e04.json](glimpse-s1e04.json)                          | Rebuilt from the original; first pass, not rendered    |

S1E01 to S1E03 ship in `examples/series/`, so they also appear as examples on
the **Series** page. The later episodes (S1E05 to S1E08, S2E01 to S2E12) are not
converted yet.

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
