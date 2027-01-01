import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newRace,standingStart,gridTo,referenceInput,rollOut,step,STEP} from '../src/race.js'
import {grade,surfaceY,width,FINISH,BEND_EXIT} from '../src/track.js'
import {feedback} from '../src/results.js'
import {racingLine} from '../src/course/line.js'
import {sprints} from '../src/events.js'

const open={gas:1,brake:0,steer:0}
function race(marker,watch,drive=2135){
  const r=newRace(),p=r.player
  while(!r.result&&p.s<BEND_EXIT&&r.time<42){
    step(r,{gas:p.s<marker||p.s>drive,brake:p.s>=marker&&p.v>20&&p.s<2112,
      steer:p.s>=2080&&p.s<2165?1:0})
    assert.equal(r.contacts,0,'unexpected contact at '+p.s)
    watch?.(r)
  }
  assert.ok(p.s>=BEND_EXIT)
  return r
}

test('the staggered field races for position, with independent takeoffs, braking and lean',()=>{
  const grid=newRace()
  assert.deepEqual(grid.rivals.map(b=>b.number),[27,8,64])
  assert.equal(grid.rival,grid.rivals[0])
  const passes=[],places=new Set()
  const stats=grid.rivals.map(()=>({peak:0,lean:0,landings:0}))
  const r=race(1840,r=>{
    places.add(r.player.position)
    for(const [i,b] of r.rivals.entries()){
      const a=stats[i]
      assert.ok(Math.abs(b.x)<width(b.s)-.45)
      if(b.wheelLift>0)a.launch??=r.time
      if(b.brake>.2)a.brake??=b.s
      if(b.wheelLift===0&&a.flying)a.landings++
      a.flying=b.wheelLift>0
      a.peak=Math.max(a.peak,b.wheelLift)
      a.lean=Math.max(a.lean,b.lean)
    }
    for(const b of r.riders)for(const o of r.riders){
      if(b.lastS<=o.lastS&&b.s>o.s){
        assert.ok(Math.abs(b.x-o.x)>1)
        passes.push([b.number,o.number])
      }
    }
  })
  assert.deepEqual([...places],[4,3,2,1])
  assert.ok(passes.some(([a,b])=>a===27&&b===8))
  assert.ok(passes.some(([a,b])=>a===0&&b===64))
  assert.equal(r.player.position,1)
  for(const a of stats){
    assert.equal(a.landings,1)
    assert.ok(a.peak>.09&&a.lean>.75)
  }
  for(const key of ['launch','brake','lean'])assert.equal(new Set(stats.map(a=>a[key])).size,3)
})

test('all four places agree with the live timing beam, including late replies',()=>{
  for(let index=0;index<4;index++){
    const r=newRace(),at=FINISH-36
    r.time=1034
    r.elapsed=r.time+.5
    place(r.player,at,-.2,67)
    r.rivals.forEach((b,i)=>place(b,at+10*(index>i?i+1:i-3),[1,-2,2][i],67))
    while(!r.result&&r.time<1037)step(r,open)
    assert.equal(r.player.position,index+1)
    assert.equal(r.result,['Victory','Second place','Third place','Fourth place'][index])
    const message=feedback(r)
    const table=structuredClone(r.standings)
    for(let i=0;i<2/STEP;i++)rollOut(r)
    const actual=r.riders.map(b=>({number:b.number,time:b.finish})).sort((a,b)=>a.time-b.time)
    assert.deepEqual(table,actual)
    assert.deepEqual(r.standings,actual)
    const opponent=actual[index===0?1:index-1]
    const ms=Math.round(opponent.time*1000)-Math.round(r.player.finish*1000)
    assert.equal(r.gap,ms/1000)
    const split=(Math.abs(ms)/1000).toFixed(3)+' s '+(index?'behind':'ahead of')+' No. '+opponent.number
    assert.ok(message.endsWith(split))
    assert.equal(feedback(r),message)
    for(const b of r.riders)assert.equal(actual[b.position-1].number,b.number)
  }
})

test('earlier braking lets No. 27 pass and the player respond at Quarterbridge',()=>{
  let ahead=false,reply=false
  const r=race(1822,({player:p,rival:b})=>{
    if(p.s>2050&&b.s>p.s+1)ahead=true
    if(p.s>2100&&ahead&&b.s<p.s-1)reply=true
  },2125)
  assert.ok(ahead&&reply)
  assert.equal(r.player.position,2)
  assert.ok(r.player.s>r.rival.s+1)
})

