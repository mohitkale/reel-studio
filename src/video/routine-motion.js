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
  const whip=cue?.shot==="whip"?plan.camera.indexOf(cue):-1;
  const previous=whip>=0?plan.camera[whip-1]:undefined;
  const next=whip>=0?plan.camera[whip+1]:undefined;
  return {audio,beat,cue:quiet?undefined:cue,previous,next,paired:plan.paired,seconds:seconds+(beat-audio)/rate};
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
    // A flight can start before the next move. Time the shoulder and
    // wrist against release, including the windup during a preceding rest.
    const throws=!quiet && (step==="throw" || step==="rest" || step==="anticipate") && move.hold==="free";
    const cue=throws?plan.effects.find(e=>e.from===role.actor &&
      (e.kind==="balloon" || e.kind==="jet") && e.launch<e.at &&
      beat>=e.launch-1.25 && beat<(e.kind==="jet"?e.at:e.launch)+.82):undefined;
    const hand=cue?.hand?(cue.hand==="left"?1:-1):part.hand??face;
    const release=cue?beat-cue.launch:0;
    const after=cue?.kind==="jet"?beat-cue.at:release;
    const wind=cue?smooth((release+1.25)/.63)*(1-smooth((release+.62)/.56)):0;
    const extend=cue?smooth((release+.62)/.62)*(1-smooth((after-.08)/.74)):0;
    // The shoulder starts the throw. Keep the wrist cocked briefly
    // before extending, then let it drop through the follow-through.
    const snap=cue?smooth((release+.48)/.48)*(1-smooth((after-.13)/.67)):0;
    const follow=cue?smooth(after/.32)*(1-smooth((after-.32)/.5)):0;
    const casting=unit(wind+extend+.45*follow);
    const active=beat>=role.delay;
    // Give adjacent gestures a shared passing pose. Resolve this before
    // IK so hands, flying props and the illustrated actors stay in sync.
    const entering=p<.5;
    const neighbor=plan.moves[m+(entering?-1:1)]?.parts[index];
    const connected=!quiet && neighbor && ![step,neighbor.step].some(s=>["rest","fall","finish"].includes(s));
    const transition=Math.min(move.beats/2,connected?.92:.56);
    const envelope=smooth(Math.min(age,move.beats-age)/transition);
    const carry=connected?1-envelope:0;
    const accent=quiet?.7:envelope;
    const pulse=quiet?0:Math.sin(2*pi*local);
    const sway=quiet?0:Math.sin(pi*local)*direction;
    const dance=["basic","side","open-break","approach","cross-body","spin","double-turn","underarm"].includes(step);
    const during=name=>step===name?accent:0;
    const turn=["spin","double-turn","underarm"].includes(step);
    const turning=turn && !quiet;
    const freeTurn=turning && move.hold==="free";
    // Ramp angular speed in and out, maintaining momentum between spins.
    // The hips initiate, the shoulders follow and the wrists arrive last.
    const phase=unit((p-.065)/.87),ramp=.19;
    const end=Math.min(phase,1-phase);
    const travelPhase=(end<ramp?end*end/(2*ramp):end-ramp/2)/(1-ramp);
    const speed=turning?smooth(end/ramp):0;
    const turns=step==="double-turn"?2:1;
    const windup=turning?Math.sin(pi*unit(p/.18))**2:0;
    const brake=turning?Math.sin(pi*unit((p-.82)/.18))**2:0;
    const rot=turning?direction*(2*pi*turns*(phase<.5?travelPhase:1-travelPhase)-.2*windup+.14*brake):0;
    const twist=direction*speed*Math.min(.38,turns*plan.bpm/(move.beats*140));
    const hipTurn=rot+twist*.68,armTurn=rot-twist;
    const rear=Math.cos(rot),profile=Math.sin(rot);
    // Spot each revolution, holding the gaze through the windup and
    // bringing it round ahead of the chest for the landing.
    const headTurn=rot-.41*Math.sin(rot)+twist*.24;
    const project=1-.64*profile**2;
    const dip=step==="dip"?(quiet?.55:smooth(p*1.6)*(1-smooth((p-.78)/.22))):0;
    const supported=dip*(plan.paired && index===0?.47:1);
    // Set the front shoe, tuck the trailing leg, then lower onto the
    // rear knee. Reverse that order on the rise.
    const kneePhase=step!=="kneel"?0:quiet?1:Math.min(p,1-p)*2;
    const kneel=smooth((kneePhase-.23)/.46);
    const lunge=during("slide");
    const recoil=during("impact")*(quiet?.4:1-smooth((p-.42)/.58));
    const dodge=during("dodge");
    const gather=during("anticipate");
    let deflect=0;
    if(step==="umbrella" && !quiet && plan.quality!=="off"){
      for(const e of plan.effects){
        if(e.target!==role.actor || e.hit!=="umbrella")continue;
        const delta=beat-e.at;
        if(delta<-.8 || delta>1)continue;
        const source=plan.roles.find(r=>r.actor===e.from);
        const side=Math.sign((source?.x??part.x)-part.x)||hand;
        // Lean toward the approaching balloon, compress on contact and spring back.
        deflect+=side*(delta<0?smooth(1+delta/.8):Math.cos(delta*pi*2)*(1-smooth(delta)));
      }
    }
    deflect=Math.max(-1,Math.min(1,deflect));
    const settle=during("recover");
    const laughing=during("laugh");
    const flourish=step==="finish"?(quiet?1:smooth(p*2)):0;
    const pivot=turning && part.x===part.to;
    const weight=quiet?0:pivot?-foot.swing*envelope:(foot.swing || feet[n-1]?.swing || 0)*(foot.swing?2*smooth((u-.18)/.55)-1:1)*envelope;
    const swing=quiet?+(u>=.5):smooth((u-.14)/.72);
    const air=quiet?0:Math.sin(pi*swing)**2;
    const crossing=step==="cross-body" && !quiet;
    const gaze=crossing?face*(1-2*smooth((p-.29)/.42)):face;
    const k=role.scale;
    const gliding=step==="slide" && part.x!==part.to;
    const travel=Math.sign(part.to-part.x);
    const glide=quiet?+(p>=.5):smooth((p-.06)/.86);
    const swingFoot=foot.swing;
    const pivotWidth=52-20*speed;
    const ankles=[-1,1].map(s=>{
      if(pivot && freeTurn && s===swingFoot){
        // The supporting ankle is fixed. Sweep the free foot around it
        // in depth, rising on the toe before setting the heel back down.
        const reach=pivotWidth+52;
        const lane=s*34*k*Math.sin(hipTurn);
        const x=part.x+s*k*(reach*Math.cos(hipTurn)-52);
        const lift=12*speed+23*Math.sin(hipTurn)**2;
        return {x,y:880-role.depth-lane-(32+lift)*k,roll:s*(15*speed+9*Math.sin(hipTurn)),lift,lane};
      }
      if(gliding){
        // Push off with the trailing foot, coast, and gather the feet
        // under the hips. Keep the soles on the floor for the whole slide.
        const length=Math.abs(part.to-part.x);
        const lag=Math.min(72*k,length*.32)*Math.sin(pi*glide)**2;
        const advance=Math.max(0,Math.min(length,length*glide+(s===travel?.44:-1)*lag));
        return {x:part.x+s*52*k+travel*advance,y:880-role.depth-32*k,roll:0,lift:0,lane:0};
      }
      const loose=s===swingFoot;
      const mark=s>0?foot.left:foot.right;
      const front=s===face;
      const stepOut=smooth((kneePhase-(front?0:.2))/.23);
      const reach=front?81:44;
      const x=(loose?lerp(foot.start,mark,swing):mark)+s*reach*stepOut*k;
      const lift=(loose?air*foot.lift:0)+18*Math.sin(stepOut*pi)**2;
      const roll=loose?air*(25-48*swing)*face:0;
      const landing=(s>0?foot.leftLane:foot.rightLane)??0;
      // Put the follower downstage so a hat cannot hide the lead's eyes.
      // Apply the offset to each landing, never to an already planted foot.
      const laneScale=crossing?(follower?-.5:1):step==="basic" && !quiet?1:0;
      const lane=(loose?lerp(foot.lane??0,landing,swing):landing)*laneScale;
      return {x,y:880-role.depth-lane-k*(32+lift),roll,lane,lift};
    });
    const depth=role.depth+(pivot && freeTurn?0:(ankles[0].lane+ankles[1].lane)/2);
    const ground=880-depth;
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
    const arch=move.step==="underarm" && move.hold!=="free" && index<2 && !quiet?
      smooth((p-.09)/.25)*smooth((.91-p)/.26):0;
    const close=move.hold==="change" && index<2?accent*smooth((p-.22)/.22):0;
    const pass=crossing && follower?Math.sin(pi*p)**4:0;
    const brace=move.hold==="support" && index<2?accent:0;
    hipShift=hipShift*accent+face*(dodge*29-lunge*17-12*recoil+close*24+brace*(26+(index===0?14*dip:0)));
    lean=lean*accent+face*((follower?-1:1)*supported*51+close*5+gather*17-28*dodge+13*kneel-29*recoil+10*settle+12*plotLaugh());
    lean+=(gliding?travel:face)*lunge*(21-30*smooth((p-.6)/.28));
    lean+=hand*(14*extend-10*wind+4*follow);
    // Bring the supporting shoulder in towards the pivot and soften the
    // follower's knees. Keep the planted ankle fixed throughout the turn.
    hipShift+=hand*(12*extend-17*wind)+face*arch*(follower?8:17);
    lean+=face*arch*(follower?-4:3);
    function plotLaugh(){return laughing*(.65+.35*pulse);}
    const breath=quiet?0:Math.sin(pi*local);
    // Keep weight moving through long held poses, with an extra duck
    // on the downstage pass and a small recoil when the canopy is hit.
    drop=drop*accent+(follower?30*arch:0)+44*pass+95*kneel+(61+9*breath)*dodge+(54+8*breath)*lunge+
      (7*breath+13*Math.abs(deflect))*during("umbrella")+33*gather+29*dip+22*recoil+11*plotLaugh();
    if(carry){
      const steps=[step,neighbor.step];
      const low=steps.includes("slide") || steps.includes("dodge");
      drop+=carry*(low?42:12);
      if(steps.includes("dodge"))lean-=carry*face*(steps.includes("slide")?18:6);
    }
    if(turning){
      drop+=26*windup+19*brake-6*speed;
      lean+=direction*(7*windup-5*brake)+3*speed*Math.sin(hipTurn);
      nod+=direction*(4*brake-6*windup)-4*speed*Math.sin(rot);
      if(freeTurn)hipShift*=1-.8*speed;
    }
    const x=(ankles[0].x+ankles[1].x)/2+k*(hipShift-face*18.5*kneel);
    // Signed socket projections let the arms exchange sides behind the
    // body. A held turn keeps the partner-facing socket within reach.
    const pelvis=31*(pivot && freeTurn?Math.cos(hipTurn):project);
    const shoulder=76*(role.build??1)*(freeTurn?rear:project)*(1-(index===0?.36:0)*close);
    // Solve hip height against both ankle circles, before bending either knee.
    let y=ground-(224-drop)*k;
    ankles.forEach((a,i)=>{
      const dx=a.x-x-(i?1:-1)*pelvis*k;
      y=Math.max(y,a.y-Math.sqrt(Math.max(0,(195*k)**2-dx**2)));
    });
    const rad=lean*pi/180;
    const headX=x+k*(258*Math.sin(rad)+8*profile+spread*accent-face*(36*close+22*kneel));
    const headY=y-k*261*Math.cos(rad);
    const pose=[x,y,0,lean,headX,headY,lean*.55+nod*accent+5*plotLaugh()];
    for(const s of [-1,1]){
      const ankle=ankles[s<0?0:1];
      const bend=lerp(.15,1,unit((drop+Math.max(0,ground-32*k-ankle.y)/k)/65));
      const kneeYaw=freeTurn?lerp(face,Math.sin(hipTurn),speed):gaze;
      const knee=chainJoint(x+s*pelvis*k,y,ankle.x,ankle.y,98*k,kneeYaw*bend);
      pose.push(x,y,x+s*124*k,y+36*k,0,...knee,ankle.x,ankle.y,ankle.roll);
    }
    pose.push(pelvis,shoulder);
    const fingers=[];
    // Match the two endpoints of a cut in choreography, even when
    // the next move changes hand, facing or style of gesture.
    function passingArm(part,side){
      const front=side===(part.hand??part.face);
      switch(part.step){
        case "slide": case "dodge": case "impact":
          return [side*109,front?-69:52];
        case "offer":return [side*(front?139:48),front?11:78];
        case "throw": case "block": case "umbrella":
          return [side*(front?96:51),front?-34:76];
        case "spin": case "underarm": case "double-turn":
          return [side*93,front?-47:29];
        case "laugh": case "recover": case "anticipate": case "kneel":
          return [side*35,78];
        default:return [side*78,24];
      }
    }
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
      if(turn){
        // Open to gather momentum, draw in over the supporting foot
        // and unfold on the exit. The forearm follows a smaller ellipse.
        const gather=speed*(.7+.3*Math.cos(rot));
        const radius=104+19*windup-39*gather+15*brake;
        dx=freeTurn?side*radius*Math.cos(armTurn)+51*Math.sin(armTurn):
          side*(76+24*rear+14*windup+10*brake);
        dy=front?-84+39*gather+18*Math.sin(armTurn)*side:
          32+31*speed-23*Math.sin(armTurn)*side;
      }
      if(step==="throw" || step==="offer" || step==="umbrella" || step==="block"){
        dx=front?(step==="umbrella"?80+hand*deflect*21:141)*side:side*50;
        dy=front?(step==="umbrella"?-88:step==="offer"?11:step==="throw"?-20-56*pulse:-71):80;
      }
      if(step==="impact" || step==="dodge" || step==="slide"){dx=side*(118+11*breath);dy=front?-87+15*breath:42-19*breath;}
      if(step==="anticipate" || step==="recover" || step==="laugh"){dx=side*(step==="laugh"?-20:50);dy=59+24*pulse;}
      if(step==="dip" || step==="cheer" || flourish){dx=side*97;dy=side===direction?-114:-68+23*pulse;}
      if(kneel){
        dx=lerp(dx,side*(front?108:45),kneel);
        dy=lerp(dy,front?43:106,kneel);
      }
      const [sx,sy]=socket(pose,side,k,1);
      const amount=flourish || accent;
      dx=lerp(side*33,dx,amount);
      dy=lerp(147,dy,amount);
      if(carry){
        const a=passingArm(part,side),b=passingArm(neighbor,side);
        dx+=carry*((a[0]+b[0])/2-side*33);
        dy+=carry*((a[1]+b[1])/2-147);
      }
      if(casting){
        dx=lerp(dx,side*(front?34+122*snap+17*follow:67+47*extend),casting);
        dy=lerp(dy,front?-108*wind-45*snap+67*follow:41+35*extend,casting);
      }
      const wx=sx+k*dx,wy=sy+k*dy;
      const drag=front?side*(23*wind-14*follow):0;
      const swingAngle=Math.atan2(-dx,dy)*180/pi+side*12*pulse*(amount+carry)+drag;
      const angle=lerp(swingAngle,side*(68+6*pulse),during("laugh"));
      reachHand(pose,side,k,1,wx,wy,angle);
      const grasp=front?Math.max(during("umbrella"),cue?.kind==="balloon"?
        smooth((release+1.25)/.58)*(1-smooth((release+.19)/.19)):0):0;
      fingers.push({fan:.16+(amount+carry)*(.45+.21*side*sway)-.12*speed,hold:grasp,thumb:grasp,curl:[grasp,grasp,grasp,grasp]});
    }
    return {actor:role.actor,pose,k,face,gaze,hand,fingers,depth,active,move,step,age,index:m,
      headProfile:Math.sin(headTurn),headRear:Math.cos(headTurn),kneel,accent,
      lifts:ankles.map(a=>a.lift),
      followX:lerp(part.x,part.to,gliding?glide:lerp(p,smooth(p),.35)),floor:880-role.depth,
      lookY:0,gliding,
      rear,profile,project,weight,foot:swingFoot,freeTurn,hipTurn,speed,cloth:quiet?0:accent*(
        7*Math.sin(pi*local-.42)*direction+11*Math.sin(armTurn-.48)*speed+9*lunge),
      dip,umbrella:step==="umbrella" && quiet?1:during("umbrella"),
      tilt:13*deflect,spin:quiet?0:age*135,flourish,grip:0,contact:0};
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
  // Engage a partner at their actual eye height. Spectators follow
  // the lead. Look to the offered hand as the receiving knee comes down.
  for(const [i,body] of sample.entries()){
    const giver=body.kneel?sample.find(b=>b.active && b.step==="offer"):undefined;
    const other=giver??(i===0?sample[1]:sample[0]);
    if(!other?.active || quiet)continue;
    const eyes=other.pose[5];
    const hand=other.pose[other.hand>0?20:10];
    const angle=Math.atan2(lerp(eyes,hand,body.kneel)-body.pose[5],
      Math.max(95,Math.abs(other.pose[4]-body.pose[4])));
    body.lookY=Math.max(-1,Math.min(1,angle*1.7));
    body.pose[6]+=body.lookY*body.gaze*5;
  }
  // Finish positioning wrists before solving elbows. The crossing wrist
  // turns palm-up through neutral instead of switching direction mid-reach.
  function guide(body,s,x,y,angle,amount,transfer=false){
    if(amount<=0)return;
    const wrist=body.pose[s<0?11:21];
    const turn=transfer?angle:angle-360*Math.round((angle-wrist)/360);
    reachHand(body.pose,s,body.k,1,x,y,turn,amount);
  }
  // Meet the offered palm with the receiving hand. The shared point
  // must be inside both reach circles, including for a much shorter actor.
  for(const giver of sample){
    if(!giver.active || giver.step!=="offer")continue;
    const id=plan.effects.find(e=>e.from===giver.actor && e.target &&
      e.at>=giver.move.at && e.at<giver.move.at+giver.move.beats)?.target;
    const guest=sample.find(b=>b.active && b.kneel && (!id || b.actor===id));
    if(!guest || giver.move.hold!=="free")continue;
    const first=socket(giver.pose,giver.hand,giver.k,1);
    const second=socket(guest.pose,guest.hand,guest.k,1);
    const distance=Math.hypot(first[0]-second[0],first[1]-second[1]);
    const reach=smooth((160*(giver.k+guest.k)-distance)/44);
    const weight=reach*guest.kneel*smooth(giver.age/.5)*smooth((giver.move.beats-giver.age)/.5);
    if(!weight)continue;
    const ratio=giver.k/(guest.k+giver.k);
    const x=lerp(first[0],second[0],ratio);
    const y=lerp(first[1],second[1],ratio)+Math.min(26,(164*(giver.k+guest.k)-distance)*.3);
    for(const body of [giver,guest]){
      const s=body.hand;
      guide(body,s,x-s*18*body.k,y+(body===guest?10:-4)*body.k,-s*88,weight);
      const fingers=body.fingers[s<0?0:1];
      fingers.fan=lerp(fingers.fan,.34,weight);
      fingers.curl=[.23,.26,.32,.45].map(v=>v*weight);
    }
  }
  if(plan.paired){
    const [a,b]=sample, {hold,beats,step}=a.move;
    if(hold!=="free"){
      const side=Math.sign(b.pose[0]-a.pose[0])||1;
      const u=a.age/beats;
      const carries=m=>m && m.hold!=="free" && m.hold!=="change" &&
        m.step!=="cross-body" && step!=="cross-body" && hold!=="change" &&
        m.parts[0].hand===a.move.parts[0].hand && m.parts[1].hand===a.move.parts[1].hand;
      const reach=(carries(plan.moves[a.index-1])?1:smooth(a.age/.52))*
        (carries(plan.moves[a.index+1])?1:smooth((beats-a.age)/.52))*
        (step==="cross-body"?1-smooth((.32-Math.abs(u-.5))/.16):1);
      // Lead the rotation, sustain the arch through the back view and
      // lower the joined palms before they separate. The reach circles
      // below cap the lift for each build without elongating either arm.
      const lift=step==="underarm" && !quiet?smooth((u-.07)/.25)*smooth((.91-u)/.25):0;
      const transfer=hold==="change";
      const change=transfer?smooth((u-.27)/.31):0;
      const identity=a.move.parts[0].hand??side;
      const other=a.move.parts[1].hand??-side;
      const level=(hold==="support"?-12:32)-202*lift;
      // Use a single meeting point for the follower throughout a change.
      // Bring the second hand in before letting the first one go.
      const join=()=>{
        const start=socket(a.pose,identity,a.k,1),end=socket(a.pose,-identity,a.k,1);
        const A=start.map((v,i)=>lerp(v,end[i],change)),B=socket(b.pose,other,b.k,1);
        const distance=Math.hypot(A[0]-B[0],A[1]-B[1]);
        // Finger pads meet across the gap. The wrists stay a palm apart
        // and the follower stays connected while the far arm comes across.
        const pad=transfer?24+7*lift:0;
        const room=(165+pad)*(a.k+b.k);
        // Join within the intersection of reach circles. Fade out before the
        // circles separate, including when the partners pass each other.
        const strength=reach*smooth((room-distance)/35)*
          (transfer?smooth(u/.16)*smooth((1-u)/.29):1);
        if(!strength)return;
        const f=a.k/(a.k+b.k);
        // A hand change swaps the active shoulder. Let the wrists follow
        // a shorter arc between the faces instead of crossing the lead's jaw.
        const center=(a.pose[4]+b.pose[4])*.5;
        const x=lerp(lerp(A[0],B[0],f),center,transfer?.65*lift:0);
        const y=lerp(A[1],B[1],f);
        const reachY=(joint,k,sign)=>Math.sqrt(Math.max(0,(165*k)**2-(x-sign*pad*k-joint[0])**2));
        const dyA=reachY(A,a.k,side),dyB=reachY(B,b.k,-side);
        const clearance=body=>smooth((193-Math.abs(x-body.pose[4])/body.k)/92);
        const lower=transfer?lift*Math.max(clearance(a),clearance(b))*54:0;
        const target=Math.min(A[1]+dyA,B[1]+dyB,Math.max(A[1]-dyA,B[1]-dyB,y+level+lower));
        const arriving=transfer?smooth((u-.19)/.31):0;
        const leaving=transfer?smooth((u-.51)/.25):0;
        for(const [body,socketSide,sign,amount,lane] of [
          [a,identity,side,1-leaving,-arriving],[a,-identity,side,arriving,1-leaving],[b,other,-side,1,0],
        ]){
          if(!amount)continue;
          const weight=strength*amount;
          const angle=transfer?-sign*(90+23*lift+9*Math.sin(2*pi*u)+lane*21):
            Math.atan2(-sign*65,target-body.pose[1]+105*body.k)*180/pi;
          // Arrive underneath the guide hand, then uncurl before drawing
          // the old hand away. The two forearms never chase a single wrist.
          const arc=transfer?body.k*(lane*19+Math.sin(pi*weight)*(socketSide===sign?22:71)):0;
          const drawBack=body===a && socketSide===identity?116*Math.sin(pi*leaving):0;
          guide(body,socketSide,x-sign*(pad+drawBack)*body.k,target+arc,angle,weight,transfer);
          const fingers=body.fingers[socketSide>0?1:0];
          const grip=transfer?smooth((weight-.38)/.62):weight;
          if(transfer)fingers.fan=lerp(fingers.fan,.21,weight);
          fingers.hold=grip;fingers.thumb=transfer?smooth(grip):grip;
          fingers.curl=[.45,.58,.67,.75].map(v=>v*grip);
          if(grip>body.grip){body.grip=grip;body.contact=socketSide;}
        }
      };
      join();
      if(hold==="closed" || hold==="support"){
        // Counterbalance with the outside arm. The lead's inside hand
        // transfers from the joined wrist to the follower's back in a dip.
        const support=hold==="support";
        for(const [body,s] of [[a,-identity],[b,-other]]){
          if(support){
            // Anchor the free arm to the turning shoulder. A pelvis-relative
            // target folds the forearm across the eyes during a deep dip.
            const [sx,sy]=socket(body.pose,s,body.k,1);
            const open=body===b?body.dip:0;
            const dx=lerp(95,146,open),dy=lerp(-86,34,open);
            // Preserve the open line through consecutive support moves.
            // The reach already eases in and out at a change of holds.
            guide(body,s,sx+s*dx*body.k,sy+dy*body.k,-s*(131-54*open),reach);
          }else{
            guide(body,s,body.pose[0]+s*76*body.k,body.pose[1]-34*body.k,s*53,reach*body.accent);
          }
        }
        if(support && b.dip && identity===side){
          const angle=b.pose[3]*pi/180;
          const x=b.pose[0]+b.k*(59*Math.sin(angle)-side*56*Math.cos(angle));
          const y=b.pose[1]-b.k*(59*Math.cos(angle)+side*56*Math.sin(angle));
          const [sx,sy]=socket(a.pose,identity,a.k,1);
          const weight=reach*smooth(b.dip)*smooth((166*a.k-Math.hypot(x-sx,y-sy))/22);
          guide(a,identity,x,y,side*-64,weight);
          const fingers=a.fingers[identity>0?1:0];
          fingers.curl=fingers.curl.map(v=>lerp(v,.14,weight));
          fingers.fan=lerp(fingers.fan,.65,weight);
          fingers.hold=lerp(fingers.hold,.25,weight);
        }
      }
    }
  }
  // Keep bent elbows outside the shirt when a hand comes back to the
  // waist. Rotate the target with the shoulders, including through a spin.
  // A reaching arm gradually unfolds into a bend below the wrist.
  for(const {pose,k,freeTurn,rear} of sample){
    const angle=pose[3]*pi/180,c=Math.cos(angle),s=Math.sin(angle);
    for(const side of [-1,1]){
      const j=side<0?7:17;
      const [ax,ay]=socket(pose,side,k,1);
      const dx=pose[j+2]-ax,dy=pose[j+3]-ay;
      const flank=side*(freeTurn?rear:1);
      const reach=flank*(c*dx+s*dy),down=c*dy-s*dx;
      const bend=Math.max(-.32,-down/Math.max(1,Math.hypot(dx,dy)));
      const flare=lerp(.96,bend,smooth((reach/k-5)/78));
      const out=flank*flare,low=Math.sqrt(Math.max(0,1-flare*flare));
      const ex=c*out-s*low,ey=s*out+c*low;
      // Project from the midpoint toward the elbow target. Stop at the
      // first reach circle so neither bone stretches, even across the chest.
      const gap=Math.max(0,(83*k)**2-(dx*dx+dy*dy)/4);
      const dot=Math.abs(dx*ex+dy*ey),norm=ex*ex+ey*ey;
      const radius=Math.min(Math.sqrt(gap),2*gap/Math.max(.001,dot+Math.sqrt(dot*dot+4*norm*gap)));
      pose[j]=ax+dx/2+radius*ex;
      pose[j+1]=ay+dy/2+radius*ey;
    }
  }
  return sample;
}

// The canopy and the projectile use this same wrist transform, including
// the lean from impact and the rocking edge of the spinning canopy.
function canopyPoint(body,side){
  const i=body.hand>0?19:9;
  const t=side>0?.82:.18;
  const v=1-t;
  const localX=-194*v**3-489*v*v*t+489*v*t*t+194*t**3;
  const localY=50-477*v*t;
  const tilt=body.tilt*Math.PI/180;
  const angle=tilt+Math.sin(body.spin*Math.PI/180)*11*Math.PI/180;
  const k=body.k*body.umbrella;
  return [
    body.pose[i]+k*(226*Math.sin(tilt)+Math.cos(angle)*localX-Math.sin(angle)*localY),
    body.pose[i+1]+k*(-226*Math.cos(tilt)+Math.sin(angle)*localX+Math.cos(angle)*localY),
  ];
}

if(typeof module!=="undefined") module.exports={dancePose,routineClock,canopyPoint};
