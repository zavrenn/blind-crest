import {test} from 'node:test'
import assert from 'node:assert/strict'
import {keyMap,readControls,stick,readPad,touchSteer,padDialog} from '../src/controls.js'
import {newRace,practiceStart,rollIn,step,STEP} from '../src/race.js'
import {clamp} from '../src/math.js'

test('fine steering yields to full steering and resumes when the full key lifts',()=>{
  const held=new Map([['KeyW',keyMap.KeyW]]),input={}
  for(const [fine,full,arrow,sign] of [['KeyQ','KeyA','ArrowLeft',-1],['KeyE','KeyD','ArrowRight',1]]){
    function check(steer){
      readControls(held,undefined,input)
      assert.deepEqual(input,{gas:1,brake:0,steer})
    }
    held.set(fine,keyMap[fine])
    check(.3*sign)
    held.set(full,keyMap[full])
    check(sign)
    held.set(arrow,keyMap[arrow])
    held.delete(full)
    check(sign)
    held.delete(arrow)
    check(.3*sign)
    held.delete(fine)
    check(0)
  }
})

test('opposing steering keys cancel across strengths and release independently',()=>{
  const held=new Map([['KeyQ',keyMap.KeyQ],['KeyE',keyMap.KeyE]]),input={}
  readControls(held,undefined,input)
  assert.equal(input.steer,0)
  held.set('KeyD',keyMap.KeyD)
  readControls(held,undefined,input)
  assert.equal(input.steer,0)
  held.delete('KeyQ')
  readControls(held,undefined,input)
  assert.equal(input.steer,1)
})

test('releasing a steering key restores analog input without losing throttle or brake',()=>{
  const pad={gas:.6,brake:0,steer:.42},input={}
  const held=new Map([['KeyS',keyMap.KeyS],['KeyQ',keyMap.KeyQ]])
  readControls(held,pad,input)
  assert.deepEqual(input,{gas:.6,brake:1,steer:-.3})
  held.delete('KeyQ')
  readControls(held,pad,input)
  assert.deepEqual(input,{gas:.6,brake:1,steer:.42})
  held.set(1,-.25)
  readControls(held,pad,input)
  assert.deepEqual(input,{gas:.6,brake:1,steer:-.25})
})

test('standard pads have proportional triggers, a quiet centre and full lock',()=>{
  const pad={connected:true,mapping:'standard',axes:[-.04],buttons:[]}
  assert.deepEqual(readPad(pad),{gas:0,brake:0,steer:0,vertical:0,start:false,pause:false,reset:false,
    practice:false,hud:false,back:false,lb:false,rb:false})
  pad.buttons[2]={pressed:true}
  assert.ok(readPad(pad).practice)
  for(const sign of [-1,1]){
    assert.equal(stick(sign),sign)
    assert.ok(stick(sign*.25)*sign>0)
    assert.ok(stick(sign*.25)*sign<stick(sign*.5)*sign)
  }
  pad.buttons[6]={value:.48}
  pad.buttons[7]={value:1}
  pad.buttons[8]={pressed:true}
  pad.buttons[14]={pressed:true}
  pad.buttons[9]={pressed:true}
  const state=readPad(pad)
  assert.ok(state.brake>.4&&state.brake<.5)
  assert.equal(state.gas,1)
  assert.equal(state.steer,-1)
  assert.ok(state.pause)
  assert.ok(state.hud)
  assert.equal(readPad({...pad,connected:false}),undefined)
  assert.equal(readPad({...pad,mapping:''}),undefined)
})

test('the controller adjusts gates in metres with a delayed, timed repeat',()=>{
  const raw={connected:true,mapping:'standard',axes:[0,0],buttons:[]}
  const changes=[]
  const gate={type:'number',stepUp:n=>changes.push(n),dispatchEvent:e=>assert.equal(e.type,'input')}
  const dialog={ownerDocument:{activeElement:gate}}
  let last
  function press(now,...buttons){
    raw.buttons=[]
    for(const i of buttons)raw.buttons[i]={pressed:true}
    const pad=readPad(raw)
    padDialog(dialog,pad,last,now)
    last=pad
  }
  press(0,15)
  for(let t=5;t<390;t+=5)press(t,15)
  assert.deepEqual(changes,[100])
  press(390,15)
  press(450,15)
  press(485,15)
  press(495,4,14)
  press(525,5,15)
  assert.deepEqual(changes,[100,100,100,-1,1000])
})

test('diagonal menu input moves focus only and held confirm toggles once',()=>{
  const ownerDocument={},items=[false,false].map(()=>({
    type:'checkbox',checked:false,click(){this.checked=!this.checked},focus(){ownerDocument.activeElement=this}
  }))
  const dialog={ownerDocument,querySelectorAll:()=>items,close(){this.closed=true}}
  items[0].focus()
  const pad={steer:1,vertical:1}
  padDialog(dialog,pad,null,0)
  assert.equal(ownerDocument.activeElement,items[1])
  assert.ok(items.every(box=>!box.checked))
  const a={steer:0,vertical:0,start:true}
  padDialog(dialog,a,pad,10)
  padDialog(dialog,a,a,20)
  assert.ok(items[1].checked)
  padDialog(dialog,{back:true},a,30)
  assert.ok(dialog.closed)
})

