import Matter from "matter-js";
import { ragdoll, type Fall } from "./ragdoll";
import { ground, dimensions, layout, type WorldPhysics } from "./world-physics";

const fps = 60;
const rad = Math.PI / 180;

type ContactOptions = {
  falls?: Fall[];
  strikes?: {body:string; velocity:number}[];
  guards?: {actor:string; x:number; scale:number; until:number}[];
};

// Bake in stage pixels at a fixed step. No wall clock, callbacks or solver state
// are needed in a preview, even for a seek into the middle of a chain reaction.
export function bakeWorld(cue: WorldPhysics, seconds: number, options:ContactOptions = {}) {
  const {bodies,joints} = layout(cue);
  const dolls=(options.falls ?? []).map((f,i)=>ragdoll(f,-1-i));
  const owner=new Map(dolls.flatMap(d=>d.bodies.map(b=>[b,d] as const)));
  const engine = Matter.Engine.create({positionIterations:10, constraintIterations:6, enableSleeping:!dolls.length});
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
  // Standing collision surfaces exist until the actor is knocked down
  // or leaves the shot. They are never part of the rendered prop list.
  const guards=(options.guards ?? []).map(g=>({
    ...g, body:Matter.Bodies.rectangle(g.x,ground-182*g.scale,166*g.scale,364*g.scale,
      {isStatic:true,friction:.32,restitution:.12}), struck:false,
  }));
  const boundaries=walls.map(([x,y,w,h])=>Matter.Bodies.rectangle(x,y,w,h,{isStatic:true}));
  Matter.Composite.add(engine.world, [
    ...guards.map(g=>g.body),
    ...boundaries,
    ...props.map(p=>p.body),
    ...dolls.flatMap(d=>[...d.bodies,...d.joints]),
    ...links.map(j=>Matter.Constraint.create({
      bodyA:props[j.a]!.body, stiffness:.98, damping:.025,
      ...(j.length===undefined ? {} : {length:j.length}),
      ...(j.b>=0 ? { bodyB:props[j.b]!.body } : { pointB:{x:j.x,y:j.y} }),
    })),
  ]);
  const round = (v:number) => Math.round(v*100)/100;
  const frame = () => props.flatMap(({body:b})=>[round(b.position.x),round(b.position.y),round(b.angle/rad)]);
  const frames = [frame()];
  const rate = fps*(cue.preset==="clear" ? 1 : cue.speed ?? 1);
  const hits: {tick:number;x:number;y:number;speed:number;actor?:string;landing?:string}[] = [];
  const landed=new Set<string>();
  let tick = 0;
  Matter.Events.on(engine,"collisionStart", event=>{
    for (const {bodyA:a,bodyB:b,collision} of event.pairs) {
      const p = collision.supports[0] ?? a.position;
      const velocity = (body:Matter.Body)=>({
        x:body.velocity.x-(p.y-body.position.y)*body.angularVelocity,
        y:body.velocity.y+(p.x-body.position.x)*body.angularVelocity,
      });
      const speed = Math.round(fps*Math.abs(Matter.Vector.dot(
        Matter.Vector.sub(velocity(a),velocity(b)),collision.normal,
      )));
      // In a chain reaction either half of the pair can be the next
      // standing actor. Matter pair order depends on body creation order.
      const first=owner.get(a), second=owner.get(b);
      const doll=first && a.isStatic ? first : second ?? first;
      if (doll) {
        const other=first===doll?b:a;
        const limb=other===a?b:a;
        const {actor,x,scale,at}=doll.mark;
        const contact={tick,x:round(p.x),y:round(p.y),speed};
        if (doll.track.first<0 && at===undefined && !other.isStatic && speed>=17) {
          const dir=Math.sign(velocity(other).x) || Math.sign(x-p.x) || 1;
          doll.release(tick,dir*Math.min(630,122+speed*1.12)*scale/fps);
          hits.push({...contact,actor});
        } else if (other===boundaries[0] && !landed.has(actor) && speed>90 &&
            (limb===doll.pelvis || limb===doll.chest || limb===doll.head)) {
          hits.push({...contact,landing:actor});
          landed.add(actor);
        }
        continue;
      }
      const guard=guards.find(g=>g.body===a || g.body===b);
      if (guard) {
        if (guard.struck || speed<17) continue;
        guard.struck=true;
      } else if (speed<175 || tick-(hits.at(-1)?.tick ?? -fps)<rate*.09) continue;
      hits.push({tick,x:round(p.x),y:round(p.y),speed,...(guard?{actor:guard.actor}:{})});
    }
  });
  const count = Math.ceil(Math.min(8,Math.max(0,seconds))*rate);
  for (tick=1;tick<=count;tick++) {
    for (const d of dolls) {
      if (tick===Math.ceil(d.mark.until*rate)) {
        for (const item of [...d.joints,...d.bodies]) Matter.Composite.remove(engine.world,item);
      } else if (d.mark.at!==undefined && d.track.first<0 && tick/rate<d.mark.until && tick>=d.mark.at*rate) {
        d.release(tick,(d.mark.facing==="left"?1:-1)*6*d.mark.scale);
      }
    }
    for (let i=guards.length-1;i>=0;i--) {
      const g=guards[i]!;
      if(g.struck || tick/rate>=g.until){
        Matter.Composite.remove(engine.world,g.body);
        guards.splice(i,1);
      }
    }
    Matter.Engine.update(engine,1000/fps);
    for (const d of dolls) if(d.track.first>=0 && tick/rate<d.mark.until) d.record();
    frames.push(frame());
    if (!dolls.length && props.every(p=>p.body.isSleeping || p.body.isStatic)) break;
  }
  const poses=dolls.map(d=>d.track).filter(d=>d.frames.length);
  return {props:props.map(p=>p.art),links,frames,hits,poses,rate};
}
