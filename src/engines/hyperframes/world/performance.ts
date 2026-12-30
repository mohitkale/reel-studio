import type { SeriesEpisode, SeriesTimeline } from "@/series/schema";
import { designs, handoffTime, moveDuration, releaseTime, strikePose, storyLead, worldCamera, type WorldBeat } from "@/series/world";
import { dimensions, ground, layout, type PropBody, type WorldPhysics } from "@/video/world-physics";
import { bakeWorld, type ContactOptions } from "@/video/world-motion";
import type { Fall } from "@/video/ragdoll";
import { storyGrip, storyGuestPlans } from "../storytime/grip";
import { chainJoint, gripGoal, reachHand, socket, travelPose } from "./movement.js";
import { storyBuild } from "../storytime/motion.js";
import { routineGrid } from "@/video/routine";
import { routinePlan } from "@/video/routine-plan";
import { canopyPoint, dancePose, routineClock } from "@/video/routine-motion.js";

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
      steps:steps>=4?steps+2*(i%2):steps,react:"fall",guarded:true,recover:crowd.recover,
      passes:[] as {enter:number;exit:number}[]};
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
  type Mark = { actor:string; color:string; markX:number; markY:number };
  const wardrobe = new Map<string,Mark[]>();
  let track = -1;
  const staged = episode.scenes.map((scene,index)=>{
    const beat = scene.world ?? {};
    const timing = timeline.scenes[index]!;
    const {start,dur} = timing;
    const end = start+dur;
    const full=beat.storytime?.framing==="full";
    if(beat.storytime?.meowAt!==undefined && !beat.storytime.take)
      sounds.push({at:start+beat.storytime.meowAt,kind:"meow",gain:.64});
    if(beat.storytime && !settings.reduced){
      const supporting=(beat.actors??[]).flatMap(a=>a.acting??[]);
      for(const key of [...beat.storytime.keys,...supporting]){
        if(key.sound) sounds.push({at:start+key.at,kind:key.sound,gain:.72});
      }
    }
    const actor = timing.lines[0]?.who ?? scene.lines[0]?.who ?? cast[0]!.id;
    const environment = beat.environment ?? settings.environment;
    // A Storytime cut starts a drawn set. Keep the previous physics track
    // and floor extras from triggering invisible collisions and sound cues.
    if (beat.storytime || environment!==location) {
      marks.clear();
      track = -1;
      location = environment;
    }
    const cue = beat.physics;
    const release=start+releaseTime(beat);
    const bodies=cue ? layout(cue).bodies : [];
    const hasProps=cue ? cue.preset!=="clear" : track>=0;
    const visible: NonNullable<WorldBeat["actors"]> = beat.actors ?? cast.map(c=>({actor:c.id}));
    const lead=storyLead(beat,visible.map(a=>a.actor),actor);
    const routine=beat.routine && routinePlan(beat.routine,visible.map(a=>{
      const member=cast.find(c=>c.id===a.actor)!;
      return {actor:a.actor,x:a.x,facing:a.facing,scale:member.scale,build:full?storyBuild(member.sheet):1};
    }));
    if(routine && !routine.camera.length && beat.camera && beat.camera!=="auto"){
      const shot=beat.camera==="wide" || beat.camera==="hands"?beat.camera:
        beat.camera==="speaker"?"reaction":"track";
      routine.camera.push({shot,actor:beat.focus,at:0,seconds:0,end:2,rejoin:2});
    }
    const crowd:Crowd=beat.storytime && !routine ? {count:0} : beat.crowd ?? settings.crowd ?? {count:0};
    const extras=floorExtras(crowd,start,dur);
    const footsteps:{actor:string;at:number}[]=[];
    const actors = visible.map((a,i)=>{
      const previous = marks.get(a.actor);
      const slot = full ? 1920*(i+.5)/visible.length : visible.length===1 ? hasProps ? 280 : 960 : 265+1390*i/(visible.length-1);
      const scale = cast.find(c=>c.id===a.actor)!.scale;
      const mark = a.x ?? previous?.x ?? Math.round(slot);
      const action = a.action ?? (a.to===undefined || mark===a.to ? "stand" : "walk");
      const prop = bodies.find(b=>b.id===a.contact);
      const facing = a.facing ?? (full && a.actor===lead ? beat.storytime?.facing : undefined) ?? (prop ? (mark>prop.x?"left":"right") :
        a.to!==undefined && mark!==a.to ? (mark<a.to?"right":"left") :
        a.x===undefined && previous ? previous.facing : mark>960?"left":"right");
      const sign=facing==="left"?-1:1;
      const duration = moveDuration(a);
      const strike=prop && {
        ...strikePose(prop,scale,action==="kick"),at:release,body:prop.id,
        velocity:sign*(action==="kick"?1480:965)*scale/Math.max(.5,duration),
      };
      let x=prop && strike ? prop.x-sign*strike.reach : mark;
      const guarded=!strike && (a.react==="fall" || a.react==="flinch" || a.react==="stumble") &&
        (a.to===undefined || action==="walk" || action==="run");
      // Reserve landing room, including hair. Entrances and exits keep
      // their offstage marks. Do not change contact points or step lengths.
      if (!strike && x>=0 && x<=1920 && a.to===undefined) {
        const falling=action==="fall"||a.react==="fall";
        const raised=a.react==="flinch"||a.react==="cheer"||a.react==="stumble"||action==="stumble"||action==="dance"||action==="cheer";
        const stride=action==="stumble" || a.react==="stumble";
        const room=(falling?445:stride?356:raised?306:174)*scale;
        const front=(stride?356:action==="point"||action==="kick"||action==="wave"||raised?306:201)*scale;
        x=Math.max(sign===1?room:front,Math.min(1920-(sign===1?front:room),x));
        if(falling && !settings.reduced) x=clearMark(x,scale,bodies);
      }
      const to = a.to ?? x;
      if(!beat.storytime) marks.set(a.actor,{x:to,facing});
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
    // The same stage-space channels drive collision bodies and both SVG rigs.
    // Solver time is already on the visual clock. Sample the straight grid
    // here so a speed ramp is applied only once, by the playback clock.
    let lastTime=-1, lastPose:ReturnType<typeof dancePose>|undefined;
    function routinePose(key:string, seconds:number) {
      if(!lastPose || lastTime!==seconds){
        lastTime=seconds;
        const {beat}=routineClock(routine!,seconds,true);
        lastPose=dancePose(routine!,beat,false,chainJoint,reachHand,socket);
      }
      return lastPose.find(body=>body.actor===key)!.pose;
    }
    // Anchor emissions and impacts at the actual joint positions once.
    const emissions=routine?.effects.map((e,index)=>{
      const sample=(at:number,id:string)=>dancePose(routine,at,!!settings.reduced,chainJoint,reachHand,socket).find(d=>d.actor===id)!;
      const from=sample(e.launch,e.from);
      const dest=sample(e.at,e.target??e.from);
      const i=(e.hand?e.hand==="left"?1:-1:from.hand)>0?19:9;
      const j=e.kind==="trail" && !e.target?i:dest.hand>0?19:9;
      const x=from.pose[i]!,y=from.pose[i+1]!;
      const trace=e.kind==="trail" && !e.target && routine.quality!=="off" && !settings.reduced?
        Array.from({length:routine.quality==="light"?5:9},(_,j)=>{
          const n=routine.quality==="light"?4:8;
          const wrist=sample(e.launch+(e.at-e.launch)*j/n,e.from).pose;
          return [wrist[i]!,wrist[i+1]!];
        }):undefined;
      const sign=Math.sign(dest.pose[0]!-x)||from.face;
      const hand=e.hit==="hand" || !e.target;
      // Choose one local patch, then project it through the same costume
      // transform as the drawing. A stain stays on that patch after the hit.
      const theta=(routine.seed+index*137.508)*Math.PI/180;
      const markX=e.stain?32*Math.cos(theta):0;
      const markY=e.stain?-64+29*Math.sin(theta):-66;
      const turn=(dest.pose[3]!+(full?0:.27*dest.cloth))*Math.PI/180;
      const projected=markX*(full?.68+.32*dest.project:.72+.28*dest.project);
      const rim=e.hit==="umbrella" && dest.umbrella?canopyPoint(dest,-sign):undefined;
      const tx=e.hit==="miss"?dest.pose[0]!+sign*218*dest.k:
        rim?rim[0]!:hand ? dest.pose[j]! :
          dest.pose[0]!+dest.k*(projected*Math.cos(turn)-markY*Math.sin(turn));
      const ty=e.hit==="miss"?866:rim?rim[1]!:
        hand?dest.pose[j+1]!:dest.pose[1]!+dest.k*(projected*Math.sin(turn)+markY*Math.cos(turn));
      const color=e.color??(e.kind==="powder"?"#fa4082":"#42ccfc");
      return {x,y,tx,ty,depth:from.depth,endDepth:dest.depth,markX,markY,trace,color,
        reflected:rim?-sign:0};
    });
    // Resolve continuity in storyboard order once. Playback can jump
    // directly into the next scene without replaying the previous one.
    if(!beat.routine?.keepStains)wardrobe.clear();
    const carried=routine && beat.routine?.keepStains?
      routine.roles.flatMap(role=>wardrobe.get(role.actor)??[]):undefined;
    if(routine && emissions){
      for(const [i,e] of routine.effects.entries()){
        const point=emissions[i]!;
        if(e.kind==="splash" && !e.hand){
          const impact=routine.effects.findIndex(other=>other.hit==="umbrella" &&
            other.target===e.from && Math.abs(other.at-e.launch)<1e-6);
          const rim=emissions[impact];
          if(rim?.reflected){
            point.x=rim.tx;
            point.y=rim.ty;
            point.depth=rim.endDepth;
          }
        }
      }
      for(const {e,i} of routine.effects.map((e,i)=>({e,i})).sort((a,b)=>a.e.at-b.e.at)){
        if(!e.stain || !e.target || routine.quality==="off")continue;
        const {color,markX,markY}=emissions[i]!;
        const marks=wardrobe.get(e.target)??[];
        wardrobe.set(e.target,[...marks,{actor:e.target,color,markX,markY}].slice(-12));
      }
    }
    if(routine){
      const last=routine.moves.at(-1)!;
      for(const [i,role] of routine.roles.entries()){
        const actor=actors.find(a=>a.actor===role.actor)!;
        actor.x=role.x;
        actor.to=last.parts[i]!.to;
        if(!full)marks.set(actor.actor,{x:actor.to,facing:actor.facing});
      }
      if(!settings.reduced){
        const {time}=routineGrid(beat.routine!);
        for(const e of routine.effects){
          const at=start+e.seconds;
          if(e.kind==="jet" && e.launch<e.at)
            sounds.push({at:start+time(e.launch),kind:"spray",gain:.32});
          const kind=e.hit==="umbrella"?"canopy":e.kind==="trail"?"throw":
            e.kind==="powder"?"dust":e.hit==="miss"?"miss":"splash";
          sounds.push({at,kind,gain:.39});
        }
        for(const move of routine.moves){
          if(move.hold==="change")
            sounds.push({at:start+time(move.at+move.beats*.5),kind:"rustle",gain:.42});
          const lead=move.parts[0]!;
          if(["spin","double-turn","underarm"].includes(lead.step))
            sounds.push({at:start+time(move.at+move.beats*.35),kind:"throw",gain:.32});
          else if(["basic","side","cross-body","approach"].includes(lead.step))
            lead.feet.forEach((foot,i)=>{
              if(foot.swing) sounds.push({at:start+time(move.at+(i+.91)*move.beats/lead.feet.length),
                kind:"step",gain:i%2?.26:.35});
            });
          if(move.parts.some(p=>p.step==="impact"))
            sounds.push({at:start+move.seconds,kind:"impact",gain:.48});
        }
      }
    }
    const h=beat.handling;
    const handling=h && {...h,at:start+h.at,pass:start+handoffTime(beat),
      releaseAt:h.releaseAt===undefined?undefined:start+h.releaseAt,
      sharedY:0,radius:({ball:55,cup:37,book:48,parcel:61})[h.item]};
    if(handling){
      const giver=actors.find(a=>a.actor===handling.actor)!;
      const other=actors.find(a=>a.actor===handling.giveTo);
      handling.sharedY=other?ground-658*giver.scale*other.scale/(giver.scale+other.scale):0;
      const dir=giver.facing==="left"?-1:1;
      // Put the receiver at a shared, reachable grip. Keep both heads
      // on stage, even for different scales and left-handed exchanges.
      const width=other?196*(giver.scale+other.scale)+2*handling.radius:0;
      const room=other?width+185*other.scale:275*giver.scale+handling.radius;
      const clamp=(x:number)=>Math.max(dir>0?190*giver.scale:room,Math.min(1920-(dir>0?room:190*giver.scale),x));
      giver.x=clamp(giver.x);
      if(other || (giver.to>=0 && giver.to<=1920)) giver.to=clamp(giver.to);
      if(other){
        other.x=other.to=giver.to+dir*width;
        other.facing=dir===1?"left":"right";
        marks.set(other.actor,{x:other.x,facing:other.facing});
      }
      marks.set(giver.actor,{x:giver.to,facing:giver.facing});
    }
    if(crowd.avoid && !settings.reduced){
      // Reserve a passing lane before projected silhouettes intersect.
      // Once a pedestrian yields, others retain right of way.
      const positions=new Map<number,number[]>();
      const xAt=(a:typeof actors[number]|typeof extras[number],time:number)=>
        routine && !("passes" in a)?positions.get(time)![actors.indexOf(a)]!:
          a.steps?travelPose(a,time)[0]!:a.x;
      if(routine && extras.length)
        for(let time=start;time<=end;time+=1/24)
          positions.set(time,actors.map(a=>routinePose(a.actor,time-start)[0]!));
      extras.forEach((a,i)=>{
        const obstacles=[...actors,...extras.slice(0,i)];
        for(let time=start;time<=end;time+=1/24){
          const x=xAt(a,time);
          if(!obstacles.some(b=>Math.abs(x-xAt(b,time))<182*(a.scale+b.scale)))continue;
          const previous=a.passes.at(-1);
          if(previous && previous.exit>=time-.72) previous.exit=time+.42;
          else a.passes.push({enter:time-.42,exit:time+.42});
        }
      });
    }
    if (cue?.preset==="clear") track=-1;
    else if(cue) {
      track=setups.push({cue,at:release,until:end,strikes:actors.flatMap(a=>a.strike?[a.strike]:[]),
        guards:[],falls:[],grips:[],guests:[]})-1;
    }
    const setup=setups[track];
    if(setup) setup.until=end;
    const standalone: (Pick<ReturnType<typeof bakeWorld>,"hits"|"rate"|"poses"> & {at:number})[]=[];
    let grip:Setup["grips"][number]|undefined;
    let guests:Setup["guests"]=[];
    if(beat.storytime && !settings.reduced){
      const carrier=actors.find(a=>a.actor===lead)!;
      grip=storyGrip(beat.storytime,carrier,cast.find(c=>c.id===lead)?.sheet,start,end,setup?.at??start);
      guests=storyGuestPlans(beat.storytime,carrier,start,end,setup?.at??start);
      if(setup) setup.guests.push(...guests);
      if(grip && setup) setup.grips.push(grip);
    }
    if(handling && !settings.reduced){
      const base=setup?.at ?? start;
      const arms=actors.filter(a=>a.actor===handling.actor || a.actor===handling.giveTo)
        .sort((a,b)=>Number(a.actor!==handling.actor)-Number(b.actor!==handling.actor))
        .map((a,i)=>{
          const face=a.facing==="left"?-1:1;
          return {scale:a.scale,face,goal:(seconds:number)=>{
            const pose=gripGoal(handling,a,base+seconds,i===1,handling.sharedY);
            return {pose,shoulder:socket(pose,1,a.scale,face)};
          }};
        });
      grip={...handling,arms,articulated:!!beat.storytime,from:start-base,until:end-base,at:handling.at-base,pass:handling.pass-base,
        releaseAt:handling.releaseAt===undefined?undefined:handling.releaseAt-base};
      if(setup) setup.grips.push(grip);
    }
    const participants=[...actors,...extras].filter(a=>a.guarded || a.action==="fall" || a.action==="stumble");
    const separate:typeof participants=[];
    function participant(a:typeof participants[number],base:number):Fall {
      return {actor:a.actor,x:a.x,scale:a.scale,facing:routine && !("passes" in a)?"right":a.facing,
        from:Math.max(0,start-base),until:end-base,at:a.action==="fall" || a.action==="stumble"?a.at-base:undefined,
        motion:routine && !("passes" in a) ? seconds=>routinePose(a.actor,base+seconds-start) :
          a.steps ? seconds=>travelPose(a,base+seconds) : undefined,
        passing:"passes" in a ? seconds=>a.passes.some(p=>base+seconds>=p.enter && base+seconds<=p.exit):undefined,
        recover:a.recover,flinch:a.react==="flinch" && a.action!=="fall" && a.action!=="stumble",
        stumble:a.action==="stumble"?a.duration:a.react==="stumble" && a.action!=="fall"?1.35:undefined};
    }
    for(const a of participants){
      const timed=a.action==="fall" || a.action==="stumble";
      if(setup && (timed?a.at:start)<setup.at+8 && (!timed || a.at>=setup.at)){
        const mark=participant(a,setup.at);
        if(settings.reduced || mark.flinch && !a.steps && !routine) setup.guards.push(mark);
        else setup.falls.push(mark);
      } else if(!settings.reduced) separate.push(a);
    }
    let localGrip:ReturnType<typeof bakeWorld>["grips"][number]|undefined;
    let localGuest:ReturnType<typeof bakeWorld>["guests"]|undefined;
    if((grip || guests.length) && !setup){
      const {hits,poses,rate,grips,guests:motion}=bakeWorld({preset:"clear"},dur,{
        falls:separate.map(a=>participant(a,start)),grips:grip?[grip]:[],guests,
      });
      standalone.push({at:start,hits,poses,rate});
      localGrip=grips[0];
      localGuest=motion;
    }
    // Without a prop cue, walkers and timed falls can still hit one another.
    const triggers=localGrip || localGuest?[]:separate.filter(a=>a.action==="fall" || a.action==="stumble" || a.steps).sort((a,b)=>a.at-b.at);
    for(const trigger of triggers){
      if(standalone.some(s=>trigger.at<s.at+8)) continue;
      const at=Math.max(start,trigger.at);
      const falls=separate.filter(a=>a.action!=="fall" && a.action!=="stumble" || a.at>=at && a.at<at+8)
        .map(a=>participant(a,at));
      const {hits,poses,rate}=bakeWorld({preset:"clear"},end-at,{falls});
      standalone.push({at,hits,poses,rate});
    }
    if(routine && !settings.reduced){
      // Isolate deliberate falls from ordinary partner contact. Limit each
      // recovery bake to the existing free-body window, even after long rests.
      const grid=routineGrid(beat.routine!);
      for(const move of routine.moves){
        const falls=move.parts.flatMap((p,i)=>{
          if(p.step!=="fall")return [];
          const role=routine.roles[i]!;
          const actor=actors.find(a=>a.actor===role.actor)!;
          const at=grid.time(move.at+role.delay);
          if(at>=dur)return [];
          return [{actor:actor.actor,x:p.x,scale:actor.scale,facing:"right",at:at-move.seconds,
            recover:actor.recover??.15,until:Math.min(8,dur-move.seconds),
            motion:(seconds:number)=>routinePose(actor.actor,move.seconds+seconds)}];
        });
        if(falls.length){
          const {hits,poses,rate}=bakeWorld({preset:"clear"},Math.min(8,dur-move.seconds),{falls});
          standalone.push({at:start+move.seconds,hits,poses,rate});
        }
      }
    }
    const focus = full ? lead : beat.focus ?? actors.find(a=>a.to!==a.x)?.actor ??
      actors.find(a=>a.actor===actor)?.actor ?? actors[0]!.actor;
    return {
      ...(scene.director ? { motionFlow: scene.director.flow } : {}),
      ...(scene.compose?.motionFlow ? { motionFlow: scene.compose.motionFlow } : {}),
      id:scene.id, start,end,actor,environment,track,actors,focus,standalone,extras,footsteps,routine,emissions,carried,outdoor:!!(routine && beat.environment),
      // Never ship raw recordings to the drawing script.
      crowd,handling,localGrip,localGuest,storytime:beat.storytime && {...beat.storytime,take:undefined},
      camera:scene.director?.angle === "wide" || scene.director?.angle === "speaker"
        ? scene.director.angle : worldCamera(beat,index), actions:actors,
      lines:timing.lines.map(l=>({
        at:l.start,end:l.end,text:l.text,speaker:l.who ?? actor,mouth:l.vis,
        caption:!episode.episode.noCaps.includes(scene.id),
      })),
    };
  });
  // Collect every cut first so a carried prop meets the next shot's actor
  // at the correct position, without respawning or duplicating an impulse.
  const tracks=setups.map(({cue,at,until,...contacts})=>({...bakeWorld(cue,until-at,contacts),at}));
  const shots=staged.map(({footsteps,localGrip,localGuest,...shot})=>{
    const {start,end,track,standalone}=shot;
    const source=tracks[track] ?? standalone[0];
    const held=localGrip ?? tracks[track]?.grips.find(g=>g.first===Math.round((start-source!.at)*source!.rate));
    const grip=held && source && {...held,at:source.at,rate:source.rate};
    const animals=source && shot.storytime?(localGuest??tracks[track]?.guests??[])
      .map(animal=>({...animal,at:source.at,rate:source.rate})):[];
    const guest=animals.find(a=>a.id===undefined);
    for(const event of shot.handling?grip?.events ?? []:[]){
      if(event.kind==="miss" || event.kind==="release" || (event.kind==="pickup" && shot.handling?.pickup==="carry")) continue;
      sounds.push({at:grip!.at+event.tick/grip!.rate,kind:event.kind==="pass"?"clink":
        shot.handling?.pickup==="grab"?"step":"impact",gain:.33});
    }
    const impacts=[tracks[track],...standalone]
      .flatMap(s=>s?s.hits.map(h=>({...h,at:s.at+h.tick/s.rate})):[])
      .filter(h=>h.at>=start && h.at<end).sort((a,b)=>a.at-b.at);
    // Keep the existing first-impact cue for the performer releasing a
    // prop or travelling through a jump. Neither uses the walking rig.
    const cue=impacts[0];
    if(cue && !settings.reduced){
      const falls=shot.actors.filter(a=>(a.react==="fall" || a.react==="stumble") && !a.guarded &&
        a.action!=="fall" && a.action!=="stumble").map(a=>{
        const p=Math.max(0,Math.min(1,(cue.at-a.at)/a.duration));
        return {actor:a.actor,scale:a.scale,facing:a.facing,at:0,until:end-cue.at,
          recover:a.recover,stumble:a.react==="stumble"?1.35:undefined,x:a.x+(a.to-a.x)*p*p*(3-2*p)};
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
    return {...shot,impacts,grip,guest,animals:animals.filter(a=>a.id!==undefined)};
  });
  // Grip samples now live on their owning shots. Avoid serializing them twice.
  return {settings,cast,shots,tracks:tracks.map(({grips:_,guests:_guests,...track})=>track),
    duration:timeline.total,sounds:sounds.sort((a,b)=>a.at-b.at)};
}
