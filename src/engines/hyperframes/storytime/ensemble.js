function storyEnsemble(shot,sec){
  const s=shot.storytime;
  // The same Matter tracks drive the standard stage. Reference the prop
  // layers here so a released item and the fingers keep their paint order.
  if(!shot.routine)apparatus(shot);
  const poses=handleProp(shot);
  const guest=sampleGuest(shot,sec,reduced);
  const animals=(s.animals??[]).map(a=>freeGuest(sampleGuest(shot,sec,reduced,a),{animal:a.species,framing:"full"})).join("");
  let shadows="",actors="",thumbs="";
  for(const a of shot.actors){
    const actor=data.cast.find(member=>member.id===a.actor);
    const main=a.actor===shot.focus;
    const face=({smile:"proud",flat:"flat",gasp:"shock",frown:"uneasy"})[a.expression]??"curious";
    const keys=a.acting??[{at:0,pose:"rest",face,look:"prop",view:a.view}];
    const part=main?{...s,facing:a.facing}:{...s,prop:"none",animal:"none",messy:false,keys};
    const f=storyFrame({storytime:part},sec,reduced);
    f.full=true;
    f.accent=actor.color;
    if(!f.key.view && a.view)f.key={...f.key,view:a.view};
    const held=a.dance?.pose??poses.get(a.actor);
    if(a.dance){
      const d=a.dance;
      f.dance=d;
      f.key={...f.key,face:d.step==="impact"?"shock":d.step==="cheer"||d.step==="laugh"?"joy":f.key.face,
        view:"three-quarter"};
      f.pose=[...f.pose];
      f.pose[1]=0;
    }
    const {transform,legs,pose,sign,jump}=storyBody(a,shot,f,held);
    if(main){
      f.guest=guest;
      sampleCarry(shot,f,part,pose,a.scale);
    }
    shadows+=`<ellipse cx="${pose[0]}" cy="${883-(a.dance?.depth??0)}" rx="${166*a.scale*(1-.39*jump)}" ry="${20*a.scale}" fill="#754250" stroke="none" opacity=".23"/>`;
    actors+=`<g transform="${transform}">
      ${a.dance?stageArt(a.dance,a.dance.behind):""}
      <g transform="rotate(${sign*pose[2]})">${legs}</g>
      <g transform="rotate(${sign*pose[3]}) scale(${portraitScale}) translate(-783 -977)">
        ${storyActor(f,part,actor)}
      </g>
      ${a.dance?stageArt(a.dance,a.dance.cargo):""}
    </g>`;
    if(held?.fingers?.active){
      thumbs+=`<g transform="translate(${pose[19]} ${pose[20]}) rotate(${pose[21]}) scale(${sign*a.scale} ${a.scale})">
        ${handArt(storyPalette(actor).skin,held.fingers,true)}
      </g>`;
    }
  }
  return shadows+freeGuest(guest,s)+animals+actors+`<g stroke-width="7" stroke="#372639">
    <use href="#apparatus"/><use href="#handled"/>${thumbs}<use href="#fx"/>
  </g>`;
}
