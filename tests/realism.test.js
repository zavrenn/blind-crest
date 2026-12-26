import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newRace,practiceStart,rollIn,step,STEP} from '../src/race.js'
import {rollingRadius,rollTyres,tyreDrop} from '../src/tyres.js'
import {disturb,leaves,perches,wakeState} from '../src/wake.js'
import {cleared,mountain,paved,width,wooded} from '../src/track.js'

test('tyres flatten under load, roll faster at lean and keep their spin in flight',()=>{
  const b=newRace().player
  for(const rear of [false,true]){
    assert.ok(tyreDrop(1,0,rear)>tyreDrop(.5,0,rear))
    assert.equal(tyreDrop(1,.01,rear),0)
    assert.equal(tyreDrop(0,0,rear),0)
    assert.ok(rollingRadius(.86,b.s,b.x,rear)<rollingRadius(0,b.s,b.x,rear))
  }
  const {frontSpeed,rearSpeed}=b
  for(let i=0;i<30;i++)rollTyres(b,.86,STEP)
  const {frontRatio,rearRatio}=b
  assert.ok(frontRatio>1.04&&rearRatio>1.08)
  assert.ok(b.frontArc<0&&b.rearArc<0)
  b.load=b.frontLoad=0
  rollTyres(b,0,STEP)
  assert.equal(b.patchFront+b.patchRear,0)
  assert.deepEqual([b.frontRatio,b.rearRatio,b.frontSpeed,b.rearSpeed],[frontRatio,rearRatio,frontSpeed,rearSpeed])
})

test('No. 27 retracts his boot for a bike alongside or for corner entry',()=>{
  const r=practiceStart()
  rollIn(r,1)
  const ride=({player:p})=>({gas:p.s<1840,brake:p.s>=1840&&p.v>20&&p.s<2112,steer:p.s>2080?1:0})
  while(!r.result&&r.rival.s<1960)step(r,ride(r))
  const b=r.rival
  assert.ok(b.brake>.55&&b.legOut>.9)
  assert.ok(r.player.tension>.9)
  const crowded=structuredClone(r)
  Object.assign(crowded.player,{s:b.s,x:b.x+1.16,v:b.v,vx:b.vx,y:b.y,vy:b.vy,pitch:b.pitch})
  for(let i=0;i<28;i++){
    step(crowded,ride(crowded))
    step(r,ride(r))
  }
  assert.equal(crowded.contacts,0)
  assert.ok(crowded.rival.brake>.55&&crowded.rival.legOut<.3)
  assert.ok(b.legOut>.95)
  while(!r.result&&b.s<2115)step(r,ride(r))
  assert.ok(b.lean>.7&&b.legOut<.001)
  assert.ok(r.riders.every(o=>o===b||o.legOut===0))
})

test('only a passing bike close to a leaf sets it in motion, once per bike',()=>{
  const {s,x}=leaves[0]
  const pass={s:s+.12,lastS:s-.1,x:x+.4,v:68,vx:0,wheelLift:0,nextSite:0,landed:0}
  const r={elapsed:4,wakes:wakeState(),riders:[{...pass,x:x+3},{...pass,wheelLift:2},{...pass}]}
  disturb(r,STEP)
  disturb(r,STEP)
  const gusts=r.wakes.gusts[0]
  assert.equal(gusts.length,1)
  assert.ok(gusts[0].time>r.elapsed&&gusts[0].strength>0)
  assert.equal(gusts[0].side,-1)
  r.riders.push({...pass,x:x-.4})
  disturb(r,STEP)
  assert.equal(gusts.length,2)
  assert.equal(gusts[1].side,1)
})

test('woodland drifts stay on the road and can be disturbed after a late practice start',()=>{
  const drifts=leaves.filter(l=>l.s>1800)
  assert.ok(drifts.some(l=>l.s>55000))
  for(const {s,x} of drifts){
    const side=Math.sign(x)
    assert.ok(Math.abs(x)<width(s)&&wooded(s,side))
    assert.ok(!mountain(s)&&!paved(s,side)&&!cleared(s,side))
  }
  const leaf=drifts.at(-1),{s,x}=leaf
  const b={s:s+.1,lastS:s-.1,x,v:56,vx:0,wheelLift:0,nextSite:0,landed:0}
  const race={elapsed:1,wakes:wakeState(),riders:[b]}
  disturb(race,STEP)
  assert.equal(race.wakes.gusts[leaves.indexOf(leaf)].length,1)
  assert.equal(race.wakes.gusts[0],undefined)
  assert.deepEqual(race.wakes.launch,[])
})

test('landing dust requires a loaded, slipping rear tyre and quickly settles',()=>{
  const r=newRace(),b=r.player
  b.landed=.7
  b.patchRear=0
  b.rearSpeed=b.v+5
  disturb(r,STEP)
  assert.equal(r.wakes.dust.length,0)
  b.patchRear=.7
  const same=structuredClone(r)
  disturb(r,STEP)
  disturb(same,STEP)
  assert.ok(r.wakes.dust.length>0)
  assert.deepEqual(r.wakes.dust,same.wakes.dust)
  b.rearSpeed=b.v
  r.elapsed+=.5
  disturb(r,STEP)
  assert.equal(r.wakes.dust.length,0)
})

test('the first passing engine starts the gulls, and a retry restores the pasture',()=>{
  const [s,,distance]=perches[0],approach=s-distance
  const r=practiceStart()
  const pass={s:approach+.1,lastS:approach-.1,v:60,nextSite:0,landed:0}
  r.riders=[{...pass}]
  disturb(r,STEP)
  const launch=r.wakes.launch[0]
  assert.ok(Math.abs(launch-(r.elapsed-STEP/2))<1e-8)
  r.elapsed+=1
  r.riders=[{...pass}]
  disturb(r,STEP)
  assert.deepEqual(r.wakes.launch,[launch])
  assert.deepEqual(practiceStart().wakes.launch,[])
  assert.equal(practiceStart().player.struck,1)
  assert.equal(newRace().player.struck,0)
})
