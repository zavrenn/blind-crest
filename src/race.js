import {FINISH, bank, clamp, curvature, damp, surfaceY, grade, heading, smooth, width, CREST, TURN_IN, BEND_EXIT, boundaries, wallEdge, wallTop, camber, roadRelief} from './track.js'

export const STEP = 1/180
const G = 9.81
// Suspension extension from laden ride height, in metres.
export const SAG = .035
const halfBase = .706
const vmax = [0, 30, 42, 52, 62, 71, 81]

function bike(s, x,v=62) {
  // Begin with the suspension settled into the rolling start.
  const thrust=521/v, dive=thrust*.0043
  return { s,x,v, vx:0, y:surfaceY(s,x), vy:v*grade(s), air:0, wheelLift:0, flight:0, closing:0,
    lean:Math.atan(v*v*curvature(s)/G), pitch:grade(s), pitchV:0, rollRate:0, bar:0,
    heave:0, heaveV:0, dive, diveV:0, brace:0, braceV:0, flex:0,flexV:0, nod:0,nodV:0, load:1, accel:0, brake:0, gas:1,
    posture:0, postureV:0, fold:0, foldV:0, tuck:1, tuckV:0, hips:0, hipsV:0,
    shoulders:0, shouldersV:0, gaze:0, gazeV:0, surge:0, surgeV:0,
    frontStep:roadRelief(s+halfBase,x), rearStep:roadRelief(s-halfBase,x),
    ripple:0, rippleV:0, rock:0, rockV:0,
    gear:5, rpm:14000*v/vmax[5], cut:0, power:1, thrust, frontLoad:.515-dive*9.6, cornerGrip:17.8, scrub:0,
    frontSpeed:v, rearSpeed:v, frontRoll:0, rearRoll:0, landed:0, finish:0 }
}
// The last second of the lights eases from a still into half a second
// of riding. The approach is under power with both riders on their line.
export function rollingStart() {
  const race={time:-.5, player:bike(-30.445,-.34,60.409), rival:{...bike(-27.071,-1.21,61.737),check:0,checkV:0,passSide:0},
    pressure:0, effort:0,
    sight:0,sightV:0, horizon:0,horizonV:0, tilt:0,tiltV:0, sway:0,swayV:0,
    result:'', gap:0, attention:0, look:-.026, lookV:0, head:0, headV:0, buffet:0, buffetV:0,reach:0,reachV:0, lift:0, liftV:0, following:.926,followingV:0, bump:0}
  helmet(race,0)
  return race
}

const approach={gas:1,brake:0,steer:0}
export function rollIn(race,seconds,beforeStep){
  const t=clamp(seconds)
  // Integral of smoothstep. At green the clock runs at real speed.
  const target=-.5+t*t*t*(1-.5*t)
  while(race.time+STEP<=target+1e-9&&!race.result){
    if(race.time+STEP*2>target+1e-9)beforeStep?.()
    step(race,approach)
  }
  if(t===1)race.time=0
  return Math.max(0,target-race.time)
}

export function newRace(){
  const race=rollingStart()
  rollIn(race,1)
  return race
}

// Reproduce the full-throttle approach including tyre loads, suspension,
// rider posture and the other bike. Keep the cached run independent of retries.
let checkpoint
export function practiceStart(){
  if(!checkpoint){
    const r=newRace()
    while(!r.result&&r.player.s<463)step(r,approach)
    checkpoint={...r,time:-.5,practice:true}
  }
  return structuredClone(checkpoint)
}
function spring(o,k,to,hz,zeta,dt) {
  const omega = 2*Math.PI*hz
  const vel = k+'V'
  o[vel] += ((to-o[k])*omega*omega-2*zeta*omega*o[vel])*dt
  o[k] += o[vel]*dt
}

