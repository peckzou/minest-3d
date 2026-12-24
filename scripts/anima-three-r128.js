// animaJS 面向 three r185。这里补齐动物园所用 r128 缺少的接口。
const three=(()=>{
  const T=THREE
  const get=['getX','getY','getZ','getW'],set=['setX','setY','setZ','setW']
  const unit=a=>{
    const v=a.isInterleavedBufferAttribute?a.data.array:a.array
    return !a.normalized?1:v instanceof Uint8Array?255:v instanceof Uint16Array?65535:
      v instanceof Int8Array?127:v instanceof Int16Array?32767:1
  }
  for(const C of [T.BufferAttribute,T.InterleavedBufferAttribute]){
    C.prototype.getComponent??=function(i,c){return this[get[c]](i)/unit(this)}
    C.prototype.setComponent??=function(i,c,v){return this[set[c]](i,v*unit(this))}
  }
  T.BufferAttribute.prototype.clearUpdateRanges??=function(){this.updateRange.count=-1}
  T.BufferAttribute.prototype.addUpdateRange??=function(offset,count){
    this.updateRange.offset=offset;this.updateRange.count=count
  }
  T.Object3D.prototype.removeFromParent??=function(){this.parent?.remove(this);return this}
  const translate=T.Matrix4.prototype.makeTranslation
  T.Matrix4.prototype.makeTranslation=function(x,y,z){
    return x.isVector3?translate.call(this,x.x,x.y,x.z):translate.call(this,x,y,z)
  }
  // r128 要求在材质上声明蒙皮。同一材质只建一份，供全部个体共用。
  const skins=new WeakMap()
  function skinned(m){
    if(!skins.has(m)){
      const c=m.clone()
      c.skinning=true
      c.onBeforeCompile=m.onBeforeCompile
      c.dispose=m.dispose
      skins.set(m,c)
    }
    return skins.get(m)
  }
  class SkinnedMesh extends T.SkinnedMesh{
    constructor(geometry,material){super(geometry,skinned(material))}
  }
  return {...T,SkinnedMesh,DetachedBindMode:'detached'}
})();
