import {racingLine,lineSlope,lineBend,crestRisk,pace,TOP_SPEED} from './course/line.js'
import {corners,cornerIndex} from './course/guidance.js'
import {FINISH, bank, clamp, curvature, damp, surfaceY, grade, heading, smooth, width, rng, CREST, TURN_IN, PRACTICE_START, BEND_EXIT,
  urban, mountain, guidePost, boundaries, wallEdge, wallTop, camber, roadRelief, vergeObstacles} from './track.js'
import {vergeLoss} from './verge.js'
import {disturb,wakeState} from './wake.js'
import {corneringForce,forkAngle,halfBase,kerbReach,tyreRelief,rollTyres,tyreForces,uprightRearRatio} from './tyres.js'
import {fullCourse} from './events.js'

export const STEP = 1/180
const G = 9.81
const maxLean=Math.atan(17.8/G)
// Suspension extension from laden ride height, in metres.
export const SAG = .035
// Project the contact force along the raked fork, then the spring
// displacement back onto the chassis vertical (260 kg, two 10 N/mm legs).
const forkCompliance=260*Math.sin(forkAngle)*Math.cos(forkAngle)/20000
// Upright road speeds in m/s at 14,000 rpm, with the spacing of
// a crossplane superbike gearbox and a long final drive.
const vmax = [0, 44.2, 52.8, 62.4, 72.8, 83.3, TOP_SPEED]
const cruiseSpeed=81

function bike(s, x,v=62) {
  // Begin with the suspension settled into the rolling start.
  const thrust=v?521/v:0, dive=thrust*.0043
  return { number:0,position:4,s,x,v, vx:v*lineSlope(s), y:surfaceY(s,x), vy:v*grade(s), air:0, wheelLift:0, flight:0, closing:0,
    lean:Math.atan(v*v*lineBend(s)/G), pitch:grade(s), pitchV:0, rollRate:0, bar:0,
    heave:0, heaveV:0, dive, diveV:0, plunge:0, plungeV:0, brace:0, braceV:0, flex:0,flexV:0, nod:0,nodV:0, load:1, sprungLoad:1, sideLoad:0, accel:0, brake:0, gas:1,
    posture:0, postureV:0, fold:0, foldV:0, tuck:1, tuckV:0, crouch:0, settled:0, hips:0, hipsV:0,
    shoulders:0, shouldersV:0, gaze:0, gazeV:0, surge:0, surgeV:0,
    frontSlide:0, rearSlide:0, frontCorner:0, rearCorner:0, frontEdge:0, rearEdge:0, yaw:0, yawV:0,
    frontStep:roadRelief(s+halfBase,x), rearStep:roadRelief(s-halfBase,x),
    ripple:0, rippleV:0, rough:0, rock:0, rockV:0, draft:0, check:0, checkV:0,
    tension:0, breath:0, lungs:0, weight:0, weightV:0, bend:0, bendV:0, reachOut:0, reachOutV:0,
    flutter:0, flutterV:0, chin:0, chinV:0, legOut:0, legOutV:0, legSweep:0,
    forkPulse:0, forkPulseV:0, drivePulse:0, drivePulseV:0, struck:0, nextSite:0,
    patchFront:.515-dive*9.6, patchRear:.485+dive*9.6, frontRatio:1, rearRatio:1, frontArc:0, rearArc:0,
    gear:4, rpm:14000*v/vmax[4], cut:0, power:1, thrust, frontLoad:.515-dive*9.6, cornerGrip:17.8, scrub:0, verge:0, outside:0,
    frontSpeed:v, rearSpeed:v, frontRoll:0, rearRoll:0, landed:0, finish:0,
    clutch:1,launching:0,foot:0,covered:0,guard:0,
    opponent:-1,duelUntil:0,switchAt:0,switchTarget:-1,runUntil:0 }
}
function entrant(number,lead,x,v){
  return {...bike(-30.764+lead,x,v),number,lungs:number,passSide:0,passTarget:-1,yieldTime:0}
}

function fieldState(player,rivals) {
  const race={time:-.5,elapsed:0,wakes:wakeState(),player,rival:rivals[0],rivals,riders:[player,...rivals],
    pressure:0, effort:0, offTime:0,
    sight:0,sightV:0, horizon:0,horizonV:0, tilt:0,tiltV:0, sway:0,swayV:0,
    result:'', gap:0, contacts:0, attention:0, look:-.026, lookV:0, head:0, headV:0, buffet:0, buffetV:0,reach:0,reachV:0, lift:0, liftV:0, following:.926,followingV:0, bump:0}
  rank(race.riders)
  // A pass counts once the entire bike is clear. Keep the last clear
  // order for each pair through wheel-to-wheel swaps and photo finishes.
  race.duels=[]
  const field=race.riders
  for(let i=0;i<field.length;i++)for(let j=i+1;j<field.length;j++){
    const a=field[i],b=field[j],pair=1<<(field.length*i+j)
    race.duels.push({a,b,pair,ahead:a.s>b.s?a.number:b.number,changes:0,touched:false})
  }
  helmet(race,0)
  return race
}

// Flying starts remain useful for practice and reproducible frame checks.
export function rollingStart(){
  return fieldState(bike(-30.764,-.34,60.409),[
    entrant(27,3.374,-1.21,61.737),entrant(8,6.56,1.36,58.68),entrant(64,14.5,.44,60.7)])
}

export const GRID_TIME=8
export const LIGHTS=3
export const HELMET_AT=-5.25
export const onGridCamera=race=>race.standing&&race.time<HELMET_AT
export function standingStart(event=fullCourse,{rivalPace=94,seed=0}={}){
  function grid(number,lead,x){
    return {...bike(event.from+lead,x,0),number,lungs:number,gear:1,rpm:1650,gas:0,power:0,clutch:0,launching:1,
      posture:.72,tuck:0,foot:1,cycle:0,passSide:0,passTarget:-1,yieldTime:0}
  }
  const r=fieldState(grid(0,0,-.45),[grid(27,4.3,-2.22),grid(8,2.15,1.96),grid(64,7.1,.48)])
  Object.assign(r,{event,splits:[],standing:true,time:-GRID_TIME,look:0,following:0,
    rivalPace:clamp(rivalPace,75,98),seed})
  helmet(r,0)
  return r
}

// The selector uses a separate field with the clutch in and no start
// clock. Each rider occasionally clears the engine at their own pace.
export function idleGrid(race){
  gridStep(race,0,true)
}

function gridStep(race,gas,waiting=false){
  const t=waiting?race.elapsed:race.time
  for(const b of race.riders){
    const style=styles[b.number]
    const set=waiting?0:smooth(-3.6,-.7,t+(style?.prepare??0)*3)
    let request=gas
    if(waiting){
      const phase=t*(.81+(style?.prepare??0)*2)+b.number
      request=.38*Math.max(0,Math.sin(phase))**32
    }else if(style){
      const blip=Math.max(0,Math.sin((t+style.shift)*4.3+b.number))**4
      request=(.12+.54*blip)*(1-set)+style.launch*set
    }
    b.gas=damp(b.gas,request,10,STEP)
    b.power=.43*b.gas
    const idle=1650+55*Math.sin(21*t+b.number)
    b.rpm=damp(b.rpm,idle+8060*b.gas,10,STEP)
    // One firing cycle per two crank revolutions. Keep phase continuous
    // when the rider blips the throttle between display frames.
    b.cycle+=b.rpm*STEP*Math.PI/60
    spring(b,'posture',.72-.62*set-.08*b.gas,1.24,.92,STEP)
    spring(b,'tuck',.59*set,1.3,.93,STEP)
    spring(b,'dive',.005*b.postureV-.004*set,3.5,.75,STEP)
    b.frontLoad=.515-9.6*b.dive
    b.lastS=b.s
  }
  follow(race,STEP)
}

export function gridTo(race,target,gas,beforeStep){
  target=clamp(target,race.time,0)
  while(race.time+STEP<=target+1e-9){
    if(race.time+2*STEP>target+1e-9)beforeStep?.()
    race.time+=STEP
    gridStep(race,gas)
  }
  if(target===0)race.time=0
  return Math.max(0,target-race.time)
}

const approach={gas:1,brake:0,steer:0}
export function rollIn(race,seconds,beforeStep){
  const t=clamp(seconds)
  // Integral of smoothstep. At green the clock runs at real speed.
  const target=-.5+t*t*t*(1-.5*t)
  while(race.time+STEP<=target+1e-9&&!race.result){
    if(race.time+STEP*2>target+1e-9)beforeStep?.()
    step(race,race.section?referenceInput(race):approach)
  }
  if(t===1){
    race.time=0
    // Start direct control at the lean carried through the gate.
    if(race.directLean)race.pressure=clamp(race.player.lean/maxLean,-1,1)
  }
  return Math.max(0,target-race.time)
}

export function newRace(){
  const race=rollingStart()
  rollIn(race,1)
  return race
}

// Reproduce the full-throttle approach including tyre loads, suspension,
// rider posture and the other bikes. Keep the cached run independent of retries.
let checkpoint,custom
export function practiceStart(section){
  if(section){
    const {from,to}=section
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to>FINISH||from>=to)throw new RangeError('Invalid practice gates')
    if(custom?.section.from!==from||custom.section.to!==to)custom=sectionApproach(from,to)
    return structuredClone(custom)
  }
  if(!checkpoint)checkpoint=sectionApproach(PRACTICE_START,BEND_EXIT,true)
  return structuredClone(checkpoint)
}

// Run in from up the road so the suspension, gears and rider have settled
// even when the selected gate is halfway through a bend or a jump. Keep
// the last half-second for the moving countdown and time the gate exactly.
function sectionApproach(from,to,fullThrottle=false){
  const r=fullThrottle?newRace():rollingStart()
  if(!fullThrottle&&from>310){
    for(const [i,b] of r.riders.entries()){
      const s=from-260+[0,17,38,62][i],v=.9*pace(s)
      const gear=vmax.findIndex(limit=>v<=limit*.98)
      Object.assign(b,bike(s,racingLine(s),v),{number:b.number,gear,rpm:14000*v/vmax[gear],lungs:b.number})
    }
    rank(r.riders)
  }
  // Quarterbridge preserves the full-throttle run down Bray Hill.
  const advance=race=>step(race,fullThrottle?approach:referenceInput(race))
  // Save the countdown approach near the gate so a retry never has
  // to simulate the long run from the line twice.
  while(r.player.s<from-TOP_SPEED&&!r.result)advance(r)
  const start=structuredClone(r)
  let ticks=0
  while(r.player.s<from&&!r.result){
    advance(r)
    ticks++
  }
  if(r.result)throw new Error('Unable to reach the practice gate')
  for(let i=0;i<ticks-Math.round(.5/STEP);i++)advance(start)
  start.time=-.5
  start.practice=true
  if(!fullThrottle)start.section={from,to}
  // Keep the state at handover for the countdown. The lead-in can be
  // on the opposite side of a chicane to the selected gate.
  start.gate=r.player
  return start
}
function spring(o,k,to,hz,zeta,dt) {
  const omega = 2*Math.PI*hz
  const vel = k+'V'
  o[vel] += ((to-o[k])*omega*omega-2*zeta*omega*o[vel])*dt
  o[k] += o[vel]*dt
}

// It takes a sustained run on a settled bike to get the helmet behind
// the screen. Use the same fraction for drag, the view and the leathers.
export function deepTuck(b){
  return smooth(.25,.91,b.crouch)
}

function dragFor(b,draft=0){
  return (.001075-.000459*deepTuck(b)-draft*.000074)*b.v*b.v+.25
}

