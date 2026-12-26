import * as T from 'three'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fittings} from './model.js'

// At 70 px/m, 3 mm is a fifth of a pixel. Preserve the original normals,
// alloy, paint and baked skylight at each surviving vertex. Keep liveries,
// slicks, optical surfaces and deforming leathers on their own shaders.
function reduce(part){
  const {geometry:g,material:m}=part
  const {position,normal,skyAccess,color,surface}=g.attributes
  const [index]=MeshoptSimplifier.simplify(g.index.array,position.array,3,
    3*Math.ceil(g.index.count/21),.003,['ErrorAbsolute','Prune'])
  if(!index.length)return
  const [remap,n]=MeshoptSimplifier.compactMesh(index)
  const dest=new T.BufferGeometry()
  const p=new T.BufferAttribute(new Float32Array(n*3),3)
  const v=new T.BufferAttribute(new Float32Array(n*3),3)
  const c=new T.BufferAttribute(new Float32Array(n*3),3)
  const f=new T.BufferAttribute(new Float32Array(n*2),2)
  const light=new T.BufferAttribute(new Uint8Array(n),1,true)
  for(let i=0;i<remap.length;i++){
    const j=remap[i]
    if(j>=n)continue
    p.copyAt(j,position,i)
    v.copyAt(j,normal,i)
    if(surface){
      c.copyAt(j,color,i)
      f.copyAt(j,surface,i)
    }else{
      c.setXYZ(j,m.color.r,m.color.g,m.color.b)
      f.setXY(j,m.roughness,m.metalness)
    }
    light.copyAt(j,skyAccess,i)
  }
  dest.setIndex(new T.BufferAttribute(index,1))
  dest.setAttribute('position',p).setAttribute('normal',v)
  dest.setAttribute('surface',f).setAttribute('color',c).setAttribute('skyAccess',light)
  return dest.applyMatrix4(part.matrix)
}

export async function distantFittings(root,lighting){
  if(!MeshoptSimplifier.supported)return
  await MeshoptSimplifier.ready
  const mat=fittings(),near=[],far=[]
  mat.side=T.DoubleSide
  mat.userData.lighting=lighting
  root.traverse(parent=>{
    if(!parent.isGroup)return
    const parts=parent.children.filter(o=>o.isMesh&&o.layers.isEnabled(0)&&!o.customDepthMaterial&&
      !o.material.map&&!o.material.transparent&&o.geometry.index&&o.geometry.hasAttribute('skyAccess')&&
      o.geometry.attributes.position.usage===T.StaticDrawUsage)
    if(parts.length<2)return
    const shapes=parts.map(reduce).filter(Boolean)
    if(!shapes.length)return
    const assembly=new T.Mesh(mergeGeometries(shapes),mat)
    assembly.receiveShadow=true
    assembly.visible=false
    parent.add(assembly)
    near.push(...parts)
    far.push(assembly)
  })
  // Keep the current detail through small head and suspension movements.
  let distant=false
  return pixels=>{
    const next=pixels<(distant?75:65)
    if(next===distant)return
    distant=next
    for(const part of near){
      // The near shadow atlas still uses the complete silhouette.
      if(distant)part.layers.disable(0)
      else part.layers.enable(0)
    }
    for(const assembly of far)assembly.visible=distant
  }
}

