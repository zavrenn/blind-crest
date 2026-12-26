import {test} from 'node:test'
import assert from 'node:assert/strict'
import {standingStart,gridTo,step,referenceInput,GRID_TIME,LIGHTS,STEP} from '../src/race.js'
import {FINISH,width} from '../src/track.js'

const full={gas:1,brake:0,steer:0}
function lights(gas=1){
  const r=standingStart()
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
  assert.ok(r.player.gear===2&&r.player.clutch===1)
  assert.ok(rear>.75&&slip>.16)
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

test('all four riders complete a close race from rest on the same timing signal',()=>{
  const r=lights()
  let passes=0
  while(!r.result&&r.time<1200){
    const place=r.player.position
    step(r,referenceInput(r,.94))
    if(place!==r.player.position)passes++
    assert.equal(r.contacts,0,'contact at '+r.player.s)
    assert.ok(r.riders.every(b=>Math.abs(b.x)<width(b.s)))
  }
  assert.ok(passes>1)
  assert.ok(r.player.s>=FINISH)
  assert.equal(r.standings.length,4)
  assert.ok(r.standings.every(({time},i)=>time>960&&time<1140&&(!i||time>=r.standings[i-1].time)))
})
