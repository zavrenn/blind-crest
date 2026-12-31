import {test} from 'node:test'
import assert from 'node:assert/strict'
import {standingStart,gridTo,onGridCamera,step,rollOut,referenceInput,ridingPose,GRID_TIME,LIGHTS,STEP} from '../src/race.js'
import {FINISH,width} from '../src/track.js'
import {events,sprints,sectors,fullCourse} from '../src/events.js'
import {recordRace} from '../src/replay.js'

const full={gas:1,brake:0,steer:0}
function lights(gas=1,event,options){
  const r=standingStart(event,options)
  gridTo(r,-LIGHTS,gas)
  gridTo(r,0,gas)
  return r
}

test('the grid stays still through every red and skipping reaches the same launch state',()=>{
  const expected=lights()
  assert.equal(expected.time,0)
  assert.equal(new Set(expected.riders.map(b=>Math.round(b.rpm))).size,4)
  for(const fps of [24,60,144]){
    const r=standingStart(),s=r.riders.map(b=>b.s)
    for(let i=1;i<=GRID_TIME*fps;i++){
      const bank=gridTo(r,-GRID_TIME+i/fps,1)
      assert.ok(bank>=0&&bank<STEP)
      assert.ok(r.riders.every((b,j)=>b.s===s[j]&&!b.v&&!b.clutch&&!b.frontRoll&&!b.rearRoll))
    }
    assert.deepEqual(r,expected)
  }
})

test('a replay preserves direct steering and the resulting path from the green light',()=>{
  const r=lights()
  r.directLean=true
  const recording=recordRace(r)
  for(let i=0;i<540;i++){
    const controls={...full,steer:i>=260&&i<312?-.3:0}
    recording.record(controls)
    step(r,controls)
  }
  assert.equal(r.result,'')
  const replay=recording.play()
  let controls
  while((controls=replay.drive()))step(replay.race,controls)
  assert.equal(replay.race.directLean,true)
  assert.deepEqual(replay.race.player,r.player)
})

test('the helmet view gives time to blip and release the throttle before the reds',()=>{
  const r=standingStart(),p=r.player
  assert.ok(onGridCamera(r))
  gridTo(r,-LIGHTS-2,0)
  assert.ok(!onGridCamera(r))
  const idle=p.rpm,phase=p.cycle
  gridTo(r,-LIGHTS-1,1)
  assert.ok(p.rpm>9500&&p.cycle>phase)
  assert.equal(p.clutch,0)
  assert.ok(!p.v&&!p.frontRoll&&!p.rearRoll)
  gridTo(r,-LIGHTS,0)
  assert.ok(Math.abs(p.rpm-idle)<150)
  assert.ok(r.rivals.every(b=>b.rpm>p.rpm))
})

test('the launch loads the rear tyre, returns boots to the pegs and rewards preloading the engine',()=>{
  const r=lights(),idle=lights(0),late=lights(0)
  let rear=0,slip=0
  for(let i=0;i<4/STEP;i++){
    step(r,full)
    step(idle,{...full,gas:0})
    step(late,full)
    const p=r.player
    rear=Math.max(rear,p.load-p.frontLoad)
    slip=Math.max(slip,p.rearSpeed-p.v)
    if(i<.5/STEP)assert.ok(Math.abs(p.x+.45)<.1)
    if(i<.1/STEP)assert.ok(r.rivals.every(b=>!b.v))
    if(i===180)assert.ok(r.riders.every(b=>b.v>4&&b.foot<.1&&b.v<10))
    assert.equal(r.contacts,0)
    assert.ok(r.riders.every(b=>b.frontLoad>=0&&b.v>=0&&Number.isFinite(b.rpm)))
  }
  assert.equal(idle.player.v,0)
  assert.equal(idle.player.s,0)
  assert.ok(r.player.s>late.player.s)
  assert.ok(r.player.v>30&&r.player.v<40)
  assert.ok(r.player.gear===1&&r.player.clutch===1)
  while(r.time<5.6&&r.player.gear===1)step(r,full)
  assert.equal(r.player.gear,2)
  assert.ok(r.player.v>41&&r.player.v<44)
  assert.ok(rear>.75&&slip>.16)
})

