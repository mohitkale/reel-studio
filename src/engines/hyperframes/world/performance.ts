import type { SeriesEpisode, SeriesTimeline } from "@/series/schema";
import { designs, moveDuration, worldCamera, type WorldBeat } from "@/series/world";
import { bakeWorld } from "@/video/world-motion";

export function worldPlan(episode: SeriesEpisode, timeline: SeriesTimeline) {
  const settings = episode.world!;
  const cast = episode.cast!.map((member,i)=>({
    ...member, color:member.color ?? ["#06746a","#cb4532","#7254a4","#256998","#b13b62","#ae692e"][i]!,
    design:designs[i%designs.length]!, scale:1,
    ...settings.characters?.find(c=>c.actor===member.id),
  }));
  const sounds: { at:number; kind:string; gain:number }[] = [];
  const tracks: (ReturnType<typeof bakeWorld> & {at:number})[] = [];
  const marks = new Map<string,{x:number;facing:string}>();
  let location = settings.environment;
  let track = -1;
  const shots = episode.scenes.map((scene,index)=>{
    const beat = scene.world ?? {};
    const timing = timeline.scenes[index]!;
    const {start,dur} = timing;
    const end = start+dur;
    const actor = timing.lines[0]?.who ?? scene.lines[0]?.who ?? cast[0]!.id;
    const environment = beat.environment ?? settings.environment;
    if (environment!==location) {
      marks.clear();
      track = -1;
      location = environment;
    }
    const cue = beat.physics;
    if (cue?.preset==="clear") track = -1;
    else if (cue) {
      const at = start+(cue.at ?? .45);
      let until = end;
      for (let i=index+1;i<episode.scenes.length && until<at+8;i++) {
        const next = episode.scenes[i]!.world;
        if (next?.physics || (next?.environment ?? settings.environment)!==environment) break;
        until = timeline.scenes[i]!.start+timeline.scenes[i]!.dur;
      }
      track = tracks.push({...bakeWorld(cue,until-at),at})-1;
    }
    const sim = tracks[track];
    const impacts = sim ? sim.hits.map(h=>({...h,at:sim.at+h.tick/sim.rate}))
      .filter(h=>h.at>=start && h.at<end) : [];
    for (const hit of impacts) {
      sounds.push({at:hit.at,kind:hit.speed>730?"impact":"clink",gain:Math.min(.94,hit.speed/900)});
    }
    const visible: NonNullable<WorldBeat["actors"]> = beat.actors ?? cast.map(c=>({actor:c.id}));
    const actors = visible.map((a,i)=>{
      const previous = marks.get(a.actor);
      const slot = visible.length===1 ? sim ? 280 : 960 : 265+1390*i/(visible.length-1);
      const x = a.x ?? previous?.x ?? Math.round(slot);
      const to = a.to ?? x;
      const action = a.action ?? (x===to ? "stand" : "walk");
      const facing = a.facing ?? (x===to ? (a.x===undefined && previous ? previous.facing :
        x>960 ? "left":"right") : x<to ? "right":"left");
      marks.set(a.actor,{x:to,facing});
      const at = start+(a.at ?? 0);
      const duration = moveDuration(a);
      const steps = action==="walk" || action==="run" ?
        Math.max(2,Math.round(Math.abs(to-x)/(action==="walk"?130:205) || duration*(action==="run"?5:3))) : 0;
      const sound = (kind:string,offset:number,gain:number)=>{
        if (at+offset<end) sounds.push({at:at+offset,kind,gain});
      };
      if (!settings.reduced) {
        for (let step=0;step<steps;step++) sound("step",duration*(step+.5)/steps,.45);
        if (action==="jump") sound("step",duration*.94,.95);
        if (action==="kick") sound("throw",duration*.46,.8);
        if (action==="fall") sound("impact",duration*.76,.6);
      }
      return {...a,action,x,to,facing,at,duration,steps};
    });
    const focus = beat.focus ?? actors.find(a=>a.to!==a.x)?.actor ??
      actors.find(a=>a.actor===actor)?.actor ?? actors[0]!.actor;
    return {
      id:scene.id, start,end,actor,environment,track,actors,focus,impacts,
      crowd:beat.crowd ?? settings.crowd ?? {count:0},
      camera:worldCamera(beat,index), actions:actors,
      lines:timing.lines.map(l=>({
        at:l.start,end:l.end,text:l.text,speaker:l.who ?? actor,mouth:l.vis,
        caption:!episode.episode.noCaps.includes(scene.id),
      })),
    };
  });
  return {settings,cast,shots,tracks,duration:timeline.total,sounds:sounds.sort((a,b)=>a.at-b.at)};
}
