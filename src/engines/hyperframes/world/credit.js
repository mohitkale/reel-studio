// A fixed overlay. The stage may zoom or mirror underneath it.
function drawCredit(shot){
  const credit=data.settings.credit;
  const layer=el("credit");
  if(!layer){
    const root=document.createElement("aside");
    root.id="credit";
    root.className=data.vertical?"phone":data.square?"square":"wide";
    root.innerHTML='<div class="end"><div class="stamp"><strong>Created using</strong><div class="identity"></div><div class="address"></div></div></div>'+
      '<div class="mark"><strong>Created using</strong><div class="identity"></div></div>';
    for(const identity of root.querySelectorAll(".identity")){
      if(credit.logo){
        const image=document.createElement("img");
        image.alt=credit.name;
        image.src="data:image/png;base64,"+credit.logo;
        identity.append(image);
      }else identity.textContent=credit.name;
    }
    root.querySelector(".address").textContent=credit.link??"";
    el("caption").parentNode.append(root);
  }
  const root=el("credit");
  const seconds=shot.storytime?.outro;
  const at=seconds?shot.end-seconds:Infinity;
  const end=t>=at;
  root.classList.toggle("ending",end);
  if(end){
    const u=reduced?1:ease(at,at+.34);
    root.querySelector(".stamp").style.transform="scale("+(.92+.08*u)+")";
  }
}
