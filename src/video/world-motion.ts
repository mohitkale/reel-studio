import Matter from "matter-js";
import { guestMotion, type GuestPlan } from "./guest-motion";
import { illustratedGrip, type IllustratedGrip } from "./illustrated-grip";
import { physicalGrip, type Grip } from "./world-grip";
import { ragdoll, type Fall } from "./ragdoll";
import { ground, dimensions, layout, type WorldPhysics } from "./world-physics";

const fps = 60;
const rad = Math.PI / 180;

export type ContactOptions = {
  guests?:GuestPlan[];
  falls?: Fall[];
  grips?: (Grip|IllustratedGrip)[];
  strikes?: {body:string; velocity:number}[];
  guards?: {actor:string; x:number; scale:number; from?:number; until:number}[];
};

// Bake in stage pixels at a fixed step. No wall clock, callbacks or solver state
// are needed in a preview, even for a seek into the middle of a chain reaction.
export function bakeWorld(cue: WorldPhysics, seconds: number, options:ContactOptions = {}) {
  const {bodies,joints} = layout(cue);
  const all=(options.falls ?? []).map((f,i)=>ragdoll(f,-1-i));
  const dolls=all.filter(d=>!d.mark.from);
  const owner=new Map(dolls.flatMap(d=>d.bodies.map(b=>[b,d] as const)));
  const engine = Matter.Engine.create({positionIterations:10, constraintIterations:6, enableSleeping:!all.length && !options.grips?.length && !options.guests?.length});
  engine.gravity.y = cue.preset==="clear" ? 1.45 : cue.gravity ?? 1.45;
  const walls = [[960,ground+60,2400,120],[-60,0,120,2200],[1980,0,120,2200]] as const;
  const props = bodies.map(b => {
    const round = b.shape==="ball" || b.shape==="wheel";
    const width = b.width ?? dimensions[b.shape][0];
    const height = round ? width : b.height ?? dimensions[b.shape][1];
    const opt = {
      angle:(b.angle ?? 0)*rad, isStatic:b.fixed ?? false, density:(b.density ?? 1)*.001,
      frictionAir:.004, friction:round ? .21 : .58, restitution:b.bounce ?? (round ? .48 : .09),
    };
    const body = round ? Matter.Bodies.circle(b.x,b.y,width/2,opt) :
      Matter.Bodies.rectangle(b.x,b.y,width,height,opt);
    if (!b.fixed) {
      // Transfer the striking limb's momentum at release. Heavier bodies
      // receive less speed. Free releases retain the storyboard velocity.
      const strike=options.strikes?.find(contact=>contact.body===b.id);
      const vx=strike ? strike.velocity*26/(26+body.mass) : b.vx ?? 0;
      const spin=strike && round ? vx/(width/2) : (b.spin ?? 0)*rad;
      Matter.Body.setVelocity(body,{x:vx/fps,y:(b.vy ?? 0)/fps});
      Matter.Body.setAngularVelocity(body,spin/fps);
    }
    return {body, art:{...b,width,height}};
  });
  const index = (id:string) => bodies.findIndex(b=>b.id===id);
  const links = joints.map(j=>({
    a:index(j.body), b:"other" in j ? index(j.other) : -1,
    x:"x" in j ? j.x : 0, y:"y" in j ? j.y : 0, length:j.length,
  }));
  // An upright flinch needs only a temporary surface. Moving characters
  // use the articulated shapes, including when they stay on their feet.
  const guards=(options.guards ?? []).map((g,i)=>({
    ...g, body:Matter.Bodies.rectangle(g.x,ground-182*g.scale,166*g.scale,364*g.scale,
      {isStatic:true,friction:.32,restitution:.12,collisionFilter:{group:-1-all.length-i}}), struck:false,
  }));
  const boundaries=walls.map(([x,y,w,h])=>Matter.Bodies.rectangle(x,y,w,h,{isStatic:true}));
  const scene=[
    ...guards.filter(g=>!g.from).map(g=>g.body),
    ...boundaries.slice(1),
    ...props.map(p=>p.body),
    ...dolls.flatMap(d=>[...d.bodies,...d.joints]),
    ...links.map(j=>Matter.Constraint.create({
      bodyA:props[j.a]!.body, stiffness:.98, damping:.025,
      ...(j.length===undefined ? {} : {length:j.length}),
      ...(j.b>=0 ? { bodyB:props[j.b]!.body } : { pointB:{x:j.x,y:j.y} }),
    })),
  ];
  // Keep the entrance clear for incoming throws. The floor and all
  // other scene colliders still interact with these bodies.
  for(const wall of boundaries.slice(1)) wall.collisionFilter.mask=~8;
  Matter.Composite.add(engine.world,boundaries[0]!);
  const round = (v:number) => Math.round(v*100)/100;
  const frame = () => props.flatMap(({body:b})=>[round(b.position.x),round(b.position.y),round(b.angle/rad)]);
  const frames = [frame()];
  const rate = fps*(cue.preset==="clear" ? 1 : cue.speed ?? 1);
  let container:Matter.Body|undefined;
  const grips=(options.grips??[]).map(plan=>{
    if(!("art" in plan)) return physicalGrip(engine,plan,rate);
    const carrier=all.find(d=>d.mark.actor===plan.actor);
    const own=carrier?.pelvis ?? guards.find(g=>g.actor===plan.actor)?.body;
    const grip=illustratedGrip(engine,plan,rate,own?.collisionFilter.group??0,
      ()=>!!carrier && carrier.track.first>=0);
    container=grip.container;
    return grip;
  });
  const guests=(options.guests??[]).map((plan,i)=>guestMotion(engine,plan,rate,
    plan.x===undefined?container:undefined,-1-all.length-guards.length-i));
  const simulations=[...grips,...guests];
  const hits: {tick:number;x:number;y:number;speed:number;actor?:string;landing?:string}[] = [];
  const landed=new Set<typeof all[number]>();
  const struck=new Set<typeof all[number]>();
  // Keep all the joints in the simulation. A fall can land on another
  // body without hitting the floor, so also watch for a settled pile.
  function recovery(d:typeof all[number],delay:number) {
    if(d.mark.recover===undefined || d.mark.stumble || d.track.rise!==undefined) return;
    d.track.rise=tick+Math.max(1,Math.round((delay+d.mark.recover)*rate));
  }
  let tick = 0;
  function contact(a:Matter.Body,b:Matter.Body,collision:Matter.Collision){
    const p = collision.supports[0] ?? a.position;
    const velocity = (body:Matter.Body)=>({
      x:body.velocity.x-(p.y-body.position.y)*body.angularVelocity,
      y:body.velocity.y+(p.x-body.position.x)*body.angularVelocity,
    });
    const speed = Math.round(fps*Math.abs(Matter.Vector.dot(
      Matter.Vector.sub(velocity(a),velocity(b)),collision.normal,
    )));
    if(a.isSensor || b.isSensor) return;
    const first=owner.get(a), second=owner.get(b);
    if(first || second){
      const va=velocity(a), vb=velocity(b);
      function respond(d:typeof first,limb:Matter.Body,other:Matter.Body,incoming:number) {
        if(!d) return;
        const {actor,scale,at,flinch}=d.mark;
        const hit={tick,x:round(p.x),y:round(p.y),speed};
        if(d.track.first<0 && at===undefined && !struck.has(d) && speed>=17){
          const dir=Math.sign(incoming) || Math.sign(d.pelvis.position.x-p.x) || 1;
          if(!flinch){
            d.release(tick,dir*Math.min(630,122+speed*1.12)*scale/fps);
          }
          struck.add(d);
          hits.push({...hit,actor});
        } else if(d.track.first>=0 && other===boundaries[0] && !landed.has(d) && speed>90 &&
            d.landingParts.includes(limb)){
          hits.push({...hit,landing:actor});
          landed.add(d);
          recovery(d,.1);
        }
      }
      respond(first,a,b,vb.x);
      respond(second,b,a,va.x);
      return;
    }
    const guard=guards.find(g=>g.body===a || g.body===b);
    if (guard) {
      if (guard.struck || speed<17) return;
      guard.struck=true;
    } else if (speed<175 || tick-(hits.at(-1)?.tick ?? -fps)<rate*.09) return;
    hits.push({tick,x:round(p.x),y:round(p.y),speed,...(guard?{actor:guard.actor}:{})});
  }
  Matter.Events.on(engine,"collisionStart", event=>{
    for(const pair of event.pairs) contact(pair.bodyA.parent,pair.bodyB.parent,pair.collision);
  });
  const fixed=props.filter(p=>p.body.isStatic).map(p=>p.body);
  // A pickup may precede the release of a prop setup. Simulate this
  // lead-in with the floor first, then introduce the setup on tick 0.
  const firstTick=Math.min(0,...simulations.map(g=>g.first));
  for(tick=firstTick;tick<=0;tick++){
    for(const g of simulations) g.before(tick);
    if(tick>firstTick) Matter.Engine.update(engine,1000/fps);
    for(const g of simulations) g.after(tick);
  }
  Matter.Composite.add(engine.world,scene);
  // Continue through active performances even when a long rest or a
  // late handoff crosses the usual eight-second free-prop window.
  const activeUntil=Math.max(8,...all.filter(d=>d.mark.recover!==undefined || d.mark.stumble).map(d=>d.mark.until));
  const count=Math.max(Math.ceil(Math.min(activeUntil,Math.max(0,seconds))*rate),...simulations.map(g=>g.last));
  for (tick=1;tick<=count;tick++) {
    for(const g of simulations) g.before(tick);
    for (const d of all) {
      if(d.mark.from && tick===Math.ceil(d.mark.from*rate)){
        dolls.push(d);
        for(const body of d.bodies) owner.set(body,d);
        Matter.Composite.add(engine.world,[...d.bodies,...d.joints]);
      }
    }
    for (let i=dolls.length-1;i>=0;i--) {
      const d=dolls[i]!;
      if(tick/rate<d.mark.until) d.place(tick/rate);
      if(d.mark.passing && d.track.first<0){
        const mask=d.mark.passing(tick/rate)?0:0xffffffff;
        for(const b of d.bodies)b.collisionFilter.mask=mask;
      }
      if (tick/rate>=d.mark.until || (d.mark.flinch && struck.has(d))) {
        for (const item of [...d.joints,...d.bodies]) Matter.Composite.remove(engine.world,item);
        dolls.splice(i,1);
      } else if (d.mark.at!==undefined && d.track.first<0 && tick/rate<d.mark.until && tick>=d.mark.at*rate) {
        d.release(tick,(d.mark.facing==="left"?1:-1)*6*d.mark.scale);
      }
    }
    const down=dolls.filter(d=>d.track.first>=0 && (d.mark.recover!==undefined || d.mark.stumble));
    for(const d of down){
      if(!d.mark.stumble && d.track.rise===undefined && tick-d.track.first>rate*.9 &&
          d.pelvis.speed<1.35 && d.pelvis.position.y>ground-180*d.mark.scale) recovery(d,.1);
    }
    if(down.some(d=>d.track.rise!==undefined && tick>=d.track.rise)){
      // Reserve space in landing order. Each motor locks its own target
      // on activation, so a later collision cannot teleport the group.
      const row=down.sort((a,b)=>a.pelvis.position.x-b.pelvis.position.x);
      const size=Math.min(184,960/row.reduce((n,d)=>n+d.mark.scale,0));
      let edge=1920;
      const marks=new Map<typeof all[number],number>();
      for(const d of [...row].reverse()){
        const half=size*d.mark.scale;
        const x=Math.min(d.pelvis.position.x,edge-half);
        marks.set(d,x);
        edge=x-half;
      }
      edge=0;
      for(const d of row){
        const half=size*d.mark.scale;
        const x=Math.max(marks.get(d)!,edge+half);
        if(d.track.rise!==undefined && tick>=d.track.rise) d.drive(tick,rate,x);
        edge=x+half;
      }
    }
    for (let i=guards.length-1;i>=0;i--) {
      const g=guards[i]!;
      if(g.from && tick===Math.ceil(g.from*rate)) Matter.Composite.add(engine.world,g.body);
      if(g.struck || tick/rate>=g.until){
        Matter.Composite.remove(engine.world,g.body);
        guards.splice(i,1);
      }
    }
    // Matter skips static/static pairs. Check the moving, still-posed rigs
    // against fixed scenery and each other before handing them to the solver.
    const posed=dolls.filter(d=>d.track.first<0 && d.pelvis.collisionFilter.mask!==0);
    for(const d of posed){
      if(!d.mark.motion || !d.pelvis.isStatic) continue;
      const targets=fixed.concat(...posed.filter(o=>o!==d && o.pelvis.isStatic &&
        Math.abs(d.pelvis.position.x-o.pelvis.position.x)<240*(d.mark.scale+o.mark.scale))
        .map(o=>o.bodies));
      if(!targets.length) continue;
      for(const limb of d.bodies){
        for(const hit of Matter.Query.collides(limb,targets)){
          contact(hit.bodyA,hit.bodyB,hit);
          if(struck.has(d)) break;
        }
        if(struck.has(d)) break;
      }
    }
    Matter.Engine.update(engine,1000/fps);
    for(const g of simulations) g.after(tick);
    for (const d of dolls) if(d.track.first>=0 && tick/rate<d.mark.until) d.record();
    frames.push(frame());
    if (!simulations.length && !all.length && props.every(p=>p.body.isSleeping || p.body.isStatic)) break;
  }
  const poses=all.map(d=>d.track).filter(d=>d.frames.length);
  return {props:props.map(p=>p.art),links,frames,hits,poses,rate,grips:grips.map(g=>g.track),guests:guests.map(g=>g.track)};
}