function engine(b, gas, brake, draft, dt, rival=false,holding=false) {
  const throttle=gas*(1-brake)
  b.gas = damp(b.gas,throttle,throttle>b.gas?11:15,dt)
  b.brake = damp(b.brake,brake,12,dt)
  b.cut = Math.max(0,b.cut-dt)
  // A smaller rolling radius raises revs in a turn. Select the gear
  // without wheelspin, but let actual shaft speed drive the limiter.
  const gearing=b.rearRatio/uprightRearRatio
  const driveSpeed=b.v*gearing
  const ratio=driveSpeed/vmax[b.gear]
  const contact=b.air===0
  // Downshift on approach while the bike is braking. As the throttle
  // opens, hold the gear through the exit even as the lean decreases.
  const hold=Math.max(smooth(.61,.86,Math.abs(b.lean)),smooth(.12,.46,b.gas))
  const downshift=.88+.026*b.brake-.16*hold
  if(contact && b.cut===0 && ((ratio>.974 && b.gear<6) || (b.gear>1 && driveSpeed<vmax[b.gear-1]*downshift))) {
    b.gear+=ratio>.974?1:-1
    b.cut=.067
  }
  // No. 27 pulls harder in third. The taller fourth gear gives the
  // pursuing bike a chance on exit, before the drag limit.
  const power=521+(rival?styles[b.number].pull*smooth(54,49,b.v):0)
  const torque=.82+.18*smooth(8940,11550,b.rpm)
  const drive=Math.min(rival?11.1:10.7,power/Math.max(1,b.v))*torque
  const lean=Math.abs(b.lean),roll=Math.abs(b.rollRate),bump=Math.abs(b.load-1)
  const tucked=smooth(.78,.98,b.tuck)
  const upright=smooth(.22,.039,lean)*smooth(.28,.035,roll)*smooth(.127,.025,bump)
  // On a sustained run a rider can keep the helmet behind the screen
  // even through a gentle bend. Braking, a hit or a flick breaks the tuck.
  const steady=tucked*smooth(65,71,b.v)*smooth(.72,.45,lean)*smooth(.48,.17,roll)*smooth(.19,.065,bump)
  b.settled=damp(b.settled,steady,steady>b.settled?.39:1.49,dt)
  const target=tucked*Math.max(upright,.83*smooth(.64,.89,b.settled))
  b.crouch=damp(b.crouch,target,target>b.crouch?.59:3,dt)
  const drag=dragFor(b,draft)
  const limit=contact&&b.gear<6?1:smooth(1,.976,b.rearSpeed*gearing/vmax[b.gear])
  // Unload the dogs, then feed torque back through the driveline.
  const shift=smooth(.006,.035,b.cut)*smooth(.067,.045,b.cut)
  b.power=b.gas*limit*(1-shift)
  // Feed in clutch torque as the driven plate catches the crank. At
  // launch rpm the grip limit moves rearward with suspension transfer.
  if(contact&&b.v<3.5)b.launching=1
  if(b.launching){
    const bite=smooth(1650,3500,b.rpm)
    const target=Math.max(smooth(2.5,5,b.v),bite*smooth(0,.15,b.gas))
    b.clutch=holding?0:damp(b.clutch,target,6.4,dt)
    b.foot=1-smooth(.25,5.7,b.v)
    if(b.v>vmax[1]*.7){b.launching=0;b.clutch=1}
  }
  const engineDrag=1.5*(1-b.gas)*smooth(3.5,6,b.v)
  const engineForce=b.clutch*(b.power*drive-engineDrag)
  // Soft ground adds rolling resistance only while in contact.
  const loose=contact?b.verge:0
  const resistance=loose*(1.4+.04*b.v)*smooth(0,6,b.v)
  const lateral=G*Math.tan(b.lean)
  const request=engineForce-(12.1-drag-1.5)*b.brake
  // At walking pace the brakes can also hold against a downhill grade.
  const gravity=G*(contact?grade(b.s,b.x):b.vy/Math.max(1,b.v))
  const braking=Math.max(0,b.v/dt-drag-gravity-resistance)
  const {force,frontBrake,grip,front,rear,excess}=tyreForces(b,Math.max(-braking,request),lateral,dt)
  // The front brake compresses the fork in addition to the load
  // transferred from the rear. Engine braking only transfers load.
  spring(b,'plunge',frontBrake*forkCompliance,3.55,b.plungeV<0?.86:.72,dt)
  b.thrust=force-resistance
  b.accel = Math.max(-b.v/dt,b.thrust-drag-gravity)
  const previousSpeed=b.v
  b.v = Math.max(0,b.v+b.accel*dt)

  // Tyre speeds in metres per second at the tread. In flight the
  // motor only has to spin the rear wheel and driveline. The opposite
  // torque raises the nose under power and lowers it on the brakes.
  const speed=Math.min(b.v,58)
  // At touchdown the tread meets the road one step before the damper
  // develops load. A rebounding rear wheel can miss the surface alone.
  if(contact&&(!b.sprungLoad||b.load>b.frontLoad)){
    // Slip builds under torque. The rear takes longer to regain road
    // speed than the free front wheel after a landing or a gear change.
    const rearSlip=speed*(rear*(.017+.054*b.rearSlide)+clamp(excess/8,-1,1)*.044)
    // Relax slip relative to the road. Filtering absolute wheel speed
    // makes a powered tyre roll more slowly than the bike on launch.
    b.rearSpeed=Math.max(0,b.v+damp(b.rearSpeed-previousSpeed,rearSlip,36,dt))
    const scrub=Math.hypot(force,lateral)/Math.max(.1,grip)
    const noise=Math.max(smooth(.72,1.14,scrub),b.frontSlide,b.rearSlide)
    b.scrub=damp(b.scrub,noise*smooth(0,.45,b.load),27,dt)
  }else {
    b.scrub=0
    const rear=Math.max(0,b.rearSpeed+(engineForce*7.6-14*b.brake-.43)*dt)
    b.pitchV+=.0067*(rear-b.rearSpeed)
    b.rearSpeed=rear
  }
  // Each wheel can still be free with the other on the ground.
  if(b.frontLoad>0){
    b.frontSpeed=Math.max(0,b.v+damp(b.frontSpeed-previousSpeed,front*speed*(.034+.07*b.frontSlide),48,dt))
  }else{
    const front=Math.max(0,b.frontSpeed-(.45+132*b.brake)*dt)
    b.pitchV+=.0038*(front-b.frontSpeed)
    b.frontSpeed=front
  }
  const shaft=14000*b.rearSpeed*gearing/vmax[b.gear]
  const free=1650+(b.launching?8060*b.gas:0)
  // The clutch drags the crank down at bite. The revs recover as
  // the driven plate comes up to speed, until the plates lock.
  const slip=Math.max(0,free-Math.max(1650,shaft))
  b.rpm=damp(b.rpm,Math.max(shaft,free-.27*b.clutch*slip),29,dt)
  b.frontRoll-=b.frontSpeed*dt
  b.rearRoll-=b.rearSpeed*dt
}

// Steering works with the lean of the combined mass over the contact
// patches. As the tyres roll onto the shoulder the patches move inwards.
// Balance the 57 cm centre of mass about the mean arc of the two treads.
const crown=.082,arm=.57-crown
// The rear tyre has a broader crown. The two tread profiles lift
// the axles about 28 mm either side of the mean rise at 60 degrees.
const frameDive=(b,angle)=>b.dive-(.028*(1/Math.cos(angle)-1)+.5*b.plunge)/halfBase
const frameHeave=b=>b.heave-.5*b.plunge
// The rider carries about a quarter of the weight, with more travel
// at the shoulders than at the saddle.
const massShift=(hips,shoulders)=>.035*hips+.03*shoulders
const roadTilt=b=>Math.atan(bank(b.s)-.008*b.x)
function chassisLean(b,hips=b.hips,shoulders=b.shoulders,slope=roadTilt(b)){
  const shift=massShift(hips,shoulders)
  return b.lean+Math.asin(crown*Math.sin(b.lean+slope)/Math.hypot(arm,shift))-Math.atan(shift/arm)
}

// Leave room for the inside peg at 58 degrees to the road. Invert the
// same balance to find the load angle the rider can ask for. Compression
// uses up clearance, hanging off buys more turn for the same bike angle.
function clearPegs(b,target){
  // Under braking the leading edge of the belly pan just behind
  // the front wheel can run out of room before the footrest.
  const nose=b.heave+.35*b.dive-.75*b.plunge
  const side=Math.sign(target),limit=1.014+Math.min(0,b.heave,1.55*nose)
  const s=Math.sin(limit),c=Math.cos(limit)
  const shift=side*massShift(b.hips,b.shoulders)
  const load=Math.atan2(arm*s+shift*c,arm*c-shift*s+crown)
  return side*Math.min(Math.abs(target),load-side*roadTilt(b))
}

function guidedLean(b,sideSpeed,g,gravityAssist){
  const {s,v,x,vx}=b
  // Read the line ahead, allowing time for countersteer and roll. At
  // the apex the inside bike needs more lean than the bike running wide.
  const lead=.29
  const ahead=s+lead*(v+.5*lead*b.accel)
  const speed=Math.max(0,v+lead*b.accel)
  const bend=lineBend(ahead),error=x-racingLine(s)
  const target=v*lineSlope(s)+sideSpeed
  const turn=v*v*lineBend(s)
  const mismatch=g*Math.tan(b.lean)+gravityAssist-turn
  // When the player tips away from the bend's natural lean, allow
  // more time to arrest the drift and ease into the correction limit.
  const leadOut=.21+(b.number?0:.14*smooth(1,4,Math.abs(mismatch)))
  const change=(target-vx-leadOut*mismatch)*3.1
  const correction=b.number?clamp(change,-7,7):5.4*Math.tanh(change/5.4)
  const aim=clamp(speed*speed*bend/(1-bend*error)+correction-gravityAssist,-17.8,17.8)
  // Ease excessive lean as a loaded front starts to push. Rolling
  // off the brake restores turning room before the rider tips in again.
  return Math.atan(aim/g)*(1-.081*b.frontSlide)
}

function steer(b,input,dt,direct=false){
  const {s,v,x,vx}=b
  const k=curvature(s),g=G*Math.cos(b.pitch)
  // At walking pace the tyres resist crossfall and the rider balances
  // the bike. Do not amplify a tiny lateral velocity into a launch yaw.
  const across=clamp(vx/Math.max(4,v),-.45,.45),forward=Math.sqrt(1-across*across)
  const demand=v*v*forward*k/Math.max(.25,1-k*x)
  const gravityAssist=-G*bank(s,x)*smooth(0,5,v)
  // The front patch moves out from under the rider to start a roll.
  // Account for that motion when judging where the bike is headed.
  const lever=.21*smooth(3,13,v)
  const target=direct?input*maxLean:guidedLean(b,input-lever*b.rollRate,g,gravityAssist)
  const lean=clearPegs(b,target)*smooth(0,7,v)
  const rate=2.24-.72*smooth(33,69,v)
  const request=rate*Math.tanh((lean-b.lean)*6.7/rate)
  const limit=Math.min(20,9.8+2.6*Math.max(0,b.rollRate*(b.rollRate-request)))
  const torque=limit*Math.tanh(18*(request-b.rollRate)/limit)
  // Bar torque needs a loaded front contact patch. A light front over
  // a rise can still steer, but lifting it leaves only roll inertia.
  // Lateral stiffness falls more slowly than normal load. Even a lightly
  // loaded tyre can still arrest a roll as the road falls away on exit.
  const authority=smooth(0,.47,b.load)*Math.sqrt(clamp(b.frontLoad/.11))*(1-.56*b.frontSlide)
  const rollAccel=torque*authority
  if(!b.air)b.rollRate+=rollAccel*dt
  else b.rollRate*=Math.exp(-2.78*dt)
  b.lean=clamp(b.lean+b.rollRate*dt,-1.096,1.096)
  const camber=g*Math.tan(b.lean)
  const steerAngle=2*halfBase*camber/Math.max(80,v*v)
  // The tail steps out under power. Align the bars with the direction
  // of travel and let yaw inertia carry through the catch.
  const drift=Math.sin(b.lean)*(.126*b.rearSlide-.079*b.frontSlide)
  if(b.air)b.yaw+=b.yawV*dt
  else spring(b,'yaw',drift*smooth(0,.43,b.load),2.56,.73,dt)
  b.bar=damp(b.bar,b.air?0:steerAngle-.71*b.yaw-rollAccel*1.21/Math.max(430,v*v),26,dt)
  // In free flight only the road turns. The bike keeps its heading.
  const lateral=b.air?0:corneringForce(b,camber,steerAngle,lever*rollAccel)
  const turn=b.air?0:lateral+gravityAssist
  b.vx+=((turn-demand)*forward+across*b.accel)*dt
  b.vx=clamp(b.vx,-v*.37,v*.37)
  b.x+=b.vx*dt
  return lateral
}

