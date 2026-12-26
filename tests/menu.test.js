import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lastEvent} from '../src/race-menu.js'
import {bestMillis,personalBest} from '../src/results.js'
import {events,sprints,sectors,fullCourse} from '../src/events.js'
import {distanceText} from '../src/hud.js'
import {standingStart,idleGrid,GRID_TIME,STEP} from '../src/race.js'

test('preview riders idle and blip independently without starting the clock or rolling',()=>{
  const r=standingStart(sectors[2])
  const line=r.riders.map(b=>b.s)
  const peaks=new Map()
  for(let i=0;i<12/STEP;i++){
    idleGrid(r)
    for(const b of r.riders){
      if(b.rpm>3000&&!peaks.has(b))peaks.set(b,i)
      assert.ok(!b.v&&!b.frontRoll&&!b.rearRoll&&!b.clutch)
    }
  }
  assert.equal(new Set(peaks.values()).size,r.riders.length)
  assert.deepEqual(r.riders.map(b=>b.s),line)
  assert.ok(r.elapsed>GRID_TIME)
  assert.equal(r.time,-GRID_TIME)
  assert.ok(r.riders.every(b=>!b.tuck&&!b.finish))
})

test('the distances shown on the menu add up to the full lap',()=>{
  for(const format of [sprints,sectors,[fullCourse]]){
    const metres=format.map(({from,to})=>Math.round(parseFloat(distanceText(to-from))*1000))
    assert.equal(metres.reduce((sum,m)=>sum+m),fullCourse.to)
  }
})

test('race selection and personal bests survive reloads independently',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  })
  const values=new Map([['blind-crest:mountain:best:standing','1045137']])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>values.get(key)??null,
    setItem:(key,value)=>values.set(key,value)
  }})
  assert.equal(lastEvent(),sprints[0])
  assert.equal(bestMillis(fullCourse.id),1045137)
  for(const event of events){
    values.set('blind-crest:mountain:event',event.id)
    assert.equal(lastEvent(),event)
    if(event!==fullCourse)assert.equal(bestMillis(event.id),Infinity)
    personalBest(event.id,event.seconds)
    assert.equal(values.get('blind-crest:mountain:best:'+event.id),String(event.seconds*1000))
  }
  values.set('blind-crest:mountain:event','unknown')
  assert.equal(lastEvent(),sprints[0])
  Object.defineProperty(globalThis,'localStorage',{get(){throw Error('Storage denied')}})
  assert.equal(lastEvent(),sprints[0])
  personalBest(sectors[0].id,337.211)
  assert.equal(bestMillis(sectors[0].id),337211)
  assert.equal(bestMillis(sprints[0].id),190000)
})
