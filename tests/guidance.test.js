import {test} from 'node:test'
import assert from 'node:assert/strict'
import {corners,guidance} from '../src/course/guidance.js'
import {mapPoint,nearestStation,ridingMap} from '../src/course-map.js'
import {practiceStart,rollIn,step} from '../src/race.js'
import {FINISH} from '../src/track.js'

test('the rotating map holds the bike at the origin and projects lateral offsets across the course',()=>{
  for(let s=0;s<FINISH;s+=73){
    const {locate,zoom}=ridingMap({s,x:.3,v:40,vx:0})
    assert.deepEqual(locate(s,.3),[100,134])
    const [x,y]=locate(s,1.3)
    assert.ok(Math.abs(x-100-zoom)<1e-8&&Math.abs(y-134)<1e-8)
    assert.ok(locate(s+1,.3)[1]<134)
  }
  const view=(v,vx=0)=>ridingMap({s:0,x:0,v,vx})
  assert.ok(view(10).zoom>view(45).zoom&&view(45).zoom>view(80).zoom)
  assert.ok(view(45,4).locate(5)[0]<view(45).locate(5)[0])
})

test('the full map follows the survey, including the hairpin and final approach',()=>{
  for(let s=0;s<FINISH;s+=120){
    const [x,y]=mapPoint(s)
    assert.ok(x>0&&y>0&&x<420&&y<420)
    assert.equal(nearestStation(x,y),s)
  }
  assert.deepEqual(mapPoint(0),mapPoint(FINISH))
})

test('entry recommendations cover both directions across the lap and stop at the beam',()=>{
  const bike={s:0,v:45,lean:0,brake:0}
  assert.ok(corners.length>100)
  for(const c of corners){
    assert.ok(c.turn<c.apex&&c.apex<c.exit)
    assert.ok(c.entry>=c.minimum&&c.entry<92)
    const cue=guidance({...bike,s:c.turn,v:c.entry})
    assert.equal(cue.turn,c.side)
    assert.equal(cue.preview,c)
  }
  const hairpin=guidance({...bike,s:39350})
  assert.equal(hairpin.preview.side,-1)
  assert.ok(hairpin.preview.angle>2.7)
  assert.equal(guidance({...bike,s:FINISH-1}).preview,false)
})

test('braking responds to actual approach speed and waits for tyre contact',()=>{
  const bike={s:1840,v:79,lean:0,brake:0}
  assert.equal(guidance(bike).brake,true)
  assert.equal(guidance({...bike,v:55}).brake,false)
  assert.equal(guidance({...bike,air:.1}).brake,false)
  const exit={...bike,s:2150,v:15,x:0,vx:0,scrub:0,gas:0}
  assert.equal(guidance(exit).accelerate,true)
  assert.equal(guidance({...exit,scrub:.9}).accelerate,false)
  assert.equal(guidance({...exit,x:-4,vx:-4}).accelerate,false)
})

test('a successful practice run gets a single warning, brake, turn and exit in order',()=>{
  const r=practiceStart()
  rollIn(r,1)
  const prompts=[]
  let prev={}
  while(!r.result&&r.time<22){
    const p=r.player,cue=guidance(p)
    for(const key of ['prepare','brake','turn','accelerate']){
      if(cue[key]&&!prev[key])prompts.push([key,p.s])
    }
    if(p.s>=1700&&p.s<=2075){
      assert.equal(cue.preview.side,1)
      assert.ok(cue.preview.entry*3.6>=70&&cue.preview.entry*3.6<=85)
    }
    prev=cue
    step(r,{gas:p.s<1840||p.s>2135,brake:p.s>=1840&&p.v>20&&p.s<2112,steer:p.s>=2080&&p.s<2165?1:0})
  }
  assert.equal(r.result,'Bend clear')
  assert.deepEqual(prompts.map(([k])=>k),['prepare','brake','turn','accelerate'])
  assert.ok(prompts[1][1]>1780&&prompts[1][1]<1840)
  assert.ok(prompts[2][1]>2060&&prompts[2][1]<2080)
  assert.ok(prompts[3][1]>2118)
})