// At sustained lateral load, the wheels point slightly further into
// the corner than the direction of travel. The carcass flexes even
// before the tyres break traction. The effect fades as they unload.
export function slip(b) {
  const lateral=Math.tan(b.lean)
  // Use the load on the chassis. Unloading one tyre at full extension
  // must not instantly rotate both contact patches across a kerb.
  return b.yaw+lateral*(.012+.008*lateral*lateral+.012*b.scrub)*smooth(.034,.87,b.sprungLoad)
}

// At high shaft speeds the damper valves open. Sharp edges move the
// wheel more than the chassis. Rebound is more restricted than bump.
function damper(speed){
  const knee=speed>0?.46:.72
  return speed*(.32+.68*knee/(knee+Math.abs(speed)))
}

// The elastomer at the end of the stroke stiffens near full
// compression. Any remaining wheel movement lifts the sprung frame.
function bumpStop(compression,limit,rubber){
  const squeeze=Math.max(0,compression-(limit-rubber))
  return squeeze*squeeze/(rubber+squeeze)
}

// Resolve millimetre-scale motion separately from weight transfer. A
// ridge reaches the fork first. Each damper reacts to relative velocity
// across it, then the springs bring the frame back to ride height.
function roadInput(b,tilt,dt){
  const dx=halfBase*b.vx/Math.max(1,b.v)
  const touch=smooth(.033,.66,b.load)
  // Both tyres meet the same broken edge a wheelbase apart.
  const ahead=b.s+halfBase,behind=b.s-halfBase
  const frontEdge=Math.abs(b.x+dx)-width(ahead),rearEdge=Math.abs(b.x-dx)-width(behind)
  const f=smooth(.02,.3,frontEdge),r=smooth(.02,.3,rearEdge)
  b.frontEdge=f?f*vergeLoss(ahead,b.x+dx,frontEdge):0
  b.rearEdge=r?r*vergeLoss(behind,b.x-dx,rearEdge):0
  const edge=Math.max(frontEdge,rearEdge)>-kerbReach
  const angle=chassisLean(b)+roadTilt(b)
  const yaw=edge?dx/halfBase+slip(b):0
  const offset=halfBase*yaw
  const fStep=edge?tyreRelief(ahead,b.x+offset,angle,false,null,yaw):roadRelief(ahead,b.x+dx)
  const rStep=edge?tyreRelief(behind,b.x-offset,angle,true,null,yaw):roadRelief(behind,b.x-dx)
  const front=b.frontLoad>0?fStep*touch:0
  const rear=b.load>b.frontLoad?rStep*touch:0
  const pitch=halfBase*b.rockV
  const df=damper((front-b.frontStep)/dt-b.rippleV-pitch)
  const dr=damper((rear-b.rearStep)/dt-b.rippleV+pitch)
  b.frontStep=front
  b.rearStep=rear
  const previous=b.rippleV
  b.rippleV+=dt*(13.7*df+11.9*dr)
  b.rockV+=dt*(20.4*df-18.9*dr)
  spring(b,'ripple',.5*(front+rear),3.15,.17,dt)
  spring(b,'rock',(front-rear)/(2*halfBase),3.72,.18,dt)
  // Measure suspension stroke along the chassis. At the bump stop,
  // a step under one tyre raises and pitches just that end of the bike.
  const up=Math.cos(angle)
  const height=b.heave+b.ripple+b.wheelLift/up
  const bias=halfBase*(Math.sin(b.pitch-tilt)/up+Math.sin(b.dive+b.rock))
  const fork=fStep/up-height-bias+b.plunge,swing=rStep/up-height+bias
  const nose=bumpStop(fork,.078,.006),tail=bumpStop(swing,.07,.012)
  b.ripple+=.5*(nose+tail)
  b.rock+=(nose-tail)/(2*halfBase)
  // Unload each tyre separately over the last few mm of extension.
  if(edge){
    const rearLoad=(b.load-b.frontLoad)*smooth(.008,0,-up*(swing+SAG))
    b.frontLoad*=smooth(.008,0,-up*(fork+SAG))
    b.load=b.frontLoad+rearLoad
  }
  // Course limits depend on where the wheels are, regardless of grip.
  const share=b.load?b.frontLoad/b.load:0
  b.outside=b.load?f*share+r*(1-share):0
  b.verge=b.load?b.frontEdge*share+b.rearEdge*(1-share):0
  // Mean vertical speed through the saddle. A single sharp joint
  // shouldn't put the rider on the pegs like a run of bumps does.
  b.rough=damp(b.rough,Math.min(.25,Math.abs(b.rippleV)),1.8,dt)
  return (b.rippleV-previous)/dt
}

// The contact patch takes up both normal and lateral load over time.
const loadRate=52

// Spring and damper reaction per unit mass, with a progressive bump stop.
// An extended fork cannot push on the road across an air gap.
function suspension(height,speed){
  if(height>SAG)return 0
  const rate=390
  const damping=2*(speed<0?.68:1.1)*Math.sqrt(rate)
  const stop=Math.max(0,-height-.039)
  return Math.max(0,G-rate*height+15000*stop*stop-(damping+1500*stop)*speed)
}

function travel(b,race,dt,lateral,rival=false) {
  const s=b.s
  const speed=Math.sqrt(Math.max(0,b.v*b.v-b.vx*b.vx))
  // Station already includes the climb. Only the vertical component
  // of a free trajectory needs projecting back onto the road.
  const rise=grade(s,b.x)
  const horizontal=b.flight>0?Math.sqrt(Math.max(0,speed*speed-b.vy*b.vy)):speed/Math.hypot(1,rise)
  b.s+=horizontal*Math.hypot(1,rise)*dt/Math.max(.25,1-curvature(s)*b.x)
  const finish=race.event?.to??FINISH
  if(!b.finish && b.s>=finish) b.finish=race.time+dt*(finish-s)/(b.s-s)
  const road=surfaceY(b.s,b.x)
  const slope=grade(b.s,b.x,b.vx/Math.max(1,horizontal))
  const vertical=horizontal*slope

  // On the visible bike the axle that lands first loads just its own
  // damper. The difference in reactions pitches the other end down.
  const tilt=Math.atan(slope)
  const velocity=b.vy+b.heaveV
  const landing=rival?smooth(.01,.12,b.landed):0
  let support=b.air>0?0:suspension(b.heave,b.heaveV)
  let moment=0,frontShare
  if(landing&&!b.air){
    const height=b.heave+b.wheelLift
    const bias=halfBase*Math.sin(b.pitch+b.dive-Math.atan(grade(s,b.x)))
    const pitchSpeed=halfBase*(b.pitchV+b.diveV)
    const rear=suspension(height-bias,b.heaveV-pitchSpeed)
    const front=suspension(height+bias,b.heaveV+pitchSpeed)
    support+=landing*(.5*(rear+front)-support)
    moment=.5*halfBase*(front-rear)
    if(front+rear>0)frontShare=front/(front+rear)
  }
  // Resolve the spring reaction along the leaned chassis. Cornering
  // adds to compression, while grip depends on normal load alone.
  if(support>0){
    const bank=roadTilt(b)
    const angle=chassisLean(b,b.hips,b.shoulders,bank)+bank
    const extra=lateral*Math.sin(angle)-G*b.sprungLoad*(1-Math.cos(angle))
    b.sideLoad=damp(b.sideLoad,extra,loadRate,dt)
    support=Math.max(0,support-b.sideLoad)
  }else b.sideLoad=0
  const vy=velocity+(support-G)*dt
  const offset=b.y+b.heave+(velocity+vy)*.5*dt-road

  // The wheel plane can still be above the road with one tyre down.
  // Keep its centre continuous as the last wheel leaves or the first lands.
  const split=halfBase*Math.sin(b.pitch+b.dive-tilt)
  b.wheelLift=Math.max(0,offset-SAG)
  const extended=rival&&b.wheelLift>0
  b.air=extended?Math.max(0,b.wheelLift-Math.abs(split)):b.wheelLift
  b.y=road+b.wheelLift
  b.heave=Math.min(SAG,offset)
  b.vy=b.air>0?vy:vertical
  b.heaveV=vy-b.vy
  b.landed*=Math.exp(-12*dt)
  b.closing=!b.air&&b.flight>.1?Math.max(0,-b.heaveV):0
  if(b.closing)b.landed=clamp(b.closing/6)
  b.flight=b.air>0?b.flight+dt:0
  // The contact patches carry spring and damper reaction. Filtering
  // the short impact spike keeps one hard landing from granting a
  // whole frame of unlimited grip. There is no grip in free flight.
  b.sprungLoad=b.air?0:damp(b.sprungLoad,Math.min(3,support/G),loadRate,dt)
  b.load=b.sprungLoad

  if(support>0||(!rival&&b.air>0&&Math.abs(split)>b.air&&vy<vertical)){
    const rate=b.pitchV
    spring(b,'pitch',tilt,3.5+3.8*smooth(.045,.094,Math.abs(split)-offset),.83,dt)
    if(landing){
      // Pitch inertia per unit mass, including the rider on the pegs.
      const change=landing*(rate+moment*dt/.43-b.pitchV)
      b.pitchV+=change
      b.pitch+=change*dt
    }
  }else{
    // Carry the actual pitch rate at release. The wheels and airflow
    // can still rotate the chassis after it leaves the road.
    const direction=Math.atan2(vy,horizontal)
    const drag=b.v*b.v*.000536
    // No. 27 keeps the chest low over the screen in flight.
    const trim=extended?.026:.105
    b.pitchV+=dt*drag*(direction-b.pitch-trim-.65*b.pitchV)
    b.pitch+=dt*b.pitchV
  }
  // With a 1.412 m wheelbase and a 57 cm centre of mass, 1 g at
  // the road transfers about 40% of the weight between axles.
  const transfer=clamp(b.thrust*.0043,-.05,.043)
  const dive=b.dive
  spring(b,'dive',transfer,3.55,b.diveV>0?.86:.72,dt)
  // When the springs extend off the lip, the wheels move away from
  // the chassis. Releasing drive sag must not rotate it in midair.
  if(extended&&!support)b.pitch+=dive-b.dive
  b.frontLoad=clamp(.515*b.load-b.dive*9.6,.025*b.load,.97*b.load)
  if(frontShare!==undefined)b.frontLoad+=landing*(frontShare*b.load-b.frontLoad)
  // Even the filtered load belongs entirely to the tyre on the road.
  if(rival&&(!support||landing||extended)&&offset+Math.abs(split)>SAG)b.frontLoad=split>0?0:b.load

  // Read the approaching change in gradient and take weight on the
  // pegs before the front goes light. Keep the legs ready in flight.
  const style=styles[b.number]
  const lead=style?.prepare??0
  const entry=lead?grade(b.s+lead*horizontal,b.x+lead*b.vx):slope
  const ahead=lead+.26
  const fall=horizontal*(entry-grade(b.s+ahead*horizontal,b.x+ahead*b.vx))/.26
  const ready=(rival?.84:.68)*smooth(.68*G,1.24*G,fall)
  // Let the bike move under bent knees on rough straights. Settle
  // back onto the seat to hang off as the corner tightens.
  const bumps=.78*smooth(.055,.103,b.rough)*smooth(.79,.24,Math.abs(b.lean))
  // Rise quickly on the pegs, but let the knees bend progressively
  // as the wheels come back under load. Keep some travel for impact.
  const stand=rival&&b.air?1:Math.max(bumps,ready,smooth(0,.145,b.air))
  spring(b,'brace',stand,stand>b.brace?1.62:1.15,.97,dt)
  // Reach over the tank as the flight path turns down relative to the
  // frame. A change of road slope under free wheels cannot move the rider.
  const approach=b.pitch-Math.atan2(vy,horizontal)
  const fold=smooth(.006,.048,approach)
  spring(b,'fold',b.brace*fold,rival?1.85:1.38,.935,dt)
  // The arms take up deceleration before the rider can sit up. Dipping
  // the clutch or unloading the gearbox briefly releases the pull.
  spring(b,'surge',b.air?0:clamp(-.0047*b.accel,-.035,.055),2.67,.73,dt)
  const braking=(.74*b.brake+.26*smooth(1.9,9,-b.accel))*smooth(2,13,b.v)*smooth(.05,.42,b.load)
  // Open the elbows and lift the chest clear of the tank on the pegs.
  const upright=Math.max(braking,.6*bumps)
  spring(b,'posture',upright,upright>b.posture?1.52:.97,.96,dt)
  const launch=b.launching?.59*smooth(21,8,b.v)*b.gas:0
  spring(b,'tuck',launch+smooth(.24,.94,b.gas)*smooth(16,46,b.v)*(1-.71*b.brace),1.15,.93,dt)

  // Shift across the saddle in anticipation of the coming load. Average
  // the bend over a length of road so a kink doesn't snap the hips over.
  const turn=heading(b.s+b.v*.82)-heading(b.s+.28*b.v)
  const expected=Math.atan(b.v*turn/(.54*G))
  const angle=b.lean+.118*b.rollRate
  const setup=.48*smooth(.02,.54,Math.abs(expected))*(1-smooth(.51,.86,Math.abs(angle)))
  const across=Math.sin(angle+(expected-angle)*setup)
  const seat=across*(.21+.79*smooth(.02,.77,Math.abs(across)))*(1-.75*b.brace)
  spring(b,'hips',seat,Math.abs(seat)>Math.abs(b.hips)?(style?.shift??1.61):1.18,.96,dt)
  // The shoulders trail the hips, then stay inside as the bike comes
  // up underneath the rider. Eyes look further through the corner.
  // Stay over the front contact patch as the rear moves out. The
  // pelvis follows the saddle while the shoulders resist its rotation.
  const shoulder=.69*b.hips+.31*Math.sin(b.lean)-.037*b.rollRate-.43*b.yaw-.052*b.yawV
  spring(b,'shoulders',shoulder,2.03,.92,dt)
  const exit=clamp(heading(b.s+b.v*1.55)-heading(b.s),-1.04,1.04)
  spring(b,'gaze',exit+.071*expected+.032*b.rollRate-b.yaw,1.83,.9,dt)
  // Shoulders keep moving as the suspension takes the load. The
  // helmet follows through the neck, independently of wheel travel.
  const buzz=roadInput(b,tilt,dt)
  b.flexV+=.43*(support-G+buzz)*dt
  spring(b,'flex',0,2.11,.97,dt)
  spring(b,'nod',b.flex,2.42,.95,dt)
}

