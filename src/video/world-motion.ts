import Matter from "matter-js";
import type { PropBody, PropJoint, WorldPhysics } from "./world-physics";

export const ground = 880;
const fps = 60;
const rad = Math.PI / 180;
const dimensions = {
  ball: [100,100], wheel: [126,126], plank: [400,38], crate: [120,120], tile: [36,172],
} as const;

function layout(cue: WorldPhysics): { bodies: PropBody[]; joints: PropJoint[] } {
  switch (cue.preset) {
    case "chain":
      return {
        bodies: [
          {id:"ball", shape:"ball", x:450, y:830, vx:910, spin:540, density:2},
          ...Array.from({length:10}, (_,i): PropBody => ({
            id:"tile"+i, shape:"tile", x:710+76*i, y:ground-85-i*4, height:170+i*8,
          })),
        ], joints:[],
      };
    case "pendulum":
      return {
        bodies: [
          {id:"weight", shape:"wheel", width:150, x:530, y:350, density:4},
          ...Array.from({length:9}, (_,i): PropBody => ({
            id:"box"+i, shape:"crate", x:1150+i%3*124, y:820-Math.floor(i/3)*121,
          })),
        ], joints:[{body:"weight",x:1040,y:118}],
      };
    case "catapult":
      return {
        bodies:[
          {id:"lever",shape:"plank",x:960,y:713,width:690,height:42},
          {id:"weight",shape:"crate",x:708,y:120,width:160,height:160,density:5},
          {id:"ball",shape:"ball",x:1220,y:641,bounce:.63},
        ], joints:[{body:"lever",x:960,y:713,length:0}],
      };
    case "custom": return {bodies:cue.bodies,joints:cue.joints ?? []};
    case "clear": return {bodies:[],joints:[]};
  }
}

// Bake in stage pixels at a fixed step. No wall clock, callbacks or solver state
// are needed in a preview, even for a seek into the middle of a chain reaction.
export function bakeWorld(cue: Exclude<WorldPhysics,{preset:"clear"}>, seconds: number) {
  const {bodies,joints} = layout(cue);
  const engine = Matter.Engine.create({positionIterations:10, constraintIterations:6, enableSleeping:true});
  engine.gravity.y = cue.gravity ?? 1.45;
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
      Matter.Body.setVelocity(body,{x:(b.vx ?? 0)/fps,y:(b.vy ?? 0)/fps});
      Matter.Body.setAngularVelocity(body,(b.spin ?? 0)*rad/fps);
    }
    return {body, art:{...b,width,height}};
  });
  const index = (id:string) => bodies.findIndex(b=>b.id===id);
  const links = joints.map(j=>({
    a:index(j.body), b:"other" in j ? index(j.other) : -1,
    x:"x" in j ? j.x : 0, y:"y" in j ? j.y : 0, length:j.length,
  }));
  Matter.Composite.add(engine.world, [
    ...walls.map(([x,y,w,h])=>Matter.Bodies.rectangle(x,y,w,h,{isStatic:true})),
    ...props.map(p=>p.body),
    ...links.map(j=>Matter.Constraint.create({
      bodyA:props[j.a]!.body, stiffness:.98, damping:.025,
      ...(j.length===undefined ? {} : {length:j.length}),
      ...(j.b>=0 ? { bodyB:props[j.b]!.body } : { pointB:{x:j.x,y:j.y} }),
    })),
  ]);
  const round = (v:number) => Math.round(v*100)/100;
  const frame = () => props.flatMap(({body:b})=>[round(b.position.x),round(b.position.y),round(b.angle/rad)]);
  const frames = [frame()];
  const rate = fps*(cue.speed ?? 1);
  const hits: {tick:number;x:number;y:number;speed:number}[] = [];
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
      if (speed<175 || tick-(hits.at(-1)?.tick ?? -fps)<rate*.09) continue;
      hits.push({tick,x:round(p.x),y:round(p.y),speed});
    }
  });
  const count = Math.ceil(Math.min(8,Math.max(0,seconds))*rate);
  for (tick=1;tick<=count;tick++) {
    Matter.Engine.update(engine,1000/fps);
    frames.push(frame());
    if (props.every(p=>p.body.isSleeping || p.body.isStatic)) break;
  }
  return {props:props.map(p=>p.art),links,frames,hits,rate};
}
