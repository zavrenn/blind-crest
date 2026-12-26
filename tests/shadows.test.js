import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {SunLight} from 'three/addons/lights/SunLight.js'
import {bikeShadows,riderLights} from '../src/contact.js'
import {newRace} from '../src/race.js'
import {skyDir} from '../src/model.js'
import {shadowsCover} from '../src/render.js'

test('cached sun cascades cover forward travel and expire on a turn or a practice jump',()=>{
  const camera=new T.PerspectiveCamera(58,2,.046,6200)
  const capture=camera.clone(),sun=new SunLight()
  sun.position.copy(skyDir)
  sun.shadow.mapSize.set(4096,4096)
  sun.shadow.camera.far=91
  sun.updateMatrixWorld()
  capture.zoom=.91
  capture.position.set(0,0,-3.2).addScaledVector(skyDir,-8)
  capture.updateProjectionMatrix()
  capture.updateMatrixWorld()
  sun.shadow.updateMatrices(sun,capture)
  assert.ok(shadowsCover(sun.shadow,camera))
  camera.position.z=-6
  camera.rotation.y=.16
  assert.ok(shadowsCover(sun.shadow,camera))
  camera.rotation.y=1.1
  assert.ok(!shadowsCover(sun.shadow,camera))
  camera.rotation.y=0
  camera.position.z=-50
  assert.ok(!shadowsCover(sun.shadow,camera))
})

test('only isolated shadows with subpixel pose changes can follow a cached projection',()=>{
  const scene=new T.Scene(),bike=new T.Group(),race=newRace()
  const camera=new T.PerspectiveCamera(60,1,.1,1000)
  const sun=new T.Vector3(1,2,1).normalize()
  const field=[-100,-70,-3,0].map(z=>{
    const root=new T.Group()
    root.position.z=z
    scene.add(root)
    return root
  })
  const renders=[]
  const renderer={
    domElement:{height:1080},
    setRenderTarget(atlas){
      assert.ok(atlas.scissorTest&&atlas.scissor.equals(atlas.viewport))
      const {x,y,z,w}=atlas.viewport
      const tile=riderLights.find(light=>{
        const centre=light.riderTile.value
        return centre.x*4096===x+z/2&&centre.y*4096===y+w/2
      })
      assert.equal(z,tile.riderTile.value.z*2048)
      assert.equal(w,z)
    },
    render(){
      renders.push(field.map(root=>root.visible))
    }
  }
  function frame(){
    scene.updateMatrixWorld()
    renders.length=0
    race.elapsed+=.016
    const visible=field.map(root=>root.visible)
    bikeShadows(renderer,scene,bike,field,sun,race,1/408,camera)
    assert.deepEqual(field.map(root=>root.visible),visible)
    return renders.length
  }
  assert.equal(frame(),4)
  assert.deepEqual(riderLights.map(light=>light.riderTile.value.z),[.125,.125,1,1])
  assert.deepEqual(renders[0],[true,false,false,false])
  assert.deepEqual(renders[3],[false,false,true,true])
  const centre=()=>field[0].position.clone().applyMatrix4(riderLights[0].riderLight.value)
  const before=centre()
  field[0].position.z-=1.2
  assert.equal(frame(),2)
  assert.ok(centre().distanceTo(before)<1e-8)
  field[0].rotation.z=.27
  assert.equal(frame(),3)
  field[1].position.z=-99
  assert.equal(frame(),4)
  field[1].visible=false
  assert.equal(frame(),3)
  field[1].visible=true
  field[1].position.z=-66
  assert.equal(frame(),3)
  race.elapsed=0
  assert.equal(frame(),4)
  // Crossing a texel density boundary must redraw even a settled pose.
  for(const [distance,scale] of [[29,.25],[14,.5],[6,1]]){
    field[0].position.z=-distance
    assert.equal(frame(),3)
    assert.equal(riderLights[0].riderTile.value.z,scale)
  }
})
