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
export function guidance(p,previous,finish=LENGTH){
  const {s,v}=p,i=cornerIndex(s)
  const current=corners[i]?.turn<finish?corners[i]:undefined
  const driving=previous?.accelerate
  const response=.32,notice=.2
  // Allow time to roll on the throttle and release it before braking
  // again. A new cue also needs time to be read before acting on it.
  const driveTime=1.35+(driving?0:notice)
  const pull=Math.min(10.7,521/Math.max(1,v))-.001*v*v-9.81*grade(s)
  const exitSpeed=v+driveTime*Math.max(0,pull)
  const travel=.5*(v+exitSpeed)*driveTime
  const gain=Math.max(0,p.accel??0)*response
  // Leave time to come off the lever as the bike reaches the target.
  const release=1.2+.14*p.brake*Math.max(0,-(p.accel??0))
  let brakeFor,margin=Infinity,closing=v,pressure=0,roomToDrive=true
  for(let j=i;j<corners.length;j++){
    const c=corners[j]
    if(c.turn>=finish||c.turn>s+600)break
    if(s>c.apex)continue
    const advisory=s<c.turn?c.entry:c.minimum
    for(const target of [c.turn,c.apex]){
      if(target<s||target>=finish)continue
      const limit=target===c.turn?c.entry:c.minimum
      const slope=(grade(s)+grade((s+target)*.5)+grade(target))/3
      const decel=11.65+9.81*slope-2.1*smooth(.47,1,Math.abs(p.lean))
      if(s>=current.apex&&c!==current&&exitSpeed>limit&&
          target-s<travel+response*exitSpeed+(exitSpeed*exitSpeed-limit*limit)/(2*decel))roomToDrive=false
      // The apex can be much slower than the entry. A rider already
      // following the speed profile shouldn't get a second brake call
      // halfway through rolling the bike onto its side.
      if(v<advisory+release||s>=c.turn&&v<Math.max(c.minimum*1.3,pace(s)))continue
      // A small speed gain at turn-in can cross the advisory limit in
      // the last few metres. Keep existing calls and real overspeed
      // warnings immediate, even when there is no time for a new cue.
      if(!previous?.brake&&c.turn-s<v*.45&&v<pace(s))continue
      // Account for the speed gained before the rider rolls off. Once
      // braking, the bar shows the fraction of available deceleration
      // needed from here, easing as the rider gets back on target.
      const stopping=(v*v-limit*limit)/(2*decel)
      const room=target-s-stopping-v*response-gain*(v/decel+.5*response)
      if(room<margin){
        brakeFor=c
        margin=room
        pressure=clamp(stopping/Math.max(.1,target-s))
        // While accelerating, the brake point moves towards the rider.
        closing=v+Math.max(0,p.accel??0)*(response+v/decel)
      }
    }
  }
  const brake=brakeFor&&margin<=v*(previous?.brake ? .15 : .14*p.brake)&&!p.air
  // Read linked bends as a pair. Hand off at the first apex so the
  // rider has time to change direction while still on the exit line.
  const next=corners[i+1]?.turn<finish?corners[i+1]:undefined
  const reach=Math.max(185,v*7.3)
  const handoff=next&&s>=current.apex&&(next.turn-s<reach||previous?.preview===next)
  const corner=handoff?next:current
  const following=corners[i+(handoff?2:1)]
  // Allow for rolling through upright on a change of direction. Once
  // committed to a long sweeper the apex preview can carry the line.
  const lead=corner&&.38+.19*clamp(-corner.side*p.lean)
  const turning=corner&&s>=corner.turn-v*lead&&s<corner.apex&&s<corner.turn+Math.max(36,1.15*corner.entry)
  const distance=corner?corner.turn-s:Infinity
  const preview=!!corner&&(distance<reach||previous?.preview===corner)&&
    s<corner.apex&&(s<corner.turn||corner.apex<finish)&&corner
  // A warning for a following bend should not displace the turn-in
  // cue. An urgent brake call still takes effect immediately.
  const readable=previous?.prepare||distance>v*(response+notice)&&margin>closing*notice
  const warningRange=previous?.prepare?v*1.45:v+.2*closing
  const prepare=readable&&!brake&&!!brakeFor&&s<brakeFor.turn&&!turning&&margin<warningRange&&margin>0&&v>8&&p.brake<.15&&!p.air
  const linked=preview&&following&&following.turn<finish&&following.turn-corner.apex<following.entry*2.4&&
    distance<Math.max(65,corner.entry*3.4)&&following
  const opening=current&&s>=current.apex&&s<current.exit&&pace(s+v*.4)>pace(s)
  // Once the rider has opened the throttle, small adjustments on
  // corner exit shouldn't retrigger the same instruction.
  const accelerate=opening&&roomToDrive&&!turning&&!p.air&&!brake&&!prepare&&p.brake<.2&&
    Math.abs(p.lean)<1&&p.scrub<.45&&v<pace(s+v*.35)*.97&&p.gas<(driving?.96:.54)&&
    Math.abs(p.x+.55*p.vx)<width(s+.55*v)-.65
  const turn=turning&&s<finish&&v>2&&!p.air
  return {preview,linked,distance,prepare,brake:!!brake,turn:turn?corner.side:0,accelerate:!!accelerate,
    pressure:brake?pressure:0}
}

// During a flying start the approach rider is already on the controls.
// Show which inputs to carry through the gate, even when that rider has
// brought the speed in line with the upcoming corner.
export function gateGuidance(p,finish){
  const g=guidance(p,undefined,finish)
  if(!p.air&&p.brake>.2&&g.preview){
    g.brake=true
    g.pressure=Math.max(g.pressure,p.brake)
    g.prepare=g.accelerate=false
  }else if(!p.air&&p.gas>.8&&Math.abs(p.lean)<.6&&!g.brake&&!g.prepare&&!g.turn){
    g.accelerate=true
  }
  return g
}
