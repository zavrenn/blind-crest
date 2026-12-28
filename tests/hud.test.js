import {test} from 'node:test'
import assert from 'node:assert/strict'
import {referenceLap,review} from '../src/review.js'
import {sprints} from '../src/events.js'
import {clockText,raceTiming} from '../src/hud.js'
import {newRace,standingStart,rollingStart,rollIn,step,referenceInput} from '../src/race.js'

test('the race clock carries rounded milliseconds into the next minute',()=>{
  assert.equal(clockText(-.5),'0:00.000')
  assert.equal(clockText(6.0123),'0:06.012')
  assert.equal(clockText(59.9998),'1:00.000')
})

test('the standing grid reports physical separation until there is a measured time interval',()=>{
  const r=standingStart(),read=raceTiming(r)
  const grid=read()
  assert.equal(grid.metres,true)
  assert.equal(grid.number,8)
  assert.equal(grid.gap,r.rivals[1].s-r.player.s)
  r.time=0
  read()
  r.time=1
  for(const b of r.riders)b.s+=5
  const moving=read()
  assert.equal(moving.metres,false)
  assert.ok(Math.abs(moving.gap-grid.gap/5)<1e-6)
})

test('the gap uses the time the next rider passed our position, even if we stop',()=>{
  const r=newRace(),p=r.player,o=r.rival
  o.s=4
  const sample=raceTiming(r)
  r.time=.1
  o.s=10
  p.s=8.5
  // The rival covered 6 m in 100 ms, passing 8.5 m at 75 ms.
  const split=sample()
  assert.equal(split.number,27)
  assert.ok(Math.abs(split.gap-.025)<1e-6)
  assert.deepEqual(sample(),split)
  r.time=.3
  o.s=18
  o.v=35
  assert.ok(Math.abs(sample().gap-.225)<1e-6)
})

test('overlapping bikes can occupy both sides and clear independently',()=>{
  const r=newRace(),[left,right]=r.rivals
  const sample=raceTiming(r)
  left.s=r.player.s+1.6
  right.s=r.player.s+1.9
  function sides(){
    const {left,right}=sample()
    return [left,right]
  }
  assert.deepEqual(sides(),[true,true])
  left.s+=1
  assert.deepEqual(sides(),[false,true])
  right.x=r.player.x
  assert.deepEqual(sides(),[false,false])
})

test('proximity warnings lead fast passes on either side and ignore bikes following in line',()=>{
  const r=standingStart(),read=raceTiming(r),[a,b,c]=r.rivals
  Object.assign(r.player,{s:100,v:52,x:0})
  Object.assign(a,{s:92,v:68,x:-1.3})
  Object.assign(b,{s:94,v:64,x:1.4})
  Object.assign(c,{s:96,v:72,x:.2})
  function sides(){
    const {closingLeft,left,closingRight,right}=read()
    return [closingLeft,left,closingRight,right]
  }
  assert.deepEqual(sides(),[true,false,true,false])
  b.vx=-5 // Pulling back in behind us.
  a.s=98
  assert.deepEqual(sides(),[false,true,false,false])
  a.s=104
  b.vx=0
  b.v=53
  assert.deepEqual(sides(),[false,false,false,false])
  b.v=72
  b.s=85
  assert.deepEqual(sides(),[false,false,false,false])
})

test('closing warnings follow braking and the shorter path around the inside',()=>{
  const r=standingStart(),read=raceTiming(r),b=r.rivals[0]
  Object.assign(r.player,{s:100,v:55,x:0,accel:-10})
  Object.assign(b,{s:94,v:60,x:-1.5})
  assert.ok(read().closingLeft)
  r.player.accel=0
  Object.assign(b,{v:63,accel:-11})
  assert.ok(!read().closingLeft)

  Object.assign(r.player,{s:39460,v:14,x:1.7})
  Object.assign(b,{s:39456,v:14,x:-1.7,accel:0})
  assert.ok(read().closingLeft)
  r.player.x=-1.7
  Object.assign(b,{x:1.7,v:19})
  assert.ok(!read().closingRight)
})

test('the live gap follows all three rivals and switches to second place when leading',()=>{
  const r=rollingStart(),p=r.player,read=raceTiming(r),at30Hz=raceTiming(r)
  for(let i=1;i<=30;i++){
    rollIn(r,i/30)
    read()
    at30Hz()
  }
  const opponents=new Set(),positions=new Set()
  let i=0
  while(!r.result&&p.s<1500&&r.time<24){
    step(r,{gas:1,brake:0,steer:0})
    const info=read()
    if(++i%6)continue
    const display=at30Hz()
    assert.equal(info.leading,p.position===1)
    const next=r.rivals.find(b=>b.position===(info.leading?2:p.position-1))
    assert.equal(display.number,next.number)
    assert.ok(display.gap>=0&&Math.abs(info.gap-display.gap)<.0005)
    opponents.add(display.number)
    positions.add(p.position)
  }
  assert.deepEqual(opponents,new Set([27,8,64]))
  assert.deepEqual([...positions],[4,3,2,1])
  assert.equal(r.result,'')
  assert.equal(r.player.position,1)
})

test('the grid benchmark replays from rest with the requested pace',()=>{
  const seek=referenceLap(true,.94)
  const {frame}=seek(0)
  assert.equal(frame.time,0)
  assert.ok(frame.riders.every(b=>!b.v&&!b.clutch))
  while(frame.player.s<410)step(frame,referenceInput(frame,.94))
  assert.deepEqual(seek(410).frame,frame)
})

test('benchmark playback waits for scenery at the requested grid and the latest jump',async t=>{
  let keydown
  const panels=[]
  globalThis.location={search:'?test=0&race=sprint-1&rivals=95.7&seed=23241&bench=14&cpu'}
  globalThis.document={createElement:()=>({setAttribute(){}}),body:{append:node=>panels.push(node)}}
  globalThis.addEventListener=(_,listener)=>keydown=listener
  t.after(()=>{
    delete globalThis.location
    delete globalThis.document
    delete globalThis.addEventListener
  })
  let race=standingStart(sprints[2])
  const pending=[],modes=[]
  const started=review(()=>race,({frame})=>{
    race=frame
    return new Promise(resolve=>pending.push(resolve))
  },state=>modes.push(state),{getContext:()=>({})})
  assert.equal(race.event.id,sprints[0].id)
  assert.equal(race.rivalPace,95.7)
  assert.equal(race.seed,23241)
  assert.equal(race.player.s,0)
  assert.deepEqual(modes,[])
  pending.shift()()
  const inspection=await started
  assert.deepEqual(modes,['play'])
  inspection.report(1/60)
  assert.match(panels[0].textContent,/#8 2\.1m/)

  keydown({key:'9'})
  keydown({key:'0'})
  pending.shift()()
  await Promise.resolve()
  keydown({key:'g'})
  assert.deepEqual(modes,['play'])
  pending.shift()()
  await Promise.resolve()
  keydown({key:'g'})
  assert.deepEqual(modes,['play','play'])
})

test('seeking backward and forward preserves the live gap and rider history',()=>{
  const seek=referenceLap()
  const {frame,timing}=seek(2130)
  const info=timing()
  assert.ok(info.gap>0)
  const expected=structuredClone(frame)
  step(frame,{gas:1,brake:0,steer:0})
  seek(0)
  const again=seek(2130)
  assert.deepEqual(again.frame,expected)
  assert.deepEqual(again.timing(),info)
})