function engine(b, gas, brake, draft, dt, rival=false) {
  b.gas = damp(b.gas,gas*(1-brake),gas>b.gas?11:15,dt)
  b.brake = damp(b.brake,brake,12,dt)
  b.cut = Math.max(0,b.cut-dt)
  const ratio=b.v/vmax[b.gear]
  const contact=b.air===0
  // Keep the current gear through a bend. A late downshift would load
  // the rear tyre at full lean just before the throttle comes back on.
  const downshift=.88+.044*b.brake-.142*smooth(.52,.88,Math.abs(b.lean))
  if(contact && b.cut===0 && ((ratio>.974 && b.gear<6) || (b.gear>1 && b.v<vmax[b.gear-1]*downshift))) {
    b.gear+=ratio>.974?1:-1
    b.cut=.067
  }
  // No. 27 pulls harder in third. The taller fourth gear gives the
  // pursuing bike a chance on exit, before the drag limit.
  const power=521+(rival?77*smooth(54,49,b.v):0)
  const torque=.82+.18*smooth(8940,11550,b.rpm)
  const drive=Math.min(rival?11.1:10.7,power/Math.max(1,b.v))*torque
  const drag = (.001075-draft*.000074)*b.v*b.v + .25
  const limit=contact?1:smooth(1,.976,b.rearSpeed/vmax[b.gear])
  // Unload the dogs, then feed torque back through the driveline.
  const shift=smooth(.006,.035,b.cut)*smooth(.067,.045,b.cut)
  b.power=b.gas*limit*(1-shift)
  const engineForce=b.power*drive - 1.5*(1-b.gas)
  // The fork and shock carry the pitch couple. Express the load on each
  // axle in units of bike + rider weight. Only the rear can drive.
  const rear=b.load-b.frontLoad
  // A loaded tyre gains grip a little slower than it gains normal force.
  // Spend the same friction budget on braking, acceleration and turning.
  // Leave steering authority for a rider trail braking into a corner.
  const grip=17.8*b.load**.88
  const lateral=G*Math.tan(b.lean)
  const available=Math.sqrt(Math.max(.16*grip*grip,grip*grip-lateral*lateral))
  const driveGrip=available*rear/Math.max(.001,b.load)
  const request=engineForce-(12.1-drag-1.5)*b.brake
  // Round the last part of the drive curve as the contact patch
  // starts sliding. Meet the grip ceiling with zero slope.
  const margin=.13*driveGrip
  const transition=margin>0?Math.max(0,1-Math.abs(request-driveGrip)/margin):0
  const force=clamp(request,-Math.min(available,b.v/dt),driveGrip)-.25*margin*transition*transition
  b.thrust=force
  b.cornerGrip=Math.sqrt(Math.max(0,grip*grip-force*force))
  b.accel = force-drag-G*(contact?grade(b.s,b.x):b.vy/Math.max(1,b.v))
  b.v = clamp(b.v + b.accel*dt,0,81.5)

  // Tyre speeds in metres per second at the tread. Off the road the
  // motor only has to spin the rear wheel and driveline. The opposite
  // torque raises the nose under power and lowers it on the brakes.
  const spin=force/Math.max(.1,force>0?driveGrip:available)
  const speed=Math.min(b.v,58)
  if(contact){
    // Slip builds under torque. The rear takes longer to regain road
    // speed than the free front wheel after a landing or a gear change.
    const excess=clamp((request-force)/8,-1,1)
    const rearSlip=speed*(spin*.017+excess*.044)
    b.rearSpeed=damp(b.rearSpeed,b.v+rearSlip,36,dt)
    const scrub=Math.hypot(force,lateral)/Math.max(.1,grip)
    b.scrub=damp(b.scrub,smooth(.72,1.14,scrub)*smooth(0,.45,b.load),27,dt)
  }else {
    b.scrub=0
    const rear=Math.max(0,b.rearSpeed+(engineForce*7.6-14*b.brake-.43)*dt)
    b.pitchV+=.0067*(rear-b.rearSpeed)
    b.rearSpeed=rear
  }
  // The front can still be free while the rear is driving.
  if(b.frontLoad>0){
    b.frontSpeed=damp(b.frontSpeed,b.v+Math.min(0,spin)*speed*.034,48,dt)
  }else{
    const front=Math.max(0,b.frontSpeed-(.45+132*b.brake)*dt)
    b.pitchV+=.0038*(front-b.frontSpeed)
    b.frontSpeed=front
  }
  b.rpm=damp(b.rpm,Math.max(1650,14000*b.rearSpeed/vmax[b.gear]),29,dt)
  b.frontRoll-=b.frontSpeed*dt
  b.rearRoll-=b.rearSpeed*dt
}

