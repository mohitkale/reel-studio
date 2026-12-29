// Pose coordinates are relative to the actor's resting head and the prop's
// center. Keep the prop separate so it can lag behind a startled head turn.
const drawings = {
  // head x, y, turn, torso lean, prop x, y, tilt, chin scale
  rest:    [  0,  6,  1,   0, 1145, 813,  0, 1],
  show:    [-30,-16, -8, -22, 1198, 688,  4, 1],
  sip:     [ 56, 29,  6,  32,  965, 629, -9, .98],
  listen:  [ 65,  1,-12,  29, 1166, 645, -6, 1.04],
  inspect: [138, 67, 19,  65, 1177, 753, -1, .98],
  flinch:  [-98,-31,-14, -62, 1243, 810, 10, 1.1],
  brace:   [-35, 68,  5, -20, 1114, 848, -4, .83],
  shrug:   [-16,  8,  8, -12, 1182, 769,  7, .95],
  hug:     [ 47, 41, 11,  22, 1045, 762, -6, 1],
};
const heightOf = key => ({hidden:0,ears:.32,peek:.62,up:1})[key.reveal??"hidden"];

// Sample keys directly for arbitrary seeks, including the lagging follow-through.
// Short transitions leave a readable hold. Anticipation goes against the action.
function sampleDrawing(keys,sec,quiet=false){
  const i=Math.max(0,keys.findLastIndex(k=>k.at<=sec));
  const a=keys[i], b=keys[i+1]??a;
  const mode=b.motion??"ease";
  const span=Math.min(b.at-a.at,mode==="snap"?.14:mode==="anticipate"?.67:.46);
  const u=(!span || quiet || mode==="hold")?0:clamp(1-(b.at-sec)/span);
  const wind=mode==="anticipate";
  const w=wind?(u<.32?-.14*smooth(u/.32):mix(-.14,1,smooth((u-.32)/.68))):smooth(u);
  const age=sec-a.at;
  const kick=quiet?0:a.motion==="spring" || a.motion==="snap"?1:a.motion==="anticipate"?.65:0;
  const settle=kick*Math.sin(18*age)*Math.exp(-7.6*age)*(1-u);
  const pose=drawings[a.pose].map((v,j)=>{
    const distance=v-drawings[keys[Math.max(i-1,0)].pose][j];
    return mix(v,drawings[b.pose][j],w)+.23*distance*settle;
  });
  const squash=quiet?0:.15*settle+(wind?.075:mode==="snap"?.095:.022)*Math.sin(2*Math.PI*u);
  return {key:u>.65?b:a,pose,squash,age,index:i,settle,
    reveal:Math.max(0,mix(heightOf(a),heightOf(b),w)+.23*settle*(heightOf(a)-heightOf(keys[Math.max(i-1,0)])))};
}

function storyFrame(shot,sec,quiet){
  const s=shot.storytime;
  const rate=s.fps??12;
  const now=Math.floor((sec+1e-6)*rate)/rate;
  const frame=sampleDrawing(s.keys,now,quiet);
  const drag=quiet?frame:sampleDrawing(s.keys,Math.max(0,now-.09));
  const [dx,dy,rot,lean,px,py,tilt,sy]=frame.pose;
  const breathing=quiet?0:Math.sin(now*3.6)*4;
  const y=430+dy+breathing;
  const foam=s.keys.find(k=>k.effect==="splash" && k.at<=now);
  const accent=s.keys.findLast(k=>k.effect && k.at<=now);
  return {...frame,now,quiet,x:778+dx,y,rot,lean,px,py:py+breathing*.6,tilt,
    bounce:Math.max(-16,Math.min(16,(drag.pose[1]-dy)*.26+(drag.pose[2]-rot)*.8)),
    stretch:sy*(1+frame.squash),foam:s.messy||!!foam && (quiet||now-foam.at>.12),
    cel:s.keys[frame.index].cel,fx:!quiet&&accent?.effect,since:accent?now-accent.at:Infinity,
    blink:!quiet && (Math.abs((now+1.24)%3.67-2.3)<.066 || frame.age<.06&&frame.index>0&&frame.key.face==="flat")};
}
