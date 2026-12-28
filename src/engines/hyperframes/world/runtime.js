const reduced=data.settings.reduced;
const rigs=new Map();
let place, currentTrack, audience;
function setup(){
  el("cast").innerHTML=repeat(data.cast.length,i=>`<g id="hero${i}"/>`);
  el("shadows").innerHTML=repeat(data.cast.length,i=>`<ellipse id="hero${i}Shadow" rx="148" ry="23" fill="#723948" opacity=".29"/>`);
  data.cast.forEach((m,i)=>rigs.set(m.id,rig(m,i)));
}
function extra(i){
  const tone=Object.values(tones)[(i*7)%5][0];
  const shirt=paint[(i*3+2)%5];
  return `<g id="extra${i}" stroke="#4e3944" stroke-width="10">
    <path id="steps${i}" stroke-width="28"/>
    <g id="bob${i}">
      <path id="hands${i}" stroke-width="19"/>
      <path d="M-39-49L-36-130Q0-157 36-130L39-49Z" fill="${shirt}"/>
      <circle cy="-178" r="58" fill="${tone}"/>
      ${i%3===0?'<path d="M-56-184Q-79-253 4-250Q59-250 54-197L-20-213Z" fill="#583446"/>':
      i%3===1?'<path d="M-55-190Q-56-265 1-249Q50-252 59-197L83-183Z" fill="#ffc35a"/>':
      '<path d="M-61-173Q-90-193-65-217Q-88-260-23-253Q9-292 35-251Q86-252 62-183L41-217Q-29-199-45-218Z" fill="#493349"/>'}
      <path d="M-21-179v6m42-6v6m-36 13q14 15 30 0" stroke-width="9"/>
    </g></g>`;
}
function crowd(c,hit){
  if(c.count!==audience){
    audience=c.count;
    el("crowd").innerHTML=repeat(c.count,extra);
  }
  const walk=c.action==="run"||c.action==="walk";
  const clock=reduced?0:t;
  for(let i=0;i<c.count;i++){
    const row=Math.floor(i/12);
    const count=Math.min(12,c.count-12*row);
    const sign=c.direction==="left"||((c.direction??"both")==="both" && i%2)?-1:1;
    const speed=(c.action==="run"?226:85)+i%5*7;
    const cycle=clock*(c.action==="run"?13:7)+i*2;
    const origin=1920*((i%12+.5+(row%2?.27:0))/count);
    const x=walk?((origin+sign*speed*clock+100)%2120+2120)%2120-100:origin;
    const react=c.react!==false && hit && clock>=hit.at+i%7*.039 && clock<hit.at+1.5;
    const cheer=c.action==="cheer" || react;
    const k=.63+.085*row+.016*(i%5);
    const step=walk&&!reduced?Math.sin(cycle)*39:0;
    const bounce=reduced?0:Math.abs(Math.sin(cycle))*(cheer?36:walk?14:3);
    move("extra"+i,x,626+row*43-bounce,0,sign*k,k);
    move("bob"+i,0,0,walk?7:Math.sin(cycle*.5)*3);
    el("steps"+i).setAttribute("d",`M${-20+step} 0L-21-69H20L${20-step} 0`);
    const y=cheer?-210+Math.sin(cycle)*29:-63;
    const spread=cheer?83:52;
    el("hands"+i).setAttribute("d",`M${-spread+step} ${y}L-23-112H24L${spread-step} ${y}`);
  }
}
function propArt(b,i){
  const w=b.width,h=b.height,shade=b.color??paint[i%paint.length];
  if(b.shape==="ball"||b.shape==="wheel"){
    const wheel=b.shape==="wheel";
    return `<g transform="scale(${w/100})" stroke-width="6">
      <circle r="48" fill="${b.color??(wheel?"#46536c":"#ff743e")}"/>
      ${wheel?'<circle r="33" fill="#8cbeb1"/><path d="M-33 0H33M0-33V33M-23-23L23 23M23-23L-23 23"/><circle r="13" fill="#ffce5a"/>':
      '<path d="M-48 0H48M0-48V48M-34-34Q0 0-34 34M34-34Q0 0 34 34" stroke-width="4"/><path d="M-27-21l10-10" stroke="#ffe092" stroke-width="8"/>'}
      </g>`;
  }
  const wood=b.shape!=="tile";
  const d=Math.min(w,h)*.17;
  return `<g transform="translate(${-w/2} ${-h/2})" stroke-width="${Math.min(7,d)}">
    <rect width="${w}" height="${h}" rx="${Math.min(10,d)}" fill="${b.color??(wood?"#ce7942":shade)}"/>
    ${wood?`<path d="M${d} ${d}L${w-d} ${h-d}M${w-d} ${d}L${d} ${h-d}" stroke="#ffca73" stroke-width="${d*.77}"/>
      <rect x="${d/2}" y="${d/2}" width="${w-d}" height="${h-d}" rx="6" stroke="#663e3c" stroke-width="4"/>`:
      `<path d="M2 ${h/2}h${w-4}"/><g stroke="none" fill="#fff7cd">${repeat(3,j=>`<circle cx="${w/2}" cy="${(j===0?.24:.52+j*.135)*h}" r="${Math.min(w*.17,h*.05)}"/>`)}</g>`}
    </g>`;
}
function apparatus(shot){
  const sim=data.tracks[shot.track];
  if(currentTrack!==shot.track){
    currentTrack=shot.track;
    el("apparatus").innerHTML=sim?sim.links.map((l,i)=>`<path id="rope${i}" stroke-width="13"/>
      ${l.b>=0?"":`<g transform="translate(${l.x} ${l.y})">${l.length===0?'<path d="M0 0L-83 166H83Z" fill="#407484"/>':""}
      <circle r="19" fill="#ffc456"/></g>`}`).join("")+
      sim.props.map((b,i)=>`<g id="body${i}">${propArt(b,i)}</g>`).join(""):"";
  }
  el("fx").innerHTML="";
  if(!sim)return 960;
  const frame=Math.min(sim.frames.length-1,Math.max(0,(t-sim.at)*sim.rate));
  const step=reduced?(frame>0?sim.frames.length-1:0):Math.floor(frame);
  const a=sim.frames[step], b=sim.frames[step+1]??a;
  const v=i=>mix(a[i],b[i],reduced?0:frame-step);
  sim.props.forEach((_,i)=>move("body"+i,v(i*3),v(i*3+1),v(i*3+2)));
  sim.links.forEach((l,i)=>el("rope"+i).setAttribute("d",
    `M${v(l.a*3)} ${v(l.a*3+1)}L${l.b<0?l.x:v(l.b*3)} ${l.b<0?l.y:v(l.b*3+1)}`));
  const hit=shot.impacts.findLast(h=>h.at<=t);
  if(hit&&!reduced&&t-hit.at<.24){
    const p=(t-hit.at)/.24;
    el("fx").innerHTML=`<g opacity="${1-p}" transform="translate(${hit.x} ${hit.y}) scale(${.7+p})">
      ${repeat(6,i=>`<path d="M0-49v-37" transform="rotate(${i*60-23})" stroke="#fff5b1" stroke-width="13"/>`)}</g>`;
  }
  return hit?.x ?? v(0);
}
function draw(seconds){
  t=seconds;
  const shot=data.shots.findLast(s=>s.start<=t) ?? data.shots[0];
  if(place!==shot.environment){
    place=shot.environment;
    el("backdrop").innerHTML=scenery(place);
  }
  line=shot.lines.find(l=>t>=l.at && t<l.end);
  const first=shot.impacts[0];
  crowd(shot.crowd,first);
  const positions=new Map();
  for(const [key,rig] of rigs){
    const a=shot.actors.find(c=>c.actor===key);
    rig.node.setAttribute("display",a?"inline":"none");
    el(rig.id+"Shadow").setAttribute("display",a?"inline":"none");
    if(a) positions.set(key,puppet(rig,a,first));
  }
  const action=apparatus(shot);
  const focus=shot.camera==="speaker" && positions.has(line?.speaker??shot.actor)
    ? line?.speaker??shot.actor:shot.focus;
  const wide=shot.camera==="wide";
  const cx=shot.camera==="action"?action:wide&&!data.vertical?960:positions.get(focus);
  const zoom=reduced?1:wide?1:shot.camera==="speaker"?1.36:shot.camera==="follow"?1.14:1.18;
  const width=data.vertical?1080:1920;
  const dx=Math.max(width-1920*zoom,Math.min(0,width/2-cx*zoom));
  const dy=shot.camera==="speaker"?-279:-Math.max(0,(zoom-1)*827);
  move("camera",dx,reduced?0:dy,0,zoom);
  caption(rigs.get(line?.speaker)?.member.color ?? "#ffb84c");
}