// Aim along the road a roll response time ahead. The bars initiate
// a bank, then steer back under the mass as the bike takes a set.
function steer(b, sideSpeed, dt) {
  const k=curvature(b.s), g=G*Math.cos(b.pitch)
  const demand=b.v*b.v*k/(1-k*b.x)
  const gravityAssist=-G*bank(b.s,b.x)
  const ahead=curvature(b.s+.243*b.v)
  const bend=b.v*b.v*ahead/(1-ahead*b.x)
  const crossing=g*Math.tan(b.lean)+gravityAssist-demand
  // Account for how much sideways speed the current bank will add
  // while the rider stands the bike up. This damps the return stroke.
  const error=sideSpeed-b.vx-.205*crossing
  const correction=4.3*Math.tanh(3.22*error/4.3)
  const capacity=17.8
  const aim=clamp(bend+correction-gravityAssist,-capacity,capacity)
  const target=Math.atan(aim/g)*smooth(0,9,b.v)
  const rate=1.56-.12*smooth(33,77,b.v)
  const request=rate*Math.tanh((target-b.lean)*5.14/rate)
  // A rider can catch a falling bike faster than they can start a
  // lean. Reserve that damping for torque opposing the existing roll.
  const limit=6.2+2.6*Math.max(0,b.rollRate*(b.rollRate-request))
  const torque=limit*Math.tanh(16*(request-b.rollRate)/limit)
  // Preserve angular momentum in free flight. A steering input only
  // produces a force while the contact patch carries load.
  if(!b.air)b.rollRate+=torque*smooth(0,.47,b.load)*dt
  else b.rollRate*=Math.exp(-2.78*dt)
  b.lean=clamp(b.lean+b.rollRate*dt,-1.096,1.096)
  const steerAngle=1.41*g*Math.tan(b.lean)/Math.max(80,b.v*b.v)
  b.bar=damp(b.bar,b.air?0:steerAngle-torque*1.21/Math.max(430,b.v*b.v),26,dt)
  if(!b.air){
    const lateral=clamp(g*Math.tan(b.lean),-b.cornerGrip,b.cornerGrip)+gravityAssist
    b.vx+=(lateral-demand)*dt
  }
  b.vx=clamp(b.vx,-b.v*.22,b.v*.22)
  b.x+=b.vx*dt
}

// At sustained lateral load, the wheels point slightly further into
// the corner than the direction of travel. The carcass flexes even
// before the tyres break traction. The effect fades as they unload.
export function slip(b) {
  const lateral=Math.tan(b.lean)
  return lateral*(.012+.008*lateral*lateral+.012*b.scrub)*smooth(.034,.87,b.load)
}

// Resolve millimetre-scale motion separately from weight transfer. A
// ridge reaches the fork first. Each damper reacts to relative velocity
// across it, then the springs bring the frame back to ride height.
function roadInput(b,dt){
  const dx=halfBase*b.vx/Math.max(1,b.v)
  const touch=smooth(.033,.66,b.load)
  const front=b.frontLoad>0?roadRelief(b.s+halfBase,b.x+dx)*touch:0
  const rear=b.load>b.frontLoad?roadRelief(b.s-halfBase,b.x-dx)*touch:0
  const df=front-b.frontStep,dr=rear-b.rearStep
  b.frontStep=front
  b.rearStep=rear
  const previous=b.rippleV
  b.rippleV+=12.6*(df+dr)
  b.rockV+=19.9*(df-dr)
  spring(b,'ripple',.5*(front+rear),3.15,.75,dt)
  spring(b,'rock',(front-rear)/(2*halfBase),3.72,.73,dt)
  return (b.rippleV-previous)/dt
}

// Spring and damper reaction per unit mass, with a progressive bump stop.
// An extended fork cannot push on the road across an air gap.
function suspension(height,speed){
  if(height>SAG)return 0
  const rate=390
  const damping=2*(speed<0?.68:1.1)*Math.sqrt(rate)
  const stop=Math.max(0,-height-.039)
  return Math.max(0,G-rate*height+15000*stop*stop-(damping+1500*stop)*speed)
}

