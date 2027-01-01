import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newRace,practiceStart,referenceInput,ridingPose,ridingStyle,rollIn,seatLift,step,STEP} from '../src/race.js'
import {corneringForce,profile,rearProfile,rollingRadius,rollTyres,support,tyreDrop,tyreForces,tyreRelief} from '../src/tyres.js'
import {disturb,leaves,perches,wakeState} from '../src/wake.js'
import {bank,cleared,mountain,paved,width,wooded} from '../src/track.js'

test('sustained bumps lift the rider on the pegs and the knees isolate the helmet',()=>{
  const r=practiceStart({from:37200,to:37600})
  rollIn(r,1)
  const b=r.player
  function rideTo(s){
    while(!r.result&&b.s<s)step(r,referenceInput(r,.94))
    assert.equal(r.result,'')
    assert.ok(b.v>65&&Math.abs(b.lean)<.2&&!b.air)
  }
  // Both measurements on the run into Ramsey are upright at speed.
  rideTo(37330)
  assert.ok(seatLift(b)>.03)
  const eye=ridingPose(r).y,seat=seatLift(b)
  b.ripple+=.01
  assert.ok(seatLift(b)<seat-.003)
  assert.ok(ridingPose(r).y<eye-.002)
  b.ripple-=.01
  rideTo(37540)
  assert.ok(Math.abs(seatLift(b))<.003&&b.brace<.05)
  assert.ok(eye>ridingPose(r).y+.09)
})

test('the tyre on grass loses grip independently and the other still carries load',()=>{
  const b=newRace().player
  const sample=(frontEdge,rearEdge)=>{
    const tyre={...b,frontEdge,rearEdge,frontLoad:.5,load:1}
    let force
    for(let i=0;i<54;i++)force=tyreForces(tyre,6,10,STEP).force
    return {...tyre,force}
  }
  const road=sample(0,0),enter=sample(1,0),leave=sample(0,1)
  assert.ok(enter.frontSlide>.96&&enter.rearSlide<.02)
  assert.ok(leave.frontSlide<.02&&leave.rearSlide>.96)
  assert.equal(road.force,enter.force)
  assert.ok(leave.force<.4*road.force)
  assert.ok(enter.cornerGrip<road.cornerGrip&&leave.cornerGrip<road.cornerGrip)
})

test('spare front grip cannot cover a sliding rear and the catch steers the bike',()=>{
  const b=newRace().player
  Object.assign(b,{load:1,frontLoad:.5,v:30,frontSpeed:30,rearSpeed:30,bar:0,yaw:0,yawV:0})
  tyreForces(b,0,10,STEP)
  assert.equal(corneringForce(b,10,0,0),10)
  b.rearEdge=1
  for(let i=0;i<36;i++)tyreForces(b,0,10,STEP)
  assert.ok(b.cornerGrip>10)
  assert.ok(corneringForce(b,10,0,0)<=5+b.rearCorner)
  b.yaw=.05
  const turning=corneringForce(b,10,0,0)
  b.bar=-.04
  const caught=corneringForce(b,10,0,0)
  assert.ok(caught<turning-.8)
  b.yaw=-b.yaw
  b.bar=-b.bar
  assert.equal(corneringForce(b,-10,0,0),-caught)
  b.load=b.frontLoad=0
  assert.equal(corneringForce(b,10,0,1),0)
})

test('player and rivals balance the combined load over the rounded contact patches',()=>{
  const r=newRace(),patch={}
  for(const b of r.riders)for(const side of [-1,1]){
    const lean=side*Math.PI/4
    Object.assign(b,{s:11540,x:side,lean,hips:0,shoulders:0,rollRate:0})
    const centred=ridingStyle(b,r).lean
    // At 45 degrees the two patches sit about 6 cm inside the wheel centres.
    assert.ok(side*(centred-lean)>.09&&side*(centred-lean)<.14)
    b.hips=b.shoulders=.7*side
    const pose=ridingStyle(b,r)
    assert.ok(side*pose.lean<side*centred-.06)
    if(b===r.player){
      assert.equal(pose.lean,ridingPose(r).roll)
      assert.equal(pose.dive,ridingPose(r).dive)
    }
    const angle=pose.lean+Math.atan(bank(b.s)-.008*b.x)
    // With unchanged suspension travel the steering head and tail
    // follow the difference in axle rises on the two tyre shoulders.
    const front=support(angle,.063,profile,patch)-.318
    const rear=support(angle,.105,rearProfile,patch)-.336
    assert.ok(Math.abs(1.412*Math.sin(pose.dive-b.dive)-(front-rear))<.003)
    let offset=0
    for(const [w,section] of [[.063,profile],[.105,rearProfile]]){
      support(angle,w,section,patch)
      offset+=.5*patch.x*Math.cos(angle)
    }
    const height=.57+.5*(rollingRadius(pose.lean,b.s,b.x,true)+rollingRadius(pose.lean,b.s,b.x,false))-.327
    const shift=.035*(pose.hips??b.hips)+.03*(pose.shoulders??b.shoulders)
    assert.ok(Math.abs(pose.lean+Math.atan2(shift-offset,height)-lean)<.012)
  }
})

test('full steering rolls up to the inside peg clearance on either side',()=>{
  for(const side of [-1,1]){
    const r=newRace(),b=r.player
    r.directLean=true
    for(let i=0;i<1/STEP;i++)step(r,{steer:side,gas:.3,brake:0})
    const roll=side*(ridingPose(r).roll+Math.atan(bank(b.s)-.008*b.x))
    assert.equal(r.result,'')
    assert.ok(roll>.95&&roll<1.03)
  }
})

