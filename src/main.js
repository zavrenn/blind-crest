import * as T from 'three'
import {cameraRig, textures} from './render.js'
import {lightCourse} from './daylight.js'
import {shareStaticBuffers} from './geometry.js'
import {newRace, rollingStart, practiceStart, rollIn, rollOut, step, STEP} from './race.js'
import {personalBest,feedback,braking} from './results.js'
import {landscape} from './landscape.js'
import {village} from './village.js'
import {vegetation} from './vegetation.js'
import {landmarks} from './landmarks.js'
import {headland} from './headland.js'
import {debris} from './debris.js'
import {wildlife} from './wildlife.js'
import {motorcycles} from './bikes.js'
import {audio} from './sound.js'
import {keyMap,readControls,readPad,touchSteer} from './controls.js'
import {createHUD} from './hud.js'

const $=s=>document.querySelector(s)
const input={gas:0,brake:0,steer:0}
// Track bindings separately so releasing an arrow key or a thumb
// cannot release a second binding still held on the same control.
const held=new Map()
const arrows=document.querySelectorAll('#touch button')
let pad, padIndex=-1, usingPad=false
let race=rollingStart(),mode='loading',dirty=true,then=0,bank=0,coasting=false
// Present a pose between the last two 180 Hz physics ticks. A high-refresh
// display can otherwise alternate between one and two steps of travel.
const previous=newRace(), pose=newRace()
const poseKeys=['elapsed','head','buffet','reach','lift','following','look','bump','time','sight','horizon','tilt','sway']
function remember(){
  for(const [i,b] of race.riders.entries())Object.assign(previous.riders[i],b)
  for(const k of poseKeys)previous[k]=race[k]
}
function interpolate(){
  pose.wakes=race.wakes
  const t=bank/STEP
  for(const k of poseKeys)pose[k]=previous[k]+t*(race[k]-previous[k])
  for(const [i,b] of race.riders.entries()){
    const a=previous.riders[i],out=pose.riders[i]
    for(const k in b)out[k]=a[k]+t*(b[k]-a[k])
    out.gear=b.gear
    out.position=b.position
  }
  return pose
}
const frontages=[]
const audioEngine=audio(frontages)
const progress=$('progress')
const countdown=$('#countdown')
const count=$('#count')
const coach=$('#coach')
const cue=$('#coach span')
const updateHUD=createHUD($('#hud'))
const hudToggle=$('#hud-toggle')
function showHUD(visible){
  document.body.toggleAttribute('data-clean',!visible)
  hudToggle.setAttribute('aria-pressed',String(visible))
}
function toggleHUD(){
  const visible=document.body.hasAttribute('data-clean')
  showHUD(visible)
  try{localStorage.setItem('blind-crest:hud',visible?'on':'off')}catch{}
}
try{showHUD(localStorage.getItem('blind-crest:hud')!=='off')}catch{}
hudToggle.onclick=()=>{
  toggleHUD()
  hudToggle.blur()
}
function coachBend(){
  const s=race.player.s
  const tip=s<710?'Brake between 150 and 100':s<915?'Hold right at the first chevron':'Stand the bike up and accelerate'
  if(cue.textContent!==tip)cue.textContent=tip
}
let tester,phone
function pauseHelp(){
  if(usingPad)return 'RT  Throttle   /   LT  Brake   /   Left stick  Steer   /   '+(race.practice?'X  Retry':'Y  Restart')
  if(matchMedia('(any-pointer:coarse)').matches)return 'Slide between the arrows to fine-tune your line.'
  return 'W  Throttle   /   S  Brake   /   A D  Steer   /   Q E  Fine steer   /   '+(race.practice?'B  Retry':'R  Restart')
}
function shortcuts(){
  $('#practice kbd').textContent=usingPad?'X':'B'
  $('#alternate kbd').textContent=race.practice?(usingPad?'Y':'R'):(usingPad?'X':'B')
  $('#hud-toggle kbd').textContent=usingPad?'View':'H'
  if(mode==='paused')$('#result p').textContent=pauseHelp()
}
function showStandings(order){
  const list=$('#standings')
  list.hidden=!order
  if(!order)return
  list.replaceChildren()
  for(const {number,time} of order){
    const row=document.createElement('li')
    row.dataset.number=number
    const label=document.createElement('strong')
    label.textContent=number?'No. '+number:'You'
    const split=document.createElement('span')
    split.textContent=time.toFixed(3)+' s'
    row.append(label,split)
    list.append(row)
  }
}
function changeMode(state,time=performance.now()) {
  if(state==='countdown'||state==='play'&&mode!=='countdown')remember()
  mode=state
  coasting=mode==='end'&&(!!race.standings||!!race.practiceTime)
  if(coasting&&bank>=STEP){remember();bank=0}
  document.body.className=state
  document.body.classList.toggle('finished',coasting)
  $('#intro').hidden=mode!=='ready'
  coach.hidden=!race.practice||(mode!=='play'&&mode!=='countdown')
  if(!coach.hidden)coachBend()
  countdown.hidden=true
  $('#result').hidden=mode!=='paused'&&mode!=='end'
  if(mode!=='play'&&mode!=='countdown') {
    held.clear()
    for(const button of arrows)button.classList.remove('active')
    audioEngine.stop(coasting?.32:.038)
  }
  if(mode==='paused'||mode==='end'){
    const paused=mode==='paused'
    $('#event-name').textContent=race.practice?'BEND PRACTICE':'BLIND CREST'
    $('h1').textContent=race.result||'Paused'
    $('#result p').textContent=paused?pauseHelp():feedback(race)
    showStandings(race.standings)
    $('#record').textContent=coasting&&!tester?personalBest(race.practice?'bend':'race',race.practiceTime??race.player.finish):''
    $('#telemetry').textContent=paused||coasting&&!race.practice?'':braking(race)
    $('#next').textContent=paused?'Resume':race.practice?'Retry bend':'Race again'
    $('#alternate span').textContent=race.practice?'Race menu':'Practice bend'
    shortcuts()
  }
  phone?.update(mode,race.practice)
  dirty=true
  then=time
}
function reset(){
  if(mode==='loading')return
  race=rollingStart();bank=0
  changeMode('ready')
}
function signal(n){
  countdown.dataset.count=n
  count.textContent=n||'GO!'
  countdown.hidden=false
  audioEngine.signal(n===0,race)
}
function start(practice=false){
  if(mode==='end'||practice)reset()
  if(mode==='ready'){
    if(practice)race=practiceStart()
    changeMode('countdown')
    const seconds=practice?2:3
    signal(seconds)
    then=performance.now()+seconds*1000
  }else if(mode==='paused'){
    audioEngine.start()
    changeMode('play')
  }
}
function launch(){
  start(mode==='end'&&race.practice)
}
function practiceBend(){
  if(mode==='ready'||mode==='paused'||mode==='end'||mode==='play'&&race.practice){
    const throttle=Array.from(held).find(([,v])=>v==='gas')
    start(true)
    if(throttle)held.set(...throttle)
  }
}
// During the countdown, then is the time of the green light. Use that
// instant as the origin for physics on both input and display frames.
function updateLights(now){
  if(race.time<0&&then-now<1000){
    bank=rollIn(race,1+(now-then)/1000,remember)
    dirty=true
    audioEngine.update(race)
  }
  const left=Math.max(0,Math.ceil((then-now)/1000))
  if(left>=Number(countdown.dataset.count))return
  if(left===0){
    changeMode('play',then)
    audioEngine.start()
  }
  signal(left)
}
// Advance to each input change before applying it. A tap between two
// display frames must affect just the physics ticks while it was held.
function advance(now){
  if(mode==='countdown')updateLights(now)
  if(mode!=='play'||now<=then)return
  bank+=Math.min((now-then)/1000,.25)*(tester?.rate??1)
  then=now
  readControls(held,pad,input,phone?.controls)
  while(bank>=STEP&&!race.result){
    if(bank<2*STEP)remember()
    step(race,tester?.drive()??input)
    bank-=STEP
  }
  if(race.result)changeMode('end',now)
}

