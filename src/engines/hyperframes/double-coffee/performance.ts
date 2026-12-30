import type { SeriesEpisode, SeriesTimeline } from "@/series/schema";
import { cafeCamera, type CafeAction } from "@/series/cafe";
import { releaseProps } from "@/video/prop-motion";

const slots = ["left", "right", "guest"] as const;
type Slot = typeof slots[number];
type Event = CafeAction & { at: number; actor: Slot; until: number };
type Item = NonNullable<Event["prop"]>;
const dimensions = {
  cup: { width: 102, height: 132 },
  bean: { width: 66, height: 84 },
  tea: { width: 104, height: 85 },
};

const stack = [
  [1040, 798, -370, -211, -280],
  [1152, 798, -110, -90, -40],
  [1264, 798, 330, -122, 140],
  [1096, 664, -310, -260, -290],
  [1208, 664, 410, -187, 360],
].map(([x,y,vx,vy,spin]) => ({
  x: x!, y: y!, vx: vx!, vy: vy!, spin: spin!, ...dimensions.cup,
}));

const grip = (actor: Slot) => actor === "left" ? { x: 626, y: 593 } : { x: 1298, y: 593 };
const top = { x: 1177, y: 530 };
const loose = (prop: Item, event: Event, behind: boolean) => {
  const start = behind ? { x: 876, y: 664 } : grip(event.actor);
  const sign = event.actor === "right" ? -1 : 1;
  return releaseProps([{
    ...start, ...dimensions[prop],
    vx: event.vx ?? (behind ? 770 : sign * 188),
    vy: event.vy ?? (behind ? -1130 : -108),
    spin: event.spin ?? (behind ? 440 : sign * 220),
  }], behind ? 994 : 864, 3);
};

/** Compile once against measured speech. All state is addressable by time,
 * including events spanning a cut and the resting pose after an impact. */
export function performancePlan(episode: SeriesEpisode, timeline: SeriesTimeline) {
  const settings = episode.cafe!;
  const cast = episode.cast ?? [];
  const speaker = (id?: string): Slot => slots[cast.findIndex(c => c.id === id)] ?? "left";
  const events: Event[] = [];
  const shots = episode.scenes.map((scene, index) => {
    const beat = scene.cafe ?? {};
    const timing = timeline.scenes[index]!;
    const { start, dur } = timing;
    const actor = speaker(timing.lines[0]?.who ?? scene.lines[0]?.who);
    const at = timing.lines[0]?.start ?? start;
    const end = start + dur;
    const actions = beat.actions ?? [];
    for (const cue of actions) {
      const role = cue.actor ?? actor;
      events.push({
        ...cue, actor: role, until: end,
        at: Math.min(end - .001, cue.at === undefined ? at : start + cue.at),
      });
    }
    if (actor === "guest" && !actions.some(a => a.action === "enter"))
      events.push({ action: "enter", actor, at: start, until: end });
    return {
      ...(scene.director ? { motionFlow: scene.director.flow } : {}),
      ...(scene.compose?.motionFlow ? { motionFlow: scene.compose.motionFlow } : {}),
      ...beat, id: scene.id, start, end, at, actor, camera: scene.director?.angle && scene.director.angle !== "speaker"
        ? scene.director.angle : cafeCamera(beat, actor, index),
      lines: timing.lines.map(l => ({
        at: l.start, end: l.end, text: l.text, speaker: speaker(l.who), mouth: l.vis,
        caption: !episode.episode.noCaps.includes(scene.id),
      })),
    };
  });
  events.sort((a,b) => a.at - b.at);
  const sounds: { at: number; kind: string; gain: number }[] = [];
  const tracks: {
    at: number; until: number; behind: boolean; prop: Item;
    motion: ReturnType<typeof releaseProps>;
  }[] = [];
  const flights: {
    start: number; end: number; prop: Item; from: {x:number;y:number};
    to: {x:number;y:number}; via: number; spin: number;
  }[] = [];
  const held: { actor: Slot; prop: Item; start: number; end: number }[] = [];
  const addSound = (kind: string, at: number, gain = 1) => sounds.push({ kind, at, gain });
  let count: number | undefined;
  for (const shot of shots) {
    if (shot.count !== undefined && shot.count !== count) {
      if (count !== undefined) addSound("count", shot.at);
      count = shot.count;
    }
    if (shot.stack) addSound("stack", shot.at);
  }
  const impacts: { at: number; x: number; behind: boolean }[] = [];
  for (const [i, event] of events.entries()) {
    const { action, actor, at } = event;
    const next = events.slice(i+1);
    const reset = next.find(a => a.action === "reset")?.at ?? timeline.total;
    const owner = held.find(h => h.actor === actor && h.start <= at && h.end > at);
    const prop = owner?.prop ?? event.prop ?? "cup";
    if (action === "hold" || action === "catch") {
      if (owner) owner.end = at;
      const flight = flights.find(f => f.end === at);
      held.push({ actor, prop: flight?.prop ?? prop, start: at, end: reset });
    }
    if (action === "throw" || action === "drop") {
      if (owner) owner.end = at;
      else held.push({actor, prop, start: Math.max(0,at-.55), end:at});
    }
    if (["press", "ring", "rewind", "catch", "throw", "spill", "miss"].includes(action))
      addSound(action, at);
    if (action === "throw" || action === "spill") {
      const target = next.find(a => a.action === "catch" && a.at > at && a.at < reset &&
        (!event.target || a.actor === event.target));
      if (target) {
        const time = target.at - at;
        flights.push({
          start: at, end: target.at, from: action === "spill" ? top : grip(actor),
          to: grip(target.actor), via: Math.min(335, time * 205),
          prop: action === "spill" ? "cup" : prop, spin: (event.spin ?? 360/time)*time,
        });
      } else if (action === "throw") {
        tracks.push({ at, until: reset, behind: false, prop, motion: loose(prop,event,false) });
      }
    }
    if (action === "drop" || action === "miss" || action === "spill") {
      const behind = action === "miss";
      const item = action === "spill" ? "cup" : behind ? event.prop ?? "cup" : prop;
      const motion = action === "spill" ? releaseProps(stack,864,4) : loose(item,event,behind);
      tracks.push({ at, until: reset, behind, prop: item, motion });
    }
  }
  let last = -1;
  for (const track of tracks) {
    for (const [i, hit] of track.motion.hits.entries()) {
      const at = track.at + hit.tick / track.motion.fps;
      if (at >= track.until) break;
      if (i === 0) impacts.push({ at, x:hit.x, behind:track.behind });
      if (at - last < .065 && i > 0) continue;
      last = at;
      addSound(track.behind ? "thud" : "clink", at, Math.min(1,hit.speed/600));
      if (track.behind) break;
    }
  }
  return { settings, cast: cast.map(c=>({name:c.name,color:c.color})), shots, events, held,
    tracks, flights, impacts, sounds, stack, top, grips: { left:grip("left"),right:grip("right") },
    duration: timeline.total };
}
