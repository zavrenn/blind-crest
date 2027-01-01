import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newRace,practiceStart,referenceInput,rollIn,rollOut,step,STEP} from '../src/race.js'
import {BEND_EXIT,FINISH} from '../src/track.js'
import {braking,feedback,personalBest} from '../src/results.js'
import {gateGuidance} from '../src/course/guidance.js'
import {practiceGates,sectionLabel} from '../src/practice.js'

const open={gas:1,brake:0,steer:0}
const corner=(p,marker=1840)=>({
  gas:p.s<marker||p.s>2135,
  brake:p.s>=marker&&p.v>20&&p.s<2112,
  steer:p.s>=2080&&p.s<2165?1:0
})
function practice(input=corner){
  const r=practiceStart()
  rollIn(r,1)
  for(let i=0;i<24/STEP&&!r.result;i++)step(r,input(r.player))
  return r
}

test('a practice retry restores all four bikes exactly as they arrive in a full race',()=>{
  const race=newRace(),r=practiceStart()
  rollIn(r,1)
  assert.deepEqual(r.gate,r.player)
  assert.equal(Math.floor(r.gate.s),1608)
  assert.deepEqual(practiceGates(r),{from:Math.floor(r.gate.s),to:BEND_EXIT})
  assert.equal(practiceGates(race),undefined)
  while(race.player.s<r.player.s&&!race.result)step(race,open)
  for(const key of ['player','rival','riders','head','lift','horizon','pressure','sight'])assert.deepEqual(r[key],race[key])
  const missed=practice(()=>open)
  assert.equal(missed.result,'Off course')
  assert.match(feedback(missed),/300 and 250/)
  assert.equal(missed.practiceTime,undefined)
  const again=practiceStart()
  rollIn(again,1)
  assert.deepEqual(again,r)
})

test('bend timing stops at the exit and reports actual brake and turn-in data',()=>{
  const r=practice()
  assert.equal(r.result,'Bend clear')
  assert.ok(r.player.s>=BEND_EXIT&&r.player.s<BEND_EXIT+.5)
  assert.ok(r.practiceTime>13&&r.practiceTime<=r.time&&r.time-r.practiceTime<STEP)
  assert.ok(r.brakeAt>=1840&&r.brakeAt<1840.5)
  const speed=Math.round(r.entrySpeed*3.6)
  assert.ok(Math.abs(speed-95)<=1)
  assert.equal(braking(r),'Braked 25 m after the 300 board   /   '+speed+' km/h at turn-in')
  const time=r.practiceTime
  for(let i=0;i<180;i++)rollOut(r)
  assert.equal(r.practiceTime,time)
  assert.equal(r.player.finish,0)
  assert.equal(r.rival.finish,0)
  assert.equal(r.result,'Bend clear')
})

test('practice and race bests stay separate at displayed millisecond precision',()=>{
  assert.match(personalBest('bend',9.55),/First/)
  assert.match(personalBest('race',29.101),/First/)
  assert.match(personalBest('bend',9.5002),/0.050 s faster/)
  assert.match(personalBest('bend',9.5004),/Matched/)
  assert.match(personalBest('race',29.155),/29.101 s.*\+0.054 s/)
})

test('the field on either side of No. 27 at the practice exit leaves room during the result',()=>{
  for(const brake of [1819,1825,1832]){
    const r=practice(p=>corner(p,brake))
    const {player:p,rival:o}=r
    assert.ok(r.practiceTime)
    for(let i=0;i<180;i++){
      rollOut(r)
      assert.equal(r.bump,0)
      if(Math.abs(p.s-o.s)<1.7)assert.ok(Math.abs(p.x-o.x)>.3)
    }
  }
})

