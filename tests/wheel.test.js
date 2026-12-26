import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readControls,stick} from '../src/controls.js'
import {newRace,step} from '../src/race.js'
import {wheelControls,wheelView,validWheel} from '../src/wheel.js'

function frame(x,...keys){
  const buttons=Array(16).fill(0)
  for(const i of keys)buttons[i]=1
  return {axes:[x,0,0,0],buttons}
}

test('a brake release keeps the wheel and throttle, independent of local bindings',()=>{
  const wheel=wheelControls({advance(){}})
  wheel.update('play',false)
  const held=new Map(),input={}
  const both=frame(.45)
  both.buttons[6]=.35
  both.buttons[7]=.8
  wheel.input(both)
  readControls(held,null,input,wheel.controls)
  assert.deepEqual(input,{gas:.8,brake:.35,steer:stick(.45)})
  wheel.input(frame(.45,7))
  readControls(held,null,input,wheel.controls)
  assert.deepEqual(input,{gas:1,brake:0,steer:stick(.45)})
  held.set('KeyQ',-.3)
  readControls(held,{gas:.4,brake:.7,steer:1},input,wheel.controls)
  assert.deepEqual(input,{gas:1,brake:.7,steer:-.3})
  wheel.release()
  readControls(held,{gas:.4,brake:.7,steer:1},input,wheel.controls)
  assert.deepEqual(input,{gas:.4,brake:.7,steer:-.3})
})

test('wheel lock and fine paddles reach the rider through the usual steering curve',()=>{
  function line(x,...keys){
    const race=newRace(),wheel=wheelControls({advance(){}})
    wheel.update('play',false)
    wheel.input(frame(x,7,...keys))
    const input={}
    readControls(new Map(),null,input,wheel.controls)
    for(let i=0;i<72;i++)step(race,input)
    return race.player.x
  }
  const center=line(0)
  assert.equal(line(.06),center)
  assert.ok(line(-1)<line(0,4)&&line(0,4)<center)
  assert.ok(center<line(0,5)&&line(0,5)<line(1))
})

test('one action per press across mode changes and no auto-resume on a held reconnect',()=>{
  const actions=[]
  const wheel=wheelControls({
    advance(){},launch:()=>actions.push('go'),pause:()=>actions.push('pause'),
    reset:()=>actions.push('reset'),practiceBend:()=>actions.push('bend'),toggleHUD:()=>actions.push('hud')
  })
  wheel.update('ready',false)
  wheel.input(frame(0,0))
  wheel.update('countdown',false)
  wheel.input(frame(.4,0,7))
  wheel.input(frame(0,7))
  wheel.update('play',false)
  wheel.input(frame(.8,0,7))
  wheel.release()
  wheel.update('paused',false)
  wheel.input(frame(.8,0,7))
  assert.equal(wheel.controls,null)
  assert.deepEqual(actions,['go','pause'])
  wheel.input(frame(0))
  wheel.input(frame(0,0))
  wheel.input(frame(0,1))
  wheel.input(frame(0,2))
  wheel.update('play',true)
  wheel.input(frame(0))
  wheel.input(frame(0,2))
  wheel.input(frame(0,3))
  assert.deepEqual(actions,['go','pause','go','hud','bend','bend','reset'])
})

test('recovering a held start restores steering and gas without pausing',()=>{
  const actions=[]
  const wheel=wheelControls({
    advance(){},launch:()=>actions.push('start'),pause:()=>actions.push('pause')
  })
  wheel.update('ready',false)
  wheel.input(frame(0,0))
  wheel.update('play',false)
  const held=frame(-1,0,7)
  wheel.input(held)
  wheel.input(frame(0)) // SDK stale release
  wheel.input(held,true)
  assert.deepEqual(wheel.controls,{gas:1,brake:0,steer:-1})
  wheel.input(frame(-.5,0,7))
  assert.deepEqual(actions,['start'])
  wheel.input(frame(0))
  wheel.input(frame(0,0))
  assert.deepEqual(actions,['start','pause'])
})

test('a fresh first press works when the host reconnects without a phone snapshot',()=>{
  let toggles=0
  const wheel=wheelControls({advance(){},toggleHUD(){toggles++}})
  wheel.update('play',false)
  wheel.input(frame(.7,6,7))
  wheel.release()
  assert.equal(wheel.controls,null)
  wheel.update('paused',false)
  wheel.input(frame(0,1))
  assert.equal(toggles,1)
})

test('phone prompts distinguish practice, retry, race again and resume',()=>{
  const labels=(mode,bend=false)=>wheelView(mode,bend).faceLabels
  assert.equal(labels('ready')['face.west'],'PRACTICE')
  assert.equal(labels('paused')['face.south'],'RESUME')
  assert.equal(labels('play',true)['face.west'],'RETRY')
  assert.equal(labels('end',true)['face.south'],'RETRY')
  assert.equal(labels('end')['face.south'],'AGAIN')
})

test('reject malformed or out-of-range snapshots before they reach the race',()=>{
  assert.ok(validWheel({input:frame(-1,6,7)}))
  const badPedal=frame(0)
  badPedal.buttons[7]=-1
  for(const input of [null,frame(NaN),frame(1.5),{...frame(0),buttons:[]},badPedal]){
    assert.equal(validWheel({input}),false)
  }
})
