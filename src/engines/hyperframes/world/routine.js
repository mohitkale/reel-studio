// Composition time belongs to speech and captions. Only choreography, props,
// effects and the lens sample the retimed visual clock.
function routineCamera(clock,bodies,width,height,captioned){
  const c=clock.cue, shot=c?.shot??"wide";
  const subject=bodies.find(b=>b.actor===c?.actor)??bodies[0];
  const safe=height-(captioned?196:54);
  const u=c?smooth((clock.audio-c.at)/(c.end-c.at)):0;
  const centered=shot==="track" || shot==="reaction" || shot==="whip";
  const group=centered?[subject]:[subject,...bodies.filter(b=>b!==subject).slice(0,1)];
  const points=[];
  for(const b of group){
    const p=b.pose,k=b.k;
    const point=(i,margin)=>points.push([p[i],p[i+1],margin*k]);
    if(shot==="hands"){
      point((b.contact||b.hand)>0?19:9,88);
    }else if(shot==="feet"){
      point(14,105);point(24,105);
    }else if(shot==="reaction"){
      point(4,208);
    }else{
      point(4,203);point(14,71);point(24,71);point(9,62);point(19,62);
      if(b.umbrella)points.push([p[b.hand>0?19:9],p[b.hand>0?20:10]-181*k,199*k]);
    }
  }
  const left=Math.min(...points.map(p=>p[0]-p[2]));
  const right=Math.max(...points.map(p=>p[0]+p[2]));
  const top=Math.min(...points.map(p=>p[1]-p[2]));
  const bottom=Math.max(...points.map(p=>p[1]+p[2]));
  const max=shot==="reaction"?2.05:shot==="hands"?3.45:shot==="feet"?2.76:1.42;
  const fit=Math.min(max,(width-92)/(right-left),(safe-46)/(bottom-top));
  const base=Math.min(width/1920,safe/926,1);
  const travel=shot==="whip"?smooth((u-.15)/.7):shot==="push-in"?u:1;
  const z=shot==="wide"?base:mix(base,fit,travel);
  const cx=mix(960,(left+right)/2,travel),cy=mix(463,(top+bottom)/2,travel);
  const bound=(target,size,limit)=>limit>=size?Math.min(0,Math.max(size-limit,target)):target;
  const dx=shot==="wide"?(width-1920*z)/2:bound(width/2-cx*z,width,1920*z);
  const dy=shot==="wide"?(safe-926*z)/2:bound(safe/2-cy*z,safe,1080*z);
  const shake=(c?.shake??0)*14*(1-u)**2;
  return {x:dx+shake*Math.sin(47*clock.beat),y:dy+shake*Math.cos(37*clock.beat),z,safe};
}

// A shared perspective shoe for both full-body rigs. Keep the ankle
// where it was planted and let the toe turn around it.
function routineShoe(pivot,side,accent){
  const yaw=clamp(.5+.5*(pivot.profile+pivot.rear*(side*.43+.45*pivot.gaze)))*2-1;
  const toe=yaw*25;
  const shine=.5+.5*pivot.rear;
  return `<g stroke-width="5">
    <path d="M-28-14Q0-8 28-14L${33+toe} 4Q${43+toe} 9 ${37+toe} 26H${-35+toe}Q${-40+toe} 16 ${-33+toe} 5Z" fill="${accent}"/>
    <path d="M${-35+toe} 19q35 5 72 0v12h-72Z" fill="#fff3d6"/>
    <path d="M${toe-13} 4h26m-23 8h20" stroke="#fff8df" stroke-width="4" opacity="${shine}"/>
    <path d="M-9-5h18v10H-9Z" fill="#fff8df" stroke="none" opacity="${1-shine}"/>
  </g>`;
}
function soleShadows(bodies){
  return bodies.filter(b=>b.active && !b.falling).map(b=>[14,24].map((j,i)=>{
    const load=1-clamp(b.lifts[i]/55);
    return `<ellipse cx="${b.pose[j]}" cy="${b.pose[j+1]+(32+b.lifts[i])*b.k}"
      rx="${(45+19*load)*b.k}" ry="${(7+4*load)*b.k}" fill="#552e48"
      opacity="${.08+.34*load}" stroke="none"/>`;
  }).join("")).join("");
}

