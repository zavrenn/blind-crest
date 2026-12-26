import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lastEvent} from '../src/race-menu.js'
import {bestMillis,personalBest} from '../src/results.js'
import {events,sprints,sectors,fullCourse} from '../src/events.js'
import {distanceText} from '../src/hud.js'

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