test('a slow rider can hold the turn past both painted islands with room for a following bike',()=>{
  for(const marker of [1819,1823]){
    const r=race(marker,({player:p})=>{
      if(p.s>2114&&p.s<2120)assert.ok(p.x>4&&p.x<width(p.s)-1.25)
      if(p.s>2156&&p.s<2160)assert.ok(p.x>.65)
    })
    assert.equal(r.player.position,3)
  }
})

test('the pack can get past a rider braking unusually early without hitting the rear wheel',()=>{
  const passed=new Set()
  const r=race(1798,({player:p,rivals})=>{
    for(const b of rivals)if(b.lastS<p.lastS&&b.s>=p.s){
      assert.ok(Math.abs(p.x-b.x)>1)
      passed.add(b.number)
    }
  })
  assert.equal(passed.size,3)
  assert.equal(r.player.position,4)
})

test('rivals can complete a pass and a reply between Quarterbridge and Braddan',()=>{
  // Repeat the braking decisions that put No. 8 ahead into Quarterbridge.
  const r=standingStart(undefined,{seed:809896})
  gridTo(r,0,1)
  const [a,b]=r.rivals
  let passed=false,replied=false
  while(!r.result&&r.player.s<3200&&r.time<90){
    step(r,referenceInput(r,.939))
    assert.equal(r.contacts,0)
    if(r.player.s<2000)continue
    // A momentary swap while side by side does not count as a pass.
    if(b.s-a.s>4)passed=true
    if(passed&&a.s-b.s>4)replied=true
    if(Math.abs(a.s-b.s)<1)assert.ok(Math.abs(a.x-b.x)>1.1)
  }
  assert.equal(r.result,'')
  assert.ok(passed&&replied)
})

test('the pack leaves room over Ago’s Leap and through the run to Braddan',()=>{
  for(const pace of [.934,.94,.945,.952]){
    const r=newRace(),p=r.player
    while(!r.result&&p.s<2950&&r.time<65){
      step(r,referenceInput(r,pace))
      assert.equal(r.contacts,0,'contact at '+p.s+' with pace '+pace)
      for(const b of r.rivals){
        assert.ok(Math.abs(b.x)<width(b.s)-.45)
        if(p.s>b.s&&p.lastS<=b.lastS)assert.ok(Math.abs(b.x-p.x)>1)
      }
    }
    assert.ok(p.s>=2950)
  }
})

test('a small lateral offset is enough to hold a lane for a closing player',()=>{
  let passed=false
  race(1825,({player:p,rivals:[,,b]})=>{
    if(p.s>b.s&&p.lastS<=b.lastS){
      assert.ok(Math.abs(p.x-b.x)>.9)
      passed=true
    }
  })
  assert.ok(passed)
})

test('No. 64 stays off a slower bike’s rear wheel when the tow alone would close the gap',()=>{
  const r=newRace(),[a,b,c]=r.rivals
  place(a,500,0,54)
  place(b,480,.6,57)
  place(c,262,0,63)
  place(r.player,267,0,62)
  step(r,open)
  assert.ok(c.drive<1&&c.stop>0)
  assert.equal(c.passSide,0)
  for(let i=0;i<1/STEP;i++){
    step(r,open)
    assert.ok(r.player.s-c.s>2.05)
    assert.equal(r.contacts,0)
  }
})

function place(b,s,x,v,vx=0){
  Object.assign(b,{s,x,v,vx,y:surfaceY(s),vy:grade(s)*v,lean:0,pitch:grade(s),rollRate:0})
}

test('the reference rider matches a closing wheel and accelerates when the lane opens',()=>{
  const r=newRace(),p=r.player,b=r.rival
  const x=racingLine(300)
  place(p,300,x,47)
  place(b,303.65,x+.09,43)
  b.brake=.6
  const blocked=referenceInput(r)
  b.x=x+2
  const clear=referenceInput(r)
  assert.ok(blocked.gas<.1&&blocked.brake>=b.brake)
  assert.ok(clear.gas>.9&&clear.brake===0)
  place(b,301.7,x+1.25,47,-2.7)
  b.brake=0
  assert.ok(referenceInput(r).gas<.2)
})