// Pelvis displacement from the saddle. Fold the legs on the way down,
// leaving the last part of the stroke for the load through the pegs.
export function seatLift(b) {
  return (.066-.74*b.ripple)*b.brace-.034*b.fold-.16*b.flex
}

// Only the following rider gets the tow. It falls away as soon as
// the rider pulls out of the narrow wake to pass.
function tow(gap,dx){
  return smooth(26,2,gap)*smooth(0,2,gap)*smooth(.69,.16,Math.abs(dx))
}

const styles={
  27:{pull:77,prepare:.11,shift:1.61,pace:.94,corner:.94,bias:-.26,space:1.08,entry:-.32,cover:.71,cutback:.95,launch:.91,reaction:.145},
  8:{pull:56,prepare:.155,shift:1.46,pace:.937,corner:.954,bias:.37,space:1.22,entry:-.11,cover:.38,cutback:.62,launch:.78,reaction:.193},
  64:{pull:66,prepare:.085,shift:1.78,pace:.935,corner:.932,bias:.07,space:1.02,entry:.29,cover:.87,cutback:.24,launch:.97,reaction:.122}
}

// Balance drive and braking around the speed profile. Ease off before
// a crest rather than spinning up the unloaded rear tyre.
function driveAt(b,ratio){
  const s=b.s,v=b.v
  // Carry speed through a fast kink. Coming out of the bubble adds
  // drag, but only the approaching corner should demand the brakes.
  const cruise=cruiseSpeed*ratio
  const carry=(v-cruise)*smooth(cruiseSpeed-5,cruiseSpeed,v)
  const limit=cruise+Math.max(carry,(TOP_SPEED-cruiseSpeed)*ratio*deepTuck(b))
  const goal=Math.min(limit,pace(s)*ratio)
  const next=Math.min(limit,pace(s+.28*v)*ratio)
  const accel=(next-goal)/.28
  const request=accel+(goal-v)*3.8+9.81*grade(s)
  const coast=dragFor(b)+1.5
  const power=Math.min(10.7,521/Math.max(1,v))*.93+1.5
  const release=smooth(6,12,-v*(grade(s+v*.33)-grade(s+v*.08))*4)
  const gas=clamp((request+coast)/power)*(1-.31*release)*(1-.65*smooth(.02,.1,b.flight))
  const brake=clamp(-(request+coast)/(12.1-coast))
  return {gas,brake}
}

function steeringEffort(b){
  const k=lineBend(b.s+.3*b.v)
  // A slow, tight turn still takes bar input even at modest lean.
  // Keep that input in the turn so holding it does not cut the kerb.
  const speed=Math.max(b.v,22)
  return Math.sign(k)*smooth(2.7,9.5,Math.abs(k)*speed**2)*smooth(.0022,.009,Math.abs(k))
}
export function referenceInput(race,ratio=.905){
  const p=race.player
  const drive=driveAt(p,ratio)
  let line=assistedLine(p,race.rivals)
  for(const o of race.rivals){
    const gap=o.s-p.s,closing=p.v-o.v
    if(gap< -3||gap>12)continue
    // Maintain a lane through a change of direction. Move further
    // off the ideal line only when the assist leaves too little space.
    const dx=p.x-o.x,side=Math.sign(dx)
    const room=side*(dx+.43*(p.vx-o.vx))
    const overlap=smooth(3.1,1.4,Math.abs(gap-.62*closing))
    if(overlap&&Math.abs(dx)>.32){
      const laneEdge=o.x+side*1.26+.34*(o.vx-p.vx)
      line+=side*overlap*clamp(side*(laneEdge-line),0,.95)
    }
    if(gap<=0)continue
    const risk=closing>0&&gap>2.05?smooth(.98,.19,room)*smooth(1.23,.35,(gap-2.05)/closing):0
    const cross=smooth(.5,1.6,gap)*smooth(2.55,1.7,gap)*smooth(.91,0,room)
    drive.gas*=1-Math.max(risk,cross)
    drive.brake=Math.max(drive.brake,risk*clamp(o.brake+.18*closing))
  }
  return {...drive,steer:clamp(steeringEffort(p)+.45*(line-p.x),-1,1)}
}

// Let the assist share an apex. Don't centre on a wheel that
// will still be alongside on the inside when we tip in.
function assistedLine(p,rivals){
  const line=racingLine(p.s)
  const bend=lineBend(p.s+.65*p.v)*p.v*p.v,side=Math.sign(bend)
  if(Math.abs(bend)<3)return line
  let leave=0
  for(const o of rivals){
    const gap=o.s-p.s
    if(Math.abs(gap)>5||side*(o.x-p.x)<.3)continue
    const overlap=smooth(4.6,1.5,Math.abs(gap+.6*(o.v-p.v)))
    // Set up wide before outbraking a rider on the inside. Once
    // alongside, leave the rider in control of the exit line.
    const approach=smooth(.1,.4,Math.min(p.brake,o.brake))*smooth(1,2,p.v-o.v)
    const space=1.38+.78*approach*smooth(0,1.65,gap)
    const room=side*(o.x-racingLine(o.s))
    leave=Math.max(leave,overlap*clamp(space-room,0,.95))
  }
  return line-side*leave*smooth(3,9,Math.abs(bend))
}

function steeringAssist(race){
  const {player:p,effort,pressure,rivals}=race
  const offset=assistedLine(p,rivals)-p.x
  const correction=clamp(.94*offset,-1.78,1.78)
  let gain=1-.81*Math.abs(effort)
  // Holding a tight turn can use the full steering range. Keep
  // authority to arrest an outward drift towards a rider alongside.
  if(offset*effort>0&&effort*pressure>.6){
    const side=Math.sign(effort)
    for(const o of rivals){
      const across=side*(p.x-o.x)
      if(across<.3||Math.abs(p.s-o.s)>5)continue
      const lane=across+.7*side*(p.vx-o.vx)
      const overlap=smooth(2.75,1.18,Math.abs(p.s-o.s+.42*(p.v-o.v)))
      gain=Math.max(gain,2.6*overlap*smooth(1.65,.85,lane)*smooth(.6,.97,effort*pressure))
    }
  }
  return clamp(correction*gain,-1.78,1.78)*smooth(2,11,p.v)
}

// Only the strongest wake reaches a following bike. Never stack tows.
function draftFor(b,field){
  let draft=0
  for(const other of field){
    const gap=other.s-b.s
    if(gap>0&&gap<26)draft=Math.max(draft,tow(gap,b.x-other.x))
  }
  return draft
}

// Compare lanes relative to the moving racing line. Two riders tipping
// into the same bend aren't cutting across each other.
function lane(o,centre,t){
  const drift=o.vx-o.v*lineSlope(o.s)
  return centre+o.x-racingLine(o.s)+clamp(t*drift,-.65,.65)
}

// Check the whole approach, including a quicker third bike coming
// through from behind before we draw level with the leader.
function passRoom(b,lead,field,centre,x,t,outer,inner){
  let space=Math.min(x-outer,inner-x)
  for(const o of field){
    if(o===b||o===lead)continue
    const gap=o.s-b.s,closing=b.v-o.v
    const at=closing?clamp(gap/closing,0,t):t
    if(Math.abs(gap-at*closing)>3.6)continue
    const reach=lane(o,centre,Math.min(.75,at))+.38*Math.sin(o.lean)
    // A gap beyond a bike already alongside cannot be reached
    // without crossing its wheels.
    if(Math.abs(gap)<2.05&&(x-reach)*(b.x-o.x)<0)return -Infinity
    space=Math.min(space,Math.abs(x-reach)-.97)
  }
  return space
}

