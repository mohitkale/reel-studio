// Composition time belongs to speech and captions. Only choreography, props,
// effects and the lens sample the retimed visual clock.
function routineCamera(clock,bodies,width,height,captioned,split=false,frame){
  const c=clock.cue, shot=c?.shot??"wide";
  const tall=height>width;
  const top=frame?.t??38, edge=frame?Math.max(frame.l,width-frame.r):44;
  const safe=frame?frame.b-(captioned?(tall?212:width===height?136:60):0):
    height-(captioned?216:48);
  const full=width===1920 && !captioned;
  const base=full?1:Math.min(width/1920,safe/926,1);
  const master={x:(width-1920*base)/2,y:full?0:(top+safe-926*base)/2,z:base,safe};
  if(shot==="wide" && !split){
    const jolt=(c?.shake??0)*12*(1-smooth((clock.audio-(c?.at??0))/Math.max(.25,(c?.end??2)-(c?.at??0))))**2;
    return {...master,x:master.x+jolt*Math.sin(47*clock.beat),y:master.y+jolt*Math.cos(37*clock.beat)};
  }
  const visible=bodies.filter(b=>b.active);
  const subject=visible.find(b=>b.actor===c?.actor)??visible[0];
  const u=c?smooth((clock.audio-c.at)/(c.end-c.at)):0;
  // Land a whip on the incoming reaction framing, avoiding a second
  // zoom on the cut. Keep a standalone whip on its full-body target.
  const reaction=shot==="reaction" || (shot==="whip" && clock.next?.shot==="reaction" &&
    (clock.next.actor??visible[0].actor)===subject.actor);
  const push=shot==="push-in";
  const duet=full && clock.paired;
  const single=shot==="track" || reaction || shot==="whip" || (push && !clock.paired);
  const group=single?[subject]:[subject,...visible.filter(b=>b!==subject).slice(0,1)];
  const points=[];
  let cx=0,cy=0;
  const scale=Math.max(...group.map(b=>b.k));
  for(const b of group){
    const p=b.pose,k=b.k;
    const point=(i,margin)=>points.push([p[i],p[i+1],margin*k]);
    // Follow the path of travel, not the bounce at each individual step.
    // The actual joints constrain the crop when someone leaves that path.
    let x=b.followX,y=b.floor-356*k;
    if(shot==="hands" || push){
      // Frame both faces, the connection and its destination on the
      // costume. Following the wrist alone whips the lens during a turn.
      point(4,tall && shot==="hands"?151:182);
      if(!clock.paired || b.step==="offer" || b.kneel)point(0,53);
      if(push){point(9,47);point(19,47);}
      else point((b.contact||b.hand)>0?19:9,duet?12+53*b.grip:65);
      // Move down with a dip without pumping the zoom when the
      // performers raise and lower their arms across a phrase boundary.
      y=b.floor-(duet?448-68*b.dip:clock.paired?409:348)*k;
    }else if(shot==="feet"){
      const toe=full?46:82;
      point(14,toe);point(24,toe);
      y=b.floor+(full?13:tall?-85:-8)*k;
    }else if(reaction){
      point(4,171);
      x=mix(x,p[4],.58);y=mix(b.floor-415*k,p[5]+72*k,.44);
    }else{
      point(4,202);point(14,61);point(24,61);point(9,56);point(19,56);
      if(b.umbrella){
        const i=b.hand>0?19:9,tilt=b.tilt*Math.PI/180;
        const size=k*b.umbrella;
        const center=p[i]+226*size*Math.sin(tilt),rise=p[i+1]-226*size*Math.cos(tilt);
        points.push([center-139*size,rise,105*size],[center+139*size,rise,105*size]);
      }
    }
    cx+=x/group.length;cy+=y/group.length;
  }
  const left=Math.min(...points.map(p=>p[0]-p[2]));
  const right=Math.max(...points.map(p=>p[0]+p[2]));
  const high=Math.min(...points.map(p=>p[1]-p[2]));
  const low=Math.max(...points.map(p=>p[1]+p[2]));
  const spread=group.length>1?Math.abs(group[0].followX-group[1].followX):0;
  const room=safe-top;
  const limit=reaction?3.24:shot==="feet"?(full?3.12:2.85):shot==="hands"?2.5:push?2:tall?2.18:1.42;
  const shoes=full?212:tall?365:282;
  const envelope=shot==="feet"?spread+shoes*scale:reaction?374*scale:
    spread+(shot==="hands"?(tall?247:364):push?492:tall && shot==="two-shot"?368:474)*scale;
  const upperBody=duet?524:clock.paired?433:506;
  const span=shot==="feet"?(full?252:286):shot==="hands" || push?upperBody:reaction?342:772;
  const z=Math.min(limit,(width-2*edge)/Math.max(1,right-left,envelope),
    room/Math.max(1,low-high,span*scale));
  const safety=(value,start,end)=>Math.max(start,Math.min(end,value));
  const shake=(c?.shake??0)*14*(1-u)**2;
  if(push && clock.paired)cx=mix(cx,(left+right)/2,.72);
  const aimX=width/2-cx*z+shake*Math.sin(47*clock.beat);
  const aimY=top+room/2-cy*z+shake*Math.cos(37*clock.beat);
  const bound=(value,size,extent)=>extent>size?safety(value,size-extent,0):value;
  const x=safety(bound(aimX,width,1920*z),edge-left*z,width-edge-right*z);
  const y=safety(bound(aimY,height,1080*z),top-high*z,safe-low*z);
  if(shot!=="whip" && shot!=="push-in")return {x,y,z,safe};
  const travel=shot==="whip"?smooth((u-.15)/.7):u;
  const before=clock.previous;
  const start=before && !["whip","push-in"].includes(before.shot)
    ?routineCamera({...clock,cue:before,previous:undefined},bodies,width,height,captioned,split,frame):master;
  return {x:mix(start.x,x,travel),y:mix(start.y,y,travel),z:mix(start.z,z,travel),safe};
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
  return `<g transform="translate(${p[i]} ${p[i+1]}) scale(${body.k*body.umbrella}) rotate(${body.tilt})" stroke="#372639" stroke-width="8">
    <path d="M-32 16Q-23 55 0 24V-269" stroke-width="13"/>
    <path d="M-32 16Q-23 55 0 24V-24" stroke="#ffc338" stroke-width="8"/>
    <g transform="translate(0 -226) rotate(${Math.sin(body.spin*Math.PI/180)*11})">
      <path d="M-194 50C-163-109 163-109 194 50Q147 14 96 50Q49 14 0 50Q-49 14-96 50Q-147 14-194 50Z" fill="#ed4270"/>
      <path d="M-96 50Q-98-21 0-70Q98-21 96 50Q49 14 0 50Q-49 14-96 50Z" fill="#ffc338"/>
      <path d="M-192 47Q0-45 192 47Q147 14 96 50Q49 14 0 50Q-49 14-96 50Q-147 14-192 47Z" fill="#851a4a" opacity=".33" stroke="none"/>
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
function stageArt(body,art){
  if(!art)return "";
  return `<g transform="scale(${1/body.k}) translate(${-body.pose[0]} ${-body.pose[1]})">${art}</g>`;
}
function stainArt({color,markX,markY},size){
  return `<g fill="${color}" opacity=".87" stroke="none" transform="translate(${markX} ${markY})">
    <g transform="scale(${size})">
      <path d="M-14-9Q-7-31 6-16Q32-18 19-2Q32 19 7 12L0 27L-5 8Q-37 11-14-9Z"/>
      <circle cx="19" cy="-21" r="6"/><circle cx="-19" cy="17" r="4"/>
      <path d="M-12 6Q-13 23-10 27Q-7 29-8 18L-7 5Z"/>
    </g></g>`;
}
function balloonArt(x,y,color,scale,angle){
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})" stroke="#47314a">
    <path d="M-6 30C-68-2-9-71 26-25Q48 4 6 30L14 43H-13Z" fill="${color}"/>
    <path d="M-20-4q0-15 13-18" stroke="#fff" stroke-width="7"/></g>`;
}
function routineEffects(plan,origins,beat,bodies,quiet,carried=[]){
  let front="",back="";
  for(const body of bodies){
    body.marks="";
    body.behind=umbrellaArt(body);
    body.cargo="";
  }
  if(plan.quality==="off")return {front,back};
  for(const mark of carried){
    const body=bodies.find(b=>b.actor===mark.actor);
    if(body)body.marks+=stainArt(mark,1);
  }
  const count=plan.quality==="light"?9:24;
  for(const [i,e] of plan.effects.entries()){
    const age=beat-e.at;
    const target=bodies.find(b=>b.actor===e.target);
    const origin=origins[i];
    const {color,x,y,tx,ty,depth,endDepth,trace,reflected}=origin;
    const rand=j=>{
      let x=Math.imul(plan.seed+97*i+13*j+7,0x45d9f3b);
      x=Math.imul(x^(x>>>16),0x45d9f3b);
      return ((x^(x>>>16))>>>0)/4294967296;
    };
    if(target && e.stain && age>=0)
      target.marks+=stainArt(origin,quiet?1:.42+.58*smooth(age/.22));
    if(quiet || age>2)continue;
    const thrower=bodies.find(b=>b.actor===e.from);
    // Show the pinch as soon as the palm is offered. Keep it visible
    // across adjacent offer moves, right up to the release.
    const role=plan.roles.findIndex(r=>r.actor===e.from);
    const offering=e.kind==="powder" && thrower.step==="offer" &&
      plan.moves.slice(thrower.index).every(m=>m.at+plan.roles[role].delay>e.launch || m.parts[role].step==="offer");
    if(!offering && beat<e.launch-1.25)continue;
    const wrist=(e.hand?e.hand==="left":thrower.hand>0)?19:9;
    if(beat<e.launch){
      const ready=smooth((beat-e.launch+1.25)/.58);
      if(e.kind==="balloon")
        thrower.cargo+=balloonArt(thrower.pose[wrist],thrower.pose[wrist+1]-24*ready,color,ready,0);
      if(offering)
        thrower.cargo+=`<g transform="translate(${thrower.pose[wrist]} ${thrower.pose[wrist+1]-6}) scale(${thrower.k})" fill="${color}" stroke="#942650" stroke-width="2">
          <path d="M-29 2Q-21-16-10-14Q4-34 15-12Q24-13 29 1Q1 12-29 2Z"/>
          <path d="M-12-8l9-6" stroke="#ffb5cb" stroke-width="5"/>
          <circle cx="16" cy="-24" r="4"/><circle cx="-21" cy="-20" r="3"/></g>`;
      continue;
    }
    const u=age>=0?1:clamp((beat-e.launch)/Math.max(.001,e.at-e.launch));
    const arc=e.kind==="balloon"?168:e.kind==="splash"?117:27;
    const position=v=>{
      if(trace){
        const n=v*(trace.length-1),j=Math.min(Math.floor(n),trace.length-2);
        return trace[j].map((p,k)=>mix(p,trace[j+1][k],n-j));
      }
      const jet=e.kind==="jet";
      return [mix(jet?thrower.pose[wrist]:x,tx,v),
        mix(jet?thrower.pose[wrist+1]:y,ty,v)-4*arc*v*(1-v)-(e.kind==="balloon"?24*(1-v):0)];
    };
    const [px,py]=position(u);
    const lane=mix(depth,endDepth,u);
    let art="";
    if(age<0 && e.kind==="balloon"){
      art=balloonArt(px,py,color,1,u*240);
    }else if(age<0 && e.kind==="splash"){
      // Trace the same parabola with a tapered crest. This keeps the
      // return path legible when small drops cross a busy background.
      const tail=position(Math.max(0,u-.18)),bend=position(Math.max(0,u-.09));
      const path="M"+tail.join(" ")+"Q"+bend.join(" ")+" "+px+" "+py;
      art=`<g fill="none" opacity=".9">
        <path d="${path}" stroke="${color}" stroke-width="27"/>
        <path d="${path}" stroke="#fff6d8" stroke-width="5"/>
        <ellipse cx="${px}" cy="${py}" rx="21" ry="17" fill="${color}" stroke="none"/>
      </g>`;
    }else if(e.kind==="jet" || e.kind==="trail"){
      const start=Math.min(u,Math.max(0,u-(e.kind==="trail"?.56:1)+Math.max(0,age)*2));
      const d=Array.from({length:13},(_,j)=>position(mix(start,u,j/12)).join(" ")).join("L");
      art=`<g opacity="${.89*clamp(1-age*2)}" fill="none">
        <path d="M${d}" stroke="${color}" stroke-width="${trace?29:19}" opacity="${trace?.44:1}"/>
        <path d="M${d}" stroke="${trace?color:"#fff"}" stroke-width="${trace?9:5}"/></g>`;
    }
    if(reflected && age>=0 && age<.44){
      const ring=smooth(age/.44);
      art+=`<ellipse cx="${tx}" cy="${ty}" rx="${12+80*ring}" ry="${7+29*ring}"
        stroke="#fffcdf" stroke-width="${8*(1-ring)}" opacity="${1-ring}"/>`;
    }
    if(e.kind!=="trail" && (age>=0 || e.kind==="powder" || e.kind==="splash")){
      const chalk=e.kind==="powder";
      art+=repeat(count,j=>{
        const theta=rand(j*4)*Math.PI*2;
        const speed=41+rand(j*4+1)*163;
        const life=.65+rand(j*4+2)*1.28;
        const v=clamp(age/life),r=rand(j*4+3);
        // A thrown pinch separates into grains in flight and blooms only
        // on impact, keeping the hand and the point of contact legible.
        const dust=chalk && e.at>e.launch;
        const spread=dust?(age<0?.045+.1*u:.145+v):age<0?u*.17:.12+v;
        const drift=reflected && age>=0?reflected*139*v:0;
        const dx=Math.cos(theta)*speed*spread+drift;
        const dy=(Math.sin(theta)*speed-113)*spread+(chalk?93:274)*v*v-Math.abs(drift)*.55;
        const bloom=dust?smooth(Math.max(0,age)/.27):1;
        const size=(chalk?mix(3+r*10,18+r*33,bloom):5+r*9)*(1-v);
        return `<ellipse cx="${px+dx}" cy="${Math.min(876-lane,py+dy)}" rx="${size}" ry="${size*(chalk?.85:1.54)}" opacity="${(chalk?.48:.94)*(1-v)}" fill="${j%7===0?"#fffde5":color}" stroke="none"/>`;
      });
    }
    // Paint a flying object just behind the closest intervening actor.
    // Explicit overrides keep the same behaviour for staged reveals.
    // A projectile aimed at the front of a shirt must remain in front of
    // its recipient. Otherwise it vanishes behind the actor until impact.
    const mask=!e.layer && lane>0 && bodies.filter(b=>b.active && b.depth<lane &&
      !(e.hit==="shirt" && e.target===b.actor))
      .sort((a,b)=>b.depth-a.depth)[0];
    if(e.layer==="back")back+=art;
    else if(mask)mask.behind+=art;
    else front+=art;
  }
  return {front,back};
}

