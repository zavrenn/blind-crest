import * as T from 'three'
import {Batch} from './geometry.js'
import {terrainBounds} from './culling.js'
import {roadSurface} from './landscape.js'
import {streets} from './village.js'
import {raceFurniture} from './raceday.js'
import {planting} from './vegetation.js'
import {audience} from './spectators.js'

export const sectionLength=80

// Keep positions and UVs at full precision. Four 16-bit components give
// an aligned fetch even on GPUs without three-component short formats.
function attribute(name,key,{array,itemSize,count}){
  if(key==='normal'){
    const data=new Int16Array(4*count)
    for(let i=0,j=0;i<array.length;i+=3,j+=4){
      data[j]=Math.round(array[i]*32767)
      data[j+1]=Math.round(array[i+1]*32767)
      data[j+2]=Math.round(array[i+2]*32767)
    }
    return [key,data,4,true]
  }
  // Sunlit paint can exceed one. The road carries lane widths here too.
  if(key==='color'&&name!=='road'&&typeof Float16Array!=='undefined'){
    const data=new Float16Array(4*count)
    for(let i=0,j=0;i<array.length;i+=3,j+=4){
      data[j]=array[i]
      data[j+1]=array[i+1]
      data[j+2]=array[i+2]
      data[j+3]=1
    }
    return [key,data,4]
  }
  return [key,array,itemSize]
}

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
    const attributes=Object.entries(geometry.attributes).map(([key,a])=>attribute(name,key,a))
    meshes.push({name,attributes,index:geometry.index.array,box:geometry.boundingBox,sphere:geometry.boundingSphere,
      detailCount:geometry.userData.detailCount,leaves:geometry.userData.leaves,blocks:terrainBounds(geometry)})
  },nextPlot(){
    // Keep successive plot uploads near 4 MiB, allowing the last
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
