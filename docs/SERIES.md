# Series episodes

A series episode is one JSON file. Reel Studio turns it into a finished video on
your computer: Kokoro voice, every scene, captions, music, sound effects, the
thumbnail and the MP4. No AI runs at render time and nothing leaves the machine.
The same JSON always gives the same video.

The bundled examples are in `examples/series/`:

- `glimpse-elements-demo.json`, `glimpse-elements-demo-2.json` and
  `glimpse-elements-demo-3.json` (the format packs' newer elements): short demos of
  every element type.
- `glimpse-s1e01.json`, `glimpse-s1e02.json` and `glimpse-s1e03.json`: three full
  Glimpse episodes.
- [Harbour Notes](../examples/series/harbour-notes.json), a three-scene
  travel short with a numbered cover, timeline and signature. Add a photo
  called `ferry.jpg` with Auto B-roll to try the [draft shown here](assets/series-travel-draft.jpg).
- `recipes-demo.json`: a two-minute explainer written only in scene recipes
  (see [Scene recipes](#scene-recipes)).
- `stickman-pilot.json` and `stickman-demo.json`: a two-minute stickman skit and
  a demo of every stickman style, pose, expression, prop and set (see
  [Stickman skits](#stickman-skits)).

## Vertical reels

Open **Create → Make a reel** or find the same row in **Series**.
The examples play with sound before the local voice download. Replace the
sample with your own words, one beat per line. Choose a lead voice and music
or **Voice only**. A preview can open silently while the local voice loads.

- **Stickman & board** accepts narration or two speakers. For dialogue, put
  each turn on its own line, such as `Ana: What did I miss?` followed by
  `Bob: The last train.` Switch to **Use a whiteboard** for a short lesson.
- **Storytime** reveals a post as it is read. Write a spoiler-free title,
  include credit when appropriate and use `Comment:` or `Update:` for a turn.
  Use **Chat story** in the planner for a text conversation.
- **Motivation** pairs spoken lines with animated shots and music. Try
  **Drive** for a workout, **Suspense** for mystery or **Build** for a
  gradual lift. Replace the graphics with footage that shows your story.
- **Tech & AI** starts with your result. The browser drawings cover common
  shortcuts. Bring a screen recording to demonstrate a specific tool.
- **Meme** saves a reaction for the last line. Supply a setup and a payoff
  or replace an animated shot with your own reaction clip.

Use **Compare your openings** to try a second line without changing the text
in the script box. Only the selected opening goes into the saved cut. Times
are estimates until the local voice is ready. Clips replace individual
visuals, play muted and follow the line number. Review their order after
editing. **Show all** preserves the whole screenshot. **Fill screen** crops
to portrait. Set a start time and a freeze point for video.

Choose **Save reel and open preview**. Select a scene in the timing strip.
Listen to a line, edit its words, highlight keywords or move the captions.
The preview can flag duplicate speech, generic headlines and a missing
score. A quiet cut can be intentional. Choose **Export MP4**, review the
settings, then download the finished file. **Next episode** starts with
fresh lines and retains the format, local voice, caption style and mix.
Use the same speaker names to keep the actors' voices when the turn order changes.

## Motion flow and cut review

In **Compact storyboard JSON**, select **Motion flow** or set
the top-level `motionFlow` field to `"auto"`, `"smooth"` or `"punchy"`.
Choose **Preview compilation** to see which scenes use it. Choose **Original**
to remove the automatic setting.

- **Auto director** considers the whole script. It varies repeated recipe
  layouts, saves bigger moves for turns and reveals, and keeps detailed
  shots still. A planned dissolve uses a shared element when available
  and falls back to a clean cut. The director can choose a speaker or wide
  shot for illustrated dialogue with automatic camera cues. Choreography,
  explicit angles and illustrated sound cues keep their own timing.
- **Smooth** eases graphic entrances and carries a shared title or icon
  across a scene change when possible. Otherwise it cuts cleanly, with an
  occasional wipe on longer shots.
- **Punchy** uses shorter entrances, quick cuts and occasional zoom accents.
- In illustrated dialogue, the camera holds the speaker through a pause.
  Repeated café angles share one push. Compatible dance shots ease between
  live poses while close inserts and whip moves keep their cues.

For a plain title card, Auto director can use the headline and narration to
choose an animated ticket, savings jar, coins, clock, window seats or train.
The default blueprint set gives these drawings a moving dusk skyline.
Existing illustrations, highlighted text and supporting copy take priority.
Choose **Explode** to turn a directed recipe into editable elements.

For eligible recipe episodes without a mood, track or authored score, Auto
director uses the local warm music preset. Set `"music": "none"` to silence
it or `"sfx": "off"` to mute just the effects. Timed mutes still apply.

Open **Auto director** in the compilation report to inspect each decision,
including repeated headlines or adjacent shots with the same template.
In Preview, select an entry to visit that shot. **Edit scene → Restore scene** removes
its plan and returns both edges to the existing transitions. Recompiling
replans unlocked scenes. Lock a scene to keep its edits across recompiles.

The creator reel form offers **Auto director** for all six formats. On
eligible expanded episodes, use **Auto-direct episode**, **Refresh direction**
after changing the script or order, or **Remove direction**. The plan is
stored separately on each scene. Save to keep the change. Creator montages
retain their cut grid. Existing cues, manual cameras and muted effects take
priority. Timing uses the estimated dialogue length and authored holds.

Automatic timing skips locked scenes, manual compositions, directed shots,
special promo edits and Cinematic Edits. Reduced motion takes priority.
An expanded composition can set `compose.motionFlow` individually. Use
**Edit scene → Motion flow** in Preview to adjust that scene’s movement.
This preserves its existing transition. Save the episode to retain edits.
Recompiling from a compact storyboard can replace unlocked edits.

In Preview, **Cut** loops around the next scene boundary and cycles back
to the first boundary after the last one. **Loop 2s** centres a review on
the playhead. Click it again to resume normal playback. Use the frame arrows
to pause and move by 1/30 of a second, including across scenes. Speed ranges
from **0.5×** to **1.25×** and applies to preview sound too. These controls
leave narration timing and the exported edit unchanged.

## Guided creation

Open **Create** or **Series**, choose a starting point and edit the example. Select the frame
and **Save and preview**. The local compiler checks the storyboard and opens an
editable episode. These forms need no writing provider. Voice playback still
needs local speech files. Export is a separate action.

- **Channel starters** offers [14 editable templates](#channel-starters).
  Compare the [title, caption and shot previews](assets/creator-previews.jpg)
  from synthetic examples in portrait, landscape and square.
- **Create a season** turns [several scripts into drafts](#create-a-season-from-text).
- **Quiz, countdown, fact or chat** opens the four short forms. Pick a format
  and choose **Use sample**, or fill the fields yourself. Switching format
  keeps each draft in memory on the current page.
- **Paste my script** accepts plain lines as separate scenes by default.
  Use blank lines to group sentences into paragraphs.
  **Separate headlines and narration** treats the first line of a multiline
  paragraph as a silent title. A single-line paragraph is always spoken.
  **Speak every line** keeps the whole paragraph in the narration. This is
  the default in **Paste my script** and **Create → Use my words**. Check **Spoken opening** or
  **Review all spoken lines** before saving. **Next episode** remembers the
  format. Long sentences get a neutral scene number you can edit.
  **Edit scenes** lets you move, edit and remove scenes and undo changes.
  Check the suggested local layout for each scene. Ambiguous words such as
  “match” need supporting context before they trigger an illustration. A pair of keyboard shortcuts
  can appear together with Windows and Mac labels when the script names them.
  Browser tips can show a tab closing and returning, or a short search term
  highlighted on the page. Choose **Close tab**, **Restore tab** or
  **Highlight matches** to set the drawing by hand.
  See [frames from two narrated browser tips](assets/browser-breaks.jpg).
  The dashed line marks the lower Reels text limit.
  Address bar tips can show a pointer and typed selection.
  Choose **Address bar** or **Enter address** to set either drawing manually.
  Short steps separated by arrows can become a sequence.
  Choose **Use plain headline** or add a screenshot or clip as background.
  Going back to the raw script resets visual choices. In a saved scene,
  **Choose a visual** previews a new layout, illustration or plain headline.
  **Use my media** adds a screenshot or clip behind the headline. Undo
  restores the earlier layout. Other layers stay in place. Studio varies
  illustrated layouts across scenes. Select a repeat warning to open that
  scene and change **Illustration layout**, choose another drawing or add media.
  In a saved script, choose **Next episode**. You can add or rename scenes
  and save them before continuing. Confirm the show name, episode
  number and target seconds. The word budget is a guide. Your words determine
  actual timing. **Preview** switches from an estimate to voiced timing once
  every scene has audio. Compare it with the target and use the suggested
  word count to add or trim narration. The export shows the final difference,
  including any branded outro. The new script inherits the frame, local voice, captions and
  mix. Library and the outline selector group the original with its named
  sequel without changing the original. Even from the pilot, the newest episode
  sets the next number. **Use settings from** can copy an older episode’s
  style while keeping that number. The next episode uses your target
  before the measured runtime or estimate. Render suggests the last successful
  quality, platform and cut when compatible. You can change them before export.
  Write `(45 seconds)`, `45s` or `0:45` in the heading or add a `Duration`
  line. **New episode → An outline → Target seconds** overrides that length.
  Explainers up to 60 seconds skip separate opening and closing cards.
  Plan keeps the target when you reopen it. Portrait covers show the episode
  title in large type and the series name and number on a separate line.
  **Cover headline** replaces the title. An uploaded cover takes precedence.
  **Pacing** defaults to Quick for short scripts and short explainer plans.
  Quick shows the hook immediately and leaves 0.24 seconds after each scene.
  Standard keeps relaxed entrances and pauses. Saved scenes retain their timing.
- **Stickman skit** accepts two speakers. Write each turn as `Name: dialogue`
  and separate scenes with a blank line. Choose the two voices, location, prop,
  holder, last shot and pause. Set a show name to enable **Next episode** in
  the saved editor. Use the same two names in the new dialogue. The saved
  profile and continuity carry forward. You can resolve questions or leave a
  new one for later. Each episode is saved separately.
- **Kids activity** supports counting, identifying a shape and colour, or
  choosing between two endings. Pick the response time. In counting mode
  an optional second round adds one object and updates the answer. Watch the
  reveal with sound and check the language, pace and answer before sharing.
- **Teach or explain** can compare two measurements, present a historical
  record or work through a linear equation. Verify the excerpt, claim, unit and
  figures yourself. The sample record is fictional.

Compare the same scene in three frames using the [skit](assets/series-guided-skit.jpg),
[counting lesson](assets/series-guided-lesson.jpg) and
[measurement comparison](assets/series-guided-evidence.jpg) draft contact sheets.

### Channel starters

1. Search **Channel starters** for a subject like _cooking_, _cricket_ or
   _coding_. The [sample frames](assets/series-channel-starters.jpg) show
   the local scene layouts in landscape, portrait and square. A topic entered
   in **Series** can also suggest a matching form without calling a writer.
2. Pick a starter. Replace the sample or choose **Start blank**. The title
   opens the short, two or three points drive the main scene, and a closing
   line ends it. Keep the short labels on screen and expand each under
   **Spoken lines (optional)**. A blank line uses its label. If a point is
   too long, **Move to spoken line** keeps the text while you shorten its
   label. **Read script** shows the narration and a rough duration.
   Verify names, dates, figures and other claims before publishing. These
   templates use supplied words and local graphics. On step-based starters,
   choose **One scene per step** for separate visuals. In **Auto B-roll**,
   pick local files or a folder. Review, replace or skip each match and
   choose **Confirm matches**. Missing clips keep their local graphics.
   Files stay in place until **Save and preview** copies the chosen media.
   Use **Undo starter B-roll** to remove the choices from the draft.
   These templates do not need online data. They fetch no news,
   scores, footage or other source material.
3. For repeat episodes enter a **Channel name**. Under **Style & voice**
   choose the look, frame, local voice, speed, music and sound effects.
   **Title style** starts with an [illustrated opener](assets/series-illustrated-titles.jpg).
   **Still illustration** holds the drawing steady while keeping the scene
   transition. **Classic** uses text only. You can change the accent and
   sign the closing card with a public handle. Choose a local brand kit to
   copy its available accent and handle. You can still edit both.
   Compare the illustrated and classic examples before saving. Changes on
   a sequel apply to that episode. Check **Update channel defaults** to use
   them for future episodes. Earlier episodes keep their saved look.
   In **Episode, voice & cover**, voice changes affect this episode unless you
   select **Use this voice and speed for future episodes** before saving.
   Named channels also have a caption style. **Save and preview** creates
   a new editable episode. **MCP prompt** copies a starter request without
   including your draft. See [assistant setup](MCP.md#setup).
4. Open **Series → Continue a channel**. **Open latest** opens the highest
   episode number. Ties use the most recently updated episode. **Next episode**
   gives you empty fields with the saved settings. You can also continue from
   a specific episode in its editor. New channels have separate identities even
   when names match. Use a handle or accent to tell them apart. If two older
   episodes share a channel ID and number, check the episode title and
   choose **Start a separate channel** under **Next episode** to copy the
   settings into a new sequence. This leaves both originals intact.
   For an episode with a cloud voice or unsupported local Hindi voice, review
   and confirm the local replacement before saving. You can choose a provider
   in the editor later. The earlier episode keeps its original voice.
   Named two-person Stickman shows also appear here. Alternate cuts stay out
   of the channel list.

The categories cover tech and AI, food, travel, product reviews, mystery,
business and money, science, vocabulary, sports, gaming, entertainment
(film, music and books), habits and motivation, news and history, and DIY.

### Character pairs

Under **Stickman skit → Character pair**, try [Office hours or Human and robot](assets/series-cast-pairs.jpg).
Switching pairs changes the speaker names while keeping the dialogue. To
make a pair of your own, save two characters from the editor’s **Cast** tab
to the cast library. Open **Pair characters from the cast library**, choose
their sides, name the pair and select **Save and use pair**.

The browser stores the pair name and character IDs. A new skit uses their
latest library settings. **Next episode** keeps the saved show's own cast,
positions and local voices. A cloud voice gets a local replacement in the
guided form. Characters with custom artwork need the full editor.

### Auto B-roll

1. In a saved episode, select **Auto B-roll → Choose photos and clips**.
   Select JPG, PNG, WebP, GIF, MP4 or WebM files up to 200 MB each.
2. Check each thumbnail and suggested scene. The matcher tries scene IDs
   like `s02`, then words in filenames and scene text, then file order.
   You can choose **File order only**, change a destination or skip a file.
   Choosing an occupied destination swaps the two placements.
3. Choose **Apply to draft** to copy matched files to the local episode
   folder and place them as muted backgrounds. Review the crop and legibility.
   Use **B-roll opacity** in the scene editor to adjust the strength or
   **Remove from scene** to drop one placement.
4. Select **Undo B-roll** before another edit to restore the previous draft,
   or **Save** to keep the placements. Undo leaves the copied files on disk.
   If copying stops partway through, the draft stays unchanged and files
   already copied stay in the episode folder.

Locked scenes, preschool episodes, worked lessons and scenes with existing
media or reserved media slots stay untouched.

### Create a season from text

Enter a season name, choose **Explainers** or **Stickman skits**, and replace
the sample. A line containing only `---` separates episodes. Each optional
`# Title` stays out of the narration. For example, paste this into **Explainers**.

```text
# See the sky
Find a clear patch of sky.

Look for the first star.
---
# Sketch the sky
Draw three stars you can see.

Join them into your own constellation.
```

Each explainer needs at least two scenes separated by a blank line. In a
multiline scene the first line is a headline. For skits, keep the same two
speakers throughout and write each turn as `Name: dialogue`. The first
episode sets the cast order and voices. Either speaker can open later episodes.

**Check season** validates up to 50 episodes with a combined estimate of at
most one hour. Check the titles, timings and row errors. Editing any field
requires another check. **Save drafts** stores the checked episodes without
starting speech or rendering. **Retry unfinished drafts** resumes partial
saves. Repeating an identical batch reuses its saved episodes.

### Edit and reuse a saved episode

In **Scenes**, use **Move up** or **Move down** on a line. Its numbered visual,
camera, sound and music cues follow the move. Adjust any cues attached to a
line before removing it. The editor protects question and answer order in
learning scenes. Check missing cue words beside the caption. You can
reuse another scene's backdrop or an uploaded image or clip already placed in
the episode. Check the placement, fit and frame in preview.

In the episode settings choose a mix, or enter one pronunciation per line
such as `SQL = sequel`. Substitutions are case sensitive. Check the proposed
spoken lines and apply them to the draft. Captions and explicit pronunciation
overrides are preserved. **Save list locally** stores the list in this browser
for the named show, or in the default list for other episodes.

Save before running **Production review** in the layout panel. Select up to
12 earlier episodes to compare framing. A side swap can be deliberate, so check
the neighboring shots. If another editor or an assistant changed the episode,
keep a copy of your draft JSON before reopening the newer version.

**Make a cut** copies the selected scenes and episode media into a separate
episode. Keep the opening, conclusion and sourced scenes. **Check cut** shows
estimated time and warnings. Review again if the master changes. After rendering,
**Export creator bundle** verifies the local files and lists any assets that
need to be supplied separately.

## Six ways to make one

**From one box.** The **Series** page opens with **What do you want to make?**:
a few words about the topic, and optionally a format, a length, a frame (16:9,
9:16 or 1:1) and a title. Left on **Pick for me**, the format is picked from
the words (a quiz, a top 5, a chat story, history, a process, …; otherwise the
recipe explainer).

- **Plan it** starts the planner for that format from its example, in the frame
  chosen, and opens the **Plan** tab: a chat assistant writes the script (below).
- A quiz, a top-N countdown, a "did you know" fact or a chat story can instead
  be **filled in as a form** (questions with options and the answer, the places
  from number one up, the fact and its source, or the messages as "Name: text").
  **Build it** makes the episode from the fields on this computer, with no AI:
  the format's example gives the look, voice and music, and it is ready to
  preview and render.
- A showcase format (the building blocks) starts as its example.

**Then** (next to the frame) can queue a render as soon as the episode is made:
a check (360p), a preview (720p) or a draft (1080p). A built form or a showcase
starts rendering at once; a planned episode renders once its script and scenes
are written, and the toast says so.

**From a sheet.** **From a sheet** on the Series page makes many shorts at once:
one row per short, a form's fields as columns (quiz, countdown, fact or chat
story). **Template** downloads a CSV with the header and a sample row; fill it in
a spreadsheet, save it as CSV (or paste the cells, tab separated) and **Check
the rows**: each row's problems are listed by column, and columns the form does
not use are named (a typo, usually). **Make N episodes** builds every valid row
(up to 50) and, with **Then render**, queues a render of each. Rows with
problems are skipped. `POST /api/series-episodes/batch` and the MCP tool
`batch_series_episodes` take the same sheet or rows (`check: true` to only
check).

The same goes through `POST /api/series-episodes/start` and the MCP tool
`create_series_episode` (`form` + `fields`, or `topic`; `render` and `platform`
queue a render and return its `jobId`); `list_series_formats`
lists each format's forms and their columns. `GET /api/series-episodes/renders/[jobId]` finds a
render, and the episode it belongs to, by its job alone. The forms live in
`src/series/forms.ts`.

**From a format.** On the **Series** page, **From a format** opens a gallery of
what the series engine makes: a narrated explainer, a recipe explainer, a cold
open, a stickman skit and the building-block demos. Each format shows a frame of its examples,
its aspect ratios and its usual length.

- **Use this example** makes an episode from the chosen example in one click.
  Change its words, visuals and voice in the editor.
- **New one like this…** asks for a title, a topic and a length (and a cast for
  a skit). **Plan it** starts the planner from that outline and the example, so
  the voice, style and cast carry on. Copy the script prompt into any chat
  assistant, as below.

The catalog lives in `src/series/catalog.ts`. Each bundled example in
`examples/series/` belongs to one format, and its thumbnail
(`examples/series/thumbs/<id>.jpg`) is a frame of its draft preview, made by
`npm run series:thumbs`. Over MCP, `list_series_formats` and
`reel://series/formats` list the same catalog, with each format's MCP prompt.

**From an outline, with any chat assistant.** Write a short outline (the shape of
a Glimpse `EP.md`):

```
# S1E03 · The Engine Room · 5:29
Covers: what happens in one tap, APIs (waiter analogy), cache (the fridge), queues ...
Recap answers E02's call (most new teams pick one shared codebase).
Your call: ship small many times a day, or one big release a month?
Cliffhanger: 10,000 overnight sign-ups, 9,000 are bots.

| Claim | Source |
|---|---|
| Deploys backend code 30–50 times a day | Instagram Engineering (2016) |
```

Only the title line is needed; free text works too. On **Series**, choose
**New episode → An outline**. Pick a show. Studio selects its latest valid
numbered episode by season and episode, then by edit time for matching numbers.
Check the thumbnail when available, voice, style and end card. Under
**Review what carries forward**, confirm or edit the viewer question,
closing hook and starting counters. **Plan episode** saves these in the new
plan and writing prompt. Open **Previous episode notes** to revisit them.
Choose an earlier source under **Continues from** or select a bundled
example explicitly. Paste the outline. The episode opens on its
**Plan** tab. Write or paste two to thirty paragraphs in **Plain script**,
separated by blank lines. Use one paragraph per scene. Put an optional short
headline on its own first line. For skits, prefix each line with a cast
name and a colon. Select **Use this script**, then **Finish remaining visuals
locally**. The script uses the same saved voice and series settings.

To write with a chat assistant instead, use the two prompts below.

1. **The script.** The prompt holds your outline, the previous episode's
   narration as a sample of the voice, its scene order and the target length
   (about 2.75 words a second). The reply is every scene's narration, an
   on-screen title and a visual brief. The studio adds the thumbnail card, the
   sting, the end card, the series mark and the counters, and shows each scene
   as a title card: the episode already renders as a rough cut.
2. **Each scene's visuals.** Select **Finish remaining visuals locally** to
   fill draft cards in one pass. This uses the saved script, local templates and
   brief-specific animations for updates, profile comparisons, lists and questions.
   **Check against brief** marks broad topic matches and plain headline fallbacks.
   Completed scenes stay in place. Preview the result,
   then use the scene editor or a prompt for any revision. Each prompt holds that scene's exact lines,
   numbered, its brief, the scenes around it, every element and its fields, this
   guide's compose section and the two finished scenes most like it. The reply
   is the scene's `compose` JSON and its sound cues.

**Needs script** means the outline only has framing scenes. **Rough cut**
counts the draft visuals still to finish. Select the status to return to Plan.
Preview works throughout. To export before finishing, confirm the unfinished
rough cut in Render.

A reply with problems is not applied: the tab lists them with their JSON paths
and **Copy fix request** gives you a message to paste back. Over MCP,
`plan_series_episode` runs the same steps for Claude.

**Dashboard.** Open **Series** (in the Pro menu, or from Create: "make a series
episode from JSON"):

1. **New episode**: paste or upload your JSON, or start from an example.
2. Edit it:
   - **Scenes**: narration lines, pauses, music mood, sound effects and each
     scene's visuals. Pick a thumbnail in the scene strip or use the arrow
     keys to move the edit selection and preview together. Check the length
     and voice status, duplicate or reorder a scene, then return to the strip
     without losing the selected scene.
   - **Episode, voice & cover**: series mark, voice and speed, volumes, HUD
     counters, music moments and an optional cover image.
     For 9:16, preview the profile grid crop and edit **Cover headline**.
     An uploaded image takes priority over the title. Without an upload,
     an opening thumbnail card is kept unless you enter a headline.
     For 16:9, use **Thumbnail source** to pick a still from a scene or
     enter a cover headline. A selected scene includes its visible captions.
     Uploaded artwork takes precedence. Render and the creator bundle use the
     same saved cover. The bundle also keeps an alternative.
   - **Cast** (stickman skits): each character's name, style, colour, voice and
     speed, and personality notes.
   - **JSON**: the whole file, to paste, load or download.

   Change **On-screen headline** independently of **Spoken line** where the
   layout supports it. Replace the visual, play the updated scene and use
   **Undo edit** or **Redo edit** to compare. If preview fails, use **Retry
   preview**. Preview reports narration progress separately from draft
   validation. If a scene fails, retry once the remaining scenes have finished.
   Render prepares its own audio. The draft stays in the editor. Save before leaving the page.

   In **Scene direction**, choose **Compare three shots**. Inspect the local
   previews, then pick a framing and optionally lock it for recompilation.
   Use **Unlock scene** or **Undo direction change** to revisit the choice.
   Production review points out repeated framing across episodes and suggests
   a specific scene to vary.

   The Kokoro picker lists local voices by language. **View all**
   next to it opens every voice as a table per language: play a sample, then
   **Use**. A sample is made on this computer the first time it is played
   (about 2 seconds) and kept, so it then plays at once here and on the
   **Voices** page, which plays the same sample.

3. The bar above the tabs checks the episode as you type and shows its estimated
   length.
4. **Preview** plays the episode in the page before any render, scene by scene,
   with its captions, series mark and counters:
   - Every scene plays at once. A scene that is not voiced yet plays silently
     with its timing estimated from its words (grey in the scene strip).
   - In the background the scenes are voiced one at a time, the one you are
     watching first, then the ones after it. A voiced scene (green) plays with
     its real timing and its sound from the next time it starts.
   - Edits show as you make them, saved or not. Changing visuals (poses, props,
     elements, positions, cues) keeps a scene's sound and shows in about a
     second; changing what is heard (a line, a voice, a pause, the mood, a sound
     cue) voices that scene again, and only the edited lines go through Kokoro.
   - The frames are the render's own (the same page, scene and timeline). The
     sound is mixed scene by scene, so its levels can differ slightly from the
     render, which mixes the whole episode. A `custom` scene shows only in the
     render.
5. **Save**, then **Render**. Review the recommended destination, frame size,
   quality, estimated duration and offline readiness. Check how a platform
   change crops the scene before queuing. A failed or interrupted render
   can be retried from the same tab. The video, its thumbnail and a
   contact sheet (one frame per scene) appear on the Render tab. You can leave
   the page while it renders. Voice is cached per line, so lines heard in the
   preview are not voiced again. Keep the Studio terminal open while the worker
   runs. The filename and size below the player identify the saved MP4. Click the
   filename to open the episode’s renders folder with all versions. The uploaded cover keeps its original format
   alongside the MP4. An episode remembers its uploaded cover for future renders. It replaces the opening thumbnail image or adds an opening thumbnail scene if needed. Both downloads are available in the same row.
   **Create trailer** defaults to **Automatic · whole scenes**, a 50-second target
   (or the duration of a shorter render), and the original orientation. It uses the saved scene names, narration and timing to keep the opening hook and its explanation together. It looks for a reveal or cliffhanger that fits, skipping recaps and requests for comments. Both automatic and manual trailers keep the original scene audio and show a pulsing **PRECAP** badge in the lower right throughout. The actual
   duration depends on where those scenes end. **Exact time range** lets you set
   a start time and precise duration and also works on older renders without a saved timeline. Changing orientation adds padding around
   the full picture. Trailer MP4s appear with the source render and can be downloaded again.
   When a selection starts after the opening thumbnail, Studio adds a 1.6-second
   still before the selected footage. It uses the saved thumbnail or falls back
   to the platform thumbnail time. A selection that starts on the opening card
   keeps that card once.
   **Add branded outro** is off by default on both **Render** and **Create trailer**.
   Enable it to append a four-second card after the selection or full episode,
   including any existing credits. Edit or clear the prefilled title and subtitle
   independently. The card uses the episode’s colors, font and handle or brand
   name, with the Series palette as a fallback. These settings apply to the export
   and leave the saved scenes unchanged. Added cards extend the selected duration.
   **Copy path** copies the selected MP4’s absolute local path. **Delete**
   asks for confirmation and removes that version’s MP4, thumbnails, contact
   sheet, trailers, remix data and platform exports. The episode JSON and other versions
   stay available. Over MCP, use `render_series_episode` with the `jobId` and
   `fileAction: "path"` or `fileAction: "delete"`.

**Claude, over MCP.** The default toolset has these tools:

| Tool                     | What it does                                                                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_series_formats`    | The formats: what each makes, its examples (with thumbnails), the fields a new one needs and its MCP prompt                                                                                                            |
| `get_series_episode`     | Without an id: the saved episodes and the bundled examples. With an id: that episode and its JSON                                                                                                                      |
| `save_series_episode`    | Create or replace an episode, or start from an example. `checkOnly` validates without saving                                                                                                                           |
| `set_series_cover`       | Set or clear the cover image from a file on this computer                                                                                                                                                              |
| `add_series_media`       | Add an image or clip (a file on this computer or a library asset) to the episode; returns the `src` a `media` element uses                                                                                             |
| `render_series_episode`  | Start a render (`aspect`: a 9:16 or 1:1 cut). With `jobId` (the `id` may be left out): its progress, links and contact sheet. `cancel` stops it                                                                        |
| `plan_series_episode`    | Write an episode from an outline in steps (the script, then each scene). With `cast` (or `castFrom`), a stickman skit                                                                                                  |
| `revise_series_episode`  | Change some scenes in place: with `instructions` (and `scenes`) the scenes as JSON and how to answer; with `patch` (JSON Patch, `/scenes/@<id>/…`) checked and saved, saying which scenes keep their voice and preview |
| `preview_series_episode` | Preview without rendering: scene states, and with `sceneId` frames of that scene at lines or words (seconds, not minutes)                                                                                              |
| `series_cast`            | The cast library: list the saved characters, `save` one or `remove` one; plan with them through `castFrom`                                                                                                             |

Claude reads `reel://series/guide` (this page), `reel://series/schema` (the exact
JSON Schema) and `reel://series/example` first (`reel://series/stickman-example`
for a skit). The MCP prompts `series-explainer`, `series-recipes`, `series-stickman` and one per format
pack (`series-chat`, ...) give Claude the steps, the rules and the vocabulary of each series
type in one read. Ask for example: "write a
40-second Glimpse episode about passkeys and render a draft".

**Command line:**

```
npm run series:render -- examples/series/glimpse-s1e02.json -o out/ep02.mp4
```

Add `--build-only --project out/ep02` to voice and build the scenes without
making a video, and `--aspect 9:16` (or `1:1`) for a cut in another frame. Then:

- `npm run series:text-check -- out/ep02` finds text that is outside its box or
  overlapping (`--json` for each issue's element index and rectangles).
- `npm run series:fix -- <episode.json>` fixes what it finds (see
  [Fixing layout](#fixing-layout)); `--review` also looks for empty and still
  frames and text over the captions ([Reviewing an episode](#reviewing-an-episode)).
- `npx hyperframes preview out/ep02` lets you scrub the episode in a browser.

For a faster loop without the voice, `npm run series:draft -- <episode.json>
--project out/draft` builds the project timed from the word count (as the
preview's draft timing) in seconds. Add `--sheet out/sheet.jpg` for a contact
sheet of each scene at its lines (`--scenes s03,s04` for some scenes), or
`--frames <dir>` for the frames themselves. The text check runs on the draft
project too.

## Adaptive narration

Series previews and new renders apply adaptive pacing to the narrator and cast
of existing and new episodes. Short lines can flow together. Longer passages
use separate takes with breathing room at clauses, sentence endings and questions.
The timeline follows the measured reading, so the same script may run longer.
Saved videos stay unchanged.

For local Kokoro voices, Studio checks phrases of seven words or more against
200 words per minute multiplied by the selected speed. It retries a rushed
phrase once at a lower speed. If the reading is still rushed, Studio slows
it locally without changing pitch. Saved Cartesia and ElevenLabs audio uses
the same local tempo adjustment, scaling word timings without new provider calls.
Explicit gaps, turn pauses and dialogue holds still apply.

## How long a render takes

The voice is cached per line, so a second render only re-voices the lines that
changed. Nearly all of a render is capturing frames (30 a second of video); the
Render tab shows the frames done, the frames per second and the time left.

Each capture worker has its own Chrome. On macOS, Series defaults to two
workers in automatic GPU mode and streams screenshots to FFmpeg during
capture. Set `PRODUCER_MAX_WORKERS` to override the count,
`PRODUCER_BROWSER_GPU_MODE=software` to force CPU drawing, or
`HF_CAPTURE_PARALLEL_STREAM=false` to use disk capture with parallel workers.

On macOS and Linux, compatible Standard and High platform renders encode
directly at the selected platform's bitrate and keyframe interval. Studio
adds the mastered audio and checks the video and audio streams before it
skips the separate platform encode. Windows, custom FFmpeg binaries, disk
capture and unsupported input formats keep the separate conversion step.
Exporting a different platform from a saved render still uses the converter.

If Chrome reports “Unable to capture screenshot”, Reel Studio restarts frame
capture from the beginning once with a single software worker. It reuses the
prepared project and keeps the resolution, frame rate and audio settings.
If the last non-canceled render failed with that error, **Retry version** starts
directly in this slower mode and reuses cached voice takes for unchanged lines.

Measured on S1E03 (5:04) on the same machine:

| Quality                | Frames | Capture | Whole render |
| ---------------------- | ------ | ------- | ------------ |
| `preview` (720p)       | 9,135  | ~250 s  | 7:04         |
| 360p at 30 fps (tried) | 9,135  | 206 s   | 6:11         |
| `check` (360p, 15 fps) | 4,568  | 117 s   | 4:10         |

A smaller page alone saves little, because each frame costs about the same to
seek and capture; halving the frames is what makes a check fast.

Qualities:

- `check`: 640×360 at 15 frames a second with the quick encode, the fastest
  way to verify the JSON. Scenes, captions and sound keep their timing; only
  motion is less smooth.
- `preview`: 1280×720 with the quick encode, a smaller file for checking.
- `draft`: 1080p with the quick encode.
- `standard`: 1080p.
- `high`: 1080p with the best encode.

Every render is kept as a numbered version (Version 1, 2, …), and its downloads
are named after the episode, the version and the quality.

## The episode file

```json
{
  "version": 1,
  "kind": "series-episode",
  "series": "glimpse",
  "episode": {
    "mark": "Glimpse · S1 · E02 · Three Apps, One Product",
    "markFrom": "s02",
    "markTo": "s16",
    "noCaps": ["s18"],
    "hud": [
      {
        "label": "DAY",
        "keys": [
          ["s02", 32],
          ["s04", 33]
        ]
      }
    ]
  },
  "voice": { "voiceId": "af_heart", "speed": 1.04 },
  "score": { "bpm": 100, "moments": [] },
  "scenes": []
}
```

Episode fields:

- **`episode.mark`** is the small series mark at the top left, shown from
  `markFrom` to `markTo`.
- **`noCaps`** lists scenes without captions.
- **`captions`** (optional) sets how captions read: `"style": "karaoke"` lights
  the word being spoken (in `color`, default `#ffcf57`) and makes it a little
  bigger, with the words still to come dimmer; `"pop"` makes each word pop in as
  it is spoken (the caption builds with the voice); `"comic"` sets the line in a
  white comic caption box with dark ink. `"speakers": true` puts the
  speaker's name in front of each skit line, in their cast colour, and
  `"speakers": "above"` puts it on a tab in their colour above the line (a comic
  box always uses the tab); `"tint": true` writes each line in its speaker's
  colour; `"box": true`
  sets them on a dark box so they read on a light set (whiteboard, paper). Word times
  share a phrase's time by characters, as word anchors do. On the dashboard:
  Episode, **Captions** and **Speaker names**. In portrait, preview and export
  reserve the lower part of the area shared by Reels, Shorts and TikTok when
  captions are visible. The layout check measures the timed overlay,
  including wrapped and animated words.
  If a custom caption crosses a guide, shorten the line or split it in two.
- **`lipSync`** (optional) sets how a skit's mouths move: `"letters"` (the
  default) reads them from the line's text; `"phonemes"` reads them from the
  phonemes Kokoro speaks and the take's own pauses, so the lips close on m, b
  and p and rest where the voice does. It needs the voice: renders and voiced
  previews use it, draft frames still read the letters. On the dashboard:
  Episode, **Lip sync**.
- **`hud`** holds up to four counters at the top right, each label up to 28
  characters. Each key is
  `[scene, value]` or `[scene, value, seconds into the scene]`, and numbers count
  up between keys.
- **`series`** is `glimpse` or `stickman` (skits with a `cast`; see
  [Stickman skits](#stickman-skits)).
- **`cast`** (optional) lists the characters of a skit; lines name them with `who`.
- **`voice`** defaults to local Kokoro. For optional cloud speech see [Series voice providers](#series-voice-providers). Local episodes use a Kokoro voice (`af_heart`, `af_bella`, `am_michael`,
  `am_adam`, `bf_emma`, `bm_george`, …) and a speed from 0.7 to 1.3.
- **`score`** holds the music. `musicVolume` and `sfxVolume` set the levels.
  The Balanced defaults are 0.33 for music and 0.62 for effects. An explicit
  volume in the episode takes precedence, including zero for silence.
  Music keeps its configured gain during narration in previews and exports.
  Studio targets −16 LUFS for each preview scene and for the complete episode
  at export. It limits brief peaks in the combined mix at −2 dBTP to leave
  room for AAC encoding. A loud syllable or sound effect can then play
  without lowering the whole episode. Previously exported files stay unchanged.
  `moments` are story beats over the scene moods:
  - `drone`, `riser`, `braam`, `motif` (styles `box`, `broken`, `low`, `big`)
    and `groove`.
  - Each is placed by `scene`, optional `line`, `from` (`start` or `end`) and
    `offset`.
  - It lasts `length` seconds, or until `toLine` (plus `toOffset`).
  - `mute` silences the music (voice and sound effects keep playing) for
    `length` seconds or until `toLine`: a hard stop before a title.

### Scenes

Every scene has these fields:

- **`id`** runs `s00`, `s01` and so on, and must be unique.
- **`slug`** is a short name.
- **`format`**:
  - `thumb`: the thumbnail card, frame 0.
  - `sting`: the series opener.
  - `compose`: a scene built from elements.
  - `end`: the closing card.
- **`lines`** is the narration. Each `text` becomes a caption; use `say` for a
  different pronunciation.
- **`lead`** and **`tail`** are the seconds of silence before the first line and
  after the last. **`hold`** (optional) makes the scene last at least that many
  seconds, with or without lines (calm videos; dashboard: **Lasts at least**).
- **`mood`** sets the music for the scene: `level` 0–3 for the groove,
  `progression` (`Am`, `warm` or `dark`) and `pad`.
- **`sfx`** holds the sound effects. Each one is either
  `[seconds, type, gain, duration]` or `{ "line": 1, "word": "button", "type": "pop" }`.
  - Types: `whoosh`, `swoosh-down`, `pop`, `notif`, `stamp`, `cash`, `flip`,
    `impact`, `bell`, `chime`, `type`, and for skits `boing`, `thud`, `scratch`,
    `slip`, `alarm`, `error`.
- **`data`** fills the `thumb`, `sting` and `end` cards:
  - thumb: `lines`, `highlight`, `kicker`, `badge`, `expression`, `icon`.
  - sting: `kicker`, `sub`.
  - end: `by`, `note`.
- **`compose`** holds the visuals of a `compose` scene (below).

The studio takes JSON only, so `custom` scenes (hand-written HTML files) are
refused. A cover image is set with the cover upload: on the dashboard, or with
`set_series_cover`. It replaces the thumbnail card as frame 0 and as the exported
thumbnail. When the episode has no thumbnail card, one is added for the cover.

### Compose scenes

Each exported frame uses the scene at that point in the episode. A label or
illustration in a later scene stays hidden until its scene starts, even when
Studio captures adjacent frames in parallel.

```json
"compose": {
  "set": { "type": "night", "tint": "violet", "grid": true },
  "camera": [{ "zoom": 1 }, { "at": { "line": 2 }, "zoom": 1.3, "focus": [960, 500] }],
  "elements": [
    { "type": "kicker", "text": "OPTION TWO", "x": 160, "y": 140 },
    { "type": "title", "text": "Build once, run everywhere", "x": 160, "y": 200,
      "highlight": ["once"], "in": { "line": 0, "word": "Build" } }
  ]
}
```

**The frame** is 1920 × 1080. `x` and `y` place the top-left of an element.
`"anchor": "center"` or `"right"` makes `x` the element's centre or right edge.
Board, diagram, roadmap, icon grid and skyline lay out their own parts in frame
pixels.

**Timing.** `in`, `out` and `back` are anchors:

- a number of seconds;
- `{ "t": 2.5 }`;
- `{ "end": -0.8 }`, counted back from the scene's end;
- a spoken line, optionally a word in it:
  `{ "line": 2, "word": "nobody", "offset": -0.1 }`.

The word must be an exact part of that line's text. Use `"at": "end"` for the
end of a line. To swap one group of elements for another, give the first group
an `out` and the next group an `in` at the same beat.

**Motion:**

- `enter`: `fade`, `rise`, `pop`, `slam`, `slide`, `left` or `drop`.
- `moves`: glide to a new `x`, `y`, `scale` or `opacity` on a beat.
- `pulse`: a bump with a glow, on one beat or several (`pulseColor` sets the
  glow).
- `float`: a gentle bob.

Elements with `layer: "world"` follow the camera keyframes. Mark deliberate
overlaps (a stamp, a big "?") with `overlay: true`.

**Backdrops** (`set.type`):

- `desk`: a lamp-lit table with a cup and a pen.
- `dark`.
- `night`: `tint` is navy, blue, violet, warm, green, rose, ink or a hex
  colour. It can add `grid`, `lines` and `glows`. `sky` lightens it to
  `"dawn"` or `"day"`, from the start or on beats:
  `"sky": [{ "at": { "line": 1 }, "to": "dawn" }]`.
- `blueprint`.
- `mesh`: soft colour fields; `studio`: a lit seamless backdrop curving into
  the floor; `data-grid`: a perspective grid floor to a glowing horizon;
  `ambient`: orbs that drift slowly. Each takes `tint` (the `night` tints plus
  `teal`, or a hex colour) and `glows`.
- `paper`: warm off-white paper, `lines` for ruled lines. It is light, so write
  dark text on it (`"color": "#23283a"`); captions stay white.

**The way into a scene.** `compose.transition` is how a scene takes over from
the one before: `"fade"` (through black, the default), `"cut"`, `"whip"` (a fast
blurred slide), `"wipe"` (a colour panel sweeps across; `{ "type": "wipe",
"color": "cyan" }`), `"zoom-through"` (the camera flies into the scene and lands
in this one) or `"match"` (a shared element glides from where it stood to its
new place). A match finds the first element with the same type and text in
both scenes, or takes `"from"` and `"to"` element indexes (after recipes
expand). `dur` sets the seconds each side of the cut takes. Scenes never
overlap: the scene before plays its half to the cut and this one plays the
rest, so a seek always shows the same frame. On the dashboard: a compose
scene's **Way in**. `examples/series/transitions-demo.json` shows each one.

**A different look per scene.** `"rotate": true` on a scene's `set` picks its
backdrop (night, mesh, studio, data-grid, ambient, blueprint), tint and glows
from the scene's number, so neighbouring scenes differ and a scene keeps its
look when others change. A list picks from those backdrops only:
`"rotate": ["mesh", "studio"]`. `"episode": { "rotate": true }` does this for
every scene on a plain set (`dark`, `night`, `blueprint`); a scene opts out
with `"rotate": false`. On the dashboard: Episode, **Backdrops**, _Vary per
scene_. A tint or glows the scene sets itself are kept.

**Colours:** `alarm`, `money`, `cyan`, `sun`, `pink`, `violet`, `gold`,
`paper`, `warm`, `gradient` (the series' orange-to-violet type), or `#rrggbb`.

**Icons:** `post`, `like`, `chat`, `pay`, `stream`, `order`, `server`, `store`,
`hacker`, `money`, `photos`, `bots`, `refund`, `backup`, `shield`, `clock`, the
devices `iphone`, `android`, `web`, `globe`, `laptop`, and the sign-in props
`fingerprint`, `faceid`, `key`, `lock`, `mail`, `bell`, `person`, `thief`,
`grinder`, and the photo props `shirt`, `bike`, `ticket`, `faucet`, `jar`,
`trash`, `camera`, `pin`, `suitcase`, `film`, and the launch props `trophy`,
`gift`, `flag`, `bulb`, `funnel`, `calendar`, `eye`, `star`, `toggle`,
`toggle-off`, `clipboard`, `wall`, `gate`, `moon`, `bank`, `update`, and the
dispute props `scales`, `gavel`, `folder`, `check`, and the incident props
`database`, `fire`, `toaster`, `cloud`, `cloud-sad`, and the recovery props
`house`, `safe`, `tyre`, `car`, `monkey`, `exit`, `stopwatch`, `rocket`,
`tape`, and the cloud-bill props `plate`, `chef`, `box`, `bus`, `fridge`,
`keycard`, `lease`, `boarding`, `price-tag`, and the breach props `blender`,
`smoothie`, `vault`, `pipe-valve`, `mop`, `megaphone`, `hourglass`,
`building`, and the music props `music`, `disc` and `sheet`. Every icon
works in badges, cards, diagram boxes and icon grids. A round icon is a
`badge` with `"style": "circle"`, an `icon` and `"text": " "`; give it a
`color` to tint it. A diagram box with `"text": " "` and an `icon` shows the
icon large and centred.

**Gauges and the iceberg.** A `gauge` with `"scale": "risk"` runs green to red
(low is good), `ticks` label the arc, `mark` draws a red limit line (with an
optional `at`), and `start` sets where the needle begins, so it can fall (a
dispute rate dropping from 1.25% to 0.4%). An `iceberg` with
`"armour": { "at": ... }` bolts a glowing plate with a shield under its keel;
`"twin": { "at": ..., "label": ... }` adds a green band below that, a tether and
a ghost berg beside it (a second region, ready).

**Things that change on a beat.** A diagram box with `"shape": "cylinder"` is
a database, and `spot` shines a spotlight on it. A link's `packets` send dots
along it (`back` for the reply, `count` for a train, `stop` to queue them
part-way). `cards` with `tone` blend their accent to a new colour (a
dashboard going red, then green or grey). A `badge` with `"style": "ring"` is
an outline ring; `expand` makes it ripple out. A `globe` region with
`"app": true` (or a beat) holds the series app's tile, which blinks out when the
region goes `dark`. `text` and `title` with
`typed` type themselves out (`"font": "sans"` for a chat reply). `dots` with
`off` switch their lights off one by one, and `colors` (shares) make a
two-colour waffle chart (`scatter` mixes them over the grid). A `receipt` with `scroll` runs its lines on a loop,
and `lens` glides a magnifier over them. A card item's `spark` draws a
sparkline along its bottom.

**Feeds, funnels, figures and the other props.** A `feed` is a column of
post cards (440 × 116; `kind` post, wed, meme, ad or an empty dashed AD SLOT
row, with a cyan `score` chip hanging off the right edge); `scroll` moves it up
on beats and `reorder` glides the cards to new slots by score (or an explicit
`order`) on a beat. A `funnel` stacks narrowing trapezoids (MILLIONS, A FEW
THOUSAND, A FEW HUNDRED, TOP 10) with dots falling through and thinning at each
stage. A `figure` is a stick figure with props and an optional speech bubble
(`say`): `variant` `waiter` (tray and cup, walks in), `auctioneer` (podium,
gavel strikes on `hits`, bidders' paddles), `shop` (a shop assistant and a
customer with a basket; `sign` adds the shop front, `lean` and `shake` move
them) or `performer` (juggling, a hat, a crowd, and with `till` coins flowing to
the hat). An `ab-split` splits a crowd of dots with a coin flip into two shop
windows (A wider than B), people walk to their shop and two "walk in" pills
count up to `rates`. A `survey` is a white card with a question and three face
buttons; each `picks` entry turns a face green. A `waveform` is a row of
vertical audio bars (seeded, so equal seeds are the same sound); `match` turns
them gold with a MATCH badge, `card` and `tail` put them on a card with room for
it. An `umbrella` (SAFE HARBOUR) drops over the Glimpse building while a rain of
copyright notices deflects off it. `confetti` bursts over the whole frame from a
point on a beat. `chat-bubbles` are floating reactions (avatar, vote letter,
message) that pop in, drift up and fade. A `gauge` takes a `label` under the
dial. A `progress` takes a `pair`: a second bar in the same card (COSTS over
REVENUE). `cards` take a `stamp` ("ROLLED BACK") slammed over them on a beat. An
`app-phone` takes a `stall` (a dimmed screen, a spinner and "40 MB") and a `cta`
(an orange button).

**The iceberg's armour.** Each episode adds a layer: `armour` (the keel
plate), `twin` (its ghost berg placed by `x`), `eye` (a cyan band with an eye), `meter` (a gold orbit round
the middle, a small gauge and price tags that flip from "$" to their `tags`
text), `core` (a vault at its heart that can `close`, with a cipher
`ring`) and `passport` (a lower orbit of stamps with a Glimpse passport booklet), `lens` (a
glass prism ring round the peak with `signals` icons orbiting it, a `label` and a
`caption`) and `print` (a parchment band round the tip with a red wax seal and a
name `tag`) and `halo` (a small glowing AI core ringed by two guard rails that draw round it,
post by post, and lock green with a ripple), `watchtower` (a small lit lifeguard tower
on the crest whose beam sweeps the water; an optional `label` plate) and `breaker` (a steel
panel with hazard stripes, four small breakers and a main switch bolted to the left
flank: `flip` throws it ON, `lights` light the small breakers, `off` pulls it down in red).
With a `lens`, its captions stand in one column right of the signal orbit so nothing overlaps the
ring or the icons: the `caption`, the watchtower `label` plate, the `FEED` pill, then the
fine-print `tag`. `lens.labelPos`, `lens.captionPos`, `print.tagPos` and `watchtower.labelPos`
(`[x, y]`, top-left, in the berg's 1600-wide units) place one by hand.
A `photo` with `"subject": "wedding"` shows guests under an arch, and
`highlight` marks one of them.

**The assistant.** A `chat` is the Hey Glimpse phone (440 × 740, `scale` shrinks it). Its
`messages` appear on their beats: `who` "u" is a user bubble (with `type` it is
typed into the input bar first and sent on `at`), "a" is an assistant bubble that
can show typing `dots` first, type itself out (`typed`, or `until` the beat it
should finish), carry a green `source` chip and a red `stamp` slammed over it
(`tone: "good"` gives it a green rim; a `stamp` with `"strike": true` also strikes the text
through in red). `header: "human"` turns it into a support
agent and `alert` makes the border pulse red. A `predict` card builds a sentence
(`base`) one word per step from three `options` ([word, probability]) with bars,
the picked one turning green. `tokens` fades each word into mono tiles (its
`pieces`) with a "3 TOKENS" caption. An `exam` sheet lists `rows` of question and
agreed answer, each marked pass or fail on its beat, with a `version` chip and a
`score` banner.

**Deepfakes, offices, belts and see-saws (S2E10).** A `fake-video` is a 360 × 640 deepfake
reel (a violet silhouette in a spotlight, a talking waveform, "@handle ✓ / followers", a
heart/comment/share rail with a live share counter, a caption bar). `shares` is a number or
`{ to, at, until }`; `glitch` keys `[{ at, to, dur, burst }]` ease the RGB-split and glitch
slices; `crack` draws a white crack; `still` stops the talking, `alarm` pulses a red border and
`dim` darkens the card. An `office` is the night support room in frame pixels (no `x` or `y`):
a window skyline, a wall clock at 3 AM, five desks under lamp cones, two staff and a founder
and a ticket counter (`tickets`); beats `slump`, `slept`, `founder` (circled, `decide` pulses
it), `lights` (the lamps go out one by one) and `agents` (three bots take the desks). A
`conveyor` is the moderation belt: post tiles ride through a cyan scanner gate that puts a
score chip on each, and flagged tiles divert down a ramp to an officer. Place it at x 0, y 220
for the whole frame (`scale` shrinks it); beats `scan` (first tile reaches the gate), `officer`
and `flag`. A `balance` is a see-saw with two hanging cards (`left`, `right`, each with a `title`,
`sub` and `at`) that tips one way, then the other, then settles on `level`. A `magnifier` glides
from `from` to `to` (frame pixels; `x` and `y` are ignored) and circles flaws with labelled
`callouts`. A `figure` with `variant: "referee"` blows a whistle (`whistle`, a FAST CALL chip) and
a VAR monitor shows REVIEW (`review`) then a green "✓ CHECKED" (`checked`). A `highlight` with
`scan` is a fingerprint scanner: a beam sweeps along the band and a fingerprint sits at its
right end. The `cross` icon (a medical cross) is for emergency cards.

**Agents, regions and the night shift (S2E11).** An `agent` is the series bot inside a LOOK,
DECIDE, DO, CHECK loop ring with a comet (`agent` 0 TRIAGE amber, 1 OPS cyan, 2 COST green; `tag`
and `job` override the name pill and job line; beats `loop`, `alarm` (turns red), `dim`, `tagAt`,
`jobAt`; keep `scale` at 0.75 or more so the job line stays readable). `regions` are two tiles,
MAIN (blue, six racks, a dotted map) and STANDBY (green, a pilot-light flame, a `dr-standby` chip,
two racks) with a COPY line and a red FAILOVER arrow. Its beat fields (`alarm`, `mainDark`,
`sbDim`, `sync`, `fail`, `servers`, `flame`, `empty`, `glow`) are a number or keys
`[{ at, to, dur }]`; `empty` outlines "STANDBY: 0 SERVERS" in red dashes and `hit` pops it. A
`logbook` writes `rows` of time, agent, action and reason in one by one and scrolls after
`visible` rows (`key` rings a row in red, `reasonAt` lights every reason gold). Four props:
`pyramid` (a risk pyramid that builds from the bottom; `tiers`, `glow`), `idbadge` (a lanyard
card that drops in and sways; `access` can change on `then`), `sandbox` (a dashed copy of the
product with a PRACTICE NIGHT chip, fake alarms and tickets sliding in as `items`, a hazard
`drill` sign and a `pass` stamp; put an `agent` inside by position) and `hospital` (a night
corridor with three doors, a generator room, a ward with monitors and four light switches that
go off on `flips`).

**The offer, the orchard and the due-diligence props (S2E12).** A `tower` is the buyer's
tapered grey skyscraper (240 x 580) with an antenna, a blinking red tip lamp and flickering lit
windows (`label` hangs a name under it). A `call` is a phone call that ends (320 x 640): the
tower as its avatar, a `name`, a timer from `from` to `to` seconds (19:52 to 20:00) and, on
`ended`, "CALL ENDED" and a greyed red button. A `letter` takes an `amount` ("$1,200,000,000",
with `accent` for the gradient word) and `nums`: number dots 1, 2, 3, 4 pop under each word of
its `quote`. A `clipboard` is the grey board with a metal clip: a count "n / 214" with a green
bar (`count`: from, value, at, until) and its `items` questions, each with a checkbox that
ticks on `tick`. `size` "mini" (460 x 250) shows one question at a time, "full" (640 x 740)
lists every question with its `tag`; `copy` hangs a gold FOUNDER'S COPY chip. An `exhibit`
is a row of labelled dark-glass drawers (`items` of `code`, `title`, `icon`, `at`) that slide
open and pour a cone of cyan light, raising a miniature of the episode into the beam. An
`orchard` is the night orchard in frame pixels (x 0, y 0): a basket of this year's apples, four
trees (users, growth, coming back, the team) with saplings, three team avatars with a lantern,
wind and a hanging price sign; its beats are `basket`, `apples`, `users`, `growth`, `back`,
`team`, `wind`, `signAt` and `pullback`, and on `layer: "world"` the camera can push into the
basket and pull back out (`focus` is where the centre point lands, so to look at a world point P
at zoom z use `focus = [960, 540] - z * (P - [960, 540])`). A `passport` is the Glimpse booklet
(sunset cover beside a page) that slams its `stamps` on their beats (default DATA STAYS HERE).
`tiles` is a phone home screen of twelve app tiles, each with a small iceberg tip that glints on
from `glints`. A `coin` is a gold coin with a price on its face sliced into a pie: each of its
`slices` pulls out on `at` with a label (`dx`, `dy` nudge a label). The `person-glasses` icon
is a face in glasses (a security lead). An `iceberg` with `"water": true` draws a clear water
line across its waterline with a cool wash below.

**Backdrop changes on a beat.** `set.then` lists more backdrops that fade in over the first, each
above the one before: `"then": [{ "at": ..., "dur": 0.8, "type": "sea" }, { "at": ..., "type": "desk" }]`
turns a desk into a dusk sea and back (`sea` takes a `horizon` y). Without `then` a scene keeps
its one backdrop.

**Reuse a layout by copying its data.** Every scene is built from the same
elements, so an earlier episode's layout (S1E01's blueprint, say) is reused by
copying that element's JSON. A diagram box can open its padlock on its own beat
with `"open"`, so one episode can unlock just the boxes it decided.

**Element types.** Every field of every type is in `reel://series/schema`, and
`src/series/compose/schema.ts` documents them.

| Group               | Types                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Words               | `title`, `kicker`, `text` (typed), `quote`, `slam`, `badge` (pill, circle, ring), `aside`                                |
| Numbers and charts  | `stat`, `counter`, `bars` (with stacked segments), `line-chart`, `gauge`, `dots`, `ekg`                                  |
| Lists and boards    | `list`, `checklist`, `cards`, `board`, `notes`, `note`, `timeline`, `roadmap`, `icon-grid`                               |
| Screens             | `phone`, `app-phone` (wire, hifi, feed, reels, store; `stall`, `cta`), `browser`, `notification`, `code`                 |
| Diagrams and scenes | `diagram` (boxes, cylinders, links with packets, a frame, padlocks), `iceberg`, `skyline`, `people`                      |
| Controls            | `toggle` (a switch that flips on beats)                                                                                  |
| Meters              | `progress` (fills to a value, threshold marks, red past a limit, steps back down), `pipe` (drip, plug, valve, burst)     |
| Props               | `vehicle` (bus or car, `swap`), `pass` (plates and price tags), `boxes`, `minibar`, `vault`, `house` (padlocks)          |
| Screens and marks   | `email` (typed sections, Send), `highlight` (a see-through band over other content)                                      |
| Time and paper      | `clock` (hands that turn forward on beats), `qr` (a scanned code), `letter` (a formal paper letter with a stamp)         |
| Effects             | `crack` (a seeded hairline that shoots across on a beat), `confetti`, `chat-bubbles`, `umbrella`                         |
| Feeds and figures   | `feed` (cards, scroll, reorder), `funnel`, `figure` (waiter, auctioneer, shop, performer, referee), `ab-split`, `survey` |
| Stickman            | `skit` (a cast on the floor line: poses, expressions, props, freeze and label; see below)                                |
| Assistant           | `chat` (typed input, dots, source chip, stamp, human header), `predict`, `tokens`, `exam`                                |
| Moderation          | `fake-video` (deepfake reel), `office`, `conveyor`, `balance`, `magnifier`                                               |
| Agents and ops      | `agent` (loop ring), `regions` (main and standby), `logbook`, `pyramid`, `idbadge`, `sandbox`, `hospital`                |
| Due diligence       | `tower`, `call`, `clipboard` (mini, full), `exhibit`, `orchard`, `passport`, `tiles`, `coin`                             |
| Sound               | `waveform` (audio bars, match highlight)                                                                                 |
| Photos and maps     | `photo` (polaroid, post, video, magazine; chunks, blur-up), `world-map` (pins, arcs), `globe` (regions that go dark)     |
| Places              | `shopfront` (sign, awning, window, a door that opens; `dim` neighbours)                                                  |
| Paper               | `receipt`, `ticket`                                                                                                      |
| Brand               | `logo`                                                                                                                   |

### Scene recipes

A recipe is one compose element that lays out a whole scene from its content:
fields only, no coordinates. At build time it becomes ordinary elements
(titles, cards, a list, a timeline, a diagram), with text sized to fit.

```json
"compose": {
  "set": { "type": "night", "tint": "blue", "grid": true },
  "elements": [
    { "type": "recipe", "recipe": "versus",
      "left": { "title": "Server", "sub": "far away", "icon": "server" },
      "right": { "title": "Cache", "sub": "right here", "icon": "fridge" },
      "verdict": "Use both" }
  ]
}
```

| Recipe              | Fields                                                                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `title-card`        | `kicker`, `title` (up to 3 lines, split with a line break), `highlight`, `sub`                                                         |
| `big-number`        | `value`, `from`, `decimals`, `prefix`, `suffix`, `label`, `note`                                                                       |
| `versus`            | `left` and `right` (`title`, `sub`, `icon`, `points`), `verdict`                                                                       |
| `before-after`      | `title`, `before` and `after` (as `versus` sides)                                                                                      |
| `myth-fact`         | `myth`, `fact`                                                                                                                         |
| `steps`             | `title`, `steps` (2–6: `title`, `text`)                                                                                                |
| `ranked-list`       | `title`, `items` (2–8, best first: `title`, `text`), `countdown`                                                                       |
| `timeline`          | `title`, `events` (2–5: `when`, `title`, `text`)                                                                                       |
| `quote`             | `text`, `by`, `kicker`                                                                                                                 |
| `definition`        | `term`, `kind`, `meaning`, `example`                                                                                                   |
| `how-it-works`      | `title`, `boxes` (2–5: `text`, `sub`, `icon`), `flow` (a packet, on)                                                                   |
| `chapter`           | `number`, `title`, `sub`                                                                                                               |
| `skit-with-diagram` | `title`, `boxes` (2–4: `text`, `sub`, `icon`, `shape`), `cast` (1–2: `id`, `pose`, `expression`; the first points at each box), `flow` |

- **Timing.** The parts appear on the scene's lines in order (a title, then
  each item), spread over the lines; parts that share a line follow 0.6 s
  apart. Give a part `at` (or `subAt`, `noteAt`, `verdictAt`, `mythAt`,
  `factAt`, `meaningAt`, `exampleAt`) to place it on a word instead. `in` moves
  the first part and `out` takes every part away.
- **Layouts.** Each recipe has two arrangements. `"layout": 1` or `2` picks
  one; without it, even and odd scenes alternate, so two scenes in a row never
  look the same. `accent` sets the colour.
- **Fitting.** Field lengths are capped so each layout holds them; text is
  sized from its length, and the text check passes for every recipe in both
  layouts (`recipes-demo.json`).
- **Explode.** In the editor, **Explode recipe** under a scene's visuals
  replaces the recipe with the elements it builds, to move or restyle them one
  by one. The build uses the same expansion, so the frames do not change.

The planner's scene prompt lists the recipes first, and the MCP prompt
`series-recipes` writes a whole episode in them.

### Media: screenshots, logos, photos and clips

A `media` element shows one of your files in a compose scene:

```json
{
  "type": "media",
  "src": "media/dashboard.png",
  "x": 360,
  "y": 200,
  "w": 1200,
  "h": 675,
  "frame": "browser",
  "move": "zoom-in",
  "focus": [0.3, 0.4],
  "caption": "Your home screen"
}
```

- **`src`** is a path relative to the episode file: an image (`.jpg`, `.png`, `.webp`,
  `.gif`) or a clip (`.mp4`, `.webm`). In the studio, **Add media** under a scene's visuals
  uploads a file into the episode's `media/` folder and adds the element;
  `add_series_media` does the same over MCP (from a file on this computer or the assets
  library). The build copies each file into the project (`assets/media/`).
- **`fit`**: `cover` (fills the box, default) or `contain`. **`frame`**: `rounded`
  (default), `none`, `browser` (a window bar) or `phone` (a bezel; default box 400 x 820).
- **`move`** (Ken Burns over the time it shows): `zoom-in` (an image's default),
  `zoom-out`, `pan-left`, `pan-right`, `pan-up`, `pan-down` or `none` (a clip's default);
  `amount` (0.02–0.4) and `focus` (where a zoom aims, 0–1 across and down).
- **Clips** play muted under the voice from when the element appears; `start` skips into
  the clip. The build cuts each clip into JPEG frames (30 fps, as long as its scene, in
  `assets/media/frames/`) and the render shows them frame by frame, so seeking is exact; the
  preview plays the clip itself. Uploaded clips are re-encoded with a keyframe every second.
- Only episodes with media load the media runtime (`_kit/media.js`), so others build as
  before.

### Props: meter, device, place and prop

Four general elements cover most one-off visuals in JSON, so a new idea rarely
needs a new element type:

- **`meter`**: a `bar`, `ring` or `dial` that fills from `start` to `value` of
  `max` by `until`, moves again on `steps`, turns red past `limit`, and shows
  `marks`, `prefix` and `unit`. It replaces `gauge` and `progress`:
  `{ "type": "meter", "style": "dial", "value": 12, "from": "FULL", "to": "LOW" }`.
- **`device`**: a `phone`, `tablet`, `laptop`, `tv` or `watch` (`theme` dark,
  warm or light). Its `screen` shows a `title` and `badge`, `rows` that arrive
  on their beats (`highlight` lights one), or a big `icon` and `text`; `notify`
  drops a notification in, and `on` lights a dark screen. It replaces `phone`.
- **`place`**: a `house`, `shop`, `office` or `tower`. `lit` lights windows on
  beats, and each of `spots` (house: `window-left`, `window-right`,
  `window-low`, `door`, `back-door`, `roof`) carries a `badge` (lock, check,
  cross, alert, dot or short text) that turns green on `check` or red on
  `cross`. It replaces `house`.
- **`prop`**: any icon with a `label`, `states` that change its icon, colour,
  label or `badge` on beats, and a `motion` (float, spin, shake, pulse, bounce,
  swing).

The older elements still work. On the dashboard these are written in a scene's
compose JSON like any element; the scene writer lists them with their fields.

### Frames: 16:9, 9:16 and 1:1

An episode is 16:9 (1920 × 1080) unless `episode.aspect` says `"9:16"`
(1080 × 1920, for Shorts, Reels and TikTok) or `"1:1"` (1080 × 1080). Scenes
are still written for the 1920 × 1080 stage; the build fits each one to the
frame:

- **Recipes** lay out natively: their parts stack in one column inside the
  frame's safe area, on a canvas drawn 1.5 times larger in 9:16 (1.25 times in
  1:1), so list rows and card labels read on a phone. Type shrinks when a
  recipe is too tall; a square frame puts two cards side by side. The backdrop
  covers the whole frame.
- **Skits** keep their characters at full size on a lower floor. The cast and
  the props move towards the centre so everyone stays in the picture, and speech
  bubbles stay inside it. Titles, diagrams and other screen elements are
  fitted to the frame's width above the stage.
- **Other scenes** (placed elements, thumbnails, stings and end cards) show
  their whole 16:9 stage at the frame's width, centred on the safe area, with
  its top and bottom edges faded into the backdrop. `compose.reframe`
  (`scale`, `focus: [x, y]`) zooms in on part of a scene instead.
- **Furniture.** In 9:16 the layout reserves three caption lines above the
  platform's buttons, and the series mark and HUD sit under the top bar. The
  letterbox is not drawn. Square and widescreen layouts keep a dedicated
  caption strip below the scene text area.

The safe area, where words stay, is x 90–990 and y 250–1400 in 9:16, and
x 80–1000 and y 110–860 in 1:1. `series:text-check` reports text outside it
for those frames.

A 16:9 episode can also be cut in another frame without changing its file:
`npm run series:render -- <episode.json> --aspect 9:16 -o short.mp4` (and
`series:draft --aspect 9:16` for frames in seconds), **Frame** on the
**Renders** tab, or `render_series_episode` with `aspect`. Set the episode's
own frame under **Episode, voice & cover → Frame**. Explode recipe gives the
layout of the episode's frame. A 16:9 build is byte-for-byte what it was
before frames existed.

### Platforms

Pick where the video is going under **Renders → Render for**, or pass
`platform` to `render_series_episode` (REST: `platform` on
`POST /api/series-episodes/[id]/renders`). The render takes the platform's
frame (a cut when the episode's own differs), its caption style when the
episode sets none, and is then encoded at its bitrate with its thumbnails,
in the episode’s renders folder. The player, download and trailer use the selected platform MP4. Check and preview keep their smaller resolution. The info icon beside **Render for** explains the selected platform’s settings.

| Platform        | Frame | Longest    | Captions | Video     | Thumbnails                      |
| --------------- | ----- | ---------- | -------- | --------- | ------------------------------- |
| YouTube         | 16:9  | 12 hours   | line     | 10 Mbit/s | 1280×720                        |
| YouTube Shorts  | 9:16  | 3 minutes  | karaoke  | 10 Mbit/s | cover 1080×1920                 |
| Instagram Reels | 9:16  | 3 minutes  | pop      | 6 Mbit/s  | cover 1080×1920, grid 1080×1440 |
| TikTok          | 9:16  | 10 minutes | pop      | 6 Mbit/s  | cover 1080×1920                 |
| LinkedIn        | 1:1   | 10 minutes | line     | 5 Mbit/s  | 1080×1080                       |

Every export is H.264 (high profile, yuv420p, 30 fps), AAC 192 kbit/s at
48 kHz, with the index at the front (faststart). A render clearly longer than
the platform takes is refused before it starts; a check or preview render is
too small to export.

A finished render in the right frame can be exported for another platform of
the same frame: **Export** under its downloads, `render_series_episode` with
`jobId` and `platform`, or `POST /api/series-episodes/[id]/renders/[jobId]/export`.

Each platform's own buttons and description cover part of the frame. The text
check keeps words inside the platform's area with
`node scripts/series-text-check.mjs <project> --platform tiktok`:

| Platform        | Words stay inside (frame pixels) |
| --------------- | -------------------------------- |
| YouTube         | x 160–1760, y 90–900             |
| YouTube Shorts  | x 90–960, y 250–1400             |
| Instagram Reels | x 90–960, y 250–1380             |
| TikTok          | x 90–930, y 250–1340             |
| LinkedIn        | x 80–1000, y 110–860             |

These are conservative defaults from the platforms' upload guides; platforms
change their limits, so check theirs before a campaign. They live in
`src/series/platforms.ts`.

### Help in the editor

**Help** in the episode's toolbar lists every compose element (106), scene
recipe (25) and format (18) with its own fields, a frame of an example scene
that uses it and that use's JSON with **Copy JSON**; search by name or field.
The snippets come from the first use in the bundled examples (the demos
first), the frames from the visual-regression sheets (`tests/visual/series`,
refreshed by `npm run series:visual -- --update`), or the example's
thumbnail. Over MCP the same catalog, without frames, is the resource
`reel://series/snippets`; REST `GET /api/series-help`.

### Revising in place

**Revise** in the episode's toolbar changes some scenes of this episode and
keeps the rest as they are. Pick the scenes (none picked: the whole episode),
say what to change and **Copy prompt**: paste it into any chat assistant, which
answers with a JSON Patch (RFC 6902), and paste the reply back. **Check** says
which scenes keep their voice and preview and which are voiced again; **Apply
and save** saves it (the editor's unsaved edits included). A path segment
`@<scene id>` right after `/scenes` names a scene by its id:

```json
[
  {
    "op": "replace",
    "path": "/scenes/@s02/lines/0/text",
    "value": "Number two. The cheetah, flat out."
  },
  {
    "op": "replace",
    "path": "/scenes/@s02/compose/elements/0/title",
    "value": "CHEETAH"
  }
]
```

With scenes picked, every operation must stay inside them. The result is
checked the way a render reads it; nothing is saved when an operation fails or
the episode has issues. A scene whose lines, timing, mood, sound and voice are
unchanged keeps its voice (the voice cache) and its preview: when the episode
has been previewed, the preview is refreshed and only the changed scenes are
voiced again. Changing the episode's voice re-voices every scene.

Over MCP, `revise_series_episode { id, instructions, scenes }` returns the
scenes as JSON and how to answer; the agent writes the patch and calls again
with `patch` (`checkOnly` to only report). REST: `POST
/api/series-episodes/[id]/revise` with `instructions` or `patch`, `scenes`,
`checkOnly` and `episode` (a draft to revise instead of the saved one).

### Language versions

**Language version** in the episode's toolbar makes a translated copy as a new
episode; the source is not changed. Pick the language and its Kokoro voice,
then translate the lines: type over them (one per spoken line), or **Copy
prompt**, paste it into any chat assistant and paste its JSON reply back (it
translates the words on screen too: the mark, titles, cards and labels).
Over MCP, `translate_series_episode { id, language }` returns the lines and
the words on screen; the agent translates them and calls again with `lines`
and `screen`. REST: `GET /api/series-episodes/[id]/language?language=es` and
`POST` with `lines` and `screen`, or `providerId` to translate with an AI
provider configured in Settings.

The copy gets `language`, the language's voice (`voice.voiceId`) and the
source's `media/` files. Cues on a word (`{ line, word }`) become cues on
their line, later by about the time the words before it take to say (the
translated line no longer has the word).

The local Series phonemizer uses the English dictionary. For Hindi or Hinglish,
select a compatible cloud voice before preparing speech. A language copy keeps
each compatible cloud voice ID and updates its language. Review translated word
anchors and listen to names, numbers and code switching before export.

### Series voice providers

A legacy file such as `{"voiceId":"af_heart","speed":1.04}` stays local.
A narrator and each cast member can select a complete voice. Omitting a cast
voice inherits the narrator. Switching one actor leaves the others alone.
[Five runnable JSON examples](../examples/series/voices) cover local English,
Hindi narration with each vendor, and mixed local/cloud and two-cloud casts.
The example cloud IDs are synthetic. Substitute voices you own or may use.
Use `list_voice_providers`, `list_voice_models` and `list_voices` in MCP
to discover account voices. Vendor catalog lookup can require internet.

| Provider   | Model                                           | Voice and controls                                                                                                                                                |
| ---------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kokoro     | Local 82M                                       | Local voice ID, speed 0.7–1.3. The Series phonemizer reads English.                                                                                               |
| Cartesia   | `sonic-3.5`                                     | Voice UUID, `en` or `hi`, speed and optional emotion.                                                                                                             |
| ElevenLabs | `eleven_multilingual_v2` or `eleven_flash_v2_5` | 20-character voice ID, `en` or `hi`, speed, optional stability and similarity (0–1). Flash receives the language code. Multilingual v2 infers language from text. |

Cloud speed is 0.7–1.2. Use `hi` for Hindi and Hindi-led Hinglish.
Write Devanagari or Romanized words as you want them spoken. A line's `text`
is the caption and `say` is the optional pronunciation override. The offline
kit includes Noto Sans Devanagari under the [SIL Open Font License](../src/series/glimpse/kit/fonts/NotoSansDevanagari-OFL.txt).

**Studio.** Set vendor credentials in local Settings. In **Episode, voice & cover**
or **Cast**, select the provider, voice and controls. **Review all lines locally**
shows exactly what will leave the machine, new requests, input characters,
cache hits and credential status. The price depends on your account.
Review a single line to audition it or approve the listed requests. After
preparation, review again and choose **Play cached line**. Use the audio controls
to stop playback. Save the episode and preview or render normally.

**MCP.** Run `node examples/series/voices-mcp.mjs examples/series/voices/hindi-cartesia.json` for a no-LLM example that saves an episode and prints its local preflight. With a saved episode ID, call `preview_series_episode` with
`{"id":"ep_abcdefghij","speech":"preflight","line":"scenes.0.lines.0"}`.
Show the returned text and request count to the creator. With their agreement,
repeat with `speech:"prepare"`, the same line and the returned `permit` object.
Use `speech:"sample"` and that line to hear the cached WAV. Omit `line` for
episode-wide preflight and preparation. A named MCP token needs read/write
scopes, the vendor in both provider lists and enough paid requests.
Cached audio retrieval requires artifact read access. Legacy and automatic
local-engine tokens cannot authorize paid synthesis. Ordinary previews, imports,
queued renders, batch jobs and validation never initiate paid voice requests.

**CLI.** Start from the repository root with vendor keys in the local process
environment. The following commands use a JSON file with your own voice ID.
Preflight needs no network. Inspect the report before the second command.

```sh
node --import tsx scripts/series-render.ts episode.json --speech-preflight > review.json
node --import tsx scripts/series-render.ts episode.json --prepare-speech review.json
npm run series:render -- episode.json --quality preview -o out/preview.mp4
```

On HTTP, post the episode and `action` (preflight, prepare or sample) to
`/api/series-episodes/speech`. The optional line path and permit match MCP.
Consent expires in five minutes and covers one revision and at most 200 distinct
requests. For larger scripts prepare one line at a time. A changed script,
account or expired consent needs fresh review. A vendor error can still incur
a charge. Reel Studio makes no automatic paid retry or voice substitution.
If preparation is interrupted, run preflight again. Completed lines stay cached.
Review any missing line and its possible charge before approving it again.

**Replay and privacy.** One spoken line produces one cloud request. Audio and
word times are saved together under `.data/series-speech` by default. Protect
this folder as private audio. Copying JSON alone reproduces local Kokoro
episodes after setup. For exact offline cloud replay, keep the prepared takes
and the matching account marker. A new machine with only the JSON needs a
configured vendor and permission to prepare missing takes. Changing a key uses
a separate cache namespace. Set `REEL_SERIES_VOICE_PROFILE` to separate projects
or `REEL_SERIES_TAKE_DIR` to place the private cache on a different local disk.

**Quality check.** Measured word times drive matching cues. Missing or
incompatible timing falls back to an estimate. Cloud mouths use the audio
envelope. The offline tests use fixtures and cannot establish pronunciation
quality. For an optional live check, approve one line per vendor, listen with
a fluent speaker and record the model, voice, cost and verdict. Check conjuncts,
vowel marks, names, digits, English acronyms and switches in both directions.
Review captions once with sound off and check gesture/SFX timing with sound on.

### Brand

An episode can wear one of your brand kits: pick it under **Episode, voice &
cover → Brand kit** and **Apply brand** (or `brand_series_episode` over MCP,
`POST /api/series-episodes/[id]/brand` with `kitId`). The kit's colours, font,
logo, handle and stings go into the episode's optional `brand` field and the
episode is saved (with any unsaved edits):

```json
"brand": {
  "name": "Harbor Labs",
  "colors": { "accent": "#1fd1a5", "accent2": "#3a86ff", "accent3": "#8338ec",
              "background": "#0a1422", "text": "#eaf6ff" },
  "font": "Archivo Black",
  "logo": "media/brand-logo.png",
  "handle": "@harborlabs",
  "intro": "media/brand-intro.mp3",
  "outro": "media/brand-outro.mp3"
}
```

- `colors.accent`, `accent2` and `accent3` replace the series' orange, pink and
  violet everywhere they appear: the gradient, the mark, highlights, badges and
  glows. A missing stop takes the one before it. `background` is the page
  behind the scenes; `text` is body text and captions. Backdrops (sets) keep
  their own looks.
- `font` is the body and caption face: one of the bundled fonts (DM Sans,
  Archivo Black, Bebas Neue, Instrument Serif, JetBrains Mono, Caveat) or one
  installed on the machine that renders.
- `logo` is an image in the episode folder, shown in the series mark.
- `handle` signs the end card (`data.by` of every `end` scene). The end card's
  spoken line is not changed.
- `intro` plays from the first frame; `outro` ends with the episode. Stings
  are audio files in the episode folder (.mp3, .wav, .m4a, .ogg or .aac),
  mixed over the music; keep them short.

Applying a kit copies its logo and stings into the episode's `media/` folder.
**Remove brand** (or `kitId: null`) takes the field off. An episode without
`brand` builds byte for byte as before.

### Cinematic Edits

Start with [From Dew to Orbit](../examples/series/storyboards/from-dew-to-orbit.json) in **Create → Cinematic Edits**. Preview the forest, underwater reef and orbital reveal, then choose **Create editable copy**. In **Scenes**, change the droplet to a flower with **Subject → bloom**, select a crane move, add a beat and save. Open **Camera path and speed** to set focus, travel, zoom, roll, easing and three speed controls. Check that the next two shots have moved one beat later. Use **Add shot after** to start another shot from the current one. Reorder or delete shots in the strip.

For a directed cut, supply 1–30 Storyboard v1 scenes with `staging.shot` on every scene. Each subject is procedural geometry in an independently selected environment. Headline and narration are production notes. Set `shot.label` for visible text. Use `voice.enabled: false`, a 9:16 frame and `pack.cinematic` for BPM, palette, motion and optional `loop`. A shot lasts `beats × 60 / bpm` seconds. A loop blends the final procedural image into the opening pose. The generated score fades at the end.

| Shot field        | Choices                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `subject`         | atom, bloom, city, crystal, droplet, planet, portal, temple, turbine                                                               |
| `environment`     | cosmos, desert, forest, foundry, neon, ocean                                                                                       |
| `camera.movement` | locked, orbit, dolly, crane, tracking, fpv-flight, macro-push, pullback, custom                                                    |
| `camera`          | Start and end zoom from 0.6 to 12, signed degrees and roll, normalized focus from −1 to 1, easing and three positive speed weights |
| `transition`      | cut, match, dissolve, whip, wipe, dive-through, zoom-through, infinite-zoom                                                        |
| `effects`         | particles, haze, glow, streaks, vignette, pulse                                                                                    |
| `light`           | dawn, studio, midnight                                                                                                             |
| `cue`             | groove, rise, drop, chime, quiet                                                                                                   |
| `beats`           | 1–32 whole beats                                                                                                                   |

For custom motion, supply 2–12 poses in `camera.path`. Each pose has `at`, `zoom`, `focus`, `yaw`, `pitch` and `roll`. Use strictly increasing fractions from 0 to 1 and degrees for angles. The editor accepts timed poses through JSON. The renderer samples an absolute clock for deterministic scrubbing. Each shot uses the same seed, and match cuts start at the previous camera pose. Reduced motion holds the camera and removes moving transitions.

![Eight exported frames from a droplet through a crystal reef and a ringed planet back to the droplet](assets/cinematic-direction.jpg)

#### Directed templates

![Twelve exported shots from A Universe in a Drop](assets/cinematic-worlds.jpg)

Select a starting cut in **Cinematic Edits**. **Vary details** changes the repeatable art seed while keeping the timing and motion. **Reset seed** restores the original detail. Change individual subjects and camera moves in **Scenes**. These are editable Storyboard v1 sources.

| Storyboard                                                                           | Camera and cut to try                                                     |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| [From Dew to Orbit](../examples/series/storyboards/from-dew-to-orbit.json)           | Dive from a forest droplet to an underwater crystal and orbit a planet.   |
| [Cosmic Odyssey](../examples/series/storyboards/cosmic-odyssey.json)                 | Follow three timed poses with a changing speed on the last shot.          |
| [Rise of Empires](../examples/series/storyboards/rise-of-empires.json)               | Crane over a temple and match the columns from daylight into night.       |
| [Machine Symphony](../examples/series/storyboards/machine-symphony.json)             | Follow a rotor into a two-beat portal at 144 BPM.                         |
| [Nature Unleashed](../examples/series/storyboards/nature-unleashed.json)             | Match a drop to a bloom and change the light.                             |
| [Future Shock](../examples/series/storyboards/future-shock.json)                     | Track a neon skyline and accelerate through a portal.                     |
| [Impossible Transitions](../examples/series/storyboards/impossible-transitions.json) | Match a sphere, a planet, a turbine and a flower using the previous lens. |
| [Scale of Everything](../examples/series/storyboards/scale-of-everything.json)       | Use successive pullbacks from an atom to a planet.                        |
| [A Universe in a Drop](../examples/series/storyboards/universe-in-a-drop.json)       | Inspect all nine subjects across 12 shots in 18 seconds.                  |

**Local music and media**

1. Save a directed edit, open **Scenes → Soundtrack** and import a WAV, MP3, OGG or FLAC recording (1–180 seconds, up to 25 MiB). Review the proposed BPM and first downbeat in seconds. If detection is uncertain, enter them by ear. **Apply beat grid** and save.
2. The local recording replaces the generated music, including risers. Effects have their own mute. Studio starts at the reviewed beat and repeats whole beats if needed. It adjusts shot lengths without stretching the recording. Reimport a missing or changed file before playback.
3. Under **Shot media**, import a still or muted clip, confirm the file and choose its position and fit. In JSON the optional `staging.mediaSlot` uses the 720 × 1280 stage. Non-strict missing media uses the specified bundled fallback. Strict slots require the file.
4. Over MCP, save first, then call `add_series_media` on that episode. Use the returned WAV `src` and reviewed offset in `pack.cinematic.soundtrack` as `file` and `downbeat`. Set `pack.cinematic.bpm` and call `create_series_episode` with the same id and revision for a dry run before saving. Do not put an absolute path in a storyboard.

**Original vinyl pilot**

1. Open **Cinematic Edits** in Create or Series. Choose **Vinyl to Saturn**, **Aurora Pressing** or **Red Shift**. These are three cuts of the same artwork.
2. Select **Play edit** or drag the playhead. The first preview is silent. Check the tunnel, the planet and the matched return. Change **Camera intensity**, **Tempo** or **Palette**. Reduced motion starts the camera locked.
3. Enter an edit title and choose **Create editable copy**. When **Score ready** appears, press **Play** to hear the locally produced music and effects.
4. Open **Scenes**. Try 120 BPM with the Aurora palette. Save and reload. Confirm the duration is eight seconds and the planet arrives around four seconds. The vinyl controls apply to a single cinematic scene without narration. The regular JSON, audio and layer controls remain available.
5. In **Render**, choose **Draft**, keep the 9:16 frame and select **Render video**. Review the MP4 at the beginning, reveal and return before choosing your final quality.

Start with the [compact Storyboard v1 example](../examples/series/storyboards/vinyl-to-saturn.json) or one of its colour variations in the gallery. Use one 9:16 scene with voice disabled. The required narration field describes the action for the editor. It stays silent. Set `pack.cinematic.bpm` to 60–180 to retime the cut, riser, bass and effects together. Try 120 BPM for an eight-second version. Set `music` to `none` and `sfx` to `off` independently. See [MCP steps](MCP.md#cinematic-edits-over-stdio).

[Vinyl to Saturn](../examples/series/vinyl-to-saturn.json) is a 16-beat portrait loop. A record spins, the camera dives into its centre, the rings of Saturn appear on beat nine and the label returns on beat fifteen. The drawing uses a local seeded star field. The generated soundtrack fades at the end.

![Twelve exported frames from the opening record through the tunnel to Saturn and back](assets/cinematic-edits.jpg)

To check the full cut with music and effects, run the following from the repository root.

```sh
npm run series:render -- examples/series/vinyl-to-saturn.json --quality draft -o vinyl-to-saturn.mp4
```

In the expanded episode the `cinematic` element has a `palette` of `solar`, `aurora` or `noir`. Set `motion` from 0 (locked camera) to 1 (full travel). The record itself still rotates with the camera locked. Keep the scene's zero fades, no speech and early entrance so the artwork fills the first frame.

## Format packs

A format pack gives you a recipe and an editable example. Open
**New → From a format** and check the table below for supported frames
and forms. For Geo Stories over MCP, pass the pack ID to
[`series-recipes`](MCP.md#geo-stories-over-stdio).
A pack's element files (`chat.js`, ...) load only in episodes that use
them, so other projects build exactly as before. When the example has a cast,
the planner writes every line for a cast member (`who`) and keeps the cast, the
frame, the captions and the backdrops of the example.

In Studio, filter **From a format** by topic, frame and local assets. The MCP
tool `list_series_formats` accepts the same filters (`topic`, `aspect`,
`assets`). Pass `format` for an explicit selection and `schema: true` for its
schema and sample JSON. Each match includes its version, reasons, required
fields and optional features. An explicit incompatible frame returns a conflict.

### Catalog authoring options

Each format opens an editable example. The table lists supported frames and the quickest route to a new episode. Studio and MCP use the same format registry.

| Format              | Frames          | Forms built from fields |
| ------------------- | --------------- | ----------------------- |
| explainer           | 16:9            | Outline planner         |
| recipe-explainer    | 16:9, 9:16, 1:1 | Outline planner         |
| teaser              | 16:9            | Outline planner         |
| stickman-skit       | 16:9, 9:16, 1:1 | Outline planner         |
| chat-story          | 9:16, 16:9, 1:1 | chat                    |
| story-narration     | 9:16, 16:9, 1:1 | Outline planner         |
| quiz                | 9:16, 16:9, 1:1 | quiz                    |
| top-n               | 9:16, 16:9, 1:1 | countdown, fact         |
| data-race           | 16:9, 9:16, 1:1 | Outline planner         |
| iceberg             | 16:9, 9:16, 1:1 | Outline planner         |
| whiteboard          | 16:9, 9:16, 1:1 | Outline planner         |
| documentary         | 16:9, 9:16, 1:1 | Outline planner         |
| calm                | 9:16, 16:9, 1:1 | Outline planner         |
| versus              | 16:9, 9:16, 1:1 | Outline planner         |
| before-after        | 9:16, 16:9, 1:1 | Outline planner         |
| myth-fact           | 9:16, 16:9, 1:1 | Outline planner         |
| pov                 | 9:16, 16:9, 1:1 | Outline planner         |
| building-blocks     | 16:9            | Edit an example         |
| home-sitcom         | 9:16, 1:1, 16:9 | Edit an example         |
| shop-gag            | 9:16, 1:1, 16:9 | Edit an example         |
| classroom-ensemble  | 9:16, 1:1, 16:9 | Edit an example         |
| everyday-comic      | 9:16, 1:1, 16:9 | Edit an example         |
| concept-notebook    | 9:16, 1:1, 16:9 | Edit an example         |
| scale-lab           | 9:16, 1:1, 16:9 | Edit an example         |
| case-files          | 9:16, 1:1, 16:9 | Edit an example         |
| history-archive     | 9:16, 1:1, 16:9 | Edit an example         |
| biography-portrait  | 9:16, 1:1, 16:9 | Edit an example         |
| geo-stories         | 9:16, 1:1, 16:9 | Edit an example         |
| geo-change          | 9:16, 1:1, 16:9 | Edit an example         |
| cinematic-edits     | 9:16            | Edit an example         |
| geography-fieldbook | 9:16, 1:1, 16:9 | Edit an example         |
| question-led-essay  | 9:16, 1:1, 16:9 | Edit an example         |
| count-and-find      | 9:16, 1:1, 16:9 | Edit an example         |
| shapes-and-colours  | 9:16, 1:1, 16:9 | Edit an example         |
| animal-friendship   | 9:16, 1:1, 16:9 | Edit an example         |

### Chat story

A story told as a text conversation, one message per line, each person in
their own voice (`cast`). `chat-story-demo` is a 9:16 example.

```json
{
  "type": "recipe",
  "recipe": "chat",
  "theme": "imessage",
  "twist": { "at": { "line": 2, "word": "Happy" }, "text": "SURPRISE!" }
}
```

- **Messages** come from the scene's lines: each line becomes a message from
  its speaker, on the beat it is spoken. Give `messages` (`from`, `text`,
  `image` { `icon`, `label` }, `at`) to add a picture or a message nobody says.
- **Sides.** `me` is the phone's owner, on the right. Without it, the cast's
  first member is `me` whenever they write in the scene, so the sides stay put
  from scene to scene.
- **Themes.** `theme` is `imessage`, `whatsapp` (ticks that turn blue when read)
  or `discord` (names in colour); `dark` switches to dark mode. `frame` is
  `phone` (the default in 16:9) or `full` (the default in 9:16 and 1:1).
- **Motion.** The other side types first (dots, and "typing…" in the header),
  messages pop in and push the list up, "Delivered" turns to "Read" when the
  other side answers, and `twist` slams a card over the chat with a flash and a
  shake. `name` sets the chat's name (default: the other speaker), `group`
  shows names over messages (on by default with three or more people), and
  `title` adds a heading beside or above the chat.

The `messenger` element is the same chat with a box of your own (`x`, `y`,
`w`, `h`, text `size`) for explainer scenes; scene s85 of
`glimpse-elements-demo-2` shows a WhatsApp-like group and a Discord-like
channel. Chat scenes usually turn captions off (`episode.noCaps`), since the
messages are the words.

### Story narration

One voice reads a story post while its words light up, over a generated loop.
`story-demo` is a 9:16 example.

```json
{
  "type": "recipe",
  "recipe": "story",
  "community": "c/OfficeTales",
  "author": "u/quiet_dev",
  "votes": 18400,
  "title": "Who broke the build?",
  "source": "written for this demo",
  "credit": "Reel Studio"
}
```

- **The body** is the scene's lines: each word lights up as it is spoken, read
  words stay bright, and a long body scrolls to keep the current word in view
  (a short one grows to fill the card). Give `body` to show text other than the
  narration; its words then light up evenly over the lines. `highlight: false`
  on the `post` element turns the marking off.
- **The card** shows the community, the author, how long ago (`ago`), `votes`
  and the comment count; `theme` is light or dark. `comments` (`author`,
  `text`, `votes`, `at`) slide in over its lower part, by default during the
  scene's last line. `source` and `credit` are printed in its footer, so the
  story's origin is on screen.
- **The background** is the scene's set, `satisfying`, whose `kind` is
  `marbles` (marbles rolling down ramps), `runner` (a figure leaping across
  rooftops) or `slime` (glossy blobs flowing and merging). They are
  generated, so they need no footage and look the same on every render. Or give
  the recipe a `clip` from the episode's media: it plays beside the post in
  16:9 and under it in 9:16 and 1:1.

The `post` element is the same card in a box of your own; scene s86 of
`glimpse-elements-demo-2` shows one over the slime loop.

### Quiz and challenge

One question per scene: the options arrive one by one, a ring counts down, and
the answer is revealed. `quiz-demo` is a 9:16 example with every variant.

```json
{
  "type": "recipe",
  "recipe": "quiz",
  "question": "Which planet has the shortest day?",
  "options": [{ "text": "Mercury" }, { "text": "Jupiter" }, { "text": "Mars" }],
  "answer": 1,
  "score": { "n": 1, "of": 3 }
}
```

- **Timing.** The countdown (`seconds`, default 5) starts once the options are
  in; the reveal comes on the scene's last line (or `revealAt`), so say the
  answer there. If that line comes sooner, the ring runs faster to meet it.
- **The reveal** turns the `answer` green with a tick and fades the others with
  a cross. `score` (`n` of `of`) shows a running score that ticks up on the
  reveal (`right: false` keeps it).
- **Variants.** `choice` (default, 2 to 4 options), `tf` (True and False, no
  options needed), `emoji` (the `emoji` to guess, shown large) and `wyr` (would
  you rather: each option fills to its `share` and shows the percentage).
  `hard: true` adds an "ONLY 1% GET THIS" banner; `kicker` a label of your own.
- **The end.** `comment` puts a call-to-action badge ("Comment your score") at
  the end of the last line, or at `commentAt`.

The `quiz` element is the same in a box of your own (`w`, `size`, `columns`);
scene s87 of `glimpse-elements-demo-2` shows one.

### Top-N countdown and facts

A countdown gives each place its own scene; a fact short is one scene.
`topn-demo` (9:16) counts down three places and ends on a fact.

```json
{
  "type": "recipe",
  "recipe": "countdown",
  "n": 2,
  "of": 3,
  "title": "Cheetah",
  "text": "The fastest runner on land.",
  "icon": "rocket",
  "past": ["Pronghorn"]
}
```

- **`countdown`**: place `n` of `of`. Its rank badge slams in on the first
  line, the `title` rises, the `text` follows on the second line (or `textAt`)
  and an `icon` floats beside it. The ladder shows every place: those named in
  `past` (from the highest number up) are ticked, this one glows. Number one
  (or `final: true`) is the big final: a gold badge, turning rays and confetti.
  `ladder: false` hides the ladder.
- **`fact`**: a "DID YOU KNOW?" label (`kicker` to change it), an `icon`, the
  `fact` in large type, its `source` under it, and the replay `hook` as a
  call-to-action badge at the end of the last line (or `hookAt`). Write the
  hook as the last line too ("Watch again and count the hearts").

The `rank` element is a countdown place in a box of your own; scene s88 of
`glimpse-elements-demo-2` shows number one of five.

### Data race

A bar chart race (or a map race) from a table. `race-demo` (16:9) has one of
each, with demo data.

```json
{
  "type": "recipe",
  "recipe": "race",
  "title": "Cups sold a month (demo data)",
  "csv": "entity,period,value
Bean There,Jan,420
Brew Lab,Jan,200
Bean There,Feb,520
Brew Lab,Feb,330",
  "commentary": [{ "period": "Feb", "text": "Brew Lab opens a window counter" }]
}
```

- **The data** is `rows` (`entity`, `period`, `value`) or `csv` with the header
  `entity,period,value`. Periods play in the order they first appear; a missing
  value carries the last one on.
- **Timing.** The periods pass from the scene's start to the end of its last
  line (or `until`), resting a moment on each. Values grow smoothly in between
  and the bars glide past each other.
- **Bars** (default): the `top` (default 8) with names, value labels
  (`prefix`, `suffix`, `decimals`) and a flag (an emoji) or an icon per entity
  from `entities` (`name`, `color`, `icon`, `flag`). A big counter shows the
  period and `commentary` (`period`, `text`) shows a line from that period on.
- **Map** (`style: "map"`): a dotted world map where the land around each
  entity's point (`lon`, `lat` in `entities`) takes its colour and brightens as
  its value grows, beside a leaderboard (under it in tall frames). The regions
  are drawn around the points, not along borders.

Use real figures only with their source named; mark invented ones as demo data.
The `race` element is the same chart in a box of your own; scene s89 of
`glimpse-elements-demo-2` shows four bars.

### Iceberg explainer

A topic as an iceberg, from the surface to the abyss. `iceberg-demo` (16:9)
has five tiers.

```json
{
  "type": "recipe",
  "recipe": "iceberg",
  "title": "The iceberg of loading a page",
  "tiers": [
    {
      "name": "The page appears",
      "depth": "SURFACE",
      "items": ["Address bar", "Tabs"]
    },
    {
      "name": "Undersea cables",
      "depth": "THE ABYSS",
      "items": ["Light in glass"]
    }
  ]
}
```

- **Tiers** (2 to 5, surface first) each have a `name`, a `depth` label and up
  to four `items`. Tier k is revealed on line k (or its `at`), so write one
  line per tier.
- **The art** is the Glimpse iceberg (the `iceberg` element with its water
  line); the tiers are spread over its five depth lines.
- **In 16:9** the depth labels sit at the left end of each line and the names
  and items at the right; as the deeper tiers arrive, the whole view sinks so
  the newest tier stays above the captions. **In 9:16 and 1:1** the whole berg
  shows at the top and the current tier is written large under it, one at a
  time.

Use a plain set (night, dark, blueprint): the berg draws its own water.

### Whiteboard explainer

A process drawn by hand: a marker writes the title and underlines it, then per
step draws an arrow from the step before, traces the step's icon and writes its
label; at the end it circles the key step. `whiteboard-demo` (16:9) has five
steps.

```json
{
  "type": "recipe",
  "recipe": "whiteboard",
  "title": "How a message travels",
  "steps": [
    { "text": "You hit send", "icon": "iphone" },
    { "text": "The cell tower", "icon": "globe" },
    { "text": "Locked all the way", "icon": "lock" }
  ],
  "circle": 2
}
```

- **Steps** (2 to 6) each have a short `text` and an optional `icon` (any
  icon name; without one the label is written larger). Step k is drawn on line
  k (or its `at`); `color` picks its marker (black, blue, red, green, orange,
  purple), otherwise they take turns. `circle` rings one step at the end of the
  last line (or at `circleAt`); `hand: false` leaves out the drawing hand.
- **Layout**: one row in 16:9 (two rows from five steps), a column in 9:16 (two
  from five) and a grid in 1:1; rows snake, so the arrow to a new row is a
  U-turn beside both steps.
- **The `whiteboard` set** is a white board in a thin aluminium frame with
  faint ghosts of erased marker (`paper` works too). Put
  `"captions": { "box": true }` on the episode so captions read on it.
- **The `sketch` element** is what the recipe draws with, for free drawings:
  `items` to `draw` (`text`, `icon`, `arrow` to `to`, `circle` or `box` of
  `w` x `h`, `underline` of `w`, `check`, `cross`), each centred on its x, y in
  the element's box. An item starts on its `at` but never before the one before
  it ends, and takes `dur` seconds (by default from its length). Scene s01 of
  `glimpse-elements-demo-3` shows each kind.

### Documentary and history

History told like a documentary, on the warm dark `archive` set.
`docu-demo` (16:9) has a map scene, a photo scene and a timeline.

```json
{
  "type": "recipe",
  "recipe": "dateline",
  "date": "20 DECEMBER 1990",
  "place": "The first web page",
  "note": "Served from one desk at CERN",
  "photo": "media/archive-desk.jpg",
  "card": "card"
}
```

- **`dateline`** types the `date` out letter by letter, then shows the `place`
  and a `note` under it, over a `photo` (it drifts with a slow Ken Burns `move`,
  default zoom in, toward `focus`) or a `map` (`lon`, `lat`, `zoom`, `label`: the
  camera flies from the whole world to it and drops a pin). The film look covers
  the scene: grain, dust, a scratch now and then, a flicker and a vignette, with
  a `tone` of sepia (default on a photo), bw or none. `card: "card"` pins the
  date on the picture like a museum label; the default is a lower third on a soft
  shade. A `title` goes at the top.
- **`chronicle`** is a timeline spine: 2 to 10 `events` (`date`, `text`), one per
  line (or `at`). The newest sits in view, the one before is dimmed, older ones
  slide out; it runs across a wide frame and down a 9:16 one. `film: false`
  leaves out the grain.
- **The elements** are usable alone: `archival` (the film overlay over its
  box: `tone`, `grain`, `vignette`, `scratches`, `flicker`; put it after the
  picture), `dateline` (`date`, `place`, `note`, `style` lower or card, `size`,
  `rate`), `atlas` (`stops` with `lon`, `lat`, `zoom`, `label`, `at`, `dur`; a
  dashed `route` between them; `style` archive or night) and `chronicle`. Scenes
  s02 and s03 of `glimpse-elements-demo-3` show them.

The map's land is drawn from a few dozen ellipses: it reads as an old map at a
continent or country scale, not a street map. Use real dates and places, with
the source in a line or the note.

### Motivation and calm

A quote that surfaces slowly over a gentle loop, read by a soft voice or left to
the music. `calm-demo` (9:16) has a spoken verse, a music-only breathing scene
and two quiet held scenes.

```json
{
  "id": "s02",
  "hold": 24,
  "lines": [],
  "compose": {
    "set": { "type": "calm", "kind": "rain" },
    "elements": [
      {
        "type": "recipe",
        "recipe": "verse",
        "text": "Let the rain do the busy work for a while.",
        "breathe": true
      }
    ]
  }
}
```

- **`verse`** (recipe and element) brings the quote in word by word, each word
  sharpening out of a blur, then the attribution (`by`); a `kicker` sits above.
  Without `text` the quote is the scene's spoken lines and each word arrives as it
  is said; with `text` the words spread evenly (`pace` seconds a word). `font`:
  serif (default), sans or hand. The recipe sizes it to fit and centres it.
- **`breathe`** is a breathing guide: a soft circle grows while you breathe in
  (`inhale`, default 4 s), rests (`hold`), shrinks while you breathe out
  (`exhale`, default 6 s), with the words under it; `cycles` stops it. The
  recipe's `breathe: true` puts one under the quote.
- **The `calm` set** loops slowly for as long as the scene lasts: `kind` aurora
  (drifting colour bands and faint stars), rain (falling streaks over soft
  bokeh), stars (a turning sky with a shooting star now and then) or waves
  (swells under a low sun).
- **A long calm video** uses scenes with no lines and a `hold` (seconds, up to an
  hour): the music plays, the set moves and the verse shows its `text`. Put the
  scenes in `noCaps` when the verse already shows the words. Scene s04 of
  `glimpse-elements-demo-3` shows a verse and a breathing guide.

### Versus, before and after, myth or fact, POV

Four quick formats on the scene recipes, each with its own example and prompt:
`versus-demo` (16:9), `before-after-demo`, `myth-fact-demo` and `pov-demo`
(9:16). The first three use the `versus`, `before-after` and `myth-fact`
recipes (see Scene recipes); in 9:16 keep a versus side to two points.

```json
{
  "type": "recipe",
  "recipe": "pov",
  "pov": "you push to main at 5 pm on a Friday",
  "beats": [
    { "text": "Tests pass", "emoji": "✅" },
    { "text": "Phone buzzes", "emoji": "📳" }
  ],
  "twist": { "text": "On call: you" }
}
```

- **`pov`** puts a POV tag and the situation at the top, then shows 1 to 5
  `beats` one at a time (a big `emoji` and a short line), each leaving when the
  next comes in, on the lines in order (or their `at`). A `twist` is slammed in on
  its own line after the beats (or at the end of the last line when there is
  none).

## Stickman 2.0

[See eight exported frames from the rooftop demo](assets/stickman-rooftop-frames.jpg) to compare the opening shot, reaction close-ups and timed prop reveals.

Try [The resignation email](../examples/series/stickman-2/rooftop.json) under **Stickman · rooftop**. Open **Direction and poses** and select **Direct shots and pauses across the conversation** (`pack.directShots`). **Preview compilation** shows why the camera changes. MCP returns the same `storyChoices` from `create_series_episode` with `dryRun: true`. Fetch the starter with `list_options({"workflow":"series","format":"stickman-skit","example":"stick-rooftop"})`.

Use one spoken beat per scene. The local editor starts with both characters, cuts closer for questions and holds on reactions. It returns to the pair at chapter boundaries and after extended close-ups. Dialogue with several lines keeps a shared frame. Pauses use scene lead and tail, so the spoken text stays intact. The editor supports one or two bundled actors. Locked, silent, custom rig, continuity, promo and manually directed beats keep their staging. Set `staging.stick.auto` to false to skip automatic staging per scene. Older boards keep the original timing unless you enable this option.

- For an object reveal, choose a story or enable `pack.autoStories`. The editor times the effect to the matching phrase or a fallback word. The renderer uses word timings when available and otherwise estimates position within the line. Check the voiced preview.
- For `windfall`, `payday` or `cloud-bill`, use a short currency amount such as `$1` or `$2,000` as the entire headline to animate the amount with a sound cue. Verify that the number agrees with the narration. The editor uses the supplied amount verbatim.
- A headline containing “phone call”, “voicemail”, “calling back” or “dialing” hands the speaker a phone across consecutive solo lines. A speaker change, a new story, manual direction or a chapter break clears it. These cues use English.

Open the Series storyboard editor and choose **Stickman · notebook**. Expand **Stickman 2.0 · Direction and poses**. Pick Bob, scrub the time slider and drag a wrist or adjust a joint angle. Editing between keys inserts a pose. The previous pose appears in grey. Choose smooth, linear or hold to control the interval to the next key. Select a key by time to change or remove it. The editor uses a neutral skeleton. Use **Preview compilation**, then preview the episode to check the selected character, sound and crop.

[See the eight looks and a reaction close-up](assets/stickman-2-frames.jpg) from one synthetic draft. This contact sheet uses a shared comic caption track. The [individual starters](../examples/series/stickman-2) also set caption treatments. Choose minimal ink, notebook, noir, cartoon, whiteboard, retro TV, neon, paper cutout or rooftop with `pack.stickLook`. Explicit cast colors and styles, scene sets and manual composition take precedence.

For MCP, start with `list_options({"workflow":"series","format":"stickman-skit","example":"stick-notebook"})`. Use the returned `storyboard` in `create_series_episode({storyboard,dryRun:true})`. Use `list_options({field:"staging.stick"})` to inspect all 40 stories, tracks and camera options. Use `pack.autoStories` to match English phrases locally. Longer phrases win and the seed resolves ties. `storyChoices` explains selections and misses. An explicit story wins. Automatic choices skip locks, other acting instructions, mapped artwork, handoffs and manual shots. Set `staging.stick.auto` to false to opt out on one scene.

For example, put this under `staging.stick` in a scene featuring Ana.

```json
{
  "actor": "ana",
  "story": "deadline",
  "camera": "follow",
  "tracks": [
    {
      "actor": "ana",
      "gait": "careful",
      "walk": { "at": 0.3, "x": 860, "duration": 1 },
      "reach": { "at": 1.4, "target": [950, 580], "duration": 1 }
    }
  ]
}
```

Times are local seconds. Positions use the 1920 × 1080 stage before reframing. A track can have one walk, one reach and up to 48 pose keys in increasing time order. Keys use degrees. The front and back arms, elbows, hips and knees use F and B suffixes. The walk controls leg placement, and the reach pins the front hand within arm length. Other keyed joints override speaking gestures. Try the brisk and bounce gaits too. Choose follow, shoulder, close, object or hold for the camera. Set `focus` to an object position or use the first prop. Specify `cut` as cut, whip or zoom-through on the incoming scene. Manual camera direction wins. Reduced motion suppresses the new tracks and moving shots.

**Animation review** and `animationReview` show potential obstructions, unreachable targets, keys outside the draft, poor leg support, static shots, repeated framing, prop ownership and caption conflicts. Brief MCP responses return up to eight findings and the total. These are estimates from the authored poses, paths and draft timings. Review the rendered shot before changing an intentional gag. Saved episode production review also supports overrides. Run `node scripts/series-fixture-studio.mjs verify-stickman.mjs` for the local Studio and scoped MCP comparison.

## Physics and reactions

In the Series storyboard editor choose **Stickman · cartoon · One tiny push**. Open **Physics and reactions**, choose a scene, then change the preset or release time. Set **Off** to remove physics. Pick **Preview compilation** to check the result. Locked scenes stay read-only. For a portrait video without characters, paste [Same drop, different bounce](../examples/series/storyboards/physics-explainer.json) into the editor.

For MCP use `list_options({"workflow":"series","format":"stickman-skit","example":"stick-physics"})` to load [the four-scene example](../examples/series/stickman-2/physics.json). Or add this field inside a scene’s `staging` object in a `stickman-skit` storyboard.

```json
{
  "physics": {
    "preset": "dominoes",
    "at": 0.55,
    "reaction": "duck"
  }
}
```

- Choose `bounce`, `dominoes`, `strike` (two towers) or `pendulum`. The same presets work in `recipe-explainer` with a headline and narration. Use a separate scene for other diagrams or manual layouts.
- `at` is the release time in scene seconds (0–30, default 0). Leave enough time for the impact before the cut. `gravity` ranges from 0.4 to 2 (default 1). `bounce` controls the ball’s restitution from 0 to 0.9 (default 0.76 for a drop and 0.35 otherwise).
- In Stickman, set `reaction` to `jump`, `duck` or `fall` to animate the first speaker on the first impact. Set `actor` to another onstage ID to change who responds. The default is `none`. Walks and manual pose tracks take priority. Use a wide shot so the action stays in frame.
- Matter.js simulates the objects locally for five seconds at 60 steps per second. Preview and export sample the same motion by scene time, then hold the last pose. Reduced motion holds the opening arrangement and skips the impact reaction. Characters use directed poses. They do not act as collision bodies.

### Illustrated worlds

For illustrated dialogue and café stories, `"music": "auto"` adds a quiet local backing track across camera cuts when no score or mood is set. A dance routine keeps its own beat. Choose `"music": "none"` for voices and effects alone.

In **Series → New episode → Compact storyboard JSON**, choose an **Illustrated world**
starter. In **Direct a shot**, select a scene and set the bystander's
**On impact** menu to **Fall (ragdoll)**. The JSON below the controls
also lets you design a cast, change the timing and build your own physics setup.
Preview compilation, save the episode, then preview each scene.

| Starter                                                              | What to change                                                                                                                                        |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| [The Shortcut](../examples/series/storyboards/the-shortcut.json)     | Follow a courier across six locations. Change the starting positions of the pedestrians at the station to see how far a collision spreads.            |
| [One Small Push](../examples/series/storyboards/one-small-push.json) | Swing a wheel into crates, then try two linked weights and a fixed ramp. Change when Sol starts walking to see whether the falling crate reaches him. |

For MCP, use `list_options({"workflow":"series","format":"stickman-skit","example":"the-shortcut"})`
or choose `one-small-push`. Use `list_options({"field":"staging.world"})`
for the shot schema. Pass the edited `storyboard` to `create_series_episode`
with `dryRun: true` before saving. The CLI accepts the same file.

```sh
node --import tsx scripts/series-render.ts examples/series/storyboards/the-shortcut.json -o out/the-shortcut.mp4
```

#### Dance and cinematic action

**Try a starter without typing JSON**

1. In **Series → New episode → Compact storyboard JSON**, choose **Dance & action · One More Turn** or **Dance & action · The Last White Kurta**. Each has a silent version and a **Voiced** version with local Kokoro cast dialogue, music and effects. Both versions use the same continuous scene.
2. Open **Illustrated world · Direct a shot**. Drag **Routine beat** or select a move. The strip shows elapsed time, hold, camera, contacts and each actor's steps. L and R mark the moving foot. A dot means both stay planted. Glides and kneels have separate labels. **Move sequence** lets you reorder steps, choose beats and override individual parts.
3. Choose **Location**, **Extras** and **Crowd action**. In **Camera cuts** choose **Cut at playhead** on an unused beat. Under **Effect contacts**, choose **Add effect at playhead** and set the source, target and flight time.
4. Select **Preview compilation** to inspect timing, then **Save episode**. Use the saved episode's **Storyboard** tab to attach music or edit the same controls. The strip inspects the plan. Use the saved scene preview to judge the artwork and movement.

**Remix an example**

- [One More Turn](../examples/series/storyboards/one-more-turn.json) uses the illustrated world rig in 16:9. Iza leads, Teo follows and Gus copies the turn. At 160 BPM, eight eight-count phrases last exactly 24 seconds. The cross-body lead starts at 9 seconds, the hand insert at 12 and the supported dip at 21. Try swapping Iza and Teo, changing **BPM** to 128 for 30 seconds and setting **Frame** to 9:16.
- [The Last White Kurta](../examples/series/storyboards/the-last-white-kurta.json) uses full-body Storytime with a single full-height view of the market in 9:16. Dev shields himself from Rina and Om. Tuli offers the first colour. At 120 BPM the umbrella starts at 10 seconds, the first shirt mark on Dev at 22.5 and the drenching at 24. Try swapping Rina and Om, setting 144 BPM for a 25-second grid and choosing 16:9. Storytime drawing times are in seconds. To keep expressions aligned, multiply the nonzero `storytime.keys[].at` times by 120/144 in order from the earliest. Otherwise a late drawing can extend the ending.

Use **Cast and starting marks → Perform …’s part** to exchange roles in this
scene, including positions, focus, part overrides, shots and effect targets.
Names, appearance sheets and voice identities belong to the episode. A spoken
scene keeps its speaker. For new characters, edit names, designs, heights and
costume colours. In JSON, keep the IDs when changing the art in `pack.cast`
and `pack.world.characters`. To exchange roles instead, swap the two ID
values everywhere inside `scenes[i].staging.world` together. Set root `format`
to reframe. In portrait, choose **9:16 phone layout** for an illustrated
world or **Phone layout and branding** for Storytime. **Fill the screen**
(`pack.world.portrait:"fill"`) uses a single view with extended scenery.
**Detail and overview** (`"split"`, the default) keeps a master view under
the detail panel. Square routines use the full square canvas. Use `wide`
to check the whole action and a targeted insert for a grip.

**A minimal Storyboard v1 file**

```json
{
  "version": 1,
  "format": "16:9",
  "title": "First steps",
  "voice": { "enabled": false },
  "music": "none",
  "sfx": "off",
  "pack": {
    "id": "stickman-skit",
    "version": 1,
    "stickLook": "cartoon",
    "world": { "environment": "park" },
    "cast": [
      { "id": "ana", "name": "Ana", "voiceId": "af_heart" },
      { "id": "bo", "name": "Bo", "voiceId": "am_michael" }
    ]
  },
  "scenes": [
    {
      "type": "statement",
      "headline": "First steps",
      "narration": "Meet in the park and trade places.",
      "staging": {
        "world": {
          "routine": {
            "style": "salsa",
            "lead": "ana",
            "partner": "bo",
            "bpm": 160
          }
        }
      }
    }
  ]
}
```

Silent scenes keep `headline` and `narration` as production notes. The preset
above uses ten eight-count moves, so it runs 30 seconds. The comedy starter
shortens and combines several moves to fit 24. Omit `partner` for a solo.
Omit `world.actors` to show the whole cast at automatic starting marks.

**An advanced routine**

Replace only `scenes[0].staging.world.routine` above with this object. It pins
the second phrase to 4.35 seconds, changes hands, inserts a half-beat rest and
uses a short visual slowdown. The trail ends on beat 11.

```json
{
  "style": "salsa",
  "lead": "ana",
  "partner": "bo",
  "bpm": 120,
  "offset": 0.3,
  "markers": [{ "at": 8, "seconds": 4.35 }],
  "moves": [
    { "step": "basic", "beats": 8, "hold": "closed" },
    { "step": "underarm", "beats": 4, "hold": "change" },
    { "step": "rest", "beats": 0.5 },
    { "step": "dip", "beats": 2, "hold": "support" },
    { "step": "finish", "beats": 1.5 }
  ],
  "camera": [
    { "at": 0, "shot": "wide" },
    { "at": 8, "shot": "hands" },
    { "at": 10, "shot": "two-shot", "time": "slow", "beats": 2 }
  ],
  "effects": [{ "at": 11, "kind": "trail", "from": "bo", "color": "#ffd458" }]
}
```

Use the complete [Storyboard schema](../schemas/storyboard.v1.json) or
[discover the fields and examples over MCP](MCP.md#dance-and-action-over-mcp).
The editor, CLI and MCP use the same compiler. Check its field paths for
conflicts that depend on other parts of the story.

**Steps, contact and staging**

| Preset      | Movement                                                                                                                                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `salsa`     | On-one basic with opposite forward and back steps for lead and follower. Steps on 1–2–3 and 5–6–7, settles on 4 and 8. Side steps, open break, cross-body lead, underarm and double turns, recovery, dip and finish. |
| `bachata`   | Side travel, fourth-count taps and hip accents with an asymmetric arm frame.                                                                                                                                         |
| `bollywood` | Alternating foot lifts, head and torso accents, one high and one low arm.                                                                                                                                            |
| `bhangra`   | High knee lifts, bouncing shoulders and raised hands.                                                                                                                                                                |
| `hip-hop`   | Low stance, alternating lifts, bent arm hits, slide and block.                                                                                                                                                       |
| `freestyle` | Offbeat leans, sweeping arms, spin and cheer.                                                                                                                                                                        |
| `action`    | Anticipate, dodge, slide, spin, block, impact, recover and finish. Add `throw`, `umbrella`, `offer`, `kneel`, `laugh` or `fall` as needed.                                                                           |

Selecting **Dance or action preset** replaces the move list. Existing cuts
and contacts stay on their original beats. Remove or move any that now lie
outside the routine. Choose **Off · Manual direction** to return to separate
actor actions. An existing `action: "dance"` without a routine keeps its
original animation.

- Use `formation` of `solo`, `pair`, `line`, `mirror` or `circle`. Group `stagger` delays entrances in beats, keeping the pair together. Clear explicit starting marks to let a formation place the cast. Other actors watch a solo or pair unless given a part.
- For a simultaneous action add `"parts":[{"actor":"bo","step":"throw","hand":"left","to":1260}]` to a move. Hands are the actor's own. Use `world.actors[].x` for starting positions and `parts[].to` for destinations on the 1920-unit stage. Long travel adds passing steps. Keep travelling actors away from the stage edges.
- Choose `free`, `open`, `closed`, `change` or `support` for `hold`. Shared grips ease out beyond arm reach. Move the partners closer, clear starting marks or begin with `approach`. Handled props, independent walks and kicks need a separate scene.
- Use `spin` for one revolution and `double-turn` for two. A free turn in place plants one foot and sweeps the other around it. Give the actor a different `to` mark for a travelling turn. The hips start the rotation, the wrists follow and the eyes return to the front on each revolution. During a partnered turn, a hold keeps the reaching shoulder oriented toward the partner.
- Put fast moves next to each other to carry the pose through the transition. For example, `dodge` into `slide` keeps the knees bent and the arms up. Insert a `rest` to return to a neutral stance between moves.
- Use `world.crowd` for up to 36 extras, including up to nine floor marks in `ragdolls`. Keep `avoid` and `react` enabled for passing lanes and responses to impacts. Named actors can take their own reaction steps.
- Use `impact` for a standing recoil. Use `fall` to hand balance to Matter.js and `world.actors[].recover` for the delay after landing. Allow time to rise. Ordinary steps use planned foot contacts. A `slide` keeps both soles on the floor and brakes at the end mark. A `kneel` sets a foot forward before the rear knee lowers. Use `offer` on a nearby actor at the same time to bring the hands together. The existing `world.physics` controls set prop release, gravity and speed.
- The illustrated world rig and Storytime with `framing:"full"` and `prop:"none"` share the body plan. Storytime keeps its character sheets and facial keys. Set `staging.world.environment` for a location instead of the Storytime room. Portrait drawings, café characters, classic line figures and imported rigs keep their own controls.

**Timing and sound**

- The first count is `at:0`. `offset` is its time in scene seconds. Set `bpm` from 60 to 180 (default 120). Moves default to eight beats and accept quarter-beat increments from 0.25 to 64. Use `rest` to hold. `loops` repeats the moves 1–16 times. Camera, effect and marker positions count once over the entire grid. A longer speech track, drawing or duration hint can extend the final hold.
- Under **Timing markers**, scrub to a beat, choose **Pin playhead time** and edit its seconds. Both beat and time must increase. The clock interpolates between explicit anchors starting at `offset`, then resumes the stated BPM. To retime everything at a constant BPM, remove the markers. The pose, lens and effects are sampled from absolute time, so a cut inside the scene does not restart a move.
- Turn off **No narration** to hear the cast. The first line uses `narration` and `staging.speaker` (defaults to the lead). Follow with `staging.additionalLines` entries containing `speaker` and `text`. The voiced starters set `captions:"off"` to keep close-ups clear. Switch to `"auto"` for captions.
- In **Dialogue timing**, set a line's earliest beat or use **Use playhead**. Clear a field to let the speaker follow the previous line. In JSON, `routine.dialogueBeats: [1, null, 12]` cues narration on beat 1, lets the next line follow automatically and holds the third until beat 12. Cues use the music grid, including markers and offset, even during camera speed ramps. Keep beats increasing. Lead-in, speaker pauses and previous lines can delay a cue. Speech always finishes. The timing preview estimates word lengths until Kokoro generates the takes.
- **Music** (`music:"auto"`) creates a local score. Salsa adds syncopated bass and chords. Action softens to bells and pads during rests and kneels. **Sound effects** (`sfx:"auto"`) adds footfalls, hand changes and contact sounds. For complete silence, check **No narration** and turn off both audio layers. No recordings ship with these examples.
- On a saved silent episode, open **Storyboard → Illustrated world · Direct a shot → Soundtrack**. Import your own WAV, MP3, FLAC or OGG file (1–180 seconds, up to 25 MB). Studio estimates tempo and the first beat once on import. Check confidence and listen. Use **Half time**, **Double time**, **Use playhead** and **Seek to beat one** to correct it, then **Apply beat grid**. For an uncertain pulse use **Tap tempo** and enter that BPM in the track review, or set a known BPM by hand.
- The saved `pack.world.soundtrack` has the imported `file` and `downbeat` in source seconds. The episode mix trims to that point, waits for the opening routine's `offset` and loops complete beats at the first routine's BPM. It preserves the recording's speed and pitch. Markers adjust visual timing against that recording. Use one continuous opening routine for best alignment. Import the file into the same saved episode before referencing it by ID.

**Camera, effects and performance**

- Start with `wide`. Add `track`, `two-shot`, `feet`, `hands`, `reaction`, `push-in` or `whip` in increasing beat order. Choose `actor` for the subject and `shake` from 0 to 1. The feet insert follows the floor. The hands insert keeps the exchange and the performers’ faces in view. A two-shot pairs the chosen actor with the lead, or the lead with the next performer. Tracking shots account for an open umbrella. Routine framing reserves space for captions.
- Use `push-in` to move from the full stage to the lead or pair over `beats`. For a cutaway like Gus’s double take, follow a `whip` with a `reaction` on the same actor. The whip lands at the reaction’s close-up scale. On its own, a whip follows the full figure.
- Cue `time` can be `pause`, `slow` or `ramp`. The visual clock catches up by the end of `beats` (default two) or earlier at an explicit timing marker, effect contact, impact or fall. Finish the window by the next cut and before the grid ends. Speech, captions and audio keep their original clock.
- For `powder`, `jet`, `balloon`, `splash` or `trail`, `at` is the contact beat. Set `from` and optionally `hand`, `target`, `flight` in beats, `color` and `hit` (`shirt`, `hand`, `umbrella` or `miss`). The throwing arm winds up during `anticipate`, `rest` or `throw` before launch. A jet tracks the moving wrist. A trail with no target follows the chosen wrist through the move. For a visible pinch of colour, put the giver in `offer` through the powder launch. Use a `hands` cut on the giver to show both the offer and the mark on the recipient’s shirt.
- Align an umbrella hit with the umbrella move. To send the splash onward from the canopy, set its `from` to the umbrella holder, omit `hand` and set `at - flight` to the intercept beat. In The Last White Kurta the balloon hits on beat 26 and the splash reaches Om on 28 with a two-beat flight. Choose an explicit hand for an independent throw. Layer `back` or `front` overrides automatic depth. Projectiles and drops use calculated arcs and layered SVG, so occlusion is approximate.
- Use `stain:true` for clothing marks that survive camera cuts. In the receiving scene select **Keep stains from previous scene** (`routine.keepStains:true`). Up to 12 recent marks per cast ID carry across adjacent routine scenes, including a switch between the illustrated world and Storytime. Each new scene starts clean by default. A manual scene breaks the chain.
- `seed` makes repeated seeks reproducible. `quality:"full"` allows 24 particles per burst, `"light"` nine and `"off"` removes effects and stains while retaining poses and the umbrella. `pack.world.reduced:true` selects wide framing, suppresses spins, flying particles and directed falls, and simplifies steps.
- Each routine allows 64 moves, 512 beats, 180 seconds, 128 markers, 64 cuts and 96 effects. Directed falls are limited to eight cues including loops, each baked for up to eight seconds. Fewer simultaneous splashes, floor extras and falls reduce SVG and physics work. Audio analysis never runs in the frame loop.

#### Storytime cartoons

In **Series → New episode → Compact storyboard JSON**, choose **Storytime · Extra Foam**.
Open **Illustrated world · Direct a shot**. Pick _Two little ears_ and change
**Drawing** to the first peek. Try changing **Motion** from spring to hold.
The kitten now waits for the beat before it appears. Use **Preview compilation**,
save the episode and preview the scene.

![Frames from the local Extra Foam and Special Delivery exports](assets/storytime.jpg)

The [Extra Foam storyboard](../examples/series/storyboards/extra-foam.json) has
five cuts. Watch Kai stumble over the yarn as Mae investigates a purring mug.
In [Special Delivery](../examples/series/storyboards/special-delivery.json),
Mae passes Kai a parcel, then kicks a clock into a row of tiles.
Both storyboards target 15 seconds.
Both include local voice IDs, original vector art and synthesized sound cues.
After the normal local voice and renderer setup, neither starter needs an API key.
To export both from the repo root, run

```sh
node --import tsx scripts/series-render.ts examples/series/storyboards/extra-foam.json -o out/extra-foam.mp4
node --import tsx scripts/series-render.ts examples/series/storyboards/special-delivery.json -o out/special-delivery.mp4
```

For MCP, call `list_options({"workflow":"series","format":"stickman-skit","example":"extra-foam"})`
or use `special-delivery` or `they-need-the-box`. Ask for `list_options({"field":"staging.world"})`
to see the available controls. Send the edited storyboard to `create_series_episode`
with `dryRun: true` to check it.

**Direct a reaction and a punchline.** In [They Need the Box](../examples/series/storyboards/they-need-the-box.json),
Mae points out an $80 cat bed. Kai shows her the shipping box. Open **Direct a shot → Performance**
to change the kitchen counter, hand gesture, camera target or recording. Times are seconds
from the start of the shot. To render a phone version from the same JSON, run

```sh
npm run series:render -- examples/series/storyboards/they-need-the-box.json --aspect 9:16 -o out/box.mp4
```

![Frames from They Need the Box showing the gesture, close-up and end card](assets/they-need-the-box-frames.jpg)

Try these edits under `staging.world.storytime` to change the shots above.

- `"counter": {"item":"pet-bed","price":"$80"}` adds a pet bed in the kitchen. Omit the price for no tag or use `{"item":"clear"}` to clear the counter.
- `"present": {"at":0.2,"until":1.5,"side":"right"}` raises an open hand with `prop: "none"`. The side is relative to the drawing before mirroring.
- `"boxStyle":"shipping"` uses cardboard and tape with the existing box grip. The default is gift wrap.
- `"pushIn":{"at":2.49,"duration":0.35,"target":"animal","zoom":2.55}` moves the camera toward the kitten. Other targets are `face` and `prop`. Use medium, close, insert or reaction framing.
- `"meowAt":2.78` opens the kitten’s mouth and cues a local meow. A recorded shot supplies its own sound.
- `"outro":2.8` adds a 2.8-second end card after this shot, using the world credit.

**Phone layout and branding.** Set `pack.world.portrait` to `"fill"` for a single
vertical portrait or [full-body routine](#dance-and-cinematic-action). Manual
full-body scenes, sheets and replacement artwork keep the split overview. Omit
the setting for the original layout. Set `pack.world.credit` to
`{"name":"Your studio","link":"your.site/project"}` for an episode-wide watermark.
The optional **Logo** control embeds a transparent PNG up to 270 KB. The link
appears as text on the end card. Remove the credit and any `outro` fields to
export without branding.

**Recordings and lip sync.** The starter uses local `af_heart` and `am_fenrir`.
The selected voice determines delivery and timing. To preserve an exact performance,
choose a local audio file and click **Use recording** for each shot. Include its pauses
and any recorded effects. A recording takes precedence over the selected voice, so
remove it or replace it when changing the dialogue. Files stay inside the storyboard.
Only share JSON containing recordings and artwork you intend to distribute.

For a single spoken line per shot, `take.pcm` holds up to 30 seconds of base64
mono signed 16-bit little-endian PCM at 24 kHz, without a WAV header. The editor
converts audio locally. `take.start` and `take.end` mark the speech interval in the
recording. The rest of the clip plays with the mouth at rest. Optionally set
`take.mouth` to 24 shapes per second of speech, starting at `take.start`.
Use `a e i o u` for vowels, `m` or a space for closure and `f l s r j` for
consonants. Omit it to follow the recording’s volume. The local voice path uses
phonemes. A longer duration hint or later movement can extend a cut.
Use `--no-score` for recordings already mixed with effects. The Studio request
limit is 4 MiB. For large self-contained boards use the CLI.

**Keep the same character across shots.** In `pack.world.characters[]` set
`actor` to a cast ID and keep its full-body `design`. A `sheet` such as
`{"hair":"bob","outfit":"sweater","build":"slim","glasses":true}` sets the
Storytime appearance. Mix `bun`, `quiff`, `bob`, `coils`, `braids` or `beanie`
with `hoodie`, `sweater`, `overalls`, `varsity`, `raincoat` or `sailor`.
Clothing takes its color from the cast. Try `hairColor`,
`accent`, `freckles` and the character's `skin` for variations. Set **Framing**
to **sheet** to inspect six poses together, then switch back to a performance shot.
The sheet is shared, so edits apply to this character across the episode.

**Stage a group.** Set **Framing** to **full**. Add up to six people to
`pack.cast` and choose who appears with `staging.world.actors`. Omit that list
to show everyone. The speaker leads unless `focus` names someone else.
Direct the lead with `storytime.keys` and give each supporting actor independent
`acting` keys. In the editor, expand the performer’s **Acting and appearance**.
Use **Full-body direction** for movement and collisions. Switching to a portrait
with full-body directions prompts before removing them.

For example, use this as `staging.world` in a three-second shot with Mae and Kai.
The ball rolls toward Kai. The time of contact determines when he stumbles.

```json
{
  "focus": "mae",
  "storytime": {
    "set": "kitchen",
    "framing": "full",
    "prop": "mug",
    "hands": "left",
    "ballArt": "yarn",
    "keys": [{ "at": 0, "pose": "listen", "face": "curious" }]
  },
  "actors": [
    { "actor": "mae", "x": 440, "facing": "right" },
    {
      "actor": "kai",
      "x": 1630,
      "to": 1270,
      "action": "run",
      "duration": 1.6,
      "react": "stumble",
      "acting": [{ "at": 0, "pose": "rest", "face": "uneasy" }]
    }
  ],
  "physics": {
    "preset": "custom",
    "at": 0.2,
    "bodies": [
      {
        "id": "toy",
        "shape": "ball",
        "x": 855,
        "y": 775,
        "width": 92,
        "vx": 555
      }
    ]
  }
}
```

**Pick a grip.** For an illustrated `mug`, `box` or `pot`, `hands` defaults to
`both`. Fingers curl across the visible edges and the thumbs brace the back.
Choose `left` or `right` for a single hand with a visible thumb. These are the
actor's sides. When the actor faces you, their left hand appears on your right.
For a pickup or pass between actors, set `storytime.prop` to `none` and use
[world.handling](#stage-a-handoff). Each performer in a handoff uses one hand.

**Put down a mug or box.** Both start in the lead’s hands. Matter.js connects
the palms to the object and moves the elbows and wrists toward the acting pose.
The mug’s handle is part of its collision shape. A guest adds its own weight.
The `pot` follows the drawings. Reduced motion and reference sheets skip the simulation.

In **Direct a shot**, edit **Object mass**, **Bounce** and **Release at (s)**.
The same optional settings live under `staging.world.storytime`. Extra Foam
uses this combination in its last shot.

```json
{
  "prop": "mug",
  "hands": "both",
  "dynamics": { "mass": 0.86, "bounce": 0.12, "releaseAt": 1.65 }
}
```

- Mass ranges from 0.2 to 5. One hand weighs 1 unit. A mug defaults to 0.85 and a box to 1.55. Bounce ranges from 0 to 0.9 and defaults to 0.16.
- Use a `place` pose to lower the object. Set `releaseAt` from 0.1 to 29 seconds after the cut. The hands open and the object retains its momentum. Omit the time to keep holding it. A physical fall can also break the grip.
- In a full shot, add a wide, fixed `crate` or `plank` under the release point in `world.physics.bodies`. The top surface is at `y - height / 2`. Extra Foam uses a counter at 680 and Special Delivery uses a shelf at 622. Without a support, the object can fall to the floor or out of a close-up.

**Adjust the fingers.** On a mug or box drawing, use **Grip pressure** or
set `squeeze` between 0 and 1 (default 0.45). Try 0.9 for a startled grip
and 0.2 just before putting the object down. Two spring joints per digit
respond to load, rotation and contact. Pressure affects the palm constraint.
Use `releaseAt` to open the hand. Storytime handoffs drive the fingers from
actual pickup, transfer and release events.

**Direct an animal.** Choose a kitten, chick, puppy, rabbit, fox or panda
under **Guest**, then open **Guest actions**. With a mug or box, use the human drawings’ `reveal` to stage the
entrance. The guest’s own `keys` run in seconds from the cut. Add a `hop`
to leave the container. The guest now travels under gravity, collides with
the set and can hop again after landing. The container recoils at takeoff.
Try changing `vx` in the last shot of Extra Foam to move the landing point.

To start on the floor, use full framing and choose **Held object → none**.
This complete `staging.world.storytime` example leaves the actor's hands free.

```json
{
  "set": "study",
  "framing": "full",
  "prop": "none",
  "animal": "chick",
  "keys": [{ "at": 0, "pose": "rest", "face": "curious" }],
  "guest": {
    "x": 650,
    "mass": 0.22,
    "bounce": 0.15,
    "keys": [
      { "at": 0, "action": "look-right" },
      { "at": 0.4, "action": "hop", "vx": 290, "vy": -430 },
      { "at": 0.55, "action": "flutter" },
      { "at": 1.55, "action": "wave" }
    ]
  }
}
```

Use up to 16 actions in increasing time order. `look-left`, `look-right`,
`blink` and `wave` animate the guest independently of the speaker. A hop
uses pixels per second. Negative `vx` goes left and negative `vy` goes up.
`flutter` briefly adds lift in flight. Set `guest.mass` from 0.08 to 2 and
`guest.bounce` from 0 to 0.75. Use a wide shot to keep the landing visible.
The head, torso, feet, paws or wings and any moving tail are linked bodies.
The joints let them react to collisions and settle after landing. Pots and
reference sheets support the illustrated reveal only.

**Stage several animals.** With **Framing → full**, choose **Add floor animal**.
Up to six animals can share a shot, including the lead guest. Each floor
animal needs a distinct ID and its own starting position. Set `scale` from
0.65 to 1.6 and keep their starting positions apart. Give each animal its
own action times, mass and bounce. For example, add this `animals` array
alongside `guest` in the example above to have a rabbit hop toward the chick.

```json
[
  {
    "id": "mochi",
    "species": "rabbit",
    "x": 1220,
    "scale": 1.1,
    "keys": [{ "at": 0.65, "action": "hop", "vx": -270, "vy": -420 }]
  },
  {
    "id": "pip",
    "species": "fox",
    "x": 1540,
    "keys": [
      { "at": 0.2, "action": "look-left" },
      { "at": 1.2, "action": "wave" }
    ]
  }
]
```

**Add physical action.** Full shots use the same stage coordinates and
Matter.js solver as illustrated worlds. Use `world.physics` to add loose bodies,
linked props or a preset. Choose `contact` on a kick or push, `react` for a hit
and `recover` for a timed get-up. Set `ballArt` to `basketball`, `yarn` or
`clock` to change the drawing on a circular ball. Physics starts fresh at each
Storytime cut. For background crowds use a separate illustrated-world shot.

**Time the gag.** Portrait shots feature the lead and an optional animal.
Try replacing `staging.world.storytime` in the third scene of Extra Foam with

```json
{
  "set": "kitchen",
  "framing": "insert",
  "prop": "mug",
  "animal": "kitten",
  "keys": [
    { "at": 0, "pose": "inspect", "view": "profile", "face": "curious" },
    {
      "at": 0.5,
      "pose": "inspect",
      "view": "profile",
      "face": "uneasy",
      "reveal": "ears",
      "sound": "rustle"
    },
    {
      "at": 1.5,
      "pose": "flinch",
      "face": "shock",
      "motion": "snap",
      "reveal": "up",
      "sound": "pop"
    }
  ]
}
```

- Give each shot 1–24 drawings. Start at zero and increase `at` in seconds up to 29. The last drawing holds through the cut. Voice length, lead and tail can extend the shot.
- Choose a `kitchen` or `study` and optionally a `kitten` or `chick` inside the object. Choose `medium`, `close`, `insert` or `reaction` for a portrait. Use `facing` to mirror a portrait or set each actor’s direction in a full shot.
- Every key needs a `pose` and `face`. Choose a `view` of `front`, `three-quarter` or `profile`. Direct the gaze with `look`. The eyes, brows and lips follow the expression and speech.
- `motion` controls the approach to a drawing. Use `anticipate` for a windup, `snap` for a startle, `spring` for overshoot, `ease` for a smooth move or `hold` for a sudden change. The rig adds squash, stretch and hair follow-through. Choose 12, 15 or 24 drawing updates per second with `fps`.
- Set `reveal` on each key where the guest should stay visible. Add `effect` and `sound` independently. A `splash` leaves foam for the rest of the shot. Set `messy: true` on the next shot for continuity. Reduced motion holds the key poses and skips accents and sound cues.

**Use your own illustrations.** For an optional hand-drawn or locally generated
frame, open **Use a local drawing** and choose **Use PNG**. The editor embeds
the image as a bare base64 PNG in that key's `cel` field. Use a 16:9 drawing
up to 135,000 bytes and 3840 × 2160 pixels. It replaces the whole picture
until the next key. A key without a cel resumes the built-in drawing. Audio
continues underneath. This is a sequence of held illustrations. Reel Studio
does not generate artwork from a prompt or rig imported pixels.

#### Take a character across town

Choose `pack.id` of `stickman-skit`. Give each person a unique ID, name and local voice
in `pack.cast`. Set their clothing colour with `color` and use the same ID to
choose a design in `pack.world.characters`. This example is a complete storyboard.

```json
{
  "version": 1,
  "title": "Clear the Path",
  "seed": "clear-the-path",
  "format": "16:9",
  "music": "none",
  "sfx": "auto",
  "pack": {
    "id": "stickman-skit",
    "version": 1,
    "cast": [
      { "id": "pip", "name": "Pip", "voiceId": "af_heart", "color": "#087877" }
    ],
    "world": {
      "environment": "park",
      "characters": [{ "actor": "pip", "design": "courier", "skin": "honey" }],
      "crowd": { "count": 12, "action": "watch", "react": true }
    }
  },
  "scenes": [
    {
      "type": "hook",
      "headline": "Clear the path",
      "narration": "Did someone order ten dominoes?",
      "durationHint": 4,
      "staging": {
        "speaker": "pip",
        "world": {
          "actors": [
            {
              "actor": "pip",
              "x": 220,
              "action": "kick",
              "contact": "ball",
              "react": "cheer"
            }
          ],
          "physics": { "preset": "chain", "at": 0.5 }
        }
      }
    }
  ]
}
```

| Control     | Choices and timing                                                                                                                                                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Location    | Set `pack.world.environment` to `street`, `park`, `market`, `station`, `court` or `cafe`. An override in `staging.world.environment` applies to one shot. Repeat it on the next shot to stay there. The café here is an exterior. Use `pack.cafe` separately for the counter and chalkboard.                                    |
| Cast        | Up to six speakers. Choose `curls`, `visor`, `beret`, `courier`, `athlete`, `inventor` or `skater`. Optional `skin` values are `umber`, `honey`, `peach`, `copper` and `sand`. Set `scale` between 0.65 and 1.16.                                                                                                               |
| Blocking    | Omit `staging.world.actors` to show the whole cast, or list just the visible actors. The speaker can be offscreen. Use `x` for a starting mark and `to` for a destination in stage pixels. The last position and facing carry across cuts at the same location. Entrances and exits can go from −240 to 2160.                   |
| View        | Choose `front` (default), `profile` or `back` on each actor. Use `facing` of `left` or `right` for direction. All seven designs have side and rear artwork. Change the view at a cut.                                                                                                                                           |
| Performance | Each visible actor can `stand`, `walk`, `run`, `jump`, `wave`, `point`, `duck`, `kick`, `push`, `cheer`, `stumble`, `fall` or `dance`. Set `at` in seconds from the cut and `duration` in seconds. A destination alone starts a walk. Use another shot to sequence actions. Expressions are `smile`, `flat`, `gasp` or `frown`. |
| Extras      | Set `crowd.count` from 0 to 36, `action` to `watch`, `cheer`, `walk` or `run`, and `direction` to `left`, `right` or `both`. A scene crowd replaces the pack crowd. Use `react: false` to turn off their response to a collision.                                                                                               |
| Framing     | Use `camera` of `auto`, `wide`, `speaker`, `follow`, `action` or `hands`. Set `focus` to a visible actor ID to choose whom to follow. Portrait keeps a wide view below the detail view. Top-level `reduceMotion: true` uses held poses and simplified camera moves.                                                             |

#### Stage a handoff

In **One Small Push**, Kit picks a cup up off the ground, walks to Sol
and lets go as Sol takes its weight. In **Direct a shot**, select the
**Prop carrier**, **Held prop**, **Pickup** and **Hand over to**.
Choose **No held prop** to free both actors for other actions.
To set exact times, use this inside `staging.world`.

```json
{
  "camera": "hands",
  "actors": [
    {
      "actor": "kit",
      "view": "profile",
      "x": 240,
      "to": 690,
      "at": 1.22,
      "duration": 1.86
    },
    { "actor": "sol", "view": "profile" }
  ],
  "handling": {
    "actor": "kit",
    "item": "cup",
    "pickup": "grab",
    "at": 0.66,
    "giveTo": "sol",
    "passAt": 3.65,
    "mass": 0.65,
    "grip": "wrap"
  }
}
```

Leave **Finger grip** on **Automatic for item** or omit `handling.grip`.
The hand cradles a ball or parcel (`cradle`), wraps around a cup (`wrap`)
and pinches the edge of a book (`pinch`). Override the grip for both
participants with any of those three values. **Camera → hands** moves in
for a pass, or for pickup when there is no recipient. It stays wide
without a prop or with reduced motion.

Matter.js simulates the hands and prop. Finger joints animate from the
contact and release times, so a missed catch leaves the item free. The
individual fingertips do not have separate collision bodies.

Choose one `ball`, `cup`, `book` or `parcel` per shot. Set `pickup` to
`grab` for a floor pickup or `catch` for an incoming toss. Allow at least
0.45 seconds from the cut to pickup and another 0.45 seconds before
walking or running from an explicit `x`. To begin with an item in hand,
use `"pickup": "carry", "at": 0`. Repeat that cue to carry it into a new shot.

List both actors in `actors` for a transfer. The receiver stands facing
the carrier at a reachable distance. Keep both actors in front or profile
view and leave their impact reactions off. Omit `giveTo` and `passAt` to
keep the prop. With a recipient, the default handoff follows arrival.
An explicit `passAt` must be at least 1.3 seconds from the cut, 0.95 seconds
after pickup and 0.45 seconds after the walk or run ends.

Matter.js simulates the item, elbow and wrist. The storyboard sets the
shoulder movement and when the hand reaches. The grip closes on contact.
A pedestrian or obstacle can deflect a toss and spoil a catch. During a
handoff the giver waits for the receiver to make contact before letting go.
Pickup and transfer sounds follow the actual grip events.

In **Direct a shot**, choose **Prop mass** and **Release from grip**.
Use `mass` from 0.2 to 5 in solver units. A heavier item pulls harder on
the wrist. The defaults are 0.6 for a cup, 0.85 for a ball, 1.25 for a
book and 1.8 for a parcel. The mass of an unscaled hand is 1.

Set `releaseAt` in seconds from the cut, at least 0.5 seconds after pickup
or handoff. The current holder opens their hand. The item keeps its velocity
and can hit the floor, other props or a physical bystander. Omit the field
to keep holding it. For example, try this cue on the court in **The Shortcut**.

```json
{
  "actor": "pip",
  "item": "ball",
  "pickup": "grab",
  "at": 0.54,
  "giveTo": "ace",
  "passAt": 3.42,
  "mass": 0.9,
  "releaseAt": 4.14
}
```

Handling lasts one shot. Clear a previous prop setup with
`"physics": {"preset": "clear"}` to avoid showing a second copy.
Reduced motion uses held poses and a stationary item at the release mark.

#### Build a physical gag

Place `physics` under `staging.world`. Try `chain`, `pendulum` or `catapult` first.
Props appear at the cut and release at `at` seconds (default 0.45). The solver
uses a 1920 × 1080 stage with the floor at y = 880. Positions are centers,
positive y points down, velocities are pixels per second, angles are degrees,
and spin is degrees per second. Use `speed` from 0.35 to 1.5 for playback
and `gravity` from 0.2 to 3. Add `durationHint` to allow time for the action.

Matter.js simulates the props locally at 60 steps per simulated second. Positions
carry across cuts in the same location until a new setup, a location change or
`{"preset":"clear"}`. Free prop motion normally holds its last pose after
eight seconds. A grip, stumble or recovery can extend the simulation through
the end of its shot.
Impacts drive sound and an optional actor `react` of `flinch`, `duck`, `stumble`,
`fall` or `cheer`. Walking, running and stationary actors set to `flinch`, `stumble` or `fall`
wait for direct contact. An impact elsewhere in the shot can trigger
`duck` or `cheer`. Spectators in the background respond in a staggered
sequence. People walking in opposite directions use separate background lanes.

To knock someone down, put the bystander and the props in the same shot. For
example, use this as `staging.world` with Jun from **The Shortcut** at scale 0.85.

```json
{
  "camera": "wide",
  "actors": [{ "actor": "jun", "x": 1540, "facing": "left", "react": "fall" }],
  "physics": { "preset": "chain", "at": 0.43 }
}
```

Leave room between the last tile and the actor's shoes and hands. If a
stationary falling actor overlaps a prop at the start, the renderer looks
for the nearest clear mark on the stage. Give the
scene a `durationHint` of 5.5 seconds to see the chain tip and Jun land.
The actor stays upright if the tiles miss. On contact, Matter.js releases
15 linked bodies for the head, chest, pelvis and both arms, hands, legs and
feet. Impact direction and speed affect the fall. The joints limit twisting,
and the body can deflect a prop or knock down another actor with
`"react": "fall"`. The first hard landing plays a thud. All seven illustrated
designs share this rig. Background crowds keep their staggered reactions.

Use `"action": "fall", "at": 1.2` for a timed tumble. The default action
allows 2.4 seconds for the fall and landing. Even without props, a timed
tumble can knock over a nearby bystander set to `"react": "fall"`.
For a smaller hit, use `"react": "stumble"` to stop, take a balancing step
and steady the arms. Use `"action": "stumble"` for a timed misstep.

After a fall, use **After landing** or set `recover` on the actor or crowd
to a delay of 0 to 5 seconds. Omit it to stay down. The character plants
their hands, draws their feet under them and stands. Allow about 1.5 seconds
after the delay for the motion. Increase `durationHint` for a late impact.
The same 15 linked bodies stay active throughout recovery. Motors apply
forces and torque to tuck the legs, brace the arms and shift weight over
the feet. The knees extend once a shoe reaches the ground. An obstacle
can interfere with standing up. A recovered character can still stop
a rolling ball. Use a new shot for another fall. Reduced motion keeps
actors upright.

#### Stage a moving crowd

In **Direct a shot**, set **Extras on the action floor** to put some of
the crowd in the same lane as the cast. In JSON, `crowd.ragdolls` gives
their starting x coordinates. This example sends three pedestrians toward
Pip. Use a four-second shot and Pip's design from **The Shortcut**.

```json
{
  "camera": "wide",
  "actors": [
    {
      "actor": "pip",
      "action": "run",
      "x": -80,
      "to": 1190,
      "duration": 2.4,
      "react": "fall"
    }
  ],
  "crowd": {
    "count": 22,
    "action": "walk",
    "direction": "left",
    "ragdolls": [780, 1090, 1400]
  }
}
```

The three floor extras count toward the total of 22. The other 19 stay
behind the action. Choose up to nine floor marks between 120 and 1800,
at least 210 pixels apart. Leave space for cast members and props. Omit
`ragdolls` for a background-only crowd. Floor extras walk or run with
the crowd direction and otherwise stand. They can collide with each
other, props and cast members set to fall. Set `crowd.react` to `false`
to turn off spectator reactions while keeping floor collisions.

Set `crowd.avoid` to `true` to let floor extras step behind the cast or
yield to an approaching pedestrian. During that pass they leave the
collision lane. Omit it for the station pile-up in **The Shortcut**.
Choose `mixed` (default), `concerned`, `surprised` or `excited` for
`crowd.mood`. Spectators stagger their response by distance and leave
space in their row when they step back.

The arm opposite the forward foot swings ahead of the body. The same
stride positions drive the visible limbs and their collision shapes.
A direct hit cuts off the remaining footsteps. A flinching walker stops
upright. A falling walker retains momentum. Props carried across cuts
can hit a new actor during the remainder of the eight-second simulation.
If the shot has a physics cue, contacts start at its release time.
An actor kicking or pushing a contact target or jumping to a destination
can still use the first impact as a cue for a fall.

For a physical kick or push, set the actor’s `contact` to a free ball or wheel
in that shot. Use `ball` with the chain preset or `weight` with the pendulum.
The actor’s starting mark selects the side. The renderer moves the actor into
reach and aligns their shoe or palm with the prop at `physics.at`. If you omit
that time, contact happens halfway through the first striking actor’s movement.
Use one stationary actor per target and omit `to` for that actor. A quicker
movement transfers more speed, and heavier props travel more slowly. The strike
supplies horizontal velocity and spin. Omit `contact` for a free gesture.

The camera leaves room above jumps, and stationary actors near a stage edge
move inward to leave space for gestures and landings. You can still use
offstage coordinates for deliberate entrances and exits.

For a custom setup, supply up to 24 bodies and 12 joints. Choose `ball`, `wheel`,
`crate`, `plank` or `tile`. Use `width` as a diameter for round props, and set
`fixed: true` for stationary obstacles. This example pins a wheel to a point,
then tethers a ball to the wheel. Omit `length` to keep the starting distance.
Use a zero-length joint at a plank’s center to make a seesaw.

```json
{
  "preset": "custom",
  "bodies": [
    { "id": "hub", "shape": "wheel", "x": 689, "y": 348, "width": 112 },
    {
      "id": "weight",
      "shape": "ball",
      "x": 493,
      "y": 498,
      "width": 138,
      "density": 3
    }
  ],
  "joints": [
    { "body": "hub", "x": 950, "y": 132 },
    { "body": "weight", "other": "hub" }
  ]
}
```

### Illustrated cafe

In **Series → New episode → Compact storyboard JSON**, choose **Illustrated café · Double Coffee**
or **Illustrated café · The Last Bean**. Edit the JSON directly or open **Direct a shot**.
Preview compilation, save, then preview the performances and render. Both examples
use the same café, original illustrated characters and stage directions.

| Starter                                                                 | What to try                                                                                       |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [Double Coffee](../examples/series/storyboards/double-coffee-full.json) | A 30-shot math story. Change the machine limit, then update the dialogue and chalkboard to match. |
| [The Last Bean](../examples/series/storyboards/last-bean.json)          | A six-shot handoff. Change the held bean to a cup, or change the speed of the drop.               |

With local voice and rendering dependencies installed, the same storyboard runs from the repository root.

```sh
node --import tsx scripts/series-render.ts examples/series/storyboards/double-coffee-full.json -o out/double-coffee/double-coffee-full.mp4
```

Use `--build-only --project out/cafe` to prepare the project without encoding,
or `--aspect 9:16` for a vertical cut with a detail view, caption strip and wide view.
For MCP, call `list_options({"workflow":"series","format":"stickman-skit","example":"last-bean"})`
or choose `double-coffee`. Pass the returned storyboard through the normal Series workflow.

#### Direct the cast

Set `pack.id` to `stickman-skit` and add `"cafe": {}` to the pack. The first
two cast entries play the left and right baristas. An optional third plays
the customer. Assign names, colors and local voice IDs in the cast. The set
and three character designs are bundled. The sign, subtitle and cup limit
are configurable with `pack.cafe.sign`, `subtitle` and `limit`.

Use `staging.speaker` for the cast ID. Put camera and action cues under
`staging.cafe`. This example sends the bean to the right barista.

```json
{
  "type": "statement",
  "headline": "The handoff",
  "narration": "Ready? Catch!",
  "staging": {
    "speaker": "kit",
    "cafe": {
      "camera": "wide",
      "look": "right",
      "actions": [
        {
          "action": "throw",
          "actor": "left",
          "target": "right",
          "prop": "bean",
          "at": 0.68
        },
        { "action": "catch", "actor": "right", "at": 1.68 }
      ]
    }
  }
}
```

| Field or cue                                      | Behavior                                                                                                                                                                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `camera`                                          | Choose `auto`, `wide`, `left`, `right`, `guest`, `button`, `display`, `action` or `board`. Auto uses the speaker and actions.                                                                                            |
| `expression`, `look`                              | Choose `smile`, `flat`, `frown` or `gasp`. Look toward a cast slot, `viewer`, `cup`, `display` or `button`.                                                                                                              |
| `card`                                            | Supply a `heading`, `text` and optional `detail` for a chalkboard insert.                                                                                                                                                |
| `count`, `rows`, `stack`                          | Change the display and show up to five rows of cups or a stack on the counter. The display reports the excess over the limit. The rows represent scale.                                                                  |
| `lead`, `tail`                                    | Seconds before and after speech. Local speech timing sets the shot length.                                                                                                                                               |
| `actions`                                         | Up to ten per shot. `at` is measured in seconds from the cut and defaults to speech onset. `actor` defaults to the speaker's slot.                                                                                       |
| `look`, `wave`, `reach`, `press`, `react`, `duck` | Direct a barista. A press moves the button and triggers the click. Set later display counts explicitly.                                                                                                                  |
| `hold`, `throw`, `catch`, `drop`                  | Use a `cup`, `tea` or `bean`. A targeted throw follows an arc to the next matching catch. A loose prop uses Matter.js. Optional `vx`, `vy` are pixels per second, positive right and down. `spin` is degrees per second. |
| `spill`, `miss`                                   | Build a stack first. Spill the stack and add a catch for the top cup. A miss sends another cup behind the counter. Its floor contact times the sound and reaction.                                                       |
| `ring`, `enter`, `exit`, `rewind`, `reset`        | Ring the bell, bring the visitor in or out, play a rewind sound, or clear prop ownership and loose bodies. Set counts and rows for the next shot.                                                                        |

Prop state carries across shots. Set `reduceMotion` on the storyboard to
limit camera movement and show resting poses instead of tumbles. Use
`"music": "none"` for voices and effects alone. Keep classic Stickman
physics presets and manual compose scenes in their own storyboards.

The original fixed 20-second [pilot](../examples/series/storyboards/double-coffee.json)
remains available through `node --import tsx scripts/render-double-coffee.ts`.
Use the full episode or The Last Bean as a template for new stories.

## Stickman skits

A stickman episode is a short comedy that explains one tech idea through a
conversation. It is the same JSON and the same engine as an explainer, with three
additions: the episode has a `cast`, each line says `who` speaks it, and scenes use
the `skit` element. `examples/series/stickman-pilot.json` ("Why is the site
down?", about two minutes) is a finished one; `examples/series/stickman-demo.json`
shows every style, pose, expression, prop and set.

```json
{
  "series": "stickman",
  "cast": [
    {
      "id": "ana",
      "name": "Ana",
      "style": "classic",
      "color": "#22d3ee",
      "voice": { "voiceId": "af_heart", "speed": 1.0 },
      "notes": "Calm SRE, dry humour."
    },
    { "id": "bob", "name": "Bob", "style": "round", "color": "#ff9f43" }
  ],
  "scenes": [
    {
      "id": "s01",
      "slug": "cold-open",
      "format": "compose",
      "lines": [
        { "who": "bob", "text": "Ana! The site is down." },
        { "who": "ana", "text": "Okay. What changed?" }
      ],
      "compose": {
        "set": { "type": "office" },
        "elements": [
          {
            "type": "skit",
            "cast": [
              { "id": "bob", "at": "left" },
              { "id": "ana", "at": "right" }
            ],
            "do": [
              {
                "at": { "line": 0, "word": "down" },
                "who": "bob",
                "pose": "panic",
                "expression": "shocked"
              }
            ]
          }
        ]
      }
    }
  ]
}
```

**The cast.** Up to six characters, each with an `id` (lowercase), a `name`
(on their name tag), a `style`, a `color`, a Kokoro `voice` (`voiceId`, `speed`)
and `notes` for the planner (their personality; never shown). A line with `who`
is spoken in that character's voice; a character without a voice, or a line
without `who`, uses the episode voice. Short lines by one speaker can share a
take. A change of speaker leaves a 0.3 s gap (`data.turnGap` changes it).

**The cast library.** Save a character once and reuse it in any episode or
series: on the dashboard's Cast tab, the bookmark button beside a character saves
it and **Add from the cast library** puts a saved one in the episode. Over MCP,
`series_cast` lists, saves (`save`) and removes (`remove`) them, and
`plan_series_episode { outline, castFrom: ["ana", "bob"] }` starts a skit with
them (REST: `GET`/`POST /api/series-cast`, `DELETE /api/series-cast/[id]`; the
plan route takes `castFrom` too). They live in `media/series/cast.json`; an
episode keeps its own copy, so changing the library does not change it.

**What happens by itself.** The speaker's mouth follows their words (the twelve
mouth shapes of the presenter; `episode.lipSync: "phonemes"` follows the voice's
phonemes instead), their name tag lights up under their feet,
everyone blinks and breathes, and listeners turn to whoever is talking. Captions
show every line, so with the name tags a viewer can follow a skit with the sound
off.

**The `skit` element** lays out its own parts in frame pixels (no `x` or `y`) and
sits on the world layer, so it stays on the set's floor when the camera moves.
Feet stand on `floor` (y 820 by default, the line every stickman set shares);
heads reach about y 480 at `scale` 1. Keep diagrams, code and lists above y 460
or beside the characters.

- `cast`: who is in the scene: `id`, `at` (a spot or an x), and optionally a
  starting `pose`, `expression`, `hold`, `facing`, `look`, `scale`, an `enter`
  (`{ "at", "from": "left" | "right" | "top" }`) and an `exit`
  (`{ "at", "to", "run" }`). `name`, `style` and `color` override the episode
  cast for this scene.
- `do`: beats. Each has `at` (an anchor, usually a word), `who`, and any of
  `pose`, `expression`, `look`, `move` (walk to a spot; with `"pose": "run"`
  they run), `hold` (a prop, or `"none"`), `say` (a short speech bubble shown for
  `dur` seconds) and `target` (`[x, y]`, where `point` aims). A pose lasts until
  the next one and blends in over a quarter of a second.
- `props`: things on the floor (or at a `y`): `kind`, `x`, `scale`, `front`
  (drawn in front of the characters, like a desk someone sits behind), `text`
  (on a laptop, phone or sign), `lines` (a whiteboard's handwriting, each
  optionally with its own `at`), `in`, `out` and `fx`: effects on beats
  (`{ "at", "type", "until" }`).
- `labels`: **freeze and label.** On `at` the skit and its set hold still and
  turn grey, and a card defines a term (`kicker`, default "JARGON ALERT",
  `term`, `text`) until `until` (or for `dur` seconds). `freeze: false` shows the
  card without freezing. Put a `scratch` sound on it. **`pause`** (seconds)
  makes the voice stop after the line `at` names, so the card can be read: the
  next line starts that much later and the freeze lasts until it does (unless
  `until` or `dur` say otherwise). Its `at` must name a line. On the dashboard, a
  line with a freeze card has a **pause the voice** box.
- `actions`: **two-character actions.** Each has `at`, `type`, `who` (who does
  it) and `with` (the other one). They step together, face each other and do it:
  `hand-over` (`item` passes from `who` to `with`; default: what `who` holds),
  `high-five` (a free hand slaps; a star bursts), `handshake`, `push` (`with`
  stumbles back; `"fall": true` knocks them over), `hug`, `call` (a phone call in
  split view: a jagged line between them, both with a phone at the ear and waves by
  whoever talks; they keep their places) and `table` (both sit at one table
  between them). An action lasts until `until` (or `dur` seconds; a short default
  for the quick ones, the rest of the scene for a call or a table); `x` is where
  they meet (default halfway). Put a `pop` on a high-five and a `thud` on a push.
  On the dashboard, a skit line's **Action** picker adds one as the line starts.
- `reactions`: **meme reactions.** Each has `at`, `type`, `who` (optional) and
  `dur`: `big-eyes` (the camera punches in on `who`'s face, which goes shocked
  with huge eyes; 1.4 s), `sweat` (a slow push-in and a big drop of sweat; 1.6 s),
  `record-scratch` (the picture freezes and greys, a card says `text`, default
  "Yep, that's me.", with an arrow at `who`; 2.2 s; put a `scratch` sound on it),
  `shake` (the camera shakes; 0.6 s) and `speed-lines` (lines rush in around
  `who`, or the middle; 1.2 s). On the dashboard, a skit line's **Reaction**
  picker adds one on its speaker as the line starts.
- `tags: false` hides the name tags; `seats: false` hides the stool a sitting
  character gets.

| Vocabulary          | Words                                                                                                                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Styles              | `classic` (thin lines, outlined head), `round` (a big coloured head), `thick` (marker lines), `chibi` (huge head, short legs), `robot`                                                                                                    |
| Poses               | `stand`, `point`, `wave`, `shrug`, `think`, `facepalm`, `type`, `walk`, `run`, `jump`, `celebrate`, `fall`, `sit`, `hold`, `cross`, `panic`                                                                                               |
| Expressions         | `neutral`, `happy`, `confused` (?), `shocked` (!), `smug`, `worried` (sweat), `angry` (a vein), `sad` (a tear), `excited` (sparkles), `sleepy` (zzz)                                                                                      |
| Look                | `auto` (whoever talks; the default), `viewer`, `left`, `right`, or a cast id                                                                                                                                                              |
| Spots               | `far-left` 260, `left` 560, `center-left` 760, `center` 960, `center-right` 1160, `right` 1360, `far-right` 1660, or any x                                                                                                                |
| Props               | `laptop`, `phone`, `server`, `padlock`, `cloud`, `database`, `whiteboard`, `coffee`, `desk`, `plant`, `sign`, `door`, `car` (`color`), `chart` (`text`: its title), `money`, `trophy`, `bug`, `rocket`                                    |
| Held props          | `laptop`, `phone`, `coffee`, `padlock`, `sign`, `database`, `cloud`, `server`, `money`, `trophy`, `bug`, `rocket` (or `{ "kind": "sign", "text": "DOWN" }`)                                                                               |
| Prop effects        | `smoke`, `fire`, `sparks`, `shake`, `alarm` (red, blinking), `ok` (green), `glow`, `open` (a padlock, or a door swings open until `until`), `off` (dark), `launch` (a rocket lifts off), `drive` (a car drives off), `rain` (money falls) |
| Sets (`set.type`)   | `office` (`window: false`, `clock: false` leave those out), `server-room`, `coffee-shop`, `street`, `stage`, `meeting-room`, `classroom`, `home`, `airport`, `hospital`, `outdoors`; `floor` moves the floor line                         |
| Comic sound effects | `boing`, `thud`, `scratch` (a freeze), `slip`, `alarm`, `error`                                                                                                                                                                           |

The round-two sets (`meeting-room` to `outdoors`), props (`door` to `rocket`) and
their effects come with the skit add-on, which only episodes that use them load.
On the dashboard, a skit scene has a **Set** picker, and each skit line a **Hold**
picker (what the speaker picks up as the line starts).

**Mixing with explainer elements.** A skit is one element among others, so a
scene can hold a diagram, a code panel or a checklist next to the characters,
and a character can `point` at it with a `target`. The episode's score, moods,
sound effects and HUD work as in any episode.

**The title card.** A stickman episode opens on a compose scene with
`"data": { "thumbnail": true }`, no lines and a short `tail`: the render saves
its first frame as the thumbnail, as it does for a thumbnail card. Set
`"fadeIn": 0` and give its elements `"in": { "t": 0, "offset": -1 }` so frame 0
is complete.

**Planning one.** `plan_series_episode` (or the Plan tab) with a `cast`, or
continuing from `stickman-pilot`, asks for dialogue (every line has `who`),
makes a rough cut where the cast already talks on the set each brief names, and
gives each scene's prompt the cast and this vocabulary. Over MCP, the
`series-stickman` prompt holds the rules in one read.

## Checking an episode

The check bar, `save_series_episode` (with or without `checkOnly`) and saving
all run the same validation. It reports each problem with its JSON path.

- **Issues** break the schema, for example `scenes.1.id` when a scene id is not
  `s` plus two digits. An episode with issues is still saved, so no work is
  lost, but it cannot render until they are fixed.
- **Warnings** still render, but probably not as meant. For example,
  `scenes.4.compose.elements.2.in.word` means a cue word that is not in its
  line, so the cue falls back to the line's start. The check also warns about:
  - a cue word said more than once in its line (the cue fires on the first; cue
    more of the line, such as `"sad cloud"`, to pick a later one), or one that
    first matches inside a longer word (`"app"` in "happy");
  - a skit character whose id is not in the episode's `cast` (no name or voice
    of its own), and a beat, action or reaction whose `who` is not on that
    skit's stage;
  - a `point` target outside the 1920 x 1080 stage;
  - a freeze-and-label card on screen for less than 1 s.

If a timing cue matches several words or phrases in a line, the editor can
suggest a longer unique phrase starting at the first match. Choose **Use**
to apply it to the draft, then save. To target a later mention, edit the
cue in JSON to include distinguishing words after that mention.

`npm run series:check -- <episode.json>` runs the same validation from the command
line, without the app.

A render fails, instead of shipping wrong frames, when a scene's script throws
in the browser. The editor's **Preview** does not: an element that throws draws a
red dashed box with its type, index and error in its place, the rest of the scene
plays, and the player lists the failure above the picture (the whole scene is
boxed when the failure is outside an element). To catch text that runs outside its box or overlaps other text,
build the project and run `npm run series:text-check`, or let the fixer do both.

### Fixing layout

Before MP4 capture, the worker checks the built project in local Chrome. For
compose scenes it uses the final line and word timings, sampling entrances,
exits, movement and regular intervals. Blocking errors include overlapping
headings, persistent text collisions, severe clipping and overflowing card
grids. The error names a scene and a time in that scene. The check samples
frames, so review quick transitions and intentional overlays visually too.
Regular Reels also check text placement at five points in each scene.

- Set an outgoing element's `out` to the replacement's `in`. The fade finishes
  on that beat.
- On a `cards` grid, `w` and `h` describe **one cell**. Allow for the gaps
  between cells. Each card fits its copy inside its padding. A list keeps its
  authored width and leaves space between rows.
- A notification accepts a width `w` in pixels. Allow space on both sides of
  its landing position. For a chart, leave room below its bars for labels.
- For a landscape compose scene, `contentScale` from 0.75 to 1 insets the
  layout as a group while preserving the size of captions and the HUD.

**Fix layout** in the editor, `fix_series_layout` over MCP, `POST
/api/series-episodes/[id]/layout` and `npm run series:fix -- <episode.json>` build a
draft of the episode (no voice), run the text check and turn what it finds into changes
to the JSON:

| The check finds                                   | The fix                                                                                         |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| text wider than its box                           | widen the element (`w`) if the wider box still fits the frame, else shrink `size` (or `scale`)  |
| text cut off by its own box                       | the same                                                                                        |
| text cut off by the stage, outside the safe area  | move it back inside (`x`, `y`); make it smaller first when it is bigger than the room           |
| text on other text, half on a box, across a frame | move it clear by the shortest move that stays in frame and lands on nothing else ("move above") |

The fixes are checked again (up to three rounds) and shown as a diff, field by field,
before anything changes: in the editor **Use these changes** puts them into the draft
(preview, then save); over MCP and the REST route `apply: true` saves them; the CLI
writes the file with `--apply`. Only `x`, `y`, `w`, `size` and `scale` change (and
`moves` that glide to an x or y move with them). Elements a recipe lays out are not
changed (explode the recipe first), nor elements that place their own parts (a
diagram's boxes); the result lists them with the reason.

### Visual regression

`npm run series:visual` builds every demo episode (`examples/series/*demo*.json`) as
a draft, shoots each scene at fixed moments (the middles of up to three of its lines,
at an eighth of the frame) and compares them with the contact sheets in
`tests/visual/series/`, tile by tile. The diff is tolerant: a tile fails only when
more than 1 % of its pixels change by more than 48 in a channel (`--ratio`, `--delta`),
so JPEG noise and antialiasing pass, while an element that moved, changed colour or
vanished fails. A page that throws, or an element the preview's guard boxes, fails
too. Failing tiles go to `.artifacts/series-visual/` as baseline | now | changed
pixels.

- The whole set takes about five minutes; `--only glimpse-elements-demo,recipes-demo`
  checks a few.
- CI runs it on pull requests that touch `src/series/`, the examples or the baseline
  (`.github/workflows/series-visual.yml`). Reference sheets come from the Ubuntu
  runner because system font and emoji rendering varies between platforms.
- When a visual change is intended, review the diffs, run the Series visual
  workflow with `update`, and commit the refreshed sheets from its artifact.

#### Check Geo Stories frames

Run `npm run series:visual -- --geo --only flight` for a quick check of the globe arrival. Other cases are `seam`, `still`, `density`, `weather`, `survey`, `legacy`, `crowded`, `flow`, `labels` and `benchmark`. Use comma-separated names or omit `--only` to run all Geo checks. Set `REEL_VERIFY_CHROME` to the installed Chrome executable if needed.

The runner opens local pages in software mode, checks forward and backward seeks against the exported composition and compares credits, route marks, caption phrases and camera positions. Find the sampled project folders and `preview.jpg` in `.artifacts/series-visual/geo/`. Read across each row for portrait, square and landscape. These are draft preview images.

The benchmark prints medians across three loads and 24 seeks per load for the older atlas, the flight and a non-map control at the same viewport. Map setup measures the markup and setup callbacks. Heap means retained JavaScript memory after collection. The frame interval includes the wait for the next screen refresh. It cannot predict native memory use or MP4 throughput.

To compare a real export, run these steps after the flight check. The supplied timeline keeps this test silent and deterministic. Use a fresh output folder.

```bash
npm run series:render -- examples/series/geo-fold.json --timeline .artifacts/series-visual/geo/timeline.json --quality draft --project .artifacts/flight-project -o .artifacts/flight.mp4
npm run series:visual -- --geo --geo-video .artifacts/flight.mp4
```

Open `decoded.jpg` and `matched.jpg` in the Geo check folder. Inspect the globe horizon, the date-line seam, the route ends and the caption breaks. The check samples eight 30 fps frames at matching times and compares at 360 × 640. Each pair allows a mean absolute channel error of 5 on a 255 scale, with at most 2% of pixels differing by more than 48 in any channel.

Compare [eight decoded frames](assets/geo-decoded.jpg) with the [preview and video pairs](assets/geo-matched.jpg) from **Eastbound to the West**. The left image of each pair comes from Studio's preview and the right from the silent portrait export. At 6.3 seconds, look for the highlighted second stop on the 180° meridian. A separate [preview sheet](assets/geo-preview.jpg) shows the globe, crowded stops and trade flows in all three frames. Those square and landscape examples come from the browser.

### Reviewing an episode

The review adds what a viewer notices to the text check: **Motion and captions** in
the Fix layout panel, **Review** on a written scene in the Plan tab (it opens by
itself after a scene's visuals are applied), `review_series_episode` over MCP (also
`plan_series_episode` with `review: true`), `POST /api/series-episodes/[id]/review`
and `npm run series:fix -- <episode.json> --review`. It steps through each scene of
the draft every half second and reports:

| The review finds                                                   | The fix                                                              |
| ------------------------------------------------------------------ | -------------------------------------------------------------------- |
| an empty frame: nothing on screen for a second or more             | none: a suggestion to bring an element in earlier or add one         |
| a still frame: nothing moves for more than 2 s                     | a `pulse` on the biggest element, in the middle of the still stretch |
| text over the captions (16:9: the caption band) while a line plays | move it up, clear of the band                                        |
| everything the text check finds                                    | as in [Fixing layout](#fixing-layout)                                |

Each issue comes with its element's JSON path, and the review returns a frame at the
first issue of each scene (`frames`, 0 to 4 per scene; `--frames <dir>` on the CLI
writes them as JPEGs) so an assistant can look before it changes anything. Fixes are
a diff as above; nothing is saved without `apply` (the Plan tab's **Save these
changes**).

[Sampled fixture frames](assets/series/voice-provider-fixtures.jpg) show both Hindi narrator configurations and the same two-speaker Hinglish scene in landscape, square and portrait. The samples use synthetic audio to test timing.

### Continue a Stickman episode

Use the saved episode id or a bundled example as `from` in `plan_series_episode`.
The new episode inherits the cast, voices, frame, captions and lip sync. Pass
`aspect` when starting the plan to change its frame. The source episode keeps
its settings. The new script supplies its own scene ids and counters.

The [second cup fixture](../examples/series/continuations/second-cup.json)
contains both steps. Send its `outline`, `from` and `aspect` first, then send
its `script` with the returned `id`. Reopen the JSON with `get_series_episode`.

### Compile a compact storyboard

Use a Storyboard v1 video with a versioned `pack`. The [skit](../examples/series/storyboards/second-cup.json)
names each speaker in `staging`. The [factual explainer](../examples/series/storyboards/fraction.json)
uses the storyboard's definition and steps. Both produce editable Series scenes locally:

```sh
node --import tsx scripts/series-compile.ts examples/series/storyboards/second-cup.json > second-cup.episode.json
npm run series:render -- second-cup.episode.json --quality check -o second-cup.mp4
```

Keep the source storyboard to reproduce a cut. Its seed (or title when omitted)
and pinned pack version determine the layouts. Scene settings override the
profile, then the pack's look and engine defaults. Use a stable `staging.key`
to identify a scene across edits. A scene can supply its complete manual
`staging.compose` in place of automatic staging. The compiler validates it
against the Series compose schema. A saved expanded episode can be imported
and edited independently. New pack behavior that changes a cut requires an
explicit new pack version. Unsupported versions fail with a JSON pointer.

In **Series → New episode**, choose **Compact storyboard JSON**, paste the
storyboard and select **Preview compilation**. Review the resolved scenes and
estimated duration, then **Save episode**. The editor's **Storyboard** tab
recompiles the source. Give a scene a stable `staging.key` and set
`staging.locked` to `true` to keep its saved, manually edited cut. Set it to
`false` to regenerate it. The **JSON** tab exports the editable episode.

With MCP, send the same object to `create_series_episode` as `storyboard`.
Use `dryRun: true` to inspect the cut. To save it, omit `dryRun` and include
a `requestKey`; retrying that key and input returns the existing episode.
For a recompile, supply the saved `id`, preview, then apply using the returned
`revision`. `lockedScenes` accepts stable scene keys.

The starter menu loads an editable pack example. The [compact storyboards](../examples/series/storyboards) include three skits and three factual stories with portrait, square and landscape framing. Each uses bundled local cast or typography and works without creator media.

### Direct shots from narration

Add `staging.direction` to a compact scene to select its story beat. A
[six-beat lantern conversation](../examples/series/storyboards/six-beat-lantern.json)
includes an explicit opening detail shot, word cues, and a held closing shot.
The compiled scene stores its framing, zoom, transition and reason. Studio and
MCP compilation include draft cue times in `shots`. Building the project
writes `shots.json` with times from the supplied timeline. A recorded word
time takes precedence over the draft estimate.

For a directed shot, `focus: [x, y]` locks the camera to a point on the
1920 × 1080 stage. `minHold` reserves seconds before the next cut.
`reducedMotion: true` fixes the camera and uses a cut. The
[lantern framing example](../examples/series/storyboards/lantern-framing.json)
puts one, two and three speakers on screen with a prop. The director fits
the cast inside the selected frame and reports a conflicting locked focus.

In a saved storyboard's **Storyboard** tab, select a scene and **Compare three
shots**. Each local draft frame includes the framing decision. Apply a shot
or undo the last direction change. The source records the scene variation
alongside the pack version and seed. The MCP equivalent is
`create_series_episode` with `id` and
`direction: { "scene": "setup", "action": "compare" }`. For `apply`, send
the selected `variant` and the returned top-level `revision`. For `undo`,
send the revision from the apply. Neither action queues a production job.

### Search bundled artwork

The [art index](../public/series-art/index.json) identifies 22 original object
icons, five environments and three background treatments by file hash. Each
entry includes its preview, source file, license, attribution, style and
supported aspects. Icons come from the Series vector library. Environments
and treatments are local captures of the existing backdrops.

```sh
node --import tsx scripts/series-art.ts examples/series/art/bank-props.json
node --import tsx scripts/series-art.ts --check
```

The same search fields go in `list_series_formats.graphics`. A search for
`bank` with role `prop` returns the bank icon and safe. With role
`background` it returns the office backdrop. The coverage report counts unique
file hashes per role and identifies missing roles. Run
`node --import tsx scripts/build-series-art.ts` to regenerate the pinned
files from local sources with Chrome installed.

### Supply local media to a slot

A scene's optional `staging.mediaSlot` names a bundled art ID and an optional
creator file under the episode's `media/` directory. The
[camera example](../examples/series/storyboards/camera-slot.json) renders
with its original camera icon. Add an image at `media/lens.png` to use it,
or supply a local clip path and a source offset. Use the editor's media upload
or `add_series_media` and paste its returned path into the slot. Preview
compilation and render readiness identify the chosen media. Set `strict` to
require the creator file. Uploaded media includes its own credit.

Build a draft using `scripts/series-draft.ts` or render the expanded episode.
For a slot episode the project includes `assets/media/episode.json`, pinned
media and `credits.json`. Copy that folder to another local installation to
replay the resolved composition with its original hashes, framing, and source
offsets. Keep the compact storyboard to continue editing the slot.

### Browse and contribute local artwork

Open **Browse local artwork** in the Storyboard editor. Filter by role, style,
license or frame. Choose a scene and use an asset to stage its replacement.
Review the change, undo it, or preview and apply the new compilation. MCP
clients receive the same references in `slotChanges`. To undo a saved edit,
restore the original storyboard and recompile with the latest revision.

The [starter manifest](../examples/series/art/library-pack.json) defines a
reading card, an alias and a reference to the bundled key. Open **Community
art pack**, load the starter and validate to see the generated previews.
Selecting a graphic embeds the manifest in `pack.artwork`. References retain
their source credit and license. Version 1 accepts up to 32 assets with up to
16 filled rectangles or ellipses on a 96 × 96 canvas per drawing.

```sh
node --import tsx scripts/series-art.ts --validate examples/series/art/library-pack.json
node --import tsx scripts/series-art.ts --check
npm run test:unit -- src/library/series-art-pack.test.ts
```

Send the same manifest as `validateArtPack` to `create_series_episode` to
check it before saving. Validation checks every entry, including unused ones.

To attach an uploaded asset directly over MCP, pass `add_series_media` its
usual episode ID and file or asset ID, plus a `bind` object with the scene key,
slot ID and current revision. It returns the saved revision and resolved credits.

Compare the [slot output frames](assets/series-local-artwork.jpg) for bundled, creator and community artwork in landscape, square and portrait.

### Direct dialogue automatically

Use `pack.acting: "directed"` in a Stickman storyboard. Each speaker gets a
gesture on their line, other characters look and listen, and the last line
cues a reaction. The speaker's local voice drives the mouth and caption.
Try the [quiet bell](../examples/series/storyboards/acting-comedy.json),
[classroom](../examples/series/storyboards/acting-classroom.json) or
[solo](../examples/series/storyboards/acting-solo.json) story. Edit these
in the Storyboard tab or send them unchanged to `create_series_episode`.
Choose an anticipation, pause or payoff beat in `staging.acting`; its
optional `pose` and `hold` override the speaking gesture and the silence
after the first line. `staging.direction.shot` sets camera framing independently.

### Carry a cast and their props between shots

The [borrowed cup storyboard](../examples/series/storyboards/borrowed-cup.json)
defines two original wardrobes and two neighbours. `pack.continuity` declares
initial prop owners and relationships. A scene can pass one item on a line,
reverse its staging or reset to the opening state for a flashback. Inspect
`scene.continuity.before` and `.after` in the expanded JSON. Each saved episode
keeps its own cast. Use `series_cast` to save or load reusable appearances.

**Home sitcom**, **Silent shop gag** and **Classroom ensemble** each include
three editable stories. Discover them in the format gallery or with
`list_series_formats`. Choose a starter in **Compact storyboard JSON** to
replace the dialogue, cast or setting. Use `pack.motion: "reduced"` for fixed
framing and quiet gestures. The shop pack plays its visual joke with intertitles
and a held prop. Set `voice.enabled` to true to hear the written narration.
The [toast timer](../examples/series/storyboards/sitcom-toast.json),
[ringing pocket](../examples/series/storyboards/gag-phone.json) and
[folded corner](../examples/series/storyboards/ensemble-fold.json) show the
three styles. All use bundled artwork. The [acting contact sheet](assets/series-acting-continuity.jpg)
shows the original cast and borrowed cup after the handoff.

### Import original characters

Open **Original characters** on the Storyboard tab. Load an original SVG or
PNG, set the artist and license in the source JSON, and inspect its preview.
**Add character to storyboard** embeds the normalized bundle. The bundle
contains 128 × 128 PNG layers with SHA-256 checksums and a stable content ID.
A flat drawing or PNG supports cutout movement. Named layers identify limbs,
eyes and mouth for rigging. The importer reports missing parts.

The [layered Moss drawing](../examples/series/characters/moss.svg),
[flat badge](../examples/series/characters/flat-badge.json) and
[built-in character](../examples/series/characters/builtin.json) are original
examples. SVG accepts a viewBox, groups, solid fills or strokes, and bounded
paths and geometric primitives. Layer names come from top-level group IDs.

```sh
node --import tsx scripts/series-character.ts examples/series/characters/moss.json
```

Send that source JSON as `character: {action: "import", source}` to
`create_series_episode`. To verify a portable bundle on another installation,
send `character: {action: "inspect", bundle}`. Both operations return a preview
and rights metadata. A creator decides whether to save the result.

Under **Map joints and stage an action**, assign each layer a role, parent and
pivot. Choose a cast member, scene and action, then preview and apply the
compilation. The editor's Preview tab plays the saved action. A flat character
can hold or move as a cutout. A mapped mouth, eye, arm or leg enables the
corresponding actions. Unsupported explicit cues identify the missing mapping.

The [garden rig storyboard](../examples/series/storyboards/garden-rig.json)
maps two original figures and stages six actions. Rebuild its portable layers
with `node --import tsx scripts/build-series-rig-fixture.ts`. Inspect the
[reopened frames](assets/series-original-rigs.jpg) in three aspect ratios.

### Preschool stories with original characters

Choose **Count and find**, **Shapes and colours** or **Animal friendship**.
Each includes three stories and the local Moss and Pip character bundles.
The [counting](../examples/series/storyboards/count-stars.json),
[shape](../examples/series/storyboards/shape-garden.json) and
[friendship](../examples/series/storyboards/friends-bridge.json) starters
contain the written question and a structured activity. The activity determines
the objects and spoken answer. To choose a different ending, edit
`activity.selected`. The characters pause for a response before revealing it.
Use `staging.acting.hold` to set the response time. Use a mapped local rig in
`pack.cast` to replace either animal. Aspect and reduced-motion settings apply
to both characters. All choices are stored in the creator's JSON.

### Review preschool pacing and accessibility

Preschool packs default to gentle camera movement and use high-contrast activity
cards. Set `pack.childPacing.readingHold` for the time following narration and
`answerHold` for the response interval. Preview compilation in Studio for a
scene-by-scene checklist. Use `review_series_episode` with the saved episode
ID and `childReview: true` for the same checklist.

```sh
node --import tsx scripts/series-child-review.ts examples/series/storyboards/count-stars.json
node --import tsx scripts/series-child-review.ts examples/series/review/preschool-needs-edits.json
```

Reviewers check the intended age, comprehension, character rights, spoken
prompts, caption legibility and pacing themselves. The automated checks flag
patterns in the supplied timeline and text. They do not certify compliance.
The activities run locally without child profiles, viewer input collection or
telemetry. The [rendered frames](assets/series-preschool.jpg) show both
bundled animals and the optional [Finch drawing](../examples/series/characters/finch.svg).

### Frozen claims and source cards

Supply local source JSON under `pack.evidence`. The compiler reads the sources, excerpts, claims and conflicts from a frozen Research EvidencePack. Each source may add an author. Put public labels and excerpts in the JSON. Filesystem paths and provider accounting have no place in a source card.

Scenes use `staging.evidence.kind` to distinguish evidence, illustration, opinion and dramatization. Evidence scenes list claim IDs in `claims` and can set `card: true` to show the first excerpt. A card displays up to the first 140 characters. The full excerpt, author, date, public URL and associated scenes are retained in first-use order in the compiler report and the rendered project's `bibliography.json`. Source IDs stay attached through narration edits and scene reordering. Turn off the card to use the manual composition.

A citation records where a statement came from. A creator records their own review in `reviewedClaims`. With `strict: true`, missing references, unreviewed claims, conflicting claims or provider-generated excerpts prevent export. The example [courtyard ledger](../examples/series/storyboards/courtyard-ledger.json) contains synthetic survey data. Paste it into the Studio compiler, run `node --import tsx scripts/series-compile.ts examples/series/storyboards/courtyard-ledger.json`, or pass it as `storyboard` to the scoped `create_series_episode` tool.

### Editorial treatments

The [print-room storyboard](../examples/series/storyboards/print-room-notes.json) demonstrates paper collage, document markup, exact quote highlighting, chart annotation, split comparison and a cutout study. Add one of these recipes to a compose scene. Anchor the entrance with `in` and the emphasis with `emphasizeAt`. Set `reducedMotion: true` to hold the art still. Charts require one shared unit for their numeric values.

Markup takes the exact supplied passage and a case-sensitive highlight. Strict evidence scenes also check that the passage occurs in the cited excerpt. Art scenes label the supplied still or bundled fallback as an illustration. To try a different image, place an original PNG at the example's `media/workshop.png` in a local episode or upload it using the Studio media slot. Crop and attribution follow the existing slot. Regenerate the [three-aspect frame sheet](assets/series-editorial-recipes.jpg) with `node --import tsx scripts/series-story-frames.ts examples/series/storyboards/print-room-notes.json editorial.jpg`.

### Question-led essay

Start **Question-led essay** in the Studio compiler and replace the question, observation and takeaway. The starter includes a mechanism and a counterpoint. Import the [courtyard seating](../examples/series/storyboards/essay-courtyard.json), [cache timing](../examples/series/storyboards/essay-cache.json) or [kettle timing](../examples/series/storyboards/essay-kettle.json) example through the same JSON or MCP workflow. The measurements and field notes in all three are synthetic.

Set `pack.essayCut` to `chaptered` for the complete sequence and the timed `chapters.json` sidecar, or `short` to omit optional uncited illustration asides. The compiler explains each omission and preserves claim-bearing scenes, figures, units and source notes. Use `staging.locked: true` on a scene with a stable key to preserve manual edits when recompiling. Built-in artwork fills missing optional media slots. [Rendered courtyard essay in three aspects](assets/series-question-led-essay.jpg).

### Worked maths

Set `staging.math` on a narrated beat to build a checked [linear equation](../examples/series/storyboards/math-equation.json), [area decomposition](../examples/series/storyboards/math-area.json) or [sampled graph](../examples/series/storyboards/math-plot.json). The first spoken line asks the question. `hold` sets the response interval before the first worked step. Preview or export through the Series compiler or scoped MCP.

The expression grammar accepts decimal numbers, `x`, parentheses, unary signs and `+ - * / ^`. Powers associate right to left, ahead of unary minus. Exponents must be integers from −8 to 8. Values must be finite and within ±1,000,000. A graph supplies two to eight increasing x positions, expected y values and both axis labels. A zero linear coefficient, a mismatched answer or an undefined operation yields an editing error. A freeform `note` appears as an unchecked creator annotation.

### Algorithm, memory and cache traces

Set `staging.trace` to run the bounded [binary search](../examples/series/storyboards/trace-search.json), replay [recorded assignments](../examples/series/storyboards/trace-memory.json) or simulate a [cache](../examples/series/storyboards/trace-cache.json). Binary search displays low, mid, high, the probed value and the terminal result. Variable events contain the one-based source line, variable and recorded value. Source listings are rendered as text. Cache events show the ordered least-recently-used state and the path followed by each request.

The Studio preview offers **Previous step** and **Next step** on lesson boards. Both pause playback on the selected spoken line. A scoped MCP client can request preview frames at the same cue times. Set `style: "character"` for the [presenter version](../examples/series/storyboards/trace-cache-presenter.json) using the same event stream.

### Language practice and knowledge checks

Use a [vocabulary card](../examples/series/storyboards/practice-vocabulary.json), [two-speaker exchange](../examples/series/storyboards/practice-dialogue.json) or [concept quiz](../examples/series/storyboards/practice-concept.json). Supply an analogy, example, recall prompt, exact answer and explanation. Adjust `hold` and `repetitions` in the storyboard. Captions keep the supplied spelling, while `pronunciation` controls the local answer reading. An individual dialogue turn may use `say`.

The bundled Series phonemizer speaks English. For non-English practice, supply your translation, an explicit English `pack.practiceFallback` voice and a pronunciation. Studio and MCP use the same compiler. The compiler checks the visible text against the bundled DM Sans and Devanagari glyphs and verifies the selected local voice. Export readiness also checks the installed model and voice files. There is no translation service in this workflow.

### Offline vector geography

Open **Geo Stories** in Create or Series. Choose **Load example** for the paper boat crossing from Helsinki to Tallinn, or type a name in **Search places**. Check the region and coordinates before choosing a match. Use the arrow keys and Enter, or select **Enter coordinates** to name a place outside the atlas. Add up to eight stops, edit the title and narration, and choose the map style and frame.

**Play map** runs a silent captioned draft using the local preview kit. Drag the playhead or use the arrow keys. No save, voice model or external request is needed. **Save and preview** creates the editable episode. If saving fails, keep the dialog open and retry. Find the saved title again in Video library or Recent.

#### Compare a map plan

Paste the compact [paper-plane flight](../examples/series/storyboards/geo-fold.json) into **Storyboard or cut JSON** and choose **Preview compilation**. Expand each **Map plan**. The same plan appears in the `geography` array from `create_series_episode` with `storyboard` and `dryRun: true`. For a local file, run the first command below. The second starts an isolated Studio, checks the CLI, HTTP and MCP responses, corrects an ambiguous stop and reopens one disposable draft.

```bash
node --import tsx scripts/series-compile.ts examples/series/storyboards/geo-fold.json --geo
node scripts/series-fixture-studio.mjs verify-geo-plans.mjs
```

Each record identifies a scene and element. Compare longitude before latitude, the dates or years, the scene’s draft start in the episode and cue times within that scene. Actual narration can change those times. The CLI prints an empty array for a story without maps. Studio and MCP omit the field. Use only trusted local inputs. Keep private information out of labels, claims and scripts. A full compile returns your editable source.

If a place has two matches, supply the offered ID or a three-letter `region` alongside `place`. For Vancouver, use `CAN` or `USA`. Restore a missing frozen source with its original revision, or replace the layer and citation together. Fix the first reported fields and repeat the preview. Feedback is capped at twenty items.

#### Watch a Geo story

On **Series**, **Templates** or **Examples**, move along the Geo Stories row with Tab or the arrow buttons. Open **Eastbound to the West** and select **Play story** to fly with the paper plane. Focus the playhead and use the arrow keys to scrub across the date line. Home and End jump to the first and last frame. Timing is a silent draft estimate. Reduced motion follows your device preference for playback.

Read the source summary and requirements. **Create editable copy** saves a separate, editable episode. You can still open it if the poster or player fails. On the website, the **Geo Stories** section in the gallery also offers the original Storyboard v1 JSON. Save it locally and open the JSON in Studio. Both paths work without a writer.

#### Remix a story

1. Watch a short and choose **Remix story**. Read the opening question, each scene’s map cues and the original source obligations. Edit the narration. Keep any highlighted trigger words to preserve their timing. **Save remix** creates an independent draft of the same subject. Recheck new claims in **Geo sources**.
2. The optional **Storyboard v1 prompt** uses the installed example only. Copy it to a writer only if you want new wording. It excludes your script edits and client details. Review any output before using it.
3. For another subject, choose **Change subject**. The old locations, dates, observations and citations appear as a replacement checklist. Start with a fresh illustrated map. Choose new places, a title, narration and a channel name. The new route rebuilds its motion from those stops. A data or history example supplies the look. Add new observations, outlines and citations in the editor before making claims.
4. Choose **Save and preview**. Reopen the episode to compare it with **Source example**. **Next episode** starts empty with the channel’s defaults. **Draft a season** prepares two more place stories. Choose a place for each, edit the scripts and choose **Check season**, then **Save drafts**. Open either episode to add its evidence. A retry keeps completed drafts.

#### Keep a Geo channel

Choose **Start a channel** in Geo Stories. Give it a name, handle and accent, then choose the frame, label treatment, map style, motion preference and local voice. Save the first episode. Its channel ID and profile revision travel with the episode. Shows with identical names have separate IDs.

In **Series**, check the handle on the channel card and select **Next episode**. Enter a new subject. The new draft starts without stops, photographs, tables, rights claims or approvals. Choose any files again and check the source credits. Leave **Update channel defaults** clear for a one-off change. Select it to start future episodes from the revised defaults. Earlier episodes keep their recorded profile.

For a batch, use a distinct season key per campaign, pin the same channel ID and set each later episode’s `sequelOf` to the previous entry key. Check the season before running. If a file is missing, restore the permitted original to the affected episode, verify the digest and retry.

#### Direct a saved map

1. In **Scenes**, select a map by its headline. Edit **On-screen headline** or a spoken line independently. The headline updates the map inside the selected scene. Move stops with the arrow buttons. Existing focus and flight cues follow their stops. Remove a linked cue before deleting its stop.
2. Choose auto framing, route framing or a manual center and zoom. Pick the projection, style and labels. Use **Add camera cue** to choose a stop, line, optional spoken word and duration. Use the map playhead to scrub, or choose **Reduced motion**. The isolated map preview uses draft timing. Use the episode preview to see manual placements, local imagery, branding and multi-line narration together.
3. Expand the layer controls to highlight regions or review a local CSV or JSON before applying it. Choose a date or step through a range. Check the source digest and review any changed reference in **Geo sources**. Advanced overlays retain their own editable fields. In dated panels, change the year within the record’s validity interval and select **Apply dates**.
4. Use **Undo edit** and **Redo edit** before saving. Reopen from Recent and check the map and narration. The expanded visual JSON remains editable, including custom element placement.

Use `scenes[].staging.map` in Storyboard v1. Try [The folding ocean](../examples/series/storyboards/geo-story.json) or paste this one-scene example in **Compact storyboard JSON**.

```json
{
  "version": 1,
  "title": "A postcard",
  "pack": { "id": "recipe-explainer", "version": 1 },
  "scenes": [
    {
      "type": "statement",
      "headline": "Postcard",
      "narration": "Find Suva on the map.",
      "staging": {
        "map": {
          "dataset": "natural-earth-5.1.2",
          "title": "Suva",
          "projection": "mercator",
          "center": [178, -18],
          "zoom": 24,
          "regions": ["FJI"],
          "stops": [{ "place": "Suva" }]
        }
      }
    }
  ]
}
```

A center of `[178, 98]` reports `/scenes/0/staging/map/center/1` and asks for latitude from −90 to 90. Use either the typed map or a manual composition in a scene.

Open `examples/series/storyboards/vector-atlas.json` in the compiler or submit
the same JSON to scoped MCP. The `vector-map` recipe accepts longitude/latitude,
a center, zoom 1–48, equirectangular or Mercator projection, and up to eight
ordered stops. Select duplicate names using the numeric place IDs in the
validation error. A point with a supplied label also works. Region highlights
use the bundled three-character Natural Earth codes. Every stop appears in the
key even when labels crowd together. Reduced motion shows the complete route.
Existing `atlas` elements retain their original appearance.

Search runs locally. Select a unique ID or pair a name with a region, for example `{"place":"Vancouver","region":"CAN"}`. If two places share a region, such as Suzhou in China, select the ID. For an unlisted place use `{"point":[180,-16],"label":"Crossing"}`. The atlas covers selected settlements and simplified regional outlines, with no street detail or address lookup. Mercator stops at ±85.05113°.

Set `fit` to `auto` to include highlighted regions and stops or `route` for stops alone. The map fits the shortest longitude span, including across the date line. Switch to `manual` or omit `fit` to restore the saved center and zoom.

The pinned dataset contains 242 regions and 1,251 places. Atlas scenes load
362,242 bytes of geometry. On a local x64 macOS run with Node 24.18.1, the median
of 25 warm VM evaluations was 0.45 ms for the geometry and 13.60 ms to construct
a full world SVG at 1400 × 720. These figures exclude browser paint, disk reads
and voice synthesis. Attribution and rebuild instructions are in
[Licensing](LICENSING.md#local-vector-atlas).

Choose a per-scene `style` of `political` for country colors, `physical` for illustrative coastal relief, `vintage` for a paper chart or `dark` for a night crossing. Leave it out for the original atlas. Style changes keep all geographic and spoken cues in place.

Styled and auto-fit maps reserve a numbered key below the geography. With `labels: "full"` names also appear beside unobstructed pins. With `labels: "compact"` the key carries the names. Overlapping pins favor the current stop, marked with a diamond in the key. Reduced motion holds the route and lists every stop at once.

#### Move with the narration

Use `staging.map.camera` for geographic moves. Each cue takes `dur` in seconds and `at` as a scene time or a spoken line. For example, on the last scene of **The folding ocean** try this sequence.

```json
[
  { "kind": "focus", "stop": 0, "zoom": 36, "at": 0, "dur": 0.7 },
  { "kind": "hold", "at": 0.7, "dur": 0.5 },
  {
    "kind": "pan",
    "center": [-172, -14],
    "at": { "line": 0, "word": "Moving" },
    "dur": 1.2
  },
  { "kind": "zoom", "zoom": 24, "at": 3.5, "dur": 0.5 },
  { "kind": "fit-route", "at": { "end": -1.2 }, "dur": 1 }
]
```

Line and stop indices start at zero. Match the exact phrase. Word cues use measured timing when available and a text-position estimate in a silent draft. Leave the camera empty for a static frame. Reduced motion keeps the initial framing. A timed journey with a fit-route cue holds the whole route instead. The camera changes geography inside the map, leaving captions and the screen layout in place.

For a globe opening, set `flight` to `{"stop":0,"at":0.5,"dur":2,"returnAt":{"end":-2.5}}`. Give the scene enough narration or hold time for both moves. Omit `returnAt` to end on the regional map. The globe faces the selected stop and hands off to that point at the saved zoom. Geographic cues start no earlier than arrival. Reduced motion cuts between held views. The sphere uses the same pinned coastlines, including on the Pacific side.

To draw a route, add `journey` to a map with at least two stops. This example leaves the first island at two seconds and traces Samoa on arrival.

```json
{
  "kind": "illustrative",
  "arrows": true,
  "legs": [{ "at": 2, "dur": 1.8, "hold": 0.6 }],
  "borders": [{ "region": "WSM", "at": 3.8, "dur": 0.8 }]
}
```

Supply one leg per consecutive pair. A hold delays the next departure. Allow enough time for all legs and pauses. To trace only a border, use an empty leg list with at most one stop. A recorded track requires a measured route source. Straight segments connect the supplied points and do not imply a navigable route.

#### Align local imagery

Add a static, north-up, non-interlaced 8-bit PNG to the episode's `media/` folder. Use a maximum of 4096 × 4096 pixels and 20 MiB. Export without embedded profiles, compressed metadata or animation. Set `map.raster` with `file`, `sha256`, `credit`, `rights`, `kind` (`satellite`, `relief` or `synthetic`), the same `projection` as the map and `extent` in west, south, east, north order. A west value greater than east wraps across 180°. Use an extent covering every stop and the manual center. Vector geography remains outside the image.

To test without real imagery, run `node scripts/geo-sample.mjs` from the repository root. It writes a new `media/pacific-grid.png` without overwriting a file. Copy it into the saved episode's media folder and paste the printed object into the last map in **The folding ocean**. Its vertical stripe marks 180°. Try a pan or zoom. A missing, changed or misaligned source stops rendering. Restore the exact file, review a replacement and update its digest, or add `"fallback":"vector"` within `raster`. The latter displays a labeled vector view until the original comes back. The draft retains the selection.

#### Import a dated map table

Preview [fictional weather readings](../examples/series/geo/fictional-weather.csv) offline with this command.

```sh
node --import tsx scripts/series-table-import.ts --geo examples/series/geo/fictional-weather.csv
```

Use CSV or a JSON array of flat records. Each row needs `date` (YYYY-MM-DD), `sourceId`, `unit`, `value` and either `region` or `lon`, `lat`, `label`. Use one unit and source per table. Explicitly mark missing values with `NA` in CSV or `null` in JSON. A blank is an error. Supply at most 240 observations in 128,000 bytes. The report lists one-based data rows, excluding the header. Correct all errors before replacing the old table.

The command prints a sorted snapshot to standard output and the match report to standard error. Save a successful result to a **new** file. Pass the previous snapshot as the last argument to check whether the original bytes changed. Paste the snapshot under `staging.map.data` and copy its `sourceId` and `sha256` to the data layer reference and corresponding frozen evidence. The project reads the snapshot offline. A digest compares source bytes, without verifying the measurements.

Set `measure` to `total`, `density`, `rate`, `anomaly` or `value`. Try [the synthetic population density table](../examples/series/geo/fictional-density.json) with `measure: "density"`. Each region is shaded by its supplied value. Labeled coordinates use bounded circles. Use `fit: "auto"` to include the observation locations. Select `date` from the table or omit it for the earliest observation.

Open [Weather and trade](../examples/series/geo/weather-flow.json) for two illustrative scenes. Replace the single date with `playback` and choose the first and last dates, `at` (seconds or a spoken cue) and `secondsPerDate`. The map steps through supplied dates only, holds each frame and marks gaps. Include a null row for a day without readings. Reduced motion holds the last date and compares the first and last values.

For trade, migration or transport choose `flow` instead of `journey`. Set the common `unit`, `at` and drawing duration `dur` in seconds. Each of up to four links has zero-based stop indices `from` and `to` and a positive `amount`. Wider arrows mean larger quantities within this map. Opposite directions take separate arcs. Routes and drawing time are illustrative. Reduced motion displays the complete comparison.

The legend stays fixed across dates and zooms. Nonnegative series start at zero. Signed readings and anomalies use equal limits on either side of zero. Missing readings have their own symbol. No neighboring values are interpolated, summed or converted into rates. Supply values rounded to the precision of the source.

#### Credit a map layer

The basemap always carries its edition and hashes. Add a record to `pack.evidence.sources` with `id`, `title`, `author`, `revision` (or `publishedAt`), `attribution`, `rights`, `excerpts` and a lowercase SHA-256 `sha256` for files. Reference it in `staging.map.sources`, for example `[{"layer":"route","sourceId":"log","revision":"v1","kind":"illustrative"}]`. Repeat the digest on the reference when present. Use one reference per layer.

For `measured` and `reconstructed` layers link the original excerpt through a reviewed scene claim. Mark fictional material `illustrative` and gaps `unknown`. Strict review blocks missing or changed evidence, uncertain coverage and unsupported claims. Drafts report the field to repair. A source card keeps the map in view. Find full records under `mapCredits` in the project's local `bibliography.json`.

#### Review and repair geographical sources

Open **Geo sources** on an expanded episode. Look over each date, unit, status, source edition and rights statement. Review checks the supplied references. A person still needs to check the claims and permissions.

1. Open a flagged field. Restore the original `evidence.sources` record or replace it with a reviewed edition. Match the layer’s ID, revision and file digest. For a new table, update the frozen rows and data source together.
2. Keep claims linked to the original excerpts. Record a reviewed claim only after checking it. The scene’s narration, stops and camera remain separate from the source.
3. Check warnings again, enable strict review when ready, save and reopen. A broken historical reference always blocks saving. A missing citation on a map is a warning in a draft and blocks strict review. Disputed and reconstructed records stay labeled even when the references resolve.
4. Inspect the short on-screen credit, then open `bibliography.json` and the media credits for the full citation. Geo projects omit private source passages from the exported bibliography. In a shared creator copy, restore withheld research from the original project and review it before reuse.

For [client handoff](GETTING_STARTED.md#plan-and-deliver-a-post), save a delivery package from the approved render. The creator bundle contains editable scenes and can include the original observations. The smaller client package carries public references, revisions, dates and checksums. Studio checks the stored map and kit identity alongside the video checksum. New footage, a changed map credit or a changed brand needs another review. Missing records or explicitly restricted client rights block delivery.

### Dated documentary panels

The `dated-history` recipe in `examples/series/storyboards/river-archive.json`
takes a territory, journey or family sequence. Each cue specifies a year, a
fraction of the scene from its entrance, a status and an original source/excerpt
ID in the frozen evidence. Years increase along the timeline. Territory cues
include an inclusive validity interval and a creator-supplied longitude/latitude
outline. Mark a gap `unavailable` to show the missing outline explicitly.
Family records name their parents by ID. Journeys show illustrative lines
between dated stops. Exported `bibliography.json` includes the dated credits
and uncertainty for every cue. This example uses a fictional archive.

Try [The Ink Channel](../examples/series/geo/ink-channel.json) to see the difference between a disputed leg (red dashes), a reconstruction (blue dots) and an unknown interval. On journeys, give both `from` and `to` to date an interval or just `year` for a single observation. For missing years omit `point` or `outline`, set `status` to `unavailable` and cite the record that identifies the gap. The next leg starts fresh. Outlines accept 3–128 points, with no crossings or repeated vertices apart from closing the ring. The map uses the supplied record alone, including at the date line.

#### Compare the same ground

In [Lantern City](../examples/series/geo/lantern-city.json) open the first scene’s `dated-history` element. Its `history.comparison` fixes the west, south, east and north edges for every date. Give a west edge greater than the east edge to cross the date line. Each supplied outline or route point must fall inside the same window. This keeps a bigger shape from shrinking to fit on the next cue.

- Use `split` to compare the opening record with each later cue.
- Set `mode` to `expansion` for a sequence of dated steps or `highlight` to draw attention to the change. Add a short `annotation` to a later observation. Each frame keeps its own status and citation.
- Set `reducedMotion` inside `comparison` to `true` to hold the first and last records together.

The dated panel takes supplied outlines or route observations. For aligned local images use [map imagery](#align-local-imagery) in separate scenes with matching extent, projection, center and zoom. Keep each image’s rights and digest with its scene.

### History, biography and geography presets

The gallery includes three stories for each documentary format. Open **Paper
across the estuary** to follow a trade journey, **Ira and the inking wheel** for
an invention, or **A town beyond the canal** for a city's growth. Each compact
example in `examples/series/storyboards` includes the original fictional
record, a labelled reconstruction, a dated object and a before-and-after view.
Set `pack.documentaryStyle` to `vintage` or `editorial` to restyle the panels.
The `object` media slot accepts a local still, its focal point and attribution.
Without a still, it draws the bundled object. The project includes frozen source
notes in `bibliography.json` and media attribution in `assets/media/credits.json`.

### Fixed-step experiments

The checkout example opens a counter on tick eight. Try it in Studio's compact
JSON panel, expand **Experiment results**, or run
`node --import tsx scripts/series-compile.ts examples/series/storyboards/checkout-experiment.json --experiments`.
Scoped `create_series_episode` with `dryRun: true` returns the same local event
log, per-tick metrics, assumptions and checkpoints. Counts and event order
depend on the seed and inputs. At each tick the intervention applies first,
followed by arrivals and service. The model limits each experiment to 120 ticks
and 64 agents, with at most eight experiments per episode. The event and metric
hashes support reproducibility comparisons. They are 32-bit FNV-1a fingerprints.

The other experiment storyboards are `traffic-slowdown`, `rumour-ring` and
`probability-draws`. The road allows one car per cell and moves from the
previous tick's occupancy. The fictional rumour travels to immediate neighbours
of each new sharer. The probability model draws independent trials with
replacement. Edit `change` to set the single intervention. The numeric table
under **Experiment results** shows the same values as every frame.

### Data stories

The `data-story` recipe accepts a local table or one or two seeded experiments.
Start with `field-table`, `club-growth` or `queue-comparison` in
`examples/series/storyboards`. Switch `chart.view` between `line`, `ranked`,
`map` and `comparison`. A comparison uses two series. A map also requires the
bundled region code for each series. The ledger keeps both equal ranks, signed
values and explicit missing observations. Each mark refers to its source row
or to the experiment event hash, metric and tick.

To import CSV, run `node --import tsx scripts/series-table-import.ts table.csv`
and place the resulting object in `chart.source`. The required headers are
`period,name,value`. Optional columns are `unit` and `region`. Empty values
remain missing. Compatible mass, length, time and energy units convert to the
declared display unit. Custom units must match. Alternatively supply CSV text
directly in a source with `kind: "csv"` and `text`.

### Investigation and puzzle pack

**Case files** includes an invented stamp mystery, a shelf-order logic puzzle
and an investigation of a supplied synthetic refill log. Open the gallery starter
or submit its compact JSON via `create_series_episode`. Each clue has a stable
ID and can require earlier clues. Link the solution to visible IDs. Choose a
response hold before the answer. Factual investigations require frozen reviewed
claims, while invented stories are labelled on the board. Mark a clue
`redacted: true` to discard its text from the public episode and saved authoring
JSON. Keep the private original locally if you need it. The cover uses local
illustration when a creator image is absent.

### Everyday comic stories

Use `pack.id: "everyday-comic"` and set `pack.comicStyle` to `panels` or `character`. The speaker, narration, following turns and caption timings are shared. Panel scenes accept up to 200 characters per turn. Each pair appears in reading order on its spoken cues and the final reaction follows the last turn. Use `staging.evidence.kind` to distinguish opinion, dramatization and reviewed claims. Open **The pencil test**, **The last seat** or **The meeting about meetings** in the Series gallery.

### Business and concept notebook

Freeze the supplied notes in `pack.evidence.sources`. Cite the original excerpt for direct quotation and label the following interpretation as commentary. The gallery includes a monthly studio subscription ledger, an original summary about buffers and a worked decision about a reversible trial. Use `staging.subscription` for a hypothetical full billing month. Enter account counts and prices in minor units of USD, EUR or GBP. The compiler reconciles the total before it writes the narration or chart.

### Science and scale lab

Use `staging.science` for a shared-scale comparison, a magnified sequence or an illustrative point-particle box. Every snapshot has a spoken cue. `pack.motion: "reduced"` selects discrete snapshots. The figures retain their original measurements in the legend when an object is too small or large to draw. The planetary fixture freezes the mean radii of Earth and Mars. The other examples use original workshop measurements and a seeded idealized model. [JPL planetary physical parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html)

### Channel profiles and sequels

Start from [Clock shop](../examples/series/channels/clock-shop-episode.json) or [Field team](../examples/series/channels/field-team-episode.json). The compact source embeds the public profile revision in `pack.channel.profile`. Set `pack.id` to `channel-default` to use its preferred pack. Scene look overrides episode look, which overrides channel defaults. Episode cast and caption choices also take precedence. The compilation report includes effective settings and the ending state. Open **Channel** in the preview to save its revision locally.

Pass the preceding result's `channel.continuation` as `pack.channel.previous` to carry prop ownership, relationships, unanswered questions and the next number. Use `ask` and `resolve` to update questions. Use `reset: true` for an intentional break in continuity. Existing episodes retain their original embedded profile.

Manage revisions with `node --import tsx scripts/series-channel.ts action.json` or `create_series_episode` with the same action under `channel`. Actions are `{"action":"list"}`, `{"action":"get","id":"clock-shop","revision":1}` and `{"action":"save","profile":...}`. Exporting a revision returns the selected public cast, voices, appearance, palette, set, captions and continuity. Keep media files in episode slots or character bundles.

### Compile a season

Open **Series → From a sheet → Compile a season manifest** or use the local CLI. Check the [five-episode manifest](../examples/series/seasons/studio-season.json) with `node --import tsx scripts/series-season.ts check examples/series/seasons/studio-season.json`. Change `check` to `run` to compile the independent valid episodes. Each row reports its pinned source and dependency revision, output path, estimated duration and errors. A sequel inherits the previous channel state. Set `maxSeconds` for the total season and `concurrency` from 1 to 3. Only predecessors may appear in `after` or `sequelOf`.

Use `status RUN_ID`, `cancel RUN_ID` and `resume RUN_ID [ENTRY ...]`. Cancellation preserves completed outputs. A revised manifest gets a new run ID. Unchanged independent episodes reuse their checked JSON, while edited sources and their dependants receive new episode IDs. Open any generated episode for manual changes and local rendering. The manifest and progress database live under `media/series-seasons`.

### Make editorial cuts from one master

Paste a cut specification into the new episode's JSON panel or use `node --import tsx scripts/series-cut.ts examples/series/cuts/shelf-spanish.json --episode`. The [short](../examples/series/cuts/shelf-short.json), [square summary](../examples/series/cuts/shelf-square.json) and [Spanish cut](../examples/series/cuts/shelf-spanish.json) share the same master. Select scene keys in master order and keep the opening and conclusion. Set `sourceRevision` to the hash from a previous preview to guard against stale inputs. Inspect the diff and save the cut as a new episode.

Spanish local speech accepts supplied translations and frozen IPA for each spoken line. The bundled example uses the installed `ef_dora` Kokoro voice and original IPA generated with Spanish eSpeak NG during authoring. Playback and export use that JSON directly. An optional per-actor voice map retains cast identities. Translate screen text by its path. Preserve numbers, units, source labels and credits. Review duration and caption warnings before rendering.

### Production review

Open **Fix layout → Production review of the saved episode**, or run `node --import tsx scripts/series-production-review.ts examples/series/review/toast-timing.json --no-frames`. The check uses draft speech timing, declared cast geometry, the number of visual elements, decoded slot dimensions and frozen source records. It flags openings longer than two seconds, three consecutive matching shots, two prior episodes with the same shot sequence, faces below 3.5% of frame height, captions above 22 characters per second, empty compositions, media below half display resolution, mismatched continuity states and unresolved citations. Branding frames and specified holds have separate handling. Each result identifies its scene, time range, observed value, threshold and JSON pointer.

Supply up to twelve saved episode IDs in `priorEpisodes` to compare a season. Record an intentional choice with `overrides: [{scene, rule, reason}]`. The scoped `review_series_episode` tool accepts these options under `production`. Pages contain up to four findings with representative draft JPEGs. Use `nextOffset` or request `frames: false`. Review the proposed opening-silence change, then supply the same options, its `revision` and top-level `apply: true` to save and rerun. Source checks report gaps in the supplied records. Editorial judgment stays with the creator.

The [local SDK transcript and capability matrix](MCP.md#local-series-production-transcript) cover discovery through export, including reconnecting to a render by request key and job ID.

### Portable creator bundles

To get the video directly, choose **Library → Completed → Download MP4**.
For the full set, open **Render** and select **Export creator bundle**.
Choose **Open bundle folder** or **Download individual files**.

The bundle contains the files for the selected render. The same export is available through `render_series_episode {jobId, bundle: true}`. The returned folder and file list point to local storage. It contains the finished MP4, alternate thumbnails, subtitles in SRT and WebVTT, the transcript, title, description, credits, settings, review and a SHA-256 manifest. Subtitle times come from the finished voice track. Reels exports include cover and profile-grid crops.

`input.json` holds the saved compact source when available, or the original expanded input for a manually authored episode. `episode.json` pins the effective aspect, captions and editable scenes. Open this file in the Series JSON editor or pass it to `save_series_episode`. To verify a copied bundle before importing it as a new episode:

```sh
node --import tsx scripts/series-bundle.ts check /path/to/bundle
node --import tsx scripts/series-bundle.ts import /path/to/bundle
```

The manifest lists creator media or artwork that needs replacement. Supply those files with permission when remixing. Repeating the export checks the existing files. A modified file or unrelated destination causes an error and preserves its contents. Jobs rendered before voiced timings were retained need a fresh render to make a bundle.

### Reproducible pack gallery

The 35 installed formats each have three synthetic productions. The [nine directed templates](#directed-templates) are additional examples. Each contact sheet follows the story order from top to bottom and the listed aspect order from left to right. Open **New → From a format → Reproducible stories** to inspect them in Studio. The [machine-readable catalog](../examples/series/gallery/catalog.json) records all source, episode and frame paths.

| Pack and frames                                                                  | Supported aspects | Story 1                                                                                                                                                                                   | Story 2                                                                                                                                                                           | Story 3                                                                                                                                                                        | Optional inputs      |
| -------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| [explainer](../examples/series/gallery/explainer/frames.jpg)                     | 16:9              | [The lantern walk](../examples/series/gallery/explainer/lantern-walk.json) · [expanded](../examples/series/gallery/explainer/lantern-walk.episode.json)                                   | [The parcel desk](../examples/series/gallery/explainer/parcel-desk.json) · [expanded](../examples/series/gallery/explainer/parcel-desk.episode.json)                              | [The seed swap](../examples/series/gallery/explainer/seed-swap.json) · [expanded](../examples/series/gallery/explainer/seed-swap.episode.json)                                 | Bundled example only |
| [recipe-explainer](../examples/series/gallery/recipe-explainer/frames.jpg)       | 16:9, 9:16, 1:1   | [Two garden beds](../examples/series/storyboards/math-area.json) · [expanded](../examples/series/gallery/recipe-explainer/math-area.episode.json)                                         | [A second checkout](../examples/series/storyboards/checkout-experiment.json) · [expanded](../examples/series/gallery/recipe-explainer/checkout-experiment.episode.json)           | [Two field stations](../examples/series/storyboards/field-table.json) · [expanded](../examples/series/gallery/recipe-explainer/field-table.episode.json)                       | image                |
| [teaser](../examples/series/gallery/teaser/frames.jpg)                           | 16:9              | [The lantern walk](../examples/series/gallery/teaser/lantern-walk.json) · [expanded](../examples/series/gallery/teaser/lantern-walk.episode.json)                                         | [The parcel desk](../examples/series/gallery/teaser/parcel-desk.json) · [expanded](../examples/series/gallery/teaser/parcel-desk.episode.json)                                    | [The seed swap](../examples/series/gallery/teaser/seed-swap.json) · [expanded](../examples/series/gallery/teaser/seed-swap.episode.json)                                       | Bundled example only |
| [stickman-skit](../examples/series/gallery/stickman-skit/frames.jpg)             | 16:9, 9:16, 1:1   | [The second cup](../examples/series/storyboards/second-cup.json) · [expanded](../examples/series/gallery/stickman-skit/second-cup.episode.json)                                           | [The quiet bell](../examples/series/storyboards/acting-comedy.json) · [expanded](../examples/series/gallery/stickman-skit/acting-comedy.episode.json)                             | [The folded square](../examples/series/storyboards/acting-classroom.json) · [expanded](../examples/series/gallery/stickman-skit/acting-classroom.episode.json)                 | cast                 |
| [chat-story](../examples/series/gallery/chat-story/frames.jpg)                   | 9:16, 16:9, 1:1   | [The lantern walk](../examples/series/gallery/chat-story/lantern-walk.json) · [expanded](../examples/series/gallery/chat-story/lantern-walk.episode.json)                                 | [The parcel desk](../examples/series/gallery/chat-story/parcel-desk.json) · [expanded](../examples/series/gallery/chat-story/parcel-desk.episode.json)                            | [The seed swap](../examples/series/gallery/chat-story/seed-swap.json) · [expanded](../examples/series/gallery/chat-story/seed-swap.episode.json)                               | cast, image          |
| [story-narration](../examples/series/gallery/story-narration/frames.jpg)         | 9:16, 16:9, 1:1   | [The lantern walk](../examples/series/gallery/story-narration/lantern-walk.json) · [expanded](../examples/series/gallery/story-narration/lantern-walk.episode.json)                       | [The parcel desk](../examples/series/gallery/story-narration/parcel-desk.json) · [expanded](../examples/series/gallery/story-narration/parcel-desk.episode.json)                  | [The seed swap](../examples/series/gallery/story-narration/seed-swap.json) · [expanded](../examples/series/gallery/story-narration/seed-swap.episode.json)                     | video                |
| [quiz](../examples/series/gallery/quiz/frames.jpg)                               | 9:16, 16:9, 1:1   | [The lantern walk](../examples/series/gallery/quiz/lantern-walk.json) · [expanded](../examples/series/gallery/quiz/lantern-walk.episode.json)                                             | [The parcel desk](../examples/series/gallery/quiz/parcel-desk.json) · [expanded](../examples/series/gallery/quiz/parcel-desk.episode.json)                                        | [The seed swap](../examples/series/gallery/quiz/seed-swap.json) · [expanded](../examples/series/gallery/quiz/seed-swap.episode.json)                                           | Bundled example only |
| [top-n](../examples/series/gallery/top-n/frames.jpg)                             | 9:16, 16:9, 1:1   | [The lantern walk](../examples/series/gallery/top-n/lantern-walk.json) · [expanded](../examples/series/gallery/top-n/lantern-walk.episode.json)                                           | [The parcel desk](../examples/series/gallery/top-n/parcel-desk.json) · [expanded](../examples/series/gallery/top-n/parcel-desk.episode.json)                                      | [The seed swap](../examples/series/gallery/top-n/seed-swap.json) · [expanded](../examples/series/gallery/top-n/seed-swap.episode.json)                                         | Bundled example only |
| [data-race](../examples/series/gallery/data-race/frames.jpg)                     | 16:9, 9:16, 1:1   | [The lantern walk](../examples/series/gallery/data-race/lantern-walk.json) · [expanded](../examples/series/gallery/data-race/lantern-walk.episode.json)                                   | [The parcel desk](../examples/series/gallery/data-race/parcel-desk.json) · [expanded](../examples/series/gallery/data-race/parcel-desk.episode.json)                              | [The seed swap](../examples/series/gallery/data-race/seed-swap.json) · [expanded](../examples/series/gallery/data-race/seed-swap.episode.json)                                 | table                |
| [iceberg](../examples/series/gallery/iceberg/frames.jpg)                         | 16:9, 9:16, 1:1   | [The lantern walk](../examples/series/gallery/iceberg/lantern-walk.json) · [expanded](../examples/series/gallery/iceberg/lantern-walk.episode.json)                                       | [The parcel desk](../examples/series/gallery/iceberg/parcel-desk.json) · [expanded](../examples/series/gallery/iceberg/parcel-desk.episode.json)                                  | [The seed swap](../examples/series/gallery/iceberg/seed-swap.json) · [expanded](../examples/series/gallery/iceberg/seed-swap.episode.json)                                     | Bundled example only |
| [whiteboard](../examples/series/gallery/whiteboard/frames.jpg)                   | 16:9, 9:16, 1:1   | [The lantern walk](../examples/series/gallery/whiteboard/lantern-walk.json) · [expanded](../examples/series/gallery/whiteboard/lantern-walk.episode.json)                                 | [The parcel desk](../examples/series/gallery/whiteboard/parcel-desk.json) · [expanded](../examples/series/gallery/whiteboard/parcel-desk.episode.json)                            | [The seed swap](../examples/series/gallery/whiteboard/seed-swap.json) · [expanded](../examples/series/gallery/whiteboard/seed-swap.episode.json)                               | Bundled example only |
| [documentary](../examples/series/gallery/documentary/frames.jpg)                 | 16:9, 9:16, 1:1   | [The lantern walk](../examples/series/gallery/documentary/lantern-walk.json) · [expanded](../examples/series/gallery/documentary/lantern-walk.episode.json)                               | [The parcel desk](../examples/series/gallery/documentary/parcel-desk.json) · [expanded](../examples/series/gallery/documentary/parcel-desk.episode.json)                          | [The seed swap](../examples/series/gallery/documentary/seed-swap.json) · [expanded](../examples/series/gallery/documentary/seed-swap.episode.json)                             | image                |
| [calm](../examples/series/gallery/calm/frames.jpg)                               | 9:16, 16:9, 1:1   | [The lantern walk](../examples/series/gallery/calm/lantern-walk.json) · [expanded](../examples/series/gallery/calm/lantern-walk.episode.json)                                             | [The parcel desk](../examples/series/gallery/calm/parcel-desk.json) · [expanded](../examples/series/gallery/calm/parcel-desk.episode.json)                                        | [The seed swap](../examples/series/gallery/calm/seed-swap.json) · [expanded](../examples/series/gallery/calm/seed-swap.episode.json)                                           | Bundled example only |
| [versus](../examples/series/gallery/versus/frames.jpg)                           | 16:9, 9:16, 1:1   | [The lantern walk](../examples/series/gallery/versus/lantern-walk.json) · [expanded](../examples/series/gallery/versus/lantern-walk.episode.json)                                         | [The parcel desk](../examples/series/gallery/versus/parcel-desk.json) · [expanded](../examples/series/gallery/versus/parcel-desk.episode.json)                                    | [The seed swap](../examples/series/gallery/versus/seed-swap.json) · [expanded](../examples/series/gallery/versus/seed-swap.episode.json)                                       | Bundled example only |
| [before-after](../examples/series/gallery/before-after/frames.jpg)               | 9:16, 16:9, 1:1   | [The lantern walk](../examples/series/gallery/before-after/lantern-walk.json) · [expanded](../examples/series/gallery/before-after/lantern-walk.episode.json)                             | [The parcel desk](../examples/series/gallery/before-after/parcel-desk.json) · [expanded](../examples/series/gallery/before-after/parcel-desk.episode.json)                        | [The seed swap](../examples/series/gallery/before-after/seed-swap.json) · [expanded](../examples/series/gallery/before-after/seed-swap.episode.json)                           | Bundled example only |
| [myth-fact](../examples/series/gallery/myth-fact/frames.jpg)                     | 9:16, 16:9, 1:1   | [The lantern walk](../examples/series/gallery/myth-fact/lantern-walk.json) · [expanded](../examples/series/gallery/myth-fact/lantern-walk.episode.json)                                   | [The parcel desk](../examples/series/gallery/myth-fact/parcel-desk.json) · [expanded](../examples/series/gallery/myth-fact/parcel-desk.episode.json)                              | [The seed swap](../examples/series/gallery/myth-fact/seed-swap.json) · [expanded](../examples/series/gallery/myth-fact/seed-swap.episode.json)                                 | Bundled example only |
| [pov](../examples/series/gallery/pov/frames.jpg)                                 | 9:16, 16:9, 1:1   | [The lantern walk](../examples/series/gallery/pov/lantern-walk.json) · [expanded](../examples/series/gallery/pov/lantern-walk.episode.json)                                               | [The parcel desk](../examples/series/gallery/pov/parcel-desk.json) · [expanded](../examples/series/gallery/pov/parcel-desk.episode.json)                                          | [The seed swap](../examples/series/gallery/pov/seed-swap.json) · [expanded](../examples/series/gallery/pov/seed-swap.episode.json)                                             | Bundled example only |
| [building-blocks](../examples/series/gallery/building-blocks/frames.jpg)         | 16:9              | [The lantern walk](../examples/series/gallery/building-blocks/lantern-walk.json) · [expanded](../examples/series/gallery/building-blocks/lantern-walk.episode.json)                       | [The parcel desk](../examples/series/gallery/building-blocks/parcel-desk.json) · [expanded](../examples/series/gallery/building-blocks/parcel-desk.episode.json)                  | [The seed swap](../examples/series/gallery/building-blocks/seed-swap.json) · [expanded](../examples/series/gallery/building-blocks/seed-swap.episode.json)                     | Bundled example only |
| [home-sitcom](../examples/series/gallery/home-sitcom/frames.jpg)                 | 9:16, 1:1, 16:9   | [The toast timer](../examples/series/storyboards/sitcom-toast.json) · [expanded](../examples/series/gallery/home-sitcom/sitcom-toast.episode.json)                                        | [The spare minute](../examples/series/storyboards/sitcom-clock.json) · [expanded](../examples/series/gallery/home-sitcom/sitcom-clock.episode.json)                               | [A note on the door](../examples/series/storyboards/sitcom-note.json) · [expanded](../examples/series/gallery/home-sitcom/sitcom-note.episode.json)                            | cast, image          |
| [shop-gag](../examples/series/gallery/shop-gag/frames.jpg)                       | 9:16, 1:1, 16:9   | [A toast to the empty cup](../examples/series/storyboards/gag-cup.json) · [expanded](../examples/series/gallery/shop-gag/gag-cup.episode.json)                                            | [The ringing pocket](../examples/series/storyboards/gag-phone.json) · [expanded](../examples/series/gallery/shop-gag/gag-phone.episode.json)                                      | [The open sign](../examples/series/storyboards/gag-sign.json) · [expanded](../examples/series/gallery/shop-gag/gag-sign.episode.json)                                          | cast, image          |
| [classroom-ensemble](../examples/series/gallery/classroom-ensemble/frames.jpg)   | 9:16, 1:1, 16:9   | [A corner meets a corner](../examples/series/storyboards/ensemble-fold.json) · [expanded](../examples/series/gallery/classroom-ensemble/ensemble-fold.episode.json)                       | [The pencil problem](../examples/series/storyboards/ensemble-ruler.json) · [expanded](../examples/series/gallery/classroom-ensemble/ensemble-ruler.episode.json)                  | [Where did the shadow go?](../examples/series/storyboards/ensemble-shadow.json) · [expanded](../examples/series/gallery/classroom-ensemble/ensemble-shadow.episode.json)       | cast, image          |
| [count-and-find](../examples/series/gallery/count-and-find/frames.jpg)           | 9:16, 1:1, 16:9   | [Lantern night](../examples/series/storyboards/count-stars.json) · [expanded](../examples/series/gallery/count-and-find/count-stars.episode.json)                                         | [A leafy path](../examples/series/storyboards/count-leaves.json) · [expanded](../examples/series/gallery/count-and-find/count-leaves.episode.json)                                | [The pebble basket](../examples/series/storyboards/count-circles.json) · [expanded](../examples/series/gallery/count-and-find/count-circles.episode.json)                      | cast, image          |
| [shapes-and-colours](../examples/series/gallery/shapes-and-colours/frames.jpg)   | 9:16, 1:1, 16:9   | [Garden sign](../examples/series/storyboards/shape-garden.json) · [expanded](../examples/series/gallery/shapes-and-colours/shape-garden.episode.json)                                     | [A bright window](../examples/series/storyboards/shape-window.json) · [expanded](../examples/series/gallery/shapes-and-colours/shape-window.episode.json)                         | [Festival flags](../examples/series/storyboards/shape-flag.json) · [expanded](../examples/series/gallery/shapes-and-colours/shape-flag.episode.json)                           | cast, image          |
| [animal-friendship](../examples/series/gallery/animal-friendship/frames.jpg)     | 9:16, 1:1, 16:9   | [A friendly crossing](../examples/series/storyboards/friends-bridge.json) · [expanded](../examples/series/gallery/animal-friendship/friends-bridge.episode.json)                          | [One small seed](../examples/series/storyboards/friends-seed.json) · [expanded](../examples/series/gallery/animal-friendship/friends-seed.episode.json)                           | [A rainy afternoon](../examples/series/storyboards/friends-rain.json) · [expanded](../examples/series/gallery/animal-friendship/friends-rain.episode.json)                     | cast, image          |
| [question-led-essay](../examples/series/gallery/question-led-essay/frames.jpg)   | 9:16, 1:1, 16:9   | [Can shade change where people sit?](../examples/series/storyboards/essay-courtyard.json) · [expanded](../examples/series/gallery/question-led-essay/essay-courtyard.episode.json)        | [Why did the second request finish sooner?](../examples/series/storyboards/essay-cache.json) · [expanded](../examples/series/gallery/question-led-essay/essay-cache.episode.json) | [Does a smaller fill boil sooner?](../examples/series/storyboards/essay-kettle.json) · [expanded](../examples/series/gallery/question-led-essay/essay-kettle.episode.json)     | image, table         |
| [history-archive](../examples/series/gallery/history-archive/frames.jpg)         | 9:16, 1:1, 16:9   | [Paper across the estuary](../examples/series/storyboards/archive-paper-trade.json) · [expanded](../examples/series/gallery/history-archive/archive-paper-trade.episode.json)             | [The first night lamps](../examples/series/storyboards/archive-lamp-post.json) · [expanded](../examples/series/gallery/history-archive/archive-lamp-post.episode.json)            | [The bell at Low Reach](../examples/series/storyboards/archive-tide-bell.json) · [expanded](../examples/series/gallery/history-archive/archive-tide-bell.episode.json)         | image                |
| [biography-portrait](../examples/series/gallery/biography-portrait/frames.jpg)   | 9:16, 1:1, 16:9   | [Ira and the inking wheel](../examples/series/storyboards/portrait-ink-wheel.json) · [expanded](../examples/series/gallery/biography-portrait/portrait-ink-wheel.episode.json)            | [The Vale star index](../examples/series/storyboards/portrait-star-index.json) · [expanded](../examples/series/gallery/biography-portrait/portrait-star-index.episode.json)       | [Lio saves the hill beans](../examples/series/storyboards/portrait-seed-bank.json) · [expanded](../examples/series/gallery/biography-portrait/portrait-seed-bank.episode.json) | image                |
| [geography-fieldbook](../examples/series/gallery/geography-fieldbook/frames.jpg) | 9:16, 1:1, 16:9   | [A town beyond the canal](../examples/series/storyboards/fieldbook-growing-city.json) · [expanded](../examples/series/gallery/geography-fieldbook/fieldbook-growing-city.episode.json)    | [Marsh at Grey Inlet](../examples/series/storyboards/fieldbook-marsh.json) · [expanded](../examples/series/gallery/geography-fieldbook/fieldbook-marsh.episode.json)              | [Walking the orchard road](../examples/series/storyboards/fieldbook-orchard.json) · [expanded](../examples/series/gallery/geography-fieldbook/fieldbook-orchard.episode.json)  | image                |
| [case-files](../examples/series/gallery/case-files/frames.jpg)                   | 9:16, 1:1, 16:9   | [The missing stamp](../examples/series/storyboards/case-lost-stamp.json) · [expanded](../examples/series/gallery/case-files/case-lost-stamp.episode.json)                                 | [One place on the shelf](../examples/series/storyboards/case-shelf-order.json) · [expanded](../examples/series/gallery/case-files/case-shelf-order.episode.json)                  | [Reading a refill log](../examples/series/storyboards/case-water-log.json) · [expanded](../examples/series/gallery/case-files/case-water-log.episode.json)                     | image                |
| [everyday-comic](../examples/series/gallery/everyday-comic/frames.jpg)           | 9:16, 1:1, 16:9   | [The pencil test](../examples/series/storyboards/comic-pencil.json) · [expanded](../examples/series/gallery/everyday-comic/comic-pencil.episode.json)                                     | [The last seat](../examples/series/storyboards/comic-seat.json) · [expanded](../examples/series/gallery/everyday-comic/comic-seat.episode.json)                                   | [The meeting about meetings](../examples/series/storyboards/comic-meeting.json) · [expanded](../examples/series/gallery/everyday-comic/comic-meeting.episode.json)             | image                |
| [concept-notebook](../examples/series/gallery/concept-notebook/frames.jpg)       | 9:16, 1:1, 16:9   | [A month of studio memberships](../examples/series/storyboards/notebook-subscriptions.json) · [expanded](../examples/series/gallery/concept-notebook/notebook-subscriptions.episode.json) | [The empty shelf](../examples/series/storyboards/notebook-buffer.json) · [expanded](../examples/series/gallery/concept-notebook/notebook-buffer.episode.json)                     | [Try the sign for a day](../examples/series/storyboards/notebook-reversal.json) · [expanded](../examples/series/gallery/concept-notebook/notebook-reversal.episode.json)       | image                |
| [scale-lab](../examples/series/gallery/scale-lab/frames.jpg)                     | 9:16, 1:1, 16:9   | [Earth and Mars](../examples/series/storyboards/scale-planets.json) · [expanded](../examples/series/gallery/scale-lab/scale-planets.episode.json)                                         | [Zoom through the workshop](../examples/series/storyboards/scale-workshop.json) · [expanded](../examples/series/gallery/scale-lab/scale-workshop.episode.json)                    | [Points in a box](../examples/series/storyboards/scale-particles.json) · [expanded](../examples/series/gallery/scale-lab/scale-particles.episode.json)                         | image                |
| [geo-stories](../examples/series/gallery/geo-stories/frames.jpg)                 | 9:16, 1:1, 16:9   | [Eastbound to the West](../examples/series/storyboards/geo-fold.json) · [expanded](../examples/series/geo-fold.json)                                                                      | [Night Mail to the Moon](../examples/series/storyboards/geo-night-mail.json) · [expanded](../examples/series/geo-night-mail.json)                                                 | [Room for 95](../examples/series/storyboards/geo-crowd.json) · [expanded](../examples/series/geo-crowd.json)                                                                   | table, image         |
| [geo-change](../examples/series/gallery/geo-change/frames.jpg)                   | 9:16, 1:1, 16:9   | [The day Fiji turned striped](../examples/series/storyboards/geo-weather.json) · [expanded](../examples/series/geo-weather.json)                                                          | [The wharf in red ink](../examples/series/storyboards/geo-dispute.json) · [expanded](../examples/series/geo-dispute.json)                                                         | [A bridge the width of a pen](../examples/series/storyboards/geo-bridge.json) · [expanded](../examples/series/geo-bridge.json)                                                 | table, image         |
| [cinematic-edits](../examples/series/gallery/cinematic-edits/frames.jpg)         | 9:16              | [Vinyl to Saturn](../examples/series/storyboards/vinyl-to-saturn.json) · [expanded](../examples/series/vinyl-to-saturn.json)                                                              | [Aurora Pressing](../examples/series/storyboards/aurora-pressing.json) · [expanded](../examples/series/aurora-pressing.json)                                                      | [Red Shift](../examples/series/storyboards/red-shift.json) · [expanded](../examples/series/red-shift.json)                                                                     | None                 |

Each title links to compact Storyboard v1 JSON. The adjacent expanded file is the editable Series episode. The older formats accept a manual composition under each scene’s `staging.compose`. Their original examples, forms and outline planners remain available. Every row renders with bundled resources. Optional creator media uses a pinned slot fallback unless strict input is requested.

```sh
node --import tsx scripts/series-gallery.ts quiz
node --import tsx scripts/series-gallery.ts geo-stories
node --import tsx scripts/series-gallery.ts geo-change
node --import tsx scripts/series-compile.ts examples/series/gallery/quiz/seed-swap.json
node --import tsx scripts/series-gallery.ts quiz --frames
node --import tsx scripts/series-gallery.ts
```

For any row, call `list_series_formats {format, gallery: 0}` with a read-scoped local SDK client. Select index 1 or 2 for the other stories. Pass the returned `storyboard` to `create_series_episode {storyboard, dryRun: true}`. Save it with a request key, preview its first scene, and export from Studio or `render_series_episode`. The [SDK transcript](MCP.md#local-series-production-transcript) provides the client and render steps.

#### Contribute an original character

1. Copy [the River character source](../examples/series/characters/builtin.json). Choose an original name, appearance and a truthful artist credit and license. For flat artwork, use the [original badge source](../examples/series/characters/flat-badge.json) as the input shape.
2. Run `node --import tsx scripts/series-character.ts examples/series/characters/builtin.json`. Importing the same bytes and settings returns the same local character ID. Use `create_series_episode {character: {action: "import", source}}` for the equivalent MCP operation.
3. Replace a character in [the two-actor garden](../examples/series/storyboards/garden-rig.json) with the returned bundle. Map the cast rig to its layer names and normalized pivots. Compile, inspect the frames, and verify the rights credit in the exported bundle.
4. Run `npm run test:unit -- src/library/series-character.test.ts src/library/series-art-pack.test.ts`. These tests reject unsupported SVG content, external references, invalid signatures and incorrect hashes. Include source ownership, redistribution permission and all required notices with the contribution. See [licensing](LICENSING.md).

#### Measured registry coverage

Run `node --import tsx scripts/series-coverage.ts` for the same counts. The roadmap targets below describe future catalog growth. Each count uses the indicated registry and counting method.

| Registry             | Shipped |    Directional goal | Counting method                                                        |
| -------------------- | ------: | ------------------: | ---------------------------------------------------------------------- |
| Licensed graphic IDs |      30 |                1000 | All indexed graphic roles, including 30 unique file hashes.            |
| Props                |      18 |                 250 | Named stage and handheld props. Some also occur in the graphics index. |
| Environments         |      25 |                  50 | Named scene sets.                                                      |
| Character styles     |       5 |                  30 | Bundled base styles. Cast recolors and imported rigs are separate.     |
| Actions              |      31 |                 100 | Distinct pose, action and reaction names across the two rigs.          |
| Expressions          |      10 |                  40 | Named facial expressions.                                              |
| Recipes              |      39 |                 100 | Validated recipe IDs.                                                  |
| Camera framings      |       5 |                  30 | Shot families, excluding seed variants.                                |
| Transitions          |       6 |                  40 | Named composition transitions.                                         |
| Themes               |      15 |                  25 | Video theme registry.                                                  |
| Simulation types     |       4 |                  15 | Bounded experiment models.                                             |
| Map regions          |     242 | global and regional | Offline region IDs and 1251 place IDs.                                 |
| Textures             |       3 |                 100 | Indexed treatments. Procedural variants are excluded.                  |

## Reaction presets

Paste [Call my phone](../examples/series/growth/lost-phone.json) into the Series storyboard editor and choose **Preview compilation**. Open the reaction details. Change `actor` from `kit` to `mina` and preview again. The equivalent local MCP calls are `list_options({field:"staging.reaction"})` and `create_series_episode({storyboard, dryRun:true})` with the parsed file as `storyboard`. Both show the expanded gestures without synthesis or saving. Use the episode JSON editor for individual cues.

Put one version 1 `staging.reaction` on a skit scene. Supply an onstage actor, seed and anchor in scene seconds or as `{"line":0,"word":"phone"}`. Line numbers start at zero. Omit a missing or repeated word to cue the whole line. Classic, round, thick, robot and chibi use the bundled rig. Omit optional artwork and the cast member's rig for the classic fallback. A preset takes no file, URL or code. Mapped artwork uses its own rig actions.

Explicit phases replace preset gestures. Fractions start at zero and increase. Walking, running and falling require separate staging. Keep manual gestures and paired actions for that actor in another scene. Props and gaze stay on the existing track. Manual direction takes camera priority. Reduced motion uses expressions with fixed framing. Set audio to `off` for a quiet beat. At a line anchor the longer of existing and requested holds wins.

Each family has two starting points. Use the seed to vary push depth, set intensity to soft, normal or bold and choose a duration of 0.6–5 seconds. The compiler leaves the gestures, return pose, camera keys, pause and sound cue editable. The dry run lists competing effects with their JSON paths.

| Family        | First take                              | Second take                              |
| ------------- | --------------------------------------- | ---------------------------------------- |
| Shock         | double-take for disbelief               | freeze-frame for stunned silence         |
| comedy        | slow-clap · A dry response to a bad pun | rimshot · Land a punchline               |
| frustration   | last-straw · Another missed deadline    | desk-sigh · A weary setback              |
| suspicion     | side-eye · Question a convenient excuse | caught-you · Spot a contradiction        |
| celebration   | victory-hop · An unexpected win         | small-win · A quiet personal best        |
| embarrassment | awkward-wave · An awkward greeting      | wrong-room · An awkward interruption     |
| curiosity     | aha · Find the missing link             | closer-look · Inspect an unexpected clue |
| drama         | plot-twist · Reveal a secret            | long-goodbye · Let a farewell linger     |

### Audition before saving

Open the saved example under **Storyboard → Scene direction → Browse reactions**. Choose an actor and line. Search for “awkward” and audition both results. The player starts muted. Enable sound, play and rewind, then save one take. Preview removal to clear a preset, or use **Undo reaction**. Reopen any time. The manual picker is still available. Refresh a stale take before saving again.

With a scoped local SDK client, call `list_series_formats({reactions:{intent:"awkward",limit:2,offset:0}})`. Filter with `style`, `maxSeconds`, `intensity`, `audio` (quiet or sound) and `motion` (full or reduced). Every character style supports both motion modes. Use `create_series_episode({id,performance:{scene:"opening",action:"inspect"}})` for the revision and current cast. Send the same id, top-level revision and `performance:{scene:"opening",action:"audition",reaction:items[0].example}`. Change the actor and anchor for your scene. These reads use `studio:read`. Use `preview_series_episode` with the returned episode and sceneId for frames. To persist, change action to `apply` with `studio:write`. Use null for removal or `undo` without a reaction with the new revision.

[See the same performance across three frames](assets/lost-phone-reactions.jpg). Each row shows the original shot, two reaction phases, recovery and the following scene, sampled from the local MP4.

Run `node scripts/series-fixture-studio.mjs verify-growth.mjs` from the checkout for a disposable Studio and real scoped MCP stdio clients. The fixture allows only loopback Node connections.

## Hook Factory

Start from [Call my phone](../examples/series/growth/lost-phone.json). Add one of the [seven opening examples](../examples/series/growth/lost-phone-openings.json) as `pack.opening` in the compact Storyboard v1 file and preview compilation. In MCP use `list_options({field:"pack.opening"})` and `create_series_episode({storyboard,dryRun:true})`. The CLI accepts that same file with `node --import tsx scripts/series-compile.ts take.json`.

Version 1 replaces scene zero of a directed stickman skit, with the exclusive end at one. Keep the first scene unlocked and free of handoffs, linked holds and manual staging. Supply one to four original turns. Each has a speaker ID, displayed text and optional spoken `say`. A silent opening uses one visual label and a scene-time cue. Times inside later scenes remain relative to those scenes. Their absolute starts move together by the opening duration difference. The take ID includes the source revision, style, copy, camera, reaction, sound and seed. For a saved edit use the current revision as `sourceRevision`. Review the diff before applying.

### Delivery and mix

Set `pack.opening.delivery` to `{"preset":"quick"}` (1.18× voice speed, 0.14 s between speakers, 0.76 s hold) or `{"preset":"deadpan"}` (0.88×, 0.52 s, 1.68 s). Override `speed`, `turnGap` and `hold` separately. A reaction's own duration overrides the hold. Keep punctuation for pronunciation in `say`. Captions and speaker labels use `text` and the cast ID. The first scene stores its resolved settings. The rest uses its existing voices.

Choose `warm`, `Am` or `dark` for local music. Choose `mute` to omit the opening bed and reaction effect. Dialogue remains unless the style is `silent`. Check `openingReview` and `soundCues` in the compilation result. These times are estimates until local speech is ready. The preview and render use the actual takes.

### Compare and restore

In a saved skit open **Storyboard → Hook Factory → Compare openings**. Use Tab and Enter to preview Quick, Deadpan or Silent. Each opens at zero with sound off. Enable sound on demand. Switch takes to restart or choose **Back to the start**. Use the style menu to audition another template. Inspect timing, changes and mix warnings before saving a copy or updating the saved opening. Cancel closes the audition. **Restore original opening** returns to the pre-comparison cut. Reopen the comparison after a reload to check whether restoration is safe.

[Compare actual draft frames](assets/lost-phone-takes.jpg) from Quick, Deadpan and Silent in row order. [Use the same operations from a scoped SDK client](MCP.md#reaction-presets-and-hook-factory-over-stdio).

## Reaction promos

In the Series storyboard editor choose a **Promo** example. The [reveal](../examples/series/growth/promo-reveal.json), [problem and solution](../examples/series/growth/promo-solution.json) and [silent before and after](../examples/series/growth/promo-before-after.json) are illustrative. All three run without uploads. Over MCP use `list_series_formats({promo:true})`, then pass any returned example as `storyboard` to `create_series_episode` with `dryRun:true`. The response includes `promo.timing` and editable scenes.

Keep the first and last scene keys in `pack.promo.opening` and `ending`. Choose an onstage reaction actor and use the same ID for `character`. Replace the narration, product title, step labels and credit with your own. Each demo entry points to one body scene. Set the initial and final control positions with `from` and `value` and its minimum hold with `seconds`. The engine draws the steps locally. Silent mode shows the supplied words as labels with a time-based reaction and zero music and effects. Use the expanded episode editor to replace an entire composed scene.

### Local promo inputs

Save the generated episode first. Import with `add_series_media({id,assetId})` or a local path, then call `create_series_episode({id,promoFile:src})` using the returned relative reference. Keep the returned digest, displayed dimensions, rotation, audio flag and duration in a `pack.promo.clips` entry. Add the scene key, credit, fit (`contain` or `cover`), focus ([0.5, 0.5] is centre), start and exclusive end in seconds. For stills both times are zero. Choose an opening for reaction footage or a demo for a recording. The box leaves caption space. Check the face near crop edges.

MP4 and WebM clips are limited to 100 MiB and 120 seconds. Still images are limited to 20 MiB. Both have a nine-megapixel limit and a maximum side of 4096 pixels. The scene cuts long recordings and freezes the last selected frame of short ones. Imported sound defaults to muted. A positive `volume` up to 1 mixes it once and lowers it during dialogue. Keep silent promos muted. Preview compilation reports cropped edges. Changes or missing files block the active trim. To relink, inspect the replacement and review its new pin. Set `fallback:true` to show the generated beat explicitly and retain the old pin.

In **Series → New episode → Compact storyboard JSON**, choose a promo, edit the reaction and final message, then choose **Preview compilation** and **Save episode**. Open **Storyboard** in the saved workspace. Import a replacement, check the credit, crop, trim and sound, and preview compilation again. Choose **Watch promo** and enable sound. Apply compilation only after checking the preview. **Cancel promo edits** returns to the saved source. An import adds a file to the episode but does not change the cut until you apply. The visual and JSON editors remain available. Export a draft and use the creator bundle for the [remix materials](MCP.md#reaction-promo-over-stdio).

## Website to promo

“Draft a short promo for my meal planner at https://example.com/ in portrait and landscape.”

Use a public landing page you own or have permission to promote. Local Chrome captures phone and desktop views and locates headings, tools and examples near the top of the page. The automatic tour looks for a problem, a tool and a visible result. If the page shows labelled before and after pictures together, the camera can show them side by side. A page with only feature descriptions can still produce a tour. Speech sets the pace, with extra reading time for comparisons and the closing address.

### In the editor

1. Open **Create → Promote a product → Campaign Factory → Open Marketing Studio → Website to promo**. You can also open it in the compact storyboard editor in Series.
2. Enter the page URL, confirm permission and choose **Capture page and draft script**. Or reopen a previous `site.json` offline.
3. Check both pictures and the quoted script. Under **Direct the product tour**, follow the example automatically or select two or three features in playback order. Choose the layout, adjust each shot's motion and focus and listen for the optional music and interaction sounds when you review the export. **Load storyboard** opens the draft. **Save portable storyboard** includes the pictures for another computer.
4. Use **Preview compilation**, then **Save episode**. Review the episode before choosing to export. Load the other layout to create a separate episode. The local Kokoro voice works without a paid service.

### From the command line

Substitute your own address and choose a new output folder.

```sh
node skills/make-faceless-video/scripts/reel.mjs from-site https://example.com/ my-promo --permission yes
```

The command writes `site.json`, `media/phone.jpg`, `media/desktop.jpg`, any available `logo.jpg` and `share.jpg`, and two portable drafts. Open `portrait/storyboard.json` or `landscape/storyboard.json` in the compact editor. The existing skill commands `preview`, `render` and `publish` take each draft separately. Capture alone never renders or posts a video.

### Edit Storyboard v1

The generated JSON uses `pack.id = "explainer"`. Under `pack.sitePromo`, `site` holds the source URL, product name, heading, description, button, colors and up to six verbatim feature sentences. Each entry in `site.tour.targets` has a label, a role and the corresponding rectangle in each available view. Coordinates are fractions of the image width and height. Check that a target is visible in your chosen layout.

Move each scene with its matching `sources` and `shots` entries. For example, `features.1` selects the second feature and `target.2` selects the third captured label. Use the exact quote as the scene's `headline`. Use the same quote as `narration`, followed by any `also` quotes in order. Separate sentences with a space and add a period if the preceding quote lacks final punctuation. Choose complete quotes up to 60 characters and 10 words each. The local voice reads file sizes such as “95 KB” in full.

For a capture with a before picture at index 1, an after picture at index 2 and a short result at index 3, the comparison shot can look like this.

```json
{ "motion": "compare", "focus": 2, "before": 1, "also": ["target.3"] }
```

Use `intro`, `problem`, `tap`, `compare`, `detail`, `scroll` and `finish` to direct the camera. A tap animates a pointer over the captured control. No tool runs and no file is uploaded. Review the page's example and claims before sharing. Shots depend on the captured HTML and images. A sparse page may need more short, specific copy. Earlier drafts without `shots` retain the 24-second target. Capture the page again to add locations to an older snapshot.

Set `format` to `"9:16"` or `"16:9"` and compile again to change layout. Use `reduceMotion: true` for steady shots. Switch off the local score with `music: "none"` and interaction sounds with `sfx: "off"`, or set either to `"auto"` to enable it. For a silent cut, also set `voice.enabled` to `false`. Studio and [MCP](MCP.md#website-to-promo) drafts reference a local `captureId` in `.data/site-captures/`. Portable JSON and saved episodes contain the pictures. Opening or compiling the storyboard never requests its URL.

### Privacy and limits

Use a clean page without personal details, authentication, URL parameters or secrets. Review screenshots and artwork manually. Capture hides common cookie and analytics prompts without choosing a consent option. Automatic masking can miss a banner, name, face or detail inside an image. The isolated browser has no signed-in profile. It cannot accept cookies, submit forms or open additional pages. Public requests are bounded to four redirects and 1 MB per response. Third-party scripts, embedded frames and API calls are blocked. A page that relies on them may need a simpler public landing page.

For a prelaunch page, type the exact loopback URL twice in Studio, or repeat the user-entered URL with `--local-url http://localhost:3000/` on the command line. Only the initial page can use loopback. Use inline styles, scripts and images there. Redirects and page-selected resources cannot reach private addresses. Agents using MCP can work from a portable storyboard captured this way.

## Marketing Studio

Start in **Create → Promote a product → Campaign Factory → Open Marketing Studio**,
or **Series → New episode → Compact storyboard JSON → Marketing Studio**.
The [fictional product starter](../examples/series/growth/marketing.json) is an ordinary
directed promo with an optional `pack.marketing` brief. Edit the five lines, product,
audience, frame, dates, voices, reactions and destinations. Replace the example hooks,
tags and topics with your own. Choose **Apply to JSON and plan campaign** before editing
the raw JSON. Planning uses local rules and makes no external calls.

### Make a cut

Choose a day and platform to review the script, title, caption, tags and hashtags.
Save the master for later changes. **Open day in editor** loads one cut into the
normal preview and save workflow. In a saved episode this edits the same episode,
so download the master before saving a replacement. The master includes private
references and measurements. Individual cuts omit those settings. Keep the calendar
private too, as it contains review notes and reference labels.

- **Demo** uses the selected creator, reaction, two product steps, result and invitation.
  Use the [media controls](#local-promo-inputs) to add authorized creator or product footage.
  Keep simulated results labeled. The presenter uses local Kokoro voices.
- **Cartoon** turns the five lines into a conversation between the cast members.
  With pinned footage the demo remains visible and the cast supplies the reactions and dialogue.
- **Lesson** labels the steps and result. Long lines keep their complete wording.
- **Testimonial** requires `quote.words`, `quote.credit` and `quote.permission: true`.
  Use an approved verbatim statement. The presenter reads the quote. This does not
  verify consent or clone a customer. Omit the quote if permission is missing.

Use one to 30 days. The order of `mix` controls rotation. For example, 30 days of
`["demo","cartoon","lesson"]` makes ten drafts per treatment. All drafts reuse your
product facts. Optional `hooks` and `calls` supply variations before the built-in prompts.
To write all the scripts without producing MP4s, run from the checkout with a new directory.

```sh
node --import tsx scripts/marketing-plan.ts examples/series/growth/marketing.json out/my-campaign --platform shorts
```

Each `day-NN.json` is a normal Series storyboard. Use `--day 2` for a single day.
The selected platform supplies `publish`. The file `calendar.json` includes copy for all
chosen platforms, comparisons and review notes. With pinned clips keep the approved
`media/` directory beside the input board. Add `--include-media` only when you want
the verified files copied into the new folder. No publishing or scheduling is implied.

### Learn from ads and results

Under **Ad inspiration**, paste a supplied ad or select a local recording with a ready
transcript. Each reference has a label and up to 3,000 characters of text. Review any
truncated excerpt. Local text rules recognize openings, demonstrations, comparisons
and invitations. The editor flags shared five-word phrases and proposes briefs based
on your own script. It does not fetch ads, verify claims or analyze video pixels.

For an A/B test, select one treatment and change only the opening or the call to action.
Odd days use A and even days use B. Supply a distinct B line in the corresponding
alternatives box. Under **Social results**, enter one measurement per post.
Each line contains the day, platform, hours since posting, views, unique clicks and signups.
For example, `1,shorts,48,500,40,6` describes day one after 48 hours. Use the same
master throughout the experiment. Start a new master when changing the underlying script.
The comparison groups by platform and elapsed hours, then divides totals. It suggests
a retest only with equal samples of at least three posts per version and nonzero
denominators. This is descriptive feedback. Studio does not query platform accounts.

### Smart Clipper

Import a recording you have permission to use under **Recordings**. Local transcription
needs whisper.cpp and a model. Choose topics, a range from 3 to 90 seconds and up to ten
clips in **Smart Clipper settings**, then apply the brief. **Find local transcripts** and
**Suggest highlights** show the whole passages, timing and reasons before export.
Review the transcript before choosing **Export reviewed clips**. Finished clips
use the original audio, word captions and a 9:16 frame. Check progress or open Assets.

Automatic framing samples grayscale frames locally and selects one steady crop for
each passage. It keeps the full image over blur for static or scattered motion.
Motion can be unrelated to the speaker. Choose the whole frame for slides or screen
captures, or center crop for a centered speaker. The existing Recordings editor
also offers this automatic crop when you select clips manually.

[MCP examples](MCP.md#marketing-studio) use the same board, review and permissions.

## Campaign Factory

Choose **Create → Promote a product** or **Pro → Gallery → Campaign Factory**. Enter a product, a question, two demo steps, the result, a call to action and a start date.

- **Explore** rotates six opening lines against five animated reactions over 1–30 days. Each pairing appears once.
- **Test** varies an opening line or animated reaction. Hold the other setting, demo, voice and call to action fixed. Pick the rate and hours to measure. Preview 6–30 dates alternating A and B. Render two distinct cuts and plan separate posts. Collect at least three measured posts per option on one platform over equal windows. The comparison counts only those two versions by default and shows how many observations are missing.

**Save editable campaign** opens the first group for review. Use **Resume a campaign** on Create or the campaign link in Series to return. Select a date to see the opening and latest cut. After reviewing a cut, **Refresh calendar** and use **Next unreviewed**. Dates are suggestions. Repeating the same approved brief in that workspace reopens the same episode.

In the saved **Storyboard**, add your own screen recording if needed. Under **Reaction promo → Replace footage → Opening reaction**, import a video and expand **UGC reaction library**. Alternatively choose **Add to reaction library** on an MP4 or WebM video in **Assets**. Record an alias, emotion, credit and terms. Confirm permission for storage, reuse and likeness. Studio trusts this confirmation. It stores the full recording including any audio under the Studio home. Search the active campaign or solo library by those fields. Set the in and out points and choose **Preview muted** to audition a recording without changing the draft. **Use in opening** copies the verified clip into this episode, muted. Check trim, framing, audio and credit before applying. Retiring a clip blocks future reuse from the shelf. **Include retired clips** shows its status. Studio keeps the stored media and existing edits intact.

From the original Storyboard editor, open **Variations → Load campaign**, choose a group and review the planned hooks. A group replaces the current variation draft. Preview and approve each group separately. Groups contain up to ten cuts or the lower token limit. Use the [variation controls](#variation-plans) to review renders and select final cuts. Preview the same group again to reopen existing work.

After rendering the preferred version, choose **Plan this Full HD cut**. Studio checks the exact file and suggests noon on the planned date. Confirm the channel, platform, time and timezone before saving locally. Review the entry separately in [Post planner](GETTING_STARTED.md#plan-and-deliver-a-post). Generating drafts never creates a live schedule.

From MCP call `create_series_episode` with this input. To save, send it again with the returned `accept` inside `growth`. Read the saved plan with `growth: {action:"calendar",id}` and use each returned batch as a variation spec.

```json
{
  "growth": {
    "action": "campaign",
    "brief": {
      "product": "One Tray",
      "problem": "Where did I put that task?",
      "first": "Open your inbox.",
      "next": "Drag a note to Today.",
      "benefit": "See all your tasks in one place.",
      "call": "Try it with one note.",
      "start": "2028-02-28",
      "days": 30
    }
  }
}
```

Use `growth: {action:"footage",id,task:{operation:"search",query:"surprise",offset:0}}`. Each page has up to 20 results. Save with operation `save`, imported file, sha256, persona, emotion, credit and confirmed rights. Use or retire with operation `use` or `retire` and sha256. Using a clip also needs `artifacts:read`. Review the returned pin and credit before adding them to the promo. See `growth: {action:"schema"}` for all fields.

## Recipe gallery

Open **Gallery → Find a format**. Combine intent, aspect and sound. Choose a title to view its transcript and required inputs. The six [featured examples](assets/recipe-previews.jpg) play on the local machine with sound off. Select a beat or line to jump to the actual cut. Other formats show a poster and estimated beats where available. Download the source, copy the MCP prompt or choose **Use this format**. Browsing and downloading create no episodes.

From a scoped client use `list_series_formats({recipes:{intent:"promo",aspect:"9:16",sound:"speech",limit:6,offset:0}})`. Optional filters include `cast` ("yes" or "no"), `maxSeconds` and `media`. Pass `recipes:{id:"promo-reveal"}` for the version, revision, storyboard, transcript and timing. An empty media list means no optional inputs are offered. A null preview means playback is unavailable.

To verify bundled playback run `node scripts/series-fixture-studio.mjs verify-recipes.mjs`. To intentionally refresh the six checked-in examples after editing their synthetic sources, run `node --import tsx scripts/recipe-previews.ts --render` with local speech set up. It renders check-quality MP4s and records actual cue times and content hashes.

### Remix and continue locally

In Gallery choose **Use this format**, edit the title, lines, cast, accent or frame, review the copy and save. Adjust voice, media and shot fields in the same JSON. In a saved episode's Storyboard tab use **Load saved script** to start the next episode. Restore incompatible cast IDs, scene keys or file pins before retrying. Check geographic or factual references before agreeing to reuse them.

Studio sends `{growth: ...}` to the Series start route. Send the same object to MCP `create_series_episode`. Read the contract with `{"growth":{"action":"schema"}}`. For example send `{"growth":{"action":"remix","from":"promo-solution"}}`, edit the returned storyboard title and lines, then repeat with `revision` and `storyboard` inside growth. Resolve required edits, including `reviewedEvidence:true` only after checking sources. Add the returned `accept` digest and a new `requestKey` to save. Reuse that key only for identical retries. Substitute the returned episode ID for `from` to continue.

### Variation plans

In Storyboard → Variations try [a one-factor test](../examples/series/growth/variations.json) on the saved One Tray promo. In MCP use `growth: {action:"plan", id, spec}` with that JSON as spec. Add the returned revision to detect stale plans. Single mode uses the source or an explicit control object. Grid mode takes the product of axes. For explicit rows replace axes with `"rows":[{"name":"Original","changes":{}},{"name":"Wide","changes":{"aspect":"16:9"}}]` and choose mode rows. The first row is the baseline. Limits count all rows including the baseline, up to 12 or a lower token limit. Estimated frames assume a 15 fps check. Repair reported conflicts and review changes before queueing.

Use **Render approved previews** or MCP growth with `action:"batch", operation:"start", id, spec, revision, batch:accept`. Save the digest for **Open or refresh batch**. With the same id and batch use status, cancel or resume, or retry with a variants array of failed IDs. A local transaction serializes submission. Normal worker limits and approvals still apply. Check renders reuse one immutable input per variant and attempt. Restore missing originals before resuming. Prepare any nonlocal voices separately or switch to Kokoro. Cancelling preserves finished cuts. A new source revision requires a new review.

**Compare or refresh cuts** opens the baseline and a candidate, with separate audio focus, actual timings, captions and beat jumps. A preference is a creative choice. Render the preferred cut and refresh before exporting the local creator bundle. Raw footage stays in the episode. Supply the same files listed in promo-inputs.json to reproduce a clip.

In MCP use growth `{action:"compare",id,batch}`. To choose, send action choose with id, batch, revision, preferenceRevision, variant and the row's sha256 plus optional reason. Send the same identity with the latest preferenceRevision and action deliver, operation render and later bundle. Only delivery uses a Full HD job. The manifest pins the variation and source. To import promo audio with add_series_media set keepAudio true and explicitly raise the pinned clip's volume. Run `node scripts/series-fixture-studio.mjs verify-variations.mjs` for the synthetic offline workflow.

### Private results

Open a comparison and load **Private post results**. Choose a planned post by date, account and opening or select a file manually. The planner matches both render and file fingerprint. Studio shows the account from a matching confirmed Postiz receipt when available and otherwise uses the planned channel. Check the thumbnail and video. Use **Advanced** for file identifiers, raw imports, corrections and JSON. Use separate post IDs for reposts and a new observation time for each snapshot. Omit unmeasured metrics. Save star and fork changes separately. Only the local project ledger contains observations, outside the editable video and creator bundle.

MCP growth action results uses id and operation read or export. For create include record and the current ledger revision, starting at zero. For correct also pass the key. Remove takes the key and revision. Account accepts a separate delta with platform, observed, stars and forks. Reload before correcting a stale revision.

Use [CSV](../examples/series/growth/results.csv) or [JSON](../examples/series/growth/results.json) as an import template. CSV headings map directly to the record fields. Counts such as clicks and impressions map to metrics. Quote commas, include a time zone and leave unmeasured counts blank. Platform and post identify a post together. Enter the identifier used by X, LinkedIn or another platform. Never include credentials.

For a new post map each 1-based row explicitly, e.g. `[{row:1,variant,exportDigest}]` from comparison. Use `{row:2,post:"existing-id"}` for an existing platform and post. No title matching. In MCP send growth action import with id, batch, format csv or json, text, mapping and policy reject or correct. Resolve invalid and unmatched cells. Add the preview's revision and accept digest to commit atomically. Identical receipts are not reapplied. Paste up to 200 rows and 512,000 bytes. Results export includes formula-neutralized CSV alongside JSON.

Choose **Compare windows and plan a follow-up**. In MCP use growth `{action:"insights",id,hours:48,group:"opening",sort:"rate",denominator:"impressions"}`. Rank within platforms and the exact window since publication. Click rate is 100 × total clicks divided by total impressions or total views across rows with measured clicks and positive denominators. Ten clicks from 200 impressions and 12 from 400 give 5% and 3%, or 3.67% together. Exclusions retain reasons. Fewer than three posts is sparse. Mixed treatments and platforms limit interpretation. This is descriptive, separate from the creator's preference.

To draft without submitting, send `{action:"follow",id,batch,variant,axes:{opening:["What changed?"]}}`. Edit the returned spec and preview again before approving.

### Compare formats and conversions

Under **Private post results → Load results**, select the exact posted file and platform. Choose **Record conversions**. Supply the public post link or unique ID, actual publication time in the displayed timezone and totals measured at the end of a completed window. A scheduled time is only a reference. Studio flags ambiguous clock changes. CSV and JSON also accept `visits`, `downloads`, `signups` and `attributedStars`. Bring counts from your analytics. Include only stars attributed to that post. Record account-wide changes separately. Empty counts are unknown and measured zeros are included.

In **Compare windows and plan a follow-up**, choose **Signups per visit** or another rate. Advanced options control grouping and sorting. For example, 4 signups from 100 visits and 2 from 50 give 6 / 150, or 4%. Each source revision and platform is separate. Each group represents the same compiled cut, including its opening, reaction, demo and other settings. A leading rate requires two or more formats, at least three posts each, a positive denominator and no tie for the lead. These are descriptive results. The comparison cannot isolate a cause or guarantee future performance.

Choose reaction, camera or voice speed and **Draft variations from leader**. The leading cut stays as the control. Review up to three alternatives in Variations. Only the existing approval step starts a render. If the source, media or results change, compare again.

With MCP use `growth: {action:"insights",id,hours:48,group:"format",sort:"rate",numerator:"signups",denominator:"visits"}`. From a cohort with a leader, pass the returned query, ledger revision, platform, source and leader variant into `growth: {action:"replicate",query,revision,platform,source,variant,factor:"reaction"}`. Review the plan like any other batch.

### Community packs

Gallery → Community packs opens [Daybreak](../examples/series/growth/daybreak.json), an original reaction, opening and three promo starters. Inspect with MCP growth `{action:"inspectPack",file}`. The [package schema](../schemas/community-pack.v1.json) uses namespaced IDs, exact versions, SHA-256 of canonical JSON with recursively sorted object keys, credits and limits. An entry preview names a starter. Each dependency pins the full manifest. Provide dependencies together for a portable inspection. The [bad credit fixture](../examples/series/growth/invalid-pack.json) demonstrates rejection. Run `node --import tsx scripts/community-example.ts` to regenerate fixtures and schema.

Only inline data is accepted. Optional art uses original shape manifests or bundled references. No archive extraction, file paths, executable extensions, symlinks, private recordings or external fetches. The legacy art manifest also opens in the inspector. The authoring contract remains Storyboard v1.

Preview an installation or update before applying. MCP growth action catalog accepts operation list, install or update with file, or remove with target {id,version,sha256}. Inspect conflicts and affected episodes and repeat with accept. Replacement under the same version is rejected. Versions coexist. Choose Remix on the exact version, load its script, preview and save a new episode to upgrade. Reopen the previous episode or choose the previous version to roll back. Removal is blocked while referenced. Restore the pinned version or keep the originals. The catalog is transactionally stored in the local workspace.

To contribute, edit Daybreak's first manifest in Gallery. Set your own namespace, version, original author, attribution and license. Change the supplied stories and performance. Preview references point at local starter IDs. List the entry IDs to include. Only mark share true for material you can redistribute. **Review package and credits** recalculates hashes and includes the exact dependency closure. Unselected entries are excluded. An unapproved dependency, active content or private field blocks export. Review every line of dialogue for personal information. **Export local JSON** writes a content-addressed file in the Studio home under community-exports and downloads a local copy. Nothing is uploaded.

The MCP equivalent is growth action author with draft set to the edited first manifest, plus selected as an array of entry IDs. For a local file, repeat with accept set to the returned digest. Use the returned file as catalog input in another workspace. Run `node scripts/series-fixture-studio.mjs verify-community.mjs` for a disposable, loopback-only installation, render, 48-hour results comparison, follow-up and frame replay.
