// Browser-local imports or the optional localhost preview. Each animal owns its mixer and bones.
const WildMesh = (() => {
  const config = window.minestLocalModels || Object.create(null);
  const names = ['white-tailed-deer-buck','white-tailed-deer-doe','moose','black-bear','walking-brown-bear','red-deer-stag'];
  function storage(write,readOnly=false) {
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('minest-zoo-wildmesh-v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('models');
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result;
        const tx=db.transaction('models',write&&!readOnly?'readwrite':'readonly');
        const store=tx.objectStore('models');
        if(write)write(store);
        const keys=store.getAllKeys();
        tx.oncomplete=()=>{db.close();resolve(keys.result)};
        tx.onabort=()=>{db.close();reject(tx.error)};
      };
    });
  }
  const ready=window.minestLocalModels ? Promise.resolve() : storage().then(ids=>{
    for(const id of ids)if(names.includes(id))config[id]={browser:true};
  }).catch(()=>{});
  function validate(bytes) {
    const view=new DataView(bytes);
    if(view.getUint32(0,true)!==0x46546c67 || view.getUint32(4,true)!==2 ||
       view.getUint32(8,true)!==bytes.byteLength || view.getUint32(16,true)!==0x4e4f534a)throw Error('需要 GLB 2.0 文件');
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,view.getUint32(12,true))));
    if([...(doc.buffers||[]),...(doc.images||[])].some(x=>x.uri))throw Error('请使用内嵌贴图的模型');
    if(!doc.skins?.length || !doc.animations?.some(a=>a.name==='walk'))throw Error('缺少骨骼或行走动作');
  }
  document.addEventListener('DOMContentLoaded',async()=>{
    const panel=document.getElementById('wmPanel');
    if(!panel||window.minestLocalModels)return;
    panel.hidden=false;
    if(new URLSearchParams(location.search).has('wildmesh'))document.getElementById('help').hidden=false;
    const status=document.getElementById('wmStatus'),input=document.getElementById('wmInput');
    const reset=document.getElementById('wmReset');
    await ready;
    const count=Object.keys(config).length;
    status.textContent=count?'已启用 '+count+' 个模型':'当前使用园内原版模型';
    reset.hidden=!count;
    input.onchange=async()=>{
      const files=Array.from(input.files);
      if(!files.length)return;
      try{
        const records=new Map();
        for(const file of files){
          const id=file.name.replace(/\.glb$/i,'');
          if(!names.includes(id)||file.size>32*1024**2)throw Error('不支持的文件 '+file.name);
          const bytes=await file.arrayBuffer();
          validate(bytes);
          records.set(id,bytes);
        }
        if(records.has(names[1])&&!records.has(names[0])&&!config[names[0]])throw Error('请同时选择白尾鹿雄鹿模型');
        await storage(store=>records.forEach((bytes,id)=>store.put(bytes,id)));
        const first=records.has(names[1])?names[0]:records.keys().next().value;
        history.replaceState(null,"",location.pathname+'#visit='+first);
        location.reload();
      }catch(e){status.textContent='导入失败 · '+e.message;input.value=''}
    };
    reset.onclick=async()=>{
      try{await storage(store=>store.clear());location.reload()}
      catch(e){status.textContent=e.message}
    };
  });

  const patterns = {
    lieDown: /^liedown$/, getUp: /^getup$/, walk: /walk|步行/, idle: /idle|stand|待机/, run: /run|gallop|奔跑/,
    drink: /drink|饮水/, eat: /graze|grazing|eat|feed|进食/, rest: /sleep|rest|lying|趴下/
  };
  async function load(id) {
    await ready;
    const options = config[id];
    if (!options) return null;
    try {
      const loader=new THREE.GLTFLoader();
      let g;
      if(options.browser){
        let request;
        await storage(store=>{request=store.get(id)},true);
        validate(request.result);
        g=await new Promise((resolve,reject)=>loader.parse(request.result,'',resolve,reject));
      }else g=await loader.loadAsync('/_wildmesh/'+id+'.glb');
      const clips = {};
      for (const [key, pattern] of Object.entries(patterns)) {
        const name = options.clips?.[key];
        const clip = g.animations.find(c => c.duration > 0 &&
          (name ? c.name === name : pattern.test(c.name.toLowerCase())));
        if (clip) clips[key] = clip;
      }
      if (!clips.walk) throw Error('缺少行走动作');
      const model = new THREE.Group();
      const axis = new THREE.Group();
      axis.rotation.y = THREE.MathUtils.degToRad(options.yaw || 0);
      axis.add(g.scene);
      model.add(axis);
      model.wildClips = clips;
      model.name = 'WildMesh-'+id;
      for (const clip of [clips.walk,clips.run]) {
        const root = clip?.tracks.find(tr=>tr.name==='RigRoot.position');
        if (!root) continue;
        // FBX RigRoot uses centimetres and local Y forward.
        const v=root.values, dist=v[v.length-2]-v[1];
        if (dist>10) {
          clip.strideMetres=dist/100;
          for(let i=1;i<v.length;i+=3) v[i]=v[1];
        }
      }
      if (clips.idle) {
        const mixer=new THREE.AnimationMixer(g.scene);
        mixer.clipAction(clips.idle).play();
        mixer.update(0);
      }
      model.updateMatrixWorld(true);
      const box=model.wildBox=new THREE.Box3(), vertex=new THREE.Vector3();
      model.traverse(n=>{
        if (!n.isMesh) return;
        n.frustumCulled=false;
        // This zoo renders directly to a linear framebuffer, including its terrain maps.
        if(n.material.map)n.material.map.encoding=THREE.LinearEncoding;
        const pos=n.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          if(n.isSkinnedMesh)n.boneTransform(i,vertex);
          else vertex.fromBufferAttribute(pos,i);
          box.expandByPoint(vertex.applyMatrix4(n.matrixWorld));
        }
      });
      const size = box.getSize(new THREE.Vector3());
      if (!(size.y > 0 && Math.max(size.x,size.z)>0 && isFinite(size.length()))) throw Error('模型尺寸异常');
      if(id==='white-tailed-deer-buck' && config['white-tailed-deer-doe']){
        model.wildDoe=await load('white-tailed-deer-doe');
      }
      if(id==='red-deer-stag'){
        // Adapt the pack's lighter elk coat to warmer, darker red deer colouring.
        model.traverse(n=>{
          if(n.isMesh && /^(Body|Head)/.test(n.material.name))
            n.material.color.multiply(new THREE.Color(.71,.53,.44));
        });
      }
      return model;
    } catch (error) {
      console.warn('WildMesh 回退到原模型',id,error);
      return null;
    }
  }
  function clone(model) {
    const copy = model.clone(true);
    if (!model.wildClips) return copy;
    copy.wildClips = model.wildClips;
    copy.wildBox = model.wildBox;
    const nodes = new Map();
    function pair(a,b) {
      nodes.set(a,b);
      a.children.forEach((child,i)=>pair(child,b.children[i]));
    }
    pair(model,copy);
    for (const [a,b] of nodes) if (a.isSkinnedMesh) {
      b.skeleton = a.skeleton.clone();
      b.skeleton.bones = a.skeleton.bones.map(bone=>nodes.get(bone));
      b.bind(b.skeleton,a.bindMatrix);
    }
    return copy;
  }
  function animator(model,p) {
    const clips = model.wildClips;
    if (!clips) return null;
    const mixer = new THREE.AnimationMixer(model.children[0].children[0]);
    const axis=model.children[0], v=new THREE.Vector3(), probes=[];
    // Track the lowest paw/hoof vertices in model space, independent of camera and terrain.
    model.parent?.updateWorldMatrix(true,false); model.updateMatrixWorld(true);
    const inverse=new THREE.Matrix4().copy(model.matrixWorld).invert();
    model.traverse(mesh=>{
      if(!mesh.isSkinnedMesh)return;
      const pos=mesh.geometry.attributes.position, ids=[];
      for(let i=0;i<pos.count;i++){
        mesh.boneTransform(i,v).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
        if(v.y<model.wildBox.min.y+.09)ids.push(i);
      }
      if(ids.length)probes.push({mesh,ids});
    });
    let current,last,x,z,phase,offset=0;
    return t=>{
      const dt=Math.max(0,Math.min(.2,t-(last??t)));
      last=t;
      const dist=Math.hypot((p.x??0)-(x??p.x??0),(p.z??0)-(z??p.z??0));
      x=p.x;z=p.z;
      const moving=dt ? dist>.001*dt : (p.moving??1)>.06;
      const want=moving ? (dist>dt*model.scale.x*2.65 && dt?'run':'walk') :
        ({'吃草':'eat','觅食':'eat','饮水':'drink','休息':'rest'}[p.action]||'idle');
      let state=want;
      const done=current && current.time>=current.getClip().duration;
      if(want==='rest' && clips.lieDown && phase && phase!=='rest' && !(phase==='lieDown'&&done))state='lieDown';
      if(!moving && want!=='rest' && clips.getUp && (phase==='rest'||phase==='getUp'&&!done))state='getUp';
      const drinking=state==='drink' && !clips.drink && clips.eat;
      const clip=clips[state]||drinking||(!moving&&clips.idle)||clips.walk;
      const next=mixer.clipAction(clip);
      if(current!==next){
        next.reset().play();
        const once=state==='lieDown'||state==='getUp';
        next.clampWhenFinished=once;
        if(once)next.setLoop(THREE.LoopOnce,1);
        else if(!current||moving)next.time=Math.abs(p.seed||0)%1*clip.duration;
        if(current){current.fadeOut(.18);next.fadeIn(.18)}
        current=next;
      }
      phase=state;
      const length=(clip.strideMetres||1.5)*model.scale.x;
      next.timeScale=clip===clips.walk||clip===clips.run ?
        (moving&&dt?Math.min(3,dist*clip.duration/(dt*length)):0):
        (state==='getUp'?3:state==='lieDown'?1.7:1);
      if(drinking){
        // Hold the head-down part of the feeding take at the bank.
        next.timeScale=0;
        next.time=clip.duration*(.50+.045*Math.sin(t*1.9+(p.seed||0)));
      }
      mixer.update(dt);
      if(!probes.length)return;
      axis.position.y=0;
      model.parent?.updateWorldMatrix(true,false); model.updateMatrixWorld(true);
      inverse.copy(model.matrixWorld).invert();
      let floor=Infinity;
      for(const {mesh,ids} of probes)for(const i of ids){
        mesh.boneTransform(i,v).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
        floor=Math.min(floor,v.y);
      }
      const dy=Math.max(-.2,Math.min(.2,model.wildBox.min.y-floor));
      offset+=((Number.isFinite(dy)?dy:0)-offset)*(1-Math.exp(-35*dt));
      axis.position.y=offset;
    };
  }
  return {load,clone,animator};
})();
