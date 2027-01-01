import * as T from 'three'
import {canvasMap} from './geometry.js'
import {roundabouts} from './course/survey.js'
import {point} from './track.js'

// Painted in plan, in metres. The same stencil continues out across the
// side roads so the mini-roundabouts stay circular around the tight bend.
function quarterbridge(ctx){
  const xy=(s,x)=>{
    const [east,,south]=point(s,x)
    return [-east-1570,south-1370]
  }
  const path=points=>{
    ctx.beginPath()
    for(const p of points)ctx.lineTo(...p)
  }
  const line=(points,w=.105,dash=[])=>{
    path(points)
    ctx.setLineDash(dash)
    ctx.lineWidth=w
    ctx.stroke()
  }
  const draw=(points,w,dash)=>line(points.map(([s,x])=>xy(s,x)),w,dash)
  const fill=points=>{
    path(points.map(([s,x])=>xy(s,x)))
    ctx.fill()
  }
  const giveWay=(s,left,right,double=false)=>{
    for(const t of double?[s-.21,s+.21]:[s])draw([[t,left],[t,right]],.21,[.6,.31])
  }
  const triangle=(s,x)=>{
    fill([[s,x-.79],[s,x+.79],[s+4.45,x],[s,x-.79],
      [s+.41,x-.513],[s+3.1,x],[s+.41,x+.513],[s+.41,x-.513]])
  }
  const hatch=(a,b,l,r,u,v,red=false)=>{
    const left=s=>l+(u-l)*(s-a)/(b-a),right=s=>r+(v-r)*(s-a)/(b-a)
    // Keep both sides of the hatching in phase as the bend tightens.
    const run=(start,end,edge)=>{
      const lane=[]
      for(let s=start;s<end;s+=.5)lane.push([s,edge(s)])
      return [...lane,[end,edge(end)]]
    }
    if(red){
      ctx.fillStyle='#0f0'
      fill([...run(a,b,left),...run(a,b,right).reverse()])
      ctx.fillStyle='#f00'
    }
    for(let s=a;s<b;s+=3){
      for(const edge of [left,right])draw(run(s,Math.min(b,s+2),edge),.116)
      if(s+1.53<b)draw([[s+.65,left(s+.65)],[s+1.36,right(s+1.36)]],.237)
    }
  }
  const arrow=(s,x,d)=>{
    draw([[s+2.34,x],[s-.67,x],[s-1.11,x+.65*d]],.193)
    fill([[s-.48,x+.76*d],[s-2.34,x+.91*d],[s-1.57,x+.23*d],[s-1.34,x+.45*d],[s-.83,x+.51*d]])
  }
  ctx.fillStyle=ctx.strokeStyle='#f00'
  // Quarterbridge Road splits into two lanes on the downhill approach.
  draw([[2070,0],[2078,.16],[2085,.4]],.113,[3.6,2.4])
  draw([[2078,-1.69],[2087,-1.88],[2097,-1.9],[2107,-2.34]],.11,[2.9,2.1])
  hatch(2084,2107,.17,.5,.39,1.93)
  giveWay(2107,-5.85,.27,true)
  giveWay(2109.2,1.62,5.88,true)
  line([[-10.6,43.6],[-3.3,46.9]],.2,[.6,.32])
  for(const [s,x] of roundabouts){
    ctx.save()
    ctx.translate(...xy(s,x))
    ctx.beginPath()
    ctx.arc(0,0,1.59,0,2*Math.PI)
    ctx.fill()
    ctx.setLineDash([])
    ctx.lineWidth=.22
    for(let j=0;j<3;j++){
      ctx.rotate(Math.PI*2/3)
      ctx.beginPath()
      ctx.arc(0,0,2.63,-.22,-1.43,true)
      ctx.stroke()
      path([[.79,-2.24],[-.52,-2.67],[.73,-2.94]])
      ctx.fill()
    }
    ctx.restore()
  }
  // Lanes on the bridge face back towards the first island.
  giveWay(2121.9,-.25,5.96,true)
  for(const x of [.97,4.43])triangle(2124,x)
  draw([[2122.4,2.73],[2128,2.77],[2135,2.8],[2142,2.79],[2151,2.76]],.12,[3.1,2.51])
  arrow(2136,1.04,-1)
  arrow(2136,4.44,1)
  hatch(2123,2150,-1.05,-.18,-1.39,-.04,true)
  draw([[2134,-3.97],[2149,-3.95]],.11,[2.4,1.5])
  giveWay(2149.8,-6.07,-1.45)
  // New Castletown Road joins from the left at the second island.
  line([[37.9,18.9],[43.24,13.1]],.205,[.62,.33])
  giveWay(2167.4,-1.71,5.24)
  hatch(2167.4,2191,-2.46,-1.73,-.2,.12)
  draw([[2168.4,1.83],[2178,1.98],[2190,2.21],[2197,2.06]],.11,[3.7,2.38])
  arrow(2182,.43,-1)
  arrow(2182,3.58,1)
  draw([[2191,0],[2201,0]],.115,[3.69,2.31])
}

export function roadPaint(){
  const map=canvasMap(2400,2400,ctx=>{
    // Red carries the white linework and green the coloured infill.
    ctx.scale(24,24)
    ctx.translate(44,44)
    quarterbridge(ctx)
  })
  map.colorSpace=T.NoColorSpace
  map.format=T.RGFormat
  return map
}

export const paintMask=`
  uniform sampler2D junction;
  vec2 markings(vec2 world){
    vec2 uv=(vec2(-1526.,1426.)-world)*.01;
    if(all(lessThan(abs(uv-.5),vec2(.5))))return texture2D(junction,uv).rg;
    return vec2(0.);
  }
`
