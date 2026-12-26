import {pace,lineBend} from './line.js'
import {LENGTH,grade,width} from './survey.js'
import {clamp,smooth} from '../math.js'

// Integrate the signed bend of the rideable line, in radians per metre.
// A crest or an undulation in the survey needn't be a steering instruction.
function bend(s){
  return (lineBend(s-6)+2*lineBend(s)+lineBend(s+6))*.25
}
function readCorners(){
  const list=[]
  let start=0,side=0,angle=0,peak=0,apex=0
  for(let s=0;s<=LENGTH;s+=2){
    const k=bend(s)
    const sign=s===LENGTH||Math.abs(k)<.00115?0:Math.sign(k)
    if(sign!==side){
      if(peak>.00245&&angle>.19){
        let turn=start
        while(turn<apex&&side*bend(turn)<Math.max(.002,peak*.11))turn+=2
        // A rider continues slowing as the machine tips in. Rate the
        // entry after the initial roll, independently of the apex speed.
        const entry=pace(Math.min(apex,turn+.3*pace(turn)))*.89
        list.push({turn,apex,exit:s,side,angle,entry,minimum:Math.min(entry,pace(apex)*.92)})
      }
      start=s
      angle=peak=0
      side=sign
    }
    if(!side)continue
    angle+=2*Math.abs(k)
    if(Math.abs(k)>peak){apex=s;peak=Math.abs(k)}
  }
  return list
}
export const corners=readCorners()

export function cornerIndex(s){
  let i=0,high=corners.length
  while(i<high){
    const mid=(i+high)>>1
    if(corners[mid].exit<s)i=mid+1
    else high=mid
  }
  return i
}

// Look past a shallow bend if the next one already demands braking.
// Include approach grade, control response and the grip spent on lean.
export function guidance(p){
  const {s,v}=p,i=cornerIndex(s)
  let corner=corners[i],brakeFor,margin=Infinity
  for(let j=i;j<corners.length;j++){
    const c=corners[j]
    if(c.turn>s+600)break
    if(s>c.apex)continue
    const slope=(grade(s)+grade((s+c.apex)*.5)+grade(c.apex))/3
    const decel=11.65+9.81*slope-2.1*smooth(.47,1,Math.abs(p.lean))
    for(const target of [c.turn,c.apex]){
      const limit=target===c.turn?c.entry:c.minimum
      if(target<s||v<limit+1.2||s>c.turn&&v<limit*1.3)continue
      const room=target-s-(v*v-limit*limit)/(2*decel)-v*.32
      if(room<margin){brakeFor=c;margin=room}
    }
  }
  const brake=brakeFor&&margin<=v*.14*p.brake&&!p.air
  const turning=corner&&s>=corner.turn-v*.32&&s<corner.apex
  if(brakeFor&&margin<v*.9&&!turning)corner=brakeFor
  const distance=corner?corner.turn-s:Infinity
  const preview=distance<Math.max(185,v*7.3)&&corner
  const opening=corner&&s>=corner.apex&&s<corner.exit&&pace(s+v*.4)>pace(s)
  const accelerate=opening&&!p.air&&!brake&&margin>v*.8&&p.brake<.2&&
    Math.abs(p.lean)<1&&p.scrub<.45&&v<pace(s+v*.35)*.97&&p.gas<.85&&
    Math.abs(p.x+.55*p.vx)<width(s+.55*v)-.65
  const turn=turning&&v>2&&!p.air
  return {preview,distance,brake:!!brake,turn:turn?corner.side:0,accelerate:!!accelerate,
    prepare:!brake&&!!brakeFor&&s<brakeFor.turn&&margin<v*1.2&&margin>0&&v>8&&p.brake<.15&&!p.air,
    pressure:brake?clamp(.28-margin/Math.max(5,v*.65)):0}
}
