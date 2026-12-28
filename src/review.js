import {newRace,standingStart,gridTo,step,referenceInput} from './race.js'
import {raceTiming} from './hud.js'
import {clamp,FINISH} from './track.js'
import {events,fullCourse} from './events.js'

// Replay from a point before anyone reached the requested metre.
// This rebuilds the timing history even if a rival has since finished.
export function referenceLap(grid=false,pace,event=fullCourse,options){
  const first=grid?standingStart(event,options):newRace()
  if(grid)gridTo(first,0,1)
  const saved=[first]
  return distance=>{
    const target=clamp(distance,event.from,event.to-1)
    const start=saved.findLast(r=>r.riders.every(b=>b.s<target-1))
    const frame=structuredClone(start??saved[0])
    const timing=raceTiming(frame)
    while(!frame.result&&frame.player.s<target){
      step(frame,referenceInput(frame,pace))
      timing()
      if(frame.player.s>=event.from+saved.length*1000)saved.push(structuredClone(frame))
    }
    return {frame,timing}
  }
}

export async function review(get,restore,mode,renderer){
  const hud=document.createElement('pre')
  hud.style='position:fixed;left:3px;top:0;color:white;background:#000b;z-index:10;font:12px monospace;margin:0;padding:4px;'
  document.body.append(hud)
  const params=new URLSearchParams(location.search)
  const pace=clamp(Number(params.get('pace'))||.905,.8,1)
  const speed=clamp(Number(params.get('rate'))||1,.25,5)
  let auto=true,elapsed=0,frames=0,fps=0,rate=speed
  function drive(){
    if(!auto)return
    return referenceInput(get(),pace)
  }
  const event=events.find(e=>e.id===params.get('race'))
  const replay=referenceLap(params.has('grid')||!!event,pace,event,{
    rivalPace:Number(params.get('rivals'))||undefined,seed:Number(params.get('seed'))>>>0
  })
  let seeking
  async function seek(s){
    auto=true
    const target=replay(s)
    seeking=target
    await restore(target)
    if(seeking===target)seeking=null
  }
  await seek(Number(params.get('test'))||0)
  const jump=document.createElement('input')
  jump.type='number'
  jump.min=event?.from??0
  jump.max=event?.to??FINISH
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
    if(e.key==='r'||e.key==='w')auto=false
    if(seeking)return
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
    if(e.key==='v'&&!e.defaultPrevented)rate=rate===speed?.25:speed
    if(e.key==='.'){
      auto=true
      for(let i=0;i<3;i++)step(get(),drive())
      mode('inspect')
    }
    if(e.key==='h')hud.hidden=!hud.hidden
  })
  const seconds=Number(params.get('bench'))
  let profile
  if(seconds>0){
    profile=benchmark(renderer,seconds,()=>mode('inspect'),!params.has('cpu'),()=>Math.floor(get().player.s))
    mode('play')
  }
  return {drive,begin:dt=>profile?.begin(dt),mark:profile?.mark,get rate(){return rate},report(dt){
    const r=get(),p=r.player
    elapsed+=dt;frames++
    if(elapsed>=.55){fps=Math.round(frames/elapsed);elapsed=frames=0}
    const place=p.position===1?2:p.position-1
    const rival=r.rivals.find(b=>b.position===place)??r.rival
    const gap='#'+rival.number+' '+(rival.s-p.s).toFixed(1)+'m'
    hud.textContent=[Math.floor(p.s)+'m',Math.round(p.v*3.6)+'kph',p.x.toFixed(1)+'x',gap,fps+'fps',rate+'×',r.result].join('  ')
    profile?.end(r.result)
  }}
}

// Measure actual display intervals, including section boundaries. Sample
// GPU passes asynchronously so the profiler never waits for a fence.
function benchmark(renderer,seconds,stop,profileGpu,station){
  const panel=document.createElement('pre')
  panel.style='position:fixed;left:3px;bottom:3px;background:#080c11e6;color:white;padding:9px;font:12px monospace;pointer-events:none'
  document.body.append(panel)
  const gl=renderer.getContext(),timer=profileGpu&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const pending=[],stages=new Map(),frames=[]
  let elapsed=0,warmup=12,active,done=false,refresh=0,stalls=0,worst=0,at=0
  function mark(name){
    if(done||warmup>0||(!active&&name!=='update'))return
    const now=performance.now()
    if(active){
      const {row,start,query}=active
      if(query){
        gl.endQuery(timer.TIME_ELAPSED_EXT)
        pending.push(active)
      }
      const cost=now-start
      row.cpu+=cost
      if(cost>row.peak){
        row.peak=cost
        row.at=station()
      }
      row.samples++
      row.calls+=renderer.info.render.calls
      row.tris+=renderer.info.render.triangles
      active=null
    }
    if(!name)return
    renderer.info.reset()
    if(!stages.has(name))stages.set(name,{cpu:0,calls:0,tris:0,gpu:0,count:0,peak:0,samples:0})
    const row=stages.get(name)
    const query=timer&&(row.samples<frames.length/2||frames.length%7===1)&&pending.length<48&&gl.createQuery()
    if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
    active={row,start:now,query}
  }
  function begin(dt){
    if(done||warmup>0)return
    const poll=pending.length&&frames.length%7===0
    const disjoint=poll&&gl.getParameter(timer.GPU_DISJOINT_EXT)
    while(poll&&pending.length&&(disjoint||gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE))){
      const {row,query}=pending.shift()
      if(!disjoint){
        row.gpu+=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
        row.count++
      }
      gl.deleteQuery(query)
    }
    elapsed+=dt
    frames.push(dt*1000)
    // This interval belongs to the frame just presented. Record its
    // location before advancing the physics or seeking to the next one.
    if(dt>.05)stalls++
    if(dt>worst){worst=dt;at=station()}
    renderer.info.autoReset=false
    mark('update')
  }
  function end(result){
    if(done)return
    if(warmup>0){warmup--;return}
    if(!active)return
    mark()
    renderer.info.autoReset=true
    if(elapsed<refresh&&elapsed<seconds&&!result)return
    refresh=elapsed+Math.max(.75,elapsed/55)
    const n=frames.length,sorted=frames.slice().sort((a,b)=>a-b)
    const percentile=p=>sorted[Math.ceil(p*n)-1].toFixed(1)
    const lines=[
      gl.drawingBufferWidth+'×'+gl.drawingBufferHeight+'   '+n+' frames   '+(n/elapsed).toFixed(1)+' FPS',
      'ms  p50 '+percentile(.5)+'  p95 '+percentile(.95)+'  p99 '+percentile(.99)+'  max '+percentile(1),
      'max at '+at+' m   >50 ms '+stalls+'   geometries '+renderer.info.memory.geometries,
      'per pass        calls   kTris     CPU     GPU CPU max    runs  peak m'
    ]
    for(const [key,r] of stages){
      const values=[Math.round(r.calls/r.samples),Math.round(r.tris/r.samples/1000),(r.cpu/r.samples).toFixed(2),
        r.count?(r.gpu/r.count).toFixed(2):'—',r.peak.toFixed(1),r.samples,r.at??'—']
      lines.push(key.padEnd(13)+values.map(v=>String(v).padStart(8)).join(''))
    }
    panel.textContent=lines.join('\n')
    if(elapsed>=seconds||result){
      done=true
      for(const {query} of pending)gl.deleteQuery(query)
      if(!result)stop()
    }
  }
  return {begin,mark,end}
}