test('direct lean countersteers both ways, holds the requested angle and releases to upright',()=>{
  const start=newRace()
  start.directLean=true
  Object.assign(start.player,{lean:0,rollRate:0,bar:0,x:0,vx:0})
  for(const side of [-1,1]){
    const straight=structuredClone(start),r=structuredClone(start),p=r.player
    for(let i=1;i<=170;i++){
      step(straight,{gas:1,brake:0,steer:0})
      step(r,{gas:1,brake:0,steer:i<=90?side*.3:0})
      assert.equal(straight.player.lean,0)
      if(i===14){
        assert.ok(side*p.bar<0&&side*p.rollRate>0)
        assert.ok(side*(p.vx-straight.player.vx)<-.08)
      }
      if(i===90){
        assert.ok(side*p.bar>0&&side*p.lean>.3&&side*p.lean<.33)
        assert.ok(side*(p.vx-straight.player.vx)>.7)
      }
    }
    assert.equal(r.result,'')
    assert.ok(Math.abs(p.lean)<.03)
    assert.ok(side*(p.x-straight.player.x)>.65)
  }
})

test('direct control takes over a flying start at the same lean on slow and fast displays',()=>{
  const section={from:2115,to:2260}
  const start=practiceStart(section)
  rollIn(start,1)
  for(const fps of [24,144]){
    const r=practiceStart(section)
    r.directLean=true
    for(let i=1;i<=fps;i++)rollIn(r,i/fps)
    assert.deepEqual(r.player,start.player)
    assert.ok(r.pressure>.7&&r.pressure<.8)
    for(let i=0;i<86;i++)step(r,{gas:.16,brake:0,steer:0})
    assert.ok(r.player.lean<.16&&r.player.lean>0)
    assert.equal(r.result,'')
  }
})

test('excess drive steps the rear out and trail braking overloads the front progressively',()=>{
  const base=newRace()
  while(base.player.s<2115&&!base.result)step(base,referenceInput(base,.94))
  assert.equal(base.result,'')
  for(const brake of [0,1]){
    const r=structuredClone(base),b=r.player
    Object.assign(b,{lean:.994,gas:1-brake,brake,frontLoad:brake?.71:.5,gear:1,cut:0,rpm:12000})
    const near=brake?'frontSlide':'rearSlide',far=brake?'rearSlide':'frontSlide'
    const apply={gas:1-brake,brake,steer:1}
    step(r,apply)
    const first=b[near]
    for(let i=1;i<15;i++)step(r,apply)
    assert.ok(first>0&&first<b[near]&&b[near]>.19&&b[far]<.02)
    assert.ok(brake?b.frontSpeed<b.v-.3:b.rearSpeed>b.v+.45)
    const turn=b.cornerGrip
    for(let i=0;i<20;i++)step(r,apply)
    const yaw=Math.abs(b.yaw)
    assert.ok(brake?b.yaw<-.006:b.yaw>.035)
    const release={gas:.18,brake:0,steer:1}
    step(r,release)
    assert.ok(Math.abs(b.yaw)>.95*yaw&&b[near]>.08)
    for(let i=0;i<108;i++)step(r,release)
    assert.ok(b[near]<.01&&Math.abs(b.yaw)<.001&&b.cornerGrip>turn)
    assert.equal(r.result,'')
  }
})

test('a sustained slide costs more grip than a brief torque pulse',()=>{
  const b=newRace().player
  Object.assign(b,{frontLoad:.5,load:1,v:30,frontSpeed:30,rearSpeed:30})
  const onset=tyreForces(b,12,11,STEP)
  b.rearSpeed=33.2
  let sustained
  for(let i=0;i<50;i++)sustained=tyreForces(b,12,11,STEP)
  assert.ok(sustained.force<.9*onset.force)
  assert.ok(b.rearSlide>.98&&b.frontSlide===0)
  b.frontLoad=b.load=0
  assert.equal(tyreForces(b,12,11,STEP).force,0)
  assert.equal(b.cornerGrip,0)
})

test('both tyres follow a rolling arc onto and off the end of a raised kerb',()=>{
  for(const [s,sign] of [[49667,-1],[49746,1]]){
    const x=-width(s)-.14
    for(const rear of [false,true]){
      const at=d=>tyreRelief(s+sign*d,x,0,rear)
      const r=rear?.336:.318
      assert.ok(at(0)>.11&&at(.36)<0)
      assert.ok(Math.abs(at(.18)-at(0)+r-Math.sqrt(r*r-.18*.18))<.001)
    }
    // Only the oblique approach brings the shoulder onto the block.
    const y=-width(s)+.026
    assert.ok(tyreRelief(s+sign*.158,y,0,false,null,.32*sign)>.06)
    assert.ok(tyreRelief(s+sign*.158,y,0,false)<.01)
  }
})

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

test('cornering on the shoulder raises engine speed and brings the upshift forward',()=>{
  function ride(v,lean){
    const r=newRace(),b=r.player
    Object.assign(b,{v,gear:5,rpm:14000*v/83.3,frontSpeed:v,rearSpeed:v,cut:0})
    // Compare the same road speed and slip with the tyre on its
    // centre and on its shoulder. Let the contact patch settle first.
    for(let i=0;i<30;i++)rollTyres(b,lean,STEP)
    step(r,{gas:1,brake:0,steer:0})
    return b
  }
  const up=ride(62,0),over=ride(62,.86)
  assert.equal(over.gear,up.gear)
  assert.equal(over.rearSpeed,up.rearSpeed)
  assert.ok(over.rpm>up.rpm+150)
  assert.equal(ride(76,0).gear,5)
  assert.equal(ride(76,.86).gear,6)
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
