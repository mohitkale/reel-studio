import type { SeriesEpisode, SeriesTimeline } from "@/series/schema";
import { designs, moveDuration, releaseTime, strikePose, worldCamera, type WorldBeat } from "@/series/world";
import { dimensions, ground, layout, type PropBody, type WorldPhysics } from "@/video/world-physics";
import { bakeWorld, type ContactOptions } from "@/video/world-motion";
import type { Fall } from "@/video/ragdoll";
import { travelPose } from "./movement.js";

type Setup = Required<ContactOptions> & { cue:WorldPhysics; at:number; until:number };
type Crowd = NonNullable<WorldBeat["crowd"]>;

function stepsFor(distance:number, scale:number, duration:number, running:boolean) {
  const n=Math.abs(distance)/(scale*(running?173:119)) || duration*(running?5:3);
  return Math.max(2,2*Math.round(n/2));
}

function floorExtras(crowd:Crowd,start:number,duration:number) {
  return (crowd.ragdolls ?? []).map((x,i)=>{
    const scale=[.64,.68,.61,.65][i%4]!;
    const running=crowd.action==="run", moving=running || crowd.action==="walk";
    const direction=crowd.direction ?? "both";
    const left=direction==="both" ? (moving?i%2===1:x>960) : direction==="left";
    const sign=left?-1:1;
    const action=moving?crowd.action:"stand";
    const to=x+(moving?sign*(running?243:103)*duration:0);
    const steps=moving?stepsFor(to-x,scale,duration,running):0;
    return {actor:"@"+i,x,to,at:start,duration,scale,action,facing:sign<0?"left":"right",
      steps:steps>=4?steps+2*(i%2):steps,react:"fall",guarded:true};
  });
}

// A standing hand or shoe inside a domino can jam the entire chain or
// produce a violent first-frame impulse. Find the nearest clear mark,
// including rotated props, before placing both the drawing and its body.
function clearMark(x:number, scale:number, props:PropBody[]) {
  const blocked=props.flatMap(p=>{
    const round=p.shape==="ball" || p.shape==="wheel";
    const w=p.width ?? dimensions[p.shape][0];
    const h=p.height ?? dimensions[p.shape][1];
    const angle=(p.angle ?? 0)*Math.PI/180;
    const c=Math.abs(Math.cos(angle)), s=Math.abs(Math.sin(angle));
    const dy=round ? w/2 : (h*c+w*s)/2;
    if(p.y-dy>=ground || p.y+dy<=ground-657*scale) return [];
    const reach=p.y-dy<ground-355*scale ? 155 : 132;
    const dx=(round ? w/2 : (w*c+h*s)/2)+scale*reach+6;
    return [{left:p.x-dx,right:p.x+dx}];
  });
  const clear=(u:number)=>blocked.every(b=>u<=b.left || u>=b.right);
  if(clear(x)) return x;
  return blocked.flatMap(b=>[b.left,b.right])
    .filter(u=>u>=174*scale && u<=1920-174*scale && clear(u))
    .sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))[0] ?? x;
}

