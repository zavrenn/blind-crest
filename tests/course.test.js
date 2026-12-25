import test from 'node:test'
import assert from 'node:assert/strict'
import {LENGTH,heading,curvature,elevation,position} from '../src/course/survey.js'

const near=(actual,target,tolerance)=>assert.ok(Math.abs(actual-target)<tolerance,
  `${actual} outside ${target} ± ${tolerance}`)

test('one metre of progress follows one metre of the three-dimensional road',()=>{
  assert.equal(LENGTH,60720)
  let p=position(0),distance=0
  for(let s=.5;s<=LENGTH;s+=.5){
    const q=position(s)
    const step=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])
    near(step,.5,.0025)
    assert.ok(Math.abs(q[1]-p[1])<.06)
    const k=curvature(s)
    assert.ok(Math.abs(k)<1/7)
    near(heading(s+.25)-heading(s-.25),k*.5,.0013)
    distance+=step
    p=q
  }
  near(distance,LENGTH,.1)
})

test('start, run-in and finish share one road with a continuous heading',()=>{
  for(const s of [-75.25,-.125,0,.25,14.5,59960]){
    assert.deepEqual(position(s,2),position(LENGTH+s,2))
    assert.equal(curvature(s),curvature(LENGTH+s))
    near(heading(LENGTH+s)-heading(s),2*Math.PI,1e-12)
  }
  near(heading(.01)-heading(-.01),0,.00005)
  const [x,,z]=position(0,3)
  near(x,3*Math.cos(heading(0)),.001)
  near(z,3*Math.sin(heading(0)),.001)
})

test('the descent from St Ninian’s compresses at Bray Hill before Ago’s Leap',()=>{
  near(elevation(0),84,2)
  near(elevation(555),74,2)
  near(elevation(1134),32,2)
  assert.ok(elevation(1060)-elevation(1000)<-6)
  assert.ok(elevation(1258)-elevation(1134)>6)
  assert.ok(curvature(1138)>0)
  assert.ok(curvature(2115)>.04)
  assert.ok(curvature(2795)<-.025)
  assert.ok(curvature(2872)>.02)
})

test('the route turns north at Ballacraine, climbs from Ramsey and returns to Douglas',()=>{
  for(const [s,east,south] of [[555,-436,342],[2115,-1569,1408],[12411,-9910,-3836],
    [38268,5888,-17131],[39462,6005,-16104],[59956,606,-387]]){
    const [x,,z]=position(s)
    near(Math.hypot(x-east,z-south),0,10)
  }
  assert.ok(elevation(38268)<10)
  assert.ok(heading(39485)-heading(39438)<-2.5)
  near(elevation(50677),422,1)
  assert.ok(heading(59978)-heading(59936)>2.9)
})