// Occlude the near cheek between the hairline and the far silhouette.
// Both rigs use the same turn, with different skull radii and ear pivots.
function profileWindow(away,r){
  const hair=r*(-1.4+2.54*away);
  const edge=r*(1.58-.64*away);
  if(hair>=edge)return "M0 0Z";
  const curve=Math.min(r*.15,(edge-hair)*.35);
  return `M${hair} ${-r} Q${hair+curve} 0 ${hair-curve} ${1.22*r}
    H${edge-curve} Q${edge+curve} 0 ${edge-curve} ${-r}Z`;
}

function routineHead(rig,d){
  const {id,member}=rig;
  el(id+"Behind").innerHTML=stageArt(d,d.behind);
  el(id+"Cargo").innerHTML=stageArt(d,d.cargo);
  const side=d.profile<0?-1:1, turn=Math.abs(d.headProfile);
  // Keep one opaque drawing on the head. Dissolving independent eye
  // and hair layers makes the scenery visible through a spinning face.
  const view=d.headRear<-.56?"back":turn>.79?"profile":"front";
  setView(rig,view);
  const away=smooth((.45-d.headRear)/1.01);
  const toward=smooth(d.headRear/.64);
  const dir=d.headProfile<0?-1:1;
  // Project the cheek towards the silhouette, then let the near ear
  // move across it as the head turns away. Keep the skull at full width.
  move(id+"Profile",0,0,0,dir,1);
  el(id+"SideHair").setAttribute("display",away>0?"inline":"none");
  // The hair highlights keep their handedness as the head crosses the back.
  move(id+"SideHair",-13*turn*away,0,2*turn*away,dir,1);
  el(id+"Edge").setAttribute("d",profileWindow(away,170));
  for(const group of ["SideFace","SideDetails"])
    el(id+group).setAttribute("clip-path","url(#"+id+"Window)");
  move(id+"Cheek",away*24,0,0,1-.21*away,1-.09*away);
  move(id+"Temple",away*83-31*toward,0,0,1-.36*away,1);
  const tuck=smooth((away-.69)/.31);
  move(id+"SideEar",172*away-59*toward,7*away,0,1-.33*away-.28*tuck,1-.12*away-.34*tuck);
  move(id+"SideIris",-10+7*dir*d.gaze,10*d.lookY);
  move(id+"Face",d.gaze*13*d.headRear+d.headProfile*79,0,0,1-.47*turn**2,1);
  move(id+"Back",-d.headProfile*13,0,2*d.headProfile);
  for(const s of [-1,1])move(id+"Iris"+s,d.gaze*9-s*3,3+11*d.lookY);
  el(id+"SideEye").setAttribute("transform",el(id+"Eye1").getAttribute("transform"));
  el(id+"SideMouth").innerHTML=el(id+"Jaw").innerHTML;
  if(d.step==="laugh" && d.accent>.3 && line?.speaker!==member.id){
    for(const s of [-1,1])move(id+"Eye"+s,0,0,0,1,0);
    el(id+"Jaw").innerHTML=`<path d="M-91-82q30-48 60-2M31-84q29-46 60 2" fill="none" stroke-width="12"/>
      <g transform="scale(1 ${.83+.17*Math.sin(d.age*2*Math.PI)})">
        <path d="M-44-16Q0-2 44-16Q32 37 0 35Q-32 37-44-16Z" fill="#63243c"/>
        <path d="M-35-10Q0 1 35-10L30 0Q0 11-30 0Z" fill="#fff1da" stroke="none"/>
        <path d="M-19 21Q0 8 19 21Q0 37-19 21" fill="#f88581" stroke="none"/>
      </g>`;
  }
  const shirt=el(id+"Shirt");
  shirt.innerHTML=(d.rear<0?wardrobeBack:wardrobe)(member.design,member.color)+d.marks;
  move(id+"Shirt",0,0,d.cloth*.27,.72+.28*d.project,1);
  const far=el(id+"Arm"+side),near=el(id+"Arm"+(-side));
  if(d.freeTurn && d.rear<-.67)shirt.before(far,near);
  else{
    if(Math.abs(d.profile)>.22)shirt.before(far);else el(id+"Head").before(far);
    if(d.freeTurn)el(id+"Head").before(near);else el(id+"Torso").append(near);
  }
  const leg=d.pose.pivot.profile<0?-1:1;
  el(id+"Leg"+(-leg)).before(el(id+"Leg"+leg));
  move(id+"Shadow",d.pose[0],880-d.depth,0,d.k,d.k);
}