export function worldPlan(episode: SeriesEpisode, timeline: SeriesTimeline) {
  const settings = episode.world!;
  const cast = episode.cast!.map((member,i)=>({
    ...member, color:member.color ?? ["#06746a","#cb4532","#7254a4","#256998","#b13b62","#ae692e"][i]!,
    design:designs[i%designs.length]!,
    ...settings.characters?.find(c=>c.actor===member.id),
    scale:(settings.characters?.find(c=>c.actor===member.id)?.scale ?? 1)*(episode.cast!.length>4?.84:1),
  }));
  const sounds: { at:number; kind:string; gain:number }[] = [];
  const setups:Setup[]=[];
  const marks = new Map<string,{x:number;facing:string}>();
  let location = settings.environment;
  let track = -1;
  const staged = episode.scenes.map((scene,index)=>{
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
    const crowd=beat.crowd ?? settings.crowd ?? {count:0};
    const extras=floorExtras(crowd,start,dur);
    const footsteps:{actor:string;at:number}[]=[];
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
      const guarded=!strike && (a.react==="fall" || a.react==="flinch") &&
        (a.to===undefined || action==="walk" || action==="run");
      // Reserve landing room, including hair. Entrances and exits keep
      // their offstage marks. Do not change contact points or step lengths.
      if (!strike && x>=0 && x<=1920 && a.to===undefined) {
        const falling=action==="fall"||a.react==="fall";
        const raised=a.react==="flinch"||a.react==="cheer"||action==="dance"||action==="cheer";
        const room=(falling?445:raised?306:174)*scale;
        const front=(action==="point"||action==="kick"||action==="wave"||raised?306:201)*scale;
        x=Math.max(sign===1?room:front,Math.min(1920-(sign===1?front:room),x));
        if(falling && !settings.reduced) x=clearMark(x,scale,bodies);
      }
      const to = a.to ?? x;
      marks.set(a.actor,{x:to,facing});
      const at = start+(a.at ?? 0);
      const steps = action==="walk" || action==="run" ?
        stepsFor(to-x,scale,duration,action==="run") : 0;
      const sound = (kind:string,offset:number,gain:number)=>{
        if (at+offset<end) sounds.push({at:at+offset,kind,gain});
      };
      if (!settings.reduced) {
        // Invert the short acceleration ramps in stridePose so the sound
        // lands when the swing foot returns to the ground.
        for (let step=1;step<=steps;step++) {
          const q=step/steps;
          const u=q<.06818?Math.sqrt(.2112*q):q>.93182?1-Math.sqrt(.2112*(1-q)):q*.88+.06;
          footsteps.push({actor:a.actor,at:at+Math.max(0,duration*u-.018)});
        }
        if (action==="jump") sound("step",duration*.94,.95);
        if (strike) sounds.push({at:release,kind:"impact",gain:action==="kick"?.71:.44});
        else if (action==="kick") sound("throw",duration*.46,.8);
      }
      return {...a,action,x,to,facing,at,duration,steps,scale,strike,guarded};
    });
    if (cue?.preset==="clear") track=-1;
    else if(cue) {
      track=setups.push({cue,at:release,until:end,strikes:actors.flatMap(a=>a.strike?[a.strike]:[]),
        guards:[],falls:[]})-1;
    }
    const setup=setups[track];
    if(setup) setup.until=end;
    const standalone: (Pick<ReturnType<typeof bakeWorld>,"hits"|"rate"|"poses"> & {at:number})[]=[];
    const participants=[...actors,...extras].filter(a=>a.guarded || a.action==="fall");
    const separate:typeof participants=[];
    function participant(a:typeof participants[number],base:number):Fall {
      return {actor:a.actor,x:a.x,scale:a.scale,facing:a.facing,
        from:Math.max(0,start-base),until:end-base,at:a.action==="fall"?a.at-base:undefined,
        motion:a.steps ? seconds=>travelPose(a,base+seconds) : undefined,
        flinch:a.react==="flinch" && a.action!=="fall"};
    }
    for(const a of participants){
      const timed=a.action==="fall";
      if(setup && (timed?a.at:start)<setup.at+8 && (!timed || a.at>=setup.at)){
        const mark=participant(a,setup.at);
        if(settings.reduced || mark.flinch && !a.steps) setup.guards.push(mark);
        else setup.falls.push(mark);
      } else if(!settings.reduced) separate.push(a);
    }
    // Without a prop cue, walkers and timed falls can still hit one another.
    const triggers=separate.filter(a=>a.action==="fall" || a.steps).sort((a,b)=>a.at-b.at);
    for(const trigger of triggers){
      if(standalone.some(s=>trigger.at<s.at+8)) continue;
      const at=Math.max(start,trigger.at);
      const falls=separate.filter(a=>a.action!=="fall" || a.at>=at && a.at<at+8)
        .map(a=>participant(a,at));
      const {hits,poses,rate}=bakeWorld({preset:"clear"},end-at,{falls});
      standalone.push({at,hits,poses,rate});
    }
    const focus = beat.focus ?? actors.find(a=>a.to!==a.x)?.actor ??
      actors.find(a=>a.actor===actor)?.actor ?? actors[0]!.actor;
    return {
      id:scene.id, start,end,actor,environment,track,actors,focus,standalone,extras,footsteps,
      crowd,
      camera:worldCamera(beat,index), actions:actors,
      lines:timing.lines.map(l=>({
        at:l.start,end:l.end,text:l.text,speaker:l.who ?? actor,mouth:l.vis,
        caption:!episode.episode.noCaps.includes(scene.id),
      })),
    };
  });
  // Collect every cut first so a carried prop meets the next shot's actor
  // at the correct position, without respawning or duplicating an impulse.
  const tracks=setups.map(({cue,at,until,...contacts})=>({...bakeWorld(cue,until-at,contacts),at}));
  const shots=staged.map(({footsteps,...shot})=>{
    const {start,end,track,standalone}=shot;
    const impacts=[tracks[track],...standalone]
      .flatMap(s=>s?s.hits.map(h=>({...h,at:s.at+h.tick/s.rate})):[])
      .filter(h=>h.at>=start && h.at<end).sort((a,b)=>a.at-b.at);
    // Keep the existing first-impact cue for the performer releasing a
    // prop or travelling through a jump. Neither uses the walking rig.
    const cue=impacts[0];
    if(cue && !settings.reduced){
      const falls=shot.actors.filter(a=>a.react==="fall" && !a.guarded && a.action!=="fall").map(a=>{
        const p=Math.max(0,Math.min(1,(cue.at-a.at)/a.duration));
        return {actor:a.actor,scale:a.scale,facing:a.facing,at:0,until:end-cue.at,
          x:a.x+(a.to-a.x)*p*p*(3-2*p)};
      });
      if(falls.length){
        const {hits,poses,rate}=bakeWorld({preset:"clear"},end-cue.at,{falls});
        standalone.push({at:cue.at,hits,poses,rate});
        impacts.push(...hits.map(h=>({...h,at:cue.at+h.tick/rate})));
        impacts.sort((a,b)=>a.at-b.at);
      }
    }
    for(const step of footsteps){
      if(step.at<end && !impacts.some(h=>h.actor===step.actor && h.at<=step.at))
        sounds.push({at:step.at,kind:"step",gain:.46});
    }
    for(const hit of impacts){
      if((hit.actor??hit.landing)?.startsWith("@")) sounds.push({at:hit.at,kind:"impact",gain:.22});
      else if(hit.actor || hit.landing) sounds.push({at:hit.at,kind:"impact",gain:hit.landing ? .74 : .56});
      else sounds.push({at:hit.at,kind:hit.speed>730?"impact":"clink",gain:Math.min(.94,hit.speed/900)});
    }
    return {...shot,impacts};
  });
  return {settings,cast,shots,tracks,duration:timeline.total,sounds:sounds.sort((a,b)=>a.at-b.at)};
}