// Let the bikes carry on as the result fades in. Ease the last part
// of the shot to a still without changing the physics step or the split.
function finishShot(now){
  const elapsed=Math.min(1.6,(now-then)/1000)
  const tail=Math.max(0,elapsed-.4)/1.2
  const until=(race.practiceTime??race.player.finish)+elapsed-1.2*tail**3*(1-.5*tail)
  while(race.time+STEP<=until){
    if(race.time+STEP*2>until)remember()
    rollOut(race)
  }
  bank=Math.max(0,until-race.time)
  coasting=elapsed<1.6
  audioEngine.update(race)
  dirty=true
}
function key(id,k,time){
  if(k==null&&!held.has(id))return
  if(k==='gas' && (mode==='ready'||mode==='paused')){
    start()
    if(mode==='play')then=time
  }else advance(time)
  if(k!=null && (mode==='countdown'||mode==='play')){
    held.set(id,k==='left'?-1:k==='right'?1:k)
  }else held.delete(id)
}
function pause(){
  if(mode==='countdown')reset()
  else if(mode==='play')changeMode('paused')
}
function usePad(active){
  if(usingPad===active)return
  usingPad=active
  document.body.toggleAttribute('data-pad',active)
  shortcuts()
}
function pollController(){
  if(padIndex<0||phone?.open||document.hidden||!document.hasFocus())return
  const prev=pad
  pad=readPad(navigator.getGamepads()[padIndex])
  if(!pad){
    padIndex=-1
    if(usingPad)pause()
    usePad(false)
    return
  }
  const go=pad.start&&!prev?.start||pad.gas>.15&&!(prev?.gas>.15)
  const practice=pad.practice&&!prev?.practice
  const menu=pad.pause&&!prev?.pause
  const restart=pad.reset&&!prev?.reset
  const hud=pad.hud&&!prev?.hud
  if(go||menu||practice||restart||hud||pad.steer||pad.brake)usePad(true)
  if(hud)toggleHUD()
  if(restart)reset()
  else if(practice)practiceBend()
  else if(menu&&(mode==='play'||mode==='countdown'))pause()
  else if(menu||go)launch()
}
addEventListener('gamepadconnected',e=>{
  if(e.gamepad.mapping==='standard'){
    padIndex=e.gamepad.index
    pad=undefined
    usePad(true)
  }
})
addEventListener('keydown',e=>{
  if(phone?.open)return
  const go=e.code==='Enter'||e.code==='Space'
  if(go&&e.target instanceof HTMLButtonElement)return
  if(e.code in keyMap||go)e.preventDefault()
  if(e.repeat)return
  // The development review already uses lowercase h for its measurements.
  if(e.code==='KeyH'&&(!tester||e.shiftKey)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    usePad(false)
    toggleHUD()
  }
  if(go||e.code in keyMap||e.code==='KeyR'||e.code==='KeyB')usePad(false)
  if(e.code==='KeyB')practiceBend()
  if(e.code==='KeyR'){
    const throttle=Array.from(held).find(([,v])=>v==='gas')
    reset()
    if(throttle)key(throttle[0],'gas',e.timeStamp)
  }
  if(e.code==='Escape'||e.code==='KeyP'){
    if(mode==='paused')start()
    else pause()
  }
  if(go)launch()
  if(e.code in keyMap)key(e.code,keyMap[e.code],e.timeStamp)
})
addEventListener('keyup',e=>key(e.code,null,e.timeStamp))
addEventListener('blur',()=>{if(!tester)pause()})
addEventListener('resize',()=>dirty=true)
$('#launch').onclick=$('#next').onclick=launch
$('#practice').onclick=practiceBend
$('#alternate').onclick=()=>race.practice?reset():practiceBend()
$('#pause').onclick=pause
for(const b of arrows){
  const control=b.dataset.control
  const steering=control==='left'||control==='right'
  b.onpointerdown=e=>{
    usePad(false)
    b.setPointerCapture(e.pointerId)
    b.classList.add('active')
    key(e.pointerId,control,e.timeStamp)
  }
  if(steering)b.onpointermove=e=>{
    if(!held.has(e.pointerId))return
    const left=arrows[0].getBoundingClientRect(),right=arrows[1].getBoundingClientRect()
    const value=touchSteer(e.clientX,left.x+left.width/2,right.x+right.width/2)
    key(e.pointerId,value,e.timeStamp)
    arrows[0].classList.toggle('active',value<-.05)
    arrows[1].classList.toggle('active',value>.05)
  }
  b.onlostpointercapture=e=>{
    key(e.pointerId,null,e.timeStamp)
    b.classList.remove('active')
    if(steering)for(let i=0;i<2;i++)arrows[i].classList.remove('active')
  }
}
T.DefaultLoadingManager.onProgress=(_,done,total)=>progress.value=67*done/total
async function main(){
  const maps=await textures()
  const {scene,renderer,render,bike,camera,moving}=cameraRig($('#game'),maps)
  const next=async value=>{progress.value=value;await new Promise(requestAnimationFrame)}
  await next(71)
  const world=new T.Group()
  scene.add(world)
  const sea=landscape(world,maps)
  const observe=village(world,maps,frontages)
  await next(82)
  const plants=vegetation(world,maps)
  const beacon=landmarks(world,maps,plants)
  const wind=headland(world,maps,plants)
  const scatter=debris(world,moving)
  const animals=wildlife(moving)
  world.name='terrain'
  const machines=await motorcycles(scene,bike,maps,renderer,race)
  await next(90)
  shareStaticBuffers(scene)
  lightCourse(renderer,scene,world,maps.sky)
  await renderer.compileAsync(scene,camera)
  // Group opaque finishes that share one shader across each cube face.
  scene.traverse(obj=>{
    if(!obj.isMesh||obj.material.transparent||!obj.layers.isEnabled(3))return
    const program=renderer.properties.get(obj.material).currentProgram
    if(program)obj.renderOrder=program.id
  })
  function draw(frame){
    const contacts=machines(frame)
    sea(frame,contacts)
    observe(frame)
    wind(frame)
    scatter(frame,camera)
    animals(frame)
    render(frame,beacon)
  }
  // First use still uploads geometry and mip chains, and compiles the
  // shadow/reflective variants. Draw representative views under the
  // loading screen. Nothing advances the player's clock or controls.
  const preview=newRace()
  const leads=preview.rivals.map(b=>b.s-preview.player.s)
  preview.time=-1 // reset the exposure history for the actual start
  for(const s of [1230,570,196,17,0]){
    preview.player.s=s
    for(const [i,b] of preview.rivals.entries())b.s=s+leads[i]
    draw(preview)
    await next(progress.value+1.8)
  }
  changeMode('ready')
  if(import.meta.env.DEV && location.search.includes('test')){
    tester=(await import('./review.js')).review(()=>race,()=>{reset();race=newRace()},changeMode)
  }
  if(import.meta.env.MODE==='phone'&&!tester){
    import('./phone.js').then(({phoneControls})=>{
      phone=phoneControls({advance,launch,practiceBend,pause,reset,toggleHUD})
      phone.update(mode,race.practice)
    })
  }
  let lastFrame=then
  const animate=now=>{
    const dt=Math.max(0,(now-lastFrame)/1000)
    lastFrame=now
    pollController()
    if(coasting)finishShot(now)
    if(mode==='play'||mode==='countdown')advance(now)
    if(mode==='play'){
      if(race.practice)coachBend()
      audioEngine.update(race)
      dirty=true
    }
    if(dirty){
      if(mode==='play'||mode==='countdown')updateHUD(race)
      const frame=mode==='play'||mode==='countdown'||coasting?interpolate():race
      draw(frame)
      tester?.report(dt)
      dirty=false
      $('#load').hidden=true
    }
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
}
main().catch(e=>{$('#load small').textContent=e.message;console.error(e)})
