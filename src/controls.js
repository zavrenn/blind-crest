import {clamp} from './track.js'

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
    start:down(0),pause:down(9),reset:down(3),practice:down(2)
  }
}

// A captured thumb can slide between the arrow centres through neutral.
export function touchSteer(x,left,right){
  return clamp(2*(x-left)/(right-left)-1,-1,1)
}
