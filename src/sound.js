import {clamp,smooth,rng,boundaries,wallEdge,resurfaced,point,heading} from './track.js'
import {deepTuck,ridingPose} from './race.js'

// Work in world space. A rider round the bend can be across the
// listener's shoulder even when both bikes are on the same line.
export function approach(listener,other,sight=0,ear=0){
  const a=heading(listener.s),b=heading(other.s)
  const [x,y,z]=point(listener.s,listener.x+ear,listener.wheelLift+1.19)
  const [u,v,w]=point(other.s,other.x+.45*Math.sin(other.lean??0),other.wheelLift+.55)
  const distance=Math.hypot(u-x,v-y,w-z)
  const range=Math.max(.65,distance)
  const dx=(u-x)/range,dy=(v-y)/range,dz=(w-z)/range
  const forward=angle=>dx*Math.sin(angle)-dz*Math.cos(angle)
  const right=angle=>dx*Math.cos(angle)+dz*Math.sin(angle)
  const velocity=(bike,angle)=>{
    const rise=bike.vy??0
    const speed=Math.sqrt(Math.max(0,bike.v*bike.v-bike.vx*bike.vx-rise*rise))
    return speed*forward(angle)+bike.vx*right(angle)+rise*dy
  }
  const receiver=velocity(listener,a),source=velocity(other,b)
  const doppler=clamp((343+receiver)/(343+source),.68,1.46)
  const facing=forward(a-sight),tail=forward(b)
  // Stereo azimuth depends on the horizontal bearing. A change in
  // height affects the distance without moving the bike left or right.
  const pan=clamp(right(a-sight)/Math.max(.35,Math.hypot(dx,dz)),-.89,.89)
  // The outlet projects backwards. Lose the upper harmonics when a
  // bike falls behind the helmet or recedes along the road.
  const close=smooth(5,1.2,distance)
  const direct=.88+.12*tail
  const volume=direct*(.56+.42*close)*smooth(175,95,distance)/(1+distance*.22)
  const clarity=(.72+.28*facing)/(1+.012*distance)
  // At the instant a bike draws level the radial velocity is zero,
  // but the air displaced by a fast pass is at its strongest.
  const passing=Math.abs(other.v-listener.v)
  const rush=close*(.21+.74*smooth(.5,14,passing))*(Math.max(other.v,listener.v)/72)**2
  return {pan,volume,clarity,doppler,rush}
}

// The same gusts that disturb the helmet and leathers modulate the
// air at the visor. In a tow the steady hiss drops but the air buffets.
export function helmetAir(r){
  const b=r.player,speed=b.v/72
  const pressure=speed*speed
  const exposed=clamp(.23*(1-b.tuck)+.18*(1-deepTuck(b))+.38*b.posture+
    .26*Math.abs(b.hips)+.21*Math.abs(r.look)+.18*b.brace)
  const gust=clamp(45*r.buffet+.16*b.flutter,-.55,.55)
  const flow=pressure*(1-.39*b.draft)
  const wind=flow*(.51+1.14*exposed+.41*gust)
  const cutoff=218+583*speed+814*exposed+150*gust-128*b.draft
  const buffet=pressure*(1.6+2.12*exposed+1.26*b.draft+1.91*gust)
  const cross=clamp(.93*b.shoulders-1.35*r.sight+.31*b.flutter,-1,1)
  const vent=flow*(.041+.158*exposed+.074*Math.abs(cross))
  return {wind,cutoff,buffet,cross,vent,exposed}
}

// One firing per cylinder every two revolutions. The pulse banks
// run at 100 cycles/s and the recorded intake peaks at 244 Hz.
export function engineNote(b,cylinders,doppler=1){
  const pitch=b.rpm/120*doppler
  const revs=smooth(2200,8500,b.rpm)
  // The ignition cut interrupts drive with the throttle still open.
  // Only a closed throttle gives the uneven firings of an overrun.
  const pumping=revs*(1-b.gas)
  const idle=(1-revs)*(1-b.gas)
  const level=.46+.51*b.power+.073*idle
  const crackle=pumping*(.56+.69*b.brake)+1.36*idle
  return {pitch,cycles:pitch/100,intake:pitch*cylinders/244,pumping,idle,level,crackle}
}

