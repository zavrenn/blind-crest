import * as T from 'three'
import {FINISH,station,point} from './track.js'
import {terrain} from './terrain.js'
import {landscape} from './landscape.js'
import {village} from './village.js'
import {vegetation} from './vegetation.js'
import {raceDay} from './raceday.js'
import {spectators} from './spectators.js'

const size=80
export async function mountainCourse(world,moving,maps,frontages){
  const meeting=raceDay()
  const hills=await terrain(moving,maps,meeting.time)
  const road=landscape(maps),town=village(maps,frontages),trees=vegetation(maps)
  const crowd=spectators()
  const sections=new Map()
  const eye=new T.Vector3()
  world.userData.revision=0
  function build(from){
    const to=from+size,section=new T.Group()
    const ridges=section.userData.ridges=[]
    road.build(section,from,to)
    const {batch,finish}=town(section,from,to)
    meeting.build(section,batch,from,to)
    const wave=crowd.build(section,batch,from,to)
    finish()
    trees.build(section,from,to)
    const meshes=section.children.slice()
    for(const obj of meshes)world.add(obj)
    sections.set(from,{meshes,ridges,wave})
  }
  let centre=-Infinity
  function load(s){
    hills(eye.fromArray(point(s)))
    const next=Math.floor(s/size)*size
    if(next===centre)return
    centre=next
    const keep=new Set()
    for(let i=-3;i<=13;i++)keep.add(station(centre+i*size))
    for(const [id,{meshes}] of sections){
      if(keep.has(id))continue
      for(const obj of meshes){
        world.remove(obj)
        if(!obj.geometry.userData.shared)obj.geometry.dispose()
      }
      sections.delete(id)
    }
    for(const id of keep)if(!sections.has(id))build(id)
    world.userData.ridges=Array.from(sections.values()).flatMap(part=>part.ridges)
    world.userData.revision++
  }
  load(0)
  return (race,contacts)=>{
    const s=race.player.s
    load(s)
    road.update(race,contacts)
    trees.update(race)
    meeting.time.value=race.elapsed
    crowd.rider.value=s
    sections.get(FINISH-size)?.wave?.(race)
  }
}
