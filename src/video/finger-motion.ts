import type Matter from "matter-js";

// Each digit has two coupled, damped hinges in the plane of its curl.
// One unit is a full bend. The pad stops against the object before the
// tendon does. Compression at this stop stiffens the actual palm grip.
function hinge(){
  let angle=0, speed=0;
  return (target:number,stiffness:number,stop:number,initial:boolean)=>{
    if(initial) angle=Math.min(stop,target);
    speed+=(target-angle)*stiffness-speed*1.48*Math.sqrt(stiffness);
    angle+=speed;
    if(angle>stop || angle<0){
      angle=Math.max(0,Math.min(stop,angle));
      speed=0;
    }
    return angle;
  };
}

export function fingerMotion(){
  const fingers=Array.from({length:5},()=>({base:hinge(),tip:hinge()}));
  let vx=0, vy=0, first=true;
  return (prop:Matter.Body,joint:Matter.Constraint|undefined,side:number,load:number,squeeze=.45)=>{
    const ax=prop.velocity.x-vx, ay=prop.velocity.y-vy;
    vx=prop.velocity.x;
    vy=prop.velocity.y;
    // Inertia and torque redistribute the grip from index to little finger.
    const force=load*Math.hypot(ax,ay-.4);
    const torque=side*(ax*.07+prop.angularVelocity*3.6);
    const frame:number[]=[];
    let pressure=0;
    fingers.forEach(({base,tip},i)=>{
      const thumb=i===4;
      const preload=.42+.36*squeeze+.12*force+torque*(thumb?-.6:(1.5-i)*.37);
      const tension=joint?Math.min(1.3,Math.max(.37,preload+.035*i)):0;
      const k=thumb?.14:.12+.025*i;
      const knuckle=base(tension,k,joint?.93-.02*i:1,first);
      const pad=tip(.54*knuckle+.55*tension,k*.73,joint?.96-.035*i:1,first);
      pressure+=Math.min(1,pad);
      frame.push(Math.round(knuckle*1000)/1000,Math.round(pad*1000)/1000);
    });
    if(joint) joint.stiffness=.78+.2*pressure/5;
    first=false;
    return frame;
  };
}
