import {test} from 'node:test'
import assert from 'node:assert/strict'
import {approach,contactNoise,engineNote,helmetAir} from '../src/sound.js'
import {standingStart} from '../src/race.js'

const rider={s:100,x:0,v:45,vx:0,wheelLift:0}

test('the intake follows the firing rate through the rev range and a moving pass',()=>{
  for(const cylinders of [3,4])for(const rpm of [1650,7200,13200])for(const doppler of [.84,1,1.15]){
    const note=engineNote({rpm,gas:1,power:1,brake:0},cylinders,doppler)
    const cycles=rpm/120*doppler
    assert.ok(Math.abs(note.cycles*100-cycles)<1e-6)
    assert.ok(Math.abs(note.intake*244-cycles*cylinders)<1e-6)
  }
})

test('an ignition cut unloads the engine without triggering a closed-throttle overrun',()=>{
  const bike={rpm:10800,gas:1,power:1,brake:0}
  const drive=engineNote(bike,4)
  const cut=engineNote({...bike,power:0},4)
  const coast=engineNote({...bike,gas:0,power:0},4)
  const braking=engineNote({...bike,gas:0,power:0,brake:1},4)
  assert.ok(cut.level<drive.level)
  assert.equal(cut.crackle,0)
  assert.ok(coast.crackle>cut.crackle&&braking.crackle>coast.crackle)
  assert.equal(braking.pitch,drive.pitch)
})

test('sound tracks a fast rival past the helmet and rolls off behind it',()=>{
  const heard=(s,v=62)=>approach(rider,{...rider,s,v})
  const behind=heard(95),ahead=heard(105)
  assert.ok(behind.doppler>1&&ahead.doppler<1)
  assert.ok(behind.clarity<ahead.clarity&&behind.volume<ahead.volume)
  assert.ok(heard(150).clarity<ahead.clarity)
  assert.ok(heard(150).volume<ahead.volume)
  assert.ok(Math.abs(heard(105,45).doppler-1)<1e-5)
  assert.equal(heard(283).volume,0)
})

test('sound follows the road around a bend and moves with the direction of gaze',()=>{
  const listener={...rider,s:2080},other={...rider,s:2130}
  const right=approach(listener,other)
  assert.ok(right.pan>.35)
  assert.ok(Math.abs(approach(listener,other,-.45).pan)<.18)
  const left=approach(rider,{...rider,x:-1})
  assert.ok(left.pan<-.8)
  assert.equal(approach(rider,{...rider,x:1}).pan,-left.pan)
})

test('a passing bike makes a wake even when the player has stopped',()=>{
  const stopped={...rider,v:0}
  assert.equal(approach(stopped,{...stopped,x:1}).rush,0)
  const pass=approach(stopped,{...rider,v:70,x:1})
  assert.ok(pass.rush>.25)
  assert.equal(approach(stopped,{...rider,v:70,x:1,s:110}).rush,0)
})

test('a fast pass is strongest alongside, even as the Doppler shift crosses zero',()=>{
  const other={...rider,x:1.6,v:68}
  const level=approach(rider,other)
  const behind=approach(rider,{...other,s:98})
  const ahead=approach(rider,{...other,s:102})
  assert.ok(behind.doppler>1&&ahead.doppler<1)
  assert.ok(Math.abs(level.doppler-1)<.001)
  assert.ok(level.rush>behind.rush&&level.rush>ahead.rush)
  assert.ok(level.rush>approach(rider,{...other,v:rider.v}).rush)
  assert.ok(approach(rider,other,0,.55).volume>approach(rider,other,0,-.55).volume)
})

test('tucking behind the screen shelters the helmet and a tow adds turbulence',()=>{
  const r=standingStart(),b=r.player
  const still=helmetAir(r)
  assert.equal(still.wind+still.buffet+still.vent,0)
  b.v=72
  const upright=helmetAir(r)
  Object.assign(b,{tuck:1,crouch:1,posture:0})
  const tucked=helmetAir(r)
  for(const k of ['wind','cutoff','vent','buffet'])assert.ok(tucked[k]<upright[k])
  b.draft=1
  const tow=helmetAir(r)
  assert.ok(tow.wind<tucked.wind&&tow.buffet>tucked.buffet)
  b.v=36
  const slow=helmetAir(r)
  assert.ok(slow.wind<tow.wind&&slow.cutoff<tow.cutoff)
  r.buffet=.006
  assert.ok(helmetAir(r).buffet>slow.buffet)
})

test('a rough straight brings the head up into the air stream even at full throttle',()=>{
  const r=standingStart(),b=r.player
  Object.assign(b,{v:72,gas:1,tuck:1,crouch:1,posture:0})
  const sheltered=helmetAir(r)
  Object.assign(b,{tuck:.44,crouch:0,brace:.78,posture:.46})
  const raised=helmetAir(r)
  assert.ok(raised.exposed>sheltered.exposed)
  assert.ok(raised.wind>2*sheltered.wind&&raised.buffet>1.5*sheltered.buffet)
})

test('road noise follows both dampers and the contact patches through takeoff and landing',()=>{
  const b=standingStart().player
  const still=contactNoise(b)
  assert.equal(still.tread+still.rumble,0)
  b.v=54
  const road=contactNoise(b)
  assert.ok(road.tread>0&&road.rumble>0)
  for(const field of ['forkPulse','drivePulse','rippleV','rough']){
    const bump=contactNoise({...b,[field]:.11})
    assert.ok(bump.rumble>road.rumble)
    assert.equal(bump.tread,road.tread)
  }
  const repair=contactNoise(b,1),loose=contactNoise({...b,verge:1})
  assert.ok(repair.cutoff>road.cutoff&&repair.tread>road.tread)
  assert.ok(loose.rumble>road.rumble&&loose.cutoff<road.cutoff)
  const skid=contactNoise({...b,rearSlide:.8})
  assert.ok(skid.tread>road.tread&&skid.rumble>road.rumble)
  const jump=contactNoise({...b,air:.1,load:0,rough:.2})
  assert.equal(jump.tread+jump.rumble,0)
  const landing=contactNoise({...b,load:1.9})
  assert.ok(landing.tread>road.tread&&landing.rumble>road.rumble)
})
