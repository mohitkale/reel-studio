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
| S2E03 · The Region Went Dark         | [glimpse-s2e03.json](glimpse-s2e03.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E04 · The Bill                     | [glimpse-s2e04.json](glimpse-s2e04.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E05 · Trust                        | [glimpse-s2e05.json](glimpse-s2e05.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E06 · Going Global                 | [glimpse-s2e06.json](glimpse-s2e06.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E07 · Not Your Song                | [glimpse-s2e07.json](glimpse-s2e07.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E08 · The Feed That Knows You      | [glimpse-s2e08.json](glimpse-s2e08.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E09 · Hey Glimpse                  | [glimpse-s2e09.json](glimpse-s2e09.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E10 · Is This Even Real?           | [glimpse-s2e10.json](glimpse-s2e10.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E11 · The Night Shift              | [glimpse-s2e11.json](glimpse-s2e11.json)                          | Rebuilt from the original; first pass, not rendered    |
| S2E12 · The Offer                    | [glimpse-s2e12.json](glimpse-s2e12.json)                          | Rebuilt from the original; first pass, not rendered    |

A stickman skit is in `examples/series/` too:
[stickman-pilot.json](../../../examples/series/stickman-pilot.json), "Why is the
site down?" (two characters, two voices, about two minutes; written as a skit and
checked by frames and a 360p check render). Its known gaps are below.

S1E01 to S1E03 ship in `examples/series/`, so they also appear as examples on
the **Series** page. Season 1 is complete. Season 2 is complete: S2E01 to S2E12 and its trailer.

## Render one

Check the JSON, then render a fast 360p check before a full render:

```bash
npm run series:check -- docs/series/episodes/glimpse-s1e04.json
npm run series:render -- docs/series/episodes/glimpse-s1e04.json -o out/s1e04-check.mp4 --quality check
npm run series:render -- docs/series/episodes/glimpse-s1e04.json -o out/s1e04.mp4 --quality standard
```

Or open **Series → New episode** and paste or upload the file.

## Stickman pilot known gaps

The pilot is the first stickman skit: Ana (a calm SRE) and Bob (a junior
developer) work out why the site is down. It voices to 1:54 plus the end card,
and every scene was checked by frames at its beats and by the text check. A
`check` render (360p, 15 fps) took 3:28 and runs 1:54.5 at -16.0 LUFS: its
captions, name tags, freeze cards, HUD and thumbnail read as planned. Not yet
rendered at full quality, and the voices and sound effects have not been
listened through. Known limits, the biggest first:

- Captions do not name the speaker (the caption code is the vendored kit); the
  speaker's lit name tag and moving mouth carry who is talking.
- A freeze-and-label holds the picture but not the voice: the line goes on
  under the card, so each card sits on the line that names the term.
- Mouths follow the letters of a line spread over its time, not measured
  phonemes, so lip sync is close but not exact.
- Turning round is a quick mirror, feet slide a little on a walk, and a held
  prop hangs from the hand whatever the pose.
- The series editor has no live frame preview of a skit; a `check` render and
  its contact sheet are the fastest look.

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

- Rooms (s04) are plain boxes, with no drawn bedroom or hospital corridor, and no bot in scrubs.
- The new Engine Room band on the iceberg (s15) is a box, not a glowing curved band.
- The skyline keeps its lit windows in daylight (s17).

## Season 2 trailer known gaps

- The opening tunnel of memory cards is a drifting scatter of cards and icons.
- The greyed "approved" in the AI reply, and the globe's red rim when a region dies, are missing.
- The sad cloud (s06) sits inside a round badge instead of standing alone.

## S2E03 known gaps

- The availability-zones scene (s04) shows plain shop boxes, with little inside them.
- The globe's dead region goes dark but gets no red rim.

## S2E04 known gaps

- The mop is an icon badge, not a drawn mop.
- The office at 11 PM (s06) is a grid of lights, with no drawn desks.
- The minibar snacks are smaller than in the original.

## S2E05 known gaps

- In the s14 zoom, the "S2 · E05" pill is partly covered by the dark plate behind "NEW LAYER: THE VAULT".

## S2E06 known gaps

- Phones (s03, s06, s12, s15) use the plain `phone` element, not the original hi-fi app screens.
- The sockets-and-plugs picture (s04) is a plain diagram; the passport book with a stamp (s12) is missing.
- The newest-phone-vs-everyone-else picture (s08) is a dot waffle, not phone icons.
- The Reels phone (s16) shows the generic landscape, not the dancing figure.
- The English-vs-German button demo and the mirrored RTL layout (s05) are approximated.

## S2E07 known gaps

- No sheet-music or vinyl art inside the composition and recording cards (s04); the s07 note icons are small.
- The rights-holder avatars and the "new to fingerprint" dashed arrow (s06) are missing.
- The terms page (s08) is a note, not a printed document with a magnifier.
- The dancing stick figure and the "Removed" phone (s03, s05) are missing.

## S2E08 known gaps

- The cloud-bubble art, stat ring cards and the original gauge cards are simplified.
- The performer (s09) is drawn at 80% scale; the lens ring (s14) is smaller than the original.
- Feeds lack the original's top and bottom fade in most scenes.
- The original's grain, rim light and bokeh are not copied.

## S2E09 known gaps

- The diary book and clerk (s10), the airline ticket and intern avatar (s06) and the open and closed books (s07) are cards and icons.
- The books pouring into the model (s04) and the token tiles streaming through it (s05) are packets and badges.
- The ocean surface and sun glints (s13) are missing; the halo ring sits over the vault.
- The crowd of ghost share-cards and the glitch frame (s15) are a faint grid of people and a crack line.
- The 1,900 screenshots (s03) are dot grids, not flying cards.

## S2E10 known gaps

- No mini conveyor in s05 and s06; the score chips fall below the text minimum at that scale.
- The pitch lines behind the referee (s09) and the "passing to a person" chat row (s02) are missing.
- The "Altered or synthetic" sticker (s08) is a pill; the watchtower (s13) is small with a separate label.
- No slow camera push or week-of-moons chip in s15.

## S2E11 known gaps

- No agent in s08, s11 and s14; the intern figure walking the corridor (s07) is absent.
- The pyramid has no tier glow (s10); the sandbox has no ghost live phone (s09).
- The breaker's main lever and lights are not synced to the original's exact beats (s13).
- The nurse and babysitter illustrations (s14) and the full inbox window (s15) are simplified.

## S2E12 known gaps

- The `exhibit` is a drawer with a miniature, not the original's pedestal, and its miniature overlaps neighbours in s05.
- The call dial ring animation and the tower's handoff between beats (s03) are simplified.
- Backdrop changes (`set.then`, s17) do not run `sky` beats, and the desk lamp animates only on the first desk.
- The security lead's face (s07) is icon-grade.
- The ghost app-tile background and sparkles (s13) are missing.
- Demo scenes s20, s42, s46 and s47 in `glimpse-elements-demo-2.json` still have text-check findings from earlier work.