// The rider feels tread impacts through the bars and pegs as well as
// hearing air squeezed out of the contact patches. Both stop in flight.
export function contactNoise(b,seal=0){
  const load=Math.sqrt(b.load*smooth(.065,0,b.air))
  const speed=load*b.v/72
  const slide=Math.max(b.frontSlide,b.rearSlide)
  const stroke=Math.abs(b.forkPulse)+Math.abs(b.drivePulse)
  const ripple=clamp(3.7*b.rough+2.2*stroke+1.7*Math.abs(b.rippleV))
  const rumble=speed*(.12+1.16*ripple+.7*b.verge+.4*slide)
  const tread=speed*(.108+.086*seal+.21*b.scrub+.32*slide+.46*b.verge)
  const cutoff=1860+14*b.v+1120*seal+1660*b.scrub-1240*b.verge+870*b.frontSlide-950*b.rearSlide
  return {tread,rumble,cutoff}
}

// Generate two seconds of crank cycles during loading. These are
// source samples, so no live AudioContext is needed before a gesture.
function firingBank(order,rnd,kind,resonance){
  const sampleRate=48000
  const buffer=new AudioBuffer({numberOfChannels:1,length:sampleRate*2,sampleRate})
  const wave=buffer.getChannelData(0)
  const period=sampleRate/100
  // Every firing in this bank excites the same pipe. Evaluate
  // its response and the noise envelope once per bank.
  const count=Math.ceil(period*.81)
  const overrun=kind===2
  const hiss=overrun?1.08:.68
  const width=overrun?.000059:kind?.00018:.00048
  const ring=new Float64Array(count),noiseTail=new Float64Array(count)
  for(let j=0;j<count;j++){
    const t=j/sampleRate
    ring[j]=Math.sin(2*Math.PI*(kind?1080:487)*resonance*t)*Math.exp(-t*790)*.115
    noiseTail[j]=Math.exp(-t*455)
  }
  let timing=0
  for(let i=0;i<200;i++){
    timing=.79*timing+.012*(rnd()-.5)
    for(const angle of order){
      // Individual cylinders stop firing cleanly as the throttles
      // shut. Let isolated pulses through the exhaust on overrun.
      if(overrun&&rnd()<.8)continue
      const start=Math.round(period*(i+angle/720+timing+.005*(rnd()-.5)))
      const pressure=overrun ? .44+1.22*rnd() : .53+.55*rnd()
      // The short pressure release of an isolated firing is
      // audible as a tick at idle and a crackle on the overrun.
      const pulseWidth=width+.000131*rnd()
      // Advance each exponential by one sample, retaining the
      // pressure release time of this particular cylinder.
      const step=1/(sampleRate*pulseWidth)
      const fast=Math.exp(-step),slow=Math.exp(-.36*step)
      let peak=1,tail=1,air=0,k=(start+wave.length)%wave.length
      for(let j=0;j<count;j++){
        air=.82*air+.18*(rnd()*2-1)
        // Exhaust blowdown has a slower negative tail than the
        // short intake and misfire pulses. Balance the two lobes.
        const pulse=kind ? (1-j*step)*peak : 1.49*(peak-.36*tail)
        wave[k]+=pressure*(pulse+ring[j]+air*hiss*noiseTail[j])
        if(++k===wave.length)k=0
        peak*=fast
        tail*=slow
      }
    }
  }
  return buffer
}

function cylinders(order,seed,delay,resonance=1){
  const rnd=rng(seed)
  // Combustion, induction and overrun share the same firing order.
  const banks=[0,1,2].map(kind=>firingBank(order,rnd,kind,resonance))
  return {count:order.length,seed,delay,resonance,banks}
}