function marketPaving(){
  // A shallow ellipse sets the pattern into the paving beyond the players.
  return `<g transform="translate(960 1640) scale(1 .46)" stroke="#fff3cd" stroke-width="9" opacity=".64">
    <circle r="538" fill="#ba4c58"/><circle r="493" fill="#e1975e"/>
    ${repeat(12,i=>`<g transform="rotate(${i*30})">
      <path d="M0-101Q-197-350 0-474Q197-350 0-101Z" fill="${i%2?"#b94b65":"#278385"}"/>
      <path d="M0-182Q-101-327 0-405Q101-327 0-182Z" fill="none"/>
      <circle cy="-338" r="18" fill="#ffcf64" stroke="none"/>
      <circle cy="-516" r="9" fill="#fff3cd" stroke="none"/>
    </g>`)}
    <circle r="173" fill="#248087"/><circle r="130" fill="#ffb950"/>
    ${repeat(8,i=>`<ellipse transform="rotate(${i*45})" cy="-71" rx="27" ry="50" fill="#d45262"/>`)}
    <circle r="29" fill="#fff0b2"/>
  </g>`;
}
// Extend the stage without stretching the original scenery.
function dressRoutine(shot){
  const room=shot.storytime && !shot.outdoor;
  const location=room?"room":shot.environment;
  const set=el("routineSet");
  if(set.dataset.location===location)return;
  set.dataset.location=location;
  const inside=room || location==="station";
  const night=location==="court" || location==="cafe";
  const sky=room?"#eac39e":inside?"#36516b":night?"#7976af":"#6ed5db";
  const floor=room?"#f9dba9":location==="court"?"#dd8060":"#e7a675";
  set.innerHTML=`<defs>
    <linearGradient id="stageSky" x2="0" y2="1">
      <stop stop-color="${inside?"#5d455b":night?"#29294f":"#358ba9"}"/><stop offset="1" stop-color="${sky}"/>
    </linearGradient>
    <linearGradient id="stageFloor" x2="0" y2="1">
      <stop stop-color="${floor}"/><stop offset="1" stop-color="#ac5660"/>
    </linearGradient>
    <radialGradient id="stagePool" cx=".5" cy=".5" r=".5">
      <stop stop-color="#fff6cc" stop-opacity=".26"/><stop offset=".75" stop-color="#fff0cd" stop-opacity=".07"/>
      <stop offset="1" stop-color="#fff0cd" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g stroke="none">
    <path d="M-550-1750H2470V72H-550Z" fill="url(#stageSky)"/>
    <path d="M-550 72H2470V1080H-550Z" fill="${sky}"/>
    <path d="M-550 678H2470V1090H-550Z" fill="${floor}"/>
    <path d="M-550 1075H2470V3100H-550Z" fill="url(#stageFloor)"/>
    ${inside?`<path d="M0-932H1920M0-184H1920" stroke="#886361" stroke-width="24"/>
      ${repeat(4,i=>`<rect x="${i*525+60}" y="-440" width="225" height="84" rx="38" fill="#ffefc4"/>`)}`:
      placeSymbol("cloud",100,-537,1.7)+placeSymbol("cloud",1210,-782,1.25)+placeSymbol("cloud",860,-203,.65)}
    ${night || location==="market"?`<path d="M-10-483Q960 79 1930-483" stroke="#51344e" stroke-width="9"/>
      ${repeat(14,i=>{
        const q=(i+.5)/14;
        return `<g transform="translate(${1940*q-10} ${-466+1124*q*(1-q)})">
          <circle r="41" fill="#ffde80" opacity=".18"/><circle r="17" fill="#fff1a3" stroke="#6d4148" stroke-width="5"/>
        </g>`;
      })}`:""}
    <g stroke="#773f49" stroke-width="7" opacity=".17">
      ${repeat(6,i=>`<path d="M-300 ${1190+150*i+23*i*i}H2220"/>`)}
      ${repeat(9,i=>`<path d="M${(i-4)*338+960} 1080l${(i-4)*432} 1950"/>`)}
    </g>
    <path d="M0 1100L1184 2430H0Z" opacity=".09" fill="#622b50"/>
    <path d="M1920 1080L790 2300H1920Z" opacity=".14" fill="#ffedc6"/>
    ${location==="market"?marketPaving():""}
  </g>`;
  el("routineLight").innerHTML='<rect x="-48" y="-50" width="2016" height="1210" fill="url(#stagePool)" stroke="none"/>';
}