test('an open lane beyond a rider alongside is not a route to a second pass',()=>{
  const r=newRace(),p=r.player,[a,b,c]=r.rivals
  place(b,5652,-2.47,73.5,.08)
  place(a,b.s-36,-.56,72)
  place(p,b.s+1.4,-.4,72.2,-.4)
  place(c,b.s+6,.25,71.8,-.14)
  for(const bike of r.riders)Object.assign(bike,{gear:5,frontSpeed:bike.v,rearSpeed:bike.v,rpm:12100})
  Object.assign(b,{passTarget:0,passSide:-1,lean:.21})
  for(let i=0;i<1/STEP;i++){
    step(r,referenceInput(r,.89))
    assert.equal(r.contacts,0)
    if(Math.abs(p.s-b.s)<2.05)assert.ok(p.x-b.x>1)
  }
})

test('a rider abandoning an inside pass leaves room for the leader to turn across',()=>{
  const r=newRace(),p=r.player,[a,b,c]=r.rivals
  place(a,10647,0,56)
  place(c,10667,0,56)
  place(p,10607,1.5,53,-.2)
  place(b,p.s-3.2,.35,55.4,-2.1)
  for(const bike of [p,b])Object.assign(bike,{frontSpeed:bike.v,rearSpeed:bike.v,gas:0})
  Object.assign(p,{brake:.4,lean:-.06})
  Object.assign(b,{yieldTime:.22,brake:.74,lean:.09})
  let overlap=false
  for(let i=0;i<1.5/STEP;i++){
    step(r,referenceInput(r))
    assert.equal(r.contacts,0)
    if(p.s-b.s<2.05){
      overlap=true
      assert.ok(p.x-b.x>.4)
    }
  }
  assert.ok(overlap&&!r.result)
})

test('fast approaches allow time to pass a stopped rider on straights and bends',()=>{
  for(const s of [258,510,1632,42847])for(const number of [27,8,64]){
    const r=newRace(),b=r.rivals.find(o=>o.number===number)
    place(r.player,s,racingLine(s),0)
    Object.assign(r.player,{gear:1,frontSpeed:0,rearSpeed:0,rpm:1650})
    place(b,s-150,racingLine(s-150)-.5,69)
    Object.assign(b,{frontSpeed:69,rearSpeed:69,rpm:12700})
    r.rivals.filter(o=>o!==b).forEach((o,i)=>place(o,s+40+i*30,.1,57))
    let decision=0,clearance=0
    while(!r.result&&r.time<5&&b.s<s+45){
      step(r,{gas:0,brake:1,steer:0})
      if(!decision&&b.passTarget===0)decision=s-b.s
      if(b.lastS<s&&b.s>=s)clearance=Math.abs(b.x-r.player.x)
      assert.equal(r.contacts,0)
      assert.ok(Math.abs(b.x)<width(b.s)-.25)
    }
    assert.equal(r.result,'')
    assert.ok(decision>90&&clearance>.89)
  }
})

test('a full steering input leaves room for the outside bike at Governor’s Dip',()=>{
  const r=standingStart(sprints[5],{rivalPace:98}),p=r.player,[a,b,c]=r.rivals
  gridTo(r,0,1)
  place(a,60105,0,32)
  place(c,60075,0,28)
  place(p,60008,-.53,14.43,.75)
  place(b,60009,.8,13.44,1.04)
  r.effort=r.pressure=-1
  for(const bike of [p,b])Object.assign(bike,{
    frontSpeed:bike.v,rearSpeed:bike.v,gear:1,clutch:1,launching:0,rpm:5000,hips:-.8,shoulders:-.8
  })
  Object.assign(p,{lean:-.95,rollRate:-.04,gas:.09,brake:.04})
  Object.assign(b,{lean:-.84,rollRate:.21,passTarget:0,passSide:1,gas:.19,brake:.27})
  for(let i=0;i<2.6/STEP;i++){
    step(r,referenceInput(r,.98))
    assert.equal(r.contacts,0)
    if(Math.abs(b.s-p.s)<1.1)assert.ok(b.x-p.x>.9)
  }
  assert.ok(p.s>60050&&b.s>60050)
})

test('a rival alongside leaves room for the inside bike to come off the kerb',()=>{
  const r=newRace(),[leader,inside,outside]=r.rivals
  place(r.player,33171,-.4,36)
  place(leader,33286,1,47)
  place(inside,33230.6,3.18,44.4,.16)
  place(outside,33230.5,2.12,44.3,.57)
  inside.lean=.35
  outside.lean=.33
  for(let i=0;i<1.4/STEP;i++){
    step(r,open)
    assert.equal(r.contacts,0)
    assert.ok(inside.x-outside.x>.9)
  }
  assert.ok(inside.x<2.7)
})

