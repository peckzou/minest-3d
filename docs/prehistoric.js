(() => {
  const museum = document.querySelector('#museum');
  const door = document.createElement('button');
  door.id='prehistoricDoor';
  door.textContent='18　史前动物博物馆　 ·　陆地、海洋与天空　→';
  door.style.cssText='background:#754127;color:#fff8df;text-align:left;width:100%;padding:12px 16px;border-radius:16px';
  museum.querySelector('#aquaCard').after(door);
  const hall=document.createElement('dialog');
  hall.id='fossilHall';
  hall.setAttribute('aria-label','史前动物博物馆');
  hall.style.cssText='width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:0;background:#162e29';
  document.body.append(hall);
  const params=new URLSearchParams(location.search);
  function enter(id){
    const frame=document.createElement('iframe');
    frame.style.cssText='display:block;width:100%;height:100%;border:none';
    frame.title=hall.getAttribute('aria-label');
    frame.src='fossils/index.html?'+new URLSearchParams({lang:params.get('lang')==='en'?'en':'zh',animal:id});
    hall.replaceChildren(frame);
    hall.showModal();
    frame.focus();
  }
  door.onclick=()=>enter('');
  window.addEventListener('message',e=>{
    if(e.origin===location.origin && e.source===hall.firstChild?.contentWindow && e.data==='walk-exit')hall.close();
  });
  hall.onclose=()=>hall.replaceChildren();
  if(params.get('hall')==='prehistoric')enter(params.get('animal')||'');
})();
