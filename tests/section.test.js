import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {FINISH} from '../src/track.js'
import {buildSection,buffers,sectionLength} from '../src/section.js'

const heights=new Int16Array(readFileSync(new URL('../public/terrain.bin',import.meta.url)).buffer)
const finishes=['stone','moss','lime','slate','sign','roof','pads','paving','window','lichen','milk','trim','ashlar','parget','asphalt']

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
  const before=road(0),after=road(sectionLength)
  const row=before.length/(sectionLength*2+1)
  assert.deepEqual(before.slice(-row),after.slice(0,row))
})
