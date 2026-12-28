import type { SeriesEpisode, SeriesTimeline } from "@/series/schema";
import { designs, moveDuration, releaseTime, strikePose, worldCamera, type WorldBeat } from "@/series/world";
import { layout } from "@/video/world-physics";
import { bakeWorld } from "@/video/world-motion";

export function worldPlan(episode: SeriesEpisode, timeline: SeriesTimeline) {
  const settings = episode.world!;
  const cast = episode.cast!.map((member,i)=>({
    ...member, color:member.color ?? ["#06746a","#cb4532","#7254a4","#256998","#b13b62","#ae692e"][i]!,
    design:designs[i%designs.length]!,
    ...settings.characters?.find(c=>c.actor===member.id),
    scale:(settings.characters?.find(c=>c.actor===member.id)?.scale ?? 1)*(episode.cast!.length>4?.84:1),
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
    const release=start+releaseTime(beat);
    const bodies=cue ? layout(cue).bodies : [];
    const hasProps=cue ? cue.preset!=="clear" : track>=0;
    const visible: NonNullable<WorldBeat["actors"]> = beat.actors ?? cast.map(c=>({actor:c.id}));
    const actors = visible.map((a,i)=>{
      const previous = marks.get(a.actor);
      const slot = visible.length===1 ? hasProps ? 280 : 960 : 265+1390*i/(visible.length-1);
      const scale = cast.find(c=>c.id===a.actor)!.scale;
      const mark = a.x ?? previous?.x ?? Math.round(slot);
      const action = a.action ?? (a.to===undefined || mark===a.to ? "stand" : "walk");
      const prop = bodies.find(b=>b.id===a.contact);
      const facing = a.facing ?? (prop ? (mark>prop.x?"left":"right") :
        a.to!==undefined && mark!==a.to ? (mark<a.to?"right":"left") :
        a.x===undefined && previous ? previous.facing : mark>960?"left":"right");
      const sign=facing==="left"?-1:1;
      const duration = moveDuration(a);
      const strike=prop && {
        ...strikePose(prop,scale,action==="kick"),at:release,body:prop.id,
        velocity:sign*(action==="kick"?1480:965)*scale/Math.max(.5,duration),
      };
      let x=prop && strike ? prop.x-sign*strike.reach : mark;
      const guarded=!!cue && hasProps && (a.react==="fall"||a.react==="flinch") && a.to===undefined && !strike;
      // Reserve landing room, including hair. Entrances and exits keep
      // their offstage marks. Do not change contact points or step lengths.
      if (!strike && x>=0 && x<=1920 && a.to===undefined) {
        const falling=action==="fall"||a.react==="fall";
        const raised=a.react==="flinch"||a.react==="cheer"||action==="dance"||action==="cheer";
        const room=(falling?454:raised?306:174)*scale;
        const front=(action==="point"||action==="kick"||action==="wave"||raised?306:201)*scale;
        x=Math.max(sign===1?room:front,Math.min(1920-(sign===1?front:room),x));
      }
      const to = a.to ?? x;
      marks.set(a.actor,{x:to,facing});
      const at = start+(a.at ?? 0);
      const steps = action==="walk" || action==="run" ?
        Math.max(2,2*Math.round((Math.abs(to-x)/(scale*(action==="walk"?119:173)) || duration*(action==="run"?5:3))/2)) : 0;
      const sound = (kind:string,offset:number,gain:number)=>{
        if (at+offset<end) sounds.push({at:at+offset,kind,gain});
      };
      if (!settings.reduced) {
        // Invert the short acceleration ramps in stridePose so the sound
        // lands when the swing foot returns to the ground.
        for (let step=1;step<=steps;step++) {
          const q=step/steps;
          const u=q<.06818?Math.sqrt(.2112*q):q>.93182?1-Math.sqrt(.2112*(1-q)):q*.88+.06;
          sound("step",Math.max(0,duration*u-.018),.46);
        }
        if (action==="jump") sound("step",duration*.94,.95);
        if (strike) sounds.push({at:release,kind:"impact",gain:action==="kick"?.71:.44});
        else if (action==="kick") sound("throw",duration*.46,.8);
        if (action==="fall") sound("impact",duration*.76,.6);
      }
      return {...a,action,x,to,facing,at,duration,steps,scale,strike,guarded};
    });
    if (cue?.preset==="clear") track = -1;
    else if (cue) {
      const at = release;
      let until = end;
      for (let i=index+1;i<episode.scenes.length && until<at+8;i++) {
        const next = episode.scenes[i]!.world;
        if (next?.physics || (next?.environment ?? settings.environment)!==environment) break;
        until = timeline.scenes[i]!.start+timeline.scenes[i]!.dur;
      }
      const strikes=actors.flatMap(a=>a.strike?[a.strike]:[]);
      const guards=actors.filter(a=>a.guarded).map(a=>({
        actor:a.actor,x:a.x,scale:a.scale,until:end-at,
      }));
      track = tracks.push({...bakeWorld(cue,until-at,{strikes,guards}),at})-1;
    }
    const sim = tracks[track];
    const impacts = sim ? sim.hits.map(h=>({...h,at:sim.at+h.tick/sim.rate}))
      .filter(h=>h.at>=start && h.at<end) : [];
    for (const hit of impacts) {
      if (hit.actor) sounds.push({at:hit.at,kind:"impact",gain:.56});
      else sounds.push({at:hit.at,kind:hit.speed>730?"impact":"clink",gain:Math.min(.94,hit.speed/900)});
    }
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
