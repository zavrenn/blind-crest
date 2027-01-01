import {clamp,smooth} from '../math.js'
import {LENGTH,grade,curvature,heading,roundabouts,position,station,width} from './survey.js'

// Road speed in sixth at the rev limit, before tyre slip (m/s).
export const TOP_SPEED=92

// Balance the curvature of neighbouring arcs. A bike can use most of the
// carriageway, but needs room to lean and room for another bike to pass.
const stride=2,n=LENGTH/stride,clearance=1.78
const X=new Float64Array(n),Z=new Float64Array(n)
const U=new Float64Array(n),V=new Float64Array(n)
const xs=new Float64Array(n),zs=new Float64Array(n)
const offset=new Float64Array(n),limit=new Float64Array(n)
const left=new Float64Array(n),junction=new Float64Array(n)
const arc=new Float64Array(n),speed=new Float64Array(n),slope=new Float64Array(n)
const crestBend=new Float64Array(n)

// Both mini-roundabouts at Quarterbridge open to the right. Leave the
// discs and arrows to the left and release the line over a broad arc.
left.fill(-Infinity)
for(const [s,x] of roundabouts){
  for(let i=Math.ceil((s-80)/stride);i<=(s+80)/stride;i++){
    const d=i*stride-s
    junction[i]=Math.max(junction[i],smooth(80,20,Math.abs(d)))
    left[i]=Math.max(left[i],x+4.1-d*d/500)
  }
}

for(let i=0;i<n;i++){
  const s=i*stride,a=heading(s)
  const [x,,z]=position(s)
  X[i]=x;Z[i]=z;U[i]=Math.cos(a);V[i]=Math.sin(a)
  const space=width(s)-clearance
  const lane=Math.min(2.12,space)*(1-.68*smooth(.025,.103,Math.abs(curvature(s))))
  limit[i]=lane+junction[i]*(space-lane)
}

// Over a sharp crest the tyres can lose contact. Leave extra room to
// drift across the road until the suspension settles after landing.
for(let i=0;i<n;i++){
  const s=i*stride
  const drop=grade(s-7)-grade(s+7)
  // The crown of a narrow bridge can fit between the longer samples.
  // Check the shorter wheel path as well as the broad change in grade.
  const vertical=Math.max(drop/14,(grade(s-2)-grade(s+2))/4)
  // Spread the vertical curvature over the approach and landing. A
  // rider needs time to open a gap before the tyres leave the ground.
  if(vertical>.0009)for(let d=-92;d<=128;d+=stride){
    const j=(i+d/stride+n)%n
    const span=smooth(-92,-10,d)*smooth(128,38,d)
    crestBend[j]=Math.max(crestBend[j],vertical*span)
  }
  const lift=smooth(.033,.041,drop)
  if(!lift)continue
  for(let d=-44;d<=98;d+=stride){
    const j=(i+d/stride+n)%n
    const extra=.75*lift*smooth(-44,0,d)*smooth(98,36,d)
    limit[j]=Math.min(limit[j],width(s+d)-clearance-extra)
  }
}

// On these fast sweepers the line opens up early and holds a steady
// bank through the exit. Ease back to the ordinary line between bends.
const sweep=new Float32Array(n)
for(const [entry,turn,exit,end] of [
  [5800,5950,6170,6310],     // Ballagarey
  [29420,29638,29960,30046], // Quarry Bends
  [46580,47040,48300,48600], // Casey’s Folly to the Verandah
  [50180,50600,50756,50850], // Hailwood’s Rise to Brandywell
  [52800,53240,53860,54100]  // 33rd Milestone
]){
  for(let i=entry/stride;i<end/stride;i++){
    const s=i*stride
    sweep[i]=smooth(entry,turn,s)*smooth(end,exit,s)
  }
}

for(let i=0;i<n;i++)left[i]=Math.max(-limit[i],left[i])

// Release the fast right before Brandywell along a tangent arc. Riding
// the inside edge until the next turn forces an early, sharper flick.
const kink=50764/stride,radius=390
const centreX=X[kink]+U[kink]*(limit[kink]+radius)
const centreZ=Z[kink]+V[kink]*(limit[kink]+radius)
for(let i=kink;i<50854/stride;i++){
  const dx=centreX-X[i],dz=centreZ-Z[i]
  const across=dx*U[i]+dz*V[i],along=dz*U[i]-dx*V[i]
  limit[i]=Math.min(limit[i],across-Math.sqrt(radius*radius-along*along))
}

