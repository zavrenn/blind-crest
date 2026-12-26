import * as T from 'three'
import {FINISH,station} from './track.js'
import {terrain} from './terrain.js'
import {landscape} from './landscape.js'
import {village} from './village.js'
import {vegetation} from './vegetation.js'
import {raceDay} from './raceday.js'
import {spectators,chequeredFlag} from './spectators.js'
import {buildSection,sectionLength as size} from './section.js'

// Only one job in flight. A restart or a jump into practice supersedes
// the old route immediately, without building a queue of obsolete meshes.
function lookAhead(survey){
  const ready=new Map()
  let worker,wanted=[],busy=false
  function request(){
    if(busy||!worker)return
    const next=wanted.find(id=>!ready.has(id))
    if(next===undefined)return
    busy=true
    worker.postMessage(next)
  }
  if(typeof Worker!=='undefined'){
    try{
      worker=new Worker(new URL('./scenery.worker.js',import.meta.url),{type:'module'})
      worker.onmessage=({data})=>{
        busy=false
        if(wanted.includes(data.from))ready.set(data.from,data)
        request()
      }
      worker.onerror=()=>{
        worker.terminate()
        worker=null
      }
      worker.postMessage(survey)
    }catch{
      worker?.terminate()
      worker=null
    }
  }
  return {
    get upcoming(){return ready.get(wanted[0])},
    prepare(ids){
      wanted=ids
      for(const [id,data] of ready)if(!wanted.includes(id)){
        for(const part of data.meshes)part.mesh?.geometry.dispose()
        ready.delete(id)
      }
      request()
    },
    async prime(ids){
      this.prepare(ids)
      while(worker&&busy&&wanted===ids)await new Promise(requestAnimationFrame)
    },
    take(id){
      const data=ready.get(id)
      ready.delete(id)
      return data??buildSection(id,survey)
    }
  }
}

function assemble(part,materials){
  const {name,attributes,index,box,sphere}=part
  const g=new T.BufferGeometry()
  for(const [key,array,n,normalized] of attributes)g.setAttribute(key,new T.BufferAttribute(array,n,normalized))
  g.setIndex(new T.BufferAttribute(index,1))
  g.boundingBox=new T.Box3().copy(box)
  g.boundingSphere=new T.Sphere().copy(sphere)
  g.userData.blocks=part.blocks
  if(part.leaves)g.userData.leaves=part.leaves
  if(part.detailCount){
    g.userData.detailCount=part.detailCount
    g.setDrawRange(0,part.detailCount)
  }
  const mesh=new T.Mesh(g,materials[name==='marshal'?'crowd':name])
  mesh.receiveShadow=true
  mesh.castShadow=name!=='road'&&name!=='turf'&&name!=='window'
  if(name==='window')mesh.layers.set(4)
  if(name==='crowd'||name==='marshal')mesh.customDepthMaterial=materials.crowdDepth
  if(name==='flag'){
    mesh.customDepthMaterial=materials.flagDepth
    g.boundingBox.expandByScalar(.61)
    g.boundingSphere.radius+=.61
  }
  return mesh
}

// A zero-length draw binds the real index and vertex buffers without
// shading the mesh. Send the next worker result one mesh at a time,
// before the first visible frame or a lighting pass needs the section.
export function stageSection(renderer,materials){
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const camera=new T.OrthographicCamera()
  const proxy=new T.Mesh(undefined,new T.MeshDepthMaterial())
  proxy.frustumCulled=false
  return data=>{
    if(!data)return
    const part=data.meshes.find(p=>!p.mesh)
    if(!part)return
    part.mesh=assemble(part,materials)
    const g=part.mesh.geometry
    proxy.geometry=g
    g.setDrawRange(0,0)
    const last=renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    try{renderer.render(proxy,camera)}
    finally{
      renderer.setRenderTarget(last)
      g.setDrawRange(0,part.detailCount??Infinity)
    }
  }
}

// Streamed finishes can first appear well into a race. Compile them
// with the opening scene, borrowing the worker's actual vertex layout
// so the packed colour variant matches the later draw.
export function courseShaders(world,materials){
  const missing=new Set(Object.values(materials).filter(m=>m?.isMaterial&&!m.isMeshDepthMaterial))
  let layout
  world.traverse(({material,geometry})=>{
    missing.delete(material)
    if(material?.vertexColors&&material!==materials.road&&!geometry.userData.shared)layout??=geometry
  })
  const group=new T.Group()
  for(const material of missing)group.add(new T.Mesh(layout,material))
  return group
}

