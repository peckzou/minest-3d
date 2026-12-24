// animaJS 动物接入层。沿用 WildMesh 的 load / clone / animator 接口，
// 主园、主题馆和野生动物园共用。用户自行导入的 WildMesh 模型优先。
// 载入失败时返回 null，页面回到原版模型。网址加 ?anima=0 可看原版。
(() => {
  // 园内 ID=animaJS 物种，同名时省略。与 scripts/anima-pack.py 保持一致。
  const keys=Object.fromEntries(`red-deer-stag=red-deer fallow-deer roe-deer sika-deer moose=eurasian-elk reindeer
    chamois mouflon asian-water-buffalo=water-buffalo wild-boar gray-wolf=wolf walking-brown-bear=brown-bear
    eurasian-lynx=lynx european-wildcat=wildcat raccoon red-fox european-badger=badger pine-marten winter-stoat=stoat
    mountain-hare european-brown-hare=brown-hare european-hedgehog=hedgehog red-squirrel barn-owl tawny-owl
    eurasian-eagle-owl=eagle-owl peregrine-falcon=peregrine grey-heron white-stork common-kingfisher=kingfisher
    mallard-duck=mallard white-swan=mute-swan canada-goose barn-swallow ring-necked-pheasant=pheasant
    peacock=indian-peacock wild-turkey=turkey`.split(/\s+/).map(v=>{const [id,key]=v.split('=');return [id,key||id]}));
  // 水鸟在园内沿岸行走。步幅按腿长取值，单位是 animaJS 的米。
  const shore={mallard:.2,'mute-swan':.36,'canada-goose':.27};
  if(new URLSearchParams(location.search).get('anima')==='0')return;
  const base=new URL('anima/',document.currentScript.src).href;
  const {load,clone,animator}=WildMesh,kits=new Map(),tau=Math.PI*2;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const still=()=>{};
  let motion;
  function library(){
    return motion??=new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.src=base+'motion.js';
      s.onload=()=>window.AnimaMotion?resolve(window.AnimaMotion):reject(Error('运动代码未就绪'));
      s.onerror=()=>reject(Error('运动代码载入失败'));
      document.head.append(s);
    }).catch(e=>{motion=null;throw e});
  }
  // 园内直接输出线性帧缓冲，贴图也按原值使用。顶点色在这里转成同一种编码。
  const curve=v=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;
  // 园内的白鼬是冬毛。棕色部分改白，保留黑色的尾尖、眼和鼻。
  function winter(out,i){
    const v=Math.max(out[i],out[i+1],out[i+2]),k=clamp((v-.2)/.12,0,1);
    for(const [j,c] of [.95,.94,.9].entries())out[i+j]+=(c*(.8+.2*v)-out[i+j])*k;
  }
  // 地面姿态不使用伸直的飞行颈。
  function tidy(pose){if(pose.transforms?.neckAir)pose.transforms.neckAir=null;return pose}
  function prepare(gltf,id){
    const materials=new Set();
    for(const scene of gltf.scenes)scene.traverse(n=>{
      if(!n.isMesh)return;
      const a=n.geometry.attributes.color,out=new Float32Array(a.count*3);
      const v=a.isInterleavedBufferAttribute?a.data.array:a.array;
      const range=!a.normalized?1:v instanceof Uint8Array?255:65535;
      for(let i=0;i<a.count;i++){
        out[i*3]=curve(a.getX(i)/range);out[i*3+1]=curve(a.getY(i)/range);out[i*3+2]=curve(a.getZ(i)/range);
        if(id==='winter-stoat')winter(out,i*3);
      }
      n.geometry.setAttribute('color',new THREE.Float32BufferAttribute(out,3));
      materials.add(n.material);
    });
    for(const m of materials){
      // 与园内其他动物相同的少量自发光，避免背光面发黑。
      m.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
          'totalEmissiveRadiance+=diffuseColor.rgb*.15;');
      };
      m.roughness=.86;m.metalness=0;
      m.dispose=still;
    }
  }
  async function build(id){
    const [A,bytes]=await Promise.all([library(),fetch(base+id+'.glb').then(r=>{
      if(!r.ok)throw Error('HTTP '+r.status);
      return r.arrayBuffer();
    })]);
    const gltf=await new Promise((ok,no)=>new THREE.GLTFLoader().parse(bytes,'',ok,no));
    prepare(gltf,id);
    const animal=A.insectLibrary({scenes:[gltf.scenes[0]]},{scenes:[gltf.scenes[1]]}).get(keys[id]);
    // 网格和材质由全园共享并常驻，单只动物卸载时不释放。
    const box=new THREE.Box3(),part=new THREE.Box3();
    for(const lod of [animal,animal.distant])for(const p of lod.parts){
      p.geo.dispose=still;
      p.geo.computeBoundingBox();
    }
    if(animal.anchors.skin)box.copy(animal.parts[0].geo.boundingBox);
    else{
      // 鸟由多个部件拼成，尾屏和翅膀平时收起，按实际姿态量尺寸。
      const flying=id==='barn-swallow',world={profiles:A.wildlifeProfiles,time:0,site:{},get:still,getPatch:still};
      const actor=idle(animal.key,0);
      if(flying){actor.y=3;actor.wing=1}
      const herd=A.makeAnimalGroup(new THREE.Group(),animal,1);
      const flat=A.makeSurface(),deep=A.makeSurface({height:()=>-50});
      herd.reset();
      herd.place(tidy(A.makeWildlifePose({world,actor,model:animal,ground:flat,water:deep})(0)));
      herd.finish();
      const m=new THREE.Matrix4();
      for(const {mesh} of herd.parts)for(let i=0;mesh.visible&&i<mesh.count;i++){
        mesh.getMatrixAt(i,m);
        box.union(part.copy(mesh.geometry.boundingBox??mesh.geometry.computeBoundingBox()??mesh.geometry.boundingBox).applyMatrix4(m));
      }
      if(flying)box.translate(new THREE.Vector3(0,-3,0));
      herd.dispose();
    }
    // animaJS 朝向 +X，园内模型朝向 +Z。
    const {min,max}=box;
    const wildBox=new THREE.Box3(new THREE.Vector3(-max.z,min.y,min.x),new THREE.Vector3(-min.z,max.y,max.x));
    return {A,id,animal,wildBox};
  }
  function idle(key,phase){
    return {key,id:1,x:0,z:0,y:0,heading:0,vx:0,vy:0,vz:0,turnRate:0,phase,stridePhase:phase/tau,
      state:'idle',since:0,until:0,calmAt:0,hunger:.5,energy:1,age:1,moving:0,distance:0,wing:0,bank:0,pitch:0,
      alert:0,scale:1,rigScale:1,rigLength:1,grewFrom:null,active:true,hidden:false,removed:false,aloft:false,
      target:null,patch:null,carry:null,captor:null,mate:null,attack:null,hop:null,climb:null,launch:null};
  }
  function template(kit){
    const model=new THREE.Group();
    model.name='animaJS-'+kit.id;
    model.wildClips={anima:kit};
    model.wildBox=kit.wildBox;
    return model;
  }
  WildMesh.load=async id=>{
    const imported=await load(id);
    if(imported||!Object.hasOwn(keys,id))return imported;
    if(!kits.has(id))kits.set(id,build(id));
    try{return template(await kits.get(id))}
    catch(e){kits.delete(id);console.warn('animaJS 回退到原模型',id,e);return null}
  };
  WildMesh.clone=model=>model.wildClips?.anima?template(model.wildClips.anima):clone(model);

  // 取得当帧相机，用于远近层级和视锥剔除。
  // 本文件先于 three 载入，临时对象等到首次使用再建。
  let eye,frustum,vp,sphere,inverse,fit,hooked=null,seen=false;
  function scratch(){
    if(eye)return;
    eye=new THREE.Vector3();frustum=new THREE.Frustum();sphere=new THREE.Sphere();
    vp=new THREE.Matrix4();inverse=new THREE.Matrix4();fit=new THREE.Matrix4();
  }
  function watch(node){
    while(node.parent)node=node.parent;
    if(!node.isScene||node===hooked)return;
    hooked=node;
    const before=node.onBeforeRender;
    node.onBeforeRender=function(renderer,scene,camera,...rest){
      if(camera.isPerspectiveCamera){
        eye.setFromMatrixPosition(camera.matrixWorld);
        frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
        seen=true;
      }
      before.call(this,renderer,scene,camera,...rest);
    };
  }

  WildMesh.animator=(model,p)=>{
    const kit=model.wildClips?.anima;
    if(!kit)return animator(model,p);
    scratch();
    const {A,animal}=kit,key=animal.key,flying=key==='barn-swallow';
    const profile=shore[key]?{...A.wildlifeProfiles[key],speed:shore[key]/.76}:A.wildlifeProfiles[key];
    const holder=model.parent,scale=model.scale.x,seed=p.seed||0,phase=((seed%tau)+tau)%tau;
    const actor=idle(key,phase);
    // 动物的行为由动物园决定，这里只提供姿态求解需要的查询。
    const world={profiles:{...A.wildlifeProfiles,[key]:profile},time:0,site:{hour:14,weather:'sun',season:'summer'},
      get:()=>undefined,getPatch:()=>undefined};
    // 采样坐标是园内坐标除以体型比例，这样步幅、关节和脚底用同一单位。
    // 飞鸟下方留出固定净空，避免触发着陆收翅。
    const clear=3,ground=A.makeSurface({height:(x,z)=>{
      if(flying)return holder.position.y/scale-clear;
      const at=holder.userData.floorAt;
      return (at?at(x*scale,z*scale):holder.position.y)/scale;
    }});
    const water=shore[key]?A.makeSurface({height:()=>holder.position.y/scale-50}):ground;
    if(flying){actor.y=clear;actor.wing=1}
    const sample=A.makeWildlifePose({world,actor,model:animal,ground,water});
    const stage=new THREE.Group(),view={eye:new THREE.Vector3(),nearSpans:13,closeSpans:0,visible:()=>true};
    stage.matrixAutoUpdate=false;
    model.add(stage);
    const herd=A.makeAnimalGroup(stage,animal,1);
    // 页面有三种卸载路径，都会释放几何体。借这个空网格一并释放骨骼贴图。
    const sentinel=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial());
    sentinel.visible=false;
    let gone=false;
    sentinel.geometry.addEventListener('dispose',()=>{
      if(gone)return;
      gone=true;queueMicrotask(()=>herd.dispose());
    });
    stage.add(sentinel);
    const contacts=animal.anchors.skin?holder.userData.contacts=
      Array.from({length:4},()=>({n:1,planted:false,x:0,z:0,dx:0,dz:0,terrain:0})):null;
    const speeds=[profile.speed*1.418,profile.speed*2.941];
    let last=null,x=0,z=0,yaw=0,speed=0,turn=0,pace=0;

    function behave(t,moving){
      let state='idle',until=0;
      if(moving)state='roam';
      else if(p.wild){
        const wait=(p.wait||0)+seed;
        if(p.action==='休息'&&wait>t){
          // 狼有时坐着休息。
          state=key==='wolf'&&seed%1<.35?'rest':'sleep';until=wait;
          actor.hunger=.3;
        }else if(p.action==='吃草'||p.action==='饮水')state='eat';
        else if(p.action==='觅食')state='forage';
      }
      actor.until=until;
      actor.alert=state==='idle'&&Math.sin(t*.37+seed*3)>.35?.7:0;
      if(state!==actor.state){actor.state=state;actor.since=t}
    }
    return t=>{
      if(gone)return;
      const px=(p.x??0)/scale,pz=(p.z??0)/scale,dt=last==null?0:t-last;
      if(last==null||dt<0||dt>.25){
        // 首帧或离开视野后回来，重新起步。
        speed=turn=0;x=px;z=pz;yaw=p.yaw;
      }else if(dt>0){
        const dist=Math.hypot(px-x,pz-z),dyaw=wrap(p.yaw-yaw),k=1-Math.exp(-9*dt);
        speed+=(Math.min(dist/dt,profile.dash)-speed)*k;
        turn+=(clamp(-dyaw/dt,-3,3)-turn)*k;
        actor.distance+=dist;
        // 速度在换步态的界线附近来回时，保持原步态。
        while(pace<2&&speed>speeds[pace]*1.06)pace++;
        while(pace>0&&speed<speeds[pace-1]*.94)pace--;
        const shown=clamp(speed,pace?speeds[pace-1]*1.001:0,pace<2?speeds[pace]*.999:Infinity);
        behave(t,speed>.06);
        const tread=Math.hypot(dist,dyaw*A.pivotRadius(profile));
        actor.stridePhase+=tread/A.strideLength(key,profile,actor.state,shown);
        actor.heading=Math.PI/2-p.yaw;
        actor.vx=Math.cos(actor.heading)*shown;actor.vz=Math.sin(actor.heading)*shown;
        actor.turnRate=turn;actor.moving=shown;
        if(flying)actor.bank=clamp(-.154*turn,-.472,.472);
        x=px;z=pz;yaw=p.yaw;
      }
      last=t;
      actor.x=px;actor.z=pz;actor.heading=Math.PI/2-p.yaw;
      p.poseDrop=(p.rest||0)*(p.actual||p.height)*.3;

      watch(holder);
      const parent=holder.parent;
      if(parent&&seen){
        const size=animal.radius*scale;
        sphere.center.copy(holder.position).applyMatrix4(parent.matrixWorld);
        sphere.radius=size*1.7+1;
        stage.visible=frustum.intersectsSphere(sphere);
        if(!stage.visible)return;
        view.eye.copy(eye).applyMatrix4(inverse.copy(parent.matrixWorld).invert()).divideScalar(scale);
      }
      const pose=tidy(sample(t));
      // 姿态已在园内坐标中求好，抵消外层的位置、朝向和缩放。
      holder.updateMatrix();model.updateMatrix();
      stage.matrix.multiplyMatrices(holder.matrix,model.matrix).invert().multiply(fit.makeScale(scale,scale,scale));
      stage.matrixWorldNeedsUpdate=true;
      const root=herd.root;
      root.parent=null;
      herd.reset(seen?view:null);herd.place(pose);herd.finish();
      root.parent=stage;
      if(contacts&&pose.paws){
        const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
        contacts.forEach((f,i)=>{
          const paw=pose.paws[i],dx=(paw.position.x-px)*scale,dz=(paw.position.z-pz)*scale;
          f.planted=paw.planted;f.x=dx*c-dz*s;f.z=dx*s+dz*c;
          f.terrain=paw.position.y*scale-holder.position.y;
        });
      }
    };
  };
})();
