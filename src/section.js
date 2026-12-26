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
  const batch={}
  for(const key of finishes)batch[key]=new Batch()
  const section={ridges,add(name,geometry){
    if(!geometry)return
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    const attributes=Object.entries(geometry.attributes).map(([key,a])=>[key,a.array,a.itemSize])
    meshes.push({name,attributes,index:geometry.index.array,box:geometry.boundingBox,sphere:geometry.boundingSphere,
      detailCount:geometry.userData.detailCount,leaves:geometry.userData.leaves,blocks:terrainBounds(geometry)})
  },nextPlot(){
    // Keep successive plot uploads near 5 MiB, allowing the last
    // house in a terrace batch to finish without splitting its faces.
    if(batch.trim.vertices.length<3*128000)return
    finish('trim',batch.trim)
    batch.trim=new Batch()
  }}
  function finish(name,b){
    const leaves=b.leaves&&b.appendBands(b.leaves)
    // Painted fittings only use vertex colour. Avoid allocating a
    // second, unused coordinate buffer for their many small faces.
    if(name==='trim')b.uv.length=0
    const geometry=b.geometry()
    if(leaves)geometry.userData.leaves=leaves
    if(b.heights&&geometry)geometry.setAttribute('wallHeight',new T.Float32BufferAttribute(b.heights,1))
    section.add(name,geometry)
  }
  roadSurface(section,heights,from,to)
  streets(section,batch,from,to,heights)
  raceFurniture(section,batch,from,to,heights)
  audience(section,batch,from,to,heights)
  for(const [name,b] of Object.entries(batch))finish(name,b)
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
