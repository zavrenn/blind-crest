import {test} from 'node:test'
import assert from 'node:assert/strict'
import {corners,gateGuidance,guidance} from '../src/course/guidance.js'
import {cornerTarget,speedText} from '../src/hud.js'
import {mapPoint,miniMarkers,nearestStation,ridingMap} from '../src/course-map.js'
import {gridTo,practiceStart,referenceInput,rollIn,standingStart,step} from '../src/race.js'
import {FINISH} from '../src/track.js'
import {sprints} from '../src/events.js'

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

test('early braking keeps the hairpin connected inside the map through turn-in',()=>{
  for(const corner of corners.filter(c=>c.angle>Math.PI*.9)){
    let last
    for(let s=corner.turn-260;s<=corner.apex;s++){
      const {locate,zoom}=ridingMap({s,x:1,v:12,vx:0})
      if(last)assert.ok(Math.abs(zoom/last-1)<.02)
      last=zoom
      if(s<corner.turn-100||s>corner.turn)continue
      for(let at=corner.turn;at<=corner.exit;at++){
        const [x,y]=locate(at)
        assert.ok(Math.hypot(x-100,y-100)<82,'clipped bend at '+s)
      }
    }
  }
})

test('the turn-in marker is inside the map at the high-speed brake call',()=>{
  const bike={s:1808,x:0,v:78,vx:0,lean:0,brake:0}
  const g=guidance(bike)
  assert.ok(g.brake)
  const [x,y]=ridingMap(bike).locate(g.preview.turn)
  assert.ok(Math.hypot(x-100,y-100)<80)
})

