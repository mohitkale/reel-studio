# Reel Studio

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-24_LTS-brightgreen.svg)](https://nodejs.org/)
[![Quality](https://github.com/mohitkale/reel-studio/actions/workflows/quality.yml/badge.svg)](https://github.com/mohitkale/reel-studio/actions/workflows/quality.yml)

**Make animated shorts, narrated videos and podcasts on your own computer.**
Start with a script or storyboard. Reel Studio animates the cast, adds voices and captions, and exports an MP4. Free and open source. No account or API key needed for local production.

**[Try a line in your browser](https://mohitkale.github.io/reel-studio/gallery.html#try)** · [Install locally](#quick-start) · [Watch the 2-minute demo](https://www.youtube.com/watch?v=ryZNl-6sq8k&list=PLT835YydSNYk) · [YouTube playlist](https://www.youtube.com/playlist?list=PLT835YydSNYk)

**An $80 cat bed. A free box. One very picky customer.**

[![Mae points at the $80 cat bed. Kai holds up a kitten in a cardboard box. Play They Need the Box with sound.](docs/assets/they-need-the-box.gif)](https://mohitkale.github.io/reel-studio/#they-need-the-box)

[**▶ Watch They Need the Box with sound · 0:17**](https://mohitkale.github.io/reel-studio/#they-need-the-box) · [Remix the JSON](examples/series/storyboards/they-need-the-box.json) · [Download 1080p](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/storytime-v3-2-they-need-the-box.mp4)

Try moving the kitten’s close-up a beat earlier. Switch the same storyboard to 9:16 for Shorts. The demo uses recorded synthetic voices. The starter uses local Kokoro voices, so the delivery will differ.

[More examples](#examples) · [Inside Reel Studio](#inside-reel-studio) · [AI assistants and MCP](#use-it-from-your-ai-assistant) · [Docs](docs/README.md)

## Motion flow and cut review

Select **Customize video → Motion flow → Auto director** or set
`"motionFlow": "auto"` in a video storyboard. The local director reads the
whole script, varies framing, holds on detailed shots and times a few sound
accents to the action. In Series it can illustrate travel, money and time
on plain title cards and fill an empty score with quiet backing music.
Open the shot list to inspect repeated visuals and
jump to a scene. Turning off effects leaves the picture plan in place.

In **Series → Compact storyboard JSON**, choose **Auto director** and select
**Preview compilation** to inspect the plan. The creator reel form also
has an **Auto director** checkbox.

In the video editor or a [compact Series storyboard](docs/SERIES.md#motion-flow-and-cut-review),
choose **Smooth** for gentler movement or **Punchy** for fast cuts with occasional
accents. **Original** keeps the existing direction. You can also set
[`motionFlow` in Storyboard v1](docs/STORYBOARD.md#video).

In either preview, select **Cut** to replay the next scene change or **Loop 2s**
to repeat the moment under the playhead. Slow down to **0.5×** and step through
individual frames. Preview speed and looping leave the export unchanged.

## Dance and cinematic action

![Exported frames from One More Turn and The Last White Kurta](docs/assets/dance-and-action.jpg)

In **Series → New episode → Compact storyboard JSON**, pick a **Dance & action**
starter and open **Illustrated world · Direct a shot**. Choose a lead, partner
and tempo. Link moves to carry momentum through a turn or add a rest between steps.
Drag **Routine beat** to inspect steps, holds and cuts, then select
**Preview compilation** to check the timing.

- [One More Turn](examples/series/storyboards/one-more-turn.json) follows two salsa dancers through a hand change, a copycat’s double take and a supported dip over 64 beats at 160 BPM (24 seconds).
- [The Last White Kurta](examples/series/storyboards/the-last-white-kurta.json) shows Dev deflecting a balloon with his umbrella, then kneeling for a pinch of pink before the Holi colour shower. It runs for 60 beats at 120 BPM (30 seconds).

Choose either **Voiced** starter for local Kokoro dialogue, music and sound
effects. Use **Dialogue timing** to cue lines on a beat. The original starters
open silent and can take your own soundtrack after saving. The Holi starter uses a full-height phone view. Switch to
**Detail and overview** to see the whole stage during close-ups. Turn on
**Keep stains from previous scene** to carry colour into a second routine. [Direct a routine in Studio or JSON](docs/SERIES.md#dance-and-cinematic-action)
or [inspect timing through MCP](docs/MCP.md#dance-and-action-over-mcp).

## Storytime cartoons

**One JSON file per episode.** [Watch two more cartoons](https://mohitkale.github.io/reel-studio/#storytime), then open **Series → New episode → Compact storyboard JSON** and pick a Storytime starter. Try changing just one thing in **Direct a shot**.

| Watch                                                                         | Get the storyboard                                                                                                                                                            | Make it yours                                                         |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Extra Foam](https://mohitkale.github.io/reel-studio/#extra-foam)             | [JSON](examples/series/storyboards/extra-foam.json) · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/storytime-v3-2-extra-foam.mp4)             | Change the kitten’s hop speed in the last shot. Where does it land?   |
| [Special Delivery](https://mohitkale.github.io/reel-studio/#special-delivery) | [JSON](examples/series/storyboards/special-delivery.json) · [MP4](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/storytime-v3-2-special-delivery.mp4) | Swap the chick in the parcel for a panda. Delay the reveal by a beat. |

Keep the same cast across cuts. Stage up to six people and six animals in a full shot. Direct a handoff, adjust the grip on a mug or make a fox jump over a rolling ball. Matter.js handles the collisions locally.
[Direct a cartoon with JSON, the editor or MCP](docs/SERIES.md#storytime-cartoons).

## Illustrated worlds

[![Scenes from The Shortcut and One Small Push, including a basketball pass and a cup handoff](docs/assets/illustrated-worlds.jpg)](https://mohitkale.github.io/reel-studio/gallery.html#illustrated-worlds)

[Watch both episodes and download the storyboards](https://mohitkale.github.io/reel-studio/gallery.html#illustrated-worlds).
Open either starter in **Series → New episode**. In **Direct a shot**, try
**Camera → hands** on a handoff. Fingers close on contact and open on release.
Choose **Finger grip** to override the automatic pose.

The editor, [Storyboard JSON](docs/SERIES.md#stage-a-handoff) and MCP use the same scene data.
Try `list_options({"workflow":"series","format":"stickman-skit","example":"one-small-push"})`
to get an editable episode through MCP.

## Quick start

Try [a five-second silent preview in your browser](https://mohitkale.github.io/reel-studio/gallery.html#try) with no installation. Type an opening line, choose a motion and save the storyboard to continue locally.

Prefer to watch first? Follow the [quiz walkthrough](https://www.youtube.com/watch?v=ryZNl-6sq8k&list=PLT835YydSNYk), see the [Coffee Trick reel](https://www.youtube.com/watch?v=YPa8ZEuMzFI&list=PLT835YydSNYk) or browse the [full Reel Studio playlist](https://www.youtube.com/playlist?list=PLT835YydSNYk).

You need [Node.js 24 LTS](https://nodejs.org/) (24.15 or newer), FFmpeg and
FFprobe on your `PATH`, and Chrome or Chromium.

```bash
git clone https://github.com/mohitkale/reel-studio.git
cd reel-studio
node scripts/launcher.mjs
```

You can also launch Studio from the cloned folder by double-clicking
**Start Reel Studio.command** on macOS or **Start Reel Studio.cmd** on Windows.
The launcher checks your setup, asks before installing dependencies and
opens Studio in your browser. **Keep the terminal open** while you work.

No git? Choose **Code → Download ZIP** on GitHub and unzip it. The launchers are
not signed, so the first time your system asks:

- **macOS:** if it says the file "cannot be opened", Control-click **Start Reel
  Studio.command**, choose **Open**, then **Open** again.
- **Windows:** if SmartScreen says "Windows protected your PC", choose **More
  info**, then **Run anyway**.

Install Node.js first with the LTS installer from
[nodejs.org/en/download](https://nodejs.org/en/download) (version 24.15 or newer).

### Export your first video

1. In **Your first video**, pick a **Local example** and change the **Opening line**.
2. Choose **Play preview** to watch a silent storyboard with captions.
3. For optional narration, choose **Continue → Download the voice**. Wait for the one-time download (about 92 MB) to finish, then choose **Back**.
4. Choose **Export sample MP4** and download the result. Find it again in **Library** by searching for your opening line.

**Have a script ready?** Choose **Use my script** during setup or **Create → Paste my script**.
Starting from a topic alone requires an AI writer, which can run locally.

See [Getting started](docs/GETTING_STARTED.md) for setup options or
[Troubleshooting](docs/TROUBLESHOOTING.md) if the launcher stops.

## What you can make

| Format                                                  | What you can make                                                                   |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [Vertical reels](docs/SERIES.md#vertical-reels)         | Turn a script into a story, motivational short, tech tip or meme.                   |
| [Series episodes](docs/SERIES.md)                       | Keep the same cast, voices and style across a recurring show.                       |
| [Stickman skits](docs/SERIES.md#stickman-skits)         | Give each character a voice and time their reactions to the dialogue.               |
| [Cinematic edits](docs/SERIES.md#cinematic-edits)       | Time camera moves and cuts to the beat of a soundtrack.                             |
| [Geo Stories](docs/GETTING_STARTED.md#make-a-geo-story) | Animate a journey across an offline map.                                            |
| [Podcasts](docs/PODCASTS.md)                            | Export a solo or two-host show as MP3 or WAV, with a transcript or video audiogram. |

Export videos in vertical, square or widescreen formats. Bring your own
footage and music, or use the 20 bundled CC0 tracks.

If SQLite is busy while saving an export step, the worker can retry the
[checkpoint write](docs/ARCHITECTURE.md#runtime-jobs-and-recovery) once
without repeating the render.

Try [physics and reactions](docs/SERIES.md#physics-and-reactions) in Series.
Drop a ball, tip dominoes, knock down towers or swing a pendulum. In Stickman,
time a jump, duck or fall to the first collision.

**[Illustrated worlds](docs/SERIES.md#illustrated-worlds)** let you direct a cast across
six locations with Storyboard JSON. In **Series → New episode**, choose
[The Shortcut](examples/series/storyboards/the-shortcut.json) to follow a courier
through a crowd and kick a ball into dominoes. In
[One Small Push](examples/series/storyboards/one-small-push.json), a hand sets
a pendulum in motion. Set an actor’s `contact` to the ball or wheel ID to time
the movement, impact sound and release together. Set `"react": "fall"` on a
walker, runner or bystander to let a collision knock them down. Place extras
on the action floor with [`crowd.ragdolls`](docs/SERIES.md#build-a-physical-gag)
to set off a chain reaction like the one at the station in **The Shortcut**.
Add `"recover": 0.5` to let them push themselves back up. For a near miss,
set `"avoid": true` on the crowd. Try a profile or rear view and
[stage a handoff](docs/SERIES.md#stage-a-handoff) with `world.handling`.
Matter.js keeps the character's joints active while they regain their footing.
In **One Small Push**, Kit catches a ball, carries it and lets it bounce.
Try changing its `mass` and `releaseAt` in **Direct a shot** or in the JSON.
The hand must touch the item for a catch or handoff to succeed.

**[Illustrated café](docs/SERIES.md#illustrated-cafe)** lets you direct an
animated episode with Storyboard JSON. Try [Double Coffee](examples/series/storyboards/double-coffee-full.json)
for a full story or [The Last Bean](examples/series/storyboards/last-bean.json)
for a throw, catch and drop. Open either in **Series → New episode**.

## Examples

Explore the [video gallery](https://mohitkale.github.io/reel-studio/gallery.html) or watch the [Glimpse series trailer](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.mp4) and [download its JSON](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-glimpse-s1-teaser.json).

[![Frames from six videos: a skit, whiteboard, story, montage, tutorial and meme](docs/assets/creator-reels.jpg)](docs/SERIES.md#vertical-reels)

**Stickman shorts.** Choose a poster to download the MP4 with sound, or
open its JSON in **Series** to remix the cast, voices and scenes.

| Solo adventure                        | Two-person comedy                     | Three-person explainer                            | Robot game show                          |
| ------------------------------------- | ------------------------------------- | ------------------------------------------------- | ---------------------------------------- |
| [![Liftoff][liftoff-poster]][liftoff] | [![Ship It][ship-it-poster]][ship-it] | [![Tiny Studio][tiny-studio-poster]][tiny-studio] | [![Bot Quiz][bot-quiz-poster]][bot-quiz] |
| [Liftoff JSON][liftoff-json]          | [Ship It JSON][ship-it-json]          | [Tiny Studio JSON][tiny-studio-json]              | [Bot Quiz JSON][bot-quiz-json]           |

[liftoff-poster]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.jpg
[liftoff]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.mp4
[liftoff-json]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-liftoff.json
[ship-it-poster]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.jpg
[ship-it]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.mp4
[ship-it-json]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-ship-it.json
[tiny-studio-poster]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.jpg
[tiny-studio]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.mp4
[tiny-studio-json]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-tiny-studio.json
[bot-quiz-poster]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.jpg
[bot-quiz]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.mp4
[bot-quiz-json]: https://github.com/mohitkale/reel-studio/releases/download/demo-assets/v2-showcase-bot-quiz.json

[Watch cartoons, dance and cinematic shorts](https://mohitkale.github.io/reel-studio/showcase.html),
[remix a film](https://mohitkale.github.io/reel-studio/gallery.html) or explore
[30 explainer templates](https://mohitkale.github.io/reel-studio/explainers.html) with sources and storyboards.
Illustrated stories with automatic music now get a local backing track under the dialogue. Choose `music: "none"` to keep only voices and effects.

## Inside Reel Studio

| Create                                                                                 | Editor                                                                                 |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ![Choose a format, length and look on the Create screen](docs/assets/screens/home.jpg) | ![Edit scene text and narration beside a live preview](docs/assets/screens/editor.jpg) |

Open **Create → Make a reel** to watch a voiced example before downloading
the local voice. Paste your script with one beat per line, choose a voice
and preview your cut. Start in [Simple mode](docs/GETTING_STARTED.md#simple-and-pro)
and switch to **Pro** for finer control over individual scenes.

- [Plan a campaign](docs/SERIES.md#campaign-factory) for up to 30 days, compare two openings and render approved variations in batches.
- [Organize client work](docs/GETTING_STARTED.md#clients-and-campaigns) with brand kits, deadlines and review notes tied to a specific cut.
- [Prepare a publishing package](docs/GETTING_STARTED.md#plan-and-deliver-a-post) with the MP4, thumbnails, post copy and available captions. Posting is manual by default.

### Marketing Studio

**Turn a website into a narrated product tour.** Paste your landing page in **Website to promo**.
Zoom in on a tool, show a before-and-after example from the page and finish with a link.
Check the quotes and camera moves, then export portrait and landscape cuts with optional local music and sound effects.
You can also ask your agent, “Draft a vertical and a widescreen promo for my website.”
[Start with a URL](docs/SERIES.md#website-to-promo) · [Use MCP](docs/MCP.md#website-to-promo)

Open **Create → Promote a product → Campaign Factory → Open Marketing Studio** or choose
**Marketing Studio** in the Series compact storyboard editor. Edit five lines, choose the cast
and plan creator demos, cartoons, short lessons or an attributed quote. Review local recording
highlights and draft posts for Shorts, Reels, TikTok, X and LinkedIn. No paid service is required.

[Editable example](examples/series/growth/marketing.json) · [Editor and JSON guide](docs/SERIES.md#marketing-studio) · [MCP actions](docs/MCP.md#marketing-studio)

To write editable JSON and a calendar only, give the planner a new folder.

```sh
node --import tsx scripts/marketing-plan.ts examples/series/growth/marketing.json out/my-campaign
```

Planning never renders a video, schedules a post or contacts a social network.

## Use it from your AI assistant

For on-demand marketing, copy [plan-reel-campaign](skills/plan-reel-campaign/SKILL.md)
or [clip-reel-highlights](skills/clip-reel-highlights/SKILL.md) with its containing folder
into your agent’s skills directory. The campaign skill supports local JSON and MCP.
The clipping skill uses the connected Studio and a local transcript.

### One sentence in, a finished video out

The **make-faceless-video** skill teaches a coding agent the whole job. It
writes the script, shows you a picture of every scene, asks once, then renders
the video and writes the title, description, hashtags, captions file and a
thumbnail for stickman videos.

> Make a funny stickman short about why we yawn when others yawn.

![Five frames of a stickman short in which Bob catches Ana's yawn, and its thumbnail with the words Stop yawning at me](docs/assets/agent-skill-yawn.jpg)

<sub>Five frames and the thumbnail from a test of that request. An agent wrote the script and checked the facts. Rendering this 23-second video in 720p took about 90 seconds on an Intel Mac.</sub>

| Your agent                     | Install the skill                                                                                                 |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Claude Code                    | `/plugin marketplace add mohitkale/claude-plugins`, then `/plugin install reel-studio@mohitkale-plugins`          |
| Codex, Cursor and other agents | `npx skills add mohitkale/reel-studio`, or copy `skills/make-faceless-video` into your project's `.agents/skills` |

You also need a copy of Reel Studio from the [quick start](#quick-start). If it isn't
next to your project, set `REEL_STUDIO_DIR` to its folder. The skill warns you
when a video repeats your earlier ones, and it never uploads anything.

### Connect the MCP server

Reel Studio includes a Model Context Protocol (MCP) server. A connected
assistant can draft a storyboard, check it and render a video. The local
server starts Studio if it isn't already running.

Open **Create → Connect my assistant** to generate settings for Claude Desktop,
Codex or Antigravity. For Cursor, VS Code and other clients, follow the
[MCP setup guide](docs/MCP.md#add-it-to-your-client).

For Claude Code, replace the path below with the absolute path to your copy.

```bash
claude mcp add reel-studio -- node /path/to/reel-studio/bin/reel-studio.mjs mcp
```

Try this prompt to [compare shot timings](docs/MCP.md#direct-a-sequence-from-json)
before saving anything.

> Open the “From Dew to Orbit” example in Cinematic Edits. Make the first
> shot six beats long and give it a crane move. Do a dry run and show me
> when each shot starts. Wait for my approval before saving or rendering.

![An agent makes a video through the MCP server](https://github.com/mohitkale/reel-studio/releases/download/demo-assets/mcp-terminal.gif)

## How it works

![A script or idea becomes a storyboard, then voice, scenes, captions and music are made on your machine and rendered to an MP4](docs/assets/how-it-works.svg)

A **storyboard** is an editable JSON file that describes the scenes and
narration. You can build one in the browser, write it yourself or ask an AI
assistant to draft it. Reel Studio handles timing, animation and rendering
locally. Save the JSON to recreate a video with the same settings and assets.

Here's the opening scene from [Five Excel shortcuts worth learning](examples/storyboards/listicle.json).

```json
{
  "type": "hook",
  "headline": "Stop clicking through Excel",
  "narration": "Most people lose hours a week to the mouse. These five Excel shortcuts will win some of that time back."
}
```

To render the full example from a second terminal while Studio is running,
use the [CLI](docs/CLI.md). This draft works without a voice download.

```bash
node bin/reel-studio.mjs render examples/storyboards/listicle.json -o shortcuts.mp4 --quality draft --no-voice
```

Remove `--no-voice` after installing the local voice to add narration.
Explore the [storyboard guide](docs/STORYBOARD.md), [JSON Schema](schemas/storyboard.v1.json)
and [ready-made examples](examples/storyboards).

## What runs locally

**Looking for a different narrator?** Start with the included Kokoro voices. For a voice you own or have permission to use, [listen to VoiceForge samples](https://mohitkale.github.io/voiceforge/) and [connect its local server](https://github.com/mohitkale/voiceforge/blob/main/docs/REEL_STUDIO.md). [VoiceForge](https://github.com/mohitkale/voiceforge) is optional.

| Task                    | On your computer                  | Optional online services  |
| ----------------------- | --------------------------------- | ------------------------- |
| Storyboard              | You, Ollama, LM Studio, llama.cpp | Gemini, OpenAI            |
| Narration               | Kokoro                            | ElevenLabs, Cartesia      |
| Music                   | Bundled tracks or your own music  | Jamendo search            |
| Footage                 | Your uploads                      | Pexels, Pixabay, Unsplash |
| Captions and MP4 export | Local rendering                   | None                      |

Studio stores projects and exports on your computer. After setup, you can
work offline with local voices and media. [Optional providers](docs/GETTING_STARTED.md#what-stays-local)
receive the prompts, narration or search terms you send them and may charge
for usage. A connected assistant can also receive text, images and audio
through its tools. Review [MCP permissions](docs/MCP.md#setup) before connecting.

**Visual limits.** Reel Studio animates text, charts, maps, characters and
your own clips. It doesn't generate live-action footage from a prompt or
create a talking replica of a real person.

## Documentation and contributing

Find a workflow in the [docs](docs/README.md), browse the [roadmap](ROADMAP.md)
or see [what changed](CHANGELOG.md).

- [Report a bug or suggest an idea](https://github.com/mohitkale/reel-studio/issues/new/choose). For security issues, follow the [security policy](SECURITY.md).
- Read the [contributing guide](CONTRIBUTING.md) to add a [scene type or theme](docs/CONTRIBUTING_SCENES.md) or [presenter](docs/CONTRIBUTING_PRESENTERS.md).
- See [CI and verification](CONTRIBUTING.md#verify-in-proportion-to-the-change) for the PR `gate`, how `ci:full` selects checks, browser reports and automatic cleanup of compiler and closed PR caches.

## License

The application code is [MIT](LICENSE). HyperFrames is Apache-2.0 and the
speech phonemizer is GPL-3.0-or-later. See the [licensing guide](docs/LICENSING.md)
for dependencies, models, fonts and provider terms.

Built by [Mohit Kale](https://github.com/mohitkale) with Cursor Agent, OpenAI Codex and
[Claude Code](https://claude.com/claude-code).
