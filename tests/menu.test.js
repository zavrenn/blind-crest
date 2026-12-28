import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lastEvent,matchedPace} from '../src/race-menu.js'
import {bestMillis,personalBest,splitTargets,splitReport} from '../src/results.js'
import {events,sprints,sectors,fullCourse} from '../src/events.js'
import {distanceText} from '../src/hud.js'
import {standingStart,idleGrid,GRID_TIME,STEP} from '../src/race.js'

test('auto pace follows the middle rival, leaving the completed field untouched',()=>{
  function next(finish,pace=94){
    const r=standingStart(sprints[0],{rivalPace:pace})
    r.player.finish=finish
    r.standings=[{number:0,time:finish},{number:8,time:180},{number:27,time:190},{number:64,time:221}]
      .sort((a,b)=>a.time-b.time)
    const value=matchedPace(r)
    assert.equal(r.rivalPace,pace)
    return value
  }
  assert.equal(next(190),94)
  assert.ok(next(195)<92&&next(195)>90)
  assert.ok(next(187)>95&&next(187)<97)
  assert.equal(next(400),86)
  assert.equal(next(400,76),75)
  assert.equal(next(162,96),98)
})

test('only completed races set split targets and practice opens on the biggest loss',()=>{
  const event=sprints[1],times=[41000,36500,35250,39250]
  const race={event,splits:times.map(ms=>({ms}))}
  assert.equal(splitReport(race,[]),undefined)
  assert.deepEqual(splitTargets(event),[])
  race.standings=[{number:0,time:152}]
  const first=splitReport(race,[])
  assert.equal(first.index,0)
  assert.equal(first.sections[0].gap,'')
  const targets=splitTargets(event)
  assert.deepEqual(targets,times)
  assert.deepEqual(splitTargets(sectors[0]),[])
  race.splits[0].ms-=150
  race.splits[2].ms+=300
  const next=splitReport(race,targets)
  assert.equal(next.index,2)
  assert.equal(next.combined,'Best combined 2:31.850')
  assert.equal(next.sections[0].gap,'-0.150 s')
  assert.deepEqual(next.sections[2],{from:event.marks[1],to:event.marks[2],time:'0:35.550',gap:'+0.300 s'})
  assert.deepEqual(targets,times)
  assert.deepEqual(splitTargets(event),[40850,36500,35250,39250])
})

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
