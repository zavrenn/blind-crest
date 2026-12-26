import {clamp} from './track.js'

export const keyMap={
  ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',
  ArrowLeft:-1,KeyA:-1,KeyQ:-.3,ArrowRight:1,KeyD:1,KeyE:.3
}

export function readControls(held,pad,input){
  input.gas=pad?.gas??0
  input.brake=pad?.brake??0
  let left=0,right=0,touch=0
  for(const [id,v] of held){
    if(v==='gas')input.gas=1
    else if(v==='brake')input.brake=1
    else if(typeof id==='number')touch+=v
    else if(v<0)left=Math.min(left,v)
    else right=Math.max(right,v)
  }
  // Use the strongest key on each side. Opposing keys cancel.
  const steer=left&&right?0:left+right
  input.steer=clamp((steer+touch)||pad?.steer||0,-1,1)
}

// A quiet centre for worn sticks with enough sensitivity to trim the line.
export function stick(x){
  const u=clamp((Math.abs(x)-.09)/.91)
  return u===0?0:Math.sign(x)*u*(.57+.43*u*u)
}

export function readPad(pad){
  if(!pad?.connected||pad.mapping!=='standard')return
  const {buttons:b,axes}=pad
  const trigger=i=>clamp(((b[i]?.value??0)-.035)/.965)
  const down=i=>!!b[i]?.pressed
  return {
    gas:trigger(7),brake:trigger(6),
    steer:Number(down(15))-Number(down(14))||stick(axes[0]??0),
    vertical:Number(down(13))-Number(down(12))||stick(axes[1]??0),
    start:down(0),pause:down(9),reset:down(3),practice:down(2),hud:down(8),
    back:down(1),lb:down(4),rb:down(5)
  }
}

// Keep directional repeat on the display clock. One axis wins at a
// diagonal so changing focus cannot also change a gate or an assist.
function menuDirection(pad){
  const {vertical:y,steer:x}=pad
  if(Math.max(Math.abs(x),Math.abs(y))<.48)return
  if(Math.abs(y)>=Math.abs(x))return y>0?'down':'up'
  return x>0?'right':'left'
}

export function padDirection(pad,prev,now){
  const dir=menuDirection(pad)
  if(!dir)return
  const repeat=prev&&menuDirection(prev)===dir
  if(repeat&&now<(prev.repeatAt??Infinity)){
    pad.repeatAt=prev.repeatAt
    return
  }
  pad.repeatAt=now+(repeat?95:390)
  return dir
}

export function padDialog(dialog,pad,prev,now){
  if(pad.back&&!prev?.back)return dialog.close()
  const field=dialog.ownerDocument.activeElement
  if(pad.start&&!prev?.start){
    if(field.type==='checkbox'||field.tagName==='BUTTON')field.click()
    else dialog.querySelector('form').requestSubmit()
    return
  }
  const dir=padDirection(pad,prev,now)
  if(!dir)return
  if(dir==='up'||dir==='down'){
    const items=Array.from(dialog.querySelectorAll('select,input,button:enabled'))
    const i=items.indexOf(field),step=dir==='up'?-1:1
    items[(i+step+items.length)%items.length].focus()
    return
  }
  const step=dir==='left'?-1:1
  if(field.type==='checkbox'){
    if(field.checked!==(step>0))field.click()
  }else if(field.tagName==='SELECT'){
    const n=field.options.length
    field.selectedIndex=(field.selectedIndex+step+n)%n
    field.dispatchEvent(new Event('change'))
    if(field!==dialog.ownerDocument.activeElement)pad.repeatAt=Infinity
  }else if(field.type==='number'){
    field.stepUp(step*(pad.lb?1:pad.rb?1000:100))
    field.dispatchEvent(new Event('input'))
  }
}

// A captured thumb can slide between the arrow centres through neutral.
export function touchSteer(x,left,right){
  return clamp(2*(x-left)/(right-left)-1,-1,1)
}
