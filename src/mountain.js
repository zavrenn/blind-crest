import {color} from './geometry.js'
import {heading,point,width,mix} from './track.js'
import {roadCoordinates} from './course/survey.js'
import {bankPoint} from './terrain.js'
import {group} from './spectators.js'
import {railway,warning} from './railway.js'

const steel=color(0x4a535a),dark=color(0x25292f),galvanised=color(0x939495)
const blue=color(0x193670),white=color(0xe6e5df),red=color(0xbe4636)

// The timber enclosure protects the path between the stairs and the
// viewing bank. Keep the bottom of each post on the sampled hillside.
function enclosure(trim,heights,line){
  const wood=color(0x877967),shadow=color(0x4b4136)
  let prev
  for(let j=1;j<line.length;j++){
    const [s,x]=line[j-1],[u,r]=line[j]
    const n=Math.ceil(Math.hypot(s-u,x-r)/2.25)
    const theta=heading(s)+Math.atan2(r-x,u-s)
    for(let i=j===1?0:1;i<=n;i++){
      const [a,y,b]=bankPoint(heights,mix(s,u,i/n),mix(x,r,i/n))
      const at=h=>[a,y+h,b]
      trim.box(at(-.25),.104,1.28,.098,theta,wood,shadow)
      if(prev){
        for(const h of [.29,.58,.92]){
          const p=prev(h),q=at(h)
          trim.quad(p,q,at(h+.097),prev(h+.097),wood,1,1,0,0,shadow)
          trim.line(prev(h+.09),at(h+.09),.025,wood,.025,4)
        }
      }
      prev=at
    }
  }
}

// The footway crosses the A18 at a slight skew. The west stair turns
// back on itself to meet the lower path down towards Sulby Glen Road.
function footbridge(section,batch,heights,s){
  const {trim,print,pads}=batch
  enclosure(trim,heights,[[49821,38.4],[49828.7,33.6],[49844.7,9.8],[49845.7,7.72],[49848.98,7.86]])
  enclosure(trim,heights,[[49852.4,-14.32],[49852.5,-16.1],[49849.26,-16.3]])
  const [east,y,south]=point(s),a=heading(s)+.055,c=Math.cos(a),sn=Math.sin(a)
  const p=(x,h,t=0)=>[east+x*c+t*sn,y+h,south+x*sn-t*c]
  const base=(x,t)=>{
    const [u,,v]=p(x,0,t)
    return bankPoint(heights,...roadCoordinates(s,u,v))[1]-y
  }
  const box=(x,h,t,w,b,d,tint=steel,foot=tint)=>trim.box(p(x,h,t),w,b,d,a,tint,foot)
  const beam=(l,r,size,tint=steel)=>trim.line(p(...l),p(...r),size,tint,size,5)
  const depth=1.6,end=6.12,deck=5.69
  box(0,deck-.24,0,2*end,.24,depth,steel,dark)
  for(let i=-5;i<=5;i++)box(i*1.1,deck-.31,0,.069,.08,depth,steel)
  for(const face of [-1,1]){
    const t=face*depth/2
    box(0,deck-.39,t,2*end,.43,.108,steel,dark)
    box(0,deck-.08,t,2*end,1.14,.069,dark)
    box(0,deck+1.17,t,2*end,.064,.066,steel)
    for(let i=-4;i<=4;i++)box(i*1.51,deck+1.05,t,.053,.123,.059)
    for(const side of [-1,1]){
      const edge=(x,h)=>p(side*2.21-face*x,deck+h,t+face*.041)
      print.sign(14,edge(-1.96,.104),edge(1.96,.104),edge(1.96,.839),edge(-1.96,.839))
    }
  }
  function frame(x,h,t,d=depth){
    const z=d/2-.098
    const ground=base(x,t)
    for(const i of [-1,1]){
      const u=t+i*z
      box(x,ground-.56,u,.19,h-ground+.53,.153,steel,dark)
      box(x,ground-.46,u,.42,.58,.42,galvanised,dark)
      if(h-ground>1.8)beam([x+i*.015,h-.32,u],[x+i*.015,ground+.167,t-i*z],.044)
    }
  }
  function rail(left,h,right,k,t){
    const n=Math.ceil(Math.abs(right-left)/.154)
    for(let i=0;i<=n;i++){
      const u=i/n,d=i%8===0||i===n?.052:.025
      box(mix(left,right,u),mix(h,k,u)-.085,t,d,1.285,d)
    }
    for(const lift of [.76,1.208])beam([left,h+lift,t],[right,k+lift,t],.033)
  }
  function landing(left,right,h,t,d=depth){
    const x=(left+right)/2
    box(x,h-.23,t,Math.abs(right-left),.23,d,steel,dark)
    frame(x,h,t,d)
    for(const side of [-1,1])rail(left,h,right,h,t+side*d/2)
  }
  for(const side of [-1,1]){
    const x=side*(end-.14),t=-depth/2
    frame(x,deck,0)
    const ground=base(x,0)
    pads.box(p(x,ground-.19),.586,1.365,depth+.14,a,red,dark)
    for(const i of [-1,1])box(x+i*.132,ground-.11,t-.078,.044,1.286,.021,white)
    // One-way signs fixed to the uprights, facing the riders.
    box(x,1.97,t-.034,.66,.954,.042,white)
    box(x,1.996,t-.058,.61,.9,.016,blue)
    box(x,2.116,t-.072,.108,.468,.016,white)
    const q=(u,h)=>p(x+u,h,t-.088)
    trim.quad(q(-.196,2.538),q(.196,2.538),q(.013,2.792),q(-.013,2.792),white)
    if(side>0){
      box(x,3.32,t-.056,.69,.63,.204,steel)
      box(x,3.371,t-.166,.594,.528,.026,dark)
    }

    const places=[]
    function stand(d,h,u,marshal=false,tread=false){
      const pos=p(d,h-(tread?.003:.014),u)
      const [position,x]=roadCoordinates(s,pos[0],pos[2])
      places.push({s:position,x,pos,yaw:a,marshal,tread})
    }
    function flight(l,h,r,k,t,steps,watch){
      const step=(r-l)/steps,rise=(k-h)/steps
      for(const i of [-1,1]){
        const u=t+i*depth/2
        rail(l,h,r,k,u)
        box(l,h-.28,u,.065,.35,.083)
        for(const off of [-.185,-.092])beam([l,h+off,u],[r,k+off,u],.073)
      }
      for(let j=0;j<steps;j++){
        const d=l+(j+.5)*step,v=h+(j+.5)*rise
        box(d,v-.053,t,Math.abs(step)+.004,.053,depth,galvanised,dark)
        if(watch.includes(j))stand(d,v,t-.271,false,true)
      }
    }
    if(side<0){
      const foot=base(-14,0)-.057,mid=(deck+foot)/2
      flight(-end,deck,-9.44,mid,0,12,[1,7,10])
      landing(-9.44,-10.66,mid,0)
      stand(-10.07,mid,-.31,true)
      flight(-10.66,mid,-14,foot,0,12,[3,8,11])
    }else{
      const back=-1.76,foot=base(8.66,back)-.031,mid=(deck+foot)/2
      const half=(deck+mid)/2
      flight(end,deck,9.47,half,0,9,[])
      landing(9.47,10.58,half,0)
      stand(10.06,half,-.32)
      flight(10.58,half,14.24,mid,0,10,[6])
      landing(14.24,15.93,mid,back/2,depth-back)
      for(let j=0;j<3;j++)stand(14.52+j*.55,mid,back-.37)
      for(let j=0;j<=22;j++)box(15.93,mid,-2.56+j*3.36/22,.04,1.21,.04)
      for(const h of [.76,1.21])box(15.93,mid+h,back/2,.063,.06,depth-back)
      flight(14.24,mid,8.66,foot,back,17,[4,9,11,14])
      for(const d of [9.1,9.84,12.7,14.66,16.4])stand(d,base(d,-3.02),-3.02,d===14.66)
    }
    group(section,batch,{s:s-side*.47,side,places,n:places.length})
  }
}

