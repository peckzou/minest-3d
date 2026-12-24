export function walk(T,home){
 const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),en=q.get('lang')==='en',L=(c,e)=>en?e:c
 document.documentElement.lang=L('zh-CN','en')
 document.body.innerHTML='<header><button id="back">‹ '+home+'</button><select id="map" aria-label="Destination"></select><output id="score"></output></header><div id="hint"></div><div id="stick"><i></i></div><footer><button id="extra"></button><button id="action"></button></footer>'
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.035,350),r=new T.WebGLRenderer({antialias:true})
 const canvas=r.domElement
 document.body.append(canvas)
 function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  r.setPixelRatio(Math.min(devicePixelRatio,1.6))
  r.setSize(innerWidth,innerHeight)
 }
 resize()
 addEventListener('resize',resize)
 const mat=new Map(),cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,24)
 function mesh(p,g,c,x,y,z,w,h,d){
  if(!c.isMaterial&&!mat.has(c))mat.set(c,new T.MeshStandardMaterial({color:c,roughness:.68}))
  const m=new T.Mesh(g,c.isMaterial?c:mat.get(c))
  m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m
 }
 const box=(p,c,...a)=>mesh(p,cube,c,...a),tube=(p,c,x,y,z,r,h)=>mesh(p,cylinder,c,x,y,z,r,h,r)
 function sign(p,text,x,y,z,w,h,angle=0){
  const b=document.createElement('canvas');b.width=1024;b.height=192
  const ctx=b.getContext('2d');ctx.fillStyle='#153b40';ctx.fillRect(0,0,1024,192);ctx.fillStyle='#ffe2a1'
  ctx.font='bold 88px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,512,90,980)
  const m=mesh(p,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:new T.CanvasTexture(b)}),x,y,z,w,h,1)
  m.rotation.y=angle;return m
 }
 const keys=new Set(),stick=$('stick'),pos=camera.position,api={$,q,L,scene,camera,r,pos,mesh,box,tube,sign,yaw:0,pitch:0,locked:false}
 let sx=0,sy=0,drag=null,joy=null,timer
 api.hint=(text,ms=4200)=>{clearTimeout(timer);$('hint').textContent=text;$('hint').hidden=false;timer=setTimeout(()=>$('hint').hidden=true,ms)}
 api.hint(L('摇杆或 WASD 行走 · 拖动环顾 · E 互动','Stick or WASD to walk · Drag to look · E to interact'))
 const leave=()=>{if(!api.escape?.()){if(parent===window)location.replace('../');else parent.postMessage('walk-exit',location.origin)}}
 $('back').onclick=leave
 addEventListener('keydown',e=>{
  if(e.key==='Escape')return leave()
  if(e.target.tagName==='SELECT')return
  if(e.code==='KeyE'&&!e.repeat)$('action').click()
  keys.add(e.code)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',()=>{keys.clear();sx=sy=0;drag=joy=null;stick.firstChild.style.transform='none'})
 $('map').onchange=e=>{api.choose(+e.target.value);e.target.blur()}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId]}
 canvas.onpointermove=e=>{
  if(!drag||drag[2]!==e.pointerId)return
  const x=e.clientX-drag[0],y=e.clientY-drag[1]
  if(api.locked)api.orbit?.(x,y)
  else{api.yaw-=x*.006;api.pitch=T.MathUtils.clamp(api.pitch-y*.005,-1.32,1.25)}
  drag=[e.clientX,e.clientY,e.pointerId]
 }
 canvas.onlostpointercapture=()=>drag=null
 stick.onpointerdown=e=>{joy=e.pointerId;stick.setPointerCapture(joy);stick.onpointermove(e)}
 stick.onpointermove=e=>{
  if(e.pointerId!==joy)return
  const b=stick.getBoundingClientRect(),x=e.clientX-b.x-51,y=e.clientY-b.y-51,l=Math.max(32,Math.hypot(x,y))
  sx=x/l;sy=y/l;stick.firstChild.style.transform='translate('+sx*32+'px,'+sy*32+'px)'
 }
 stick.onlostpointercapture=()=>{joy=null;sx=sy=0;stick.firstChild.style.transform='none'}
 const down=(...codes)=>Number(codes.some(k=>keys.has(k)))
 let last=performance.now(),phase=0
 api.start=()=>r.setAnimationLoop(now=>{
  const dt=Math.min(.08,(now-last)/1000);last=now
  if(!api.locked){
   api.yaw+=(down('ArrowLeft')-down('ArrowRight'))*dt*1.9
   const x=sx+down('KeyD')-down('KeyA'),z=sy+down('KeyS','ArrowDown')-down('KeyW','ArrowUp')
   const step=dt*(down('ShiftLeft')?6:3.5)/Math.max(1,Math.hypot(x,z)),c=Math.cos(api.yaw),s=Math.sin(api.yaw)
   const dx=(x*c+z*s)*step,dz=(z*c-x*s)*step
   if(api.valid(pos.x+dx,pos.z))pos.x+=dx
   if(api.valid(pos.x,pos.z+dz))pos.z+=dz
   phase+=Math.hypot(dx,dz)*3
   pos.y=1.62+.025*Math.sin(phase)
   camera.rotation.set(api.pitch,api.yaw,0,'YXZ')
  }
  api.tick(dt,now/1000)
  r.render(scene,camera)
 })
 return api
}
