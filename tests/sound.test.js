import {test} from 'node:test'
import assert from 'node:assert/strict'
import {approach} from '../src/sound.js'

const rider={s:100,x:0,v:45,vx:0,wheelLift:0}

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
