import * as T from 'three'
import {canvasMap} from './geometry.js'
import {roundabouts} from './course/survey.js'
import {point} from './track.js'

// Points are given in metres along and across the road.
function stencil(ctx,xy){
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
      const cut=Math.min(2.41,right(s)-left(s))
      if(s+1.53<b)draw([[s+.37,left(s+.37)],[s+.37+cut,right(s+.37+cut)]],.184)
    }
  }
  const arrow=(s,x,d)=>{
    draw([[s+2.34,x],[s-.67,x],[s-1.11,x+.65*d]],.193)
    fill([[s-.48,x+.76*d],[s-2.34,x+.91*d],[s-1.57,x+.23*d],[s-1.34,x+.45*d],[s-.83,x+.51*d]])
  }
  const mini=(s,x,r=1)=>{
    ctx.save()
    ctx.translate(...xy(s,x))
    ctx.scale(r,r)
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
  return {draw,line,fill,giveWay,triangle,hatch,arrow,mini}
}

// Paint in plan so the circles and arrows extend onto the side roads.
function quarterbridge(ctx){
  const xy=(s,x)=>{
    const [east,,south]=point(s,x)
    return [-east-1570,south-1370]
  }
  const {draw,line,giveWay,triangle,hatch,arrow,mini}=stencil(ctx,xy)
  ctx.fillStyle=ctx.strokeStyle='#f00'
  // Quarterbridge Road splits into two lanes on the downhill approach.
  draw([[2070,0],[2078,.16],[2085,.4]],.113,[3.6,2.4])
  draw([[2078,-1.69],[2087,-1.88],[2097,-1.9],[2107,-2.34]],.11,[2.9,2.1])
  hatch(2084,2107,.17,.5,.39,1.93)
  giveWay(2107,-5.85,.27,true)
  giveWay(2109.2,1.62,5.88,true)
  line([[-10.6,43.6],[-3.3,46.9]],.2,[.6,.32])
  for(const [s,x] of roundabouts)mini(s,x)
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

function braddan(ctx){
  ctx.fillStyle=ctx.strokeStyle='#0f0'
  const {draw,fill,giveWay,hatch,arrow,mini}=stencil(ctx,(s,x)=>[s,-x])
  // Turning lanes open up on the run to the oak. Arrows in these two
  // lanes face the rider coming from Douglas, unlike those on the exit.
  hatch(2609,2666,-.08,.08,-1.29,1.31)
  draw([[2666,-1.29],[2717,-1.44],[2760,-1.53],[2791,-1.51]],.114,[3.99,2.01])
  draw([[2666,1.31],[2746,1.51],[2773,1.62]],.11,[3.99,2.01])
  for(const s of [2687,2733,2781])for(const side of [-1,1]){
    const x=side<0?(s<2700?-2.72:-3.02):.053
    draw([[s-2.42,x],[s+.86,x],[s+1.28,x+.57*side]],.25)
    fill([[s+.31,x+.54*side],[s+1.61,x+1.06*side],[s+2.11,x+.38*side],
      [s+1.39,x+.51*side]])
  }
  hatch(2773,2791,1.49,1.8,1.13,3.61)
  giveWay(2791.3,-4.77,1.16)
  giveWay(2803.1,.93,4.54)
  // Short marks and diagonal hatching link the two bends. Keep the
  // white line on the inside of the bridge clear of the footway.
  draw([[2803.4,1.28],[2812,.57],[2817,.07]],.117,[2,1])
  draw([[2815,-3.57],[2823,-3.42],[2834,-3.48],[2843,-3.7]],.17)
  hatch(2816,2840,-.06,.26,-.62,.66)
  hatch(2840,2903,-.62,.66,-.81,.91)
  hatch(2903,2927,-.81,.91,-.57,.36)
  // Saddle Road meets the A1 in front of Kirk Braddan.
  giveWay(2927.4,-3.98,-.56,true)
  mini(2934.6,0,.882)
  giveWay(2941.2,.53,4.03,true)
  hatch(2942,2972,-.95,.52,-.26,.14)
  draw([[2942,2.15],[2967,2.12]],.098,[3.6,2.4])
  arrow(2955,1.23,-1)
  draw([[2972,0],[2989,0]],.113,[3.6,2.4])
}

export function roadPaint(){
  const map=canvasMap(2400,2400,ctx=>{
    // Red carries the white linework and green the coloured infill.
    ctx.scale(24,24)
    ctx.save()
    ctx.translate(44,44)
    quarterbridge(ctx)
    ctx.restore()
    // The green infill lies below the canvas midpoint. The unused top
    // half fits four 96 m strips with 2 m of overlap at each end.
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<4;i++){
      ctx.save()
      ctx.translate(-2606-96*i,6+12*i)
      braddan(ctx)
      ctx.restore()
    }
  },{alpha:false})
  map.colorSpace=T.NoColorSpace
  map.format=T.RGFormat
  return map
}

export const paintMask=`
  uniform sampler2D junction;
  vec2 markings(vec2 world){
    vec2 uv=(vec2(-1526.,1426.)-world)*.01;
    if(any(greaterThanEqual(abs(uv-.5),vec2(.5))))return vec2(0.);
    vec2 mark=texture2D(junction,uv).rg;
    return vec2(mark.r,uv.y>.5?0.:mark.g);
  }
  float braddanPaint(vec2 p){
    float row=floor((p.y-2608.)/96.);
    vec2 road=p.yx*.01;
    vec2 uv=road+vec2(-26.06-.96*row,.94-.12*row);
    // Use continuous gradients even on the pixel between two strips.
    return textureGrad(junction,uv,dFdx(road),dFdy(road)).g;
  }
`
