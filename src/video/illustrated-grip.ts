import Matter from "matter-js";
import { fingerMotion } from "./finger-motion";
import { pull, rotateToward } from "./world-motors";
import type { physicalGrip } from "./world-grip";

type Point = { x:number; y:number };
type ArmTarget = {
  shoulder:Point; elbow:Point; palm:Point;
};

// Coordinates are on the same stage and clock as the articulated cast.
// A drawing supplies muscle targets, never the next rigid body position.
export type IllustratedGrip = {
  art:"mug"|"box"; actor:string; scale:number; direction:number;
  from:number; until:number; mass?:number; bounce?:number; releaseAt?:number;
  goal:(seconds:number)=>Point & {angle:number; arms:ArmTarget[]; squeeze?:number};
};

const {Bodies,Body,Composite,Constraint,Vector}=Matter;
const rad=Math.PI/180;

export function illustratedGrip(engine:Matter.Engine, plan:IllustratedGrip, rate:number,
  group:number, falling:()=>boolean) {
  const {scale:k,art}=plan;
  const first=Math.round(plan.from*rate), last=Math.ceil(plan.until*rate);
  const drop=plan.releaseAt===undefined?Infinity:Math.round(plan.releaseAt*rate);
  const initial=plan.goal(plan.from);
  const {x,y}=initial;
  const shell=Bodies.rectangle(x,y,264*k,(art==="box"?206:239)*k,{
    chamfer:{radius:(art==="box"?6:32)*k},
  });
  const prop=art==="box"?shell:Body.create({parts:[
    shell,Bodies.rectangle(x-plan.direction*162*k,y,93*k,143*k,{chamfer:{radius:38*k}}),
  ]});
  // The pose origin is the cup, excluding its side handle.
  Body.setCentre(prop,{x,y});
  Body.setAngle(prop,initial.angle*rad);
  Body.setMass(prop,plan.mass??(art==="mug"?.85:1.55));
  prop.friction=.52;
  prop.frictionAir=.008;
  prop.restitution=plan.bounce??.16;
  prop.collisionFilter.group=group;
  const hands=initial.arms.map(arm=>{
    const joint=(p:Point,r:number,mass:number)=>{
      const body=Bodies.circle(p.x,p.y,r*k,{isSensor:true,collisionFilter:{mask:0}});
      Body.setMass(body,mass);
      return body;
    };
    const elbow=joint(arm.elbow,38,1.4), palm=joint(arm.palm,55,1);
    const upper=Constraint.create({pointA:{...arm.shoulder},bodyB:elbow,stiffness:.27,damping:.16});
    const lower=Constraint.create({bodyA:elbow,bodyB:palm,stiffness:.32,damping:.18});
    const hold=Constraint.create({bodyA:palm,bodyB:prop,pointB:Vector.sub(arm.palm,prop.position),
      length:0,stiffness:.93,damping:.22});
    return {elbow,palm,upper,lower,hold,digits:fingerMotion()};
  });
  const parts=hands.flatMap(h=>[h.elbow,h.palm,h.upper,h.lower,h.hold]);
  const track:ReturnType<typeof physicalGrip>["track"]={first,frames:[],digits:[],events:[{tick:first,kind:"pickup"}]};
  let squeeze=initial.squeeze;
  let attached=true;
  function before(tick:number){
    if(tick===first) Composite.add(engine.world,[prop,...parts]);
    if(tick===last+1) for(const body of [prop,...parts]) Composite.remove(engine.world,body);
    if(tick<=first || tick>last || !attached) return;
    if(tick>=drop || falling()){
      attached=false;
      for(const part of parts) Composite.remove(engine.world,part);
      prop.collisionFilter.group=0;
      track.events.push({tick,kind:"release"});
      return;
    }
    const target=plan.goal(tick/rate);
    squeeze=target.squeeze;
    hands.forEach(({upper,lower,palm,elbow},index)=>{
      const arm=target.arms[index]!;
      // Projected lengths vary as the forearm turns toward the viewer.
      upper.pointA={...arm.shoulder};
      upper.length=Vector.magnitude(Vector.sub(arm.elbow,arm.shoulder));
      lower.length=Vector.magnitude(Vector.sub(arm.palm,arm.elbow));
      pull(elbow,arm.elbow.x,arm.elbow.y,.28,18*k);
      pull(palm,arm.palm.x,arm.palm.y,.38,24*k);
    });
    rotateToward(prop,target.angle*rad,.32,.18);
  }
  function after(tick:number){
    if(tick<first || tick>last)return;
    const frame=[prop.position.x,prop.position.y,prop.angle/rad,attached?(1<<hands.length)-1:0];
    track.digits.push(hands.flatMap((h,i)=>h.digits(prop,attached?h.hold:undefined,
      plan.direction*(i?-1:1),prop.mass/hands.length,squeeze)));
    for(const {elbow,palm} of hands){
      frame.push(elbow.position.x,elbow.position.y,palm.position.x,palm.position.y,prop.angle/rad);
    }
    track.frames.push(frame.map(n=>Math.round(n*100)/100));
  }
  return {first,last,before,after,track,container:prop};
}
