import Matter from "matter-js";

// The solver uses a fixed 60 Hz step. Express the PD gains in pixels and
// radians per step and convert accelerations to Matter's millisecond units.
const dt2=(1000/60)**2;
const limit=(n:number,bound:number)=>Math.min(bound,Math.max(-bound,n));
export const ease=(n:number)=>{
  const u=limit(n-.5,.5)+.5;
  return u*u*(3-2*u);
};

export function rotateToward(body:Matter.Body,angle:number,gain:number,cap=.075){
  const diff=angle-body.angle;
  const error=Math.atan2(Math.sin(diff),Math.cos(diff));
  body.torque+=body.inertia*limit(gain*error-1.55*Math.sqrt(gain)*body.angularVelocity,cap)/dt2;
}

export function pull(body:Matter.Body,x:number,y:number,gain:number,cap:number){
  const drag=1.5*Math.sqrt(gain);
  const dx=gain*(x-body.position.x)-drag*body.velocity.x;
  const dy=gain*(y-body.position.y)-drag*body.velocity.y;
  const force=body.mass/dt2*Math.min(1,cap/Math.max(.001,Math.hypot(dx,dy)));
  Matter.Body.applyForce(body,body.position,{x:dx*force,y:dy*force});
}
