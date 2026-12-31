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
  const flow=pressure*(1-.36*b.draft)
  const wind=flow*(.49+.61*exposed+.26*gust)
  const cutoff=230+692*speed+512*exposed+115*gust-105*b.draft
  const buffet=pressure*(1.26+1.05*exposed+.84*b.draft+1.3*gust)
  const cross=clamp(.93*b.shoulders-1.35*r.sight+.31*b.flutter,-1,1)
  const vent=flow*(.023+.11*exposed+.07*Math.abs(cross))
  return {wind,cutoff,buffet,cross,vent}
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
  const level=.54+.43*b.power-.12*idle
  const crackle=pumping*(.56+.69*b.brake)+1.36*idle
  return {pitch,cycles:pitch/100,intake:pitch*cylinders/244,pumping,idle,level,crackle}
}

export function audio(frontages){
  let outside, paths, buffet, wake, passing, scrape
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
    let last
    return (b,ear)=>{
      // The specular point is halfway back along the distance travelled
      // while the sound was in flight. Low walls return less than houses.
      const across=side*(b.x+.5*ear+.22*Math.sin(b.lean))
      const travel=2/Math.sqrt(343**2-b.v*b.v)
      let peak=0,t=0,hit
      for(const span of spans){
        const [from,to,x]=span
        if(b.s<from-6||b.s>to+12)continue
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
  function engine(order,seed,delay,resonance=1) {
    const rider=seed===881
    const rnd=rng(seed)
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
    const body=filter(filter(exhaust,'highpass',112),'peaking',550*resonance,1.06)
    const intake=filter(exhaust,'bandpass',880,1.04)
    // The airbox recording loops across a 148 ms crossfade. Feed it
    // through the same load, direction and roadside echoes as the pipes.
    const airbox=gain(filter(exhaust,'highpass',126))
    const take=ctx.createBufferSource()
    take.loop=true
    take.connect(airbox)
    inductionSample.then(buffer=>{
      if(!buffer)return
      take.buffer=buffer
      take.start(0,buffer.duration*(seed%17)/17)
    })
    const overrun=gain(body)
    const combustion=gain(body)
    const outlets=[combustion,gain(intake,.4),overrun]
    // A bank of successive combustion cycles. Pressure, timing and the
    // reflected pulse in the header vary a little from firing to firing.
    const voices=[]
    for(const [side,out] of outlets.entries()){
      const src=ctx.createBufferSource()
      const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      const wave=buffer.getChannelData(0)
      const period=ctx.sampleRate/100
      let timing=0
      for(let i=0;i<200;i++){
        timing=.75*timing+.009*(rnd()-.5)
        for(const angle of order){
          // Individual cylinders stop firing cleanly as the throttles
          // shut. Let isolated pulses through the exhaust on overrun.
          if(side===2&&rnd()<.8)continue
          const start=Math.round(period*(i+angle/720+timing+.005*(rnd()-.5)))
          const pressure=side===2 ? .35+.9*rnd() : .63+.32*rnd()
          // The short pressure release of an isolated firing is
          // audible as a tick at idle and a crackle on the overrun.
          const hiss=side===2 ? .84 : .3
          const pulseWidth=(side===2 ? .000052 : .00028)+.00009*rnd()
          let air=0
          for(let j=0;j<period*.81;j++){
            const t=j/ctx.sampleRate
            const k=(start+j+wave.length)%wave.length
            const x=t/pulseWidth
            air=.6*air+.4*(rnd()*2-1)
            const pulse=(1-x)*Math.exp(-x)
            const ring=Math.sin(2*Math.PI*(side?1080:487)*resonance*t)*Math.exp(-t*790)
            // Closed-throttle residual firings are rougher than a
            // loaded cylinder. Keep the main pressure wave coherent.
            const p=pressure*(pulse+ring*.15+air*hiss*Math.exp(-t*760))
            wave[k]+=p
          }
        }
      }
      src.buffer=buffer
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
    pipe.connect(filter(gain(body,-.24),'lowpass',1650))
    const chatter=airflow(exhaust,140,2100)
    // A broad airbox resonance follows the induction pulses. Fixed
    // intake tuning colours the note as the firing frequency sweeps by.
    const box=filter(airborne,'bandpass',740*resonance,1.82)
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
    return (b,reset,{volume=0,pan:stereo=0,doppler=1,clarity=1}={})=>{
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
        strike(dogs,.21*strength,now,.034)
        strike(lash,(down ? .78 : .66)*strength,now+.011,.094)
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
      const note=engineNote(b,order.length,doppler)
      const {pitch,pumping,idle}=note
      // Interpolate over a display interval. Start a fresh bike at
      // its real pitch instead of gliding down from the buffer rate.
      const response=fresh?0:clamp(now-previous,.013,.052)
      previous=now
      for(const voice of voices)vary(voice.playbackRate,note.cycles,response)
      vary(take.playbackRate,note.intake,response)
      const power=b.power
      vary(master.gain,volume*note.level,rider ? .026 : .015)
      vary(pan.pan,stereo,.012)
      vary(airbox.gain,(.13+.26*power)*resonance,.028)
      vary(overrun.gain,note.crackle,.038)
      vary(exhaust.frequency,clarity*(1480+power*1240+pitch*4+940*idle),.023)
      vary(intake.frequency,(770+280*power+pitch*2.2)*resonance)
      vary(induction.gain,.12+.71*power,.044)
      vary(body.gain,2.2+4.1*power+1.1*pumping+1.8*idle)
      vary(chatter.node.gain,.08+.1*power+.085*pumping+.105*idle)
      vary(whine.frequency,b.rearSpeed*b.rearRatio*14.2*doppler,response)
      vary(gearbox.gain,(.005+.01*pumping)*smooth(7,27,b.v))
    }
  }
  function init() {
    ctx=new AudioContext()
    limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-14
    limiter.knee.value=15
    limiter.ratio.value=4
    limiter.attack.value=.002
    limiter.release.value=.134
    limiter.connect(gain(ctx.destination,.78))
    output=gain(limiter)
    inductionSample=sample('intake')
    breathing=gain(output)
    sample('breath').then(buffer=>breathSample=buffer)
    outside=ctx.createGain()
    paths=[echoes(-1,true),echoes(1,true),echoes(-1,false),echoes(1,false)]
    buffet=airflow(output,33,166)
    passing=ctx.createStereoPanner()
    passing.connect(output)
    wake=airflow(passing,76,597)
    scrape=airflow(output,194,2350)
    motor=engine([0,270,450,540],881,.0034)
    // Even inline four, paired V4 pulses and a lower, even-firing triple.
    opponents={
      27:engine([0,180,360,540],115,.0027),
      8:engine([0,90,290,380],373,.0022,1.21),
      64:engine([0,240,480],642,.0041,.82)
    }
    wind=airflow(output,58,1060)
    rim=ctx.createStereoPanner()
    rim.connect(output)
    vent=airflow(rim,790,3150)
    tires=airflow(output,565,4200)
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
      const {x,y,roll}=ridingPose(r)
      const ear=x*Math.cos(roll)+y*Math.sin(roll)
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
      const load=b.load*smooth(.065,0,b.air)
      const air=helmetAir(r)
      vary(buffet.node.gain,air.buffet,.026)
      vary(buffet.range.frequency,88+76*speed)
      motor(b,reset,{volume:.806})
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
      const sliding=Math.max(b.frontSlide,b.rearSlide)
      vary(tires.node.gain,(.083+.046*seal+.124*b.scrub+.21*sliding+.34*b.verge)*speed*Math.sqrt(load),.018)
      vary(tires.range.frequency,2840+1120*seal+1660*b.scrub-1440*b.verge+870*b.frontSlide-950*b.rearSlide)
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
