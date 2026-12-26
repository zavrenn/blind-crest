import {test} from 'node:test'
import assert from 'node:assert/strict'
import {approach,engineNote} from '../src/sound.js'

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
