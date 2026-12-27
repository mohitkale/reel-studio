# Writing a script people finish

## Shape

| Part                  | Job                                      | Example                                                           |
| --------------------- | ---------------------------------------- | ----------------------------------------------------------------- |
| Hook, first 2 seconds | A problem, a surprise or a claim to test | "My fridge is broken. The back is hot!"                           |
| Turn                  | Make the viewer want the answer          | "Freezing. So where is the heat coming from?"                     |
| Answer                | One idea, in plain words                 | "A fridge does not make cold. It moves heat out."                 |
| Payoff                | A twist, a use or a joke                 | "So if I leave the door open, the kitchen gets cooler?" "Warmer." |

- One idea per video. Save the second idea for the next one.
- About 2.5 spoken words a second: 20 seconds is 50 words, 40 seconds is 100.
- Short sentences. Read them aloud. Cut greetings, "in this video" and "did you know".
- In explainers, quizzes and other text videos the headline is on screen, so make it add to the voice. Stickman skits usually don't show it.
- End on the payoff. Don't add "like and subscribe" unless the user wants it.

## Stickman skits

- Give each character a reason to talk: one is confused or overconfident, the other knows. Bob and Ana are the built-in pair.
- One spoken turn per scene. Set `staging.speaker`, or add `staging.additionalLines` for a quick reply in the same shot.
- `pack.stickLook` sets the drawing style: `minimal-ink`, `notebook`, `noir`, `cartoon`, `whiteboard`, `retro-tv`, `neon`, `paper-cut` or `rooftop`.
- `pack.directShots: true` keeps the camera close, so captions don't cover the characters. **Don't add `staging.acting` or `staging.direction` to those scenes. They switch the close camera off.**
- The characters pose and react by themselves, and `pack.autoStories: true` adds actions that match the words. If a gesture isn't in the list, such as yawning, let the voice carry it.
- To pick an action yourself, set `staging.stick.story`. See the list with `fields scenes.staging.stick.story`.
- An action must fit the line. A random gag hides the point.

## Smallest useful storyboard

```json
{
  "version": 1,
  "title": "Why your fridge is warm on the outside",
  "format": "9:16",
  "pack": {
    "id": "stickman-skit",
    "version": 1,
    "stickLook": "notebook",
    "directShots": true,
    "autoStories": true
  },
  "scenes": [
    {
      "type": "hook",
      "headline": "It is warm!",
      "narration": "My fridge is broken. The back is hot!",
      "staging": { "key": "hook", "speaker": "bob" }
    },
    {
      "type": "statement",
      "headline": "From the milk",
      "narration": "A fridge does not make cold. It moves heat out.",
      "staging": { "key": "answer", "speaker": "ana" }
    }
  ],
  "publish": {
    "title": "Your fridge is a heater (and that's the point)",
    "description": "A fridge carries heat from inside to the back, which is why the outside feels warm.",
    "hashtags": ["science", "stickman"],
    "thumbnailText": "Fridges make HEAT?"
  }
}
```

Don't reuse this example's words in a real video.
