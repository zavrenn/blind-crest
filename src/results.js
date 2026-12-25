import {boards,CREST,BEND_EXIT,TURN_IN} from './track.js'
import {clockText} from './hud.js'

const session=new Map()

// Compare at the same precision as the timing display. Keep a session
// best even if the browser blocks storage for this page.
export function personalBest(kind,seconds){
  const key='blind-crest:mountain:best:'+kind
  const time=Math.round(seconds*1000)
  let best=session.get(key)??Infinity
  try{
    const stored=Number(localStorage.getItem(key))
    if(Number.isSafeInteger(stored)&&stored>0)best=Math.min(best,stored)
  }catch{}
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
  const bend=p.s>CREST&&p.s<=BEND_EXIT+1
  const advice=r.result==='Contact'?'Leave a bike’s width before pulling alongside.':
    bend&&p.s>boards[1]&&(!r.brakeAt||r.brakeAt>=boards[1])?'Brake between the 300 and 250 boards.':
    bend&&p.s>TURN_IN&&p.x>0?'Turn later and let the bike run wide on exit.':
    bend&&r.entrySpeed>31?'Slow down before turning right at Quarterbridge.':
    bend&&p.s>TURN_IN?'Hold right through Quarterbridge.':'Keep both wheels on the road.'
  return Math.floor(p.s)+' m   /   '+advice
}

export function braking(r){
  if(r.player.s>BEND_EXIT+1)return ''
  const details=[]
  if(r.brakeAt){
    const d=Math.round(boards[0]-r.brakeAt)
    details.push(d===0?'Braked at the 300 board':'Braked '+Math.abs(d)+' m '+(d>0?'before':'after')+' the 300 board')
  }else if(r.entrySpeed)details.push('No braking after the crest')
  if(r.entrySpeed)details.push(Math.round(r.entrySpeed*3.6)+' km/h at turn-in')
  return details.join('   /   ')
}