export async function mountainCourse(world,moving,maps,frontages,renderer){
  const meeting=raceDay()
  const trees=vegetation(maps,renderer)
  const hills=await terrain(moving,maps,meeting.time,trees.branches)
  const surfaces=landscape(maps,hills.cover),town=village(maps,frontages),crowd=spectators()
  const materials={...town,...crowd,...meeting,...surfaces,...trees.materials}
  const stream=lookAhead({finishes:Object.keys(town),heights:hills.heights})
  const stage=stageSection(renderer,materials)
  const sections=new Map()
  const solidDepth=new T.MeshDepthMaterial({colorWrite:false})
  world.userData.revision=0
  function build(from){
    const section=new T.Group()
    const {meshes:parts,ridges,marshal,grove}=stream.take(from)
    // A timing point can become the next grid without leaving the stream.
    // Keep temporary officials separate from the permanent Grandstand.
    const post=marshal&&marshal.finish!==FINISH?new T.Group():null
    if(post)moving.add(post)
    for(const part of parts){
      const parent=post&&part.name==='marshal'?post:section
      parent.add(part.mesh??assemble(part,materials))
    }
    const wave=marshal&&chequeredFlag(post??section,marshal)
    trees.build(section,grove)
    // Only depth reaches the lighting pass. Keep the animated cutouts
    // for foliage, flags and spectators when disabling colour writes.
    for(const mesh of section.children){
      if(!mesh.castShadow)continue
      if(mesh.customDepthMaterial)mesh.customDepthMaterial.colorWrite=false
      else if(!mesh.material.alphaTest)mesh.customDepthMaterial=solidDepth
    }
    world.add(section)
    const surface=section.children.find(mesh=>mesh.material===surfaces.road)
    sections.set(from,{section,ridges,wave,surface,post,finish:marshal?.finish})
  }
  let centre=-Infinity
  function windowAt(s){
    const next=Math.floor(s/size)*size
    const ids=new Set()
    for(let i=-3;i<=13;i++)ids.add(station(next+i*size))
    return ids
  }
  function lookDownCourse(){
    stream.prepare([station(centre+14*size),station(centre+15*size)])
  }
  // A grid or practice jump can replace the whole window. Give the worker the
  // new route before starting the clock, reserving synchronous construction
  // for the initial load and browsers without workers.
  function prepare(s){
    const missing=Array.from(windowAt(s)).filter(id=>!sections.has(id))
    if(missing.length)return stream.prime(missing)
    // Switching back before a preview finishes leaves the centre unchanged.
    // Drop the obsolete requests and resume streaming ahead of this grid.
    lookDownCourse()
  }
  function load(s){
    hills.update(s)
    const next=Math.floor(s/size)*size
    if(next===centre)return stage(stream.upcoming)
    centre=next
    const keep=windowAt(s)
    for(const [id,{section,post}] of sections){
      if(keep.has(id))continue
      world.remove(section)
      if(post){
        moving.remove(post)
        for(const obj of post.children)obj.geometry.dispose()
      }
      for(const obj of section.children)if(!obj.geometry.userData.shared)obj.geometry.dispose()
      sections.delete(id)
    }
    for(const id of keep)if(!sections.has(id))build(id)
    lookDownCourse()
    // Discard the old visibility list as a unit with the section.
    world.userData.surfaces=null
    world.userData.ridges=Array.from(sections.values()).flatMap(part=>part.ridges)
    world.userData.revision++
  }
  load(0)
  function update(race,contacts,warmup){
    const s=race.player.s
    if(warmup)stage(stream.upcoming)
    else load(s)
    surfaces.update(race,contacts)
    for(const [from,{surface,wave,post,finish}] of sections){
      surface.material=surfaces.roadMaterial(from,size,race.rivals)
      if(post)post.visible=finish===race.event?.to
      if(wave&&(!post||post.visible))wave(race)
    }
    trees.update(race)
    meeting.time.value=race.elapsed
    for(const [index,bike] of race.riders.entries())crowd.field.value.setComponent(index,bike.s)
  }
  return {update,prepare,shaders:courseShaders(world,materials)}
}
