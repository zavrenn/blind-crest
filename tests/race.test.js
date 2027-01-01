import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newRace, rollingStart, rollIn, rollOut, ridingPose, deepTuck, seatLift, SAG, STEP, step, referenceInput} from '../src/race.js'
import {wheelRelief} from '../src/verge.js'
import {TOP_SPEED,racingLine} from '../src/course/line.js'
import {BEND_EXIT, CREST, FINISH, elevation, width, roadRelief, surfaceY, grade, heading, point} from '../src/track.js'

const open={gas:1,brake:0,steer:0}
const controls=(p,marker=1840)=>({
  gas:p.s<marker||p.s>2135,
  brake:p.s>=marker&&p.v>20&&p.s<2112,
  steer:p.s>=2080&&p.s<2165?1:0
})

function run(drive,observe=()=>{},fps=60){
  const r=newRace()
  let bank=0
  for(let frame=0;frame<fps*45&&!r.result&&r.player.s<BEND_EXIT;frame++){
    bank+=1/fps
    while(bank>=STEP&&!r.result&&r.player.s<BEND_EXIT){
      step(r,drive(r.player))
      observe(r)
      bank-=STEP
    }
  }
  return r
}

test('the moving countdown hands over at the same line and speed at every cadence',()=>{
  const expected=newRace()
  assert.ok(Math.abs(expected.player.s)<.01)
  assert.ok(Math.abs(expected.player.v-62.5)<.1)
  for(const fps of [23,60,144]){
    const r=rollingStart()
    let prev=r.player.s
    for(let i=0;i<=fps;i++){
      const fraction=rollIn(r,i/fps)
      assert.ok(fraction>=0&&fraction<STEP)
      assert.ok(r.player.s>=prev&&r.player.s-prev<62*(1/fps+STEP))
      prev=r.player.s
    }
    assert.deepEqual(r,expected)
  }
})

test('a full lap clears every bend, resolves late finishes and preserves the split on roll-out',()=>{
  const r=newRace(),p=r.player
  let metres=0,compression=0,rebound=1
  let firstJump=0,secondJump=0,clearance=Infinity
  const bridgeJumps=new Set(),milntownJumps=new Set()
  let lightest=1
  let sulby=0,tucked=0,braking=0,mile=0,sheltered=0
  while(!r.result&&r.time<2400){
    step(r,referenceInput(r,.962))
    if(p.s>21015&&p.s<21064)compression=Math.max(compression,p.load)
    if(p.s>21064&&p.s<21124)rebound=Math.min(rebound,p.load)
    if(p.s>24380&&p.s<24445)firstJump=Math.max(firstJump,p.air)
    if(p.s>24710&&p.s<24770)secondJump=Math.max(secondJump,p.air)
    if(p.s>35820&&p.s<35890)lightest=Math.min(lightest,p.frontLoad)
    if(p.s>43800&&p.s<45800){
      mile=Math.max(mile,3.6*p.v)
      if(deepTuck(p)>.78&&Math.abs(p.lean)>.18)sheltered+=STEP
    }
    if(p.s>31400&&p.s<31920){
      sulby=Math.max(sulby,3.6*p.v)
      tucked=Math.max(tucked,deepTuck(p))
      braking=Math.max(braking,p.brake)
    }
    for(const b of r.riders){
      if(b.s>24360&&b.s<24850)clearance=Math.min(clearance,width(b.s)-Math.abs(b.x))
      if(b.s>24780&&b.s<24800)assert.equal(b.air,0)
      if(b.s>27632&&b.s<27645&&b.air>.04)bridgeJumps.add(b.number)
      if(b.s>27650&&b.s<27670)assert.equal(b.air,0)
      if(b.s>37020&&b.s<37057){
        assert.ok(b.air<.19)
        if(b.air>.04)milntownJumps.add(b.number)
      }
      if(b.s>37057&&b.s<37105)assert.equal(b.air,0)
    }
    assert.equal(r.contacts,0)
    if(p.s>=metres){
      for(const b of r.riders){
        assert.ok(Math.abs(b.x)<width(b.s))
        assert.ok(Number.isFinite(b.y+b.pitch+b.lean+b.v))
      }
      metres+=5
    }
  }
  assert.equal(r.result,'Victory')
  assert.ok(firstJump>.01&&firstJump<.18,'the bike briefly lifts before the right at Rhencullen')
  assert.ok(secondJump>firstJump&&secondJump<.25,'the second jump lifts the bike higher alongside the cottages')
  assert.ok(clearance>.4,'all riders have room to land at Rhencullen')
  assert.equal(bridgeJumps.size,r.riders.length,'every bike clears the crest at Ballaugh')
  assert.ok(lightest<.08,'the fork unloads at K Tree')
  assert.equal(milntownJumps.size,r.riders.length,'every bike lifts over Milntown Bridge')
  assert.ok(compression>1.5&&rebound<.85&&rebound>0,'suspension loads and releases at Barregarrow')
  assert.ok(mile>300&&mile<325&&sheltered>3,'the rider stays low through the Mountain Mile kinks')
  assert.ok(tucked>.95&&sulby>310&&sulby<325,'the rider gets behind the screen on Sulby Straight')
  assert.ok(braking<.01,'the rider carries speed out of the tuck before braking for Sulby Bridge')
  assert.ok(metres>=FINISH&&p.finish>990&&p.finish<1100)
  assert.ok(Math.abs(p.finish-r.time)<STEP)
  const {gap,result,standings}=r
  const time=p.finish,speed=p.v
  const runnerUp=r.rivals.find(b=>b.position===2)
  assert.ok(!runnerUp.finish&&gap>0)
  for(let i=0;i<180;i++)rollOut(r)
  assert.ok(p.v<speed&&p.s>FINISH+60)
  while(!r.riders.every(b=>b.finish)&&r.time<time+60)rollOut(r)
  assert.equal(p.finish,time)
  assert.equal(r.result,result)
  assert.equal(Math.round(runnerUp.finish*1000)-Math.round(time*1000),Math.round(gap*1000))
  assert.deepEqual(standings,r.riders.map(b=>({number:b.number,time:b.finish})).sort((a,b)=>a.time-b.time))
})