function travel(b,time,dt,rival=false) {
  const s=b.s
  const speed=Math.sqrt(Math.max(0,b.v*b.v-b.vx*b.vx))
  const horizontal=b.flight>0?Math.sqrt(Math.max(0,speed*speed-b.vy*b.vy)):speed/Math.hypot(1,grade(s,b.x))
  b.s+=horizontal*dt/(1-curvature(s)*b.x)
  if(!b.finish && b.s>=FINISH) b.finish=time+dt*(FINISH-s)/(b.s-s)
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
  b.load=b.air?0:damp(b.load,Math.min(3,support/G),52,dt)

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
  spring(b,'dive',transfer,3.55,.76,dt)
  // When the springs extend off the lip, the wheels move away from
  // the chassis. Releasing drive sag must not rotate it in midair.
  if(extended&&!support)b.pitch+=dive-b.dive
  b.frontLoad=clamp(.515*b.load-b.dive*9.6,.025*b.load,.97*b.load)
  if(frontShare!==undefined)b.frontLoad+=landing*(frontShare*b.load-b.frontLoad)
  // Even the filtered load belongs entirely to the tyre on the road.
  if(rival&&(!support||landing||extended)&&offset+Math.abs(split)>SAG)b.frontLoad=split>0?0:b.load

  // Read the approaching change in gradient and take weight on the
  // pegs before the front goes light. Keep the legs ready in flight.
  const lead=rival?.11:0
  const entry=lead?grade(b.s+lead*horizontal,b.x+lead*b.vx):slope
  const ahead=lead+.26
  const fall=horizontal*(entry-grade(b.s+ahead*horizontal,b.x+ahead*b.vx))/.26
  const ready=(rival?.84:.68)*smooth(1.05*G,1.75*G,fall)
  // Rise quickly on the pegs, but let the knees bend progressively
  // as the wheels come back under load. Keep some travel for impact.
  const stand=rival&&b.air?1:Math.max(ready,smooth(0,.145,b.air))
  spring(b,'brace',stand,stand>b.brace?1.62:1.15,.97,dt)
  // Reach over the tank as the flight path turns down relative to the
  // frame. A change of road slope under free wheels cannot move the rider.
  const approach=b.pitch-Math.atan2(vy,horizontal)
  const fold=rival?smooth(.043,.09,approach):smooth(.01,.085,approach)
  spring(b,'fold',b.brace*fold,rival?1.85:1.38,.935,dt)
  // The arms take up deceleration before the rider can sit up. Dipping
  // the clutch or unloading the gearbox briefly releases the pull.
  spring(b,'surge',b.air?0:clamp(-.0047*b.accel,-.035,.055),2.67,.73,dt)
  const upright=(.74*b.brake+.26*smooth(1.9,9,-b.accel))*smooth(2,13,b.v)*smooth(.05,.42,b.load)
  spring(b,'posture',upright,upright>b.posture?1.52:.97,.96,dt)
  spring(b,'tuck',smooth(.24,.94,b.gas)*smooth(16,46,b.v)*(1-.71*b.brace),1.15,.93,dt)

  // Shift across the saddle in anticipation of the coming load. Average
  // the bend over a length of road so a kink doesn't snap the hips over.
  const turn=heading(b.s+b.v*.82)-heading(b.s+.28*b.v)
  const expected=Math.atan(b.v*turn/(.54*G))
  const angle=b.lean+.118*b.rollRate
  const setup=.48*smooth(.02,.54,Math.abs(expected))*(1-smooth(.51,.86,Math.abs(angle)))
  const across=Math.sin(angle+(expected-angle)*setup)
  const seat=across*(.21+.79*smooth(.02,.77,Math.abs(across)))*(1-.75*b.brace)
  spring(b,'hips',seat,Math.abs(seat)>Math.abs(b.hips)?1.61:1.18,.96,dt)
  // The shoulders trail the hips, then stay inside as the bike comes
  // up underneath the rider. Eyes look further through the corner.
  const shoulder=.69*b.hips+.31*Math.sin(b.lean)-.037*b.rollRate
  spring(b,'shoulders',shoulder,2.03,.92,dt)
  const exit=heading(b.s+b.v*1.55)-heading(b.s)
  spring(b,'gaze',exit+.071*expected+.032*b.rollRate,1.83,.9,dt)
  // Shoulders keep moving as the suspension takes the load. The
  // helmet follows through the neck, independently of wheel travel.
  const buzz=roadInput(b,dt)
  b.flexV+=.43*(support-G+buzz)*dt
  spring(b,'flex',0,2.11,.97,dt)
  spring(b,'nod',b.flex,2.32,.95,dt)
}

