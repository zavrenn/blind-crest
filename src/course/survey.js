import route from './route.json' with {type:'json'}
import heights from './elevation.json' with {type:'json'}

const spacing=4
export const LENGTH=spacing*route.length
export const station=s=>s-LENGTH*Math.floor(s/LENGTH)

// Periodic cubic B-spline, with control points every four metres of road.
// Cache the surface frame at half-metre intervals for physics and scenery.
const count=2*LENGTH
const east=new Float64Array(count+1),south=new Float64Array(count+1)
const altitude=new Float64Array(count+1),angle=new Float64Array(count+1)
const bend=new Float64Array(count+1)
const turn=2*Math.PI
for(let i=0;i<=count;i++){
  const u=i/(2*spacing),k=Math.floor(u),t=u-k,r=1-t
  const a=(k+route.length-1)%route.length,b=k%route.length,c=(k+1)%route.length,d=(k+2)%route.length
  const wa=r*r*r/6,wb=(4-6*t*t+3*t*t*t)/6,wc=(4-6*r*r+3*r*r*r)/6,wd=t*t*t/6
  const [ax,az]=route[a],[bx,bz]=route[b],[cx,cz]=route[c],[dx,dz]=route[d]
  east[i]=wa*ax+wb*bx+wc*cx+wd*dx
  south[i]=wa*az+wb*bz+wc*cz+wd*dz
  altitude[i]=wa*heights[a]+wb*heights[b]+wc*heights[c]+wd*heights[d]

  // The first and second derivatives give a continuous heading and signed
  // curvature, including across north and through the two hairpins.
  const mx=.5*r*r,my=.5+t*r,mz=.5*t*t
  const vx=mx*(bx-ax)+my*(cx-bx)+mz*(dx-cx)
  const vz=mx*(bz-az)+my*(cz-bz)+mz*(dz-cz)
  const xx=r*(cx-2*bx+ax)+t*(dx-2*cx+bx)
  const zz=r*(cz-2*bz+az)+t*(dz-2*cz+bz)
  const yaw=Math.atan2(vx,-vz)
  angle[i]=i===0?yaw:yaw+turn*Math.round((angle[i-1]-yaw)/turn)
  bend[i]=(vx*zz-vz*xx)/((vx*vx+vz*vz)*spacing)
}

function at(values,s){
  const u=2*station(s),i=Math.floor(u)
  return values[i]+(values[i+1]-values[i])*(u-i)
}

// Keep the extra revolution on each lap so look-ahead and roll-in samples
// can be subtracted directly, even when they straddle the start line.
export const heading=s=>at(angle,s)+turn*Math.floor(s/LENGTH)
export const curvature=s=>at(bend,s)
export const elevation=s=>at(altitude,s)
export function position(s,x=0,y=elevation(s)){
  const a=at(angle,s)
  return [at(east,s)+x*Math.cos(a),y,at(south,s)+x*Math.sin(a)]
}