let performing=false;
function clearRoutine(){
  if(!performing)return;
  performing=false;
  el("routineFar").innerHTML=el("routineNear").innerHTML="";
  el("routineSet").innerHTML=el("routineLight").innerHTML="";
  delete el("routineSet").dataset.location;
  el("caption").style.removeProperty("top");
  if(data.square)el("world").ownerSVGElement.setAttribute("viewBox","0 0 1920 1080");
  for(const {id,member,node} of rigs.values()){
    el(id+"SideHair").setAttribute("display","none");
    for(const group of ["Profile","Cheek","Temple","SideEar","SideHair","SideIris","Back"])
      el(id+group).removeAttribute("transform");
    for(const group of ["SideFace","SideDetails"])el(id+group).removeAttribute("clip-path");
    el(id+"Behind").innerHTML=el(id+"Cargo").innerHTML="";
    node.dataset.view="";
    setView(rigs.get(member.id),"front");
    el(id+"Head").before(el(id+"Arm-1"),el(id+"Arm1"));
    el(id+"Leg1").before(el(id+"Leg-1"));
    el("cast").append(node);
  }
}

function drawRoutine(shot){
  performing=true;
  dressRoutine(shot);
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
    d.pose.pivot=d.freeTurn && !fall?
      {profile:Math.sin(d.hipTurn),rear:Math.cos(d.hipTurn),gaze:d.gaze}:
      {profile:d.profile,rear:d.rear,gaze:d.gaze};
    for(const hand of d.fingers){
      hand.reverse=d.rear<0;
      hand.width=d.freeTurn?1-.46*d.profile**2:1;
    }
  }
  const fx=routineEffects(plan,shot.emissions,clock.beat,sample,reduced,shot.carried);
  const reaction=plan.effects.reduce((last,e,i)=>e.at<=clock.beat && (last<0 || e.at>plan.effects[last].at)?i:last,-1);
  const hit=shot.impacts.findLast(h=>h.at<=t);
  const gag=sample.find(d=>d.step==="impact" || d.step==="laugh");
  const crowdCue=gag?{at:shot.start+gag.move.seconds,x:gag.pose[0]}:reaction>=0?
    {at:shot.start+plan.effects[reaction].seconds,x:shot.emissions[reaction].tx}:hit;
  crowd({...shot.crowd,count:shot.crowd.count-shot.extras.length},crowdCue);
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
  // Subdue the set behind a reaction without tinting the performer.
  const focus=clock.cue?.shot==="reaction"?'<path d="M-550-1750H2470V3100H-550Z" fill="#56405b" opacity=".26" stroke="none"/>':"";
  const floor=focus+soleShadows(sample)+fx.back;
  el("routineFar").innerHTML=shot.storytime?"":floor;
  if(shot.storytime){
    const stage=el("storytime");
    const set=shot.environment+"-"+shot.storytime.set+"-"+shot.outdoor;
    if(stage.dataset.set!==set || !el("storyCast")){
      stage.dataset.set=set;
      stage.innerHTML=`<defs><clipPath id="shirt32"><path d="M100 400H1600V998Q783 1050 100 998Z"/></clipPath></defs>
        ${shot.outdoor?scenery(shot.environment):storyWideRoom(shot.storytime.set)}
        <use href="#crowd"/><use href="#routineLight"/><use href="#passing"/><use href="#cast"/><use href="#foreground"/><g id="storyBack"/><g id="storyCast" stroke="#302036" stroke-width="10"/>`;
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
  const tall=data.vertical && data.settings.portrait==="fill";
  const split=data.vertical && !tall;
  if(tall)el("caption").style.top=(data.safe.b-104)+"px";
  if(data.square)el("world").ownerSVGElement.setAttribute("viewBox","0 0 1080 1080");
  const width=data.vertical || data.square?1080:1920, height=tall?1920:split?1056:1080;
  const view=c=>routineCamera(c,sample,width,height,!split && shot.lines.some(l=>l.caption),
    split && !reduced,split?undefined:data.safe);
  const camera=view(clock);
  // Use both framings of the SAME live pose. Never interpolate a recorded
  // frame, retime the action, or soften a deliberate whip or close insert.
  const cue=clock.cue;
  if(shot.motionFlow && cue && !reduced){
    const i=plan.camera.indexOf(cue), before=plan.camera[i-1];
    const canGlide=c=>c && !c.shake && !c.time && ["wide","two-shot","track"].includes(c.shot);
    const gap=(plan.camera[i+1]?.seconds??(shot.end-shot.start))-cue.seconds;
    const span=Math.min(shot.motionFlow==="smooth"?.46:.22,gap*.34);
    const elapsed=audioTime-shot.start-cue.seconds;
    const shared=before && (before.actor===cue.actor || before.shot==="wide" || cue.shot==="wide");
    if(shared && canGlide(before) && canGlide(cue) && span>=.14 && elapsed<span){
      const from=view({...clock,cue:before});
      const q=smooth(elapsed/span);
      for(const k of ["x","y","z"])camera[k]=mix(from[k],camera[k],q);
    }
  }
  move("camera",camera.x,camera.y,0,camera.z);
}