test('finished rivals keep coasting while the player approaches the line',()=>{
  const r=newRace()
  place(r.player,FINISH-250,0,61)
  for(const [i,b] of r.rivals.entries()){
    place(b,FINISH+741-5*i,1.4,25)
    b.finish=1024+i
  }
  r.time=1047
  for(let i=0;i<1/STEP;i++){
    step(r,open)
    assert.equal(r.contacts,0)
  }
  assert.ok(r.rival.s>FINISH+760)
})

test('each competitor can cancel a pass when another rider converges into its path',()=>{
  for(const number of [27,8,64])for(const closing of [false,true]){
    const r=newRace(),b=r.rivals.find(o=>o.number===number)
    const [left,right]=r.rivals.filter(o=>o!==b)
    place(r.player,5,0,60)
    place(b,0,0,65)
    b.passSide=-1
    b.passTarget=0
    place(left,5.6,-2.2,closing?60:66,closing?1.12:0)
    place(right,5.5,1.52,66)
    step(r,open)
    assert.equal(b.passSide,closing?0:-1)
    if(closing){
      assert.equal(b.drive,0)
      assert.ok(b.stop>.8)
    }
    for(let i=0;i<1/STEP;i++){
      step(r,open)
      assert.equal(r.contacts,0)
      assert.ok(r.player.s-b.s>2)
    }
  }
})

test('a rider clearing one bike leaves room for the next one alongside',()=>{
  const r=standingStart(sprints[5],{rivalPace:92}),p=r.player,[a,trailing,b]=r.rivals
  gridTo(r,0,1)
  place(a,60041,0,24)
  place(trailing,59889.7,2.4,26.3,-.37)
  place(p,59896.1,1.07,24.8,-1.18)
  place(b,59894.2,2.29,26.5,-.98)
  for(const bike of r.riders)Object.assign(bike,{
    frontSpeed:bike.v,rearSpeed:bike.v,gear:1,clutch:1,launching:0,rpm:8500,brake:.66
  })
  Object.assign(p,{lean:-.3,rollRate:.11})
  Object.assign(b,{lean:-.29,rollRate:-.17,passTarget:8,passSide:1})
  for(let i=0;i<2.6/STEP;i++){
    step(r,referenceInput(r,.92))
    assert.equal(r.contacts,0)
    if(Math.abs(p.s-b.s)<2.05)assert.ok(b.x-p.x>1)
  }
  assert.equal(b.passTarget,p.number)
})

test('a third bike coming through from behind can occupy a lane before a pass is complete',()=>{
  for(const number of [27,8,64])for(const speed of [60,83]){
    const r=newRace(),b=r.rivals.find(o=>o.number===number)
    const [left,right]=r.rivals.filter(o=>o!==b)
    place(b,300,0,65)
    place(r.player,305,0,60)
    place(left,295,-1.42,speed)
    place(right,304,1.47,61)
    b.passTarget=0
    b.passSide=-1
    step(r,open)
    assert.equal(b.passSide,speed>65?0:-1)
    if(speed>65)assert.ok(!b.drive&&b.stop>.8)
    for(let i=0;i<.75/STEP;i++){
      step(r,open)
      assert.equal(r.contacts,0)
      assert.equal(r.result,'')
    }
  }
})

test('the strongest aligned tow applies once and moves with the leading bike',()=>{
  const acceleration=(near,far)=>{
    const r=newRace(),[a,b,c]=r.rivals
    place(a,45,-1,60)
    place(b,6,near,60)
    place(c,10,far,60)
    place(r.player,0,0,60)
    step(r,open)
    return r.player.accel
  }
  assert.ok(acceleration(0,2)>acceleration(-2,2))
  assert.equal(acceleration(0,0),acceleration(0,2))
  assert.ok(acceleration(2,0)>acceleration(2,-2))
})

test('a rider covers the inside only for a challenger closing before turn-in',()=>{
  function line(speed){
    const r=newRace(),[a,b,c]=r.rivals
    place(a,2035,-1.9,38)
    place(b,2067,1,32)
    place(c,2089,-1,28)
    place(r.player,2027,-1.88,speed)
    step(r,open)
    return a.line
  }
  assert.ok(line(42)>line(35))
})

