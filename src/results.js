import {boards,CREST,BEND_EXIT,TURN_IN} from './track.js'
import {clockText,speedText} from './hud.js'

const session=new Map()
const bestKey=kind=>'blind-crest:mountain:best:'+kind

// Read once on the grid. A replay compares with the same targets as
// the original ride, even if the finish just set new records.
export function splitTargets(event){
  const key=bestKey(event.id+':splits')
  let times=session.get(key)
  try{
    const stored=JSON.parse(localStorage.getItem(key))
    if(Array.isArray(stored)&&stored.length===event.marks.length&&
      stored.every(t=>Number.isSafeInteger(t)&&t>0))times=stored.map((t,i)=>Math.min(t,times?.[i]??Infinity))
  }catch{}
  return times??[]
}

export function splitReport(race,targets,save=true){
  const {event,splits}=race
  if(!race.standings||!splits?.length||splits.length!==event.marks.length)return
  let index=0,loss=-Infinity
  const sections=splits.map(({ms},i)=>{
    const delta=targets.length?ms-targets[i]:0
    if(delta>loss){index=i;loss=delta}
    const gap=targets.length?(delta>0?'+':'')+(delta/1000).toFixed(3)+' s':''
    return {from:event.marks[i-1]??event.from,to:event.marks[i],time:clockText(ms/1000),gap}
  })
  const best=splits.map(({ms},i)=>Math.min(ms,targets[i]??Infinity))
  if(save){
    const key=bestKey(event.id+':splits')
    session.set(key,best)
    try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  }
  const combined=best.reduce((sum,t)=>sum+t,0)
  return {sections,index,combined:targets.length?'Best combined '+clockText(combined/1000):''}
}

// Compare at the same precision as the timing display. Keep a session
// best even if the browser blocks storage for this page.
export function bestMillis(kind){
  const key=bestKey(kind)
  let best=session.get(key)??Infinity
  try{
    const stored=Number(localStorage.getItem(key))
    if(Number.isSafeInteger(stored)&&stored>0)best=Math.min(best,stored)
  }catch{}
  return best
}

export function personalBest(kind,seconds){
  const key=bestKey(kind)
  const time=Math.round(seconds*1000)
  const best=bestMillis(kind)
  if(time<best){
    session.set(key,time)
    try{localStorage.setItem(key,String(time))}catch{}
    return Number.isFinite(best)?'New best   /   '+((best-time)/1000).toFixed(3)+' s faster':'First time recorded'
  }
  const gap=time===best?'Matched best':'+'+((time-best)/1000).toFixed(3)+' s'
  return 'Best '+(best>=60000?clockText(best/1000):(best/1000).toFixed(3)+' s')+'   /   '+gap
}

export function feedback(r){
  const p=r.player
  if(r.practiceTime&&r.section)return clockText(r.practiceTime)+'   /   '+((r.section.to-r.section.from)/1000).toFixed(3)+' km'
  if(r.practiceTime)return r.practiceTime.toFixed(3)+' s through Quarterbridge'
  if(r.standings){
    const split=Math.abs(r.gap).toFixed(3)
    return clockText(p.finish)+'   /   '+split+' s '+(p.position===1?'ahead of':'behind')+' No. '+r.gapTo
  }
  if(r.section){
    const distance=Math.max(0,Math.floor(p.s-r.section.from))+' m into the section   /   '
    if(r.result==='Contact')return distance+'Leave a bike’s width before pulling alongside.'
    if(r.lastEntry&&p.s<=r.lastEntry.corner.exit){
      const {corner,speed}=r.lastEntry
      const side=corner.side>0?'right':'left'
      if(speed>corner.entry+2)return distance+'Brake earlier for the '+side+'.'
      if(p.x*corner.side>0)return distance+'Leave more room at the inside edge.'
      if(p.s<corner.apex)return distance+'Hold the '+side+' a little longer.'
    }
    return distance+'Leave more room on the '+(p.x>0?'right.':'left.')
  }
  const bend=p.s>CREST&&p.s<=BEND_EXIT+1
  const advice=r.result==='Contact'?'Leave a bike’s width before pulling alongside.':
    bend&&p.s>boards[1]&&(!r.brakeAt||r.brakeAt>=boards[1])?'Brake between the 300 and 250 boards.':
    bend&&p.s>TURN_IN&&p.x>0?'Turn later and let the bike run wide on exit.':
    bend&&r.entrySpeed>31?'Slow down before turning right at Quarterbridge.':
    bend&&p.s>TURN_IN?'Hold right through Quarterbridge.':'Keep both wheels on the road.'
  return Math.floor(p.s-(r.event?.from??0))+' m   /   '+advice
}

export function braking(r){
  if(r.section){
    const entry=r.practiceTime?r.tightest:r.lastEntry
    if(entry&&(r.practiceTime||r.player.s<=entry.corner.exit)){
      const {corner,speed}=entry
      const turn=(corner.side>0?'Right':'Left')+' at '+(corner.turn/1000).toFixed(3)+' km'
      return turn+'   /   Entry '+Math.round(speed*3.6)+' km/h   /   Target '+speedText(corner)+' km/h'
    }
    if(!r.practiceTime)return ''
    return 'Start '+Math.round(r.gateSpeed*3.6)+' km/h   /   Finish '+Math.round(r.exitSpeed*3.6)+' km/h'
  }
  if(r.player.s>BEND_EXIT+1)return ''
  const details=[]
  if(r.brakeAt){
    const d=Math.round(boards[0]-r.brakeAt)
    details.push(d===0?'Braked at the 300 board':'Braked '+Math.abs(d)+' m '+(d>0?'before':'after')+' the 300 board')
  }else if(r.entrySpeed)details.push('No braking after the crest')
  if(r.entrySpeed)details.push(Math.round(r.entrySpeed*3.6)+' km/h at turn-in')
  return details.join('   /   ')
}
