import {FINISH,PRACTICE_START,BEND_EXIT,clamp} from './track.js'
import {drawCourse,nearestStation} from './course-map.js'

const quarterbridge={from:PRACTICE_START,to:BEND_EXIT}
// The original braking drill keeps its own approach and timing record.
// Give it the same map, distance and progress display as a custom run.
export function practiceGates(race){
  return race.section??(race.practice?quarterbridge:undefined)
}

const presets=[
  ['Quarterbridge',quarterbridge.from,quarterbridge.to],
  ['Bray Hill',0,1570],
  ['Braddan Bridge',2380,3100],
  ['Ballacraine',11900,14000],
  ['Glen Helen',14500,16600],
  ['Ballaugh Bridge',27000,28100],
  ['Ramsey Hairpin',39000,40200],
  ['Mountain',41400,55300],
  ['Final approach',58500,FINISH]
]
export const sectionLabel=({from,to})=>presets.find(([,a,b])=>from===a&&to===b)?.[0]??
  (from/1000).toFixed(3)+' – '+(to/1000).toFixed(3)+' km'

export function practicePicker(dialog,ride){
  const form=dialog.querySelector('form'),canvas=form.querySelector('canvas')
  const select=form.querySelector('select'),output=form.querySelector('output')
  const {from,to}=form.elements
  const add=(text,value)=>select.add(new Option(text,value))
  presets.forEach(([name],index)=>add(name,index))
  add('Custom section','custom')
  let section
  function update(){
    const a=Math.round(from.valueAsNumber*1000),b=Math.round(to.valueAsNumber*1000)
    const valid=a>=0&&a<b&&b<=FINISH
    to.setCustomValidity(valid?'':'Choose a finish beyond the start, up to 60.720 km.')
    output.value=valid?((b-a)/1000).toFixed(3)+' km   /   Flying start':'Choose a later finish within 60.720 km.'
    form.querySelector('button').disabled=!valid
    section=valid?{from:a,to:b}:null
    drawCourse(canvas,null,section)
  }
  function set(a,b){
    from.value=(a/1000).toFixed(3)
    to.value=(b/1000).toFixed(3)
    const preset=presets.findIndex(([,start,end])=>a===start&&b===end)
    select.value=preset<0?'custom':preset
    update()
  }
  select.onchange=()=>{
    const preset=presets[select.value]
    if(preset)set(preset[1],preset[2])
    else from.focus()
  }
  from.oninput=to.oninput=()=>{select.value='custom';update()}
  canvas.onclick=e=>{
    const rect=canvas.getBoundingClientRect()
    const a=nearestStation((e.clientX-rect.left)*420/rect.width,(e.clientY-rect.top)*420/rect.height)
    const distance=section?section.to-section.from:1000
    set(a,Math.min(a+distance,FINISH))
  }
  form.onsubmit=e=>{
    e.preventDefault()
    if(!section)return
    dialog.close()
    ride(section.from===quarterbridge.from&&section.to===quarterbridge.to?undefined:section)
  }
  form.querySelector('.secondary').onclick=()=>dialog.close()
  addEventListener('resize',()=>{if(dialog.open)update()})
  return (current,at)=>{
    dialog.showModal()
    if(current)set(current.from,current.to)
    else if(at!=null){
      const a=clamp(Math.floor(at)-200,0,FINISH-1)
      set(a,Math.min(a+1000,FINISH))
    }else set(presets[0][1],presets[0][2])
  }
}