test('the rolling start, gears, chase, apex and overtake form one continuous run',()=>{
  const start=newRace()
  assert.ok(start.player.v*3.6>220)
  assert.ok(start.rival.s>start.player.s)
  let pass=0, lean=0, bump=false
  const gears=new Set()
  const r=run(controls,({player:p,rival:o,bump:contact})=>{
    assert.ok(Math.abs(p.x)<width(p.s))
    assert.ok(Math.abs(o.x)<width(o.s))
    if(!pass && p.s>o.s)pass=p.s
    if(p.s>2090 && p.s<2150)lean=Math.max(lean,p.lean)
    gears.add(p.gear)
    bump ||= contact>0
  })
  assert.ok(pass>500&&pass<CREST)
  assert.ok(lean>.76&&lean<1.06)
  assert.ok(gears.has(3)&&gears.has(6))
  assert.equal(bump,false)
  assert.equal(r.result,'')
  assert.ok(r.player.s>=BEND_EXIT&&r.player.position===1)
  assert.ok(r.player.finish===0&&r.time>32&&r.time<40)
})

test('a steady steering input carries the lean into the corner',()=>{
  for(const entry of [2075,2080,2085]){
    let peak=0, drop=0
    const result=run(p=>({...controls(p),steer:p.s>entry&&p.s<2165?1:0}),({player:p})=>{
      if(p.s<2094||p.s>2116)return
      peak=Math.max(peak,p.lean)
      drop=Math.max(drop,peak-p.lean)
    })
    assert.ok(result.player.s>=BEND_EXIT)
    assert.ok(peak>.74)
    assert.ok(drop<.1,'bike stood up by '+(drop*180/Math.PI).toFixed(1)+' degrees')
  }
})

test('the last downshift happens under braking before full lean, and first holds through Quarterbridge',()=>{
  let last=4
  run(controls,({player:p})=>{
    if(p.gear<last){
      assert.ok(p.brake>.7)
      assert.ok(Math.abs(p.lean)<.45)
    }
    if(p.s>2080&&p.s<2160)assert.equal(p.gear,1)
    last=p.gear
  })
})

test('the gearbox selects fifth under braking and holds sixth on a powered exit',()=>{
  const entry=newRace(),exit=newRace()
  // A fast right in sixth. Both riders pass through the same lean angle
  // on opposite sides of the apex.
  for(const r of [entry,exit]){
    const braking=r===entry,v=braking?64.15:61
    Object.assign(r.player,{gear:6,v,frontSpeed:v,rearSpeed:v,rpm:14000*v/TOP_SPEED,
      lean:.606,rollRate:braking?.64:-1.26,brake:braking?.6:0,gas:braking?0:1})
  }
  step(entry,{gas:0,brake:.6,steer:0})
  assert.equal(entry.player.gear,5)
  for(let i=0;i<54;i++){
    step(exit,open)
    assert.equal(exit.player.gear,6)
    assert.equal(exit.player.cut,0)
  }
  assert.ok(exit.player.v>61&&exit.player.lean<.4)
})

test('the screen shelters the rider at speed and sixth runs out of revs under drive',()=>{
  function ride(v,crouch){
    const r=newRace()
    Object.assign(r.player,{gear:6,v,frontSpeed:v,rearSpeed:v,rpm:14000*v/TOP_SPEED,crouch})
    step(r,open)
    return r
  }
  const low=ride(86,1),high=ride(86,0)
  assert.ok(ridingPose(low).y<ridingPose(high).y-.04)
  assert.ok(low.player.accel>high.player.accel+2)
  assert.ok(low.player.power>.99)
  const cut=ride(TOP_SPEED,1).player
  assert.equal(cut.power,0)
  assert.ok(cut.accel<0&&cut.v>TOP_SPEED-.1)
})