// Signed inverse radius of the circle through three samples of the line.
function measureBends(h){
  for(let i=0;i<n;i++){
    xs[i]=X[i]+offset[i]*U[i]
    zs[i]=Z[i]+offset[i]*V[i]
  }
  for(let i=0;i<n;i++){
    const a=(i-h+n)%n,b=(i+h)%n
    const ax=xs[i]-xs[a],az=zs[i]-zs[a],bx=xs[b]-xs[i],bz=zs[b]-zs[i]
    const length2=(ax*ax+az*az)*(bx*bx+bz*bz)*((ax+bx)**2+(az+bz)**2)
    arc[i]=2*(ax*bz-az*bx)/Math.sqrt(length2)
  }
}
// Resolve broad sweepers first, then tighten the line through short bends.
for(const h of [32,16,8,4,2,1]){
  for(let pass=0;pass<12;pass++){
    measureBends(h)
    for(let i=0;i<n;i++){
      const a=arc[(i-h+n)%n],b=arc[i],c=arc[(i+h)%n]
      let delta=b-.5*(a+c)
      // Penalise peaks in curvature more strongly than short changes
      // of direction to carry speed across a sequence of fast bends.
      const s=i*stride
      if(sweep[i]){
        const peak=Math.max(.002**2,a*a,b*b,c*c)
        const weighted=(b**3-.5*(a**3+c**3))/(3*peak)
        delta+=sweep[i]*(weighted-delta)
      }
      // Across a wide junction the inside arc can be a third shorter
      // than the centreline. Reduce the correction to match its spacing.
      const scale=junction[i]?1-junction[i]*Math.max(0,offset[i]*curvature(s)):1
      const step=.18*(h*stride*scale)**2*delta
      offset[i]=clamp(offset[i]+step,left[i],limit[i])
    }
  }
}

// Aim just across the centre of the road at Ballacrye. Intersect the
// straight takeoff path with each road cross-section so the rider can
// finish the double left before the tyres unload and turn after landing.
const crest=28816/stride
const direction=heading(28816)-.014
const u=Math.cos(direction),v=Math.sin(direction)
for(let i=28710/stride;i<=29020/stride;i++){
  const s=i*stride
  const blend=smooth(28710,28796,s)*smooth(29020,28858,s)
  const dx=X[crest]-X[i],dz=Z[crest]-Z[i]
  const target=(dx*u+dz*v+.45)/(u*U[i]+v*V[i])
  offset[i]+=blend*(target-offset[i])
}

// Smooth the transition into and out of a constrained apex. Use a
// shorter window on a wide junction to keep the line close to the kerb.
function smoothLine(){
  const next=new Float64Array(n)
  for(let j=0;j<22;j++){
    for(let i=0;i<n;i++){
      const blend=(offset[(i-1+n)%n]+2*offset[i]+offset[(i+1)%n])*.25
      next[i]=blend+.64*junction[i]*(offset[i]-blend)
    }
    offset.set(next)
  }
}
smoothLine()
measureBends(2)
for(let i=0;i<n;i++){
  const a=(i-1+n)%n,b=(i+1)%n
  const across=(offset[b]-offset[a])/(2*stride)
  slope[i]=across/Math.hypot(across,1-offset[i]*curvature(i*stride))
  // Compression at the foot of a descent briefly increases available grip.
  const s=i*stride
  const load=1+.36*smooth(.0005,.0025,(grade(s+10)-grade(s-10))/20)
  speed[i]=Math.min(TOP_SPEED,Math.sqrt(12.2*load/Math.max(.0001,Math.abs(arc[i]))))
}

// Propagate each corner's speed back to the braking point, including
// bends on the far side of the timing beam. Open the throttle on exit.
for(let i=2*n-1;i>=0;i--){
  const j=i%n,next=speed[(j+1)%n]
  speed[j]=Math.min(speed[j],Math.sqrt(next*next+2*9.6*stride))
}
for(let i=0;i<2*n;i++){
  const j=i%n,prev=speed[(j+n-1)%n]
  speed[j]=Math.min(speed[j],Math.sqrt(prev*prev+2*7.35*stride))
}
function sample(values,s){
  const u=station(s)/stride,i=Math.floor(u)
  return values[i]+(values[(i+1)%n]-values[i])*(u-i)
}
export const racingLine=s=>sample(offset,s)
export const lineBend=s=>sample(arc,s)
export const lineSlope=s=>sample(slope,s)
export const crestRisk=(s,v)=>smooth(5.8,10.8,sample(crestBend,s)*v*v)
export const pace=s=>sample(speed,s)
