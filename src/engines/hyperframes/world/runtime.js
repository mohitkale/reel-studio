const reduced=data.settings.reduced;
const rigs=new Map();
let place, currentTrack, audience;
function setup(){
  // Floor extras share the full articulated rig. Reuse the slots on cuts.
  const extras=Array.from({length:Math.max(...data.shots.map(s=>s.extras.length))},(_,i)=>({
    id:"@"+i,design:["skater","athlete","visor","beret","courier","inventor","curls"][i%7],
    color:["#864cb8","#16798b","#e57534","#267751","#a93261"][i%5],
    skin:["peach","umber","copper","sand","honey"][i%5],
  }));
  const members=[...data.cast,...extras];
  el("cast").innerHTML=repeat(members.length,i=>`<g id="hero${i}"/>`);
  el("shadows").innerHTML=repeat(members.length,i=>`<ellipse id="hero${i}Shadow" rx="148" ry="23" fill="#723948" opacity=".29"/>`);
  members.forEach((m,i)=>rigs.set(m.id,rig(m,i)));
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
      sim.props.map((b,i)=>`<g id="body${i}">${shot.storytime?storyFixture(b,i,shot.storytime.ballArt):propArt(b,i)}</g>`).join(""):"";
  }
  el("fx").innerHTML="";
  const hit=shot.impacts.findLast(h=>h.at<=t);
  if(hit&&!reduced&&t-hit.at<.24){
    const p=(t-hit.at)/.24;
    el("fx").innerHTML=`<g opacity="${1-p}" transform="translate(${hit.x} ${hit.y}) scale(${.7+p})">
      ${repeat(6,i=>`<path d="M0-49v-37" transform="rotate(${i*60-23})" stroke="#fff5b1" stroke-width="13"/>`)}</g>`;
  }
  if(!sim)return hit?.x??960;
  const frame=Math.min(sim.frames.length-1,Math.max(0,(t-sim.at)*sim.rate));
  const step=reduced?(frame>0?sim.frames.length-1:0):Math.floor(frame);
  const a=sim.frames[step], b=sim.frames[step+1]??a;
  const v=i=>mix(a[i],b[i],reduced?0:frame-step);
  sim.props.forEach((_,i)=>move("body"+i,v(i*3),v(i*3+1),v(i*3+2)));
  sim.links.forEach((l,i)=>el("rope"+i).setAttribute("d",
    `M${v(l.a*3)} ${v(l.a*3+1)}L${l.b<0?l.x:v(l.b*3)} ${l.b<0?l.y:v(l.b*3+1)}`));
  return hit?.x ?? v(0);
}
function draw(seconds){
  t=seconds;
  const shot=data.shots.findLast(s=>s.start<=t) ?? data.shots[0];
  if(data.vertical && data.settings.portrait==="fill"){
    const s=shot.storytime;
    const tall=shot.routine || (s && s.framing!=="full" && s.framing!=="sheet" && !s.keys.some(k=>k.cel));
    el("overview").setAttribute("display",tall?"none":"inline");
    el("detailView").setAttribute("clip-path",tall?"none":"url(#detailMask)");
  }
  if(data.settings.credit) drawCredit(shot);
  line=shot.lines.find(l=>t>=l.at && t<l.end);
  el("storytime").setAttribute("display",shot.storytime?"inline":"none");
  if(shot.routine){
    drawRoutine(shot);
    caption(rigs.get(line?.speaker)?.member.color ?? "#ffb84c");
    return;
  }
  if(typeof clearRoutine==="function")clearRoutine();
  if(shot.storytime){
    drawStory(shot);
    caption(rigs.get(line?.speaker)?.member.color ?? "#ffb84c");
    return;
  }
  if(place!==shot.environment){
    place=shot.environment;
    el("backdrop").innerHTML=scenery(place);
  }
  const first=shot.impacts[0];
  crowd({...shot.crowd,count:shot.crowd.count-shot.extras.length},first);
  const handled=handleProp(shot);
  fingerLayer(handled);
  const positions=new Map();
  for(const [key,rig] of rigs){
    const a=shot.actors.find(c=>c.actor===key)??shot.extras.find(c=>c.actor===key);
    rig.node.setAttribute("display",a?"inline":"none");
    el(rig.id+"Shadow").setAttribute("display",a?"inline":"none");
    if(a){
      const hit=a.guarded?shot.impacts.find(h=>h.actor===key):first;
      const body=!reduced && sampleBody(shot,key);
      const pass=!body && a.passes?.find(p=>t>=p.enter && t<=p.exit);
      const layer=el(pass?"passing":a.guarded||body?"foreground":"cast");
      // Use cast order even when a seek switches an actor between layers.
      if(rig.node.parentNode!==layer){
        const next=Array.from(layer.children).find(child=>child.id>rig.id);
        layer.insertBefore(rig.node,next??null);
      }
      positions.set(key,puppet(rig,a,hit,body,handled.get(key)));
      if(pass){
        const amount=smooth(Math.min(t-pass.enter,pass.exit-t)/.38);
        const dx=Math.sin((t-pass.enter)*8)*4*amount;
        const up=amount*132, k=1-.16*amount;
        const x=positions.get(key);
        for(const part of [rig.node,el(rig.id+"Shadow")])
          part.setAttribute("transform",`translate(${x*(1-k)+dx} ${880*(1-k)-up}) scale(${k}) `+part.getAttribute("transform"));
      }
    }
  }
  const action=apparatus(shot);
  const focus=shot.camera==="speaker" && positions.has(line?.speaker??shot.actor)
    ? line?.speaker??shot.actor:shot.focus;
  const wide=shot.camera==="wide" || shot.camera==="hands";
  let cx=shot.camera==="action"?action:wide&&!data.vertical?960:positions.get(focus);
  // Keep the last speaker through pauses. Sample the same pan on a direct seek.
  if(shot.motionFlow && !reduced && shot.camera==="speaker"){
    let who=shot.actor, from=positions.get(who)??positions.get(shot.focus);
    let target=from, at=shot.start;
    const span=shot.motionFlow==="smooth"?.44:.21;
    for(const l of shot.lines){
      if(l.at>t)break;
      if(l.speaker===who || !positions.has(l.speaker))continue;
      from=mix(from,target,smooth((l.at-at)/span));
      at=l.at;
      who=l.speaker;
      target=positions.get(who);
    }
    cx=mix(from,target,smooth((t-at)/span));
  }
  // Keep hair and toes inside the camera throughout a jump, including
  // when scrubbing straight to its apex. The wide portrait inset stays fixed.
  const tallest=Math.max(...shot.actors.map(a=>a.scale*(700+(a.action==="jump"?205:0))));
  const requested=wide?1:shot.camera==="speaker"?1.36:shot.camera==="follow"?1.14:1.18;
  const zoom=reduced?1:Math.max(1,Math.min(requested,837/tallest));
  const width=data.vertical?1080:1920;
  const dx=Math.max(width-1920*zoom,Math.min(0,width/2-cx*zoom));
  const dy=-Math.max(0,(zoom-1)*827);
  const h=shot.handling;
  if(!reduced && shot.camera==="hands" && h){
    // Ease in on the exchange and pull back before a drop. Keep the
    // framing stable as the object moves between the two wrists.
    const at=h.giveTo?h.pass:h.at;
    const close=smooth((t-at+1.06)/.83)*(1-smooth((t-at-.42)/.78));
    const giver=shot.actors.find(a=>a.actor===h.actor);
    const mark=h.giveTo?giver.to:giver.x;
    const center=mark+(giver.facing==="left"?-1:1)*(196*giver.scale+h.radius);
    const detail=data.vertical?1.35:1.91;
    const x=Math.max(width-1920*detail,Math.min(0,width/2-center*detail));
    const y=h.pickup==="grab" && !h.giveTo?1080-935*detail:Math.min(0,75-(880-tallest)*detail);
    move("camera",mix(dx,x,close),mix(dy,y,close),0,mix(zoom,detail,close));
  }else move("camera",dx,reduced?0:dy,0,zoom);
  caption(rigs.get(line?.speaker)?.member.color ?? "#ffb84c");
}