test('the suspension follows the repairs after Ago’s Leap without launching either bike',()=>{
  for(const marker of [1832,1840]){
    let onRepairs=false
    const r=run(p=>controls(p,marker),({player,rival})=>{
      for(const b of [player,rival])if(b.s>1360&&b.s<1765){
        assert.ok(b.air<.001)
        if(Math.abs(b.heave)>.001)onRepairs=true
      }
    })
    assert.ok(r.player.s>=BEND_EXIT&&onRepairs)
  }
})

test('the fork and shock cross a service repair in wheelbase order',()=>{
  const r=newRace(),p=r.player
  let front=0,rear=0,frame=0
  while(p.s<18&&!r.result){
    step(r,open)
    if(p.s<9)continue
    const offset=.706*p.vx/p.v
    assert.equal(p.frontStep,roadRelief(p.s+.706,p.x+offset))
    assert.equal(p.rearStep,roadRelief(p.s-.706,p.x-offset))
    if(!front&&p.frontStep<-.004)front=p.s
    if(!rear&&p.rearStep<-.004)rear=p.s
    if(!frame&&p.ripple<-.002)frame=p.s
  }
  assert.ok(front>10&&frame>front)
  assert.ok(Math.abs(rear-front-1.412)<STEP*p.v)
})

test('hard braking compresses the fork while the tail rises, then releases the front progressively',()=>{
  const r=newRace(),p=r.player
  const ends=()=>{
    const {rise,dive}=ridingPose(r)
    const pitch=.706*Math.sin(dive+p.rock)
    return [rise+pitch,rise-pitch]
  }
  for(let j=0;j<330;j++)step(r,{gas:0,brake:1,steer:0})
  const [fork,tail]=ends()
  assert.ok(fork<-.062&&fork>-.088)
  assert.ok(tail>.018&&tail<.04)
  step(r,open)
  assert.ok(Math.abs(ends()[0]-fork)<.003)
  for(let j=0;j<90;j++)step(r,open)
  assert.ok(ends()[0]>0)
  assert.ok(!r.result)
})

test('free wheels cannot transmit road ripples or brake load through the arms',()=>{
  const r=newRace(),p=r.player
  while(!r.result&&p.flight<.17)step(r,open)
  assert.ok(p.air>.1)
  for(let j=0;j<20;j++){
    step(r,{gas:0,brake:1,steer:0})
    assert.ok(p.air>0)
    assert.ok(p.frontStep===0&&p.rearStep===0)
    assert.ok(Math.abs(p.plunge)<.001)
    assert.ok(Math.abs(p.surge)<.003&&p.posture<.01)
  }
})

test('the rider looks through the bend before tipping in and holds the upper body inside on exit',()=>{
  const r=newRace(),p=r.player
  const reach=s=>{
    while(!r.result&&p.s<s)step(r,controls(p))
    assert.ok(!r.result)
  }
  reach(2071)
  assert.ok(p.gaze>.1&&Math.abs(p.lean)<.04)
  reach(2085)
  assert.ok(p.hips>p.shoulders+.06&&p.shoulders>0)
  reach(2115)
  assert.ok(p.shoulders>.7&&p.hips>.7&&p.posture<.1)
  reach(2135)
  assert.ok(p.shoulders>p.hips+.05&&p.gaze<.3)
})

test('braking early costs track position at Quarterbridge and a crash freezes the race',()=>{
  const slow=run(p=>controls(p,1817))
  const fast=run(controls)
  assert.equal(slow.player.position,4)
  assert.ok(slow.rival.s>slow.player.s&&fast.rival.s<fast.player.s)
  assert.ok(slow.time>fast.time)
  const missed=run(()=>open)
  assert.equal(missed.result,'Off course')
  const snapshot=structuredClone(missed)
  step(missed,open)
  assert.deepEqual(snapshot,missed)
})

test('flight follows gravity, ends in suspension compression and depends on speed',()=>{
  function jump(gas){
    const r=newRace(),p=r.player
    let height=0,start=0,landing=0,compression=0
    while(p.s<CREST+95&&!r.result&&r.time<26){
      const vy=p.vy, air=p.air
      step(r,{...open,gas})
      assert.ok(Math.abs(p.y-elevation(p.s)-p.air)<.0002)
      height=Math.max(height,p.air)
      if(p.air>.001&&!start)start=p.s
      if(air>.01&&p.air>.01)assert.ok(Math.abs(p.vy-vy+9.81*STEP)<1e-8)
      if(p.landed>.05&&!landing)landing=p.s
      if(landing)compression=Math.min(compression,p.heave)
    }
    assert.ok(start>CREST-20&&start<CREST+5)
    assert.ok(landing>CREST&&landing<CREST+60)
    assert.ok(compression<-.01)
    return height
  }
  const fast=jump(1)
  assert.ok(fast>.2&&fast<.42)
  assert.ok(jump(.8)<fast*.5)
})

