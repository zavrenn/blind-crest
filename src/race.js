import {FINISH, bank, clamp, curvature, damp, surfaceY, grade, smooth, width, CREST, boundaries, wallEdge, wallTop, camber} from './track.js'

export const STEP = 1/180
const G = 9.81
const vmax = [0, 30, 42, 52, 62, 71, 81]

function bike(s, x,v=62) {
  return { s,x,v, vx:0, y:surfaceY(s,x), vy:v*grade(s), air:0, flight:0, closing:0,
    lean:Math.atan(62**2*curvature(s)/G), pitch:grade(s), pitchRate:0, rollRate:0,
    heave:0, heaveV:0, dive:0, diveV:0, brace:0, braceV:0, flex:0,flexV:0, nod:0,nodV:0, load:1, accel:0, brake:0, gas:1,
    gear:5, rpm:14000*v/vmax[5], cut:0, power:1,
    frontSpeed:v, rearSpeed:v, frontRoll:0, rearRoll:0, landed:0, finish:0 }
}
export function newRace() {
  return {time:0, player:bike(0,-.34), rival:{...bike(3.73,-1.113,62.41),lean:.259,vx:.312,check:0,checkV:0},
    result:'', gap:0, attention:0, look:-.026, lookV:0, head:0, headV:0, buffet:0, buffetV:0,reach:0,reachV:0, lift:0, liftV:0, following:.926,followingV:0, shock:0, bump:0}
}
function spring(o,k,to,hz,zeta,dt,baseSpeed=0) {
  const omega = 2*Math.PI*hz
  const vel = k+'V'
  o[vel] += ((to-o[k])*omega*omega-2*zeta*omega*(o[vel]-baseSpeed))*dt
  o[k] += o[vel]*dt
}

function engine(b, gas, brake, draft, dt, rival=false) {
  b.gas = damp(b.gas,brake?0:gas,21,dt)
  b.brake = damp(b.brake,brake,15,dt)
  b.cut = Math.max(0,b.cut-dt)
  const ratio=b.v/vmax[b.gear]
  const contact=b.air<=.002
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
  const drag = (.001075-draft*.000004)*b.v*b.v + .25
  const limit=contact?1:smooth(1,.976,b.rearSpeed/vmax[b.gear])
  b.power=b.cut>.025?0:b.gas*limit
  const engineForce=b.power*drive - 1.5*(1-b.gas)
  // Grip drops as the suspension unloads over a convex road.
  const grip = 16.7*b.load
  const force = clamp(engineForce - (12.1-drag-1.5)*b.brake,-grip,grip)
  b.accel = contact*force-drag-G*(contact?grade(b.s,b.x):b.vy/Math.max(1,b.v))
  b.v = clamp(b.v + b.accel*dt,0,81.5)

  // Tyre speeds in metres per second at the tread. Off the road the
  // motor only has to spin the rear wheel and driveline. The opposite
  // torque raises the nose under power and lowers it on the brakes.
  if(contact){
    // Brief slip after a landing as the carcasses load up.
    const slip=b.flight||b.landed>.081
    b.rearSpeed=slip?damp(b.rearSpeed,b.v,36,dt):b.v
    b.frontSpeed=slip?damp(b.frontSpeed,b.v,43,dt):b.v
  }else {
    const rear=Math.max(0,b.rearSpeed+(engineForce*7.6-14*b.brake-.43)*dt)
    const front=Math.max(0,b.frontSpeed-(.45+132*b.brake)*dt)
    b.pitchRate+=.0067*(rear-b.rearSpeed)+.0038*(front-b.frontSpeed)
    b.rearSpeed=rear
    b.frontSpeed=front
  }
  b.rpm=damp(b.rpm,Math.max(1650,14000*b.rearSpeed/vmax[b.gear]),29,dt)
  b.frontRoll-=b.frontSpeed*dt
  b.rearRoll-=b.rearSpeed*dt
}