// No. 27 favours a wider setup to square off the exit. No. 64 takes
// the short line, while No. 8 leaves a wider passing lane. Commit to
// one defensive move before turn-in, never track a challenger across
// the road or lunge across a front wheel that is already alongside.
function entryLine(b,field,c,style,unload,dt){
  if(!c||b.s>=c.apex||c.turn-b.s>2.65*b.v){
    b.guard=0
    return 0
  }
  const eta=(c.turn-b.s)/Math.max(1,b.v)
  const setup=smooth(.27,.84,c.angle)*smooth(2.65,1.14,eta)*smooth(c.apex,c.turn,b.s)
  if(setup&&eta>.38&&b.covered!==c.apex&&!b.air&&unload<.12){
    let threatened=false,clear=true
    for(const o of field){
      if(o===b)continue
      const gap=b.s-o.s,closing=o.v-b.v
      const overlap=gap-2.05
      const inside=c.side*(o.x-b.x+.4*(o.vx-b.vx))
      if(Math.abs(gap)<4.6||gap>0&&overlap<.9*closing||gap<0&&gap>-10&&b.passTarget===o.number)clear=false
      if(gap>0&&gap<10&&inside>.65&&overlap<1.6*closing)clear=false
      // A rider who has already traded places gets covered earlier.
      const known=b.opponent===o.number
      if(gap<21&&overlap>0&&closing>(known?.21:.45)&&overlap<closing*(eta+1.24)+(known?2.3:0)&&
         Math.abs(inside)<1.26)threatened=true
    }
    if(clear&&threatened)b.covered=c.apex
  }
  b.guard=damp(b.guard,b.covered===c.apex?c.side*style.cover:0,3.7,dt)
  return setup*(c.side*style.entry+b.guard)*(1-unload)
}

// When the leading bike protects the apex, hang back on a wider arc
// and square off the exit. Only cross behind it with both wheels clear.
// The normal traffic and kerb checks still have the last word.
function switchback(b,field,c,style,unload){
  if(!c||c.angle<.52||b.air||unload>.1||b.covered===c.apex||b.s<c.turn-1.35*b.v)return 0
  const side=c.side
  if(b.switchAt!==c.apex){
    if(b.s>=c.turn||b.passSide||b.yieldTime||b.brake<.12)return 0
    let lead
    for(const o of field){
      if(o===b||o.finish)continue
      const gap=o.s-b.s
      if(gap< -6||gap>Math.min(14,.37*b.v+3))continue
      // A third front wheel in the pocket rules out a crossover.
      if(lead||gap<4)return 0
      lead=o
    }
    if(!lead)return 0
    const inside=side*(lead.x-racingLine(lead.s))
    if(inside<.42&&side*lead.guard<.2&&lead.number!==b.opponent)return 0
    b.switchAt=c.apex
    b.switchTarget=lead.number
  }
  const lead=field.find(o=>o.number===b.switchTarget)
  if(field.some(o=>o!==b&&o!==lead&&Math.abs(o.s-b.s)<5))return 0
  const gap=lead.s-b.s
  const room=smooth(2.55,4.85,gap-.42*Math.max(0,b.v-lead.v))*smooth(18,10,gap)
  const approach=smooth(c.turn-1.35*b.v,c.turn,b.s)
  const cross=smooth(c.turn+.46*(c.apex-c.turn),c.apex+.26*(c.exit-c.apex),b.s)
  return side*style.cutback*room*approach*(1.83*cross-1)*smooth(c.exit,c.apex,b.s)
}

// Steer within the nearer road edges. Look two samples further
// ahead for an inside lane that will narrow before a pass is over.
const passingMargin=.46
function roadRoom(b,centre){
  const s=b.s
  let inner=Infinity,outer=-Infinity,insideLeft=Infinity,insideRight=Infinity
  let clearRun=true,nearLeft,nearRight
  for(let j=0;j<=6;j++){
    const u=s+j*.31*b.v
    // A crest can remove the steering load for both riders. Reserve
    // landing room while the tyres are still carrying the bike.
    const crest=crestRisk(u,b.v)
    const edge=width(u)-1.25-.66*crest
    const shift=centre-racingLine(u)
    // Account for the rider leaning towards the inside verge.
    const lateral=lineBend(u)*b.v*b.v
    const right=shift+edge-.42*smooth(6,14,lateral)
    const left=shift-edge+.42*smooth(6,14,-lateral)
    if(Math.abs(lateral)>5||crest>.1)clearRun=false
    if(j>=2&&lateral>4)insideRight=Math.min(insideRight,right)
    if(j>=2&&lateral< -4)insideLeft=Math.min(insideLeft,-left)
    if(j<=4){
      inner=Math.min(inner,right)
      outer=Math.max(outer,left)
      if(j===2){nearLeft=outer;nearRight=inner}
    }
  }
  return {inner,outer,nearLeft,nearRight,insideLeft,insideRight,clearRun}
}

// Judge a braking point once, before turn-in. A rider tucked
// behind another bike is more likely to misread the marker and check up.
// Key the decision to the rider and corner so a replay or restart
// from a saved tick never consumes a different random sequence.
function raceEffort(b,race,c,style,unload){
  const s=b.s,v=Math.max(1,b.v)
  let effort=(race.rivalPace-94)*.01
  if(c&&s>=c.turn-3.2*v){
    if(b.judged!==c.apex){
      b.judged=c.apex
      const draw=rng(race.seed^Math.imul(2654435761,c.apex+b.number))
      const error=draw()<.08+.18*b.draft
      b.entryError=error?-.025-.022*draw():.014*(2*draw()-1)
    }
    const approach=smooth(3.2,1.35,(c.turn-s)/v)*smooth(c.exit,c.apex,s)
    const tight=smooth(43,20,c.minimum)
    // No. 64 is strongest on the brakes into a slow corner. No. 27
    // sacrifices entry speed for a drive off the back of the apex.
    effort+=approach*(b.entryError+style.entry*.043*tight)
    effort+=smooth(c.turn,c.apex,s)*smooth(c.exit,c.apex,s)*style.cutback*.016
  }
  // Spend the remaining margin on the run to the flag. An attack
  // still needs a clear lane and the same tyres and engine.
  const finish=smooth(2900,670,race.event.to-s)
  effort+=finish*(.018+.014*style.cutback)*(1-unload)
  return effort
}

