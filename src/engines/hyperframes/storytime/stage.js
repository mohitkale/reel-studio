function characterSheet(actor,s){
  const samples=[["show","proud"],["listen","curious"],["inspect","uneasy"],
    ["flinch","shock"],["brace","squint"],["hug","joy"]];
  return '<rect width="1920" height="1080" fill="#ffefd8" stroke="none"/>'+
    samples.map(([pose,face],i)=>{
      const keys=[{at:0,pose,face,view:["front","three-quarter","profile"][i%3],look:i%2?"prop":"viewer"}];
      const f=storyFrame({storytime:{...s,keys,messy:false}},0,true);
      const flip=i%3===2;
      return `<svg x="${i%3*640+8}" y="${Math.floor(i/3)*540+8}" width="624" height="524" viewBox="0 0 1248 1048">
        <rect width="1248" height="1048" fill="#fffaf1" rx="55" stroke="none"/>
        <g transform="translate(${flip?1520:-272} -10) scale(${flip?-1:1} 1)" stroke="#302036" stroke-width="10">
          ${storyActor({...f,sheet:true},s,actor)}
        </g>
      </svg>`;
    }).join("");
}

function drawStory(shot){
  const s=shot.storytime, actor=data.cast.find(m=>m.id===shot.focus)??data.cast[0];
  if(s.framing==="sheet"){
    move("camera",data.vertical?-420:0,0);
    el("storytime").innerHTML=characterSheet(actor,s);
    return;
  }
  const sec=Math.max(0,t-shot.start);
  const f=storyFrame(shot,sec,reduced);
  const full=s.framing==="full";
  if(!full){
    f.guest=sampleGuest(shot,sec,reduced);
    sampleCarry(shot,f,s,null,1);
  }
  const flip=!full && s.facing==="left";
  const [center,cy,scale]=({
    full:[960,540,1], medium:[959,540,1], close:[914,504,1.24],
    reaction:[814,414,1.79], insert:[1127,654,2.03],
  })[s.framing];
  // A one-handed insert follows the actual hand, including on a mirror.
  const offSide=(s.hands==="right"&&!flip)||(s.hands==="left"&&flip);
  const cx=!full && offSide && s.prop!=="none"?1566-center:center;
  const push=full||reduced?0:.052*smooth(sec/Math.max(.1,shot.end-shot.start));
  const zoom=f.cel?1:scale+push;
  const x=Math.min(1920-960/zoom,Math.max(960/zoom,flip?1920-cx:cx));
  const y=Math.min(1080-540/zoom,Math.max(540/zoom,cy));
  const frame=`translate(960 540) scale(${zoom}) translate(${-x} ${-y})`;
  const stage=el("storytime");
  // Keep the portrait overview and its detail on the same cel.
  move("camera",data.vertical?Math.max(-840,Math.min(0,540-(flip?1920-cx:cx))):0,0);
  if(f.cel){
    if(stage.lastElementChild?.getAttribute("href")==="data:image/png;base64,"+f.cel) return;
    stage.innerHTML='<rect width="1920" height="1080" fill="#fff4df" stroke="none"/>'+
      '<image width="1920" height="1080" href="data:image/png;base64,'+f.cel+'"/>';
    return;
  }
  const set=s.set+(full?"-full":"");
  if(stage.dataset.set!==set || !el("storyCast")){
    stage.dataset.set=set;
    stage.innerHTML=`<defs>
      <clipPath id="shirt32"><path d="M100 400H1600V998Q783 1050 100 998Z"/></clipPath>
      <clipPath id="opening32"><path d="M-188-440H188V-99Q24-40-188-99Z"/></clipPath>
    </defs>
    <g id="storyView">
      ${full?storyWideRoom(s.set):storyRoom(s.set)}
      <g id="storyCast" stroke="#302036" stroke-width="10"></g>
    </g>
    <rect width="1920" height="1080" fill="url(#paper32)" stroke="none" opacity=".075"/>`;
  }
  el("storyView").setAttribute("transform",frame+(flip?" translate(1920 0) scale(-1 1)":""));
  el("storyCast").innerHTML=full?storyEnsemble(shot,sec):freeGuest(f.guest,s)+storyActor(f,s,actor);
}
