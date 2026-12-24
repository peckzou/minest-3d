// The museum runs on its own origin. No animal meshes or scripts are mirrored.
(() => {
  const museum = document.querySelector('#museum');
  const door = document.createElement('button');
  door.id='prehistoricDoor';
  door.textContent='18　史前动物博物馆　 ·　陆地、海洋与天空　→';
  door.style.cssText='background:#754127;color:#fff8df;text-align:left;padding:12px 16px;border-radius:16px';
  museum.querySelector('#aquaCard').after(door);
  const hall=document.createElement('dialog');
  hall.id='fossilHall';
  hall.setAttribute('aria-label','史前动物博物馆');
  hall.innerHTML=`<style>
  #fossilHall{width:100%;height:100dvh;max-width:none;max-height:none;margin:0;border:0;padding:0;background:#162e29;color:#fff4da}
  #fossilHall[open]{display:flex;flex-direction:column}
  #fossilHall .fossil-tools{display:flex;align-items:center;gap:8px;padding:max(8px,env(safe-area-inset-top)) 12px 8px;flex-wrap:wrap}
  #fossilHall :is(select,button,a){padding:8px 10px;border-radius:12px;background:#28463e;color:inherit;border:1px solid #ffffff40;font:14px system-ui;text-decoration:none}
  #fossilHall select{max-width:46vw;flex:1;min-width:95px}
  #fossilHall iframe{border:0;flex:1;width:100%;min-height:0;background:#f7f3e7}
  #fossilHall small{padding:6px 14px max(6px,env(safe-area-inset-bottom));text-align:center}
  #fossilHall small a{background:none;border:0;text-decoration:underline}
  @media(max-width:560px){#fossilHall .fossil-tools{gap:5px;padding-inline:5px}#fossilHall :is(select,button,a){font-size:12px;padding:8px 6px}#fossilHall small{font-size:11px}}
  </style><div class="fossil-tools"><button id="returnZoo">‹ 动物园</button><select aria-label="展品 / Exhibit"></select><button id="switchFossil">EN</button><a target="_blank" rel="noopener noreferrer">另开 ↗</a></div>
  <iframe title="史前动物博物馆 · Prehistoric Animal Museum" referrerpolicy="no-referrer" allow="fullscreen"></iframe>
  <small>Leon Made This · <a target="_blank" rel="noopener noreferrer" href="https://github.com/s010s/prehistoric-animal-museum">GitHub ↗</a><span></span></small>`;
  document.body.append(hall);
  const select=hall.querySelector('select'), frame=hall.querySelector('iframe'), close=hall.querySelector('#returnZoo'), lang=hall.querySelector('#switchFossil'), link=hall.querySelector('.fossil-tools a');
  const exhibits=[['','全部展品','All exhibits'],['stegosaurus','陆地 · 剑龙','Land · Stegosaurus'],['mammoth','陆地 · 猛犸象','Land · Mammoth'],['mosasaurus','海洋 · 沧龙','Sea · Mosasaurus'],['ichthyosaur','海洋 · 鱼龙','Sea · Ichthyosaur'],['pteranodon','天空 · 无齿翼龙','Sky · Pteranodon'],['archaeopteryx','天空 · 始祖鸟','Sky · Archaeopteryx']];
  const params=new URLSearchParams(location.search);
  let en=params.get('lang')==='en';
  function visit(id){
    const item=exhibits.find(v=>v[0]===id)||exhibits[0];
    select.replaceChildren(...exhibits.map(v=>new Option(v[en?2:1],v[0])));
    select.value=item[0];
    close.textContent=en?'‹ Zoo':'‹ 动物园';
    lang.textContent=en?'中文':'EN';
    link.textContent=en?'Open ↗':'另开 ↗';
    hall.querySelector('span').textContent=en?'Online exhibit':'在线展馆';
    link.href=frame.src='https://leon-made-this.work/museum/'+(en?'en/':'zh-CN/')+(item[0]?'animals/'+item[0]+'/':'');
  }
  function enter(id){hall.showModal();visit(id)}
  door.onclick=()=>enter('');
  lang.onclick=()=>{en=!en;visit(select.value)};
  select.onchange=()=>visit(select.value);
  close.onclick=()=>hall.close();
  hall.onclose=()=>{frame.src='about:blank'};
  hall.onkeydown=e=>e.stopPropagation();
  if(params.get('hall')==='prehistoric')enter(params.get('animal'));
})();
