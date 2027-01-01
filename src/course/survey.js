import {mix,smooth} from '../math.js'
import route from './route.json' with {type:'json'}
import heights from './elevation.json' with {type:'json'}

const spacing=4
export const LENGTH=spacing*route.length
export function station(s){
  const u=s-LENGTH*Math.floor(s/LENGTH)
  return u===LENGTH?0:u
}

// Periodic cubic B-spline, with control points every four metres of road.
// Cache the surface frame at half-metre intervals for physics and scenery.
const count=2*LENGTH
const east=new Float64Array(count+1),south=new Float64Array(count+1)
const altitude=new Float64Array(count+1),angle=new Float64Array(count+1)
const bend=new Float64Array(count+1)
// The projected centreline measures 60,721.773 m with the refined elevations.
// Calibrate horizontal distances only, keeping the surveyed heights intact.
const horizontalScale=.999970763
const turn=2*Math.PI
for(let i=0;i<=count;i++){
  const u=i/(2*spacing),k=Math.floor(u),t=u-k,r=1-t
  const a=(k+route.length-1)%route.length,b=k%route.length,c=(k+1)%route.length,d=(k+2)%route.length
  const wa=r*r*r/6,wb=(4-6*t*t+3*t*t*t)/6,wc=(4-6*r*r+3*r*r*r)/6,wd=t*t*t/6
  const [ax,az]=route[a],[bx,bz]=route[b],[cx,cz]=route[c],[dx,dz]=route[d]
  east[i]=horizontalScale*(wa*ax+wb*bx+wc*cx+wd*dx)
  south[i]=horizontalScale*(wa*az+wb*bz+wc*cz+wd*dz)
  altitude[i]=wa*heights[a]+wb*heights[b]+wc*heights[c]+wd*heights[d]

  // The first and second derivatives give a continuous heading and signed
  // curvature, including across north and through the two hairpins.
  const m0=.5*r*r,m1=.5+t*r,m2=.5*t*t
  const vx=m0*(bx-ax)+m1*(cx-bx)+m2*(dx-cx)
  const vz=m0*(bz-az)+m1*(cz-bz)+m2*(dz-cz)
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
export const heading=s=>at(angle,s)+turn*Math.round((s-station(s))/LENGTH)
export const curvature=s=>at(bend,s)
export const elevation=s=>at(altitude,s)
export function position(s,x=0,y=elevation(s)){
  const a=at(angle,s)
  return [at(east,s)+x*Math.cos(a),y,at(south,s)+x*Math.sin(a)]
}

// Project a point on a rigid building back onto the curved road. Around
// a hairpin, one metre along a facade can cover much less of the centreline.
export function roadCoordinates(near,x,z){
  let closest=Infinity,best=0
  const start=Math.round(2*near)
  for(let i=start-240;i<=start+240;i++){
    const j=(i+count)%count
    const d=(east[j]-x)**2+(south[j]-z)**2
    if(d<closest){closest=d;best=i}
  }
  const j=(best+count)%count
  const a=angle[j],c=Math.cos(a),r=Math.sin(a)
  const dx=x-east[j],dz=z-south[j]
  const offset=dx*c+dz*r
  const arc=(dx*r-dz*c)/Math.max(.01,1-bend[j]*offset)
  const u=station(best*.5+Math.max(-.25,Math.min(.25,arc)))
  const normal=at(angle,u)
  return [u,(x-at(east,u))*Math.cos(normal)+(z-at(south,u))*Math.sin(normal)]
}

export const grade=s=>(elevation(s+.705)-elevation(s-.705))/1.41

// Centre of each painted mini-roundabout, measured along and across the road.
export const roundabouts=[[2117.1,-6.2],[2158.4,-2.6]]

// Estimated half-width in metres between kerbs, narrowing at bridges and
// widening across the junctions. Keep the surface continuous at the line.
const edges=[
  [0,4.94],[171,4.84],[293,4.31],[401,4.21],[510,4.68],[554,5.08],[630,4.16],
  [845,4.42],[1010,4.06],[1110,4.12],[1135,4.65],[1180,4.06],[1452,4.26],[1744,4.06],
  [1854,4.41],[1944,4.26],[2034,4.12],[2073,4.51],[2092,4.19],[2099,4.56],
  [2107,5.96],[2117,6.69],[2126,6.86],[2144,6.47],[2180,5.14],
  [2230,4.16],[2450,4.08],[2660,4.06],[2740,4.45],[2796,4.84],[2822,3.72],[2852,3.73],
  [2880,4.32],[2946,4.08],[3260,3.82],[4223,4.15],[4520,3.86],[5400,3.72],[6090,3.64],
  [6690,4.08],[7820,4.21],[8420,3.74],[9690,3.46],[10700,3.36],[11360,3.52],[12366,3.83],
  [12414,4.98],[12472,3.74],[13770,3.55],[15550,3.4],[16310,3.55],[17190,3.76],
  [18800,3.45],[19156,3.59],[19212,3.44],[19315,3.71],[19745,3.54],[20380,3.51],
  [20472,4.11],[20512,3.68],[20780,3.49],[20970,3.61],[21028,3.31],[21068,3.65],[21132,3.56],
  [22100,3.61],[22960,3.68],[23300,3.24],
  [24640,3.5],[25900,3.45],[27330,3.51],
  [27582,3.51],[27621,3.28],[27634,3.03],[27642,3.07],[27654,4.28],[27672,3.62],[27710,3.53],
  [29200,3.48],[30760,3.7],[32000,3.87],[32370,4.45],[32399,3.22],[32461,3.63],
  [35540,3.57],[37160,3.79],[38050,3.82],[38267,4.56],[38310,3.83],[38455,4.01],
  [38800,3.8],[39364,3.56],[39460,3.39],[40100,3.43],[41058,3.72],[42000,3.48],
  [44120,3.74],[47320,3.87],[49600,3.7],[49872,4.12],[50200,3.71],[51600,3.95],
  [52219,3.85],[52291,4.66],[52375,4.66],[52429,3.81],[53360,3.62],[55000,3.81],[55538,4.44],[55700,3.72],[57060,4.06],[58000,3.81],
  [58520,3.63],[59000,4.27],[59100,3.81],[59640,4.09],[59686,3.12],[59898,3.07],
  [59956,3.56],[60009,2.96],[60072,3.14],[60105,4.47],[60200,4.17],[60550,4.64],[LENGTH,4.94]
]
const widths=new Float32Array(LENGTH+1)
for(let i=1;i<edges.length;i++){
  const [a,start]=edges[i-1],[b,end]=edges[i]
  for(let s=a;s<=b;s++)widths[s]=mix(start,end,smooth(a,b,s))
}
export function width(s){
  const u=station(s),i=Math.floor(u)
  return mix(widths[i],widths[i+1],u-i)
}

// A bank on the inside of a bend meets the bank of the returning
// road at their perpendicular bisector. Look along both approaches
// because the road can double back well beyond a locally straight run.
export function bankReach(s,side){
  const i=Math.round(2*station(s))
  const nx=side*Math.cos(angle[i]),nz=side*Math.sin(angle[i])
  let limit=130
  // Four-metre samples over 700 m each way also cover the long return
  // up the hillside at Ramsey Hairpin.
  for(let j=i-1400;j<=i+1400;j+=8){
    const k=j<0?j+count:j>=count?j-count:j
    const x=east[k]-east[i],z=south[k]-south[i]
    const projection=x*nx+z*nz
    if(projection>0)limit=Math.min(limit,(x*x+z*z)/(2*projection))
  }
  return limit
}