export function audio(frontages){
  // Crossplane four, flat-plane four, paired V4 and even-firing triple.
  const player=cylinders([0,270,450,540],881,.0028)
  const inline=cylinders([0,180,360,540],115,.0027)
  const vee=cylinders([0,90,290,380],373,.0022,1.21)
  const triple=cylinders([0,240,480],642,.0041,.82)
  let rumble, outside, paths, buffet, wake, passing, scrape
  let ctx, limiter, output, wind, tires, impact, motor, opponents, rim, vent
  let lastLanding=-1, lastTime=-1, lastBump=0
  let noise,offset=0
  let inductionSample,breathSample,breathing,cycle
  async function sample(name){
    try{
      const response=await fetch('./'+name+'.wav')
      if(!response.ok)throw Error(response.statusText)
      return await ctx.decodeAudioData(await response.arrayBuffer())
    }catch(error){
      // The synthesized engine and wind can play independently.
      console.warn('Could not load '+name,error)
    }
  }
  function breathe(b){
    const next=Math.floor((b.lungs+Math.PI/2)/(2*Math.PI))
    if(next===cycle)return
    cycle=next
    if(!breathSample||b.tension<.3)return
    const source=ctx.createBufferSource()
    source.buffer=breathSample
    source.playbackRate.value=.94+.21*b.tension
    source.connect(breathing)
    source.start()
    source.onended=()=>source.disconnect()
  }
  function gain(destination,value=0){
    const node=ctx.createGain()
    node.gain.value=value
    node.connect(destination)
    return node
  }
  function filter(destination,type,frequency,q=.71){
    const node=ctx.createBiquadFilter()
    node.type=type
    node.frequency.value=frequency
    node.Q.value=q
    node.connect(destination)
    return node
  }
  const targets=new WeakMap()
  function vary(param,value,response=.032,when=ctx.currentTime){
    if(targets.get(param)===value)return
    targets.set(param,value)
    if(response)param.setTargetAtTime(value,when,response)
    else param.setValueAtTime(value,when)
  }
  function airflow(destination,from,to) {
    const node=gain(destination)
    const n=ctx.createBufferSource()
    // Tap uncorrelated sections of one stereo noise bed for the wind,
    // induction hiss and road noise. Keep first-input setup short.
    if(!noise){
      noise=ctx.createBuffer(2,9*ctx.sampleRate,ctx.sampleRate)
      for(let ch=0;ch<2;ch++){
        const a=noise.getChannelData(ch)
        for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1
      }
    }
    n.buffer=noise
    n.loop=true
    const range=filter(node,'lowpass',to)
    n.connect(filter(range,'highpass',from))
    n.start(0,offset)
    offset=(offset+2.618)%noise.duration
    return {node,range}
  }

  // Each solid frontage returns exhaust sound from the correct side.
  // The delay follows the path via the mirror image of the moving bike.
  function echoes(side, high){
    const pan=ctx.createStereoPanner()
    pan.pan.value=side*(high?.83:.61)
    pan.connect(output)
    const volume=gain(pan)
    const delay=ctx.createDelay(.16)
    const lp=filter(volume,'lowpass',high?3350:2030)
    delay.connect(filter(lp,'highpass',113))
    outside.connect(delay)
    const spans=high?frontages.filter(a=>Math.sign(a[2])===side):[...boundaries(side)]
    // Drop spans as the bike clears them. A replay or restart can
    // put the listener before a frontage we have already passed.
    spans.sort((a,b)=>a[0]-b[0])
    let last,previous=-Infinity,first=0
    return (b,ear)=>{
      if(b.s<previous)first=0
      previous=b.s
      while(first<spans.length&&b.s>spans[first][1]+12)first++
      // The specular point is halfway back along the distance travelled
      // while the sound was in flight. Low walls return less than houses.
      const across=side*(b.x+.5*ear+.22*Math.sin(b.lean))
      const travel=2/Math.sqrt(343**2-b.v*b.v)
      let peak=0,t=0,hit
      for(let i=first;i<spans.length;i++){
        const span=spans[i]
        const [from,to,x]=span
        if(b.s<from-6)break
        if(b.s>to+12)continue
        const d=Math.max(.72,(high?Math.abs(x):wallEdge(b.s,side))-across)
        const s=b.s-.5*b.v*d*travel
        const w=smooth(from-6,from+1,s)*smooth(to+6,to-1,s)
        const strength=w*(high?1.62:.86*smooth(.42,1.22,x))/(1+.61*d)
        if(peak>=strength)continue
        peak=strength
        hit=span
        t=d*travel
      }
      // Fade between houses so a jump in distance doesn't bend the
      // pitch. Track the distance to a continuous wall smoothly.
      if(hit&&(!last||high&&hit!==last)){
        const change=ctx.currentTime+.007
        vary(volume.gain,0,.002)
        vary(delay.delayTime,t,0,change)
        vary(volume.gain,peak,.019,change)
      }else{
        if(hit)vary(delay.delayTime,t,.081)
        vary(volume.gain,peak,.029)
      }
      last=hit
    }
  }
  // Each four-stroke cycle takes two crank revolutions. Firing order
  // sets the intake and exhaust rhythm independently for each bike.
  function engine(spec) {
    const {count,delay,resonance,banks}=spec
    const rider=spec===player
    const pan=ctx.createStereoPanner()
    pan.connect(output)
    const master=gain(pan)
    master.connect(gain(outside,rider?1:.58))
    // Distance and the helmet shade the whole airborne sound, including
    // the other bike's airbox. The rider also hears the frame directly.
    const exhaust=filter(master,'lowpass',2700,.61)
    const airborne=rider?master:exhaust
    // Suppress sub-bass when the crank is barely turning. Keep the
    // short, audible part of each pulse and the fixed pipe resonance.
    const body=filter(filter(exhaust,'highpass',78),'peaking',274*resonance,1.2)
    const intake=filter(exhaust,'bandpass',880,.88)
    // The airbox recording loops across a 148 ms crossfade. Feed it
    // through the same load, direction and roadside echoes as the pipes.
    const airbox=gain(filter(exhaust,'highpass',126))
    const take=ctx.createBufferSource()
    take.loop=true
    take.connect(airbox)
    inductionSample.then(buffer=>{
      if(!buffer)return
      take.buffer=buffer
      take.start(0,buffer.duration*(spec.seed%17)/17)
    })
    const overrun=gain(body)
    const combustion=gain(body)
    const outlets=[combustion,gain(intake,.3),overrun]
    // A bank of successive combustion cycles. Pressure, timing and the
    // reflected pulse in the header vary a little from firing to firing.
    const voices=[]
    for(const [i,out] of outlets.entries()){
      const src=ctx.createBufferSource()
      src.buffer=banks[i]
      src.loop=true
      src.connect(out)
      src.start()
      voices.push(src)
    }
    // Pressure returns from the collector with inverse polarity at a
    // fixed time delay even as the crank turns faster.
    const pipe=ctx.createDelay(.02)
    pipe.delayTime.value=delay
    combustion.connect(pipe)
    pipe.connect(filter(gain(body,-.33),'lowpass',1650))
    const chatter=airflow(exhaust,140,2100)
    // A broad airbox resonance follows the induction pulses. Fixed
    // intake tuning colours the note as the firing frequency sweeps by.
    const box=filter(airborne,'bandpass',1240*resonance,1.15)
    const induction=gain(box)
    voices[1].connect(induction)
    const whine=ctx.createOscillator()
    const gearbox=gain(airborne)
    whine.connect(gearbox)
    whine.start()
    // Mechanical engagement reaches the rider through the frame. The
    // other bikes transmit only the quieter airborne component.
    const dogs=airflow(airborne,520,2700*resonance)
    const lash=airflow(airborne,88,340*resonance)
    function strike(sound,strength,t,tail){
      if(!strength)return
      const level=sound.node.gain
      level.cancelScheduledValues(t)
      level.setValueAtTime(.0001,t)
      level.linearRampToValueAtTime(strength,t+.002)
      level.exponentialRampToValueAtTime(.0001,t+tail)
    }
    let gear=0,silent=true,previous=0
    return (b,reset,{volume=0,pan:stereo=0,doppler=1,clarity=1,exposure=0}={})=>{
      if(!volume&&silent){gear=0;return}
      const now=ctx.currentTime
      const fresh=reset||silent
      if(fresh){
        gear=b.gear
        combustion.gain.cancelScheduledValues(now)
        combustion.gain.setValueAtTime(1,now)
      }
      silent=!volume
      if(gear!==b.gear){
        const down=gear>b.gear
        const strength=(rider?1:.27)*smooth(3,26,b.v)
        strike(dogs,.29*strength,now,.045)
        strike(lash,(down ? 1.21 : .88)*strength,now+.009,.103)
        // The gearbox already changes crank speed. Blip the throttle
        // on a downshift and cut ignition on an upshift, even if the
        // display skipped over the 67 ms interruption in drive.
        const level=combustion.gain
        level.cancelScheduledValues(now)
        level.setValueAtTime(1,now)
        if(down){
          // Lower gears are spaced further apart and need a bigger blip.
          level.linearRampToValueAtTime(1+(.84+.65/b.gear)*(1-b.gas),now+.023)
          level.setTargetAtTime(1,now+.036,.041)
        }else{
          level.linearRampToValueAtTime(.12,now+.004)
          level.setValueAtTime(.12,now+.031)
          level.linearRampToValueAtTime(1,now+.063)
        }
      }
      gear=b.gear
      const note=engineNote(b,count,doppler)
      const {pitch,pumping,idle}=note
      // Interpolate over a display interval. Start a fresh bike at
      // its real pitch instead of gliding down from the buffer rate.
      const response=fresh?0:clamp(now-previous,.011,.023)
      previous=now
      for(const voice of voices)vary(voice.playbackRate,note.cycles,response)
      vary(take.playbackRate,note.intake,response)
      const power=b.power
      vary(master.gain,volume*note.level,rider ? .026 : .015)
      vary(pan.pan,stereo,.012)
      // Moving out of the tuck lifts the helmet away from the airbox.
      vary(airbox.gain,(.18+(rider?1.36:.56)*power)*(1-.38*exposure)*resonance,.023)
      vary(overrun.gain,note.crackle,.038)
      vary(exhaust.frequency,clarity*(1390+power*1630+pitch*6+1060*idle),.023)
      vary(intake.frequency,(770+280*power+pitch*2.2)*resonance)
      vary(induction.gain,(.08+.31*power)*(1-.41*exposure),.044)
      vary(body.gain,1.89+1.01*power+2.26*pumping+1.66*idle)
      vary(chatter.node.gain,.05+.069*power+.053*pumping+.083*idle)
      vary(whine.frequency,b.rearSpeed*b.rearRatio*14.2*doppler,response)
      vary(gearbox.gain,(.006+.008*pumping)*smooth(7,27,b.v))
    }
  }
  function init() {
    ctx=new AudioContext()
    limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-13
    limiter.knee.value=15
    limiter.ratio.value=4
    limiter.attack.value=.002
    limiter.release.value=.112
    limiter.connect(gain(ctx.destination,.69))
    output=gain(limiter)
    inductionSample=sample('intake')
    breathing=gain(output)
    sample('breath').then(buffer=>breathSample=buffer)
    outside=ctx.createGain()
    paths=[echoes(-1,true),echoes(1,true),echoes(-1,false),echoes(1,false)]
    buffet=airflow(output,42,194)
    passing=ctx.createStereoPanner()
    passing.connect(output)
    wake=airflow(passing,76,597)
    scrape=airflow(output,194,2350)
    motor=engine(player)
    opponents={27:engine(inline),8:engine(vee),64:engine(triple)}
    wind=airflow(output,58,1060)
    rim=ctx.createStereoPanner()
    rim.connect(output)
    vent=airflow(rim,790,3150)
    tires=airflow(output,484,4200)
    rumble=airflow(output,67,288)
    impact=airflow(output,24,168)
  }
  function unlock(){
    if(!ctx)init()
    if(ctx.state!=='running')ctx.resume()
  }
  return {
    unlock,
    signal(go,race){
      unlock()
      // Leave space in the mix for the red-light sequence.
      if(!go&&race){
        this.update(race)
        vary(output.gain,race.standing?.31:.163,.14)
      }
      const tone=ctx.createOscillator(), volume=gain(limiter)
      const t=ctx.currentTime, end=t+(go?.34:.14)
      const level=go?.27:.16
      tone.frequency.value=go?1320:660
      tone.connect(volume)
      volume.gain.setValueAtTime(0,t)
      volume.gain.linearRampToValueAtTime(level,t+.006)
      volume.gain.setValueAtTime(level,t+(go?.21:.06))
      volume.gain.exponentialRampToValueAtTime(.0001,end)
      tone.start(t)
      tone.stop(end)
    },
    idle(race){
      this.update(race)
      vary(output.gain,.105,.16)
    },
    start(){
      unlock()
      vary(output.gain,.51,.054)
    },
    stop(fade=.038){if(ctx)vary(output.gain,0,fade)},
    update(r){
      if(!ctx)return
      const b=r.player
      const reset=r.time<lastTime
      if(reset){lastLanding=-1;lastBump=0}
      lastTime=r.time
      const {x,y,roll,rise}=ridingPose(r)
      const ear=x*Math.cos(roll)+(y+rise)*Math.sin(roll)
      for(const bounce of paths)bounce(b,ear)
      const speed=b.v/72
      let rush=0,pan=0
      for(const o of r.rivals){
        if(Math.abs(o.s-b.s)>205){opponents[o.number](o,reset);continue}
        const sound=approach(b,o,r.sight,ear)
        opponents[o.number](o,reset,sound)
        rush+=sound.rush
        pan+=sound.pan*sound.rush
      }
      const air=helmetAir(r)
      vary(buffet.node.gain,air.buffet,.026)
      vary(buffet.range.frequency,70+112*speed+67*air.exposed)
      motor(b,reset,{volume:.81,exposure:air.exposed})
      breathe(b)
      vary(breathing.gain,.72*b.tension+.19*b.posture,.12)
      vary(passing.pan,rush?pan/rush:0,.012)
      vary(wake.node.gain,Math.min(1.32,rush),.012)
      // Air spilling around the screen catches one rim of the visor
      // as the head comes out of the bubble or turns towards the exit.
      vary(rim.pan,air.cross,.055)
      vary(vent.node.gain,air.vent,.044)
      vary(vent.range.frequency,1500+speed*1510+430*b.flutter)
      vary(wind.node.gain,air.wind)
      vary(wind.range.frequency,air.cutoff)
      let seal=0
      for(const [s,half] of resurfaced)seal+=smooth(half+1,half-1,Math.abs(s-b.s))
      const contact=contactNoise(b,seal)
      vary(rumble.node.gain,contact.rumble,.011)
      vary(tires.node.gain,contact.tread,.018)
      vary(tires.range.frequency,contact.cutoff)
      if(r.bump>lastBump){
        scrape.node.gain.setValueAtTime(2.6*r.bump,ctx.currentTime)
        scrape.node.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.19)
      }
      lastBump=r.bump
      if(b.landed>.04&&r.time-lastLanding>.5){
        lastLanding=r.time
        impact.node.gain.setValueAtTime(3.7*b.landed,ctx.currentTime)
        impact.node.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.29)
      }
    }
  }
}