test('a crossfall change on the landing does not launch either bike twice',()=>{
  const r=newRace()
  const touchdown=new Set()
  while(r.player.s<CREST+110&&!r.result){
    step(r,open)
    for(const b of [r.player,r.rival]){
      if(b.landed>.05)touchdown.add(b)
      if(touchdown.has(b))assert.ok(b.air<.0002)
    }
  }
  assert.equal(touchdown.size,2)
})

test('the lead bike absorbs the raised lip and carries its momentum into the landing',()=>{
  const r=newRace(),b=r.rival
  let peak=0,airtime=0,landings=0
  while(b.s<CREST+100&&!r.result&&r.time<24){
    const velocity=b.vy+b.heaveV, height=b.y+b.heave, flying=b.air>0
    step(r,open)
    if(b.s<CREST-50)continue
    const next=b.vy+b.heaveV
    assert.ok(Math.abs(b.y+b.heave-height-.5*(velocity+next)*STEP)<1e-9)
    if(flying)assert.ok(Math.abs(next-velocity+9.81*STEP)<1e-9)
    if(!flying&&b.air>0)assert.ok(b.brace>.2,'take weight on the pegs before takeoff')
    if(b.air>0){
      assert.equal(b.heave,SAG)
      peak=Math.max(peak,b.air)
      airtime+=STEP
    }else if(flying){
      landings++
      assert.ok(b.heaveV<0&&b.brace>.7)
    }
  }
  assert.equal(landings,1)
  assert.ok(peak>.06&&peak<.22)
  assert.ok(airtime>.28&&airtime<.56)
})

test('No. 27 eases the throttle at the lip and pitches down towards the landing',()=>{
  const r=newRace(),b=r.rival
  let approach=1,launch=0,coast=1
  while(!b.closing&&!r.result&&r.time<24){
    step(r,open)
    if(b.s<CREST-30)continue
    if(!launch&&!b.air)approach=Math.min(approach,b.gas)
    if(!b.air)continue
    const pitch=b.pitch+b.dive
    if(!launch){
      launch=pitch
      assert.ok(b.gas>approach+.065)
    }
    coast=Math.min(coast,b.gas)
    assert.equal(b.load,0)
    assert.ok(Math.abs(b.lean)<.37)
  }
  assert.ok(b.closing>0&&coast<.45&&b.gas>coast)
  assert.ok(launch>b.pitch+b.dive+.01)
})

test('the rear tyre loads first and pitches the fork down into contact',()=>{
  const r=newRace(),b=r.rival
  while(!b.closing&&!r.result&&r.time<24)step(r,open)
  assert.ok(b.closing>0&&b.wheelLift>0)
  const pitch=b.pitch+b.dive
  let rearOnly=0
  for(let i=0;i<18;i++){
    const freeSpeed=b.frontSpeed
    step(r,open)
    assert.equal(b.air,0)
    assert.ok(b.load>0)
    if(b.frontLoad>0)break
    assert.ok(freeSpeed-b.frontSpeed>0&&freeSpeed-b.frontSpeed<.01)
    assert.equal(b.frontStep,0)
    rearOnly+=STEP
  }
  assert.ok(rearOnly>.01&&rearOnly<.06)
  assert.ok(b.frontLoad>0&&b.frontLoad<b.load)
  assert.ok(b.pitch+b.dive<pitch-.004&&b.pitchV<0)
  const landingSpeed=b.frontSpeed
  step(r,open)
  assert.ok(b.frontSpeed<landingSpeed-.1)
})

test('the rider folds on the descent and keeps weight on the pegs through touchdown',()=>{
  const r=newRace(),b=r.rival
  let apex=0,atApex=0
  while(!b.closing&&r.time<24&&!r.result){
    step(r,open)
    if(b.air>apex){
      apex=b.air
      atApex=seatLift(b)
    }
  }
  assert.ok(b.closing>0)
  const atContact=seatLift(b)
  assert.ok(atApex-atContact>.004,'knees should start bending before impact')
  for(let i=0;i<Math.round(.1/STEP);i++)step(r,open)
  const compressed=seatLift(b)
  assert.ok(compressed>.01&&compressed<atContact)
  assert.ok(atContact-compressed<.025,'rider collapsed onto the seat')
  for(let i=0;i<Math.round(.5/STEP);i++)step(r,open)
  assert.ok(Math.abs(seatLift(b))<.01)
})

