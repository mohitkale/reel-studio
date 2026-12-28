// Every pose is a function of composition time, including during reverse seeks.
let t = 0, line;
const el = id => document.getElementById(id);
const mix = (a,b,f) => a + (b-a)*f;
const clamp = f => Math.max(0, Math.min(f,1));
const phase = (a,b) => clamp((t-a)/(b-a));
function ease(a,b) {
  const f = phase(a,b);
  return f*f*(3-2*f);
}
const pulse = (at,w) => Math.max(0, 1-Math.abs(t-at)/w);
function move(id,x,y,angle=0,sx=1,sy=sx) {
  el(id).setAttribute("transform",`translate(${x} ${y}) rotate(${angle}) scale(${sx} ${sy})`);
}
function arm(x,y,px,py,bend,kit=false) {
  const mid = (x+px)/2;
  const elbow = Math.max(y,py)+bend;
  const path = `M${x} ${y}Q${mid} ${elbow} ${px} ${py}`;
  return `<g fill="none">
    <path d="${path}" stroke-width="82"/>
    <path d="${path}" stroke="${kit?"#c56c49":"#ffb77b"}" stroke-width="66"/>
    <path d="${path}" stroke-width="119" pathLength="100" stroke-dasharray="32 110"/>
    <path d="${path}" stroke="${kit?"#ffefc6":"#ef6844"}" stroke-width="101" pathLength="100" stroke-dasharray="32 110"/>
    <path d="${path}" stroke="${kit?"#f5bc84":"#fcc06e"}" stroke-width="105" stroke-linecap="butt" pathLength="100" stroke-dasharray="0 25 6 110"/>
  </g>`;
}
function fist(x,y,angle,kit=false) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${kit?"#c56c49":"#ffb77b"}">
    <path d="M-38 12Q-63 -20 -27 -35Q-18 -50 2 -39Q25 -44 32 -18Q63 1 33 28Q-9 60 -38 12Z"/>
    <path d="M-27 -32l8 18M0 -34l7 15M32 -18Q-16 -15 -4 12" fill="none" stroke-width="5"/>
  </g>`;
}
function bursts(x,y,size,angle=0) {
  if (size<=0) return "";
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})" fill="#ffda4b" stroke-width="5">`+
    [0,45,90,135,180,225,270,315].map((r,i)=>
      `<path transform="rotate(${r})" d="M-5 -75L-15 ${i%2?-121:-146}L10 ${i%2?-135:-151}L5 -77Z"/>`).join("")+"</g>";
}
const slots = {left:"kit",right:"sol",guest:"guest"};
const {settings,events,shots,tracks,impacts,flights,grips}=data;
const reduced = settings.reduced;
const last = (items, match) => items.findLast(item=>item.at<=t && match(item));
const onStage = (item) => t>=item.start && t<item.end;
const change = (key) => shots.findLast(s=>s.at<=t && s[key]!==undefined);
const latest = (action) => last(events,e=>e.action===action);
function visible(id,yes) { el(id).style.display=yes?"":"none"; }
function fit(id,text,width) {
  const node = el(id);
  if(node.textContent === text) return;
  node.textContent=text;
  node.removeAttribute("textLength");
  if (node.getComputedTextLength()>width) {
    node.setAttribute("textLength",width);
    node.setAttribute("lengthAdjust","spacingAndGlyphs");
  }
}
function item(prop,x,y,a=0,z=1) {
  const type=prop==="tea"?"teaProp":prop==="bean"?"bean":"cup";
  return `<use href="#${type}" transform="translate(${x} ${y}) rotate(${a}) scale(${z*(type==="bean"?1.5:1)})"/>`;
}
const positions=[];
function setup(){
  for(const [i,id] of ["kit","sol","guest"].entries()){
    actor(id);
    if(i<2){
      const label=el(id+"Body").querySelector("text");
      label.id=id+"Name";
      fit(label.id,data.cast[i].name.toUpperCase(),114);
    }
  }
  el("handKit").setAttribute("clip-path","url(#counterMask)");
  fit("sign",settings.sign,347);
  fit("subtitle",settings.subtitle,267);
  fit("limit","LIMIT "+settings.limit.toLocaleString("en-US"),382);
  el("awning").innerHTML = Array.from({length:8},(_,i)=>
    `<path transform="translate(${-107+100*i} 0)" fill="${i%2?"#fff0bc":"#ec6844"}" d="M0 -76H100V80A50 50 0 0 1 0 80Z" stroke-width="6"/>`).join("");
  for(const side of [-1,1]) for(let r=0;r<5;r++) for(let j=0;j<3;j++) {
    positions.push({x:960+side*(711+j*98+r*12),y:758-115*r,r,j});
  }
  el("backRack").innerHTML=positions.map((_,i)=>'<use href="#cup" id="rack'+i+'"/>').join("");
  el("guest").insertAdjacentHTML("beforeend",`
    <g id="teacup" stroke-width="7">
      <path d="M-54 28L-141 114" stroke-width="109"/><path d="M-54 28L-141 114" stroke="#ffbd3e" stroke-width="93"/>
      <path d="M-62 7Q-30 -44 4 0L13 42Q-54 77 -62 7Z" fill="#e6a06f"/>
      <path d="M23 -40Q6 -92 64 -90Q124 -91 94 -32Q78 -5 39 -6" fill="none" stroke-width="13"/>
      <path d="M-32 -65H66Q70 39 16 39Q-35 40 -32 -65" fill="#fff8d1"/>
      <path d="M0 -62V25" stroke-width="4"/>
      <path d="M-24 11L-6 0L23 8L24 55L-24 55Z" fill="#5cbda4" stroke-width="5"/>
      <path d="M-9 43Q-16 17 13 16Q12 42 -9 43" stroke="none" fill="#195347"/>
      <path id="steam" d="M-3 -86q-16 -16 0 -36t0 -35M25 -84q-15 -12 0 -29t0 -28" fill="none" stroke="#fffae6" stroke-width="9"/>
    </g>`);
}
function counter(shot) {
  const update=change("count");
  const number=update?.count ?? 1;
  const extra=number-settings.limit;
  const pop=update&&!reduced?pulse(update.at+.08,.16):0;
  const press=latest("press");
  const reset=latest("reset")?.at ?? -1;
  const pressed=press && press.at>reset && press.at>(update?.at ?? -1);
  const depth=press ? ease(press.at,press.at+.066)-ease(press.at+.77,press.at+.89):0;
  move("button",0,17*depth);
  el("buttonLabel").textContent=pressed?"OK":"STOP";
  el("button").firstElementChild.setAttribute("fill",pressed?"#119875":"url(#red)");
  fit("count",number.toLocaleString("en-US"),348);
  move("count",951,490,0,1+.05*pop,1+.12*pop);
  el("count").setAttribute("fill",extra>0?"#ff7461":"#99f5c1");
  fit("counterLabel",extra>0 ? extra+" OVER LIMIT":"CUPS",351);
  const rack=change("rows");
  const rows=rack?.rows ?? 0;
  const prev=shots.findLast(s=>s.at<(rack?.at??0) && s.rows!==undefined)?.rows ?? 0;
  positions.forEach(({x,y,r,j},i)=>{
    visible("rack"+i,r<rows);
    if(r>=rows) return;
    const at=rack.at+.09*j+.11*(r-prev);
    const f=reduced || r<prev ? 1 : ease(at,at+.17);
    move("rack"+i,x,y-42*(1-f),0,.89*f);
  });
  const stack=change("stack");
  const showStack=stack?.stack && stack.at>=reset;
  const spill=latest("spill");
  const miss=latest("miss");
  const pile=showStack && (!spill || spill.at<stack.at);
  const rise=(i)=> reduced?1:ease(stack.at+i*.065,stack.at+i*.065+.14);
  let cups="";
  if(showStack){
    cups=[[876,798],[762,798],[648,798],[705,664]].map(([x,y],i)=>item("cup",x,y,0,rise(i))).join("");
    if(!miss || miss.at<stack.at) cups+=item("cup",876,664,0,rise(4));
    if(pile){
      cups+=data.stack.map((p,i)=>item("cup",p.x,p.y,0,rise(i))).join("");
      const fall=events.find(e=>e.action==="spill" && e.at>t);
      const sway=fall&&!reduced?12*pulse(fall.at-.13,.16):0;
      cups+=item("cup",data.top.x+sway,data.top.y,sway,rise(6));
    }
  } else if(!rows && number>0) {
    const n=Math.min(8,Math.max(0,number-data.held.filter(onStage).length));
    const size=number>4?.62:.72;
    for(let j=0;j<n;j++){
      const side=j<4 ? 143:1777;
      const count=Math.min(4,j<4?n:n-4);
      const appear=(update?.at??0)+.066*(j%4);
      const zoom=number<=1 || reduced?1:ease(appear,appear+.15);
      cups+=item("cup",side+(j%4-(count-1)/2)*size*103,842-63*size,0,size*zoom);
    }
  }
  el("extraCups").innerHTML=cups;
  return {depth,extra};
}
function props(){
  const front=[],back=[];
  for(const tr of tracks){
    if(t<tr.at || t>=tr.until || (reduced && tr.behind)) continue;
    const {frames,fps}=tr.motion;
    const index=reduced?frames.length-1:Math.min(frames.length-1,Math.round((t-tr.at)*fps));
    for(const p of frames[index]) (tr.behind?back:front).push(item(tr.prop,p.x,p.y,p.angle));
  }
  for(const f of flights.filter(onStage)){
    const a=reduced?0:phase(f.start,f.end);
    const x=mix(f.from.x,f.to.x,a), y=mix(f.from.y,f.to.y,a)-4*f.via*a*(1-a);
    front.push(item(f.prop,x,y,f.spin*a));
  }
  el("loose").innerHTML=front.join("");
  el("spillBehind").innerHTML=back.join("");
}
function playCast(shot, depth) {
  const guestCue=last(events,e=>e.action==="enter" || e.action==="exit");
  const guest=guestCue ? (guestCue.action==="enter"?ease(guestCue.at,guestCue.at+.57):1-ease(guestCue.at,guestCue.at+.5)):0;
  const guestTalking=shot.actor==="guest";
  const endLine=shot.lines.at(-1)?.end ?? shot.end;
  const guestLook=guest*(guestTalking?1-ease(endLine+.23,endLine+.46):1);
  const impact=last(impacts,h=>h.behind);
  const shock=impact && !reduced?pulse(impact.at+.065,.14):0;
  let held="",grip="",hidden=0;
  for(const role of ["left","right"]){
    const left=role==="left", dir=left?1:-1;
    const id=slots[role];
    const cues=events.filter(e=>e.actor===role);
    const latestFor=key=>last(cues,e=>e.action===key);
    const active=key=>cues.find(e=>e.action===key && t>=e.at-.53 && t<e.at+1.28);
    const duckAt=latestFor("duck")?.at;
    const duck=duckAt===undefined ? 0:ease(duckAt,duckAt+.39)-ease(duckAt+1.12,duckAt+1.85);
    const press=active("press");
    const reachCue=latestFor("reach");
    const reach=press?ease(press.at-.53,press.at-.08)-ease(press.at+.77,press.at+1.25)
      :reachCue && reachCue.until>t?ease(reachCue.at,reachCue.at+.4)*(1-ease(reachCue.until-.32,reachCue.until)):0;
    const react=latestFor("react");
    const jump=react?pulse(react.at+.14,.21):0;
    hidden=Math.max(hidden,duck);
    const x=(left?461:1493)+dir*(reach*105-jump*28-duck*20)+(left?58:3)*guest;
    const y=(left?400:391)+33*reach-27*jump+362*duck+25*shock;
    const direct=last(cues,e=>e.action==="look" && e.until>t);
    const focus=direct?.target ?? (shot.actor===role ? shot.look : undefined);
    let gaze=dir,up=0;
    if(focus==="left" || focus==="guest") gaze=-1;
    if(focus==="right") gaze=1;
    if(focus==="viewer") gaze=0;
    if(focus==="display" || focus==="cup" || focus==="button") up=focus==="display"?.23:.8;
    if(reach>.25) up=.81;
    if(guestLook>.1) { gaze=mix(gaze,-1,guestLook);up=guestLook*.8; }
    const flight=flights.find(onStage);
    const missing=latest("miss");
    if(flight) up=-Math.sin(Math.PI*phase(flight.start,flight.end))*.8;
    if(missing && t<missing.at+1.47){
      gaze=mix(dir,1,ease(missing.at+.28,missing.at+.86));
      up=-.8+1.54*ease(missing.at+.81,missing.at+1.46);
    }
    const mood=guestLook>.01?"flat":shot.actor===role ? (shot.expression ?? "smile")
      :duck || jump || shot.expression==="gasp"?"gasp":shot.expression==="frown"?"frown":"smile";
    const blinkPhase=left?1.72:2.81;
    const blink=Math.round((t-blinkPhase)/3.47)*3.47+blinkPhase;
    const emphasis=line?.speaker===id ? pulse(line.at+.22,.25)-.5*pulse(line.end-.13,.24) : 0;
    const tilt=reduced ? dir*3 : dir*(4+6*reach-7*jump-7*guestLook-9*duck-5*emphasis)+3*Math.sin(t*2.8);
    perform(id,x,y,.67*gaze,gaze,up,tilt,mood,mood==="smile"?.1:mood==="flat"?.45:1.1,
      [blink,impact?.at ?? -2]);
    const wave=latestFor("wave");
    const waveAt=wave?.at ?? -10;
    const salute=ease(waveAt,waveAt+.26)-ease(waveAt+.97,waveAt+1.36);
    const ox=x-dir*(136+salute*(59+(reduced?0:29*Math.sin(15*(t-waveAt))))+jump*29+duck*45);
    const oy=y+374-244*salute-155*jump*(1-salute)-223*duck*(1-salute)-45*emphasis;
    const color=left?"#c56c49":"#ffb77b";
    let arms=arm(x-dir*115,y+219,ox,oy,76,left)+fist(ox,oy,dir*(38+salute*54),left);
    const holding=data.held.find(h=>h.actor===role && onStage(h));
    const caught=latestFor("catch");
    const follow=caught?pulse(caught.at+.08,.09)*28:0;
    const ready=cues.find(e=>e.action==="catch" && t>=e.at-.46 && t<e.at);
    const releasing=cues.find(e=>["throw","drop"].includes(e.action) && t>=e.at-.22 && t<e.at+.34);
    const rest={...grips[role]};
    const grasp=holding ? 1 : ready ? ease(ready.at-.46,ready.at)
      : releasing && t>=releasing.at ? 1-ease(releasing.at,releasing.at+.34) : 0;
    // Match the hand's outgoing tangent to the prop trajectory. On a
    // targeted throw the two hand positions and flight time determine it.
    if (holding && releasing && !reduced && t<releasing.at) {
      const flight=flights.find(f=>f.start===releasing.at);
      const before=releasing.at-t;
      const tangent=-before*(1-clamp(before/.22))**2;
      const vx=flight?(flight.to.x-flight.from.x)/(flight.end-flight.start):releasing.vx??dir*188;
      const vy=flight?(flight.to.y-flight.from.y-4*flight.via)/(flight.end-flight.start):releasing.vy??-108;
      rest.x+=tangent*vx;
      rest.y+=tangent*vy;
    }
    const tipX=951-dir*63;
    const contact=press ? ease(press.at-.11,press.at+.066)-ease(press.at+.77,press.at+.95):0;
    const talk=line?.speaker===id && !reduced ? ease(line.at,line.at+.33)*(1-ease(line.end-.25,line.end)):0;
    const gesture=talk*(.6+.18*Math.cos(t*7));
    const hx=mix(mix(x+dir*(136+26*gesture),tipX-dir*110,reach),rest.x-dir*37,grasp);
    const hy=mix(mix(y+370-186*gesture,584+contact*42+depth*17,reach),rest.y+6+follow,grasp);
    arms+=arm(x+dir*108,y+227,hx,hy,93,left);
    if(reach>.18 && !grasp){
      arms+=`<g transform="translate(${hx} ${hy}) scale(${-dir} 1)" fill="${color}">
        <path d="M-37 -36L${-93*reach} -39a19 19 0 0 0 0 38L-51 1Q-58 25 -44 34Q-31 62 7 53Q48 46 39 -8Q26 -59 -37 -36Z"/>
        <path d="M-48 0L-19 1Q1 3 -6 19M-46 23H-21" stroke-width="5" fill="none"/>
        <path d="M-13 -21Q-62 -16 -47 10Q-39 17 -14 9Q-4 33 8 26" stroke-width="6"/>
      </g>`;
    } else arms+=fist(hx,hy,dir*31,left);
    if(holding){
      held+=item(holding.prop,rest.x,rest.y+follow);
      grip+=`<g transform="translate(${rest.x} ${rest.y+follow}) scale(${-dir} 1)" fill="${color}" stroke-width="6">
        <path d="M51 -10Q33 -35 -1 -9Q-13 10 23 7Q-7 15 12 27Q44 39 57 9Z"/>
        <path d="M21 7L32 4"/></g>`;
    }
    el(left?"handKit":"handSol").innerHTML=arms;
  }
  el("armBounds").setAttribute("height",1080-273*clamp(hidden*3));
  el("heroCup").innerHTML=held;
  el("grip").innerHTML=grip;
  visible("guest",guest>0);
  if(guest){
    perform("guest",-332+478*guest,709-56*guest,.74,1,-.66,4+6*pulse(endLine-.16,.46),
      guestTalking ? shot.expression ?? "flat":"flat",.35,[shot.at-.07,endLine+.81],1.02);
    const lift=guestTalking?ease(shot.at,shot.at+.63)-.5*ease(endLine,endLine+.5):0;
    move("teacup",174+19*lift,217-73*lift,9-13*lift);
    move("steam",Math.sin(t*7)*3,-7*Math.cos(t*4));
  }
}
function shoot(shot){
  const {start,end,camera}=shot;
  const progress = reduced ? 0 : ease(start,end);
  const behind = last(impacts,h=>h.behind);
  const age = behind ? t-behind.at : 10;
  const shake = reduced ? 0:19*Math.cos(43*age)*Math.exp(-11*age);
  const press = last(events,e=>e.action==="press");
  const thump = press && !reduced?pulse(press.at+.04,.13):0;
  const both = flights.some(f=>onStage(f) && Math.abs(f.to.x-f.from.x)>450);
  const side = shot.actor==="left" ? 646 : 1255;
  const actionX = both ? 960 : side;
  const views={
    wide:[960,540,1+.048*progress],
    left:[648-18*progress,439,1.48+.12*progress],
    right:[1265+12*progress,437,1.49+.11*progress],
    guest:[960-35*progress,540,1+.05*progress],
    button:[951,570,1.91+.135*progress-.085*thump],
    display:[955,492,1.39+.17*progress],
    action:[actionX,533+45*progress,1.2+.118*progress],
    board:[960,540,1.02],
  };
  let [x,y,z]=views[camera];
  if(data.vertical){
    if(camera==="left" || camera==="right") x=camera==="left"?482:1460;
    if(camera==="guest") x=436;
    if(camera==="wide") x=shot.actor==="left"?521:1399;
    z=camera==="button"?1.64:camera==="action"||camera==="guest"?1.05:1.24;
    if(camera==="action" && both) z=1;
    y=camera==="guest"?558:y;
    y=Math.max(528/z,Math.min(1080-528/z,y));
    x=Math.max(540/z, Math.min(1920-540/z,x));
  } else if(data.square){
    if(camera==="wide" || camera==="guest" || camera==="action") { z=1; x=960;y=540; }
    else z=Math.min(z,1.36);
  }
  const width=data.vertical?1080:1920, height=data.vertical?1056:1080;
  move("camera",width/2-x*z,height/2-y*z+shake,0,z);
  visible("lesson",!!shot.card);
  if(shot.card){
    const {heading,text,detail}=shot.card;
    const w=data.vertical?1080:1920;
    move("lesson",w/2,data.vertical?528:486,0,(data.vertical?.695:1)*(reduced?1:.95+.05*ease(start,start+.2)));
    fit("lessonHeading",heading,1120);
    fit("lessonText",text,1240);
    fit("lessonDetail",detail ?? "",1160);
    move("underline",-522,95,0,reduced?1:ease(start+.12,start+.67),1);
    const spin=reduced ? 0:Math.sin((t-start)*5)*10;
    move("chalkLeft",-598,-180,spin,1+spin*.016);
    move("chalkRight",598,-180,-spin,1-spin*.016);
  }
  const cap=el("caption");
  if(!line?.caption){cap.textContent="";return;}
  const words=line.text.split(/\s+/);
  const chunks=[];
  const max=data.vertical?25:47;
  const limit=Math.ceil(line.text.length/Math.ceil(line.text.length/max))+3;
  for(const word of words){
    if(!chunks.length || chunks.at(-1).length+1+word.length>limit) chunks.push(word);
    else chunks[chunks.length-1]+=" "+word;
  }
  if(chunks.length>1 && chunks.at(-1).length<9){
    const last=chunks.pop();
    if(chunks.at(-1).length+last.length<max+5) chunks[chunks.length-1]+=" "+last;
    else {
      const previous=chunks.pop().split(" ");
      chunks.push(previous.slice(0,-1).join(" "),previous.at(-1)+" "+last);
    }
  }
  const index=Math.floor(phase(line.at,line.end)*line.text.length);
  let cursor=0;
  const phrase=chunks.find(c=>(cursor+=c.length+1)>index) ?? chunks.at(-1);
  cap.textContent=phrase;
  cap.style.setProperty("--accent",line.speaker==="kit"?"#74e5c0":line.speaker==="sol"?"#ff906b":"#ffd15a");
}
function draw(seconds){
  t=seconds;
  const shot=shots.findLast(s=>s.start<=t) ?? shots[0];
  const voice=shot.lines.find(l=>t>=l.at && t<l.end);
  line=voice && {...voice,speaker:slots[voice.speaker]};
  const {depth,extra}=counter(shot);
  props();
  playCast(shot,depth);
  let fx="";
  if(!reduced) {
    const click=latest("press"), caught=latest("catch");
    if(click) fx+=bursts(click.actor==="left"?891:1015,625,pulse(click.at+.045,.125),10);
    if(caught && grips[caught.actor]) fx+=bursts(grips[caught.actor].x,596,pulse(caught.at+.06,.14),18);
    for(const hit of impacts) fx+=bursts(hit.x,hit.behind?799:829,.9*pulse(hit.at+.056,.125),12);
    if(extra>0 && !shot.card && t-change("count").at<1.68)
      fx+='<path d="M720 319l-34 -49M684 354l-54 -23M1184 319l34 -49M1217 354l54 -23" fill="none" stroke="#fff0ab" stroke-width="17"/>';
  }
  el("fx").innerHTML=fx;
  shoot(shot);
}
setup();
draw(data.offset);
const clock={t:0};
const timeline=gsap.timeline({paused:true});
timeline.to(clock,{t:data.length,duration:data.length,ease:"none",onUpdate:()=>draw(clock.t+data.offset)});
window.__timelines=window.__timelines || {};
window.__timelines.main=timeline;