// Accelerate across the road as well as around the bend. Both use
// the same available grip and the same finite roll rate.
function steer(b, correction, dt) {
  const k=curvature(b.s), g=G*Math.cos(b.pitch)
  const demand=b.v*b.v*k/(1-k*b.x)
  const gravityAssist=-G*bank(b.s,b.x)
  const capacity=17.8*Math.sqrt(1-.57*b.brake**2)
  const aim=clamp(demand+correction-gravityAssist,-capacity,capacity)
  const target=Math.atan(aim/g)*smooth(0,9,b.v)
  const diff=clamp((target-b.lean)*9,-2.7,2.7)
  // Preserve angular momentum in free flight. A steering input only
  // produces a force while the contact patch carries load.
  if(b.air<.002)b.rollRate=damp(b.rollRate,diff,18,dt)
  else b.rollRate*=Math.exp(-2.78*dt)
  b.lean=clamp(b.lean+b.rollRate*dt,-1.096,1.096)
  if(b.air<.002){
    const lateral=clamp(g*Math.tan(b.lean),-capacity,capacity)+gravityAssist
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
  return lateral*(.012+.008*lateral*lateral)*smooth(.034,.87,b.load)
}

function travel(b,time,dt) {
  const s=b.s
  const speed=Math.sqrt(Math.max(0,b.v*b.v-b.vx*b.vx))
  const horizontal=b.flight>0?Math.sqrt(Math.max(0,speed*speed-b.vy*b.vy)):speed/Math.hypot(1,grade(s,b.x))
  b.s+=horizontal*dt/(1-curvature(s)*b.x)
  if(!b.finish && b.s>=FINISH) b.finish=time+dt*(FINISH-s)/(b.s-s)
  const road=surfaceY(b.s,b.x)
  const vertical=horizontal*grade(b.s,b.x,b.vx/Math.max(1,horizontal))
  const load=clamp(1+(vertical-b.vy)/(G*dt),0,3)
  b.vy-=G*dt
  b.y=Math.max(road,b.y+b.vy*dt)
  b.air=b.y-road
  b.closing=0
  b.landed*=Math.exp(-12*dt)
  if (b.air<.0002 && b.vy<=vertical+.03) {
    if (b.flight>.1) {
      b.landed=clamp((vertical-b.vy)/6)
      // The tyres return to the road's vertical speed immediately. Carry
      // the closing velocity into the sprung mass and damp the rebound.
      b.closing=Math.min(4.1,vertical-b.vy)
      b.heaveV-=b.closing*(.988-.104*smooth(1.,2.9,b.closing))
      b.load=1+2.86*b.landed
      b.diveV-=.6*b.landed
    }
    b.y=road; b.vy=vertical; b.air=0; b.flight=0
  } else b.flight+=dt
  b.load=damp(b.load,b.air>.001?0:load,23,dt)
  // At takeoff, the rear tyre unloads after the fork. The initial
  // nose-up impulse depends on drive and spring load at release.
  // Air drag then rotates the chassis towards the flight path.
  if(b.air>.001){
    const direction=Math.atan2(b.vy,horizontal)
    const drag=b.v*b.v*.000536
    b.pitchRate+=dt*drag*(direction-b.pitch-.245-.42*b.pitchRate)
    b.pitch+=dt*b.pitchRate
  }else{
    b.pitchRate=b.gas*(.15+.461*smooth(.001,.019,-b.heave))
    b.pitch=damp(b.pitch,Math.atan(grade(b.s,b.x)),18,dt)
  }
  // Extend under unloading, then prepare to meet the road. Solve the
  // remaining free flight relative to the slope below the wheels.
  const relative=b.vy-vertical
  const remaining=(relative+Math.sqrt(relative*relative+2*G*b.air))/G
  const brace=smooth(.0,.057,b.air)*smooth(.0,.052,remaining)
  spring(b,'brace',brace,4.13,.952,dt)
  // Over uneven tarmac the shoulders follow the load at the saddle
  // and pegs with a delay. The landing impulse carries the larger hit.
  const pressure=(b.load-1)*smooth(0,.79,b.load)*(1-b.brace)*(1-smooth(0,.04,b.landed))
  spring(b,'flex',b.landed+.147*pressure,3.46,.73,dt)
  // The helmet follows the shoulders through the neck. A short bump
  // has already unloaded the fork by the time the head settles.
  spring(b,'nod',b.flex,3.84,.637,dt)
  spring(b,'heave',.019*(1-b.load),4.51,.579,dt)
  spring(b,'dive',clamp((b.accel*(1-smooth(.001,.12,b.air)))*.004,-.056,.033),3.8,.61,dt)
}

export function racingLine(s) {
  const line=-.983+.288*Math.sin(s*.016-1.2)+.26*Math.sin(s*.027)
  // Run out from the cottage wall towards the crown and set up
  // for the left kink beyond the terrace.
  const entry=line+.493*smooth(5,54,s)*smooth(119,54,s)-(line+1.486)*smooth(441,551,s)*smooth(760,630,s)
    + .763*(smooth(CREST-24,CREST+61,s)-smooth(CREST+73,766,s))
    + 2.25*(smooth(732,861,s)-smooth(862,1016,s))
  const coast=smooth(930,1020,s)
  return entry*(1-coast)+coast*(-.584+.125*Math.cos(s*.012)-.098*Math.sin(s*.021+.23))
}

function opponent(b,time,dt) {
  const s=b.s
  const corner=40.05-.61*smooth(844,903,s)
  const brakeAt=836.9,gasAt=951.13
  const target= s<brakeAt ? Math.sqrt(corner*corner+2*12.07*(brakeAt-s)) :
    (s<gasAt ? corner : Math.sqrt(corner*corner+2*8.53*(s-gasAt)))
  // Feed forward the force needed to hold the apex speed instead of
  // repeatedly cracking the throttle open against the brake.
  const drag=.001075*b.v*b.v+.25
  const maintain=(drag+1.5+G*grade(s))/(Math.min(10.7,521/b.v)+1.5)
  const decel=smooth(830,820,s)
  const braking = clamp((b.v-target)*.67 + .88*decel)
  const throttle = s<675 ? 1-smooth(0,.125,b.air) : clamp(maintain+(target-b.v)*.51+1.1*smooth(gasAt-3,gasAt+3,s),0,1-.038*smooth(65,68,b.v))
  engine(b,throttle,braking,0,dt,true)
  const offset = racingLine(s+Math.min(25,b.v*.43))
  const sideSpeed=clamp((offset-b.x)*2.5,-2.6,2.6)
  steer(b,3.9*(sideSpeed-b.vx),dt)
  travel(b,time,dt)
}

// The helmet follows the sprung frame. Share the hang-off position
// between the rider's eye and the clearance test at the stone walls.
export function ridingPose(race) {
  const b=race.player
  const lean=Math.sin(b.lean)
  // On a fast sweeper stay tucked into the bubble. The chassis
  // carries more of the lean when the upper body stays over the tank.
  const bankAngle=Math.abs(b.lean)
  const tuck=smooth(54,72,b.v)*(1-smooth(.61,.906,bankAngle))
  const roll=b.lean-(.333-.079*tuck)*lean*smooth(.25,.76,bankAngle)
  const hang=lean*smooth(.07,.96,bankAngle)*(1-.443*tuck)
  const room=smooth(.996,1.529,width(b.s)-Math.abs(b.x))
  // Keep sight over the inside edge of the screen when the rival
  // is outside our line. Stay up as the bike tips beneath the rider.
  const outside=smooth(.016,.147,-race.look*Math.sign(hang))
  const reach=hang*outside*(.53+.47*room)
  const lift=smooth(.21,.61,bankAngle)*(1-smooth(.638,1.02,bankAngle))*(1-.656*tuck)
  const x=.266*hang+.124*hang*room+.109*reach+.138*race.look+.016*race.lift-.021*b.rollRate+.68*race.buffet
  const y=1.236+.043*race.following+race.head-b.heave+.062*b.brake-.036*race.lift+.004*b.brace+(.199-.039*room)*hang*hang+.046*outside*Math.abs(hang)+.066*lift*(1-b.brake)-.068*Math.abs(race.look)
  const forward=.093*hang*hang+.156*outside*Math.abs(hang)+.078*lift*(1-b.brake)
  const z=-.041-.014*b.gas+.062*b.brake+.046*Math.abs(race.look)-race.reach+.035*race.lift-.019*b.brace+.023*race.following
  return {x,y,z,roll,hang,forward}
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
  const delta=o.s-p.s
  const draft=smooth(26,2,delta)*smooth(0,2,delta)*smooth(1.5,0,Math.abs(o.x-p.x))
  engine(p,input.gas,input.brake,draft,dt)
  // Assist with small course corrections. As lateral acceleration builds,
  // the rider has to supply more of the steering through the bend.
  const demand = curvature(p.s)*p.v*p.v
  const assist = .82/(1+(demand/8)**4)
  const sideSpeed=input.steer*Math.min(3.4,p.v*.0727)
  // Limit the rider's initial push on the bar. An abrupt lateral
  // acceleration here made the bike stand up again before the apex.
  const correction=3.9*(sideSpeed-p.vx)-(1-assist)*demand
  steer(p,4.76*Math.tanh(correction/4.76),dt)
  travel(p,race.time,dt)
  if(o.s<FINISH+175)opponent(o,race.time,dt)
  race.time+=dt
  race.shock=Math.max(p.landed, race.shock*Math.exp(-11*dt))
  race.bump=Math.max(0,race.bump-dt)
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
      if ((diff>0 && p.v-o.v>5.4)||closing>4.6) race.result='Contact'
      else {
        if(Math.abs(delta)>=2.05){
          const rear=diff>0?p:o, front=diff>0?o:p
          rear.s=front.s-2.05
          rear.v=Math.max(0,Math.min(rear.v,front.v-.8))
        }else{
          p.x=o.x+side*clearance
          if(closing>0)p.vx=o.vx+side*.38*closing
          if(!race.bump)p.v*=.974
        }
        race.bump=.28
      }
    }
  }
  const limit=width(p.s)+.04
  if(Math.abs(p.x)>limit || Math.abs(p.x+.67*Math.sin(p.lean))>limit+.09 ||
    Math.abs(p.x)>limit-1.61&&hitsWall(race)) race.result='Off course'
  if(p.finish && !race.result) {
    race.result=(!o.finish || o.finish>p.finish)?'Victory':'Second place'
    // Get an exact split even when the other rider has not crossed yet.
    const chasing={...o}
    for(let t=race.time;!chasing.finish;t+=dt) opponent(chasing,t,dt)
    race.gap=chasing.finish-p.finish
  }
  const alongside=smooth(6.3,1.35,diff)*smooth(-1.7,-.42,diff)*smooth(.54,1.13,Math.abs(dx))
  // The approaching engine reaches the rival's side. A small head turn
  // follows the pass, fading as the road ahead demands attention.
  const crossing=smooth(1.68,.54,diff)*smooth(-2.7,-.74,diff)*smooth(.36,1.15,Math.abs(dx))
  spring(o,'check',side*crossing*smooth(4.6,1.9,Math.abs(dx))*smooth(.54,.16,Math.abs(o.lean)),2.44,.839,dt)
  // A moving rival draws a brief look. The rider returns focus to the
  // road ahead as soon as the exit line or another turn needs attention.
  race.attention=clamp(race.attention+dt*(alongside-.36)*1.398,0,2.43)
  const glance=clamp(Math.atan2(-dx,Math.max(.5,diff)),-.804,.804)
  const clear=smooth(.48,.046,Math.abs(p.lean))
  const focus=(1-.883*smooth(1.43,2.41,race.attention))*(.162+.838*clear)
  // Track the rise of a nearby rider while keeping the road in sight.
  const angle=Math.atan2(o.air-p.air,Math.max(2,diff))
  const jump=smooth(19,5,diff)*smooth(1,4,diff)*clamp(angle*5.38,0,1.31)
  spring(race,'lift',jump,2.45,.847,dt)
  // In a close tow the rider raises their chin off the tank to pick up
  // the back tyre. Unweighting or hanging off ends that tucked position.
  const pursuit=smooth(5.43,3.4,diff)*smooth(2.,3.,diff)*smooth(.62,.23,Math.abs(p.lean))
  // In the turn keep the rear tyre and the exit in peripheral view.
  const chase=smooth(.241,.843,Math.abs(p.lean))*smooth(1,2.11,diff)*smooth(9,4,diff)
  const watch=alongside*focus+(1-alongside)*pursuit*.127
  spring(race,'look',glance*(watch+(.497-watch)*chase),2.08,.913,dt)
  spring(race,'reach',ridingPose(race).forward,2.93,.871,dt)
  spring(race,'following',pursuit*p.gas*(1.-smooth(.0,.229,o.air)),2.56,.931,dt)
  // Turbulence from the screen and the edge of the slipstream.
  // Pressure scales with airspeed squared. The neck filters the gusts.
  const wake=smooth(13,2,diff)*smooth(1,2,diff)*smooth(1.49,.434,Math.abs(dx))
  const gust=Math.sin(.217*p.s+1.61*Math.sin(.084*p.s))+.637*Math.cos(.387*p.s+.76*Math.sin(.158*p.s))
  spring(race,'buffet',(.007+.006*wake)*(p.v/72)**2*gust,3.39,.762,dt)
  // The spring works relative to the road. Under a vertical load the
  // wheels rise before the rider's head does. Free fall and the landing
  // impulse are handled separately from this sustained acceleration.
  const supported=smooth(.003,0,p.air)*(1-smooth(.04,.15,p.landed))
  race.headV-=.801*(p.closing+supported*dt*G*(p.load-1))
  // Some damping comes through the rider's arms, relative to the bars.
  // The rest stabilises the head as the forks return to ride height.
  spring(race,'head',p.heave+.0048*p.accel-.007*race.shock,4.2,.873,dt,.364*p.heaveV)
}

