import {newRace,step,referenceInput} from './race.js'
import {raceTiming} from './hud.js'
import {clamp,FINISH} from './track.js'

// Replay from a point before anyone reached the requested metre.
// This rebuilds the timing history even if a rival has since finished.
export function referenceLap(){
  const saved=[newRace()]
  return distance=>{
    const target=clamp(distance,0,FINISH-1)
    const start=saved.findLast(r=>r.riders.every(b=>b.s<target-1))
    const frame=structuredClone(start??saved[0])
    const timing=raceTiming(frame)
    while(!frame.result&&frame.player.s<target){
      step(frame,referenceInput(frame))
      timing()
      if(frame.player.s>=saved.length*1000)saved.push(structuredClone(frame))
    }
    return {frame,timing}
  }
}

export function review(get,restore,mode){
  const hud=document.createElement('pre')
  hud.style='position:fixed;left:3px;top:0;color:white;background:#000b;z-index:10;font:12px monospace;margin:0;padding:4px;'
  document.body.append(hud)
  let auto=true,elapsed=0,frames=0,fps=0,rate=1
  function drive(){
    if(!auto)return
    return referenceInput(get())
  }
  const replay=referenceLap()
  function seek(s){
    auto=true
    restore(replay(s))
    mode('inspect')
  }
  const jump=document.createElement('input')
  jump.type='number'
  jump.min=0
  jump.max=FINISH
  jump.setAttribute('aria-label','Distance in metres')
  jump.style='position:fixed;top:30px;left:3px;z-index:10;width:10ch;font:16px monospace;padding:4px'
  jump.hidden=true
  document.body.append(jump)
  jump.onblur=()=>jump.hidden=true
  jump.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Enter'&&Number.isFinite(jump.valueAsNumber))seek(jump.valueAsNumber)
    if(e.key==='Enter'||e.key==='Escape')jump.blur()
  }
  const checkpoints=[0,95,410,530,855,1110,1254,2075,2770,2865]
  addEventListener('keydown',e=>{
    if(e.key.match(/^[0-9]$/)) seek(checkpoints[Number(e.key)])
    if(e.key==='['||e.key===']')seek(Math.max(0,get().player.s+(e.key===']'?4:-4)))
    if(e.key==='j'){
      e.preventDefault()
      mode('inspect')
      jump.value=Math.floor(get().player.s)
      jump.hidden=false
      jump.focus()
      jump.select()
    }
    if(e.key==='g'){auto=true;mode('play')}
    if(e.key==='f')mode('inspect')
    if(e.key==='v')rate=rate===1?.25:1
    if(e.key==='.'){
      auto=true
      for(let i=0;i<3;i++)step(get(),drive())
      mode('inspect')
    }
    if(e.key==='h')hud.hidden=!hud.hidden
    if(e.key==='r'||e.key==='w')auto=false
  })
  seek(Number(new URLSearchParams(location.search).get('test'))||0)
  return {drive,get rate(){return rate},report(dt){
    const r=get(),p=r.player
    elapsed+=dt;frames++
    if(elapsed>=.55){fps=Math.round(frames/elapsed);elapsed=frames=0}
    hud.textContent=[Math.floor(p.s)+'m',Math.round(p.v*3.6)+'kph',p.x.toFixed(1)+'x',(r.rival.s-p.s).toFixed(1)+'gap',fps+'fps',rate+'×',r.result].join('  ')
  }}
}
