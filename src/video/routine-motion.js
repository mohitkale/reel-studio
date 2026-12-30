// Shared by the solver, editor and the offline SVG player. All input is immutable.
// The 29 stage-space channels match travelPose and ragdoll. +1 is the performer's
// left in a front view. Neither a cut nor a viewport mirror changes that identity.
/** @param {import("./routine-plan").RoutinePlan} plan */
function routineClock(plan, seconds, quiet=false) {
  const i=Math.max(0,plan.anchors.findLastIndex(m=>m.seconds<=seconds));
  const a=plan.anchors[i], b=plan.anchors[i+1];
  const rate=b?(b.at-a.at)/(b.seconds-a.seconds):plan.bpm/60;
  const audio=Math.max(0,Math.min(plan.total,a.at+(seconds-a.seconds)*rate));
  const cue=plan.camera.findLast(c=>c.at<=audio);
  let beat=audio;
  if(!quiet && cue?.time && audio<cue.rejoin){
    const width=cue.rejoin-cue.at,u=(audio-cue.at)/width;
    // Integral of a speed curve. Endpoints are locked to the original audio.
    const v=cue.time==="pause"?Math.max(0,(u-.22)/.78):
      cue.time==="slow"?u*(.32+.68*u):u-Math.sin(u*2*Math.PI)*.78/(2*Math.PI);
    beat=cue.at+v*width;
  }
  return {audio,beat,cue:quiet?undefined:cue,seconds:seconds+(beat-audio)/rate};
}