// Short painted concrete units on the inside of the mountain bends.
function racingKerb(trim,from,to,start,end,side){
  const pitch=.914
  const p=(s,d,h)=>point(s,side*(width(s)+d),h)
  for(let j=Math.max(0,Math.ceil((from-start)/pitch));start+j*pitch<Math.min(to,end);j++){
    const s=start+j*pitch,t=Math.min(end,s+pitch)-.007
    const paint=color(j%2?0x27282b:0xe7e6de).multiplyScalar(.914+.11*Math.sin(s*6.83))
    const base=color(0x403d35)
    const h=.126+.006*Math.cos(s*1.61)
    const profile=[[.029,-.123],[.042,h-.023],[.061,h],[.231,h],[.245,-.14]]
    const row=u=>profile.map(([x,y])=>p(u,x,y))
    const l=row(s),r=row(t)
    for(let i=1;i<profile.length;i++)trim.quad(l[i-1],r[i-1],r[i],l[i],paint,1,1,0,0,i===1?base:paint)
    for(const q of [l,r])trim.quad(q[0],q[1],q[3],q[4],paint,1,1,0,0,base)
  }
}

export function mountainFeatures(section,batch,from,to,heights){
  const bridge=49849.8
  if(from<49746&&to>49667)racingKerb(batch.trim,from,to,49667,49746,-1)
  if(from<51008&&to>50851)racingKerb(batch.trim,from,to,50851,51008,-1)
  if(from<=49681.5&&49681.5<to)warning(batch,heights)
  if(from<=49753.66&&49753.66<to)railway(section,batch,heights)
  if(from<=bridge&&bridge<to)footbridge(section,batch,heights,bridge)
}
