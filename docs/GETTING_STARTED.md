# Getting started

Reel Studio runs on your machine. Projects, media and renders stay local; AI,
stock and cloud voice providers are optional and only receive data when you
configure and use them.

## Requirements

- Node **24 LTS**, minimum **24.15** (`.nvmrc` selects major 24).
- FFmpeg and FFprobe on `PATH`.
- An installed Chrome or Chromium browser, used for local exports.
- Writable local SQLite and media directories.

Speed depends mostly on CPU cores. Measured on a Linux machine with
`comparison.json` (33 s of narrated video at Standard quality): 123 s with 4
cores and 192 s with 2 cores, about six times the video's length on a 2-core
laptop. Studio uses about 1.6 GB of memory while idle, so 8 GB of RAM is a
comfortable minimum. Draft exports, which the first video uses, are faster.

## Install and run

In a copy of the repository, double-click **Start Reel Studio.command** on
macOS or **Start Reel Studio.cmd** on Windows. On Linux run
`node scripts/launcher.mjs`. Keep the window open. The launcher checks
prerequisites, asks before installing dependencies (which may fetch Chrome)
or preparing the database, and opens the local address when ready. New
databases start without demos. Voice model download is a separate choice.

Downloaded the ZIP instead of cloning? The launchers are not signed. On macOS,
Control-click **Start Reel Studio.command** and choose **Open** the first time.
On Windows, if SmartScreen appears, choose **More info** and **Run anyway**.
Install Node.js 24 LTS first from [nodejs.org/en/download](https://nodejs.org/en/download).

If port 3000 is busy, use the address printed in the window. Add
`--no-open` to the Linux command to skip opening a browser on any system.
Launching again reuses the running Studio. Type `q` and Enter or press Ctrl+C
in the original window to stop the app and its worker. If startup fails,
follow the displayed recovery steps. After installing dependencies,
`npm run doctor -- --fix` asks before downloads. Restart the launcher.

### Developer setup

For a manual install with seeded examples, run the following commands. On Linux
x64, run `export ONNXRUNTIME_NODE_INSTALL_CUDA=skip` first: without it `npm ci`
tries to download a CUDA build of ONNX Runtime and fails on machines with no GPU
toolkit. The launcher sets this for you.

```bash
npm ci
npm run setup
npm run doctor
npm run dev
```

`npm run dev` and the launcher use Webpack to avoid a Turbopack reload loop in the
Series editor. The launcher also hides Next's developer badge.
During a rebuild, Studio keeps the last complete route manifest available so
video and image requests can continue while another page compiles.
Open `http://localhost:3000`. Setup creates missing `.env.local` settings, safely
migrates recognized databases and seeds examples; it never overwrites existing
configuration. For Series narration, download Kokoro in setup or run
`npm run voice:download` once. Narration is off by default for the Generate flow.

| Command                           | Purpose                                   |
| --------------------------------- | ----------------------------------------- |
| `npm run demo`                    | Setup plus supervised development launch  |
| `npm run doctor`                  | Required and optional runtime diagnostics |
| `npm run sample:export`           | Credential-free example MP4               |
| `npm run build` / `npm run start` | Build and run the production app + worker |
| `npm run seed:gallery`            | Install bundled gallery examples          |
| `npm run mcp`                     | Start the stdio agent integration         |

The launcher supervises the web app and one durable production worker. Do not
start a second worker for ordinary use. In development, editing source during an
active render can interrupt that job. Retry after the reload. When work finishes,
press Ctrl+C once and wait for the web app and worker to exit. On macOS,
supervised Series narration runs Kokoro in a separate thread so it can release
the model when Studio closes.

## Make a first video

In Simple mode, **Your first video** offers two built-in examples. Choose
**Local example**, change **Opening line** and press **Play preview**. This
plays the storyboard with text and timing. For the rendered version choose
**Export sample MP4**. Keep Studio open, play the result, then download it.
Search **Library** for your opening line. You can also reopen the draft
under **Recent videos** on Create.

For narration, choose **Continue → Download the voice**. Studio downloads
about 92 MB from Hugging Face and verifies the model before using it.
Play a sample to hear the local voice. Choose **Back → Use my script** to
create a voiced episode. If you opened the editor before the download
finished, retry the preview after setup. No restart is required.

Choose **Continue** to configure optional voice and writer settings, or
**Skip setup** to go straight to Create. Return via **Settings → Run setup again**. The sample and manual storyboard paths work offline after setup.
A local voice needs a one-time model download. Writing from a topic needs a
configured writer, which can be local. Fetching online links needs a network
connection. [CLI](CLI.md), [MCP](MCP.md) and [Series](SERIES.md) are available
independently of setup.

Already have a script? Choose **Use my script** in setup or **Paste my script**
on Create to give each scene a separate headline and review suggested visuals.
A successful **Save and preview** finishes setup in your current mode. Closing
the form or correcting a failed save leaves setup available. To revisit the
walkthrough, choose **Settings → Run setup again**.
Library follows queued and running episode exports automatically. **With narration**
includes episodes with spoken lines. If an export fails, any previous successful
download remains available.
Find the latest MP4 in **Library → Completed** and select **Download MP4**.

To narrate all the text, paste it into **Create**, choose **Use my words**,
and separate scenes with blank lines or choose **Split into scenes** for
one paragraph. Set the frame and choose **Save and preview**. This uses
local Series defaults. No writer, research or paid provider is needed.
Choose **Use a writer** to work from an idea or link instead.

1. On **Projects**, choose **Create production**, paste a few sentences and select
   **Build draft**. No AI key is needed; the local planner arranges your content.
2. Preview the scenes in the editor, optionally add narration, then select
   **Export MP4**. Follow the render and download it under **Renders**.
3. For an AI-written draft, choose **Create with AI** after configuring a provider
   in **Settings**. For an unattended video, enable **Quick Produce**.

### Start from an example

On **Create**, choose a video under **Start from an example**, or choose
**Browse all examples** to see the theme, scene types and length of each
storyboard. The studio loads the published showcase previews from GitHub as
they scroll into view. The storyboards, manual edits, and video export work
offline with the local voice and renderer already set up.

Choose **Change the text first** to edit the title, headlines, or narration,
then select **Make my version**. With a writer configured, you can also enter a
new topic and choose **Rewrite for this topic**. The words and scene details
appear for review with the same types and order before you make the video.

## Make a Geo Story

After setup you can do this with just the local Studio running. Leave the
internet disconnected if you like. The first preview has captions and no
audio. It needs neither a writer nor a voice model.

1. Open **Create → Geo Stories**. In **Search places**, type `Vancouver`.
   Compare the two regions, then use the arrow keys and Enter to choose
   **CAN**. The map waits for you to choose.
2. Select **Enter coordinates**. Name a fictional stop **Lantern Quay**.
   Enter latitude `49.35` and longitude `-123.65`. Choose **Add place**.
   Give the episode a title and try “Our imaginary ferry leaves Vancouver
   for Lantern Quay” in **Narration**.
3. Select **Play map**. Check both numbered stops and the caption. Try
   a narrow screen at 375 px, then **Save and preview**. Find the title in
   **Video library**. In **Scenes**, move a stop, choose **Undo edit** and
   check the original order. [Edit a map and its layers](SERIES.md#direct-a-saved-map).
4. Open **Series → Geo Stories** and watch **Eastbound to the West**.
   Scrub to the second scene. The marker crosses 180° without turning
   around. Try Home and End on the playhead. Compare the result with
   [eight frames from the draft MP4](assets/geo-decoded.jpg).
5. Choose **Remix story**. Keep the highlighted timing words when changing
   narration. **Save remix** makes a copy. For a new route choose
   **Change subject**, replace the places and script, name the channel and
   save. Choose **Next episode** to check that the look carries over and
   the stops start empty. [Draft a three-part series](SERIES.md#remix-a-story).
6. Try **The day Fiji turned striped** for dated observations or **A bridge
   the width of a pen** for historical change. Check the units, dates,
   illustration labels and source credits before reusing a scene.
   [Review the sources](SERIES.md#review-and-repair-geographical-sources)
   and [check offline readiness](#check-offline-series-production) before rendering.

To test the same examples from an assistant, follow the
[Geo Stories MCP walkthrough](MCP.md#geo-stories-over-stdio). For a client,
keep the approved cut and its original files together, then
[check the delivery](#plan-and-deliver-a-post) before sharing anything.

## Simple and Pro

A clean install opens in **Simple**: five destinations (Create, Library,
Podcasts, Brand, Settings), a first-run setup (ready check, voice, who writes the
storyboard) and one Create box. **Pro** adds every editor and manual workspace.
An install that already has videos opens in Pro with nothing moved. Switch in
the header or in **Settings**, which also has **Run setup again** and **Review
each video before it is made**. Switching never changes your videos.
Create and Library show a frame from a project's latest finished video. Simple
shows up to three recent videos below the Create box.

**Settings** also has **What runs by itself** (web research, voice, music and
captions; each can be changed for one video under More options on Create). On a
finished video, **Change it** edits text, scene type, media, theme and music.
Drag the scene handles or use the move buttons to reorder. **Undo edit** and
**Redo** use saved edit history. **Update video** keeps the previous MP4 so you
can open it immediately. With a storyboard writer configured, **Regenerate
copy**, **Shorter**, **Longer**, and **Tell me what to change** preview changes
for review before rendering. **Share it** copies a caption with hashtags.
**Make other sizes** keeps the finished
video's words, look, captions and recorded narration and makes the other two
sizes. The original and both versions are listed together. **Make it with this
voice** produces a version with another voice from the same storyboard.

While a video is being made, the result page shows the current step and elapsed
time. Play the draft preview once the scenes are laid out, then watch the scene
cards fill in with rendered stills. Reloading reconnects to the saved job. If
a step fails, **Try this step again** resumes from the failed work and reuses
finished steps.

**Music**: twenty bundled tracks (all CC0, generated here) with mood tags, energy and an
exact beat grid. Under More options on Create you can pick one and preview it; the
default is automatic, which follows the look's music mood. Cut suggestions snap to
the exact grid of a bundled track.

**Narration** is cleaned before the voice reads it: numbers, money, percentages,
dates, ordinals, units, links, handles and acronyms are spoken in words, and emoji
are dropped. A starter list covers common tech and brand terms. Add your own under
**Settings, How the voice says things** (`word = how it sounds`); only the narration
changes, never the text on screen. The storyboard linter warns when narration has
characters a voice cannot say. Narration also gets short pauses between sentences and
paragraphs, a beat before a punchline or a number, and a slightly slower first
sentence; `voice.speed` in a storyboard now changes the speaking rate. The same
Settings card can play a line as written and cleaned up, so the two can be compared by
ear.

On a finished video, **Publishing kit** gives a title, description and hashtags with
copy buttons, whether each fits YouTube, Shorts, Reels, TikTok and LinkedIn, and one zip
with the text, storyboard and captions. Reopen an older render to download
that cut's saved kit and thumbnails, even after editing the project. If an
older kit is missing, **Try to recover from this render** uses only its render
files. Check warnings for unavailable text, chapters, captions or images.
Download the matching MP4 separately.
Every video export also saves a posting folder in `media/exports/render-<id>/`
with the MP4, storyboard, title, description, hashtags, SRT and WebVTT captions,
and landscape and vertical PNG thumbnails. When there are no captions, the
caption files contain no cues.

**Long videos**: choose **5 min** on Create. The writer plans the chapters first, then
writes each chapter's scenes (one model call for the outline plus one per chapter, so a paid
provider is charged for each). The storyboard marks where chapters start; the publishing kit
turns them into YouTube timestamps, and the linter warns when a long video has no chapters or
goes more than 90 seconds without a hook, stat, quote, chart or comparison.

**Shorts from a long video**: on a finished video, **Make shorts from this** picks three to five
self-contained runs (by chapter, or at the scenes that open a new thought), adds a hook when a run
lacks one and a closing line, and makes each a vertical short. The choice is plain code, so the same
video always gives the same shorts. Over MCP, `revise_video` with `derive: "shorts"` does the same. Over REST, `POST /api/scripts/:id/cutdowns` with `writer: { providerId }` also asks your storyboard writer to sharpen each short's opening line (it may change only the first scene; if it fails, the plain-code hook stays). The shorts are made as one batch: the response carries a `batchId`, and `GET /api/production-batches` shows all of them together.

**Scenes on the beat**: `beatSync: "auto"` in a storyboard (or **Scenes on the beat** on a series) starts each scene on a beat of the bundled music. Only the silence between two scenes changes (0.3 to 0.8 s, usually under a tenth of a second off the usual 0.45 s); narration is never stretched. Music you uploaded has no known beats, so it keeps the even gaps. A real 4-scene render on a 60 bpm track started its scenes at 4.5 s, 9.5 s and 14.5 s (frame-exact on the half beat); nobody has yet judged by ear whether it feels better.

**Brand kit stings**: on **Brand**, a kit can name an uploaded audio file (up to 30 seconds, uploaded in Assets) to play at the start and another at the end of every video that wears it. A video made with a kit that has stings gets them without asking; `stings: "off"` in the storyboard turns them off, and `stings: "auto"` adds the bundled chimes where the kit names none.

**Series and many videos at once**: a series is a saved set of defaults (look, format, length, voice, voice style, language, brand kit, intro and outro chimes,
music). On **Make many videos** (`/batch`, linked from Create), paste topics or a CSV, pick a series,
and the topics are written and made one at a time, each with its own status, retry, pause and resume.
`create_video` over MCP takes a `series` name, and `list_options` lists the saved ones.

See [Creating videos](CREATING_VIDEOS.md) for the full workflow.

## Configuration

Optional variables are documented in [`.env.example`](../.env.example); keep real
credentials in the private `.env.local`.

**Local AI.** In **Settings → Local AI director**, save an existing server
endpoint, check the connection, pick a model, then save again. Reel Studio does
not install, start or download these servers or models.

| Server    | Default endpoint         |
| --------- | ------------------------ |
| Ollama    | `http://127.0.0.1:11434` |
| LM Studio | `http://127.0.0.1:1234`  |
| llama.cpp | `http://127.0.0.1:8080`  |

Loopback is the default; private LAN endpoints need an explicit per-provider
opt-in. Settings are stored in owner-protected `.data/local-ai-config.json`,
separate from cloud keys.

**Transcription.** Optional local transcription uses your whisper.cpp through
`WHISPER_CPP_BIN` and `WHISPER_CPP_MODEL`. Captions with estimated timing work
without it.

**Docker (trusted development only).**

```bash
cp .env.example .env.local
docker compose up --build
```

Compose publishes `127.0.0.1:3000`, supervises app and worker, and mounts source
writable for hot reload. Rendering uses host CPU and memory. For model servers on
the host use `host.docker.internal` with explicit LAN opt-in.

## What stays local

| Capability                   | Local behaviour                                     |
| ---------------------------- | --------------------------------------------------- |
| Projects, scripts, podcasts  | SQLite database                                     |
| Uploaded assets and renders  | Files under `media/` (git-ignored)                  |
| HyperFrames preview + export | Runs on your machine or in Docker on localhost      |
| Kokoro voice                 | In the browser or a local server, no key            |
| Bundled music                | CC0 files in `public/music/`                        |
| Planning                     | Manual, deterministic, Ollama, LM Studio, llama.cpp |

Data leaves your machine only when you configure and use a provider: Gemini or
OpenAI (the prompts you submit), Pexels, Pixabay or Unsplash (search queries),
ElevenLabs or Cartesia (text, and cloning samples if used) and Jamendo (music
search). There is no analytics or telemetry. See [SECURITY.md](../SECURITY.md).

Narration with the local voice, checked on a fresh clone (17 Nov 2026, macOS, Node 24.18,
Intel i7-9750H): `git clone`, `npm ci` (2 min), `npm run setup -- --voice` (48 s, including the
90 MB model), `npm run dev`, then a narrated video from a storyboard
(`node bin/reel-studio.mjs render motivation.json --quality draft`, 55 s for 20.8 s of video).
The MP4 had a video and an audio stream at -14.0 LUFS. Creating a video from a typed prompt on
the home screen also needs an AI writer (a Gemini or OpenAI key, or a local model).

Voices and providers:

| Provider      | Runs where  | Key      | Notes                                       |
| ------------- | ----------- | -------- | ------------------------------------------- |
| Web Speech    | Browser     | No       | Instant preview only                        |
| Kokoro        | Browser     | No       | Apache-2.0 82M model, 54 voices             |
| Kokoro server | Local Node  | No       | Same model; used for podcasts and jobs      |
| Cartesia      | Cloud       | Yes      | Vendor terms; cloning available             |
| ElevenLabs    | Cloud       | Yes      | Vendor terms; free tier uses a WAV fallback |
| VoiceForge    | Self-hosted | Optional | Separate project; engine licences vary      |

Generated and cloned voices can be restricted by provider terms; see
[licensing](LICENSING.md).

## Upgrading and rolling back

1. Stop the app and background worker.
2. Back up the SQLite database, `media/`, `.env.local` and the whole Studio
   home (`REEL_STUDIO_HOME`, normally `.data`) together. Include WAL/SHM
   files and the campaign index `client-work.sqlite` if present. Protect
   the backup as it can contain credentials.
3. Update the code, run `npm ci`, then `npm run setup` (applies migrations through
   the backup-aware runner).
4. Run `npm run doctor`, restart, and open an existing project and export.

To roll back, stop the app and worker, restore the matching database, media,
Studio home and configuration, check out the prior release and use its locked install. Never open an
upgraded database with an older app. Keep the backup until the upgrade is accepted.
Use `npm run db:migrate` for migrations; never `db:push` on an existing database.
Older release notes are in [archive/releases](archive/releases/).

For a v2 Series library, include `media/series` (episodes, uploaded originals, saved takes and renders) and separately configured private take or media storage in your backup. Protect local environment files and tokens. Restore into an empty directory with the old app stopped, then verify a saved episode and an original file before switching back. For a disposable rehearsal, supply a clean, dependency-provisioned checkout of the v2.0.0 tag:

```bash
node scripts/verify-series-v2-upgrade.mjs ../reel-studio-v2
```

The rehearsal uses temporary data and a consistent SQLite snapshot. It checks both the upgraded working copy and a separate backup restored with the v2 code. See [release evidence](RELEASE_READINESS.md#v3-source-release-decision).

Problems? See [Troubleshooting](TROUBLESHOOTING.md).

## Check offline Series production

After setup, open a saved episode's **Render** tab and choose **Check offline
readiness**. From the repository, run the same check against a local JSON file:

```sh
node --import tsx scripts/series-render.ts examples/series/voices/local-english.json --readiness
```

The JSON report lists Node, FFmpeg, FFprobe, Chrome, fonts, runtime files,
episode assets and the voices used by the episode. Missing prerequisites include
a remedy. With a saved episode, MCP returns the same report from
`render_series_episode { "id": "<episode id>", "readiness": true }` using
`studio:read`. The check reads local files and runs version probes. Setup and
model downloads remain explicit. Render submission repeats the check before
queueing work.

For a native smoke test, run `node scripts/verify-series-offline.mjs` inside
a network-isolated environment with loopback enabled. On macOS the included
profile applies to the renderer and all its children:

```sh
sandbox-exec -f tests/fixtures/loopback-only.sb node scripts/verify-series-offline.mjs
```

A remote assistant receives the content you submit to it. For fully local replay, use saved JSON or a local stdio MCP client. The [four-case offline benchmark](QUALITY.md#offline-series-benchmark) includes a skit, a child story, an essay and a supplied image.

The fixture uses the installed Kokoro model with an empty take cache, then
decodes the resulting MP4 and reports frame size, duration and audio format.

For the SDK stdio comparison, run the fixture with `--mcp` against a local Studio
inside the same loopback-only environment. Set `REEL_STUDIO_URL` and a named
`REEL_STUDIO_MCP_TOKEN` with `studio:read`, `studio:write`, `production:submit` and `production:automatic` for the unattended render. The [scoped SDK transcript](MCP.md#local-series-production-transcript) also tests an approval-only submission.

## Clients and campaigns

In **Library → Clients and campaigns**, create a client and campaign with a
brand kit, due date and allowed assets. Check **Active campaign** before
creating content. Switch to the unassigned view for existing solo projects.
This is local organization. Anyone with access to this Studio can switch
campaigns.

Use **Download assignment backup** before a bulk move. Review the affected
links, then confirm the move. Existing files and saved branding stay in place.
Move them back or use **Restore assignments from a backup** and check the
counts before replacing the index. Back up the full Studio data directory,
database and media separately. Assignment backups contain links only.
The optional index is created on first use in `client-work.sqlite` under
`REEL_STUDIO_HOME` (default `.data`). Older libraries need no conversion.

In **Factory**, filter by client, campaign and status to find pending render
decisions, failed jobs and finished exports. Check the title, revision,
destination and due date before retrying a failed item. Use the job ID
when two exports look alike. Successful files remain available.

**Make the video** in Simple mode or **Start rendering** in Factory authorizes making a video. For a decision on the
finished MP4, open **Client review and sign-off**. Download the review
copy and feedback template. Share them yourself. Enter the reviewer and
a time in seconds to add a note or request changes. Select a time to
revisit it. Imported feedback must match this cut. Confirm the named
reviewer’s decision with **Record approval**. A new render, changed
file, client assignment or kit requires a matching review. History
stays local. A recorded name is an acknowledgement, without identity
verification.

## Plan and deliver a post

Open **Library → Post planner** and choose a saved video or episode.
Select a draft or rendered version, enter the channel, choose the destination,
and enter a local date, time and timezone such as `Asia/Kolkata`. Check the
campaign before choosing **Plan post**. If a time falls in a skipped or
repeated hour, pick a different minute. Switch between the list and
**Calendar view**, filter campaigns or reschedule. Check missing or
revised drafts, unreviewed work and duplicate slots. Planning never posts.
Use **Mark as posted** only after confirming publication.

To deliver a rendered version, expand **Prepare delivery** on its post.
Choose the destination, run **Check delivery**, resolve blockers and review
the advice. For a Series cut this may create its local creator bundle.
Check the rights and posting copy before **Save local package**.
Studio verifies the selected MP4 and campaign approval, then saves a
matching video, thumbnails, posting text, available captions and a checksum
manifest under `media/deliveries`. A draft has no delivery files. Choose
the finished cut under **Reschedule → Version** to update a planned draft. Older renders without a
saved revision or timing data may need a new export.

For a Geo Story, open `bibliography.json` and `credits.json` in the package. Check the source editions, dataset dates, permissions, map imagery and both subtitle files against the intended use. The delivery omits the editable episode, imported tables and private source passages. Keep the creator bundle and the original render’s `.remix.json` locally. A recorded rights statement still needs your review.

If two campaigns have the same name, verify the client and the campaign ID in the manifest. An approval covers the selected cut, campaign, kit and frozen map sources. After editing, render a new version and review it separately. To recover version A after editing B, restore the original campaign and kit, choose A in **Reschedule → Version**, then check delivery again. Keep the original video, snapshot and bundle together. If verification fails, restore the matching files from backup. Do not edit the manifest to match a changed file.

**Save scheduler copy** writes the selected assets, `schedule.csv`,
`post.v1.json` and `manifest.json` to a versioned folder under
`media/scheduler-outbox`. Match the scheduled platform first. Use
**Copy text** or **Copy folder path** for a manual handoff. Retrying
the same handoff verifies and reuses the same folder. A failed handoff
leaves the post unposted. A new schedule produces a different folder.
Discard obsolete schedules in your downstream tool before using a new one.

The adapter receives a stable key and returns a receipt after a local
write. The JSON records the cut, UTC instant, original timezone and a
manual action. No service reads this folder automatically.

### Optional Postiz scheduling

To use [Postiz Cloud](https://docs.postiz.com/public-api/posts/create), connect a channel there, set `POSTIZ_API_KEY` in the server's `.env.local` and restart Studio. Leave it empty for offline work. The key stays on the server. Scheduling is available only in the web app for Instagram Reels, YouTube including Shorts, and LinkedIn. Use manual delivery for TikTok or files over 256 MiB.

Choose a future slot and run **Check delivery**. Resolve blockers and verify the media rights. Under **Schedule with Postiz**, load the connected accounts. This contacts Postiz. Select the exact account, review the public copy, disclosure options and time, then approve **Upload and schedule public post**. The server sends the selected MP4, copy, settings and schedule to Postiz. Leave more than a minute after upload. Scheduling can publish a real public post.

Check delivery again to see the stored scheduling receipt. Verify publication separately. Changing the local calendar cannot change a remote post. Manage edits and cancellations in Postiz. If confirmation fails, check the remote calendar before creating a new slot. Studio blocks another submission from that slot to prevent duplicates. An upload may remain in Postiz if scheduling fails.