test('the clutch pulls revs down at bite and the crank recovers as the wheel catches up',()=>{
  const r=lights(),p=r.player,held=p.rpm
  for(let i=0;i<.75/STEP;i++)step(r,full)
  const bite=p.rpm
  assert.ok(held-bite>1000&&bite>7000)
  for(let i=0;i<1.5/STEP;i++)step(r,full)
  assert.ok(p.rpm>bite+700&&p.rpm<held)
})

test('the helmet settles back on launch and moves forward before the rider sits up',()=>{
  const r=lights(),grid=ridingPose(r)
  for(let i=0;i<.4/STEP;i++)step(r,full)
  const launch=ridingPose(r)
  assert.ok(launch.z>grid.z+.02&&Math.abs(launch.y-grid.y)<.015)

  while(r.time<3&&!r.result)step(r,full)
  const drive=ridingPose(r),brake={gas:0,brake:1,steer:0}
  for(let i=0;i<.2/STEP;i++)step(r,brake)
  const entry=ridingPose(r)
  assert.ok(entry.z<drive.z-.015&&entry.chin<drive.chin)
  for(let i=0;i<.6/STEP;i++)step(r,brake)
  const braced=ridingPose(r)
  assert.ok(braced.y>entry.y+.04&&braced.z>entry.z)
})

test('light throttle can pull away, stop and launch again without stalling',()=>{
  const r=lights(0),p=r.player
  for(let i=0;i<2/STEP;i++)step(r,{...full,gas:.15})
  assert.ok(p.v>1&&p.v<3)
  for(let i=0;i<2/STEP;i++)step(r,{gas:0,brake:1,steer:0})
  assert.equal(p.v,0)
  assert.ok(p.foot===1&&p.clutch<.01&&p.rpm>=1649)
  for(let i=0;i<2/STEP;i++)step(r,full)
  assert.ok(p.v>12&&p.foot===0)
})

test('full braking cuts drive equally with the throttle held or released',()=>{
  const r=lights(),p=r.player
  while(p.v*3.6<100&&r.time<5)step(r,full)
  assert.ok(p.v*3.6>=100)
  const start=p.s,overlap=structuredClone(r)
  for(let i=0;i<3/STEP;i++){
    step(r,{gas:0,brake:1,steer:0})
    step(overlap,{...full,brake:1})
    assert.equal(overlap.player.v,p.v)
  }
  assert.equal(p.v,0)
  assert.ok(p.s-start>32&&p.s-start<40)
  assert.equal(overlap.player.s,p.s)
})

test('the brakes hold the bike on a descent until the rider lets go',()=>{
  const from=1990,r=lights(0,{from,to:4000}),p=r.player
  for(let i=0;i<2/STEP;i++)step(r,{gas:0,brake:1,steer:0})
  assert.equal(p.s,from)
  assert.equal(p.v,0)
  for(let i=0;i<2/STEP;i++)step(r,{gas:0,brake:0,steer:0})
  assert.ok(p.v>0&&p.s>from)
})

test('six consecutive sprints cover the lap once and pair up into three sectors',()=>{
  assert.deepEqual(fullCourse.marks,sprints.flatMap(e=>e.marks))
  assert.deepEqual(fullCourse.marks,sectors.flatMap(e=>e.marks))
  assert.equal(new Set(events.map(e=>e.id)).size,10)
  assert.equal(sprints.length,6)
  assert.equal(sectors.length,3)
  assert.equal(sprints[0].name,'Bray Hill')
  assert.equal(standingStart().event,fullCourse)
  assert.equal(fullCourse.id,'standing')
  for(const series of [sprints,sectors,[fullCourse]]){
    let end=0
    for(const e of series){
      assert.equal(e.from,end)
      assert.ok(e.to>e.from)
      end=e.to
    }
    assert.equal(end,FINISH)
  }
  for(const [i,e] of sectors.entries()){
    assert.equal(e.from,sprints[i*2].from)
    assert.equal(e.to,sprints[i*2+1].to)
  }
})

