/** Curated, public films only. Campaign schedules and unreleased files stay off the site. */
export interface Film {
  id: string;
  title: string;
  hook: string;
  duration: number;
  format: "16:9" | "9:16" | "1:1";
  source: string;
  poster: string;
  captions: boolean;
  watchOnly: boolean;
  note?: string;
}

function film(
  id: string, title: string, hook: string, duration: number, format: Film["format"],
  options: Partial<Pick<Film, "source" | "poster" | "captions" | "watchOnly" | "note">> = {},
): Film {
  return {
    id, title, hook, duration, format, source: `films-v1-${id}.mp4`,
    poster: `${id}.webp`, captions: true, watchOnly: false, ...options,
  };
}

export const premiere = film("special-delivery", "Special Delivery", "Kai’s new alarm clock has a beak.", 15, "16:9",
  { source: "storytime-v3-2-special-delivery.mp4", note: "Change the chick to a rabbit. Adjust the moment its ears appear." });

export const cartoons = [
  film("they-need-the-box", "They Need the Box", "An $80 cat bed. A free box. Guess who wins.", 17, "16:9",
    { source: "storytime-v3-2-they-need-the-box.mp4", note: "The starter uses local voices. The delivery differs from this recording." }),
  film("double-coffee", "Double Coffee", "The stop button has a little delay.", 20, "16:9",
    { note: "Try changing the café dialogue. The starter uses local voices and the same doubling trick." }),
  film("what-did-i-miss", "What Did I Miss?", "Gus turns away just as the crowd erupts.", 15, "16:9",
    { note: "Move a tile to change how the chain reaction ends." }),
  film("five-stars", "Five Stars", "A fictional mug ad with a surprise.", 15, "9:16",
    { note: "A sample shop promo for a fictional product. Change the animal or the verdict." }),
  film("the-new-hire", "The New Hire", "Mae’s newest barista fits in a coffee cup.", 12, "1:1",
    { note: "Time the close-up to catch the panda’s wave." }),
  film("the-forecast-said-sunny", "The Forecast Said Sunny", "One umbrella. No clouds. Good call.", 15, "9:16",
    { note: "Time a splash to the umbrella opening at the market." }),
  film("extra-foam", "Extra Foam", "Did my coffee just purr?", 15, "16:9",
    { source: "storytime-v3-2-extra-foam.mp4", poster: "extra-foam-cast.webp", note: "Change how far the kitten jumps." }),
  film("last-bean", "The Last Bean", "One coffee bean left. Don’t drop it.", 17, "16:9"),
];

export const routines = [
  film("one-more-turn", "One More Turn", "Three salsa steps and one very dizzy friend.", 24, "16:9",
    { note: "Try a slower tempo or change partners’ hand positions." }),
  film("the-last-white-kurta", "The Last White Kurta", "Can Dev get through Holi without a spot?", 30, "9:16",
    { note: "Move the umbrella cue and see where the colours land." }),
];

export const worlds = [
  film("the-shortcut", "The Shortcut", "Pip has a ball to deliver across town.", 33, "16:9",
    { source: "worlds-v3-1-the-shortcut.mp4", poster: "the-shortcut.jpg", note: "Move a commuter into the path of the station crowd." }),
  film("one-small-push", "One Small Push", "A runaway pendulum and a coffee break.", 20, "16:9",
    { source: "worlds-v3-1-one-small-push.mp4", poster: "one-small-push.jpg", note: "Change the weight of the cup and watch the wrists." }),
];

export const cinematic = [
  film("vinyl-to-saturn", "Vinyl to Saturn", "A record spins into the rings of Saturn.", 10, "9:16", { captions: false }),
  film("universe-in-a-drop", "A Universe in a Drop", "Look closer. A world hides inside a drop.", 18, "9:16", { captions: false }),
  film("impossible-transitions", "Impossible Transitions", "Follow a circle from orbit to a flower.", 8, "9:16", { captions: false }),
];

export const formats = [
  film("they-need-the-box-portrait", "They Need the Box", "The same little cat, framed for a phone.", 17, "9:16",
    { note: "A portrait remix of the widescreen starter with local voices in place of the recorded performance." }),
  film("coffee-refill", "The Mug That Refills Itself", "Learn the cut that makes the coffee return.", 26, "9:16", { watchOnly: true }),
  film("suitcase-holiday", "My Suitcase Took a Holiday", "Home in London. Luggage in Rome.", 18, "9:16",
    { watchOnly: true, note: "The animated route uses Natural Earth map data." }),
];

export const films = [premiere, ...cartoons, ...routines, ...worlds, ...cinematic, ...formats];
