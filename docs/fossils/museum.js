import * as T from './three.js'
import {GLTFLoader} from './GLTFLoader.js'
import {MeshoptDecoder} from './meshopt_decoder.module.js'
import animals from './catalog.js'
import {walk} from './walk.js'
const app=walk(T,new URLSearchParams(location.search).get('lang')==='en'?'Zoo':'动物园')
const {scene:s,box,tube,sign,$,q,L,pos,camera}=app
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const lang=document.createElement('button');lang.id='lang';lang.textContent=L('EN','中文')
$('map').after(lang)
lang.onclick=()=>{q.set('lang',L('en','zh'));q.set('animal',animals[current].id);location.replace('?'+q)}
const detail=document.createElement('div')
detail.id='detail';detail.hidden=true
detail.innerHTML='<b></b><span></span><br><a href="CREDITS.txt" target="_blank" rel="noopener">CC BY 4.0 · '+L('署名','Credits')+'</a><input type="range" min="0.62" max="1.5" step=".01" value="1" aria-label="Zoom">'
document.body.append(detail)
const range=detail.querySelector('input')
const colors={land:0xeeb36a,water:0x76deeb,air:0xb8b6ff},zones=L({land:'陆地',water:'海洋',air:'天空'},{land:'Land',water:'Sea',air:'Sky'})
const name=a=>L(a.name,a.en),lights=new T.MeshBasicMaterial({color:0xffefc2})
s.background=new T.Color(0x123038);s.fog=new T.Fog(0x123038,7,23)
s.add(new T.HemisphereLight(0xfff7ea,0xa3b9ce,2.3))
const key=new T.DirectionalLight(0xffeedc,2.8);key.position.set(2,6,3);s.add(key)
const fill=new T.DirectionalLight(0x9bcaff,1.25);fill.position.set(-4,2,-3);s.add(fill)
const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128
const ctx=shadowCanvas.getContext('2d'),grad=ctx.createRadialGradient(64,64,5,64,64,64)
grad.addColorStop(0,'#0009');grad.addColorStop(1,'#0000');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false})
const spacing=8,limit=(animals.length/2-1)*spacing
const walls=[]
const bays=animals.map((a,i)=>{
 const side=i%2?-1:1,z=-Math.floor(i/2)*spacing,ink=colors[a.habitat]
 const g=new T.Group();g.position.set(0,0,z);s.add(g)
 if(side===1){
  box(g,0x36525a,0,-.11,0,18,.2,8)
  box(g,0x122432,0,7,0,18,.2,8)
  box(g,0x886d42,0,6.68,-3.9,18,.42,.24)
  for(const x of [-1.9,1.9]){
   box(g,lights,x,6.81,0,.08,.05,7.7)
   box(g,0xb09561,x,0,0,.045,.012,7.99)
  }
  for(let j=-3;j<=3;j+=2)box(g,0x233d43,0,0,j,18,.01,.022)
 }
 box(g,0x16303b,side*8.9,3.5,0,.2,7,8)
 box(g,0x203e42,side*5.7,3.4,-3.94,6.4,6.8,.15)
 box(g,ink,side*2.56,3.32,-3.94,.1,6.65,.17)
 const rim=new T.MeshBasicMaterial({color:ink})
 for(const y of [.3,5.84])box(g,rim,side*8.76,y,0,.04,.06,7.84)
 tube(g,0x10252e,side*5.45,.27,0,2.85,.54)
 tube(g,rim,side*5.45,.53,0,2.8,.05)
 tube(g,0x4c6567,side*5.45,.59,0,2.75,.08)
 app.mesh(g,new T.PlaneGeometry(),shadow,side*5.45,.64,0,5,5,1).rotation.x=-Math.PI/2
 const yaw=-side*Math.PI/2
 sign(g,String(i+1).padStart(2,'0')+'   '+name(a),side*5.5,5.35,0,4.8,.86,yaw)
 sign(g,zones[a.habitat]+'   /   '+a.en,side*2.58,.46,0,2.85,.46,yaw)
 $('map').add(new Option(zones[a.habitat]+' · '+name(a),i))
 return {a,g,z,side,i}
})
for(const z of [4,-limit-4])walls.push(box(s,0x16303b,0,3.4,z,18,7,.25))
const saved=new T.Vector3(),fog=s.fog
let current=0,selected=null,angle=0,elevation=0,rate=1,seen=[]
try{seen=JSON.parse(localStorage.ancientSeen||'[]')}catch{}
function dispose(model){
 const resources=new Set()
 model.traverse(m=>{
  if(m.geometry)resources.add(m.geometry)
  for(const material of [m.material].flat().filter(Boolean)){
   resources.add(material)
   for(const prop of Object.values(material))if(prop?.isTexture)resources.add(prop)
  }
  if(m.skeleton)resources.add(m.skeleton)
 })
 resources.forEach(r=>{r.source?.data?.close?.();r.dispose()})
}
async function load(b){
 b.loading=true
 try{
  const {scene:model,animations}=await loader.loadAsync(b.a.id+'.glb')
  if(Math.abs((selected?saved:pos).z-b.z)>14){dispose(model);return}
  const root=new T.Group();root.add(model);model.rotation.y+=b.a.yaw*Math.PI/180-b.side*Math.PI/2
  root.updateMatrixWorld(true)
  model.traverse(m=>m.skeleton?.update())
  const bounds=new T.Box3().setFromObject(root,true),dim=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3())
  const k=Math.min(4.85/Math.max(dim.x,dim.z),3.85/dim.y)
  model.position.sub(centre);root.scale.setScalar(k)
  root.position.set(b.side*5.45,.66+dim.y*k/2+(b.a.habitat==='land'?0:.48),0)
  b.g.add(root);b.root=root;b.radius=Math.max(...dim.toArray())*k/2
  b.mixer=new T.AnimationMixer(model)
  if(animations.length)b.mixer.clipAction(animations[0]).play()
 }catch(e){b.failed=true;console.error(b.a.id,e)}
 finally{b.loading=false}
}
function leave(){
 if(!selected)return false
 pos.copy(saved)
 selected.g.attach(selected.root)
 walls.forEach(w=>w.visible=true)
 s.fog=fog
 selected=null;rate=1;detail.hidden=true;app.locked=false;$('stick').hidden=false
 return true
}
app.escape=leave
app.choose=i=>{
 leave();current=i
 const b=bays[i];pos.set(0,1.62,b.z);app.yaw=-b.side*Math.PI/2;app.pitch=.11;$('map').value=i
}
app.choose(Math.max(0,animals.findIndex(a=>a.id===q.get('animal'))))
app.valid=(x,z)=>Math.abs(x)<2.18&&z<3.45&&z>-limit-3.45
app.orbit=(dx,dy)=>{angle-=dx*.009;elevation=T.MathUtils.clamp(elevation+dy*.006,-.27,1.1)}
$('action').onclick=()=>{
 if(leave())return
 const b=bays[current]
 if(!b.root){b.failed=false;return}
 saved.copy(pos)
 s.attach(b.root)
 walls.forEach(w=>w.visible=false)
 s.fog=null
 selected=b;app.locked=true;$('stick').hidden=true
 angle=-b.side*Math.PI/2;elevation=.12;range.value=1;detail.hidden=false
 detail.querySelector('b').textContent=name(b.a)
 detail.querySelector('span').textContent=b.a.author
 if(!seen.includes(b.a.id))seen.push(b.a.id)
 try{localStorage.ancientSeen=JSON.stringify(seen)}catch{}
 app.hint(L('拖动环绕观察 · 滑块缩放','Drag to orbit · Slide to zoom'),2200)
}
$('extra').onclick=()=>{
 if(selected)rate=rate===1?.25:rate===.25?0:1
 else app.choose((current+1)%animals.length)
}
app.tick=dt=>{
 if(!selected){
  const index=Math.round(-pos.z/spacing)*2+(Math.sin(app.yaw)>0?1:0)
  if(index!==current){current=index;$('map').value=index}
 }else{
  const c=selected.root.getWorldPosition(new T.Vector3())
  const radius=selected.radius*1.92*Number(range.value)/Math.min(1,camera.aspect)
  camera.position.set(c.x+Math.sin(angle)*Math.cos(elevation)*radius,c.y+Math.sin(elevation)*radius,c.z+Math.cos(angle)*Math.cos(elevation)*radius)
  camera.lookAt(c)
 }
 for(const b of bays){
  const d=Math.abs(b.z-pos.z)
  b.g.visible=!selected&&d<25
  if(!selected&&d<=11&&!b.root&&!b.loading&&!b.failed)load(b)
  if(!selected&&d>14&&b.root){b.g.remove(b.root);dispose(b.root);b.root=b.mixer=null}
  if(b.root)b.mixer.update(dt*(b===selected?rate:1))
 }
 const b=bays[current]
 $('score').value=seen.length+'/'+animals.length
 $('action').textContent=selected?L('继续行走','Walk'):b.failed?L('重试','Retry'):b.root?L('观察 · ','Inspect · ')+name(b.a):L('展品加载中…','Loading…')
 $('extra').textContent=selected?(rate===1?L('慢放','Slow'):rate?L('暂停','Pause'):L('播放','Play')):L('下一件','Next')
}
app.start()
