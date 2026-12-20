import {clamp,smooth,rng,boundaries,wallEdge} from './track.js'

export function audio(frontages){
  let outside, paths, buffet
  let ctx, limiter, output, wind, tires, impact, motor, opponent, slap
  let lastLanding=0, lastShift=0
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
  function vary(param,value,response=.032){
    param.setTargetAtTime(value,ctx.currentTime,response)
  }
  function airflow(destination,from,to) {
    const node=gain(destination)
    const n=ctx.createBufferSource()
    const samples=n.buffer=ctx.createBuffer(2,5*ctx.sampleRate,ctx.sampleRate)
    for(let ch=0;ch<2;ch++){
      const a=samples.getChannelData(ch)
      for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1
    }
    n.loop=true
    const range=filter(node,'lowpass',to)
    n.connect(filter(range,'highpass',from))
    n.start()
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
  // sets the intake and exhaust rhythm independently for the two bikes.
  function engine(order,seed) {
    const rnd=rng(seed)
    const pan=ctx.createStereoPanner()
    pan.connect(output)
    const master=gain(pan)
    master.connect(gain(outside,seed===881?1:.58))
    const exhaust=filter(master,'lowpass',3800,.51)
    const body=filter(exhaust,'peaking',253,1.045)
    body.gain.value=4
    const intake=filter(exhaust,'bandpass',1230,1.396)
    // A bank of successive combustion cycles. Pressure, timing and the
    // reflected pulse in the header vary a little from firing to firing.
    const voices=[]
    for(let side=0;side<2;side++){
      const out=gain(side?intake:body,side?.74:1)
      const src=ctx.createBufferSource()
      const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      const wave=buffer.getChannelData(0)
      const period=ctx.sampleRate/100
      let timing=0
      for(let i=0;i<200;i++){
        timing=.86*timing+.018*(rnd()-.5)
        for(const angle of order){
          const start=Math.round(period*(i+angle/720+timing+.015*(rnd()-.5)))
          const pressure=.46+.5*rnd()
          const pulseWidth=.00021+.00013*rnd()
          const echo=Math.floor(ctx.sampleRate*(.003+side*.0005+rnd()*.00027))
          let air=0
          for(let j=0;j<period*.81;j++){
            const t=j/ctx.sampleRate
            const k=(start+j+wave.length)%wave.length
            const x=t/pulseWidth
            air=.6*air+.4*(rnd()*2-1)
            const pulse=(1-x)*Math.exp(-x)
            const ring=Math.sin(2*Math.PI*(side?1090:634)*t)*Math.exp(-t*855)
            const p=pressure*(pulse+ring*.32+air*.45*Math.exp(-t*530))
            wave[k]+=p
            wave[(k+echo)%wave.length]-=p*.31
          }
        }
      }
      src.buffer=buffer
      src.loop=true
      src.connect(out)
      src.start()
      voices.push(src)
    }
    const chatter=airflow(exhaust,140,2100)
    const whine=ctx.createOscillator()
    whine.connect(gain(master,.006))
    whine.start()
    return (b,volume,stereo,doppler)=>{
      const pitch=b.rpm/120*doppler
      const power=b.power
      const load=.395+.605*power
      vary(master.gain,volume*load,.013)
      vary(pan.pan,stereo)
      vary(exhaust.frequency,1089+power*3160+pitch*4)
      vary(intake.frequency,946+335*power+pitch*2.37)
      vary(body.gain,3.8+1.4*power-1.45*b.brake)
      vary(chatter.node.gain,.103+.103*power)
      vary(voices[0].playbackRate,pitch*.01,.012)
      vary(voices[1].playbackRate,pitch*.010024,.014)
      vary(whine.frequency,pitch*9.97)
    }
  }
  function init() {
    ctx=new AudioContext()
    limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-13
    limiter.knee.value=15
    limiter.ratio.value=4
    limiter.connect(ctx.destination)
    output=gain(limiter)
    outside=ctx.createGain()
    paths=[echoes(-1,true),echoes(1,true),echoes(-1,false),echoes(1,false)]
    buffet=airflow(output,28,143)
    motor=engine([0,270,450,540],881)
    opponent=engine([0,180,360,540],115)
    wind=airflow(output,58,1060)
    tires=airflow(output,565,4200)
    impact=airflow(output,24,168)
    slap=airflow(output,115,950)
  }
  function unlock(){
    if(!ctx)init()
    if(ctx.state!=='running')ctx.resume()
  }
  return {
    signal(go){
      unlock()
      // The start tones bypass the muted engines until the green light.
      const tone=ctx.createOscillator(), volume=gain(limiter)
      const t=ctx.currentTime, end=t+(go?.34:.14)
      const level=go?.24:.1
      tone.frequency.value=go?1320:660
      tone.connect(volume)
      volume.gain.setValueAtTime(0,t)
      volume.gain.linearRampToValueAtTime(level,t+.006)
      volume.gain.setValueAtTime(level,t+(go?.21:.06))
      volume.gain.exponentialRampToValueAtTime(.0001,end)
      tone.start(t)
      tone.stop(end)
    },
    start(){
      unlock()
      vary(output.gain,.56,.04)
    },
    stop(){if(ctx)vary(output.gain,0,.038)},
    update(r){
      if(!ctx)return
      const b=r.player,o=r.rival
      const dx=o.x-b.x,dz=o.s-b.s,dist=Math.hypot(dx,dz)
      for(const bounce of paths)bounce(b)
      const speed=b.v/72
      const draft=smooth(15,2,dz)*smooth(1.63,.5,Math.abs(dx))*smooth(0,1,dz)
      const roll=b.load*smooth(.065,0,b.air)
      const pulse=.119*Math.sin(b.s*.289+.926*Math.cos(r.time*4.2))+.121*Math.sin(b.s*.087)+.071*Math.cos(b.s*.79)
      const exposed=.17*b.brake+.23*Math.abs(r.look)+.19*b.lean*b.lean+.14*smooth(0,.2,b.air)
      vary(buffet.node.gain,(1.21+2.66*exposed+.85*draft+1.82*pulse)*speed**2,.026)
      motor(b,.891,0,1)
      opponent(o,.666/(1+dist*.175),clamp(dx/(.5+dist),-.86,.86),clamp(1+((b.v-o.v)*dz+(b.vx-o.vx)*dx)/(343*Math.max(.58,dist)),.8,1.2))
      vary(wind.node.gain,(.926-.284*draft+.94*exposed+pulse)*speed**2)
      vary(wind.range.frequency,275+965*speed+844*exposed+157*pulse)
      vary(tires.node.gain,(.087+.036*Math.abs(b.lean))*speed*roll)
      if(b.landed>.04&&r.time-lastLanding>.5){
        lastLanding=r.time
        impact.node.gain.setValueAtTime(3.7*b.landed,ctx.currentTime)
        impact.node.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.29)
      }
      if(b.cut>.018&&Math.abs(lastShift-r.time)>.14){
        lastShift=r.time
        slap.node.gain.setValueAtTime(.91,ctx.currentTime)
        slap.node.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.075)
      }
      if(lastLanding>r.time)lastLanding=0
    }
  }
}