// Read a common snapshot before anyone accelerates or steers. The
// selected side stays locked through overlap to prevent weaving.
function plan(b,race,dt) {
  const field=race.riders
  // Practice resets its timing clock at the gate. An ongoing move
  // follows elapsed simulation time through that handover.
  if(race.elapsed>b.duelUntil)b.opponent=-1
  const style=styles[b.number],s=b.s
  const centre=racingLine(s),unload=crestRisk(s,b.v)
  const {inner,outer,nearLeft,nearRight,insideLeft,insideRight,clearRun}=roadRoom(b,centre)
  // No. 8 carries the most speed through sweepers. No. 27 sets up
  // wide to drive out. A rider defending the inside brakes later.
  const speed=pace(s),c=corners[cornerIndex(s)]
  const corner=c?smooth(22,43,c.minimum)*smooth(3.4,1.2,(c.turn-s)/Math.max(1,b.v))*smooth(c.exit,c.apex,s):0
  const late=.012*Math.abs(b.guard)*smooth(.6,3,speed-pace(s+.4*b.v))
  // Use the slipstream to start a run, then keep the throttle open
  // after pulling out of the wake. Give up the run before a braking
  // zone or a crest. The engine and drag limits stay the same.
  b.draft=draftFor(b,field)
  const effort=race.standing?raceEffort(b,race,c,style,unload):0
  const straight=clearRun&&!b.air&&b.v>54&&pace(s+2.25*b.v)*(style.pace+effort)>b.v+1
  if(straight&&b.draft>.18&&!b.yieldTime)b.runUntil=race.elapsed+4.3+style.cutback
  const commitment=straight?smooth(0,.75,b.runUntil-race.elapsed):0
  const ratio=Math.min(.995,style.pace+effort+corner*(style.corner-style.pace)+late+commitment*(.019+.016*style.cutback))
  const {gas,brake}=driveAt(b,ratio)
  let braking=brake,throttle=gas
  // Stay on the gas in the tow when there is room to pull out before
  // the next braking zone. Traffic checks below can still veto a move.
  if(clearRun&&b.draft&&gas>0&&!b.air&&b.v>74&&speed*ratio>b.v+2&&pace(s+2.25*b.v)*ratio>b.v+2)
    throttle+=(1-throttle)*b.draft
  const grid=b.number===27?-1.15:b.number===8?1.39:.42
  const path=centre+style.bias*(1-.8*corner)+entryLine(b,field,c,style,unload,dt)
    +switchback(b,field,c,style,unload)
  const distance=s-(race.event?.from??0)
  let offset=path+(grid-path)*smooth(197,31,distance)
  let reserve=0,yieldLeft=0,yieldRight=0
  // Check over the shoulder before crossing back towards the crown.
  // Hold the current side for a closing rider on the exit straight.
  for(const o of field){
    const gap=s-o.s,dx=b.x-o.x,closing=o.v-b.v
    if(o===b||gap<0||gap>19||closing<=0&&gap>4)continue
    const merge=smooth(6+2.2*Math.max(0,closing),2.9,gap)
    if(!merge)continue
    const path=centre+o.x-racingLine(o.s)
    // With a fast approach from behind, keep the leading bike on
    // its own side even if its preferred line crosses the gap.
    const hold=gap<4||Math.abs(dx)>(closing>5?.25:.56)
    const side=hold?Math.sign(dx):Math.sign(b.guard||offset-path)||1
    // A front wheel can arrive on the outside just as the inside
    // verge closes in. Hold the lane before the wheels overlap.
    reserve=Math.max(reserve,smooth(4.2,2,gap)*smooth(2.1,.4,Math.abs(closing)))
    // The normal line can pinch a trailing front wheel as both bikes
    // roll across the road. Use the kerb margin before they overlap.
    if(hold&&gap>2.05&&closing>0){
      const inside=(side>0?insideRight:insideLeft)-side*path+passingMargin
      const squeeze=Math.max(smooth(1.12,.38,side*(dx+.42*(b.vx-o.vx))),smooth(1.24,.76,inside))
      reserve=Math.max(reserve,squeeze*smooth(3.7+.6*closing,2.05,gap))
    }
    const room=side*(offset-path)
    // Separate before takeoff while both bikes can still steer.
    const space=style.space+.14+.53*unload
    if(room<space)offset+=side*(space-room)*merge
  }
  b.yieldTime=Math.max(0,b.yieldTime-dt)
  let left=-Infinity,right=Infinity,passSide=0,passTarget=-1,nearest=Infinity,overlapping=false
  for(const o of field){
    const gap=o.s-s
    const holding=b.passTarget===o.number&&b.passSide
    const dx=b.x-o.x,closing=b.v-o.v
    // At race speed a stopped bike can be over 100 metres away when
    // we have to start moving across. Ordinary tows stay local.
    const hazard=smooth(14,34,closing)
    if(o===b||gap<=(holding?-5.8:-2.05)||gap>=26+hazard*Math.max(0,2.1*closing-24))continue
    // A second rider can draw alongside while we finish a pass.
    // Give that bike priority once the first one's front wheel is clear.
    if(gap< -2.05&&field.some(other=>other!==b&&Math.abs(other.s-s)<2.05))continue
    // Leave braking distance when two riders are decelerating in
    // the same lane. A third bike can close the door on a late pass.
    if(gap>2.05&&closing>0&&o.brake>.18){
      const laneGap=Math.min(Math.abs(dx),Math.abs(dx+.42*(b.vx-o.vx)))
      const risk=smooth(1.1,.39,laneGap)*smooth(1.82,.57,(gap-2.05)/closing)
      braking=Math.max(braking,risk*clamp(o.brake+.18*closing))
      throttle*=1-risk
    }
    // Clear the rear wheel before easing back into line, even
    // with a few centimetres of slip between separate lanes.
    const overlap=gap<2.05||holding&&gap<2.38&&Math.abs(dx)>1&&closing>-.75
    const committed=holding&&(overlap||closing>=-.15&&gap<7)
    // At a high closing rate, start rolling away before the leader
    // finishes slowing. A last-second bar input cannot move the bike.
    const urgency=smooth(3,12,closing)
    const converge=Math.max(0,closing)+Math.max(urgency,o.brake)*clamp(b.accel-o.accel,0,9)*.52
    // Read the wheel that just came past. No. 64 pulls out early,
    // No. 8 carries more corner speed and No. 27 uses the longer tow.
    const answer=b.opponent===o.number&&clearRun&&!b.air&&!b.yieldTime
    const attack=gap>0&&gap<1.6+converge*(1.27+.42*urgency+.4*hazard+(answer?.48*style.cover:0))
    const follow=gap>2.05&&gap<9&&!committed&&closing<3.2&&distance>185
    // The trailing front tyre can still be alongside the rear wheel
    // even as the other rider starts pulling clear of a slow apex.
    if(!attack&&!overlap&&!committed&&!follow)continue
    const path=lane(o,centre,.32)
    const t=clamp((gap-1)/Math.max(1,closing),.22,.8+.6*smooth(9,29,closing))
    const lean=Math.sin(o.lean)-Math.sin(b.lean)
    const reach=path+.61*lean
    const room=style.space+.23
    const stay=gap<3.25||gap<7&&o.brake>.2&&Math.abs(dx)>.54
    let side=stay&&Math.abs(dx)>.18?Math.sign(dx):committed?b.passSide:Math.sign(offset-path+.46*dx)||1
    // Compare free speed at the same point on the road. Closing on a
    // bike that has reached the brakes first isn't a lasting advantage.
    const run=follow&&!b.yieldTime&&!b.air&&unload<.1&&b.brake<.4&&gap<7&&
      (closing>1.3||b.v+1.5>Math.min(cruiseSpeed,speed)*ratio)&&
      (clearRun&&gas>.42&&closing>(answer?.28:.55)||Math.abs(b.lean)<.87&&closing>.8&&
       Math.min(cruiseSpeed,pace(o.s))*ratio>o.v+.8)
    let blocked=false
    if(run||!follow&&!overlap&&side*dx<room){
      // When the leader brakes hard, slowing alone may not prevent
      // overlap. Check whether the road margin offers an escape.
      const escape=closing>5&&o.brake>.8&&gap<2.05+1.65*closing ? passingMargin : 0
      const preferred=passRoom(b,o,field,centre,reach+side*room,t,outer-escape,inner+escape)
      const alternate=passRoom(b,o,field,centre,reach-side*room,t,outer-escape,inner+escape)
      if(!committed&&preferred<0&&alternate>preferred)side=-side
      blocked=preferred<0&&(committed||alternate<0)
      if(escape&&!blocked)reserve=1
    }
    if(blocked&&!follow)b.yieldTime=.32
    const abort=!overlap&&side*dx<room&&b.yieldTime
    if(abort||follow&&(!run||blocked)){
      // A bike that is clear now can cross our line under braking.
      // Match its braking early enough to leave a wheel's length.
      const check=clamp((closing+.91*(6-gap))*.26)
      throttle*=1-check
      const separation=Math.min(Math.abs(dx),Math.abs(dx+.5*(b.vx-o.vx)))
      const aligned=smooth(5.8,3.6,gap)*smooth(1.24,.42,separation)
      braking=Math.max(braking,.53*check,aligned*clamp(o.brake+.46*check))
      if(abort)braking=Math.max(braking,clamp((closing+4.3-gap)*.28))
      // Once committed to braking, keep the lateral gap until the
      // leader's rear wheel will stay clear through the turn.
      if(closing>0&&gap<2.05+.78*closing&&side*dx>.3){
        const laneEdge=path+side*Math.min(1.12,side*dx)
        if(side>0)left=Math.max(left,laneEdge)
        else right=Math.min(right,laneEdge)
      }
      continue
    }
    // Keep the current target until clear, otherwise track the
    // nearest threat, independent of the order of the field.
    if(committed||Math.abs(gap)<nearest){
      passSide=side
      passTarget=o.number
      overlapping=overlap
      nearest=committed?-1:Math.abs(gap)
    }
    const space=clamp(style.space+.235+.68*side*lean,1.19,1.84)+.41*unload+.39*hazard
    // If braking will drop us behind before the apex, leave the
    // other bike room until it clears. The next two kerb samples
    // still limit the extra space on the inside.
    if(overlap&&closing<0&&(b.brake>.1||Math.abs(b.lean)>.52)){
      const clear=Math.max(smooth(1.52,.83,(2.05-gap)/-closing),smooth(.52,.8,side*b.lean))
      const room=clear*smooth(1.34,.78,side*(dx+.38*(b.vx-o.vx)))
      if(side<0)yieldLeft=Math.max(yieldLeft,room)
      else yieldRight=Math.max(yieldRight,room)
    }
    // A trailing front wheel is not a completed pass. If the inside
    // lane pinches off at the apex, yield before the leader tips in.
    if(gap<5&&gap> -1.55&&closing<3.2&&(gap>-.65||side*b.lean<.52)){
      const free=(side>0?insideRight:insideLeft)-side*reach+passingMargin
      const stillAlongside=smooth(-2.1,-.85,gap-1.5*closing)
      const yieldRoom=smooth(1.24,.76,free)*Math.max(stillAlongside,smooth(.2,1.8,gap))
      const ease=yieldRoom*smooth(-3.7,-2.25,closing)*smooth(3.2,2.1,closing)
      throttle*=1-ease
      braking=Math.max(braking,ease*clamp(o.brake+.46))
    }
    const alongside=smooth(-5.8,-3.65,gap)*smooth(4.4,2.5,gap)
    const pass=smooth(6+converge*(1.27+.68*urgency+.4*hazard),3+urgency*converge*.64,gap)*smooth(-.2,1.4,gap)
    const avoid=.36*Math.max(0,-side*(b.vx-o.vx)-.32)
    // A bike alongside may already be running out of road. Leave room
    // for it to come back off the kerb as the line crosses the lane.
    const edge=side>0?outer:inner
    const returnRoom=alongside*Math.max(0,side*(edge-path))
    const move=Math.max(0,space+avoid+returnRoom+.34*pass*smooth(-.6,.4,closing)-side*(offset-path))*Math.max(alongside,pass)
    if(move&&side>0)left=Math.max(left,offset+move)
    else if(move)right=Math.min(right,offset-move)
    const lateral=side*(dx+.18*(b.vx-o.vx))
    if(gap>.78&&lateral<space&&closing>0){
      const risk=smooth(space,.48,lateral)*smooth(2.9+.77*closing,2.05+.22*closing,gap)
      throttle*=1-risk
      braking=Math.max(braking,risk*smooth(.45,4,closing))
    }
  }
  if(b.yieldTime){
    // Let the bike settle before trying another opening. Keep steering
    // away from bikes already alongside during this recovery.
    throttle=0
    if(!overlapping){passSide=0;passTarget=-1}
  }
  b.passSide=passSide
  b.passTarget=passTarget
  // Use the road margin to hold a lane, without relaxing rider clearance.
  if(overlapping)reserve=1
  const min=outer-yieldLeft*Math.min(.45,outer-nearLeft)-reserve*(passingMargin+.1*smooth(.45,.73,-b.lean))
  const max=inner+yieldRight*Math.min(.45,nearRight-inner)+reserve*(passingMargin+.1*smooth(.45,.73,b.lean))
  left=Math.max(min,left)
  right=Math.min(max,right)
  if(left>right){if(!overlapping)throttle=0;offset=(left+right)*.5}
  else offset=clamp(offset,left,right)
  b.drive=throttle
  b.stop=b.wheelLift>0?0:braking
  // Finish the lane change before takeoff. Trying to close a metre
  // of lateral error at the lip carries that velocity through flight.
  const takeoff=unload*smooth(35,60,b.v)*smooth(0,1,1-reserve)
  const limit=3.4-2.65*takeoff
  b.line=clamp((clamp(offset,min,max)-b.x)*1.82,-limit,limit)
}

function ride(b,race,dt){
  const rival=b.number!==0
  const holding=rival&&b.launching&&race.time<styles[b.number].reaction
  engine(b,holding?styles[b.number].launch:b.drive,b.stop,b.draft,dt,rival,holding)
  const lateral=steer(b,b.line,dt)
  travel(b,race,dt,lateral,rival)
}

// The helmet follows the sprung frame. Share the hang-off position
// between the rider's eye and the clearance test at the stone walls.
export function ridingPose(race) {
  const b=race.player
  const low=deepTuck(b)
  const bankAngle=Math.abs(b.lean)
  const tuck=smooth(54,72,b.v)*(1-smooth(.61,.906,bankAngle))
  const slope=roadTilt(b)
  const roll=chassisLean(b,b.hips,b.shoulders,slope)
  const angle=roll+slope
  const rise=frameHeave(b)+b.ripple+crown*(1/Math.cos(angle)-1)
  // At full throttle keep the head in the bubble through shallow kinks.
  // Let the shoulders come across as drive eases or the bank steepens.
  const sheltered=tuck*(.76+.24*b.tuck)
  const hang=(.66*b.shoulders+.34*b.hips)*(1-.526*sheltered)
  const room=smooth(.996,1.529,width(b.s)-Math.abs(b.x))
  // Keep sight over the inside edge of the screen when the rival
  // is outside our line. Stay up as the bike tips beneath the rider.
  const outside=smooth(.016,.147,-race.look*Math.sign(hang))
  const reach=hang*outside*(.53+.47*room)
  const across=Math.abs(b.hips)
  const lift=smooth(.015,.51,across)*(1-smooth(.49,.92,across))*(1-.883*sheltered)
  // Fold forward from the hips under drive. The shoulders reach over
  // the tank after the chin comes down. Braking opens the torso again.
  const speed=smooth(15,53,b.v)
  const fold=speed*b.tuck*(1-hang*hang)
  const x=(.244+.116*room)*hang+.109*reach+.118*race.look+.016*race.lift+race.sway+.79*race.buffet
  const height=1.248-.04*b.tuck-.051*low-.044*fold+(.102+.132*speed)*b.posture
    +.046*race.following+.44*race.head+.31*seatLift(b)-.17*b.flex-.65*b.nod-.016*race.lift-(.024+.42*b.ripple)*b.brace
    +(.199-.039*room)*hang*hang+.046*outside*Math.abs(hang)+.043*lift*(1-b.posture)-.068*Math.abs(race.look)
  // Ease onto the tank pad at the bottom of the stroke, leaving room
  // between the eye and chin guard even under a heavy compression.
  const gap=height-1.148
  const y=height+.5*(Math.sqrt(gap*gap+.014**2)-gap)
  const forward=.076*fold+.081*hang*hang+.156*outside*Math.abs(hang)+.055*lift*(1-b.posture)
  const z=-.038-.023*b.tuck-.028*low+.109*b.posture+.046*Math.abs(race.look)-race.reach+.024*race.lift-.019*b.brace+.023*race.following-.52*b.surge+race.head
  const chin=.089*race.lift-.055*race.following-.38*b.nod+.43*race.head+.014*b.posture
  return {x,y,z,roll,rise,dive:frameDive(b,angle),hang,forward,chin}
}