function umbrellaArt(body){
  if(!body.umbrella)return "";
  const i=body.hand>0?19:9,p=body.pose;
  return `<g transform="translate(${p[i]} ${p[i+1]}) scale(${body.k*body.umbrella})" stroke="#372639" stroke-width="8">
    <path d="M-32 16Q-23 55 0 24V-247" stroke-width="13"/>
    <g transform="translate(0 -193) rotate(${Math.sin(body.spin*Math.PI/180)*11})">
      <path d="M-194 50C-163-109 163-109 194 50Q147 14 96 50Q49 14 0 50Q-49 14-96 50Q-147 14-194 50Z" fill="#ed4270"/>
      <path d="M-96 50Q-98-21 0-70Q98-21 96 50Q49 14 0 50Q-49 14-96 50Z" fill="#ffc338"/>
      <path d="M0-69V48M-144-6Q-77-75 9-52" stroke="#fff8c1" stroke-width="9"/>
      ${repeat(6,j=>{
        const yaw=body.spin*Math.PI/180+j*Math.PI/3;
        if(Math.cos(yaw)<0)return "";
        const x=181*Math.sin(yaw);
        return `<path d="M0-67Q${x*.84} -49 ${x} 28" stroke="#803750" stroke-width="5" opacity=".62"/>
          <circle cx="${x}" cy="29" r="7" fill="#fffac9" stroke="none"/>`;
      })}
      <circle cy="-72" r="13" fill="#366977"/>
    </g></g>`;
}

// No particle pool or previous-frame state. A backward seek also unwinds stains.
function routineEffects(plan,origins,beat,bodies,quiet){
  let front="",back="";
  for(const body of bodies){body.marks="";front+=umbrellaArt(body);}
  if(plan.quality==="off")return {front,back};
  const count=plan.quality==="light"?9:24;
  for(const [i,e] of plan.effects.entries()){
    const age=beat-e.at;
    const target=bodies.find(b=>b.actor===e.target);
    const color=e.color??(e.kind==="powder"?"#fa4082":"#42ccfc");
    const rand=j=>{
      let x=Math.imul(plan.seed+97*i+13*j+7,0x45d9f3b);
      x=Math.imul(x^(x>>>16),0x45d9f3b);
      return ((x^(x>>>16))>>>0)/4294967296;
    };
    if(target && e.stain && age>=0){
      const {markX,markY}=origins[i];
      target.marks+=`<g fill="${color}" opacity=".87" stroke="none" transform="translate(${markX} ${markY})">
        <path d="M-14-9Q-7-31 6-16Q32-18 19-2Q32 19 7 12L0 27L-5 8Q-37 11-14-9Z"/>
        <circle cx="19" cy="-21" r="6"/><circle cx="-19" cy="17" r="4"/></g>`;
    }
    if(quiet || beat<e.launch || age>2)continue;
    const {x,y,tx,ty,depth}=origins[i];
    const u=age>=0?1:clamp((beat-e.launch)/Math.max(.001,e.at-e.launch));
    const arc=e.kind==="balloon"?168:e.kind==="trail"?55:27;
    const position=v=>[mix(x,tx,v),mix(y,ty,v)-4*arc*v*(1-v)];
    const [px,py]=position(u);
    let art="";
    if(age<0 && e.kind==="balloon"){
      art=`<g transform="translate(${px} ${py}) rotate(${u*240})" stroke="#47314a">
        <path d="M-6 30C-68-2-9-71 26-25Q48 4 6 30L14 43H-13Z" fill="${color}"/>
        <path d="M-20-4q0-15 13-18" stroke="#fff" stroke-width="7"/></g>`;
    }else if(e.kind==="jet" || e.kind==="trail"){
      const start=Math.max(0,u-(e.kind==="trail"?.56:1)+Math.max(0,age)*2);
      const d=Array.from({length:13},(_,j)=>position(mix(start,u,j/12)).join(" ")).join("L");
      art=`<g opacity="${.89*clamp(1-age*2)}"><path d="M${d}" stroke="${color}" stroke-width="19"/><path d="M${d}" stroke="#fff" stroke-width="5"/></g>`;
    }
    if(e.kind!=="trail" && (age>=0 || e.kind==="powder" || e.kind==="splash")){
      const chalk=e.kind==="powder";
      art+=repeat(count,j=>{
        const theta=rand(j*4)*Math.PI*2;
        const speed=41+rand(j*4+1)*163;
        const life=.65+rand(j*4+2)*1.28;
        const v=clamp(age/life),r=rand(j*4+3);
        const spread=age<0?u*.17:.12+v;
        const dx=Math.cos(theta)*speed*spread;
        const dy=(Math.sin(theta)*speed-113)*spread+(chalk?93:274)*v*v;
        const size=(chalk?18+r*33:5+r*9)*(1-v);
        return `<ellipse cx="${px+dx}" cy="${Math.min(876-depth,py+dy)}" rx="${size}" ry="${size*(chalk?.85:1.54)}" opacity="${(chalk?.48:.94)*(1-v)}" fill="${j%7===0?"#fffde5":color}" stroke="none"/>`;
      });
    }
    if(e.layer==="back" || (!e.layer && depth>(target?.depth??0) && age<0))back+=art;
    else front+=art;
  }
  return {front,back};
}