test('a thumb can steer proportionally through neutral without lifting',()=>{
  assert.deepEqual([0,40,80,100,120,160,200].map(x=>touchSteer(x,60,140)),[-1,-1,-.5,0,.5,1,1])
})

test('short steering inputs adjust the line progressively with bounded roll acceleration',()=>{
  const start=newRace()
  const gas={gas:1,brake:0,steer:0}
  while(start.time<3)step(start,gas)
  function tap(duration,steer){
    const r=structuredClone(start)
    let peak=0
    for(let i=0;i<2/STEP;i++){
      const before=r.player.rollRate
      step(r,i*STEP<duration?{...gas,steer}:gas)
      const limit=r.player.rollRate*before>0&&Math.abs(r.player.rollRate)>Math.abs(before)?10.01:21
      assert.ok(Math.abs(r.player.rollRate-before)<=limit*STEP)
      peak=Math.max(peak,Math.abs(r.player.rollRate))
    }
    assert.equal(r.result,'')
    assert.ok(peak<1.57)
    return r.player.x
  }
  const zero=tap(0,0),trim=tap(.1,.35),short=tap(.1,1),long=tap(.25,1)
  const left=tap(.1,keyMap.KeyA),fineLeft=tap(.1,keyMap.KeyQ),fineRight=tap(.1,keyMap.KeyE)
  assert.ok(left<fineLeft&&fineLeft<zero&&zero<fineRight&&fineRight<trim)
  assert.ok(zero<trim&&trim<short&&short<long)
  assert.ok(short-zero>.12&&short-zero<.32)
  assert.ok(left<zero-.12)
})

test('bar pressure releases promptly but the bike takes time to roll back',()=>{
  const r=newRace()
  const open={gas:1,brake:0,steer:0}
  while(r.time<3)step(r,open)
  const baseline=structuredClone(r)
  for(let i=0;i<18;i++)step(r,{...open,steer:1})
  assert.ok(r.pressure>.7&&r.player.bar<0)
  for(let i=0;i<28;i++)step(r,open)
  for(let i=0;i<46;i++)step(baseline,open)
  assert.ok(r.pressure<.1)
  assert.ok(r.player.lean>baseline.player.lean+.1)
})

test('larger stick corrections move further without rolling harder on release',()=>{
  const start=newRace(),open={gas:1,brake:0,steer:0}
  while(start.time<3)step(start,open)
  for(const side of [-1,1]){
    let previous=0
    for(const amount of [.25,.55,.8,1]){
      const r=structuredClone(start),straight=structuredClone(start)
      const steer=stick(side*amount)
      let lean=0,opposite=0,travel=0
      for(let i=0;i<2/STEP;i++){
        step(r,i*STEP<.35?{...open,steer}:open)
        step(straight,open)
        const angle=side*(r.player.lean-straight.player.lean)
        lean=Math.max(lean,angle)
        opposite=Math.max(opposite,-angle)
        travel=Math.max(travel,side*(r.player.x-straight.player.x))
      }
      assert.equal(r.result,'')
      assert.ok(opposite>0&&opposite<lean)
      assert.ok(travel>previous)
      previous=travel
    }
    assert.ok(previous>1)
  }
})

test('a free front tyre cannot apply a steering couple to the chassis',()=>{
  const r=newRace()
  r.player.frontLoad=0
  const light=structuredClone(r),loaded=structuredClone(r)
  light.player.frontLoad=.023
  loaded.player.frontLoad=.4
  const prior=r.player.rollRate
  for(const bike of [r,light,loaded])step(bike,{gas:1,brake:0,steer:1})
  assert.equal(r.player.rollRate,prior)
  const ratio=(light.player.rollRate-prior)/(loaded.player.rollRate-prior)
  assert.ok(ratio>.3&&ratio<.65)
})

test('trail braking with the triggers loads the fork, then the rear on corner exit',()=>{
  const r=practiceStart(),p=r.player
  rollIn(r,1)
  let braking=0,driving=0
  while(!r.result&&r.time<20){
    const s=p.s
    // Ease off the brake as the bike tips in and roll on from the apex.
    const brake=s<1840?0:clamp((2108-s)/35)
    const gas=s<1840?1:clamp((s-2122)/26)
    const turn=.9*clamp(Math.min(s-2074,2165-s)/10)
    step(r,readPad({connected:true,mapping:'standard',axes:[turn],
      buttons:{6:{value:brake},7:{value:gas}}}))
    if(p.lean>.4&&p.brake>.2&&p.frontLoad>.7*p.load)braking+=STEP
    if(s>2122&&p.lean>.2&&p.gas>.5&&p.frontLoad<.3*p.load)driving+=STEP
  }
  assert.equal(r.result,'Bend clear')
  assert.ok(braking>.25&&driving>.25)
})

test('a quick direction reversal settles without an extra weave',()=>{
  const r=newRace(),baseline=newRace()
  for(let i=0;i<6.5/STEP;i++){
    const t=i*STEP,steer=t<3?0:t<3.17?1:t<3.34?-1:0
    step(r,{gas:1,brake:0,steer})
    step(baseline,{gas:1,brake:0,steer:0})
  }
  assert.ok(Math.abs(r.player.vx-baseline.player.vx)<.04)
  assert.ok(Math.abs(r.player.x-baseline.player.x)<.22)
  assert.ok(Math.abs(r.player.lean-baseline.player.lean)<.015)
})