for(const event of events)test(event.name+' races four riders from rest to the timing line',()=>{
  const r=lights(1,event)
  const recording=recordRace(r)
  assert.equal(r.player.s,event.from)
  assert.ok(r.riders.every(b=>!b.v&&b.s>=event.from&&Math.abs(b.x)<width(b.s)-1))
  let passes=0
  while(!r.result&&r.time<event.seconds+20){
    const place=r.player.position
    const controls=referenceInput(r,.94)
    recording.record(controls)
    step(r,controls)
    if(place!==r.player.position)passes++
    assert.equal(r.contacts,0,'contact at '+r.player.s)
    assert.ok(r.riders.every(b=>Math.abs(b.x)<width(b.s)))
  }
  assert.ok(passes>1)
  assert.ok(r.player.s>=event.to&&r.player.s<event.to+1)
  assert.ok(r.player.finish<=r.time&&r.player.finish>r.time-STEP)
  assert.equal(r.standings.length,4)
  const [min,max]=event===fullCourse?[960,1140]:sectors.includes(event)?[300,480]:[120,240]
  assert.ok(r.standings.every(({time},i)=>time>=min&&time<=max&&(!i||time>=r.standings[i-1].time)))
  assert.ok(Math.abs(r.player.finish-event.seconds)<3)
  assert.equal(r.splits.length,event.marks.length)
  assert.ok(r.splits.every(split=>split.ms>0))
  assert.equal(r.splits.reduce((sum,split)=>sum+split.ms,0),Math.round(r.player.finish*1000))
  const replay=recording.play(true)
  assert.ok(Math.abs(replay.race.player.s-event.to+600)<1)
  while(!replay.race.result)step(replay.race,replay.drive())
  assert.deepEqual(replay.race.standings,r.standings)
  assert.deepEqual(replay.race.splits,r.splits)
  assert.equal(replay.drive(),undefined)
  const order=structuredClone(r.standings)
  for(let i=0;i<4/STEP;i++)rollOut(r)
  assert.deepEqual(r.standings,order)
  for(const b of r.riders)assert.deepEqual(order[b.position-1],{number:b.number,time:b.finish})
})

test('matched rivals can still contest the final split at different rider speeds',()=>{
  const event=sprints[4]
  for(const [rivalPace,seed] of [[90.5,726],[96,219]]){
    const r=lights(1,event,{rivalPace,seed})
    let close=0,total=0
    while(!r.result&&r.time<200){
      step(r,referenceInput(r,rivalPace/100))
      assert.equal(r.contacts,0)
      if(r.player.s<event.marks[2])continue
      total++
      if(r.rivals.some(b=>Math.abs(b.s-r.player.s)<25))close++
    }
    assert.ok(r.standings&&close>total*.5)
    assert.equal(r.rivalPace,rivalPace)
    assert.ok(Math.abs(r.gap)<1)
  }
})

test('a short replay finds a repass, plays the approach and leaves the original ride intact',()=>{
  const r=lights(1,sprints[0],{seed:5}),recording=recordRace(r)
  while(!r.result&&r.time<112){
    const input=referenceInput(r,.935)
    recording.record(input)
    step(r,input)
    assert.equal(r.contacts,0)
  }
  const battle=recording.battle
  assert.ok(battle.exchanges>=2&&!battle.won)
  const original=structuredClone(r)
  for(let i=0;i<2;i++){
    const clip=recording.play('battle')
    assert.equal(clip.canSkip,false)
    assert.ok(battle.time-clip.race.time>=5.99&&battle.time-clip.race.time<9.1)
    let input
    while((input=clip.drive()))step(clip.race,input)
    assert.deepEqual(clip.race.battle,battle)
    assert.ok(Math.abs(clip.race.time-battle.time-4.5)<STEP)
    assert.deepEqual(clip.original,original)
  }
})

test('replaying a ride from green preserves throttle, steering and the outcome on every viewing',()=>{
  const race=lights(.83,sprints[1]),recording=recordRace(race)
  const controls={...full}
  for(let i=0;i<12/STEP&&!race.result;i++){
    if(i===360)controls.steer=.7
    if(i===450)controls.brake=.56
    recording.record(controls)
    step(race,controls)
  }
  assert.ok(race.result)
  for(let i=0;i<2;i++){
    const replay=recording.play()
    assert.ok(!replay.canSkip)
    assert.equal(replay.race.time,0)
    while(!replay.race.result)step(replay.race,replay.drive())
    assert.deepEqual(replay.race,race)
  }
})