test('the suspension, shoulders and helmet take the landing in sequence',()=>{
  const r=newRace()
  const traces=[[],[]]
  while(r.player.s<CREST+124&&!r.result&&r.time<24){
    const eye=ridingPose(r)
    step(r,open)
    if(r.player.s<CREST-56)continue
    const next=ridingPose(r)
    assert.ok(Math.abs(next.y-eye.y)<.3*STEP,'helmet jumped relative to the bars')
    assert.ok(Math.abs(next.chin-eye.chin)<.23*STEP,'gaze snapped down at the landing')
    for(const [i,b] of [r.player,r.rival].entries()){
      if(b.closing||traces[i].length)traces[i].push([-b.heave,b.flex,b.nod])
    }
  }
  for(const trace of traces){
    assert.ok(trace.length>0)
    const [shock,shoulders,neck]=[0,1,2].map(i=>{
      const values=trace.map(row=>row[i])
      return values.indexOf(Math.max(...values))*STEP
    })
    assert.ok(shock>0&&shock<shoulders&&shoulders<neck&&neck<.32)
  }
})

test('free wheels respond to motor torque and brakes without changing the jump trajectory',()=>{
  const launch=newRace()
  while(launch.player.s<CREST)step(launch,open)
  function fly(gas,brake){
    const r=structuredClone(launch)
    for(let i=0;i<68;i++)step(r,{gas,brake,steer:0})
    return r.player
  }
  const drive=fly(1,0),coast=fly(0,0),braking=fly(0,1)
  assert.ok(drive.air>.2)
  assert.equal(drive.air,braking.air)
  assert.equal(drive.v,coast.v)
  assert.equal(drive.frontSpeed,coast.frontSpeed)
  assert.ok(braking.frontSpeed<coast.frontSpeed)
  assert.ok(drive.rearSpeed>coast.rearSpeed&&coast.rearSpeed>braking.rearSpeed)
  assert.ok(drive.pitch>coast.pitch&&coast.pitch>braking.pitch)
  assert.ok(drive.rpm<=14000&&drive.rpm>coast.rpm&&coast.rpm>braking.rpm)
})

test('missing the turn, running into the other bike and sustained left steering all end the race',()=>{
  const straight=run(p=>({...controls(p),steer:0}))
  assert.equal(straight.result,'Off course')
  assert.ok(straight.player.s>2100&&straight.player.s<2150)
  // Leave too little time to steer clear of a much slower bike.
  const contact=newRace()
  place(contact.player,420,0,67)
  place(contact.rival,428,0,37)
  while(!contact.result&&contact.time<1)step(contact,open)
  assert.equal(contact.result,'Contact')
  const left=run(()=>({...open,steer:-1}))
  assert.equal(left.result,'Off course')
  assert.ok(left.player.x<0&&left.player.s<200)
})

test('a brush beside the rear wheel does not change longitudinal position',()=>{
  const r=newRace(),p=r.player
  r.rival.s=p.s+1.44
  r.rival.x=p.x-.3
  p.vx=-1.6
  const clean=structuredClone(r)
  clean.rival.s+=3
  step(clean,open)
  step(r,open)
  assert.ok(r.bump>0)
  assert.ok(p.vx>r.rival.vx)
  assert.ok(Math.abs(p.s-clean.player.s)<.00001)
  assert.ok(r.rival.vx<clean.rival.vx)
})

test('the helmet lags a glancing impact in the direction opposite the shove',()=>{
  for(const side of [-1,1]){
    const r=newRace(),p=r.player
    Object.assign(r.rival,{s:p.s+.05,x:p.x-side*.805,v:p.v,vx:0,lean:p.lean})
    p.vx=-side*3
    const clear=structuredClone(r)
    clear.rival.s+=5
    step(clear,open)
    step(r,open)
    assert.ok(r.bump>0&&side*(p.vx-clear.player.vx)>0)
    assert.ok(side*(r.swayV-clear.swayV)<0)
    assert.ok(r.headV<clear.headV)
    assert.ok(Math.abs(r.sway-clear.sway)<.002)
  }
})

test('a glancing pass at the braking boards costs speed without ending the race',()=>{
  const r=newRace(),p=r.player,o=r.rival
  place(p,1852,-1,70,-.25)
  place(o,1852.62,-1.72,63)
  const speed=p.v
  step(r,open)
  assert.ok(r.bump>0&&p.v<speed&&speed-p.v<1)
  assert.ok(p.vx>o.vx)
  for(let i=0;i<60;i++)step(r,open)
  assert.equal(r.result,'')
  assert.ok(p.s>o.s)
  assert.equal(r.bump,0)
})

test('a small rear tap separates the tyres while hard rear and side impacts end the run',()=>{
  function hit(gap,offset,closing,side){
    const r=newRace(),p=r.player,o=r.rival
    Object.assign(o,{s:p.s+gap,x:p.x-offset,v:p.v-closing,vx:0,lean:p.lean})
    p.vx=-side
    step(r,open)
    return r
  }
  const tap=hit(2.054,0,1.5,0)
  assert.equal(tap.result,'')
  assert.ok(tap.bump>0&&tap.player.v<tap.rival.v)
  assert.ok(tap.rival.s-tap.player.s>=2.05-1e-9)
  assert.equal(hit(2.07,0,9,0).result,'Contact')
  assert.equal(hit(.05,.82,1,6).result,'Contact')
})

