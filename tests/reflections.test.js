import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {captureFaces,exteriorProbe} from '../src/render.js'
import {probeShift} from '../src/model.js'

test('each local probe starts complete and alternates independently between seeks',()=>{
  const renderer={
    coordinateSystem:T.WebGLCoordinateSystem,xr:{enabled:false},
    getRenderTarget:()=>null,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    setRenderTarget:(map,face)=>{if(map)faces.push(face)},
    render:()=>{}
  }
  const faces=[],cube=()=>new T.CubeCamera(.01,3,new T.WebGLCubeRenderTarget(64))
  const a=cube(),b=cube()
  const capture=(probe,reset=false)=>{
    faces.length=0
    captureFaces(renderer,null,probe,reset)
    return faces.slice()
  }
  assert.deepEqual(capture(a),[0,1,2,3,4,5])
  assert.deepEqual(capture(a),[0,2,4])
  assert.deepEqual(capture(b),[0,1,2,3,4,5])
  assert.deepEqual(capture(b),[0,2,4])
  assert.deepEqual(capture(a),[1,3,5])
  assert.deepEqual(capture(b,true),[0,1,2,3,4,5])
})

test('road reflections cover each direction, track eye travel and reset after a jump',()=>{
  const cube=new T.CubeCamera(.09,5200,new T.WebGLCubeRenderTarget(256))
  const shifts=probeShift.value.map(v=>v.clone())
  const capture=exteriorProbe(cube,shifts)
  const eye=new T.Vector3(0,1,2)
  let faces=[],last
  const renderer={
    coordinateSystem:T.WebGLCoordinateSystem,xr:{enabled:false},
    getRenderTarget:()=>null,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    setRenderTarget:(map,face)=>{if(map)faces.push(face)},
    render:(scene,camera)=>{
      assert.equal(cube.children[faces.at(-1)],camera)
      assert.equal(cube.renderTarget.texture.mipmapsAutoUpdate,faces.length===last)
      assert.ok(eye.equals(camera.getWorldPosition(new T.Vector3())))
    }
  }
  function frame(z,t,expected){
    faces=[]
    last=expected.length
    eye.z=z
    capture(renderer,null,eye,t,.02)
    assert.deepEqual(faces,expected)
  }
  frame(2,0,[0,1,2,3,4,5])
  frame(2,.02,[])
  frame(1,.04,[0,3])
  assert.deepEqual(shifts.map(v=>v.z),[0,-1,-1])
  frame(-1,.06,[1,4])
  assert.deepEqual(shifts.map(v=>v.z),[-2,0,-3])
  frame(-3,.08,[2,5])
  assert.deepEqual(shifts.map(v=>v.z),[-4,-2,0])
  frame(985,.10,[0,1,2,3,4,5])
  assert.deepEqual(shifts.map(v=>v.length()),[0,0,0])
  frame(984,0,[0,1,2,3,4,5])
})
