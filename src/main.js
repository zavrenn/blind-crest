import * as T from 'three'
import {cameraRig, textures} from './render.js'
import {lightCourse} from './daylight.js'
import {newRace, step, STEP} from './race.js'
import {landscape} from './landscape.js'
import {village} from './village.js'
import {vegetation} from './vegetation.js'
import {motorcycles} from './bikes.js'
import {audio} from './sound.js'

const $=s=>document.querySelector(s)
const input={gas:0,brake:0,steer:0}
const held=new Set()
let race=newRace(),mode='loading',dirty=true,then=0,bank=0
// Present a pose between the last two 180 Hz physics ticks. A high-refresh
// display can otherwise alternate between one and two steps of travel.
const previous=newRace(), pose=newRace()
function remember(){
  Object.assign(previous.player,race.player)
  Object.assign(previous.rival,race.rival)
  for(const k of ['head','headV','buffet','reach','lift','following','look','bump','shock','time'])previous[k]=race[k]
}
function interpolate(){
  const t=bank/STEP
  for(const k of ['head','headV','buffet','reach','lift','following','look','bump','shock','time'])pose[k]=previous[k]+t*(race[k]-previous[k])
  for(const name of ['player','rival']){
    const a=previous[name],b=race[name],out=pose[name]
    for(const k in b)out[k]=a[k]+t*(b[k]-a[k])
    out.gear=b.gear
  }
  return pose
}
const frontages=[]
const audioEngine=audio(frontages)
const progress=$('progress')
const countdown=$('#countdown')
const count=$('#count')
const keyMap={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'}
let tester
function changeMode(state,time=performance.now()) {
  if(state==='play')remember()
  mode=state
  document.body.className=state
  $('#intro').hidden=mode!=='ready'
  countdown.hidden=true
  $('#result').hidden=mode!=='paused'&&mode!=='end'
  if(mode!=='play'&&mode!=='countdown') {
    held.clear()
    for(const button of document.querySelectorAll('#touch button'))button.classList.remove('active')
    audioEngine.stop()
  }
  if(mode==='paused'||mode==='end'){
    const p=race.player
    const advice=race.result==='Contact'?'Leave a bike’s width before pulling alongside.':
      p.s>810&&p.s<920&&p.x>0?'Turn in later, just before the first chevron.':
      p.s>760&&p.s<990&&p.x<0?'Brake before the 100 board. Hold right through the bend.':
      'Keep both wheels on the road.'
    $('h1').textContent=race.result||'Paused'
    $('#result p').textContent=mode==='paused'?'W  Throttle     /     S  Brake     /     A D  Steer     /     R  Restart':
      p.finish?p.finish.toFixed(3)+' s    /    '+Math.abs(race.gap).toFixed(3)+' s '+(race.gap>=0?'ahead of':'behind')+' No. 27':
      Math.floor(p.s)+' m    /    '+advice
    $('#next').textContent=mode==='paused'?'Resume':'Race again'
  }
  dirty=true
  then=time
}
function reset(){
  if(mode==='loading')return
  race=newRace();bank=0
  changeMode('ready')
}
function signal(n){
  countdown.dataset.count=n
  count.textContent=n||'GO!'
  countdown.hidden=false
  audioEngine.signal(n===0)
}
function start(){
  if(mode==='end')reset()
  if(mode==='ready'){
    changeMode('countdown')
    signal(3)
    then=performance.now()+3000
  }else if(mode==='paused'){
    audioEngine.start()
    changeMode('play')
  }
}
// During the countdown, then is the time of the green light. Use that
// instant as the origin for physics on both input and display frames.
function updateLights(now){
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
  bank+=Math.min((now-then)/1000,.25)
  then=now
  input.gas=+held.has('gas');input.brake=+held.has('brake')
  input.steer=+held.has('right')-held.has('left')
  while(bank>=STEP&&!race.result){
    if(bank<2*STEP)remember()
    step(race,tester?.drive()??input)
    bank-=STEP
  }
  if(race.result)changeMode('end')
}
function key(k,down,time){
  if(!k)return
  if(down && k==='gas' && (mode==='ready'||mode==='paused')){
    start()
    if(mode==='play')then=time
  }else advance(time)
  if(down && (mode==='countdown'||mode==='play'))held.add(k)
  else if(!down)held.delete(k)
}
function pause(){
  if(mode==='countdown')reset()
  else if(mode==='play')changeMode('paused')
}
addEventListener('keydown',e=>{
  const launch=e.code==='Enter'||e.code==='Space'
  if(e.code in keyMap || launch)e.preventDefault()
  if(e.repeat)return
  if(e.code==='KeyR'){
    const throttle=held.has('gas')
    reset()
    if(throttle)key('gas',true,e.timeStamp)
  }
  if(e.code==='Escape'||e.code==='KeyP'){
    if(mode==='paused')start()
    else pause()
  }
  if(launch)start()
  if(e.code in keyMap)key(keyMap[e.code],true,e.timeStamp)
})
addEventListener('keyup',e=>key(keyMap[e.code],false,e.timeStamp))
addEventListener('blur',()=>{if(!tester)pause()})
addEventListener('resize',()=>dirty=true)
$('#launch').onclick=$('#next').onclick=start
for(const b of document.querySelectorAll('#touch button')){
  b.onpointerdown=e=>{
    b.setPointerCapture(e.pointerId)
    b.classList.add('active'); key(b.dataset.control,true,e.timeStamp)
  }
  b.onlostpointercapture=e=>{b.classList.remove('active');key(b.dataset.control,false,e.timeStamp)}
}
T.DefaultLoadingManager.onProgress=(_,done,total)=>progress.value=67*done/total
async function main(){
  const maps=await textures()
  const {scene,renderer,render,bike,camera}=cameraRig($('#game'),maps)
  const next=async value=>{progress.value=value;await new Promise(requestAnimationFrame)}
  await next(71)
  const world=new T.Group()
  scene.add(world)
  const sea=landscape(world,maps)
  const observe=village(world,maps,frontages)
  await next(82)
  vegetation(world,maps)
  world.name='terrain'
  const machines=await motorcycles(scene,bike,maps,renderer,race)
  await next(90)
  lightCourse(renderer,scene,world,maps.sky)
  await renderer.compileAsync(scene,camera)
  changeMode('ready')
  if(import.meta.env.DEV && location.search.includes('test')){
    tester=(await import('./review.js')).review(()=>race,reset,changeMode)
  }
  let lastFrame=then
  const animate=now=>{
    const dt=Math.max(0,(now-lastFrame)/1000)
    lastFrame=now
    if(mode==='play'||mode==='countdown')advance(now)
    if(mode==='play'){
      audioEngine.update(race)
      dirty=true
    }
    if(dirty){
      const frame=mode==='play'?interpolate():race
      const contacts=machines(frame)
      sea(frame,contacts)
      observe(frame)
      render(frame)
      tester?.report(dt)
      dirty=false
      $('#load').hidden=true
    }
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
}
main().catch(e=>{$('#load small').textContent=e.message;console.error(e)})