test('a short trip onto the open mountain verge costs grip and speed but is recoverable',()=>{
  const r=wide(43780,-1,.45),p=r.player
  const entry=p.v
  let grip=Infinity,rock=0
  for(let i=0;i<350;i++){
    step(r,{...open,gas:0})
    grip=Math.min(grip,p.cornerGrip)
    rock=Math.max(rock,Math.abs(p.rock))
  }
  assert.ok(entry-p.v>2&&grip<8&&rock>.003)
  assert.equal(r.offTime,0)
  assert.equal(p.verge,0)
  assert.equal(r.result,'')
  assert.ok(Math.abs(p.x)<width(p.s))
})

function place(b,s,x,v,vx=0){
  Object.assign(b,{s,x,v,vx,y:surfaceY(s),vy:grade(s)*v,lean:0,pitch:grade(s),rollRate:0})
}

function wide(s,side,distance,lean=0){
  const r=newRace(),x=side*(width(s)+distance)
  place(r.player,s,x,32)
  // Start on the verge at ride height. Dropping the bike from the
  // asphalt plane would start the recovery with the front in the air.
  const front=wheelRelief(s+.706,x),rear=wheelRelief(s-.706,x)
  Object.assign(r.player,{lean,frontStep:front,rearStep:rear,ripple:(front+rear)/2,rock:(front-rear)/1.412})
  step(r,open)
  return r
}

test('sustained cornering compresses the springs without adding grip from the road',()=>{
  function settled(side){
    const r=newRace(),b=r.player,steer=.72*side
    place(b,2730,0,32)
    Object.assign(r,{directLean:true,time:0,pressure:steer})
    b.lean=.77*side
    for(let i=0;i<46;i++)step(r,{gas:.18,brake:0,steer})
    return b
  }
  const upright=settled(0)
  for(const side of [-1,1]){
    const turned=settled(side)
    assert.ok(turned.heave<upright.heave-.008&&turned.heave>upright.heave-.014)
    assert.ok(Math.abs(turned.load-upright.load)<.025)
  }
})

test('paving, drains and soft ground change tyre response without moving the course limits',()=>{
  const entrance=wide(4640,-1,.45),path=wide(17731,1,.45)
  const drain=wide(54754,-1,.45),grass=wide(43780,-1,.45)
  for(const r of [entrance,path,drain,grass]){
    assert.equal(r.result,'')
    assert.equal(r.offTime,STEP)
  }
  for(const axle of ['frontStep','rearStep']){
    assert.ok(path.player[axle]>.075)
    assert.ok(entrance.player[axle]>-.015&&entrance.player[axle]<0)
    assert.ok(drain.player[axle]<-.016&&drain.player[axle]>-.025)
    assert.ok(grass.player[axle]<-.035)
  }
  assert.ok(entrance.player.verge<drain.player.verge)
  assert.ok(drain.player.verge<grass.player.verge)
})

test('the broken right edge at Lambfell runs onto a flush walking strip',()=>{
  const raised=wide(17731,1,.45).player.verge
  for(const s of [16503,16731,17261,17511]){
    const r=wide(s,1,.45)
    assert.equal(r.result,'')
    for(const step of [r.player.frontStep,r.player.rearStep])assert.ok(Math.abs(step)<.023)
    assert.ok(r.player.verge<raised)
  }
})

test('a rider can cross from asphalt to the grass and recover as the suspension settles',()=>{
  const r=newRace(),p=r.player
  place(p,43780,-width(43780)+.17,32,-1.2)
  let verge=false
  for(let i=0;i<360;i++){
    step(r,{...open,gas:0})
    if(p.verge>.98&&p.frontStep<-.035&&p.rearStep<-.035)verge=true
  }
  assert.ok(verge&&Math.abs(p.x)<width(p.s))
  assert.equal(r.offTime,0)
  assert.equal(r.result,'')
})

test('a tall kerb lifts the chassis as the fork and swingarm reach their stops',()=>{
  const r=newRace(),p=r.player
  place(p,50841,-width(50841)+.15,50,-1.71)
  let front=false,rear=false
  for(let i=0;i<52;i++){
    step(r,{...open,gas:0})
    const rise=p.heave+p.ripple,pitch=.706*Math.sin(p.dive+p.rock)
    if(p.frontStep>.115){
      assert.ok(p.frontStep-rise-pitch<.085)
      front=true
    }
    if(p.rearStep>.115){
      assert.ok(front&&p.rearStep-rise+pitch<.085)
      rear=true
    }
  }
  assert.ok(front&&rear)
  assert.equal(r.result,'')
})

