import {FINISH,clamp,curvature} from './track.js'
import {drawMini} from './course-map.js'
import {practiceGates} from './practice.js'
import {gateGuidance,guidance} from './course/guidance.js'

const arrows=[
  'M14 41V29Q14 23 19 18L32 6 M19 6H32V19',
  'M10 41V27Q10 15 22 15H39 M30 6L39 15L30 24',
  'M10 41V20Q10 8 21 8Q27 8 31 14L39 26 M26 23L39 26L41 13',
  'M10 41V19A13 13 0 0 1 36 19V35 M27 26L36 35L45 26'
]
function direction(corner,svg){
  const type=corner.angle>2.65?3:corner.angle>1.74?2:corner.angle>.75?1:0
  svg.firstElementChild.setAttribute('d',arrows[type])
  svg.style.setProperty('--side',corner.side)
  const shape=type===3?'Hairpin ':type===2?'Tight ':type===0&&corner.entry>=40?'Fast ':''
  return shape+(corner.side<0?'left':'right')
}
export const speedText=(corner,apex=false)=>String(5*Math.round((apex?corner.minimum:corner.entry)*3.6/5))

// The approach and the bend can have very different speed targets.
// Keep the distance and the recommendation on the same point of the line.
export function cornerTarget(corner,s){
  if(s>=corner.apex)return {distance:'Exit'}
  const apex=s>=corner.turn
  const metres=(apex?corner.apex:corner.turn)-s
  // Slow the count at speed. Keep the last five metres visible until
  // the rider actually crosses the target.
  const distance=metres>100?10*Math.round(metres/10):5*Math.ceil(metres/5)
  return {apex,distance:distance+' m',speed:speedText(corner,apex)}
}

export function assistSettings(dialog){
  const values={}
  for(const box of dialog.querySelectorAll('input')){
    const key='blind-crest:assist:'+box.name
    let show=true
    try{show=localStorage.getItem(key)!=='off'}catch{}
    values[box.name]=box.checked=show
    box.onchange=()=>{
      values[box.name]=box.checked
      try{localStorage.setItem(key,box.checked?'on':'off')}catch{}
    }
  }
  return values
}

// Compare progress along the course. An inside rider covers the same
// stations faster, and steering across the road costs forward speed.
function forward(b){
  return Math.sqrt(Math.max(0,b.v*b.v-b.vx*b.vx))/Math.max(.25,1-curvature(b.s)*b.x)
}

// Time each rider past the same metre marks. Interpolate between marks so
// braking, a stationary player or a change of leader can't distort the gap.
export function raceTiming(race){
  const marks=new Map(race.riders.map(b=>[b,{s:b.s,at:new Float32Array(FINISH+1).fill(NaN)}]))
  let last=race.time
  return ()=>{
    const {time,player:p}=race
    const leading=p.position===1
    let next,left=false,right=false,closingLeft=false,closingRight=false
    for(const b of race.riders){
      const record=marks.get(b)
      const from=record.s
      for(let m=Math.max(0,Math.floor(from)+1);m<=b.s&&m<=FINISH;m++){
        record.at[m]=last+(time-last)*(m-from)/(b.s-from)
      }
      record.s=b.s
      if(b===p)continue
      // Use the official order even after riders have crossed the finish.
      if(leading){
        if(!next||b.position<next.position)next=b
      }else if(b.position<p.position&&(!next||b.position>next.position))next=b
      const dx=b.x-p.x,behind=p.s-b.s
      if(Math.abs(behind)<2.05&&Math.abs(dx)>.3){
        if(dx<0)left=true
        else right=true
      }else if(behind>=2.05&&behind<24&&Math.abs(dx)>.58){
        // Project the gap over the next .6 s, stopping the prediction
        // if braking brings the bikes back to matching speeds.
        const speed=forward(b)-forward(p),accel=b.accel-p.accel
        const horizon=accel<0?Math.min(.6,Math.max(0,-speed/accel)):.6
        const closing=speed+.5*accel*horizon
        if(closing<=2||behind>=2.05+horizon*closing)continue
        const until=Math.min(.25,(behind-2.05)/closing)
        if(Math.sign(dx)*(dx+until*(b.vx-p.vx))>.58){
          if(dx<0)closingLeft=true
          else closingRight=true
        }
      }
    }
    last=time
    const front=leading?p:next,back=leading?next:p
    const {at}=marks.get(front)
    const m=Math.floor(back.s)
    // On the grid no rider has passed the other bike's position yet.
    // Keep the interval in metres until the first shared timing mark.
    const metres=!Number.isFinite(at[m])
    let gap=front.s-back.s
    if(gap>0&&!metres){
      const end=front.s>=m+1?at[m+1]:time
      const fraction=(back.s-m)/Math.min(1,front.s-m)
      gap=time-at[m]-(end-at[m])*fraction
    }
    return {number:next.number,leading,gap:Math.max(0,gap),metres,left,right,closingLeft,closingRight}
  }
}

