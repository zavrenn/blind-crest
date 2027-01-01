import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {survey,sunFilter,lightCourse} from '../src/daylight.js'
import {terrainDepth} from '../src/contact.js'
import {landscape} from '../src/landscape.js'
import {foliage} from '../src/botany.js'
import {bend} from '../src/vegetation.js'
import {FINISH} from '../src/track.js'
import {sectionLength} from '../src/section.js'

test('the lighter road shader keeps the player and hands off before a rival reaches either seam',()=>{
  const map=new T.Texture()
  const junction=new T.Texture()
  const {road,roadMaterial}=landscape({road:map,roadN:map,field:map,junction})
  const select=(s,from=0)=>roadMaterial(from,sectionLength,[{s:2100},{s},{s:3900}])
  const solo=select(1000)
  assert.notEqual(solo,road)
  assert.notEqual(solo.customProgramCacheKey(),road.customProgramCacheKey())
  for(const s of [-6.2,0,sectionLength,sectionLength+6.2,FINISH-6.2,FINISH+4])assert.equal(select(s),road)
  assert.equal(select(6.2,FINISH-sectionLength),road)
  assert.equal(select(6.3,FINISH-sectionLength),solo)
  assert.equal(select(sectionLength+6.3),solo)
  for(const material of [solo,road]){
    const shader={...T.ShaderLib.standard,uniforms:{}}
    material.onBeforeCompile(shader)
    assert.equal(shader.uniforms.junction.value,junction)
    const start=material===solo?3:0
    assert.ok(shader.fragmentShader.includes(`for(int i=${start};i<4;i++){`))
    assert.ok(shader.fragmentShader.includes('fwidth(rays[3].xy)'))
  }
})