test('a grazing tyre climbs the kerb on its shoulder and releases grip on rebound',()=>{
  const r=newRace(),p=r.player
  place(p,17731,width(17731)-.15,50,1.71)
  let front=false,rear=false,clear=0
  for(let i=0;i<210;i++){
    const free=p.load===p.frontLoad
    step(r,{...open,gas:0})
    if(!front&&p.frontStep>.05){
      assert.ok(p.rearStep<.02&&p.x-width(p.s)<.06)
      front=true
    }
    if(p.rearStep>.075)rear=true
    if(free&&p.load===p.frontLoad&&p.frontLoad>0&&p.x<width(p.s)){
      assert.equal(p.patchRear,0)
      assert.equal(p.rearCorner,0)
      assert.equal(p.thrust,0)
      clear++
    }
  }
  assert.ok(front&&rear&&clear>=2)
  assert.ok(p.load>p.frontLoad&&p.rearCorner>0)
  assert.equal(r.result,'')
})

test('leaning over an open verge with both tyres on asphalt is safe',()=>{
  const r=wide(43700,-1,-.05,-.44)
  assert.equal(r.result,'')
  assert.equal(r.player.verge,0)
  assert.equal(r.offTime,0)
})

test('a race-speed lean can clip a mountain reflector between physics samples',()=>{
  function sweep(station,side,room,lean,speed){
    const r=newRace(),b=r.player
    place(b,station-.8,side*(width(station)-room),speed)
    Object.assign(b,{lean:side*lean,hips:side*.85,shoulders:side*.89})
    while(b.s<station+.85&&!r.result)step(r,{...open,steer:side*.8})
    assert.ok(Math.abs(b.x)<width(b.s))
    return r.result
  }
  for(const [s,side] of [[50921,-1],[52330,1]]){
    for(const speed of [45.3,82]){
      assert.equal(sweep(s,side,.12,.94,speed),'Off course')
      assert.equal(sweep(s,side,.52,.94,speed),'')
      assert.equal(sweep(s,side,.12,.44,speed),'')
      assert.equal(sweep(s+4,side,.12,.94,speed),'')
    }
  }
})

test('extended and deep departures still end the race',()=>{
  const grass=wide(43700,-1,.44)
  const outward={gas:0,brake:0,steer:-.34}
  for(let i=0;i<.5/STEP;i++)step(grass,outward)
  assert.equal(grass.result,'')
  for(let i=0;i<.6/STEP;i++)step(grass,outward)
  assert.equal(grass.result,'Off course')
  assert.ok(Math.abs(grass.player.x)-width(grass.player.s)<.65)
  assert.equal(wide(43700,-1,1.1).result,'Off course')
})

test('roadside clearance follows the kerbs, walls and air fences',()=>{
  assert.equal(wide(350,-1,.1).result,'')
  assert.equal(wide(350,-1,.25).result,'Off course')
  assert.equal(wide(70,-1,.06).result,'Off course')
  assert.equal(wide(562,1,.06).result,'')
  assert.equal(wide(1112,1,.06).result,'Off course')
  assert.equal(wide(2870,-1,.06).result,'Off course')
  assert.equal(wide(2870,1,.06).result,'')
  assert.equal(wide(2870,1,.25).result,'Off course')
})

test('sitting in the wake only helps while the bikes are in line',()=>{
  function speed(gap,dx){
    const r=newRace()
    r.rival.s=r.player.s+gap
    r.rival.x=r.player.x+dx
    step(r,open)
    return r.player.v
  }
  assert.ok(speed(5,0)>speed(5,1.5))
  assert.equal(speed(5,1.5),speed(30,0))
})

test('No. 27 can retake the lead from a rider braking early at Quarterbridge',()=>{
  let pass=0,reply=0
  const r=run(p=>controls(p,1819),({player:p,rival:o,bump})=>{
    if(!pass&&p.s>o.s)pass=p.s
    if(pass&&!reply&&p.s<o.s)reply=p.s
    assert.equal(bump,0)
    if(Math.abs(p.s-o.s)<1)assert.ok(Math.abs(p.x-o.x)>.72)
  })
  assert.ok(pass<CREST&&reply>2000)
  assert.ok(r.player.s>=BEND_EXIT&&r.rival.s>r.player.s)
})

test('a blocked rival checks speed and commits to an open side',()=>{
  const start=newRace()
  for(const [x,side] of [[-1,1],[1,-1]]){
    const r=structuredClone(start),p=r.player,o=r.rival
    place(p,207,x,60)
    place(o,200,0,65)
    let brake=0
    for(let t=0;t<5/STEP&&!r.result&&p.s>=o.s;t++){
      step(r,{...open,gas:.91})
      brake=Math.max(brake,o.brake)
      if(o.passSide)assert.equal(o.passSide,side)
      assert.ok(Math.abs(o.x)<width(o.s)-.5)
      assert.equal(r.bump,0)
    }
    assert.ok(brake>.04)
    assert.ok(o.s>p.s&&side*(o.x-p.x)>.85)
  }
})