test('Ballacraine and Glen Helen each have a timed approach and exit',()=>{
  for(const [name,from,apex,to] of [['Ballacraine',11900,12458,14000],['Glen Helen',14500,15610,16600]]){
    const section={from,to}
    assert.equal(sectionLabel(section),name)
    const r=practiceStart(section)
    rollIn(r,1)
    assert.ok(r.player.s<apex)
    while(!r.result&&r.time<65)step(r,referenceInput(r))
    assert.equal(r.result,'Section clear')
    assert.ok(r.player.s>apex&&r.practiceTime>0)
  }
})

test('custom timing gates work across jumps, a hairpin, the mountain and the finish',()=>{
  for(const from of [0,1254,27644,39458,44010,FINISH-150,FINISH-1]){
    const to=Math.min(FINISH,from+185),section={from,to}
    const r=practiceStart(section)
    assert.deepEqual(practiceGates(r),section)
    rollIn(r,1)
    assert.ok(r.player.s>=from&&r.player.s<from+.55)
    assert.ok(r.gateTime<=1e-8&&r.gateTime>=-STEP)
    const retry=practiceStart(section)
    for(let i=1;i<=37;i++)rollIn(retry,i/37)
    assert.deepEqual(r,retry)
    while(!r.result&&r.time<25)step(r,referenceInput(r))
    assert.equal(r.result,'Section clear')
    assert.equal(r.standings,undefined)
    const {lastS,s}=r.player
    const time=r.time-STEP*(s-to)/(s-lastS)-r.gateTime
    assert.equal(r.practiceTime,time)
    assert.ok(feedback(r).endsWith(((to-from)/1000).toFixed(3)+' km'))
    for(let i=0;i<90;i++)rollOut(r)
    assert.equal(r.practiceTime,time)
    assert.equal(retry.result,'')
  }
})

test('invalid or reversed practice gates cannot start the simulation',()=>{
  for(const [from,to] of [[1,1],[800,600],[-1,10],[50,FINISH+1],[NaN,100],[1,1.5]]){
    assert.throws(()=>practiceStart({from,to}),RangeError)
  }
})

test('a flying start previews the controls at handover, even across a change of direction',()=>{
  for(const [from,brake,turn,drive] of [
    [27000,false,0,true],[27610,true,-1,false],[27644,false,1,false],
    [39375,true,0,false],[39458,false,-1,false]
  ]){
    const r=practiceStart({from,to:from+150})
    const g=gateGuidance(r.gate)
    assert.deepEqual([g.brake,g.turn,g.accelerate],[brake,turn,drive])
    if(brake)assert.ok(g.pressure>=r.gate.brake)
    if(drive)assert.equal(g.prepare,false)
    rollIn(r,1)
    for(const key of ['s','v','brake','gas','lean','gear'])assert.equal(r.gate[key],r.player[key])
    step(r,referenceInput(r))
    assert.ok(r.gate.s<r.player.s)
  }
})

test('section feedback uses the measured corner entry, excluding the run-up and roll-out',()=>{
  function run(from,to,input=referenceInput){
    const r=practiceStart({from,to})
    rollIn(r,1)
    while(!r.result&&r.time<50)step(r,input(r))
    return r
  }
  const clean=run(39000,40200)
  assert.equal(clean.result,'Section clear')
  assert.equal(clean.tightest.corner.turn,39428)
  assert.notEqual(clean.lastEntry,clean.tightest)
  const report=braking(clean)
  assert.equal(report,'Left at 39.428 km   /   Entry '+Math.round(clean.tightest.speed*3.6)+' km/h   /   Target 65 km/h')
  for(let i=0;i<180;i++)rollOut(clean)
  assert.equal(braking(clean),report)
  const missed=run(39396,39480,()=>open)
  assert.equal(missed.result,'Off course')
  assert.match(feedback(missed),/m into the section.*Brake earlier for the left/)
  assert.match(braking(missed),/39\.428 km.*Target 65 km\/h/)
  const midCorner=run(39448,39471)
  assert.equal(midCorner.lastEntry,undefined)
  assert.match(braking(midCorner),/^Start \d+ km\/h.*Finish \d+ km\/h$/)
})
