import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Batch,shareStaticBuffers} from '../src/geometry.js'
import {tree,branchRange} from '../src/trees.js'
import {fixToParent,group,mesh,weld} from '../src/model.js'
import {distantFittings} from '../src/fittings.js'

test('distant mounts retain baked light, move with the joint and leave mapped surfaces alone',async()=>{
  const fork=new T.Group(),metal=new T.MeshStandardMaterial({color:0x446688,roughness:.25})
  const label=new T.MeshStandardMaterial({map:new T.Texture()})
  for(const [x,mat] of [[-.2,metal],[.2,metal],[0,label]]){
    const g=new T.SphereGeometry(.05,48,24)
    const ao=new Uint8Array(g.attributes.position.count).fill(138)
    g.setAttribute('skyAccess',new T.BufferAttribute(ao,1,true))
    mesh(fork,g,mat,[x,0,0]).layers.enable(5)
  }
  fork.updateMatrixWorld()
  const detail=await distantFittings(fork,{})
  const [left,right,badge,assembly]=fork.children
  detail(60)
  detail(70)
  assert.ok(assembly.visible&&badge.layers.isEnabled(0))
  assert.ok(!left.layers.isEnabled(0)&&right.layers.isEnabled(5))
  const g=assembly.geometry
  assert.ok(g.index.count<left.geometry.index.count+right.geometry.index.count)
  assert.ok(g.attributes.skyAccess.array.every(v=>v===138))
  assert.equal(g.attributes.surface.getX(0),.25)
  fork.position.y=.4
  fork.updateMatrixWorld()
  const bounds=new T.Box3().setFromObject(assembly)
  assert.ok(bounds.min.x<-.24&&bounds.max.x>.24&&bounds.min.y>.34)
  detail(80)
  detail(70)
  assert.ok(!assembly.visible&&left.layers.isEnabled(0)&&right.layers.isEnabled(0))
})

test('fixed fittings batch in the joint frame without binding the moving lever',()=>{
  const bar=new T.Group(),pod=group(bar,[.2,.5,-.4]),lever=group(bar)
  const material=new T.MeshStandardMaterial()
  mesh(bar,new T.BoxGeometry(),material)
  const bolt=mesh(pod,new T.BoxGeometry(),material,[.03,0,0])
  pod.rotation.set(.31,-.68,.14)
  bolt.rotation.z=.18
  const expected=new T.Vector3().fromBufferAttribute(bolt.geometry.attributes.position,0)
  bolt.localToWorld(expected)
  fixToParent(pod)
  weld(bar)
  assert.equal(bar.children.length,2)
  const part=bar.children.find(o=>o.isMesh)
  assert.equal(part.geometry.index.count,72)
  const actual=new T.Vector3().fromBufferAttribute(part.geometry.attributes.position,24)
  bar.rotation.y=1.2
  lever.rotation.x=.29
  assert.ok(part.localToWorld(actual).distanceTo(bar.localToWorld(expected))<1e-6)
  assert.equal(lever.parent,bar)
})

test('a shared tree retains the trunk and restores every twig on approach',()=>{
  const wood=new Batch(),leaves=new Batch()
  const {counts}=tree(wood,leaves,[0,0,0],10,true)
  const g=wood.geometry()
  g.userData.branches=counts
  const trunk=new T.Mesh(g)
  trunk.userData.extent=18
  assert.equal(counts[0],g.index.count)
  assert.ok(counts.at(-1)>0)
  assert.ok(counts.every((n,i)=>n%3===0&&(!i||n<=counts[i-1])))
  const camera=new T.PerspectiveCamera(65,1,.1,5000)
  const probe=new T.CubeCamera(.1,5000,new T.WebGLCubeRenderTarget(256))
  function draw(s,reflection=false){
    const view=reflection?probe:camera
    view.position.z=s
    view.updateMatrixWorld()
    const renderer={getRenderTarget:()=>({height:reflection?256:1080})}
    branchRange.call(trunk,renderer,null,reflection?probe.children[0]:camera,g)
    return g.drawRange.count
  }
  assert.equal(draw(12),g.index.count)
  const medium=draw(80)
  assert.ok(medium<g.index.count&&medium>counts.at(-1))
  assert.ok(draw(80,true)<medium)
  assert.equal(draw(950),counts.at(-1))
  assert.equal(draw(12),g.index.count)
})

test('only identical static attributes share storage across separate draws',()=>{
  const root=new T.Group()
  const a=new T.PlaneGeometry(),b=a.clone()
  // Same size and sampled values, with a single differing component.
  b.attributes.normal.setX(1,.001)
  for(const g of [a,b]){
    g.attributes.position.setUsage(T.StreamDrawUsage)
    root.add(new T.Mesh(g))
  }
  shareStaticBuffers(root)
  assert.equal(a.index,b.index)
  assert.equal(a.attributes.uv,b.attributes.uv)
  assert.notEqual(a.attributes.normal,b.attributes.normal)
  assert.notEqual(a.attributes.position,b.attributes.position)
  b.setDrawRange(3,3)
  assert.equal(a.drawRange.start,0)
})
