import {events,sprints,sectors,fullCourse} from './events.js'
import {clockText,distanceText} from './hud.js'
import {routePreview} from './course-map.js'
import {bestMillis} from './results.js'

const groups=[sprints,sectors,[fullCourse]]
const selectionKey='blind-crest:mountain:event'
const duration=event=>clockText(event.seconds).slice(0,-4)
const number=event=>String(event.number).padStart(2,'0')
const distance=event=>distanceText(event.to-event.from)

export function lastEvent(){
  try{
    const id=localStorage.getItem(selectionKey)
    return events.find(event=>event.id===id)??sprints[0]
  }catch{return sprints[0]}
}

export function raceMenu(root,reducedMotion,preview){
  const find=selector=>root.querySelector(selector)
  const tabs=root.querySelectorAll('.formats button')
  const list=find('.races'),canvas=find('canvas')
  const choices=groups.map(group=>group[0])
  let current=lastEvent(),format,animation
  function row(event,lap){
    const item=document.createElement(lap?'div':'button')
    const index=document.createElement('i'),name=document.createElement('strong'),stat=document.createElement('span')
    index.textContent=number(event)
    name.textContent=event.name
    if(sectors.includes(event)){
      const sub=document.createElement('small')
      sub.textContent=lap?event.start+' → '+event.finish:
        sprints.filter(s=>s.from>=event.from&&s.to<=event.to).map(s=>s.name).join(' + ')
      name.append(sub)
    }
    stat.textContent=lap?distance(event):duration(event)
    item.append(index,name,stat)
    if(!lap)item.onclick=e=>select(event,e.detail===0)
    return item
  }
  tabs.forEach((tab,i)=>tab.onclick=e=>select(choices[i],e.detail===0))
  function map(animate=false){
    cancelAnimationFrame(animation)
    if(root.hidden)return
    const trace=routePreview(canvas,current)
    if(!animate||reducedMotion.matches)return trace(1)
    const start=performance.now()
    const duration=650+current.seconds*.58
    function advance(now){
      if(root.hidden)return
      const t=Math.min(1,Math.max(0,(now-start)/duration))
      trace(t*(2-t))
      if(t<1)animation=requestAnimationFrame(advance)
    }
    advance(start)
  }
  function update(){
    const group=groups.findIndex(group=>group.includes(current))
    if(group!==format){
      format=group
      tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',i===group))
      const lap=current===fullCourse
      list.setAttribute('aria-label',lap?'Full lap by sector':'Choose race')
      list.classList.toggle('sprints',groups[group]===sprints)
      list.replaceChildren(...(lap?sectors:groups[group]).map(event=>row(event,lap)))
    }
    choices[group]=current
    list.querySelectorAll('button').forEach((button,i)=>button.setAttribute('aria-pressed',groups[group][i]===current))
    const {name,start,finish}=current
    find('.event-meta span').textContent=current===fullCourse?'Full Course':current.format+' '+number(current)
    find('h2').textContent=name
    find('.origin').textContent=start
    find('.destination').textContent=finish
    canvas.setAttribute('aria-label',name+' route from '+start+' to '+finish)
    find('#distance').textContent=distance(current)
    find('#estimate').textContent=duration(current)
    const best=bestMillis(current.id)
    find('#best').textContent=Number.isFinite(best)?clockText(best/1000):'—'
    map(true)
    if(!reducedMotion.matches){
      for(const el of [find('.route>div'),find('dl')]){
        el.animate([{opacity:.35,translate:'0 .5em'},{opacity:1,translate:'none'}],
          {duration:260,easing:'ease-out'})
      }
    }
  }
  function select(event,keepFocus=false){
    if(!keepFocus&&document.activeElement.closest('.selection'))document.activeElement.blur()
    if(event===current)return
    current=event
    try{localStorage.setItem(selectionKey,event.id)}catch{}
    update()
    preview(event)
  }
  function cycle(items,item,delta){
    select(items[(items.indexOf(item)+delta+items.length)%items.length])
  }
  addEventListener('resize',()=>map())
  reducedMotion.addEventListener('change',()=>map())
  return {
    get current(){return current},
    update,
    move:delta=>cycle(events,current,delta),
    navigate(dir){
      if(dir==='left'||dir==='right')cycle(choices,current,dir==='left'?-1:1)
      else cycle(groups[format],current,dir==='up'?-1:1)
    }
  }
}
