import {clamp,smooth,rng,boundaries,wallEdge,resurfaced,point,heading} from './track.js'

// Work in world space. A rider round the bend can be across the
// listener's shoulder even when both bikes are on the same line.
export function approach(listener,other,sight=0){
  const a=heading(listener.s),b=heading(other.s)
  const [x,y,z]=point(listener.s,listener.x,listener.wheelLift)
  const [u,v,w]=point(other.s,other.x,other.wheelLift)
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
  const pan=clamp(right(a-sight),-.89,.89)
  // The outlet projects backwards. Lose the upper harmonics when a
  // bike falls behind the helmet or recedes along the road.
  const close=smooth(5,.93,distance)
  const direct=.83+.17*tail
  const volume=direct*(.61+.32*close)*smooth(175,95,distance)/(1+distance*.22)
  const clarity=(.81+.19*facing)/(1+.008*distance)
  const rush=close*(.36+Math.min(.54,.058*Math.abs(receiver-source)))*(Math.max(other.v,listener.v)/72)**2
  return {pan,volume,clarity,doppler,rush}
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
  function vary(param,value,response=.032){
    if(targets.get(param)===value)return
    targets.set(param,value)
    param.setTargetAtTime(value,ctx.currentTime,response)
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
    const delay=ctx.createDelay(.1)
    const lp=filter(volume,'lowpass',high?3350:2030)
    delay.connect(filter(lp,'highpass',113))
    outside.connect(delay)
    const spans=high?frontages.filter(a=>Math.sign(a[2])===side):[...boundaries(side)]
    let last
    return b=>{
      const s=b.s-b.v*.017
      let peak=0,t=0,hit
      for(const span of spans){
        const [from,to,x]=span
        if(s<from-6||s>to+6)continue
        const w=smooth(from-6,from+1,s)*smooth(to+6,to-1,s)
        const d=Math.max(.72,(high?Math.abs(x):wallEdge(s,side))-side*(b.x+.46*Math.sin(b.lean)))
        const strength=w*(high?1.36:.681*smooth(.53,1.4,x))/(1.+.69*d)
        if(peak>=strength)continue
        peak=strength
        hit=span
        t=2*d/Math.sqrt(343**2-b.v*b.v)
      }
      if(hit){
        if(!last)delay.delayTime.setValueAtTime(t,ctx.currentTime)
        else vary(delay.delayTime,t,.081)
      }
      last=hit
      vary(volume.gain,peak,.029)
    }
  }
  // Each four-stroke cycle takes two crank revolutions. Firing order
  // sets the intake and exhaust rhythm independently for each bike.
  function engine(order,seed,delay,resonance=1) {
    const rnd=rng(seed)
    const pan=ctx.createStereoPanner()
    pan.connect(output)
    const master=gain(pan)
    master.connect(gain(outside,seed===881?1:.58))
    const exhaust=filter(master,'lowpass',2700,.54)
    const body=filter(exhaust,'peaking',228*resonance,.83)
    const intake=filter(exhaust,'bandpass',840,1.04)
    // The airbox recording loops across a 148 ms crossfade. Feed it
    // through the same load, direction and roadside echoes as the pipes.
    const airbox=gain(filter(exhaust,'highpass',76))
    const take=ctx.createBufferSource()
    take.loop=true
    take.connect(airbox)
    inductionSample.then(buffer=>{
      if(!buffer)return
      take.buffer=buffer
      take.start(0,buffer.duration*(seed%17)/17)
    })
    const overrun=gain(body)
    const combustion=gain(body,.87)
    const outlets=[combustion,gain(intake,.54),overrun]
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
        timing=.81*timing+.029*(rnd()-.5)
        for(const angle of order){
          // Individual cylinders stop firing cleanly as the throttles
          // shut. Let isolated pulses through the exhaust on overrun.
          if(side===2&&rnd()<.74)continue
          const start=Math.round(period*(i+angle/720+timing+.015*(rnd()-.5)))
          const pressure=.43+.58*rnd()
          const pulseWidth=.00027+.00018*rnd()
          let air=0
          for(let j=0;j<period*.81;j++){
            const t=j/ctx.sampleRate
            const k=(start+j+wave.length)%wave.length
            const x=t/pulseWidth
            air=.6*air+.4*(rnd()*2-1)
            const pulse=(1-x)*Math.exp(-x)
            const ring=Math.sin(2*Math.PI*(side?1080:487)*resonance*t)*Math.exp(-t*790)
            const p=pressure*(pulse+ring*.19+air*.67*Math.exp(-t*623))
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
    voices[0].connect(pipe)
    pipe.connect(filter(gain(body,-.37),'lowpass',1650))
    const chatter=airflow(exhaust,140,2100)
    // A broad airbox resonance follows the induction pulses. Fixed
    // intake tuning colours the note as the firing frequency sweeps by.
    const box=filter(master,'bandpass',412*resonance,1.64)
    const induction=gain(box)
    voices[1].connect(induction)
    const whine=ctx.createOscillator()
    const gearbox=gain(master)
    whine.connect(gearbox)
    whine.start()
    // Mechanical engagement reaches the rider through the frame. The
    // other bikes transmit only the quieter airborne component.
    const dogs=airflow(master,380,3700*resonance)
    const lash=airflow(master,74,460*resonance)
    function strike(sound,strength,t,tail){
      if(!strength)return
      const level=sound.node.gain
      level.cancelScheduledValues(t)
      level.setValueAtTime(.0001,t)
      level.linearRampToValueAtTime(strength,t+.002)
      level.exponentialRampToValueAtTime(.0001,t+tail)
    }
    let gear=0,lastBlip=-1,silent=true
    return (b,reset,{volume=0,pan:stereo=0,doppler=1,clarity=1}={})=>{
      if(!volume&&silent){gear=0;return}
      const now=ctx.currentTime
      if(reset||silent){gear=b.gear;lastBlip=-1}
      silent=!volume
      if(gear!==b.gear){
        const down=gear>b.gear
        const strength=(seed===881?1:.42)*smooth(3,26,b.v)
        strike(dogs,.52*strength,now,.048)
        strike(lash,(down?1.75:1.31)*strength,now+.013,.119)
        if(down)lastBlip=now
        else{
          // Resolve the ignition interruption on the audio clock even
          // when the display misses the whole 67 ms quickshift.
          const level=combustion.gain
          level.cancelScheduledValues(now)
          level.setValueAtTime(.87,now)
          level.linearRampToValueAtTime(.09,now+.004)
          level.setValueAtTime(.09,now+.029)
          level.linearRampToValueAtTime(.87,now+.061)
        }
      }
      gear=b.gear
      const blip=smooth(.125,.021,now-lastBlip)
      const pitch=b.rpm/120*doppler*(1+.033*blip)
      const power=Math.max(b.power,blip*.84)
      vary(take.playbackRate,pitch*(seed===881?2.24:3.76)/244,.011)
      vary(airbox.gain,(.24+.42*power)*resonance,.022)
      const load=.47+.51*power-.17*smooth(.001,.05,b.cut)*(1-blip)
      vary(master.gain,volume*load,b.cut>0?.009:.038)
      vary(pan.pan,stereo)
      const pumping=smooth(2200,8500,b.rpm)*(1-power)
      vary(overrun.gain,pumping*(.41+1.25*b.brake+.65*b.cut/.067),.023)
      vary(exhaust.frequency,clarity*(1190+power*1560+pitch*4+blip*1150),.023)
      vary(intake.frequency,(706+375*power+pitch*2.37)*resonance)
      vary(induction.gain,.15+.42*power,.078)
      vary(body.gain,4.8+1.4*power-1.45*b.brake+1.6*pumping)
      vary(chatter.node.gain,.205+.19*power+.26*b.brake)
      // Keep the two tracts phase locked. A drifting pitch offset
      // between them makes a steady throttle sound like a flanger.
      for(const voice of voices)vary(voice.playbackRate,pitch*.01,.011)
      vary(whine.frequency,b.rearSpeed*14.2*doppler)
      vary(gearbox.gain,(.008+.019*(1-power))*smooth(7,27,b.v))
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
      for(const bounce of paths)bounce(b)
      const speed=b.v/72
      let draft=0,rush=0,pan=0
      for(const o of r.rivals){
        const dx=o.x-b.x,dz=o.s-b.s
        if(Math.abs(dz)>205){opponents[o.number](o,reset);continue}
        const sound=approach(b,o,r.sight)
        opponents[o.number](o,reset,sound)
        draft=Math.max(draft,smooth(15,2,dz)*smooth(1.63,.5,Math.abs(dx))*smooth(0,1,dz))
        rush+=sound.rush
        pan+=sound.pan*sound.rush
      }
      const roll=b.load*smooth(.065,0,b.air)
      const pulse=.119*Math.sin(b.s*.289+.926*Math.cos(r.time*4.2))+.121*Math.sin(b.s*.087)+.071*Math.cos(b.s*.79)
      const exposed=.24*b.posture+.23*Math.abs(r.look)+.28*Math.abs(b.hips)+.14*b.brace
      vary(buffet.node.gain,(1.85+2.66*exposed+.95*draft+2.58*pulse+45*r.buffet)*speed**2,.026)
      motor(b,reset,{volume:.806})
      breathe(b)
      vary(breathing.gain,.72*b.tension+.19*b.posture,.12)
      vary(passing.pan,rush?pan/rush:0)
      vary(wake.node.gain,Math.min(1.32,rush),.018)
      // Air spilling around the screen catches one rim of the visor
      // as the head comes out of the bubble or turns towards the exit.
      const cross=clamp(.93*b.shoulders-1.35*r.sight+.31*b.flutter,-1,1)
      vary(rim.pan,cross,.055)
      vary(vent.node.gain,(.027+.16*exposed+.074*Math.abs(cross))*(1-.43*draft)*speed**2,.044)
      vary(vent.range.frequency,1500+speed*1510+430*b.flutter)
      vary(wind.node.gain,(.76-.252*draft+1.47*exposed+pulse)*speed**2)
      vary(wind.range.frequency,198+856*speed+1090*exposed+268*pulse)
      let seal=0
      for(const [s,half] of resurfaced)seal+=smooth(half+1,half-1,Math.abs(s-b.s))
      vary(tires.node.gain,(.083+.046*seal+.124*b.scrub+.34*b.verge)*speed*Math.sqrt(roll),.018)
      vary(tires.range.frequency,2840+1120*seal+1660*b.scrub-1440*b.verge)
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