// Resolve the rider's line of sight at the physics rate. The neck filters
// pitch and roll independently of the arms, which follow the steering head.
function helmet(r,dt){
  const b=r.player,s=b.s,v=b.v/70
  const {hang,chin,dive}=ridingPose(r)
  let traffic=0
  for(const o of r.rivals){
    const gap=o.s-s
    traffic=Math.max(traffic,smooth(-3,-.4,gap)*smooth(17,8,gap))
  }
  const clear=(1-traffic)*smooth(.89,.33,Math.abs(b.lean))
  // Turn the chin along the approaching arc. Keep looking through
  // the bend even at full lean or when another bike is alongside.
  const turn=heading(s+.55*b.v)-heading(s)
  const direction=Math.atan2(b.vx,Math.max(4,b.v))
  const yaw=-direction-.33*turn-.09*(1+b.posture)*b.gaze-.79*r.look-.29*b.yaw
  const slope=Math.atan2(surfaceY(s+v*14+9,b.x)-surfaceY(s+v*14-9,b.x),18)
  const hill=clear*.185*(grade(s+v*46,b.x)-slope)
  // The neck resists a sudden change of pitch while the fork dives or
  // rebounds. The eyes follow a sustained change in gradient normally.
  const steady=clamp(.022*b.pitchV+.012*(b.diveV-.5*b.plungeV/halfBase),-.014,.014)
  // At speed, look down the road through the bubble. Keep the closer
  // sightline for the launch and tight, low-speed turns.
  const pitch=.57*b.pitch+.43*slope-.246+.113*smooth(6,43,b.v)+chin+hill+.16*dive-steady
    +.032*Math.abs(r.look)+.143*r.look*hang+.046*hang*hang
  // In a tight turn the rider keeps the eyes nearer level. At speed
  // the head follows the shoulders further into a sustained lean,
  // pulling back towards the screen as the rider tucks in on exit.
  const carry=smooth(19,32,b.v)*(.267-.081*b.tuck)
  const roll=-.24*b.lean-(.05+.14*Math.abs(hang)+carry)*hang+.049*r.look
  if(!dt){
    r.sight=yaw;r.horizon=pitch;r.tilt=roll
    return
  }
  spring(r,'sway',-.034*b.rollRate-.027*b.yawV,2.18,.92,dt)
  spring(r,'sight',yaw,1.79,.97,dt)
  spring(r,'horizon',pitch,2.27,.86,dt)
  spring(r,'tilt',roll,1.74,.93,dt)
}

function hitsRoadside(race,outside) {
  const b=race.player,side=Math.sign(b.x)
  const {roll,x,y,z,rise}=ridingPose(race)
  const sn=side*Math.sin(roll),cs=Math.cos(roll)
  const reach=side*b.x
  const helmet=reach+side*x*cs+(y+rise)*sn+.148
  const bars=reach+.405*cs+(.907+rise)*sn+.54*side*(slip(b)+b.vx/Math.max(1,b.v))
  for(const [from,to,height,hedge=0] of boundaries(side)){
    if(b.s+.6<from||b.s-.2>to)continue
    if(reach+.1>wallEdge(b.s,side))return true
    if(b.s+.52<=to&&bars>wallEdge(b.s+.52,side)-.103)return true
    const edge=wallEdge(b.s-z,side)
    if(helmet<edge-.103||b.s-z+.148<from)continue
    const crown=Math.max(hedge,wallTop(b.s-z,height)+.162)+camber(b.s,side*edge)-camber(b.s,b.x)
    if((y+rise)*cs-side*x*sn+b.air-.15<crown)return true
  }
  // At race speed the whole reflector can pass between steps. Test the
  // swept bar end, then the helmet against the top and sides of the post.
  if(mountain(b.s)&&outside>-.74){
    for(let s=Math.ceil(b.lastS-.48);s<=b.s+.61;s++){
      const post=guidePost(s,side)
      if(!post)continue
      const edge=Math.abs(post.x)-.075
      const top=post.base+post.height+camber(s,side*width(s))-camber(b.s,b.x)-b.air
      if(s>=b.lastS+.43&&bars+.05>edge&&(.907+rise)*cs-.405*sn<top+.05)return true
      const dx=Math.max(0,edge-helmet+.148)
      const dy=Math.max(0,(y+rise)*cs-side*x*sn-top)
      const dz=Math.max(0,b.lastS-z-s-.04,s-.04-b.s+z)
      if(dx*dx+dy*dy+dz*dz<.148**2)return true
    }
  }
  // Leaning over open ground is safe. Once the tyres run wide,
  // check the room actually left for them and the outside bar.
  if(outside<=0)return false
  const over=outside+Math.max(.1,bars-reach)
  for(const [start,end,clearance] of vergeObstacles(side)){
    if(b.s+halfBase>=start&&b.s-halfBase<=end&&over>clearance)return true
  }
  return false
}

export function step(race, input, dt=STEP) {
  if(race.result) return
  if(race.standing&&race.time<0)return gridTo(race,race.time+dt,input.gas)
  const p=race.player
  const start=p.s, speed=p.v
  const field=race.riders
  for(const b of field)b.lastS=b.s
  for(const b of race.rivals){
    if(b.finish)coast(b,field)
    else plan(b,race,dt)
  }
  p.draft=draftFor(p,field)
  engine(p,input.gas,input.brake,p.draft,dt)
  // Ease out of a hard push without delaying small trims or reversals.
  const reverse=race.pressure*input.steer<0
  const release=reverse?0:smooth(0,.5,Math.abs(race.pressure)-Math.abs(input.steer))
  race.pressure=damp(race.pressure,input.steer,19-6*release,dt)
  // Keep the flying lead-in on the same line until the rider takes over.
  let lateral
  if(race.directLean&&race.time>=0)lateral=steer(p,race.pressure,dt,true)
  else{
    const effort=steeringEffort(p)
    race.effort=damp(race.effort,effort,effort?12:6,dt)
    const adjust=steeringAssist(race)
    lateral=steer(p,Math.min(4.5,p.v*.25)*(race.pressure-race.effort)+adjust,dt)
  }
  travel(p,race,dt,lateral)
  for(const b of race.rivals)ride(b,race,dt)
  race.time+=dt
  race.bump=Math.max(0,race.bump-dt)
  interactions(race)
  if(race.event?.marks){
    const mark=race.event.marks[race.splits.length]
    if(start<mark&&p.s>=mark){
      // Round the crossing, then subtract, so the displayed splits
      // always add up to the official finish time.
      const at=Math.round(1000*(race.time-dt*(p.s-mark)/(p.s-start)))
      race.splits.push({at,ms:at-(race.splits.at(-1)?.at??0)})
    }
  }
  const outside=Math.abs(p.x)-width(p.s)
  // A shallow brush with the verge costs less recovery time than
  // running both tyres fully off. Kerbs leave little room in town.
  race.offTime=outside>0?race.offTime+dt*p.outside:0
  const margin=urban(p.s)?.17:.85
  if(outside>margin||race.offTime>.9||outside>-1.57&&hitsRoadside(race,outside))race.result='Off course'
  if(race.section){
    const {from,to}=race.section
    if(start<from&&p.s>=from){
      race.gateTime=race.time-dt*(p.s-from)/(p.s-start)
      race.gateSpeed=speed+(p.v-speed)*(from-start)/(p.s-start)
    }
    // Measure the same turn-in used by the HUD, even if the rider
    // switches previews off. Ignore any bends in the flying run-up.
    const c=corners[cornerIndex(start)]
    if(c&&c.turn>=from&&c.turn<to&&start<c.turn&&p.s>=c.turn){
      const v=speed+(p.v-speed)*(c.turn-start)/(p.s-start)
      race.lastEntry={corner:c,speed:v}
      if(!race.tightest||c.entry<race.tightest.corner.entry)race.tightest=race.lastEntry
    }
  }else{
    if(start>=CREST&&start<TURN_IN&&input.brake>.12)race.brakeAt??=start
    if(start<TURN_IN&&p.s>=TURN_IN)race.entrySpeed=speed+(p.v-speed)*(TURN_IN-start)/(p.s-start)
  }
  const end=race.section?.to??BEND_EXIT
  if(race.practice&&p.s>=end&&!race.result){
    race.practiceTime=race.time-dt*(p.s-end)/(p.s-start)-(race.gateTime??0)
    if(race.section)race.exitSpeed=speed+(p.v-speed)*(end-start)/(p.s-start)
    race.result=race.section?'Section clear':'Bend clear'
  }
  follow(race,dt)
  // Include the final suspension and rider tick in both the timing
  // prediction and the live roll-out, including any tow still in progress.
  if(p.finish&&!race.result)classify(race,dt)
}

function classify(race,dt){
  // Finish the timing calculation on a copy. The live bikes continue
  // through the beam with the same traffic and independent split times.
  const finish=structuredClone(race)
  while(finish.riders.some(b=>!b.finish))rollOut(finish,dt)
  race.standings=finish.riders.map(b=>({number:b.number,time:b.finish})).sort((a,b)=>a.time-b.time)
  for(const b of race.riders)b.position=race.standings.findIndex(o=>o.number===b.number)+1
  const place=race.player.position
  const opponent=race.standings[place===1?1:place-2]
  // Keep the finish order at beam precision, but report the difference
  // between the millisecond times shown in the standings.
  race.gap=(Math.round(opponent.time*1000)-Math.round(race.player.finish*1000))/1000
  race.gapTo=opponent.number
  race.result=['Victory','Second place','Third place','Fourth place'][place-1]
}

function interactions(race){
  const field=race.riders
  let contacts=0
  for(const duel of race.duels){
    const {a,b,pair}=duel
    if(contact(race,a,b,pair)){
      contacts|=pair
      duel.touched=true
    }
  }
  race.contacts=contacts
  if(!race.result)rank(field)
  if(!race.practice&&(!race.result||race.standings))for(const duel of race.duels){
    const {a,b}=duel
    if(a.finish||b.finish||Math.abs(a.s-b.s)<2.55)continue
    const clean=!duel.touched
    duel.touched=false
    const ahead=a.s>b.s?a:b
    if(ahead.number===duel.ahead)continue
    duel.ahead=ahead.number
    // Let the launch settle before judging passes. A contact cannot
    // win a highlight, or start a new rivalry.
    if(!clean||race.time<4)continue
    duel.changes++
    a.opponent=b.number
    b.opponent=a.number
    a.duelUntil=b.duelUntil=race.elapsed+18
    if(a===race.player)race.battle={time:race.time,number:b.number,won:ahead===a,
      exchanges:duel.changes,place:ahead.position}
  }
}

function rank(field){
  for(const b of field){
    b.position=1
    for(const o of field){
      if(b.finish?o.finish&&o.finish<b.finish:o.s>b.s)b.position++
    }
  }
}

function contact(race,p,o,pair){
  const delta=o.lastS-p.lastS
  const diff=o.s-p.s, dx=p.x-o.x
  const gap=Math.abs(diff), side=Math.sign(dx)||1
  if(gap<2.05){
    // The tyres can meet end to end. Once the front wheel is alongside
    // the rear, only resolve lateral overlap of wheels and bodywork.
    const taper=1.91-.39
    const t=clamp((1.91-gap)/taper)
    const body=t*t*(3-2*t)
    const lean=side*(Math.sin(o.lean)-Math.sin(p.lean))
    const span=Math.max(.23,.638+.72*lean)
    const clearance=.174+body*span
    if(Math.abs(dx)<clearance){
      const closing=side*(o.vx-p.vx)
      const endOn=Math.abs(delta)>=2.05-1e-6
      // Project relative velocity onto the normal of the rounded body.
      // Speed along a parallel fairing contributes no impact.
      const slope=6*t*(1-t)*span/taper
      const normal=Math.hypot(1,slope)
      const along=Math.sign(diff)*(p.v-o.v)
      const impact=Math.max(0,endOn?along:(closing+slope*along)/normal)
      // Catching the front wheel on a slower bike's rear quarter is
      // more dangerous than rubbing fairings once alongside.
      const caught=diff>halfBase&&along>6.5&&impact>2.5
      const first=!(race.contacts&pair)
      if(p===race.player&&!race.result&&(caught||(!endOn&&impact>5)))race.result='Contact'
      else {
        const speed=p.v,lateral=p.vx
        if(endOn){
          const rear=diff>0?p:o, front=diff>0?o:p
          rear.s=front.s-2.05
          rear.v=Math.max(0,Math.min(rear.v,front.v-.16*impact))
        }else{
          // Share the separating impulse. A glancing brush sheds
          // speed in proportion to the impact, on both machines.
          const separate=.5*side*(clearance-Math.abs(dx))
          p.x+=separate
          o.x-=separate
          // Even when the tapered end is sliding clear, the wheels
          // must stop converging sideways before the next step.
          const impulse=.64*side*Math.max(closing,impact/normal)
          p.vx+=impulse
          o.vx-=impulse
          if(first){
            p.rollRate-=.09*impulse
            o.rollRate+=.09*impulse
            const loss=Math.min(1.3,.12+.28*Math.abs(impulse))
            p.v=Math.max(0,p.v-loss)
            o.v=Math.max(0,o.v-loss)
          }
        }
        if(p===race.player&&first){
          // The helmet lags the change in chassis velocity. The arms
          // and neck take up the impulse in the same axes as riding.
          race.headV+=.18*(p.v-speed)
          race.swayV-=.16*(p.vx-lateral)
          race.bump=Math.max(race.bump,.06+.22*clamp(impact/5))
        }
        return true
      }
    }
  }
}