// Pelvis displacement from the saddle. Fold the legs on the way down,
// leaving the last part of the stroke for the load through the pegs.
export function seatLift(b) {
  return .066*b.brace-.034*b.fold-.16*b.flex
}

export function racingLine(s) {
  const line=-.983+.288*Math.sin(s*.016-1.2)+.26*Math.sin(s*.027)
  // Run out from the cottage wall towards the crown and set up
  // for the left kink beyond the terrace.
  // Stand the bike up before the raised lip and leave room to land
  // before moving back towards the crown.
  const away=smooth(CREST+4,CREST+70,s)
  const entry=line+.493*smooth(5,54,s)*smooth(119,54,s)-(line+.938+.068*away)*smooth(435,516,s)*smooth(760,630,s)
    + .272*(away-smooth(CREST+73,766,s))
    + 2.25*(smooth(732,861,s)-smooth(862,1016,s))
  const coast=smooth(930,1020,s)
  return entry*(1-coast)+coast*(-.584+.125*Math.cos(s*.012)-.098*Math.sin(s*.021+.23))
}

// Only the following rider gets the tow. It falls away as soon as
// the rider pulls out of the narrow wake to pass.
function tow(gap,dx){
  return smooth(26,2,gap)*smooth(0,2,gap)*smooth(.69,.16,Math.abs(dx))
}

function opponent(b,time,dt,player=null,gap=Infinity) {
  const s=b.s
  const corner=39.5-.61*smooth(844,903,s)
  const brakeAt=836.9,gasAt=951.13
  const target= s<brakeAt ? Math.sqrt(corner*corner+2*12.07*(brakeAt-s)) :
    (s<gasAt ? corner : Math.sqrt(corner*corner+2*8.53*(s-gasAt)))
  // Feed forward the force needed to hold the apex speed instead of
  // repeatedly cracking the throttle open against the brake.
  const drag=.001075*b.v*b.v+.25
  const maintain=(drag+1.5+G*grade(s))/(Math.min(10.7,521/b.v)+1.5)
  const decel=smooth(830,820,s)
  let braking = clamp((b.v-target)*.67 + .88*decel)
  // Settle the bike on approach, then let the fork extend over the lip.
  const settle=.4*smooth(CREST-28,CREST-14,s)*smooth(CREST+1,CREST-12,s)
  // Roll off as the rear leaves the road. Pick up the throttle just
  // before touchdown so the rear is driving as the shock compresses.
  const closing=b.flight>.1?b.v*grade(s,b.x)-b.vy:0
  const pickup=closing>0?.48*smooth(.13,.018,b.air/closing):0
  const drive=Math.max(pickup,(1-settle)*(1-smooth(.006,.084,b.flight))*(1-.52*smooth(.018,.135,b.landed)))
  let throttle = s<675 ? drive : clamp(maintain+(target-b.v)*.51+1.1*smooth(gasAt-3,gasAt+3,s),0,1-.038*smooth(65,68,b.v))
  const ahead=s+Math.min(25,b.v*.43)
  let offset=racingLine(ahead), draft=0
  if(player&&gap>-2.05&&gap<26){
    const dx=b.x-player.x,closing=b.v-player.v
    draft=tow(gap,dx)
    // Once alongside, hold a side until the other bike is clear.
    // Read lateral motion and allow for the space occupied by a lean.
    const approach=gap<1.6+Math.max(0,closing)*1.27
    if(!approach&&(gap>6||gap>1.9&&closing<-.15))b.passSide=0
    if(approach||b.passSide){
      const path=player.x+clamp(.29*player.vx,-.65,.65)
      const edge=Math.min(width(s),width(ahead))-.95
      if(!b.passSide){
        const line=offset-path
        b.passSide=gap<2.2?Math.sign(dx)||1:
          Math.abs(path)>edge-1.34?-Math.sign(path):Math.sign(line+.46*dx)||1
      }
      const side=b.passSide
      const overlap=side*(Math.sin(player.lean)-Math.sin(b.lean))
      const room=clamp(1.08+.61*overlap,.9,1.7)
      const alongside=smooth(-2.05,-.8,gap)*smooth(3.5,1.5,gap)
      const attack=smooth(6+1.27*Math.max(0,closing),3,gap)*smooth(-.2,1.4,gap)
      const space=room+.34*attack*smooth(0,1.5,closing)
      const move=clamp(space-side*(offset-path),0,2.9)
      offset=clamp(offset+side*move*Math.max(alongside,attack),-edge,edge)
      // If the gap is shutting faster than we can get alongside, roll
      // off and then brake. Both bikes have the same traction limits.
      const lateral=side*(dx+.18*(b.vx-player.vx))
      if(gap>0&&lateral<room&&closing>0){
        const risk=smooth(room,.48,lateral)*smooth(2.9+.77*closing,2.05+.22*closing,gap)
        throttle*=1-risk
        braking=Math.max(braking,risk*smooth(.45,4,closing))
      }
    }
  }else b.passSide=0
  engine(b,throttle,braking,draft,dt,true)
  const sideSpeed=clamp((offset-b.x-.14*b.vx)*2.5,-2.6,2.6)
  steer(b,sideSpeed,dt)
  travel(b,time,dt,true)
}

