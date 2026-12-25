import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {point,width,FINISH} from '../src/track.js'
import {terrainHeight,landCover} from '../src/terrain.js'
import {roadSurface,ground,landPoint} from '../src/landscape.js'
import {buildSection,buffers,sectionLength} from '../src/section.js'

const heights=new Int16Array(readFileSync(new URL('../public/terrain.bin',import.meta.url)).buffer)
const finishes=['stone','moss','lime','slate','sign','roof','pads','paving','window','lichen','milk','trim','ashlar','parget','asphalt']

test('the land cover grid lines up with the height map from northwest to southeast',async()=>{
  const file=readFileSync(new URL('../public/landcover.bin',import.meta.url))
  const texture=await landCover(new Response(file))
  const {data,width,height}=texture.image
  assert.equal(width,3392)
  assert.equal(height,3648)
  function sample(x,z){
    const i=2*(Math.floor((z+22528)/8)*width+Math.floor((x+15360)/8))
    return Array.from(data.slice(i,i+2))
  }
  const water=sample(-2529,-5892),forest=sample(-9541,1302)
  const heath=sample(-3199,-9714),pasture=sample(-3859,5772)
  assert.ok(water[0]<forest[0]&&forest[0]<heath[0])
  assert.ok(forest[1]<heath[1]&&heath[1]<pasture[1])
  texture.dispose()
})

function transfer(from){
  const data=buildSection(from,{heights,finishes})
  const packet=structuredClone(data,{transfer:buffers(data)})
  assert.ok(data.meshes.every(m=>!m.index.byteLength&&m.attributes.every(([,a])=>!a.byteLength)))
  return packet
}

test('a transferred race section retains its road, spectators and visibility bounds',()=>{
  const {meshes,ridges,marshal}=transfer(FINISH-sectionLength)
  assert.ok(marshal.grip.every(Number.isFinite))
  assert.ok(ridges.length>0&&ridges.every(line=>line.length>=6&&line.every(Number.isFinite)))
  assert.ok(meshes.some(m=>m.name==='road'))
  assert.ok(meshes.some(m=>m.name==='crowd'&&m.attributes.some(([key])=>key==='joint')))
  for(const {index,attributes,sphere,box} of meshes){
    assert.ok(sphere.radius>0&&Number.isFinite(sphere.radius))
    assert.ok(box.max.y>=box.min.y)
    const count=attributes.find(([key])=>key==='position')[1].length/3
    assert.ok(count>0&&index.length>0&&index.every(i=>i<count))
    for(const [,a,n] of attributes)assert.equal(a.length,count*n)
  }
})

test('adjoining road sections share their edge vertices after transfer',()=>{
  const road=from=>transfer(from).meshes.find(m=>m.name==='road').attributes.find(([key])=>key==='position')[1]
  const before=road(0),after=road(sectionLength),finish=road(FINISH-sectionLength)
  const row=before.length/(sectionLength*2+1)
  assert.deepEqual(before.slice(-row),after.slice(0,row))
  assert.deepEqual(finish.slice(-row),before.slice(0,row))
})

test('banks do not cover the returning road at tight turns',()=>{
  // Each pair is a stretch of bank and a point on the other arm of the bend.
  for(const [bank,s] of [[2085,2192],[39562,39342],[41094,40975],[59917,60003]]){
    const from=Math.floor(bank/sectionLength)*sectionLength
    const [x,,z]=point(s)
    const testBank={ridges:[],add(name,geometry){
      if(name!=='turf')return
      const p=geometry.attributes.position
      for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i)-x,p.getZ(i)-z)>width(s))
    }}
    roadSurface(testBank,heights,from,from+sectionLength)
  }
})

test('village plots meet the kerb near the road and the surveyed hills further out',()=>{
  for(const s of [7794.6,14566.4,39741.3]){
    for(const side of [-1,1]){
      const edge=side*(width(s)+6)
      assert.deepEqual(landPoint(heights,s,edge),point(s,edge,ground(s,edge)))
      const [x,y,z]=landPoint(heights,s,side*95)
      assert.ok(Math.abs(y-terrainHeight(heights,x,z))<1e-6)
    }
  }
})

test('a streamed hedge carries the surrounding trees and wind-driven leaves',()=>{
  const {meshes,grove}=transfer(3200)
  for(const name of ['interior','hedge','tufts']){
    const mesh=meshes.find(part=>part.name===name)
    assert.ok(mesh.index.length>0)
    assert.ok(mesh.attributes.some(([key,a])=>key==='uv'&&a.every(Number.isFinite)))
  }
  assert.ok(grove.length>0)
  for(const {variant,position,shape,scale,angle} of grove){
    assert.ok(Number.isInteger(variant)&&variant>=0)
    assert.ok(position.every(Number.isFinite)&&Number.isFinite(angle))
    assert.ok(shape>0&&scale>0)
  }
})
