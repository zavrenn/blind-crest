import {SplineCurve,Vector2} from 'three'
import {kerbProfile,pavingTop,wheelRelief} from './verge.js'
import {bank,width,station,roadRelief,clamp,damp,smooth} from './track.js'

export const halfBase=.706, forkAngle=.37

// Round the shoulder of the force curve, reaching the limit with zero slope.
export function tyreForce(request,limit){
  const margin=.13*limit
  const t=margin>0?Math.max(0,1-Math.abs(Math.abs(request)-limit)/margin):0
  return clamp(request,-limit,limit)-Math.sign(request)*.25*margin*t*t
}

// Combined slip builds over a length of tread plus a short carcass delay.
// Once sliding, the tyre takes longer to settle onto the road again.
function slide(previous,load,camber,force,peak,v,dt){
  const use=Math.sqrt(camber*camber+(force/Math.max(.1,peak))**2)
  const target=smooth(.94,1.34,use)*smooth(.035,.32,load)*smooth(1,7,v)
  const time=(target>previous?.025:.089)+.46/Math.max(6,v)
  return damp(previous,target,1/time,dt)
}

// Work in acceleration per unit of bike + rider mass. Each contact
// patch can spend only its own normal load on drive, braking and turning.
export function tyreForces(b,request,lateral,dt){
  const front=b.frontLoad, rear=b.load-front
  const share=b.load?front/b.load:0
  const grip=b.load**.88
  // Crossing a soft edge costs the leading tyre its grip a wheelbase
  // before the trailing tyre. On re-entry the rear is still on grass.
  const frontLimit=grip*(17.8-11.4*b.frontEdge),rearLimit=grip*(17.8-11.4*b.rearEdge)
  const frontGrip=frontLimit*share,rearGrip=rearLimit*(1-share)
  // Hydraulic braking favours the front as the fork takes the load.
  // Closed-throttle engine braking stays at the rear.
  const bias=share*(1+.37*(1-share))*smooth(0,.24,b.brake)
  const fork=Math.min(0,request)*bias,drive=request-fork
  const fs=lateral/Math.max(.1,frontLimit),rs=lateral/Math.max(.1,rearLimit)
  // A briefly unloaded carcass transmits little camber thrust over a
  // crest. Wheelspin can still break the rear loose on the way down.
  const load=Math.min(1,b.load)
  b.frontSlide=slide(b.frontSlide,front,fs*load,fork,frontGrip,b.v,dt)
  b.rearSlide=slide(b.rearSlide,rear,rs*load,drive,rearGrip,b.v,dt)

  // Beyond peak slip both axes lose force. Preserve some braking
  // at deep lean at the cost of running wide on the front.
  // A short pulse of excess torque can wind up the tyre without
  // sustained sliding. Base the fall-off on tread speed at the road.
  const speed=Math.max(5,b.v)
  const frontLoss=smooth(.028,.082,Math.abs(b.frontSpeed-b.v)/speed)
  const rearLoss=smooth(.034,.092,Math.abs(b.rearSpeed-b.v)/speed)
  const f=frontGrip*(1-.17*b.frontSlide*Math.max(smooth(.96,1.19,Math.abs(fs)*load),frontLoss))
  const r=rearGrip*(1-.15*b.rearSlide*Math.max(smooth(.96,1.19,Math.abs(rs)*load),rearLoss))
  const fx=tyreForce(fork,f*Math.sqrt(Math.max(.16,1-fs*fs)))
  const rx=tyreForce(drive,r*Math.sqrt(Math.max(.16,1-rs*rs)))
  b.frontCorner=Math.sqrt(Math.max(0,f*f-fx*fx))
  b.rearCorner=Math.sqrt(Math.max(0,r*r-rx*rx))
  b.cornerGrip=b.frontCorner+b.rearCorner
  return {force:fx+rx,frontBrake:-fx,grip:frontGrip+rearGrip,front:fx/Math.max(.1,f),rear:rx/Math.max(.1,r),excess:drive-rx}
}

// A sliding tyre loses both camber thrust and cornering stiffness.
function sideForce(camber,slip,slide){
  return camber*(1-.36*slide)+56*(1-.72*slide)*slip
}

// Yaw carries the contact patches sideways in opposite directions.
// The front can steer into the skid while the rear follows the chassis.
export function corneringForce(b,camber,steerAngle,counter){
  if(!b.load)return 0
  const share=b.frontLoad/b.load
  const rotation=halfBase*b.yawV/Math.max(5,b.v)
  const catchAngle=(b.bar-steerAngle)*smooth(0,.03,Math.abs(b.yaw))
  const front=sideForce(camber,b.yaw-rotation+catchAngle,b.frontSlide)
  const rear=sideForce(camber,b.yaw+rotation,b.rearSlide)
  return tyreForce(front*share-counter,b.frontCorner)+tyreForce(rear*(1-share),b.rearCorner)
}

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

// At full lean the tilted rear tyre can reach a raised kerb well
// before the wheel plane crosses the edge of the road.
export const kerbReach=.44

// Support a round shoulder against a raised edge even before the crown
// reaches it. Project the same transverse profile used by the wheel mesh.
export function tyreRelief(s,x,angle,rear,patch,yaw=0){
  const d=Math.abs(x)-width(s)
  if(d<-kerbReach)return roadRelief(s,x+(patch?.x??0))
  const section=rear?rearProfile:profile,w=rear?.105:.063
  patch??={}
  const h=support(angle,w,section,patch)
  const base=wheelRelief(s,x+patch.x)
  const side=Math.sign(x),kerb=kerbProfile(station(s),side,rear?.336:.318)
  if(!kerb)return base
  const {ds,near,far}=kerb
  const edge=ds?Math.abs(x+ds*yaw)-width(s+ds):d
  if(edge+kerbReach<near||edge-kerbReach>far)return base
  const sn=Math.sin(angle),cs=Math.cos(angle)
  // As the fork compresses the tread moves sideways with the tilt.
  // Intersect its path with the bevel at each side of the kerbstone.
  const top=ds&&!kerb.painted&&!kerb.flush?pavingTop(kerb,edge+side*patch.x):kerb.height
  const shift=side*top*sn/cs
  let lift=base
  for(const p of section){
    // At either end of a kerb, take the chord of each tread ring
    // through the point of contact ahead of or behind the axle.
    if(Math.abs(ds)>p.x)continue
    const radius=ds?Math.sqrt(p.x*p.x-ds*ds):p.x
    const rise=(h-radius)*cs-p.y*w*sn
    if(top-rise<=lift)continue
    const across=edge+side*p.y*w/cs+shift
    const inner=1+(across-near)/Math.max(.012,.007-shift)
    const outer=1+(far-across)/Math.max(.012,.007+shift)
    const weight=Math.min(1,inner,outer)
    if(weight>0)lift=Math.max(lift,weight*top-rise)
  }
  return lift
}

// The gearbox road speeds are specified upright under a normal load.
// The wheel meshes use the full, unloaded diameter instead.
const radialLoss=(load,rear)=>.38*tyreDrop(load,0,rear)
export const uprightRearRatio=.336/(.336-radialLoss(.5,true))

// On the shoulder a smaller circumference goes through the patch per
// revolution. Carry that ratio through flight without inventing slip.
function ratio(b,lean,rear,previous,load,dt){
  if(!load)return previous
  const radius=rollingRadius(lean,b.s,b.x,rear)-radialLoss(load,rear)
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