// The helmet follows the sprung frame. Share the hang-off position
// between the rider's eye and the clearance test at the stone walls.
export function ridingPose(race) {
  const b=race.player
  // On a fast sweeper stay tucked into the bubble. The chassis
  // carries more of the lean when the upper body stays over the tank.
  const bankAngle=Math.abs(b.lean)
  const tuck=smooth(54,72,b.v)*(1-smooth(.61,.906,bankAngle))
  const roll=b.lean-(.327-.079*tuck)*b.hips
  const hang=(.66*b.shoulders+.34*b.hips)*(1-.399*tuck)
  const room=smooth(.996,1.529,width(b.s)-Math.abs(b.x))
  // Keep sight over the inside edge of the screen when the rival
  // is outside our line. Stay up as the bike tips beneath the rider.
  const outside=smooth(.016,.147,-race.look*Math.sign(hang))
  const reach=hang*outside*(.53+.47*room)
  const across=Math.abs(b.hips)
  const lift=smooth(.015,.51,across)*(1-smooth(.49,.92,across))*(1-.656*tuck)
  const x=(.244+.116*room)*hang+.109*reach+.118*race.look+.016*race.lift+race.sway+.79*race.buffet
  const y=1.248-.04*b.tuck+.046*race.following+race.head+.31*seatLift(b)-.17*b.flex-.65*b.nod+.102*b.posture-.016*race.lift-.024*b.brace
    +(.199-.039*room)*hang*hang+.046*outside*Math.abs(hang)+.043*lift*(1-b.posture)-.068*Math.abs(race.look)
  const forward=.081*hang*hang+.156*outside*Math.abs(hang)+.055*lift*(1-b.posture)
  const z=-.038-.023*b.tuck+.109*b.posture+.046*Math.abs(race.look)-race.reach+.024*race.lift-.019*b.brace+.023*race.following-.69*b.surge
  const chin=.089*race.lift-.055*race.following-.38*b.nod-.021*b.posture
  return {x,y,z,roll,hang,forward,chin}
}

// Resolve the rider's line of sight at the physics rate. The neck filters
// pitch and roll independently of the arms, which follow the steering head.
function helmet(r,dt){
  const b=r.player,s=b.s,v=b.v/70
  const {hang,chin}=ridingPose(r)
  const gap=r.rival.s-s
  const clear=(1-smooth(-3,-.4,gap)*smooth(17,8,gap))*smooth(.89,.33,Math.abs(b.lean))
  const near=heading(s+v*31)
  const exit=heading(s+v*69)-near
  const slope=Math.atan2(surfaceY(s+v*14+9,b.x)-surfaceY(s+v*14-9,b.x),18)
  const hill=clear*.185*(grade(s+v*46,b.x)-slope)
  const pitch=.57*b.pitch+.43*slope-.246+chin+hill+.16*b.dive
    +.032*Math.abs(r.look)+.143*r.look*hang-.043*hang*hang-.17*b.surge+.017*b.posture
  const yaw=-Math.atan2(b.vx,b.v||1)-.37*(near-heading(s))+.179*hang
    -clear*(.31*exit+.073*hang)-.79*r.look-.105*b.gaze
  const roll=-.267*b.lean-(.031+.066*Math.abs(hang))*hang+.049*r.look
  if(!dt){
    r.sight=yaw;r.horizon=pitch;r.tilt=roll
    return
  }
  spring(r,'sway',-.034*b.rollRate,2.18,.92,dt)
  spring(r,'sight',yaw,1.79,.97,dt)
  spring(r,'horizon',pitch,2.27,.86,dt)
  spring(r,'tilt',roll,1.74,.93,dt)
}

