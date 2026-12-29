---
name: clip-reel-highlights
description: Review and export captioned highlights from an already transcribed local recording using Reel Studio MCP. Use for topic-based highlights, automatic portrait crops and short clips from an interview or demo.
license: MIT
---

# Clip Reel Studio highlights

Use a recording the user controls. Work with a ready transcript on the connected Reel Studio computer. If the user has a file, have it imported through Recordings or use the local stdio `create_video` source with `wait:false` when import is requested. Import starts local transcription. Keep its recordingId. Do not send audio to remote providers.

Use `create_series_episode` with `{"growth":{"action":"marketingStarter"}}` or the user's existing campaign master. Set `pack.marketing.clipper` in that storyboard. For example:

```json
{
  "topics": ["onboarding", "first sale"],
  "minSeconds": 15,
  "maxSeconds": 45,
  "count": 3,
  "reframe": "auto"
}
```

Call `create_series_episode` with a single `growth` object containing `action:"highlights"`, the `recordingId` and `storyboard`. No accept value means preview. Show the passages, start and end times, reasons and crop policy. Use blur for screen recordings when edges matter. Auto looks for localized motion and otherwise keeps the whole frame. If nothing fits, adjust duration and review again.

For a requested export of the reviewed set, repeat the same growth object with the returned `accept` inside it. Only on HTTP MCP also send top-level `dryRun:false`. If the source or options changed, preview again. A denied or ambiguous submission is a reason to check status, never to retry blindly.

Query `create_series_episode` with `{"growth":{"action":"highlightStatus","recordingId":"RECORDING_ID"}}` until done or failed. Return local clip links and the supplied posting copy. Do not post them.
