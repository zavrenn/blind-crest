import * as T from 'three'
import {Batch} from './geometry.js'
import {terrainBounds} from './culling.js'
import {roadSurface} from './landscape.js'
import {streets} from './village.js'
import {raceFurniture} from './raceday.js'
import {planting} from './vegetation.js'
import {audience} from './spectators.js'

export const sectionLength=80

// Keep textures, materials and moving objects on the renderer. The
// builder produces only the static buffers and bounds of a stretch of road.
export function buildSection(from,{heights,finishes}){
  const to=from+sectionLength
  const meshes=[],ridges=[]
  const section={ridges,add(name,geometry){
    if(!geometry)return
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    const attributes=Object.entries(geometry.attributes).map(([key,a])=>[key,a.array,a.itemSize])
    meshes.push({name,attributes,index:geometry.index.array,box:geometry.boundingBox,sphere:geometry.boundingSphere,
      detailCount:geometry.userData.detailCount,leaves:geometry.userData.leaves,blocks:terrainBounds(geometry)})
  }}
  const batch={}
  for(const key of finishes)batch[key]=new Batch()
  roadSurface(section,heights,from,to)
  streets(section,batch,from,to,heights)
  raceFurniture(section,batch,from,to,heights)
  audience(section,batch,from,to,heights)
  for(const [name,b] of Object.entries(batch)){
    const leaves=b.leaves&&b.appendBands(b.leaves)
    const geometry=b.geometry()
    if(leaves)geometry.userData.leaves=leaves
    // Painted fittings only use the vertex colour. Their many small
    // faces would otherwise carry a second, unused coordinate buffer.
    if(name==='trim')geometry?.deleteAttribute('uv')
    if(b.heights&&geometry)geometry.setAttribute('wallHeight',new T.Float32BufferAttribute(b.heights,1))
    section.add(name,geometry)
  }
  const grove=planting(section,from,to,heights)
  return {from,meshes,ridges,grove,marshal:section.marshal}
}

export function buffers({meshes,ridges}){
  const transfer=ridges.map(a=>a.buffer)
  for(const mesh of meshes){
    transfer.push(mesh.index.buffer)
    if(mesh.blocks)transfer.push(mesh.blocks.buffer)
    for(const [,array] of mesh.attributes)transfer.push(array.buffer)
  }
  return transfer
}