function routineHead(rig,d){
  const {id,member}=rig;
  const side=d.profile<0?-1:1, turn=Math.abs(d.headProfile);
  const behind=smooth((.13-d.headRear)/.46);
  const front=el(id+"Front"),profile=el(id+"Profile"),rear=el(id+"Back");
  for(const item of [front,profile,rear])item.setAttribute("display","inline");
  const sideView=smooth((turn-.45)/.46);
  front.setAttribute("opacity",(1-sideView)*(1-behind));
  profile.setAttribute("opacity",sideView*(1-behind));
  rear.setAttribute("opacity",behind);
  move(id+"Profile",0,0,0,d.headProfile<0?-1:1,1);
  move(id+"Face",d.gaze*13+d.headProfile*38,0,0,1-.2*turn,1);
  for(const s of [-1,1])move(id+"Iris"+s,d.gaze*9-s*3,3);
  el(id+"SideEye").setAttribute("transform",el(id+"Eye1").getAttribute("transform"));
  el(id+"SideMouth").innerHTML=el(id+"Jaw").innerHTML;
  const shirt=el(id+"Shirt");
  shirt.innerHTML=(d.rear<0?wardrobeBack:wardrobe)(member.design,member.color)+d.marks;
  move(id+"Shirt",0,0,d.cloth*.27,.72+.28*d.project,1);
  const far=el(id+"Arm"+side),near=el(id+"Arm"+(-side));
  if(Math.abs(d.profile)>.22)shirt.before(far);else el(id+"Head").before(far);
  el(id+"Torso").append(near);
  el(id+"Leg"+(-side)).before(el(id+"Leg"+side));
  move(id+"Shadow",d.pose[0],880-d.depth,0,d.k,d.k);
}

let performing=false;
function clearRoutine(){
  if(!performing)return;
  performing=false;
  el("routineFar").innerHTML=el("routineNear").innerHTML="";
  for(const {id,member,node} of rigs.values()){
    for(const key of ["Front","Profile","Back"])el(id+key).removeAttribute("opacity");
    el(id+"Profile").removeAttribute("transform");
    node.dataset.view="";
    setView(rigs.get(member.id),"front");
    el(id+"Head").before(el(id+"Arm-1"),el(id+"Arm1"));
    el(id+"Leg1").before(el(id+"Leg-1"));
    el("cast").append(node);
  }
}