function coast(b,field){
  let pull=0,brake=0,space=0
  for(const o of field){
    if(b===o)continue
    const dx=b.x-o.x,gap=Math.abs(b.s-o.s)
    const room=Math.abs(dx+.33*(b.vx-o.vx))
    if(b.s>o.s)pull=Math.max(pull,smooth(5.9,2.3,gap)*smooth(1.2,.53,room))
    else brake=Math.max(brake,smooth(1.12,.46,room)*smooth(4.6,2.2,gap-.51*(b.v-o.v)))
    space+=Math.sign(dx||1)*smooth(5,1.6,gap)*smooth(1.55,.74,room)
  }
  b.drive=pull
  b.stop=brake
  b.draft=0
  b.line=space-Math.sign(b.x)*Math.max(0,Math.abs(b.x)-1.9)*1.63
}

// Ride on through the timing beam. The result and splits are locked
// while the riders roll out of the throttle and straighten up.
export function rollOut(race,dt=STEP){
  const field=race.riders
  for(const b of field){
    b.lastS=b.s
    if(!b.finish&&!race.practice){
      plan(b,race,dt)
      continue
    }
    coast(b,field)
  }
  for(const b of field)ride(b,race,dt)
  race.time+=dt
  race.bump=Math.max(0,race.bump-dt)
  interactions(race)
  follow(race,dt)
}

// Bias the rider's pose without changing the combined centre of mass
// used by steering, grip, opponent planning or the collision envelope.
const posture={
  0:{back:-.072,elbow:-.033},
  27:{lead:-.054,shift:.91,hung:.89,back:.041,elbow:.024},
  8:{lead:.036,shift:.95,hung:1.02,back:.014,elbow:-.014},
  64:{lead:-.017,shift:1.02,hung:.97,back:-.028,elbow:.017}
}
export function ridingStyle(b,race){
  const slope=roadTilt(b)
  if(b===race.player){
    const lean=chassisLean(b,b.hips,b.shoulders,slope)
    return {lean,heave:frameHeave(b),dive:frameDive(b,lean+slope),check:race.look/.399}
  }
  const {lead,shift,hung}=posture[b.number]
  const entering=Math.sign(b.rollRate)*smooth(.19,.66,Math.abs(b.rollRate))
  const hips=clamp(shift*(b.hips+clamp(lead*b.hipsV,-.138,.138)),-.88,.88)
  const shoulders=clamp(hung*b.shoulders+.45*(hips-b.hips)+.32*lead*entering,-.91,.91)
  const gaze=b.gaze*(1+.77*lead)+.28*lead*b.gazeV
  const lean=chassisLean(b,hips,shoulders,slope)
  return {hips,shoulders,gaze,lean,heave:frameHeave(b),dive:frameDive(b,lean+slope)}
}

function riderResponse(b,race,dt){
  const {back,elbow}=posture[b.number]
  const braking=b.brake*smooth(16,38,b.v),turn=Math.abs(b.lean)
  const righting=b.rollRate*b.lean<0?smooth(0,.56,Math.abs(b.rollRate)*turn):0
  const transfer=clamp(Math.abs(b.hipsV)*.71),impact=clamp(b.load-1,-1,2)
  // Grip tightens quickly, then eases over a longer exhalation.
  const catchLoad=clamp(.63*Math.abs(b.yawV)+.47*b.frontSlide)
  const load=clamp(.79*braking+.28*Math.abs(b.shoulders)+.46*b.brace+catchLoad+
    .7*Math.max(0,impact-.07)+.17*Math.abs(b.rollRate)+.048*Math.abs(b.accel))
  b.tension=damp(b.tension,load,load>b.tension?13:4,dt)
  b.lungs+=dt*(2.72+.98*b.tension+.22*Math.sin(b.lungs*.42))
  b.breath=(.46*Math.sin(b.lungs)-.068*Math.sin(2*b.lungs))*(1-.49*b.tension)
  spring(b,'weight',.013*transfer+.007*braking-.004*impact+.014*catchLoad,4.1,.81,dt)
  spring(b,'bend',back*(.38+.69*braking+.37*turn)+.031*righting
    -.045*transfer-.033*impact+.36*b.surge+.019*b.cut/.067,3.45,.74,dt)
  const support=braking*(1-.42*turn)
  spring(b,'reachOut',elbow*(.73+turn)+.035*support-.018*b.tuck+.03*b.brace-.12*b.dive,3.78,.81,dt)

  // Wind pressure at the edge of the screen and in another bike's wake.
  const wind=(b.v/72)**2*(.57-.23*deepTuck(b)+.42*b.posture+.33*b.brace+.81*b.draft)
  const s=b.s+2.39*b.x
  const gust=Math.sin(.667*s+.43*Math.sin(.31*s))+.46*Math.cos(1.19*s+b.x)
  spring(b,'flutter',wind*gust,6.6,.69,dt)
  spring(b,'chin',.48*b.bend-.012*b.bendV-.44*b.rock+.0065*wind*gust,3.93,.62,dt)

  // No. 27 takes the inside foot off the peg under heavy braking.
  // Check the space a boot will occupy before committing to the swing.
  if(b.number===27){
    const bend=heading(b.s+3.16*b.v)-heading(b.s)
    const decel=-b.accel-G*grade(b.s)
    let open=smooth(5.4,8.2,decel)*smooth(.25,.46,b.brake)*smooth(.048,.24,bend)*smooth(.46,.24,turn)
      *smooth(.55,.77,b.frontLoad)*smooth(.76,1.36,width(b.s)-b.x)*smooth(30,42,b.v)
    if(open)for(const other of race.riders){
      if(other===b)continue
      const dx=other.x-b.x,gap=other.s-b.s
      const side=dx+.24*(other.vx-b.vx)
      if(dx>-.1&&dx<1.45&&Math.abs(gap)<2.8||
        side>-.1&&side<1.45&&Math.abs(gap+.24*(other.v-b.v))<2.8)open=0
    }
    spring(b,'legOut',open,open>b.legOut?1.81:2.76,1,dt)
    b.legSweep=b.legOut*clamp(-b.legOutV*.32)
  }

  // The load pulse felt at each axle is faster than the sprung frame.
  spring(b,'forkPulse',clamp((b.frontStep-b.ripple-.706*b.rock)*29,-.22,.22),12,.62,dt)
  spring(b,'drivePulse',clamp((b.rearStep-b.ripple+.706*b.rock)*25,-.18,.18),11,.65,dt)
  rollTyres(b,ridingStyle(b,race).lean,dt)
}

function follow(race,dt){
  const p=race.player
  race.elapsed+=dt
  for(const b of race.riders)riderResponse(b,race,dt)
  disturb(race,dt)
  // A pocket of insects in the lee of the village trees. The strike
  // stays on the bubble for the rest of this run.
  if(p.lastS<271&&p.s>=271&&p.v>38&&Math.abs(p.x+.46)<1.18)p.struck=1
  let o=race.rival
  for(const b of race.rivals){
    // Pick up another rider beside the shoulder, even in an AI-only pass.
    let glance=0
    for(const other of race.riders){
      if(other===b)continue
      const gap=b.s-other.s,x=other.x-b.x
      const crossing=smooth(1.68,.54,gap)*smooth(-2.7,-.74,gap)*smooth(.36,1.15,Math.abs(x))
      glance+=Math.sign(x)*crossing*smooth(4.6,1.9,Math.abs(x))
    }
    spring(b,'check',clamp(glance,-1,1)*smooth(.54,.16,Math.abs(b.lean)),2.44,.839,dt)
    if(b.s>p.s-1.7&&(o.s<p.s-1.7||Math.abs(b.s-p.s)<Math.abs(o.s-p.s)))o=b
  }
  if(race.focus!==o.number)race.attention=0
  race.focus=o.number
  const diff=o.s-p.s,dx=p.x-o.x
  const alongside=smooth(6.3,1.35,diff)*smooth(-1.7,-.42,diff)*smooth(.54,1.13,Math.abs(dx))
  // A moving rival draws a brief look. The rider returns focus to the
  // road ahead as soon as the exit line or another turn needs attention.
  race.attention=clamp(race.attention+dt*(alongside-.36)*1.398,0,2.43)
  // A rider can check an approaching bike with their eyes. Only a
  // fraction of a peripheral glance should turn the entire helmet.
  const glance=.317*Math.tanh(Math.atan2(-dx,Math.max(.5,diff))/.317)
  const clear=smooth(.48,.046,Math.abs(p.lean))
  const focus=(1-.883*smooth(1.43,2.41,race.attention))*(.162+.838*clear)*(1-.58*p.brake)
  // Follow the other frame's rise above our sight line. Measuring
  // clearance from the tarmac would make the gaze follow every dip.
  const angle=Math.atan2(o.y+o.heave-p.y-p.heave,Math.max(2,diff))-p.pitch
  const jump=smooth(0,.54,o.air)*smooth(19,5,diff)*smooth(1,4,diff)*clamp(angle*5.38,0,1)
  spring(race,'lift',jump,jump>race.lift?1.42:1.15,.975,dt)
  // In a close tow the rider raises their chin off the tank to pick up
  // the back tyre. Unweighting or hanging off ends that tucked position.
  const pursuit=smooth(5.43,3.4,diff)*smooth(2.,3.,diff)*smooth(.62,.23,Math.abs(p.lean))
  // In the turn keep the rear tyre and the exit in peripheral view.
  const chase=smooth(.241,.843,Math.abs(p.lean))*smooth(1,2.11,diff)*smooth(9,4,diff)
  const watch=alongside*focus+(1-alongside)*pursuit*.127
  spring(race,'look',glance*(watch+(.403-watch)*chase),1.21,1,dt)
  spring(race,'reach',ridingPose(race).forward,1.97,.96,dt)
  // Return to the tow as the rider ahead settles back onto the seat.
  spring(race,'following',pursuit*p.gas*(1-o.brace),1.95,.962,dt)
  // Turbulence from the screen and the edge of the slipstream.
  // Pressure scales with airspeed squared. The neck filters the gusts.
  const wake=smooth(13,2,diff)*smooth(1,2,diff)*smooth(1.49,.434,Math.abs(dx))
  const gust=Math.sin(.217*p.s+1.61*Math.sin(.084*p.s))+.637*Math.cos(.387*p.s+.76*Math.sin(.158*p.s))
  const exposed=smooth(.08,.59,Math.abs(p.shoulders)+.37*p.posture+.46*Math.abs(race.look))
  spring(race,'buffet',(.007-.0028*deepTuck(p)+.006*wake+.005*exposed)*(p.v/72)**2*gust,3.39,.762,dt)
  // The neck yields fore and aft as the rider loads the bars. In
  // flight the rider and bike accelerate together under gravity.
  spring(race,'head',p.air?0:.0022*p.accel,2.37,.91,dt)
  helmet(race,dt)
}