export function clockText(seconds){
  const ms=Math.max(0,Math.round(seconds*1000))
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}

export function distanceText(metres){
  return (metres/1000).toFixed(metres%10?3:2)+' km'
}

export function createHUD(root,assist){
  const find=selector=>root.querySelector(selector)
  const position=find('.position'),place=find('.place'),total=find('.total')
  const target=find('.target'),gap=find('.interval'),unit=find('.unit')
  const clock=find('.seconds'),fraction=find('.fraction')
  const exchange=find('.exchange'),splitTime=find('.split-time')
  const finish=find('.finish')
  const left=find('.left'),right=find('.right')
  const mini=find('.mini'),map=find('canvas'),preview=find('.preview')
  const icon=find('.direction'),sign=find('.direction svg'),bend=find('.bend')
  const linked=find('.linked'),thenSign=find('.linked svg'),thenSpeed=find('.linked b')
  const name=find('.bend b'),distance=find('.bend span'),entry=find('.entry')
  const stage=find('.entry span'),targetSpeed=find('.entry b')
  const slow=find('.slow'),tip=find('.tip'),drive=find('.drive')
  const instruments=find('.instruments'),speed=find('.speed'),gear=find('.gear'),progress=find('.progress')
  let current,sample,lastCorner,turnName,lastLink,mapWidth,markers,previous
  // The map follows the viewport. Measuring it after changing the race
  // clock would force a synchronous layout on every display frame.
  new ResizeObserver(([entry])=>{
    if(entry.contentRect.width)mapWidth=entry.contentRect.width
  }).observe(map)
  function text(node,value){
    if(node.textContent!==value)node.textContent=value
  }
  function proximity(node,side,alongside,closing){
    const state=alongside?'alongside':closing?'closing':''
    node.toggleAttribute('hidden',!assist.traffic)
    if(!assist.traffic)return
    if(node.ariaHidden!==String(!state))node.ariaHidden=String(!state)
    if(!state||node.dataset.state===state)return
    node.dataset.state=state
    node.setAttribute('aria-label','Rider '+state+' on the '+side)
  }
  return (race,history,targets=[],displaySpeed=race.player.v)=>{
    if(current!==race){
      current=race
      markers=undefined
      previous=undefined
      sample=history??raceTiming(race)
      position.hidden=!!race.practice
      exchange.hidden=splitTime.hidden=true
      text(total,'/ '+race.riders.length)
    }
    const info=sample()
    if(race.time<0&&!race.practice||document.body.hasAttribute('data-clean'))return
    if(!race.practice){
      text(place,String(race.player.position))
      text(target,'#'+info.number+(info.leading?' behind':' ahead'))
      if(target.dataset.number!==String(info.number))target.dataset.number=info.number
      text(gap,info.gap.toFixed(info.metres?1:3))
      text(unit,info.metres?'m':'s')
      const battle=race.battle
      exchange.hidden=!assist.timing||!battle||race.time-battle.time>2.4
      if(!exchange.hidden){
        const rider='#'+battle.number
        text(exchange,battle.won?'Passed '+rider:rider+(battle.exchanges>1?' fought back':' passed you'))
        exchange.classList.toggle('gain',battle.won)
      }
      const split=race.splits?.at(-1)
      splitTime.hidden=!assist.timing||!split||race.time-split.at/1000>4
      if(!splitTime.hidden){
        const n=race.splits.length,delta=split.ms-targets[n-1]
        const value=Number.isFinite(delta)?(delta>0?'+':'')+(delta/1000).toFixed(3)+' s':clockText(split.ms/1000)
        text(splitTime,'S'+n+'  '+value)
        splitTime.classList.toggle('gain',delta<0)
      }
    }
    const time=clockText(race.time-(race.gateTime??0))
    text(clock,time.slice(0,-4))
    text(fraction,time.slice(-4))
    proximity(left,'left',info.left,info.closingLeft)
    proximity(right,'right',info.right,info.closingRight)
    const p=race.player,at=race.time<0?race.gate:p
    const gates=race.event??practiceGates(race)
    const from=gates?.from??0,to=gates?.to??FINISH
    const g=race.time<0?gateGuidance(at,to):guidance(p,previous,to)
    previous=g
    const corner=g.preview
    progress.style.transform='scaleX('+clamp((p.s-from)/(to-from))+')'
    finish.hidden=!race.event||to-p.s>500||!!corner||!assist.preview
    if(!finish.hidden)text(finish,'FINISH  '+Math.max(0,5*Math.ceil((to-p.s)/5))+' m')
    instruments.hidden=!assist.instruments
    text(speed,String(Math.round(displaySpeed*3.6)))
    text(gear,String(p.gear))
    mini.hidden=!assist.map
    if(assist.map)markers=drawMini(map,race,assist.preview&&corner,mapWidth,markers,to)
    const aim=corner&&cornerTarget(corner,at.s)
    const showEntry=assist.entry&&aim?.speed
    const turning=assist.turn&&g.turn
    const turnLabel=g.turn<0?'Turn left':'Turn right'
    preview.hidden=!corner||!assist.preview&&!showEntry
    if(!preview.hidden){
      if(lastCorner!==corner){
        turnName=direction(corner,sign)
        lastCorner=corner
      }
      linked.hidden=!assist.preview||!g.linked
      if(!linked.hidden&&lastLink!==g.linked){
        thenSign.setAttribute('aria-label',direction(g.linked,thenSign))
        text(thenSpeed,speedText(g.linked))
        lastLink=g.linked
      }
      thenSpeed.hidden=!assist.entry
      icon.hidden=!assist.preview
      preview.classList.toggle('turning',!!turning)
      bend.hidden=!assist.preview
      entry.hidden=!showEntry
      const apexLabel=corner.side<0?'Left apex':'Right apex'
      text(name,aim.apex&&!showEntry?apexLabel:turning?turnLabel:turnName)
      text(distance,aim.distance)
      if(showEntry){
        text(stage,aim.apex?'Apex':'Entry')
        text(targetSpeed,aim.speed)
      }
    }
    slow.hidden=!assist.braking||!g.brake&&!g.prepare
    if(!slow.hidden){
      slow.classList.toggle('prepare',g.prepare)
      text(slow,g.prepare?'Brake soon':'Brake')
      slow.style.setProperty('--pressure',Math.round(g.pressure*100)+'%')
    }
    // When the corner is visible, light its arrow in place. Standalone
    // turn-in guidance still works with either preview assist disabled.
    tip.hidden=!turning||assist.preview&&!!corner
    if(!tip.hidden)text(tip,turnLabel)
    drive.hidden=!assist.drive||!g.accelerate
  }
}