test('sky visibility uses the displaced foliage and road vertices and stays per pixel on walls',()=>{
  const map=new T.Texture()
  const {road}=landscape({road:map,roadN:map,field:map,junction:map})
  const leaves=foliage(map,false,true),wall=new T.MeshStandardMaterial()
  bend(leaves,{value:0},.032,false)
  const scene=new T.Scene()
  for(const material of [leaves,road,wall])scene.add(new T.Mesh(new T.PlaneGeometry(),material))
  lightCourse(scene)
  for(const material of [leaves,road,wall]){
    const shader={...T.ShaderLib[material===leaves?'lambert':'standard'],uniforms:{}}
    material.onBeforeCompile(shader)
    const {vertexShader:v,fragmentShader:f}=shader
    for(const source of [v,f])assert.doesNotMatch(source,/\S[ \t]*#(?:include|define|if)/)
    assert.equal(v.includes('skyCover=shelter('),material!==wall)
    assert.equal(f.includes('exposure=shelter('),material===wall)
    assert.equal(v.includes('vSunThrough=sunshine(skyPoint)'),material!==wall)
    assert.equal(v.includes('vHaze=haze(skyPoint,'),material!==wall)
    assert.equal(f.includes('sunThrough=sunshine(surfacePos)'),material===wall)
    assert.equal(f.includes('mist=haze(surfacePos,'),material===wall)
    assert.ok(f.includes('exp(-mist.w'))
    if(material===leaves){
      assert.ok(v.includes('leafNormal(vNormal,vMapUv)'))
      assert.ok(v.indexOf('skyCover=shelter(')>v.indexOf('transformed+=inverse('))
    }
  }
})

test('a lighting refresh publishes both maps at once and cancels partial work on a seek',()=>{
  const world=new T.Group(),eye=new T.Vector3(),draws=[],skyDepths=new Set()
  const shape=new T.BoxGeometry()
  shape.computeBoundingBox()
  for(let i=0;i<130;i++){
    const part=new T.Mesh(shape)
    part.position.z=-i
    world.add(part)
  }
  world.updateMatrixWorld()
  const renderer={
    autoClear:true,
    setRenderTarget(target){this.target=target},
    render(scene){
      draws.push({first:this.autoClear,land:!!scene.overrideMaterial,count:scene.children.length})
      assert.ok(scene.children.length<=64)
      assert.notEqual(this.target.texture,sunFilter.lightField.value)
      if(scene.overrideMaterial)assert.notEqual(this.target.depthTexture,terrainDepth.reliefDepth.value)
      else skyDepths.add(this.target.depthTexture)
    }
  }
  const light=survey(renderer)
  function checkOrigin(x,z){
    const frame=sunFilter.toMap.value
    assert.equal(frame.x,Math.fround(eye.x))
    assert.equal(frame.y,Math.fround(eye.z))
    assert.equal(frame.x-frame.z,x)
    assert.equal(frame.y-frame.w,z)
  }
  light(world,eye,0)
  checkOrigin(0,0)
  const original=sunFilter.lightField.value,shadow=terrainDepth.reliefDepth.value
  const projection=terrainDepth.terrainMatrix.value.clone()
  assert.ok(original&&shadow)
  assert.equal(original.format,T.RedFormat)
  const clouds=sunFilter.cloudCover.value
  assert.equal(clouds.wrapS,T.RepeatWrapping)
  assert.equal(clouds.wrapT,T.RepeatWrapping)
  assert.equal(clouds.generateMipmaps,true)
  assert.deepEqual(draws.map(d=>d.first),[true,false,false,true,false,false])
  draws.length=0
  eye.z=-200
  for(let i=0;i<5;i++){
    eye.x+=.51
    light(world,eye,.016)
    checkOrigin(0,0)
    assert.equal(draws.length,i+1)
    assert.equal(sunFilter.lightField.value,original)
    assert.equal(terrainDepth.reliefDepth.value,shadow)
    assert.ok(projection.equals(terrainDepth.terrainMatrix.value))
    assert.equal(renderer.autoClear,true)
  }
  light(world,eye,.016)
  checkOrigin(0,-200)
  assert.equal(sunFilter.cloudCover.value,clouds)
  assert.notEqual(sunFilter.lightField.value,original)
  assert.notEqual(terrainDepth.reliefDepth.value,shadow)
  assert.equal(draws.filter(d=>d.land).length,3)
  assert.equal(skyDepths.size,1)
  assert.ok(skyDepths.has(original.renderTarget.depthTexture)&&original.renderTarget.depthTexture?.isDepthTexture)
  draws.length=0
  eye.z=-395
  light(world,eye,.016)
  assert.equal(draws.length,1)
  eye.set(-10238.78,205,-16970.33)
  light(world,eye,0)
  assert.equal(draws.length,7)
  assert.equal(draws[1].first,true)
  assert.equal(sunFilter.lightField.value,original)
  assert.equal(terrainDepth.reliefDepth.value,shadow)
  checkOrigin(-10240,-16970)
  eye.z+=13.23
  light(world,eye,.016)
  checkOrigin(-10240,-16970)
  assert.equal(draws.length,7)
})

test('a survey cannot bring back buffers from a section removed between batches',()=>{
  const world=new T.Group(),first=new T.Group(),last=new T.Group(),eye=new T.Vector3()
  const shape=new T.BoxGeometry(),retired=new T.BoxGeometry()
  shape.computeBoundingBox()
  retired.computeBoundingBox()
  world.add(first,last)
  for(let i=0;i<65;i++)first.add(new T.Mesh(shape))
  last.add(new T.Mesh(retired))
  let count=0
  const light=survey({
    setRenderTarget(){},
    render(scene){count+=scene.children.filter(m=>m.geometry===retired).length}
  })
  light(world,eye,0)
  assert.equal(count,2)
  eye.z=200
  light(world,eye,.02)
  world.remove(last)
  world.userData.surfaces=null
  for(let i=0;i<5;i++)light(world,eye,.02)
  assert.equal(count,2)
})