/** @param {import("./routine-plan").RoutinePlan} plan */
function dancePose(plan,beat,quiet,chainJoint,reachHand,socket) {
  const unit=n=>Math.max(0,Math.min(1,n));
  const smooth=n=>unit(n)**2*(3-2*unit(n));
  const lerp=(x,y,u)=>x+(y-x)*u;
  const pi=Math.PI;
  const sample=plan.roles.map((role,index)=>{
    const local=Math.max(0,beat-role.delay);
    const m=Math.max(0,plan.moves.findLastIndex(v=>v.at<=local));
    const move=plan.moves[m], part=move.parts[index];
    const {step,feet,follower}=part;
    const age=Math.min(move.beats,local-move.at), p=age/move.beats;
    const stride=feet.length>Math.ceil(move.beats)?p*feet.length:age;
    const n=Math.min(Math.floor(stride),feet.length-1), foot=feet[n];
    const u=unit((stride-n)/(stride===age?Math.min(1,move.beats-n):1));
    const direction=role.mirror?-1:1;
    const face=part.face;
    const hand=part.hand??face;
    const active=beat>=role.delay;
    const envelope=smooth(age/.56)*smooth((move.beats-age)/.56);
    const accent=quiet?.7:envelope;
    const pulse=quiet?0:Math.sin(2*pi*local);
    const sway=quiet?0:Math.sin(pi*local)*direction;
    const dance=["basic","side","open-break","approach","cross-body","spin","double-turn","underarm"].includes(step);
    const during=name=>step===name?accent:0;
    const turn=["spin","double-turn","underarm"].includes(step);
    const rot=turn && !quiet ? smooth((p-.09)/.82)*pi*(step==="double-turn"?4:2)*direction : 0;
    const rear=Math.cos(rot), profile=Math.sin(rot);
    const project=1-.64*profile**2;
    const dip=step==="dip"?(quiet?.55:smooth(p*1.6)*(1-smooth((p-.78)/.22))):0;
    const supported=dip*(plan.paired && index===0?.47:1);
    const kneel=during("kneel");
    const lunge=during("slide");
    const recoil=during("impact")*(quiet?.4:1-smooth((p-.42)/.58));
    const dodge=during("dodge");
    const gather=during("anticipate");
    const settle=during("recover");
    const laughing=during("laugh");
    const flourish=step==="finish"?(quiet?1:smooth(p*2)):0;
    const weight=quiet?0:turn?-foot.swing*envelope:(foot.swing || feet[n-1]?.swing || 0)*(foot.swing?2*smooth((u-.18)/.55)-1:1)*envelope;
    const swing=quiet?+(u>=.5):smooth((u-.14)/.72);
    const air=quiet?0:Math.sin(pi*swing)**2;
    const crossing=step==="cross-body" && !quiet;
    const gaze=crossing?face*(1-2*smooth((p-.29)/.42)):face;
    const depth=role.depth+(crossing && !follower?155*Math.sin(p*pi)**2:0);
    const k=role.scale, ground=880-depth;
    const swingFoot=foot.swing;
    const ankles=[-1,1].map(s=>{
      const loose=s===swingFoot;
      const mark=s>0?foot.left:foot.right;
      const x=loose?lerp(foot.start,mark,swing):mark;
      const lift=loose?air*foot.lift:0;
      const roll=loose?air*(25-48*swing)*face:0;
      return {x,y:ground-k*(32+lift),roll};
    });
    let hipShift=weight*14, lean=0, drop=0, spread=0, nod=0;
    if(dance){
      switch(plan.style){
        case "bachata": {
          const tap=n%4===3?Math.sin(pi*u)**2:0;
          hipShift+=direction*(n%8<4?1:-1)*tap*28; lean=-sway*8; drop=8+7*pulse; nod=4*sway; break;
        }
        case "bollywood":
          hipShift+=sway*15; lean=-10*sway; drop=14+9*pulse; nod=-9*sway; spread=12*pulse; break;
        case "bhangra":
          lean=6*sway; drop=18*(1+pulse); nod=9*pulse; spread=14*sway; break;
        case "hip-hop":
          lean=face*(11+7*pulse); drop=36+23*pulse; nod=-10*pulse; hipShift-=sway*12; break;
        case "freestyle":
          lean=12*Math.sin(local*pi*.75); drop=17+12*sway; nod=7*pulse; spread=10*sway; break;
        default:
          hipShift+=sway*7; lean=-5*sway-9*face*during("open-break"); drop=8+5*pulse; nod=3*weight/14;
      }
    }
    // In a change of hands both dancers close the gap before the far arm reaches.
    const close=move.hold==="change" && index<2?accent*smooth((p-.22)/.22):0;
    const brace=move.hold==="support" && index<2?accent:0;
    hipShift=hipShift*accent+face*(dodge*29-lunge*17-12*recoil+close*24+brace*(26+(index===0?14*dip:0)));
    lean=lean*accent+face*((follower?-1:1)*supported*51+close*9+gather*17-28*dodge+21*lunge+13*kneel-29*recoil+10*settle+12*plotLaugh());
    function plotLaugh(){return laughing*(.65+.35*pulse);}
    drop=drop*accent+95*kneel+61*dodge+54*lunge+33*gather+29*dip+22*recoil+11*plotLaugh();
    const x=(ankles[0].x+ankles[1].x)/2+k*hipShift;
    const pelvis=31*project;
    const shoulder=76*(role.build??1)*project*(1-(index===0?.36:0)*close);
    // Solve hip height against both ankle circles, before bending either knee.
    let y=ground-(224-drop)*k;
    ankles.forEach((a,i)=>{
      const dx=a.x-x-(i?1:-1)*pelvis*k;
      y=Math.max(y,a.y-Math.sqrt(Math.max(0,(195*k)**2-dx**2)));
    });
    const rad=lean*pi/180;
    const headX=x+k*(258*Math.sin(rad)+8*profile+spread*accent);
    const headY=y-k*261*Math.cos(rad);
    const pose=[x,y,0,lean,headX,headY,lean*.55+nod*accent+5*plotLaugh()];
    for(const s of [-1,1]){
      const ankle=ankles[s<0?0:1];
      const bend=lerp(.15,1,unit((drop+Math.max(0,ground-32*k-ankle.y)/k)/65));
      const knee=chainJoint(x+s*pelvis*k,y,ankle.x,ankle.y,98*k,face*bend);
      pose.push(x,y,x+s*124*k,y+36*k,0,...knee,ankle.x,ankle.y,ankle.roll);
    }
    pose.push(pelvis,shoulder);
    const fingers=[];
    for(const side of [-1,1]){
      const front=side===hand;
      let dx=side*33,dy=147;
      if(dance){
        const wave=side*sway;
        switch(plan.style){
          case "bachata": dx=side*(34+wave*31);dy=side===direction?98+20*pulse:-51+30*wave;break;
          case "bollywood": dx=side*(91+31*wave);dy=side===direction?-112+24*pulse:56-42*wave;break;
          case "bhangra": dx=side*(83+33*wave);dy=-108-26*pulse;break;
          case "hip-hop": dx=side*(17+98*wave);dy=42+60*pulse;break;
          case "freestyle": dx=side*(86+42*Math.sin(1.5*pi*local));dy=-38+83*wave;break;
          default: dx=side*(73+23*wave);dy=24+46*wave;
        }
      }
      if(turn){dx=side*(51+24*rear);dy=front?-118:24;}
      if(step==="throw" || step==="offer" || step==="umbrella" || step==="block"){
        dx=front?(step==="umbrella"?91:141)*side:side*50;
        dy=front?(step==="umbrella"?-50:step==="offer"?11:step==="throw"?-20-56*pulse:-71):80;
      }
      if(step==="impact" || step==="dodge" || step==="slide"){dx=side*118;dy=front?-87:42;}
      if(step==="anticipate" || step==="recover" || step==="laugh"){dx=side*(step==="laugh"?-20:50);dy=59+24*pulse;}
      if(step==="dip" || step==="cheer" || flourish){dx=side*97;dy=side===direction?-114:-68+23*pulse;}
      if(kneel){dx=side*103;dy=49;}
      const [sx,sy]=socket(pose,side,k,1);
      const amount=flourish || accent;
      const wx=sx+k*lerp(side*33,dx,amount),wy=sy+k*lerp(147,dy,amount);
      const angle=Math.atan2(sx-wx,wy-sy)*180/pi+side*12*pulse*amount;
      reachHand(pose,side,k,1,wx,wy,angle);
      // Resting arms project out from the seams. Lifted elbows fold under
      // the wrists. Interpolate the bend through depth between the two.
      const j=side<0?7:17;
      const bend=side*lerp(.62,-1,smooth((119-dy)/115)*amount);
      pose.splice(j,2,...chainJoint(sx,sy,pose[j+2],pose[j+3],83*k,bend));
      const grasp=front?during("umbrella"):0;
      fingers.push({fan:.16+amount*(.45+.21*side*sway),hold:grasp,thumb:grasp,curl:[grasp,grasp,grasp,grasp]});
    }
    return {actor:role.actor,pose,k,face,gaze,hand,fingers,depth,active,move,step,age,index:m,
      rear,profile,project,weight,foot:swingFoot,cloth:quiet?0:accent*(7*sway+6*profile+9*lunge),
      dip,umbrella:during("umbrella"),spin:quiet?0:age*135,flourish,grip:0,contact:0};
  });
  // Give crossing performers a separate lane. Only move the upstage
  // silhouette and shadow, leaving the downstage pair's marks untouched.
  for(let i=plan.paired?2:1;i<sample.length;i++){
    const a=sample[i];
    let lane=a.depth;
    for(const b of sample.slice(0,i)){
      const gap=Math.abs(a.pose[0]-b.pose[0])/(a.k+b.k);
      if(!b.active || gap>=154)continue;
      lane=Math.max(lane,lerp(a.depth,b.depth+143,smooth((154-gap)/72)));
    }
    const rise=Math.min(258,lane)-a.depth;
    a.depth+=rise;
    for(const j of [1,5,8,10,13,15,18,20,23,25])a.pose[j]-=rise;
  }
  if(plan.paired){
    const [a,b]=sample, {hold,beats,step}=a.move;
    if(hold!=="free"){
      const side=Math.sign(b.pose[0]-a.pose[0])||1;
      const u=a.age/beats;
      const carries=m=>m && m.hold!=="free" && m.hold!=="change" &&
        m.step!=="cross-body" && step!=="cross-body" && hold!=="change";
      const reach=(carries(plan.moves[a.index-1])?1:smooth(a.age/.52))*
        (carries(plan.moves[a.index+1])?1:smooth((beats-a.age)/.52))*
        (step==="cross-body"?1-smooth((.32-Math.abs(u-.5))/.16):1);
      const lift=step==="underarm" && !quiet?Math.sin(pi*u)**2:0;
      const change=hold==="change"?smooth((u-.41)/.18):0;
      const join=(s,other,amount,level)=>{
        const A=socket(a.pose,s,a.k,1),B=socket(b.pose,other,b.k,1);
        const distance=Math.hypot(A[0]-B[0],A[1]-B[1]);
        const room=165*(a.k+b.k);
        // Join within the intersection of reach circles. Fade out before the
        // circles separate, including when the partners pass each other.
        const strength=reach*amount*smooth((room-distance)/35);
        if(!strength)return;
        const f=a.k/(a.k+b.k);
        const x=lerp(A[0],B[0],f),y=lerp(A[1],B[1],f);
        const reachY=(joint,k)=>Math.sqrt(Math.max(0,(165*k)**2-(x-joint[0])**2));
        const dyA=reachY(A,a.k),dyB=reachY(B,b.k);
        const target=Math.min(A[1]+dyA,B[1]+dyB,Math.max(A[1]-dyA,B[1]-dyB,y+level));
        for(const [body,socketSide,sign] of [[a,s,side],[b,other,-side]]){
          const angle=Math.atan2(-sign*65,target-body.pose[1]+105*body.k)*180/pi;
          reachHand(body.pose,socketSide,body.k,1,x,target,angle,strength);
          const fingers=body.fingers[socketSide>0?1:0];
          fingers.hold=strength;fingers.thumb=strength;
          fingers.curl=[.45,.58,.67,.75].map(v=>v*strength);
          body.grip=Math.max(strength,body.grip);body.contact=socketSide;
        }
      };
      const identity=a.move.parts[0].hand??side;
      const other=a.move.parts[1].hand??-side;
      const level=hold==="support"?-12:32-158*lift;
      join(identity,other,1-change,level);
      if(change)join(-identity,other,change,level);
      if(hold==="closed" || hold==="support"){
        // Counterbalance with the outside arm. The lead's inside hand
        // transfers from the joined wrist to the follower's back in a dip.
        const support=hold==="support";
        for(const [body,s] of [[a,-identity],[b,-other]]){
          const x=body.pose[0]+s*body.k*(support?137:76);
          reachHand(body.pose,s,body.k,1,x,body.pose[1]-(support?182:34)*body.k,s*53,reach);
        }
        if(support && b.dip && identity===side){
          const angle=b.pose[3]*pi/180;
          const x=b.pose[0]+b.k*(59*Math.sin(angle)-side*56*Math.cos(angle));
          const y=b.pose[1]-b.k*(59*Math.cos(angle)+side*56*Math.sin(angle));
          const [sx,sy]=socket(a.pose,identity,a.k,1);
          const weight=reach*smooth(b.dip)*smooth((166*a.k-Math.hypot(x-sx,y-sy))/22);
          reachHand(a.pose,identity,a.k,1,x,y,side*-64,weight);
          const fingers=a.fingers[identity>0?1:0];
          fingers.curl=fingers.curl.map(v=>lerp(v,.14,weight));
          fingers.fan=lerp(fingers.fan,.65,weight);
          fingers.hold=lerp(fingers.hold,.25,weight);
        }
      }
    }
  }
  return sample;
}

if(typeof module!=="undefined") module.exports={dancePose,routineClock};