function hitsWall(race) {
  const b=race.player,side=Math.sign(b.x)
  const {roll,x,y,z}=ridingPose(race)
  const sn=side*Math.sin(roll),cs=Math.cos(roll)
  const reach=side*b.x
  const helmet=reach+side*x*cs+y*sn+.148
  const bars=reach+.405*cs+.907*sn+.54*side*(slip(b)+b.vx/Math.max(1,b.v))
  for(const [from,to,height] of boundaries(side)){
    if(b.s+.6<from||b.s-.2>to)continue
    if(b.s+.52<=to&&bars>wallEdge(b.s+.52,side)-.103)return true
    const edge=wallEdge(b.s-z,side)
    if(helmet<edge-.103||b.s-z+.148<from)continue
    const crown=wallTop(b.s-z,height)+.162+camber(b.s,side*edge)-camber(b.s,b.x)
    if(y*cs-side*x*sn+b.heave+b.air-.15<crown)return true
  }
  return false
}

export function step(race, input, dt=STEP) {
  if(race.result) return
  const {rival:o,player:p}=race
  const start=p.s, speed=p.v
  const delta=o.s-p.s
  const draft=tow(delta,o.x-p.x)
  engine(p,input.gas,input.brake,draft,dt)
  // A light touch chooses a line on the straights. Sustained cornering
  // takes deliberate pressure, leaving the entry and exit to the rider.
  const bend=curvature(p.s+.28*p.v),demand=bend*p.v*p.v
  const effort=Math.sign(bend)*smooth(3.16,12,Math.abs(demand))*smooth(.0014,.004,Math.abs(bend))
  race.pressure=damp(race.pressure,input.steer,10,dt)
  race.effort=damp(race.effort,effort,Math.abs(effort)>Math.abs(race.effort)?18:3.65,dt)
  // On exit part of the pressure holds the existing arc as the bike
  // stands up. Don't turn it all into a sudden dash for the inside wall.
  const line=race.pressure-race.effort
  const release=Math.abs(demand)-Math.abs(curvature(p.s+.45*p.v)*p.v*p.v)
  const opening=smooth(.02,.52,line*Math.sign(bend))*smooth(.18,1.7,release)
  steer(p,Math.min(3,p.v*.064)*line*(1-.62*opening),dt)
  travel(p,race.time,dt)
  if(o.s<FINISH+175)opponent(o,race.time,dt,p,-delta)
  race.time+=dt
  race.bump=Math.max(0,race.bump-dt)
  contact(race,delta)
  const limit=width(p.s)+.04
  if(Math.abs(p.x)>limit || Math.abs(p.x+.67*Math.sin(p.lean))>limit+.09 ||
    Math.abs(p.x)>limit-1.61&&hitsWall(race)) race.result='Off course'
  if(start>=CREST&&start<TURN_IN&&input.brake>.12)race.brakeAt??=start
  if(start<TURN_IN&&p.s>=TURN_IN)race.entrySpeed=speed+(p.v-speed)*(TURN_IN-start)/(p.s-start)
  if(race.practice&&p.s>=BEND_EXIT&&!race.result){
    race.practiceTime=race.time-dt*(p.s-BEND_EXIT)/(p.s-start)
    race.result='Bend clear'
  }
  if(p.finish && !race.result) {
    race.result=(!o.finish || o.finish>p.finish)?'Victory':'Second place'
    // Get an exact split even when the other rider has not crossed yet.
    const chasing={...o}
    for(let t=race.time;!chasing.finish;t+=dt) opponent(chasing,t,dt)
    race.gap=chasing.finish-p.finish
  }
  follow(race,dt)
}