function drawRoutine(shot){
  performing=true;
  const plan=shot.routine, audioTime=t;
  const clock=routineClock(plan,t-shot.start,reduced);
  const sample=dancePose(plan,clock.beat,reduced,chainJoint,reachHand,socket);
  t=shot.start+clock.seconds;
  for(const d of sample){
    const fall=!reduced && sampleBody(shot,d.actor);
    if(fall){
      const blend=smooth((fall.steady??0)/.65);
      d.pose=d.pose.map((v,i)=>mix(fall.pose[i]??v,v,blend));
      d.falling=true;d.profile=d.headProfile=0;d.rear=d.headRear=1;d.depth=0;
    }
    d.pose.digits=d.fingers;
    d.pose.pivot={profile:d.profile,rear:d.rear,gaze:d.gaze};
    for(const hand of d.fingers)hand.reverse=d.rear<0;
  }
  const fx=routineEffects(plan,shot.emissions,clock.beat,sample,reduced);
  const reaction=plan.effects.reduce((last,e,i)=>e.at<=clock.beat && (last<0 || e.at>plan.effects[last].at)?i:last,-1);
  const hit=shot.impacts.findLast(h=>h.at<=t);
  const gag=sample.find(d=>d.step==="impact" || d.step==="laugh");
  const cue=gag?{at:shot.start+gag.move.seconds,x:gag.pose[0]}:reaction>=0?
    {at:shot.start+plan.effects[reaction].seconds,x:shot.emissions[reaction].tx}:hit;
  crowd({...shot.crowd,count:shot.crowd.count-shot.extras.length},cue);
  apparatus(shot);
  handleProp(shot);
  fingerLayer(new Map());
  const cast=sample.filter(d=>d.active).sort((a,b)=>b.depth-a.depth).map(d=>({
    ...shot.actors.find(a=>a.actor===d.actor),dance:d,facing:"right",view:"front",
    expression:d.step==="impact"?"gasp":d.step==="laugh"?"smile":shot.actors.find(a=>a.actor===d.actor).expression,
  }));
  for(const rig of rigs.values()){
    const extra=shot.extras.find(a=>a.actor===rig.member.id);
    const visible=extra || (!shot.storytime && cast.some(a=>a.actor===rig.member.id));
    rig.node.setAttribute("display",visible?"inline":"none");
    el(rig.id+"Shadow").setAttribute("display",visible?"inline":"none");
    if(extra){
      const center=puppet(rig,extra,hit,!reduced&&sampleBody(shot,extra.actor));
      const pass=extra.passes?.find(p=>t>=p.enter && t<=p.exit);
      if(pass){
        const amount=smooth(Math.min(t-pass.enter,pass.exit-t)/.38),k=1-.16*amount;
        for(const node of [rig.node,el(rig.id+"Shadow")])
          node.setAttribute("transform",`translate(${center*(1-k)} ${880*(1-k)-amount*132}) scale(${k}) `+node.getAttribute("transform"));
      }
    }
  }
  t=audioTime;
  el("routineNear").innerHTML=fx.front;
  const floor=soleShadows(sample)+fx.back;
  el("routineFar").innerHTML=shot.storytime?"":floor;
  if(shot.storytime){
    const stage=el("storytime");
    const set=shot.environment+"-"+shot.storytime.set+"-"+shot.outdoor;
    if(stage.dataset.set!==set || !el("storyCast")){
      stage.dataset.set=set;
      stage.innerHTML=`<defs><clipPath id="shirt32"><path d="M100 400H1600V998Q783 1050 100 998Z"/></clipPath></defs>
        ${shot.outdoor?scenery(shot.environment):storyWideRoom(shot.storytime.set)}
        <use href="#crowd"/><use href="#passing"/><use href="#cast"/><use href="#foreground"/><g id="storyBack"/><g id="storyCast" stroke="#302036" stroke-width="10"/>`;
    }
    el("storyBack").innerHTML=floor;
    el("storyCast").innerHTML=storyEnsemble({...shot,actors:cast},clock.seconds);
  }else{
    if(place!==shot.environment){
      place=shot.environment;
      el("backdrop").innerHTML=scenery(place);
    }
    for(const a of cast){
      const rig=rigs.get(a.actor);
      el("cast").append(rig.node);
      puppet(rig,a,null,null,a.dance.pose);
      routineHead(rig,a.dance);
    }
  }
  const camera=routineCamera(clock,sample,data.vertical?1080:1920,data.vertical?1056:1080,
    !data.vertical && shot.lines.some(l=>l.caption));
  move("camera",camera.x,camera.y,0,camera.z);
}