test('the pack stays legible through the launch and first passes without swapping marker positions',()=>{
  const race=standingStart()
  gridTo(race,0,1)
  let previous
  while(race.player.s<650){
    const view=ridingMap(race.player)
    const layout=miniMarkers(race,view,previous)
    assert.equal(layout.markers.length,3)
    for(const [i,a] of layout.markers.entries()){
      const b=race.rivals[i]
      assert.deepEqual([a.x,a.y],view.locate(b.s,b.x))
      const dx=b.x-race.player.x
      if(Math.abs(b.s-race.player.s)<2.05&&Math.abs(dx)>.3){
        assert.equal(Math.sign(a.u-100),Math.sign(dx))
      }
      assert.ok(Math.hypot((a.u-100)/17,(a.v-134)/23)>.99)
      for(const m of layout.markers.slice(i+1))assert.ok(Math.hypot(a.u-m.u,a.v-m.v)>12)
      const old=previous?.markers[i]
      if(old)assert.ok(Math.hypot(a.u-old.u,a.v-old.v)<3)
    }
    previous=layout
    for(let j=0;j<6;j++)step(race,referenceInput(race,.94))
  }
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

test('the finish takes priority over bends and braking beyond each timing line',()=>{
  for(const {to} of sprints){
    const cue=guidance({s:to-10,v:85,lean:0,brake:0},null,to)
    assert.equal(cue.preview,false)
    assert.equal(cue.brake,false)
    assert.equal(cue.turn,0)
  }
})

test('practice only previews targets inside the gates, including at handover',()=>{
  const bike={s:1840,v:79,lean:0,brake:.6}
  const gate=gateGuidance(bike,2000)
  assert.equal(gate.preview,false)
  assert.equal(gate.brake,false)
  assert.ok(guidance(bike,null,2100).preview)
  const inside=guidance({...bike,s:2090,v:40},null,2100)
  assert.equal(inside.turn,1)
  assert.equal(inside.preview,false)
  assert.equal(inside.brake,false)
})

test('the HUD counts down to turn-in and then to the apex with matching speed targets',()=>{
  const hairpin=guidance({s:39350,v:45,lean:0,brake:0}).preview
  assert.equal(cornerTarget(hairpin,hairpin.turn-121).distance,'120 m')
  assert.equal(cornerTarget(hairpin,hairpin.turn-81).distance,'85 m')
  assert.deepEqual(cornerTarget(hairpin,39400),{apex:false,distance:'30 m',speed:'65'})
  assert.deepEqual(cornerTarget(hairpin,39428),{apex:true,distance:'35 m',speed:'35'})
  assert.deepEqual(cornerTarget(hairpin,39455),{apex:true,distance:'5 m',speed:'35'})
  for(const c of corners){
    const entry=cornerTarget(c,c.turn-.01),inside=cornerTarget(c,c.turn)
    assert.equal(entry.distance,'5 m')
    assert.equal(entry.speed,speedText(c))
    assert.ok(inside.apex&&Number(inside.speed)<=Number(entry.speed))
    assert.deepEqual(cornerTarget(c,c.apex),{distance:'Exit'})
  }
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

test('brake timing includes roll-off and lets the rider release before undershooting',()=>{
  const approach={s:2550,v:70,lean:0,brake:0}
  assert.equal(guidance(approach).brake,false)
  const accelerating=guidance({...approach,accel:4})
  assert.ok(accelerating.brake&&accelerating.pressure>.8&&accelerating.pressure<1)
  assert.equal(guidance({...approach,s:2600}).pressure,1)
  const slowing={s:2075,v:24,lean:0,brake:1,accel:-11.7}
  assert.equal(guidance(slowing,{brake:true}).brake,false)
  // Crossing the entry recommendation just before turn-in must not
  // trigger a momentary warning for the slower apex.
  assert.equal(guidance({...approach,s:60068,v:29}).brake,false)
})

test('turn-in leads a lean reversal and clears once committed to a long bend',()=>{
  const bike={s:2830,v:25,lean:0,brake:0}
  assert.equal(guidance(bike).turn,0)
  assert.equal(guidance({...bike,lean:-.75}).turn,1)
  const sweeper=guidance({...bike,s:15330,v:55})
  assert.ok(sweeper.preview.apex>15330)
  assert.equal(sweeper.turn,0)
})

test('braking early keeps the same preview until its apex',()=>{
  const bike={s:1600,v:75,lean:0,brake:0}
  const approach=guidance(bike)
  const braking=guidance({...bike,s:1720,v:45,brake:1},approach)
  assert.equal(braking.preview,approach.preview)
  assert.equal(guidance({...bike,s:2119,v:15},braking).preview,false)
})

test('exit advice allows time to build speed and brake for both parts of a linked bend',()=>{
  const bike={x:0,vx:0,lean:.5,brake:0,scrub:.2,gas:.2}
  // At Braddan the next entry is faster but there is no room to
  // follow a throttle call, react and brake for the second apex.
  const short=guidance({...bike,s:2796,v:20.3})
  assert.ok(short.preview.entry>20.3)
  assert.equal(short.accelerate,false)
  assert.equal(guidance({...bike,s:59956,v:9.3}).accelerate,false)
  const open={...bike,s:2872,v:20.3}
  const drive=guidance(open)
  assert.ok(drive.accelerate)
  assert.ok(guidance({...open,gas:.7},drive).accelerate)
  assert.equal(guidance({...open,gas:1},drive).accelerate,false)
  assert.equal(guidance({...open,gas:.7}).accelerate,false)
})

test('a late crossing of the advisory speed does not flash a fresh cue during turn-in',()=>{
  const p={s:23154.8,v:57.56,lean:.58,brake:0}
  const cue=guidance(p)
  assert.equal(cue.turn,1)
  assert.equal(cue.brake,false)
  assert.ok(guidance({...p,v:64}).brake)
  assert.ok(guidance(p,{brake:true}).brake)
  assert.ok(!guidance({...p,air:.1},{brake:true}).brake)
})

test('new advice needs time to read before the next control input',()=>{
  const approach={s:24574.7,v:55.03,lean:.26,brake:0}
  const warning=guidance(approach)
  assert.ok(warning.prepare)
  const accelerating={...approach,accel:6.1}
  assert.ok(!guidance(accelerating).prepare)
  assert.ok(guidance(accelerating,warning).prepare)
  assert.ok(guidance({...accelerating,s:24584,v:56.1}).brake)
  const exit={s:38268,v:12.14,lean:.81,brake:.026,x:0,vx:0,scrub:.2,gas:.19}
  assert.ok(!guidance(exit).accelerate)
  assert.ok(guidance(exit,{accelerate:true}).accelerate)
  assert.ok(!guidance({...exit,s:38270,v:12.48},{accelerate:true}).accelerate)
})

test('the next brake warning waits for the current turn-in to finish',()=>{
  const bike={v:16.4,lean:.5,brake:0}
  const tip=guidance({...bike,s:59919})
  assert.equal(tip.turn,-1)
  assert.equal(tip.prepare,false)
  assert.ok(guidance({...bike,s:59921}).prepare)
  assert.ok(guidance({...bike,s:59926,v:17.4}).brake)
  assert.ok(guidance({...bike,s:59919,v:29}).brake)
})

test('linked bends are visible before the first apex and take over in riding order',()=>{
  for(let i=1;i<corners.length;i++){
    const a=corners[i-1],b=corners[i]
    const p={v:b.entry,lean:.3,brake:0,x:0,vx:0,scrub:0,gas:0}
    const notice=guidance({...p,s:b.turn-1.5*b.entry})
    assert.ok(notice.preview===b||notice.linked===b,'missing preview at '+b.turn)
    if(b.turn-a.apex>=b.entry*2.4)continue
    const approaching=guidance({...p,s:a.apex-1})
    assert.equal(approaching.preview,a)
    assert.equal(approaching.linked,b)
    for(let s=a.apex;s<=b.turn;s++){
      const cue=guidance({...p,s})
      assert.equal(cue.preview,b)
      if(cue.turn||cue.brake||cue.prepare)assert.ok(!cue.accelerate)
    }
  }
})

test('a successful practice run gets a single warning, brake, turn and exit in order',()=>{
  const r=practiceStart()
  rollIn(r,1)
  const prompts=[]
  let prev={}
  while(!r.result&&r.time<22){
    const p=r.player,cue=guidance(p,prev)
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
