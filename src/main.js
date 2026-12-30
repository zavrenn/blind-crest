import * as T from 'three'
import {cameraRig, textures} from './render.js'
import {newRace, standingStart, practiceStart, idleGrid, onGridCamera, gridTo, rollIn, rollOut, step, STEP, GRID_TIME, LIGHTS} from './race.js'
import {personalBest,feedback,braking,splitTargets,splitReport} from './results.js'
import {mountainCourse} from './world.js'
import {debris} from './debris.js'
import {wildlife} from './wildlife.js'
import {motorcycles} from './bikes.js'
import {audio} from './sound.js'
import {keyMap,readControls,readPad,touchSteer,padDialog,padDirection} from './controls.js'
import {FINISH} from './track.js'
import {clockText,distanceText,createHUD,assistSettings} from './hud.js'
import {drawCourse} from './course-map.js'
import {practiceGates,practicePicker,sectionLabel} from './practice.js'
import {raceMenu,rivalSettings} from './race-menu.js'
import {recordRace} from './replay.js'

const $=s=>document.querySelector(s)
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const input={gas:0,brake:0,steer:0}
// Track bindings separately so releasing an arrow key or a thumb
// cannot release a second binding still held on the same control.
const held=new Map()
const arrows=document.querySelectorAll('#touch button')
let pad, padIndex=-1, usingPad=false,previewId=0
const races=raceMenu($('#intro'),reducedMotion,async event=>{
  // Stay interactive while the scenery worker prepares the selected grid.
  const id=++previewId
  const pending=prepareCourse(event.from)
  document.body.classList.toggle('preparing',!!pending)
  if(pending)await pending
  if(mode!=='ready'||id!==previewId)return
  document.body.classList.remove('preparing')
  if(event.from===race.event.from)race.event=event
  else{
    race=standingStart(event)
    bank=0
  }
  dirty=true
})
let race=standingStart(races.current),mode='loading',dirty=true,then=0,bank=0,coasting=false
// Present a pose between the last two 180 Hz physics ticks. A high-refresh
// display can otherwise alternate between one and two steps of travel.
const previous=newRace(), pose=newRace()
let gridOffset=0
const poseKeys=['elapsed','head','buffet','reach','lift','following','look','time','sight','horizon','tilt','sway']
function remember(){
  for(const [i,b] of race.riders.entries())Object.assign(previous.riders[i],b)
  for(const k of poseKeys)previous[k]=race[k]
}
function interpolate(){
  pose.wakes=race.wakes
  pose.standing=race.standing
  pose.event=race.event
  const t=bank/STEP
  for(const k of poseKeys)pose[k]=previous[k]+t*(race[k]-previous[k])
  // Continue the camera move, rider glances and wind across Quick Race.
  // Only the exterior render borrows time from the menu.
  if(onGridCamera(pose))pose.elapsed+=gridOffset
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
const gridSound=$('#grid-sound')
let listen=false
gridSound.onclick=()=>{
  listen=!listen
  if(listen)audioEngine.unlock()
  gridSound.setAttribute('aria-pressed',String(listen))
  gridSound.blur()
}
function updatePreview(dt){
  const live=!document.hidden&&!assists.open&&!sections.open&&race.event===races.current
  const audible=live&&listen&&document.hasFocus()
  if(!audible)audioEngine.stop()
  if(!live||reducedMotion.matches&&!audible)return
  // Only the menu is capped at 30 fps. Keep the same fixed simulation
  // step at every display refresh rate.
  bank+=Math.min(dt,.1)
  if(bank<1/30-.0001)return
  while(bank>=STEP){idleGrid(race);bank-=STEP}
  if(audible)audioEngine.idle(race)
  if(!reducedMotion.matches)dirty=true
}
const progress=$('progress')
const countdown=$('#countdown')
const lamps=$('#countdown .signal')
const revs=$('.rev-meter')
const readout=$('.rev-line strong')
const revBand=$('.rev-band i')
const throttle=$('.throttle i')
const skip=$('#skip')
const replayBar=$('#replay')
const jump=$('#jump')
const count=$('#count')
const coach=$('#coach')
const cue=$('#coach span')
const assists=$('#assists')
const sections=$('#sections')
let prepareCourse,selected
const pick=practicePicker(sections,section=>{
  selected=section
  practiceBend()
})
function chooseSection(){
  if(!['ready','paused','end'].includes(mode))return
  if(mode==='ready'||race.practice)pick(selected)
  else if(mode==='end'&&report)pick(report.sections[report.index])
  else pick(null,race.player.s)
}
const aids=assistSettings(assists)
const rivalPace=$('#rival-pace'),field=$('.event-meta .field')
const rivals=rivalSettings(rivalPace,field)
field.onclick=()=>{assists.showModal();rivalPace.focus()}
const updateHUD=createHUD($('#hud'),aids)
$('#options').onclick=()=>assists.showModal()
assists.onclose=()=>{field.blur();$('#options').blur()}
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
function practiceDistance(){
  const at=mode==='countdown'?race.gate:race.player
  const metres=Math.max(0,Math.ceil(practiceGates(race).to-at.s))
  const tip=(metres>=1000?(metres/1000).toFixed(2)+' km':metres+' m')+' left'
  if(cue.textContent!==tip)cue.textContent=tip
}
let tester,recording,playback,targets,report
const splits=$('#splits')
function showSplit(step=0){
  const {sections}=report
  report.index=(report.index+step+sections.length)%sections.length
  const {time,gap}=sections[report.index]
  const label='S'+(report.index+1)
  $('#splits output').textContent=label+' / '+sections.length+'    '+time+(gap?'    '+gap:'')
  $('#alternate span').textContent='Practice '+label
}
splits.firstElementChild.onclick=()=>showSplit(-1)
splits.lastElementChild.onclick=()=>showSplit(1)
function pauseHelp(){
  if(usingPad)return 'RT  Throttle   /   LT  Brake   /   Left stick  Steer   /   '+(race.practice?'X  Retry':'Y  Restart')
  if(matchMedia('(any-pointer:coarse)').matches)return 'Slide between the arrows to fine-tune your line.'
  return 'W  Throttle   /   S  Brake   /   A D  Steer   /   Q E  Fine steer   /   '+(race.practice?'B  Retry':'R  Restart')
}
function shortcuts(){
  $('#practice kbd').textContent=usingPad?'X':'M'
  $('#race-menu kbd').textContent=usingPad?'Y':'R'
  $('#watch kbd').textContent=usingPad?'LB':'V'
  $('#battle kbd').textContent=usingPad?'RB':'C'
  $('#return kbd').textContent=usingPad?'B':'Esc'
  $('#jump kbd').textContent=usingPad?'A':'Enter'
  $('#alternate kbd').textContent=race.practice?(usingPad?'Y':'R'):(usingPad?'X':'M')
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
    split.textContent=clockText(time)
    row.append(label,split)
    list.append(row)
  }
}
function changeMode(state,time=performance.now()) {
  if(state==='countdown'||state==='play'&&mode!=='countdown')remember()
  mode=state
  const restored=race===playback?.original
  const finished=mode==='end'&&(!!race.standings||!!race.practiceTime)
  coasting=finished&&!restored
  if(coasting&&bank>=STEP){remember();bank=0}
  document.body.className=state
  document.body.classList.toggle('finished',finished)
  replayBar.hidden=mode!=='play'||!playback
  if(!replayBar.hidden)jump.hidden=!playback.canSkip
  $('#intro').hidden=mode!=='ready'
  if(mode==='ready')races.update()
  $('#staging').hidden=mode!=='staging'
  if(mode==='staging')$('#staging span:last-child').textContent=race.event?'Preparing '+race.event.name:'Preparing section'
  coach.hidden=!race.practice||(mode!=='play'&&mode!=='countdown')
  if(!coach.hidden)practiceDistance()
  countdown.hidden=true
  skip.hidden=true
  $('#result').hidden=mode!=='paused'&&mode!=='end'
  if(mode!=='play'&&mode!=='countdown') {
    held.clear()
    for(const button of arrows)button.classList.remove('active')
    audioEngine.stop(coasting?.32:.038)
  }
  if(mode==='paused'||mode==='end'){
    const paused=mode==='paused'
    if(paused){
      const {from=0,to=FINISH}=race.event??{}
      $('#overview .map-caption span').textContent=(Math.max(0,race.player.s-from)/1000).toFixed(2)+' / '+distanceText(to-from)
      drawCourse($('#overview canvas'),race,race.event??practiceGates(race))
    }
    $('#event-name').textContent=race.section?sectionLabel(race.section):race.practice?'QUARTERBRIDGE':
      race.event?race.event.format+'  /  '+race.event.name:'BLIND CREST'
    $('h1').textContent=race.result||'Paused'
    $('#result p').textContent=paused?pauseHelp():feedback(race)
    showStandings(race.standings)
    const record=race.section?'section:'+race.section.from+'-'+race.section.to:race.practice?'bend':race.event?.id
    if(!playback)$('#record').textContent=finished&&!tester?personalBest(record,race.practiceTime??race.player.finish):''
    if(!paused&&!playback)report=splitReport(race,targets,!tester)
    $('#telemetry').textContent=paused?'':report?.combined??braking(race)
    if(race.standings&&!playback&&!tester)rivals.finish(race)
    $('#next').textContent=paused?'Resume':race.practice?'Retry':'Race again'
    $('#alternate span').textContent=race.practice?'Race menu':'Practice'
    splits.hidden=paused||!report
    if(!splits.hidden)showSplit()
    $('#choose').hidden=!race.practice
    $('#race-menu').hidden=!!race.practice
    $('#watch').hidden=paused||!recording
    const battle=recording?.battle
    $('#battle').hidden=paused||!battle
    if(battle)$('#battle span').textContent='Duel with #'+battle.number
    playback=undefined
    shortcuts()
  }
  dirty=true
  then=time
}
function reset(){if(mode!=='loading')setRun(standingStart(races.current),'ready')}
function signal(n){
  countdown.dataset.count=n
  count.textContent=n||'GO!'
  lamps.hidden=false
  countdown.hidden=false
  audioEngine.signal(n===0,race)
}
function launchDash(b){
  // Match the cockpit's 100 rpm steps on the 10,000 rpm launch scale.
  const hundreds=Math.round(b.rpm/100)
  const rpm=String(100*hundreds)
  if(readout.textContent!==rpm){
    readout.textContent=rpm
    revs.setAttribute('aria-valuenow',rpm)
    revBand.style.width=hundreds+'%'
  }
  throttle.style.setProperty('--gas',Math.round(b.gas*100)+'%')
}
const nextFrame=()=>new Promise(requestAnimationFrame)
async function setRun(next,state){
  previewId++
  if(state==='ready'||state==='countdown'||state==='inspect'){
    recording=playback=report=undefined
    targets=next.event?splitTargets(next.event):[]
  }
  gridOffset=mode==='ready'&&race.event===next.event?race.elapsed:0
  race=next
  bank=0
  const pending=prepareCourse(race.player.s)
  // On first load the animation loop hasn't started yet.
  if(mode==='loading')await pending
  else if(pending){
    changeMode('staging')
    dirty=false
    await pending
    if(race!==next)return
    // Upload buffers and meter the new scene behind the transition.
    dirty=true
    await nextFrame()
    await nextFrame()
    if(race!==next)return
  }
  if(state==='play')audioEngine.start()
  if(state!=='countdown')return changeMode(state)
  changeMode('countdown')
  const seconds=race.practice?2:GRID_TIME
  countdown.classList.toggle('grid',!!race.standing)
  if(race.standing){
    countdown.dataset.count=seconds
    lamps.hidden=true
    revs.hidden=!aids.instruments
    launchDash(race.player)
    countdown.hidden=false
    skip.hidden=false
    audioEngine.start()
    if(reducedMotion.matches)return skipIntro()
  }else{
    updateHUD(race)
    signal(seconds)
  }
  then=performance.now()+seconds*1000
}
function skipIntro(){
  if(mode!=='countdown'||skip.hidden)return
  then=performance.now()+LIGHTS*1000
  updateLights(then-LIGHTS*1000)
}
skip.onclick=skipIntro
function start(practice=false){
  if(mode==='ready'||mode==='end'||practice){
    audioEngine.unlock()
    const event=mode==='end'?race.event:races.current
    const grid={rivalPace:rivals.pace,seed:Math.floor(Math.random()*2**32)}
    const next=practice?practiceStart(selected):standingStart(event,grid)
    next.directLean=!aids.line
    setRun(next,'countdown')
  }else if(mode==='paused'){
    audioEngine.start()
    changeMode('play')
  }
}
function watchReplay(tail=false){
  playback=recording.play(tail)
  setRun(playback.race,'play')
}
function returnToResults(){
  setRun(playback.original,'end')
}
$('#watch').onclick=()=>watchReplay()
$('#battle').onclick=()=>watchReplay('battle')
$('#return').onclick=returnToResults
jump.onclick=()=>watchReplay(true)
function launch(){
  if(playback){
    if(mode==='play'&&playback.canSkip)watchReplay(true)
  }else if(mode==='countdown')skipIntro()
  else start(mode==='end'&&race.practice)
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
  if(race.standing){
    readControls(held,pad,input)
    bank=gridTo(race,(now-then)/1000,input.gas,remember)
    dirty=true
    audioEngine.update(race)
    if(then-now>LIGHTS*1000)return
    skip.hidden=true
  }else if(race.time<0&&then-now<1000){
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
  readControls(held,pad,input)
  while(bank>=STEP&&!race.result){
    if(bank<2*STEP)remember()
    const controls=playback?playback.drive():tester?.drive()??input
    if(!controls)return returnToResults()
    if(race.event&&!playback){
      recording??=recordRace(race)
      recording.record(controls)
    }
    step(race,controls)
    bank-=STEP
  }
  if(playback&&!jump.hidden&&!playback.canSkip)jump.hidden=true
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
  if(k!=null && (mode==='countdown'||mode==='play'||mode==='staging')){
    held.set(id,k==='left'?-1:k==='right'?1:k)
  }else held.delete(id)
}
function pause(){
  if(playback)returnToResults()
  else if(mode==='countdown'||mode==='staging')reset()
  else if(mode==='play')changeMode('paused')
}
function usePad(active){
  if(usingPad===active)return
  usingPad=active
  document.body.toggleAttribute('data-pad',active)
  shortcuts()
}
function pollController(now){
  if(padIndex<0||document.hidden||!document.hasFocus())return
  const prev=pad
  pad=readPad(navigator.getGamepads()[padIndex])
  if(!pad){
    padIndex=-1
    if(usingPad)pause()
    usePad(false)
    return
  }
  if(assists.open||sections.open){
    if(pad.start||pad.back||pad.steer||pad.vertical)usePad(true)
    return padDialog(assists.open?assists:sections,pad,prev,now)
  }
  const go=pad.start&&!prev?.start||mode!=='countdown'&&pad.gas>.15&&!(prev?.gas>.15)
  const practice=pad.practice&&!prev?.practice
  const menu=pad.pause&&!prev?.pause
  const restart=pad.reset&&!prev?.reset
  const hud=pad.hud&&!prev?.hud
  const options=pad.rb&&!prev?.rb&&(mode==='ready'||mode==='paused')
  const sectionsKey=pad.lb&&!prev?.lb&&race.practice&&(mode==='paused'||mode==='end')
  const watch=pad.lb&&!prev?.lb&&mode==='end'&&recording
  const battle=pad.rb&&!prev?.rb&&mode==='end'&&recording?.battle
  const back=pad.back&&!prev?.back&&playback
  const direction=(mode==='ready'||mode==='end'&&report)&&padDirection(pad,prev,now)
  if(go||menu||practice||restart||hud||options||sectionsKey||watch||battle||back||direction||pad.steer||pad.brake)usePad(true)
  if(hud)toggleHUD()
  if(restart)reset()
  else if(watch)watchReplay()
  else if(battle)watchReplay('battle')
  else if(back)returnToResults()
  else if(options)assists.showModal()
  else if(sectionsKey||practice&&!race.practice)chooseSection()
  else if(practice)practiceBend()
  else if(menu&&(mode==='play'||mode==='countdown'))pause()
  else if(menu||go)launch()
  else if(direction&&mode==='ready')races.navigate(direction)
  else if(direction==='left'||direction==='right')showSplit(direction==='left'?-1:1)
}
addEventListener('gamepadconnected',e=>{
  if(e.gamepad.mapping==='standard'){
    padIndex=e.gamepad.index
    pad=undefined
    usePad(true)
  }
})
addEventListener('keydown',e=>{
  if(assists.open||sections.open)return
  const go=e.code==='Enter'||e.code==='Space'
  if(go&&(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement))return
  if(e.code in keyMap||go)e.preventDefault()
  if(e.repeat)return
  // The development review already uses lowercase h for its measurements.
  if(e.code==='KeyH'&&(!tester||e.shiftKey)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    usePad(false)
    toggleHUD()
  }
  if(go||e.code in keyMap||e.code==='KeyR'||e.code==='KeyB')usePad(false)
  if(mode==='ready'&&(e.code==='ArrowLeft'||e.code==='ArrowRight'))return races.move(keyMap[e.code])
  if(mode==='end'&&report&&(e.code==='ArrowLeft'||e.code==='ArrowRight'))return showSplit(keyMap[e.code])
  if(mode==='end'&&recording&&(e.code==='KeyV'||e.code==='KeyC'&&recording.battle)&&!e.ctrlKey&&!e.metaKey){
    e.preventDefault()
    usePad(false)
    watchReplay(e.code==='KeyC'?'battle':false)
  }
  if(e.code==='KeyB')practiceBend()
  if(e.code==='KeyM'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    e.preventDefault()
    chooseSection()
  }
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
addEventListener('blur',()=>{
  if(!tester)pause()
  if(mode==='ready')audioEngine.stop()
})
addEventListener('resize',()=>{
  if(mode==='paused')drawCourse($('#overview canvas'),race,race.event??practiceGates(race))
  dirty=true
})
$('#launch').onclick=$('#next').onclick=launch
$('#practice').onclick=$('#choose').onclick=chooseSection
$('#alternate').onclick=()=>race.practice?reset():chooseSection()
$('#race-menu').onclick=reset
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
  const {scene,renderer,compile,aim,render,bike,camera,moving}=cameraRig($('#game'),maps)
  const next=async value=>{progress.value=value;await new Promise(requestAnimationFrame)}
  await next(71)
  const world=new T.Group()
  scene.add(world)
  const {update:updateCourse,prepare,shaders}=await mountainCourse(world,moving,maps,frontages,renderer)
  prepareCourse=prepare
  await next(82)
  const scatter=debris(moving)
  const animals=wildlife(moving)
  world.name='terrain'
  const machines=await motorcycles(scene,bike,maps,renderer,previous)
  await next(90)
  scene.add(shaders)
  await compile()
  scene.remove(shaders)
  function draw(frame,warmup=false){
    tester?.mark?.('pose')
    aim(frame)
    const contacts=machines(frame,camera)
    tester?.mark?.('stream')
    updateCourse(frame,contacts,warmup)
    scatter(frame,camera,warmup)
    animals(frame)
    render(frame,tester?.mark)
  }
  // First use still uploads geometry and mip chains, and compiles the
  // shadow/reflective variants. Draw representative views under the
  // loading screen. Nothing advances the player's clock or controls.
  const preview=newRace()
  const leads=preview.rivals.map(b=>b.s-preview.player.s)
  preview.time=-1 // reset the exposure history for the actual start
  // Warm the distant, intermediate and close sets before the start.
  const focal=.5*renderer.domElement.height*camera.projectionMatrix.elements[5]
  let gap=focal/50
  for(const s of [548,321,156,17,0]){
    preview.player.s=s
    for(const [i,b] of preview.rivals.entries())b.s=s+gap+leads[i]
    draw(preview,true)
    gap=s===548?focal/210:0
    await next(progress.value+1.8)
  }
  if(import.meta.env.DEV && location.search.includes('test')){
    // A review can start far from the saved grid. Give the scenery worker
    // only the requested position, just as for a practice jump or replay.
    const {review}=await import('./review.js')
    tester=await review(()=>race,({frame,timing})=>{
      updateHUD(frame,timing,frame.event?splitTargets(frame.event):[])
      return setRun(frame,'inspect')
    },changeMode,renderer)
  }else await setRun(race,'ready')
  let lastFrame=then
  const animate=now=>{
    const dt=Math.max(0,(now-lastFrame)/1000)
    lastFrame=now
    if(mode==='play')tester?.begin(dt)
    pollController(now)
    if(mode==='ready')updatePreview(dt)
    if(coasting)finishShot(now)
    if(mode==='play'||mode==='countdown')advance(now)
    if(mode==='play'){
      if(race.practice)practiceDistance()
      audioEngine.update(race)
      dirty=true
    }
    if(dirty){
      const frame=mode==='play'||mode==='countdown'||coasting?interpolate():race
      // Show the speed on the rendered dash while keeping the clock
      // and gaps on the simulation's timing history.
      if(mode==='play'||mode==='countdown')updateHUD(race,undefined,targets,frame.player.v)
      if(mode==='countdown'&&frame.standing)launchDash(frame.player)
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
