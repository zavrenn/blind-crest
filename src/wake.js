import {FINISH,cleared,junctionClearance,mountain,paved,rng,smooth,urban,width,wooded} from './track.js'

// Seed the loose material once. Riders traverse a sorted list of sites,
// so even a missed display frame records each passing wheel exactly once.
function scatterLeaves(){
  const rand=rng(3839365926)
  const leaves=[]
  function add(s,x,size,lift){
    leaves.push({s,x,size,lift,yaw:2*Math.PI*rand(),
      spin:(rand()<.5?1:-1)*(.71+rand()*.65)})
  }
  const scatter=(start,length,edge,count,spread)=>{
    for(let j=0;j<count;j++){
      const s=start+length*rand(),x=edge*(width(s)-.09-spread*rand()**2)
      add(s,x,.042+.067*rand(),.26+.77*rand())
    }
  }
  scatter(135,37,-1,57,.48)
  scatter(148,21,-1,25,1.69)
  scatter(158,7,-1,7,2.76)
  add(164.3,-1.28,.101,.96)
  add(167.35,-1.83,.121,.91)
  add(168.63,-1.4,.078,.72)
  add(169.8,-1.66,.154,1.09)
  add(170.18,-1.89,.082,.46)
  add(171.09,-1.45,.107,.86)
  const palette=[0x926833,0xb48233,0xc99a4a,0x9e8c47,0x65532a,0xd8ae5c,0x834825]
  const colors=leaves.map(()=>palette[Math.floor(rand()*palette.length)])
  // Bits of cut grass on the edge of the crest break loose in the wake.
  const grass=leaves.length
  for(let i=0;i<52;i++){
    add(605+8.57*rand(),1.62+1.57*rand(),.036+.064*rand(),.76+1.47*rand())
    colors.push(i%3===1?0xb19e50:0xe4c87b)
  }
  // A band of dry leaves has blown out from the verge under the
  // last oak, where several wakes can arrive in quick succession.
  const oaks=leaves.length
  for(let i=0;i<43;i++){
    const s=459+rand()*8.7+(i%3===0?19:0)
    add(s,-2.61+2.14*rand(),.066+.062*rand(),.72+.93*rand())
    colors.push(palette[Math.floor(rand()*palette.length)])
  }
  add(476.1,-1.29,.137,1.68)
  colors.push(0xe7a333)
  // A few leaves under the oaks at the apex lift between the leaders.
  scatter(854,14,1,17,.48)
  add(858,1.47,.117,1.93)
  add(861.6,2.42,.102,1.72)
  add(862.2,1.29,.091,1.46)
  add(866.3,2.58,.119,2.06)
  scatter(354,29,1,25,1.66)
  scatter(1178,32,1,39,1.96)
  scatter(1471,19,-1,29,1.72)
  scatter(1708,22,1,33,1.49)
  while(colors.length<leaves.length)colors.push(palette[Math.floor(rand()*palette.length)])
  // Small drifts below wooded banks. Most leaves stay in the gutter,
  // with a few blown into the path of a passing tyre.
  for(let s=1800;s<FINISH-20;s+=20){
    if(mountain(s)||urban(s))continue
    const side=rand()<.5?-1:1
    if(!wooded(s,side)||paved(s,side)||cleared(s,side)||rand()>.17)continue
    const span=6+10*rand(),start=s+(20-span)*rand()
    if([start,start+span/2,start+span].some(at=>cleared(at,side)||paved(at,side)||junctionClearance(at,side,0)<3))continue
    scatter(start,span,side,6+Math.floor(19*rand()),.37+rand()*.62)
    scatter(start,span,side,3+Math.floor(6*rand()),.45*width(start)+1.1*rand())
    while(colors.length<leaves.length)colors.push(rand()<.42?0x7a7837:palette[Math.floor(rand()*palette.length)])
    s+=160
  }
  return leaves.map((leaf,i)=>({...leaf,color:colors[i],blade:i>=grass&&i<oaks}))
}
export const leaves=scatterLeaves()
const sites=leaves.map(({s,x},leaf)=>({s,x,leaf}))
const rand=rng(359)
function stir(s,x,opacity){
  sites.push({s,x,opacity,delay:.018*rand(),ds:2.5+rand()*5,dx:.23+rand()*4,up:.6+rand()*2.8})
}
for(let j=0;j<138;j++)stir(156+14*rand(),-2.5+1.34*rand(),.03)
for(let i=0;i<115;i++)stir(602+11.84*rand(),3.26-1.92*rand()**1.7,.071)
export const perches=[[8478,-6.16,77],[8484,-7.23,68]]
perches.forEach(([s,,lead],bird)=>sites.push({s:s-lead,bird}))
sites.sort((a,b)=>a.s-b.s)

export function wakeState(){
  return {gusts:[],dust:[],launch:[]}
}

export function disturb(race,dt){
  const {gusts,dust,launch}=race.wakes
  const now=race.elapsed
  while(dust.length&&now-dust[0].start>.4)dust.shift()
  for(const b of race.riders){
    while(b.nextSite<sites.length&&b.s>=sites[b.nextSite].s){
      const site=sites[b.nextSite++]
      const {s,x,leaf,bird}=site
      if(s<=b.lastS||b.v<2)continue
      const pass=now-dt*(b.s-s)/(b.s-b.lastS)
      if(bird!==undefined){
        launch[bird]??=pass
        continue
      }
      const d=x-b.x+(now-pass)*b.vx
      const strength=smooth(2.28,.24,Math.abs(d))*(b.v/68)**2*smooth(1.4,0,b.wheelLift)
      if(!strength)continue
      const time=pass+.71/b.v+.026*Math.abs(d),side=Math.sign(d)
      if(leaf!==undefined){
        const impulses=gusts[leaf]??=[]
        impulses.push({time,side,strength})
      }else if(strength>.36){
        dust.push({start:time+site.delay,s,x,opacity:site.opacity,ds:site.ds*strength,
          dx:side*site.dx*strength,up:site.up*strength})
      }
    }
    // A loaded rear slick can throw dust tangentially on landing.
    // Release stops as the tyre spins back down to road speed.
    if(b.landed<.1||!b.patchRear)continue
    const scrub=Math.min(1,b.patchRear)*smooth(1.25,3.8,b.rearSpeed-b.v)
    if(!scrub)continue
    const random=rng(Math.floor(b.s*1e4)+b.number)
    for(let j=0;j<5;j++){
      const t=(j+random())*dt/5,angle=.041+.335*random()**2
      dust.push({start:now+t,s:b.s-.75-.336*Math.sin(angle)+t*b.v,x:b.x+.13*(random()-.5),
        ds:b.v-b.rearSpeed*Math.cos(angle),dx:9*(random()-.5),up:b.rearSpeed*Math.sin(angle),
        opacity:.072*scrub,sunlit:true})
    }
  }
}