function contact(race,delta){
  const {rival:o,player:p}=race
  const diff=o.s-p.s, dx=p.x-o.x
  const gap=Math.abs(diff), side=Math.sign(dx)||1
  if(gap<2.05){
    // The tyres can meet end to end. Once the front wheel is alongside
    // the rear, only resolve lateral overlap of wheels and bodywork.
    const body=smooth(1.91,.39,gap)
    const lean=side*(Math.sin(o.lean)-Math.sin(p.lean))
    const clearance=.174+body*Math.max(.23,.638+.72*lean)
    if(Math.abs(dx)<clearance){
      const closing=side*(o.vx-p.vx)
      if (!race.result&&((diff>0 && p.v-o.v>5.4)||closing>4.6)) race.result='Contact'
      else {
        if(Math.abs(delta)>=2.05){
          const rear=diff>0?p:o, front=diff>0?o:p
          rear.s=front.s-2.05
          rear.v=Math.max(0,Math.min(rear.v,front.v-.8))
        }else{
          // Share the separating impulse. A glancing brush sheds
          // speed in proportion to the impact, on both machines.
          const separate=.5*side*(clearance-Math.abs(dx))
          p.x+=separate
          o.x-=separate
          const impulse=.64*side*Math.max(0,closing)
          p.vx+=impulse
          o.vx-=impulse
          if(!race.bump){
            const loss=Math.min(1.3,.12+.28*Math.abs(impulse))
            p.v=Math.max(0,p.v-loss)
            o.v=Math.max(0,o.v-loss)
          }
        }
        race.bump=.28
      }
    }
  }
}

// Ride on through the timing beam. The result and splits are locked
// while the riders roll out of the throttle and straighten up.
export function rollOut(race,dt=STEP){
  const {player:p,rival:o}=race
  const delta=o.s-p.s,gap=Math.abs(delta)
  const front=delta>0?o:p,rear=delta>0?p:o
  // Leave room for the rider ahead to roll off. Once alongside, hold
  // separate lines until both rear tyres have cleared the other bike.
  const dx=p.x-o.x
  const room=Math.abs(dx+.33*(p.vx-o.vx))
  const pullClear=smooth(5.9,2.3,gap)*smooth(1.2,.53,room)
  const brake=smooth(1.12,.46,room)*smooth(4.6,2.2,gap-.51*(rear.v-front.v))
  const space=Math.sign(dx||1)*smooth(5,1.6,gap)*smooth(1.55,.74,room)
  for(const b of [p,o]){
    if(b===o&&!b.finish&&!race.practice){
      opponent(b,race.time,dt)
      continue
    }
    engine(b,b===front?pullClear:0,b===rear?brake:0,0,dt,b===o)
    const margin=Math.max(0,Math.abs(b.x)-1.9)
    steer(b,(b===p?space:-space)-Math.sign(b.x)*margin*1.63,dt)
    travel(b,race.time,dt,b===o)
  }
  race.time+=dt
  race.bump=Math.max(0,race.bump-dt)
  contact(race,delta)
  follow(race,dt)
}

function follow(race,dt){
  const {rival:o,player:p}=race
  const diff=o.s-p.s,dx=p.x-o.x,side=Math.sign(dx)||1
  const alongside=smooth(6.3,1.35,diff)*smooth(-1.7,-.42,diff)*smooth(.54,1.13,Math.abs(dx))
  // The approaching engine reaches the rival's side. A small head turn
  // follows the pass, fading as the road ahead demands attention.
  const crossing=smooth(1.68,.54,diff)*smooth(-2.7,-.74,diff)*smooth(.36,1.15,Math.abs(dx))
  spring(o,'check',side*crossing*smooth(4.6,1.9,Math.abs(dx))*smooth(.54,.16,Math.abs(o.lean)),2.44,.839,dt)
  // A moving rival draws a brief look. The rider returns focus to the
  // road ahead as soon as the exit line or another turn needs attention.
  race.attention=clamp(race.attention+dt*(alongside-.36)*1.398,0,2.43)
  // A rider can check an approaching bike with their eyes. Only a
  // fraction of a peripheral glance should turn the entire helmet.
  const glance=.317*Math.tanh(Math.atan2(-dx,Math.max(.5,diff))/.317)
  const clear=smooth(.48,.046,Math.abs(p.lean))
  const focus=(1-.883*smooth(1.43,2.41,race.attention))*(.162+.838*clear)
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
  spring(race,'buffet',(.007+.006*wake)*(p.v/72)**2*gust,3.39,.762,dt)
  // Fore-aft weight transfer through the arms. Vertical response is
  // already in the frame, shoulders and neck shared by both riders.
  spring(race,'head',p.air?0:.0039*p.accel,2.37,.91,dt)
  helmet(race,dt)
}

