import { routineGrid, type Phrase, type Routine } from "./routine";

export type Performer = {actor:string; x?:number; facing?:string; scale:number; build?:number};
const clamp = (n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));

/** Shoe contacts are stored in stage coordinates. Only a swing can change a mark. */
export function footwork(style:Routine["style"], step:Phrase["step"], beats:number, mirror:boolean,
  from:number, to:number, scale:number) {
  // Insert passing steps for a long override instead of stretching a shin
  // across the stage to finish a one-count dash.
  const steps = step==="slide"?Math.ceil(beats):
    Math.max(Math.ceil(beats),Math.ceil(Math.abs(to-from)/(74*scale))+1);
  const turning = ["spin","underarm","double-turn"].includes(step);
  const dancing = ["basic","side","open-break","approach","cross-body"].includes(step);
  const traveling = Math.abs(to-from) > .01;
  const salsa = style==="salsa" && !traveling && dancing;
  const width = (turning?28:52)*scale;
  const marks = [-1,1].map(s=>from+s*52*scale);
  const basic=salsa && step==="basic";
  const outward=salsa && step==="side";
  // Independent depth contacts keep the supporting sole planted through a pass.
  const lanes = [0,0];
  return Array.from({length:steps},(_,i)=>{
    const count = i%8;
    const settle = salsa && count%4===3;
    const swing = step==="slide" || settle || (!traveling && !dancing && !turning) ? 0 :
      (mirror?-1:1)*(outward?-1:1)*(turning && !traveling ? -1 : (salsa?i-Math.floor(i/4):i)%2 ? -1 : 1);
    const foot = swing<0?0:1;
    const start = marks[foot]!;
    const lane = lanes[foot]!;
    const phase = count<4 ? 1 : -1;
    const side = mirror?-1:1;
    let distance = 0, lift = 32;
    if (dancing) {
      if (style==="bachata") {
        distance = [54,54,89,74,-8,-8,0,0][count]!*side;
        lift = count%4===3 ? 14 : 27;
      } else if (style==="bhangra") {
        lift=87; distance=swing*40;
      } else if (style==="bollywood") {
        lift=i%2?48:25; distance=side*phase*(i%2?21:56);
      } else if (style==="hip-hop") {
        lift=i%2?15:43; distance=swing*(i%2?6:69);
      } else if (style==="freestyle") {
        lift=35+22*Math.sin(i*2); distance=swing*37*Math.cos(i*1.8);
      } else {
        // Take the back break mostly in depth. A broad sideways step
        // here also forces a feet insert to zoom out and back each count.
        const stride=step==="side"?(outward?-64:64):step==="open-break"?-62:basic && phase<0?10:41;
        distance = count%4===0 ? side*phase*stride : 0;
        // Leave clearance above the floor even on a forward break,
        // where the destination projects lower in the drawing.
        lift = step==="basic" && salsa?38:34;
      }
    }
    if (swing) {
      const last = i>=steps-2 || (salsa && i>=steps-3);
      const progress = last ? 1 : (i+1)/(steps-1);
      if(step==="cross-body")lanes[foot]=last?0:150*Math.sin(Math.PI*progress)**2;
      if(basic)lanes[foot]=!last && count%4===0?-(phase<0?31:23)*phase*side*scale:0;
      // Accelerate through the shared sightline, then ease onto the new mark.
      const travel = step==="cross-body"?progress*progress*(3-2*progress):progress;
      marks[foot] = from+(to-from)*travel+swing*(last?52*scale:width)+(last || traveling?0:distance*scale);
    }
    return {swing,start,left:marks[1]!,right:marks[0]!,lift:turning?18:lift,
      ...(step==="cross-body" || basic?{lane,leftLane:lanes[1]!,rightLane:lanes[0]!}:{})};
  });
}

/** Resolve formation, substitutions and destinations once, in the same order as the editor. */
export function routinePlan(r:Routine, members:Performer[]) {
  const {time,...grid}=routineGrid(r);
  const group = r.formation && ["line","circle","mirror"].includes(r.formation);
  const lead = members.find(m=>m.actor===r.lead)!;
  const partner = members.find(m=>m.actor===r.partner);
  const others = members.filter(m=>m!==lead && m!==partner);
  const gap = 162*(lead.scale+(partner?.scale ?? 1));
  const order = [lead,...(partner?[partner]:[]),...others];
  const roles = order.map((member,i)=>{
    const angle = (i+.5)*2*Math.PI/order.length;
    const circle = r.formation==="circle" && order.length>1;
    const line = 960+(i-(order.length-1)/2)*Math.min(410,1560/Math.max(1,order.length-1));
    const extra = i-(partner?2:1);
    const spectator = 960+(extra%2?1:-1)*(730-265*Math.floor(extra/2));
    const mark = circle ? 960+Math.sin(angle)*653 : group ? line :
      member===lead ? partner?960-gap/2:960 : member===partner ? 960+gap/2 : spectator;
    const x = member.x ?? mark;
    return {...member,x,depth:circle?110*(1-Math.cos(angle)):!group && extra>=0?76:0,
      face:member.facing==="left"?-1:member.facing==="right"?1:x>960?-1:1,
      mirror:r.formation==="mirror"?i%2===1:member===partner,
      delay:group && i && member!==partner?i*(r.stagger??0):0,
      active:!!group || member===lead || member===partner};
  });
  const positions = roles.map(m=>m.x);
  const moves = grid.moves.map(m=>{
    const mid = clamp((positions[0]!+(positions[1]??positions[0]!))/2,400,1520);
    const facing = positions[0]! > positions[1]! ? -1 : 1;
    const parts = roles.map((a,i)=>{
      const part = m.parts?.find(p=>p.actor===a.actor);
      const follower = i===1 && !!partner;
      const pair = !!partner && i<2;
      const turn = m.step==="underarm" || m.step==="double-turn";
      const step = part?.step ?? (!a.active ? "rest" : pair && !follower && turn ? "basic" : m.step);
      const x = positions[i]!;
      let to = x;
      if (pair && m.step==="cross-body") to = positions[1-i]!;
      else if (pair && m.step==="approach") to = mid+(follower?1:-1)*facing*gap/2;
      else if (step==="slide") to = clamp(x+a.face*193*a.scale,225,1695);
      else if (step==="approach" && !pair) to = x+Math.sign(960-x)*Math.min(152,Math.abs(960-x));
      to = part?.to ?? to;
      const hand = part?.hand ? part.hand==="left"?1:-1 : undefined;
      const face=pair && !a.facing ? (follower?-1:1)*facing : a.face;
      return {x,to,hand,face,step,follower,feet:footwork(r.style,step,m.beats,a.mirror,x,to,a.scale)};
    });
    parts.forEach((p,i)=>{positions[i]=p.to;});
    return {...m,parts};
  });
  const effects = (r.effects??[]).map(e=>({...e,seconds:time(e.at),
    launch:e.at-(e.flight??Math.min(1,e.at))}));
  const camera = (r.camera??[]).map(c=>{
    const end = c.at+(c.beats??2);
    // Stop a visual slowdown at the first explicit sync point, even inside the shot.
    const rejoin = Math.min(end,...[...effects,...grid.anchors,...moves.filter(m=>m.parts.some(p=>p.step==="impact" || p.step==="fall"))].filter(e=>e.at>c.at).map(e=>e.at));
    return {...c,seconds:time(c.at),end,rejoin};
  });
  return {...grid,moves,roles,style:r.style,paired:!!partner,effects,camera,
    quality:r.quality??"full",seed:r.seed??1};
}
export type RoutinePlan = ReturnType<typeof routinePlan>;