test('an inside lean can catch the stone wall at Braddan with both tyres on the road',()=>{
  const tight=wide(2770,-1,-.4,-.76)
  assert.equal(tight.result,'Off course')
  assert.ok(-tight.player.x<width(tight.player.s)-.3)
  assert.equal(wide(2770,-1,-.4,0).result,'')
  assert.equal(wide(2870,1,-.4,.76).result,'')
})

test('the rider glances at the other bikes while keeping the descent in view',()=>{
  let peak=0,glance=0,alongside=false
  const r=run(controls,({player:p,rival:o,sight,lookV})=>{
    if(p.s<700||p.s>1000)return
    peak=Math.max(peak,Math.abs(p.rollRate))
    if(Math.abs(o.s-p.s)<1)alongside=true
    glance=Math.max(glance,Math.abs(sight))
    assert.ok(Math.abs(lookV)<.64)
  })
  assert.ok(peak<1.6&&alongside)
  assert.ok(r.player.s>=BEND_EXIT&&glance>.08&&glance<.36)
})

test('a full stop, downshift and restart work without reverse travel',()=>{
  const r=newRace(),p=r.player
  for(let t=0;t<8/STEP;t++)step(r,{gas:0,brake:1,steer:0})
  assert.equal(p.v,0)
  assert.equal(p.gear,1)
  const s=p.s
  for(let t=0;t<2/STEP;t++)step(r,open)
  assert.ok(p.s>s+8&&p.v>10)
})

test('fixed physics steps give identical corner exits across different rendering cadences',()=>{
  const reference=run(controls)
  for(const fps of [24,30,90,144,240])assert.deepEqual(run(controls,undefined,fps),reference)
})

test('weight transfers through the suspension and the driven wheel slips under power',()=>{
  const r=newRace(),p=r.player
  for(let i=0;i<36;i++)step(r,open)
  assert.ok(p.rearSpeed>p.v&&p.frontLoad<.4*p.load)
  const brake={gas:0,brake:1,steer:0}
  step(r,brake)
  assert.ok(p.dive>0,'the fork cannot dive instantly')
  for(let i=0;i<48;i++)step(r,brake)
  assert.ok(p.dive<0&&p.frontLoad>.7*p.load)
  assert.ok(p.frontSpeed<p.v)
})

test('a loaded rear tyre shares grip between drive and cornering',()=>{
  const r=newRace(),p=r.player
  while(p.s<2115&&!r.result)step(r,controls(p))
  p.gas=1;p.brake=0
  const upright=structuredClone(r)
  upright.player.lean=0
  const unloaded=structuredClone(upright)
  unloaded.player.frontLoad=.9*p.load
  for(const race of [r,upright,unloaded])step(race,open)
  assert.ok(p.thrust>0&&p.thrust<upright.player.thrust)
  assert.ok(unloaded.player.thrust<p.thrust)
  assert.ok(p.scrub>0)
})

test('the rider looks through both apexes in traffic as the bike changes sides',()=>{
  const r=newRace(),p=r.player
  for(const [s,side] of [[2110,1],[2795,-1]]){
    while(p.s<s&&!r.result&&r.time<60)step(r,referenceInput(r,.94))
    assert.ok(p.s>=s&&side*p.lean>.75)
    assert.ok(r.rivals.some(b=>Math.abs(b.s-p.s)<10))
    // The next second of the racing line should be close to the
    // centre of the view while the bike is still banked.
    const ahead=p.s+1.2*p.v
    const [x,,z]=point(p.s,p.x),[tx,,tz]=point(ahead,racingLine(ahead))
    const angle=Math.atan2(tx-x,z-tz)-heading(p.s)+r.sight
    assert.ok(Math.cos(angle)>Math.cos(.14))
    assert.ok(-side*r.tilt>.25&&-side*r.tilt<.45)
  }
})

test('the helmet banks progressively and the rider stays inside as the bike stands up',()=>{
  let lean=0,fast=0,slow=0,exit=false
  const r=run(controls,r=>{
    const p=r.player
    lean=Math.max(lean,p.lean)
    // Similar lean at the bottom of Bray Hill and at Quarterbridge.
    // The rider keeps the head more upright through the slow turn.
    if(p.s>1100&&p.s<1200)fast=Math.max(fast,-r.tilt)
    if(p.s>2100&&p.s<2150)slow=Math.max(slow,-r.tilt)
    if(p.s>2120&&p.s<2190&&p.rollRate<-1&&p.hips>Math.sin(p.lean))exit=true
    if(p.air)assert.equal(p.load,0)
    assert.ok(Math.abs(r.tiltV)<.9&&Math.abs(r.horizonV)<.8)
  })
  assert.ok(r.player.s>=BEND_EXIT&&exit)
  assert.ok(slow>.27*lean&&slow<.45*lean)
  assert.ok(fast>slow+.06&&fast<.6*lean)
})