test('riders commit once to an inside defence and leave an occupied lane alone',()=>{
  function approach(number,gap,speed,vx=0){
    const r=newRace(),b=r.rivals.find(b=>b.number===number)
    place(b,2035,-1.9,38)
    const [front,back]=r.rivals.filter(o=>o!==b)
    place(front,2093,0,20)
    place(back,1973,0,47)
    place(r.player,2035-gap,-1.88,speed,vx)
    step(r,open)
    return {r,b}
  }
  const cover=[]
  for(const n of [8,27,64]){
    const {r,b}=approach(n,8,42)
    assert.ok(b.guard>0)
    cover.push(b.guard)
    // A failed feint does not bring the defending bike back across.
    place(r.player,2011,-3.2,33)
    for(let i=0;i<.37/STEP;i++)step(r,open)
    assert.ok(b.guard>cover.at(-1))
    assert.equal(approach(n,8,35).b.guard,0)
    assert.equal(approach(n,8,50).b.guard,0)
    assert.equal(approach(n,8,42,2.2).b.guard,0)
    assert.equal(approach(n,3,39).b.guard,0)
  }
  assert.ok(cover[0]<cover[1]&&cover[1]<cover[2])
})

test('a rival sets up a cutback behind a narrow entry only with an empty pocket',()=>{
  function approach(number,blocked){
    const r=standingStart(),b=r.rivals.find(o=>o.number===number)
    gridTo(r,0,1)
    const [other,back]=r.rivals.filter(o=>o!==b)
    place(b,2054,-1.6,32)
    b.brake=.65
    place(r.player,2061,-.87,31)
    place(other,blocked?2050:2109,1,26)
    place(back,1970,-1.9,45)
    step(r,open)
    return b
  }
  const shifts=[]
  for(const number of [27,8,64]){
    const clear=approach(number,false),crowded=approach(number,true)
    assert.equal(clear.switchTarget,0)
    assert.equal(crowded.switchTarget,-1)
    shifts.push(clear.line)
  }
  assert.ok(shifts[0]<shifts[1]&&shifts[0]<shifts[2])
})

test('a yielding rider leaves fairing clearance through a narrowing left under braking',()=>{
  const r=standingStart(sprints[2]),p=r.player,b=r.rival
  gridTo(r,0,1)
  let alongside=false
  while(!r.result&&p.s<20600&&r.time<20){
    step(r,referenceInput(r,.95))
    assert.equal(r.contacts,0)
    if(p.s>20410&&Math.abs(b.s-p.s)<.65){
      assert.ok(p.x-b.x>.78)
      alongside=true
    }
    assert.ok(Math.abs(b.x)<width(b.s))
  }
  assert.ok(alongside&&p.s>=20600&&p.s>b.s)
})

test('a late outside pass leaves No. 64 room through a tightening right',()=>{
  const r=standingStart(sprints[4],{rivalPace:95.7,seed:23241})
  const p=r.player,inside=r.rivals.find(b=>b.number===64)
  gridTo(r,0,1)
  let alongside=false
  while(!r.result&&p.s<42100&&r.time<25){
    step(r,referenceInput(r,.965))
    assert.equal(r.contacts,0)
    if(p.s>41990&&Math.abs(p.s-inside.s)<.6){
      assert.ok(inside.x-p.x>.89)
      alongside=true
    }
    assert.ok(Math.abs(inside.x)<width(inside.s)-.45)
  }
  assert.ok(alongside&&p.s>=42100&&p.s>inside.s)
})

test('a momentary overlap or a touch does not earn a pass',()=>{
  const r=newRace(),a=r.rival
  r.time=5
  place(r.player,100,0,50)
  place(a,99,1.6,50)
  place(r.rivals[1],160,1,50)
  place(r.rivals[2],180,-1,50)
  step(r,open)
  assert.equal(r.battle,undefined)
  place(a,r.player.s,.64,50)
  step(r,open)
  assert.ok(r.contacts)
  place(a,r.player.s-3,1.5,50)
  step(r,open)
  assert.equal(r.battle,undefined)
  place(a,r.player.s+3,1.5,50)
  step(r,open)
  assert.equal(r.battle.number,a.number)
  assert.equal(r.battle.won,false)
  assert.equal(a.opponent,r.player.number)
})

test('contact between competitors separates them without shaking the player',()=>{
  const r=newRace(),[a,b]=r.rivals
  place(a,12,-.18,62,.55)
  place(b,12,.18,62,-.55)
  step(r,open)
  assert.ok(b.x-a.x>.7&&a.vx<b.vx)
  assert.ok(r.contacts)
  assert.equal(r.bump,0)
  assert.equal(r.result,'')
})
