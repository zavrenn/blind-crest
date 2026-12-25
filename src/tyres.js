import {SplineCurve,Vector2} from 'three'
import {bank,damp,smooth} from './track.js'

// Compression in metres under the load borne by one axle, expressed
// as a fraction of total bike and rider weight. Unload over the last
// millimetres of extension to avoid a pop as either wheel takes off.
export function tyreDrop(load,gap,rear){
  return (rear?.0117:.0094)*Math.min(1.64,Math.pow(Math.max(0,load),.68))*smooth(.008,0,gap)
}

const sections=[[.213,-.77],[.233,-.89],[.243,-1],[.268,-.932],[.29,-.742],[.307,-.48],[.3156,-.224],[.318,0],[.3156,.224],[.307,.48],[.29,.742],[.268,.932],[.243,1],[.233,.89],[.213,.77]]
export const profile=new SplineCurve(sections.map(([r,x])=>new Vector2(r,x))).getPoints(48)
// Support the rounded tyre on the banked road at the actual contact patch.
export const rearProfile=new SplineCurve([
  [.213,-.77],[.231,-.911],[.25,-.991],[.272,-.94],[.299,-.779],[.321,-.518],[.3327,-.235],
  [.336,0],[.3327,.235],[.321,.518],[.299,.779],[.272,.94],[.25,.991],[.231,.911],[.213,.77]
].map(([r,x])=>new Vector2(r,x))).getPoints(48)
export function support(angle,w,section,patch){
  const slope=w*Math.tan(angle)
  let peak=0,h=0
  for(let j=0;j<section.length;j++){
    const {x:r,y:x}=section[j],q=r+x*slope
    if(q>h){h=q;peak=j}
  }
  // Interpolate the local tangent so the patch does not snap from one
  // lathe segment to the next as the bike rolls across the crown.
  const p=section[peak],l=section[peak-1],r=section[peak+1]
  const left=h-l.x-l.y*slope,right=h-r.x-r.y*slope
  const t=.5*(left-right)/Math.max(1e-9,left+right)
  const x=(p.y+.5*t*(r.y-l.y))*w
  if(patch)patch.x=x/Math.cos(angle)
  else return h+.25*t*(left-right)-x*Math.tan(angle)
  return h+.25*t*(left-right)
}
export function rollingRadius(lean,s,x,rear){
  return support(lean+Math.atan(bank(s,x)-.008*x),rear?.105:.063,rear?rearProfile:profile)
}

// On the shoulder a smaller circumference goes through the patch per
// revolution. Carry that ratio through flight and integrate the extra arc
// separately from the tread speeds used by the engine.
function ratio(b,lean,rear,previous,load,dt){
  if(!load)return previous
  const radius=rollingRadius(lean,b.s,b.x,rear)-.38*tyreDrop(load,0,rear)
  return damp(previous,(rear?.336:.318)/radius,47*smooth(0,.21,load),dt)
}
const pressure=(load,pulse)=>Math.max(0,load+pulse*smooth(0,.27,load))
export function rollTyres(b,lean,dt){
  b.patchFront=pressure(b.frontLoad,b.forkPulse)
  b.patchRear=pressure(b.load-b.frontLoad,b.drivePulse)
  b.frontRatio=ratio(b,lean,false,b.frontRatio,b.patchFront,dt)
  b.rearRatio=ratio(b,lean,true,b.rearRatio,b.patchRear,dt)
  b.frontArc-=dt*b.frontSpeed*(b.frontRatio-1)
  b.rearArc-=dt*b.rearSpeed*(b.rearRatio-1)
}
