import * as T from 'three'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {clipRange} from './culling.js'
import {fittings} from './model.js'

// One texel in the exterior rider atlas covers at least 1.32 mm. Weld
// coincident finish seams and limit the silhouette error to 0.25 mm.
// Leave the cockpit, deforming suits and loaded slicks at full precision.
export async function compactShadows(pack){
  if(!MeshoptSimplifier.supported)return
  await MeshoptSimplifier.ready
  const cache=new Map()
  pack.traverse(part=>{
    const g=part.geometry
    if(!part.isMesh||!part.layers.isEnabled(5)||!part.material.isMeshDepthMaterial||part.customDepthMaterial||
       !g.index||g.index.count<3*1024||g.attributes.position.usage!==T.StaticDrawUsage||g.hasAttribute('uv'))return
    const {position}=g.attributes
    let match=cache.get(position)
    if(!match||match.source!==g.index){
      const weld=MeshoptSimplifier.generatePositionRemap(position.array,3)
      const welded=g.index.array.map(i=>weld[i])
      const [index]=MeshoptSimplifier.simplify(welded,position.array,3,
        3*Math.ceil(welded.length/30),.00025,['ErrorAbsolute'])
      if(!index.length)return
      const [remap,n]=MeshoptSimplifier.compactMesh(index)
      const p=new T.BufferAttribute(new Float32Array(n*3),3)
      for(let i=0;i<remap.length;i++)if(remap[i]<n)p.copyAt(remap[i],position,i)
      const indices=n<65535&&index.BYTES_PER_ELEMENT>2?new Uint16Array(index):index
      match={source:g.index,position:p,index:new T.BufferAttribute(indices,1)}
      cache.set(position,match)
    }
    g.setAttribute('position',match.position).setIndex(match.index)
    // Each joint trims its own runs of the new triangle order.
    part.intersectsFrustum=clipRange(part,f=>f.intersectsObject(part))
  })
}

// At 70 px/m, 3 mm is a fifth of a pixel. Preserve the original normals,
// alloy, paint and baked skylight at each surviving vertex.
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

// Protect lettering on the paint and highlight edges on bare metal.
// Keep the original finishes and locked seams at intermediate distances.
// Only distant depth shells can discard subpixel fittings entirely.
function distantIndex(full,metal){
  const {position,uv,normal}=full.attributes,indices=full.index.array
  const target=3*Math.ceil(indices.length/15)
  const [index]=metal?
    MeshoptSimplifier.simplifyWithAttributes(indices,position.array,3,normal.array,3,[.004,.004,.004],null,
      target,.00063,['ErrorAbsolute','LockBorder']):uv?
    MeshoptSimplifier.simplifyWithAttributes(indices,position.array,3,uv.array,2,[.32,.32],null,
      target,.00068,['ErrorAbsolute','LockBorder']):
    MeshoptSimplifier.simplify(indices,position.array,3,target,.0013,['ErrorAbsolute','Prune'])
  return index.length&&index.length<indices.length?new T.BufferAttribute(index,1):full.index
}

function distantSurface(full,cache,metal){
  // Matching bikes can reuse the reduction without sharing paint or
  // baked light. The indexed positions and UV seams must both match.
  const {position,uv,normal}=full.attributes
  const attribute=metal?normal:uv
  let match=cache.get(position)
  if(!match||match.source!==full.index||match.attribute!==attribute){
    match={source:full.index,attribute,index:distantIndex(full,metal)}
    cache.set(position,match)
  }
  if(match.index===full.index)return full
  const low=new T.BufferGeometry()
  low.attributes=full.attributes
  low.boundingBox=full.boundingBox
  low.boundingSphere=full.boundingSphere
  return low.setIndex(match.index)
}

export async function distantFittings(root,lighting,cache=new Map()){
  if(!MeshoptSimplifier.supported)return
  await MeshoptSimplifier.ready
  const mat=fittings(T.DoubleSide),near=[],far=[]
  const surfaces=[],shells=[],levels=new Map()
  mat.userData.lighting=lighting
  root.traverse(parent=>{
    if(parent.isMesh){
      const {material,geometry}=parent
      const metal=parent.layers.isEnabled(0)&&geometry.hasAttribute('surface')&&!material.map
      if(material.transparent||!(metal||material.map||material.isMeshDepthMaterial)||
         !geometry.index||geometry.index.count<3*1024||geometry.attributes.position.usage!==T.StaticDrawUsage)return
      // The loaded tyre and its shadow use the same displaced surface.
      if(!levels.has(geometry))levels.set(geometry,distantSurface(geometry,cache,metal))
      const list=metal||geometry.hasAttribute('uv')?surfaces:shells
      list.push({part:parent,full:geometry,low:levels.get(geometry)})
      return
    }
    if(!parent.isGroup)return
    const parts=parent.children.filter(o=>o.isMesh&&o.layers.isEnabled(0)&&!o.customDepthMaterial&&
      !o.material.map&&!o.material.transparent&&o.geometry.index&&o.geometry.hasAttribute('skyAccess')&&
      o.geometry.attributes.position.usage===T.StaticDrawUsage)
    if(parts.length<2)return
    const shapes=parts.map(reduce).filter(Boolean)
    if(!shapes.length)return
    // A fairing reflection is only 192 pixels across. Its cube always
    // sees the assembled fittings, even when the helmet sees each bolt.
    // Paint, tyres and articulated parts keep their own draws.
    const assembly=new T.Mesh(mergeGeometries(shapes),mat)
    assembly.receiveShadow=true
    assembly.layers.set(3)
    for(const part of parts)part.layers.disable(3)
    parent.add(assembly)
    near.push(...parts)
    far.push(assembly)
  })
  // Keep the current detail through small head and suspension movements.
  let distant=false,medium=false
  return pixels=>{
    const simplify=pixels<(medium?298:264)
    if(simplify!==medium){
      medium=simplify
      for(const {part,full,low} of surfaces)part.geometry=medium?low:full
    }
    const next=pixels<(distant?75:65)
    if(next===distant)return
    distant=next
    for(const part of near){
      if(distant)part.layers.disable(0)
      else part.layers.enable(0)
    }
    for(const assembly of far){
      if(distant)assembly.layers.enable(0)
      else assembly.layers.disable(0)
    }
    for(const {part,full,low} of shells)part.geometry=distant?low:full
  }
}
