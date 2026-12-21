import {step} from './race.js'

export function review(get,reset,mode){
  const hud=document.createElement('pre')
  hud.style='position:fixed;left:3px;top:0;color:white;background:#000b;z-index:10;font:12px monospace;margin:0;padding:4px;'
  document.body.append(hud)
  let auto=true,elapsed=0,frames=0,fps=0,rate=1
  function drive(){
    if(!auto)return
    const p=get().player
    return {gas:p.s<684||p.s>918,brake:p.s>=684&&p.v>45&&p.s<846,steer:p.s>814&&p.s<940?1:0}
  }
  function seek(s){
    reset()
    auto=true
    while(!get().result&&get().player.s<s)step(get(),drive())
    mode('inspect')
  }
  const checkpoints=[0,72,365,584,610,678,748,875,1067,1450]
  addEventListener('keydown',e=>{
    if(e.key.match(/^[0-9]$/)) seek(checkpoints[Number(e.key)])
    if(e.key==='['||e.key===']')seek(Math.max(0,get().player.s+(e.key===']'?4:-4)))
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
