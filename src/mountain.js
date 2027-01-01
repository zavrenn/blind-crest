import {Batch,color} from './geometry.js'
import {heading,point,width,mix,channelWidth} from './track.js'
import {roadCoordinates} from './course/survey.js'
import {racingKerbs,racingHeight,kerbLength} from './verge.js'
import {bankPoint} from './terrain.js'
import {group,onBank} from './spectators.js'
import {railway,warning} from './railway.js'
import {mountainSigns} from './roadsigns.js'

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

// Wire gates divide the enclosed yard into narrow pens. Follow the
// fall across the hillside as well as the gradient of the road.
function pens({trim,ashlar},heights){
  const oak=color(0x746355),wire=color(0x76736c),slate=color(0xa19b95)
  const post=(s,x)=>{
    const [u,y,v]=bankPoint(heights,s,x)
    const p=h=>[u,y+h,v]
    trim.line(p(-.44),p(1.28),.097,oak,.088,5)
    return p
  }
  const gate=(a,b)=>{
    for(const foot of [a,b])trim.line(foot(.15),foot(1.14),.035,wire)
    for(const h of [.17,.29,.46,.64,.86,1.13])trim.line(a(h),b(h),.019,wire,.019,4)
    trim.line(a(.19),b(1.11),.022,wire,.022,4)
  }
  gate(post(54689.16,4.88),post(54692.84,4.93))
  gate(post(54712.61,4.83),post(54716.06,4.92))
  const end=post(54713.08,9.69)
  gate(post(54712.81,5.08),end)
  const run=(s,x)=>[-.28,.96].map(h=>{
    const q=bankPoint(heights,s,x)
    q[1]+=h
    return q
  })
  for(const s of [54689,54693,54699,54705]){
    let a,b
    for(let j=0;j<=12;j++){
      const u=s-.101*j,x=4.8+j
      const c=run(u-.19,x),e=run(u+.19,x)
      if(j){
        ashlar.quad(a[0],c[0],c[1],a[1],slate,.46,.62,0,0,steel)
        ashlar.quad(b[0],e[0],e[1],b[1],slate,.46,.62,0,0,steel)
        ashlar.quad(a[1],b[1],e[1],c[1],slate,.18,.46)
      }
      a=c
      b=e
    }
    ashlar.quad(a[0],b[0],b[1],a[1],slate,.18,.62)
  }
}

// At Kate’s the blank gable faces the road. The long uphill face has
// a single upstairs light and two roof windows between the stacks.
export function katesCottage({parget,roof,trim,window},site,a,length,depth){
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const l=length/2,d=depth/2,eave=4.67,rise=2.46,peak=eave+rise
  const p=(t,h,u)=>[x+t*sn+c*u,y+h,z-t*c+sn*u]
  const box=(t,h,u,w,b,r,tint)=>trim.box(p(t,h,u),r,b,w,a,tint)
  const wash=[1.39,1.54,1.67],foot=[.81,.83,.86],tile=color(0x555d76)
  const lead=color(0x393a41),glass=color(0x58626b),pipe=color(0x272931)
  const pane=(t,h,u,w,b,side)=>{
    box(t+side*.02,h,u,.07,b,w,lead)
    const at=(i,j)=>p(t+side*.073,h+j*b,u+i*w)
    window.quad(at(-.46,.03),at(.46,.03),at(.46,.97),at(-.46,.97),glass)
    for(const i of [-1,1])box(t+side*.075,h,u+i*(w-.081)/2,.128,b,.082,white)
    for(const v of [0,.63*b,b-.076])box(t+side*.084,h+v,u,.117,.076,w,white)
    box(t+side*.087,h-.082,u,.204,.092,w+.167,steel)
  }
  for(const i of [-1,1]){
    const t=i*l,u=i*d,h=site.bottom
    parget.quad(p(t,h,-d),p(t,h,d),p(t,eave,d),p(t,eave,-d),wash,depth*.35,(eave-h)*.35,0,0,foot)
    parget.quad(p(-l,h,u),p(l,h,u),p(l,eave,u),p(-l,eave,u),wash,length*.35,(eave-h)*.35,0,0,foot)
    parget.quad(p(-l,eave,u),p(l,eave,u),p(0,peak,u),p(0,peak,u),wash,length*.35,rise*.35)
    const gutter=t+i*.103
    roof.quad(p(gutter,eave,-d),p(gutter,eave,d),p(0,peak,d),p(0,peak,-d),tile,depth*.51,1.88)
    box(gutter,eave-.131,0,.13,.138,depth+.08,pipe)
    trim.line(p(-l-.063,eave-.08,u),p(-l-.063,site.bottom,u),.044,lead)
    // White verges and chimney shoulders stand proud of the slate.
    for(const side of [-1,1]){
      const foot=p(side*(l+.11),eave,u)
      trim.line(foot,p(0,peak+.074,u),.077,white,.077,5)
    }
    const stack=u-i*.31
    box(0,peak-.87,stack,1.07,1.61,.638,white)
    box(0,peak+.68,stack,1.146,.17,.724,steel)
    for(const k of [-1,1]){
      trim.line(p(k*.244,peak+.84,stack),p(k*.244,peak+1.26,stack),.144,color(0x93816c),.132,9)
      trim.line(p(k*.244,peak+1.21,stack),p(k*.244,peak+1.29,stack),.154,lead,.154,9)
    }
    const light=(v,k)=>p(-(l+.103)*(1-k)-.036,eave+rise*k+.057,i*(d-2.63)+v)
    const corners=[light(-.34,.31),light(.34,.31),light(.34,.55),light(-.34,.55)]
    window.quad(...corners,color(0x88939b))
    for(let j=0;j<4;j++)trim.line(corners[j],corners[(j+1)%4],.056,lead)
  }
  trim.line(p(0,peak,-d),p(0,peak,d),.102,steel,.102,8)
  pane(-l,2.97,.27,1.22,1.15,-1)
  for(const u of [-5.04,-1.74,2.32,5.77]){
    pane(l,2.99,u,.979,1.23,1)
    pane(l,.74,u,.979,1.36,1)
  }
  box(l+.035,.01,.26,.14,2.21,1.16,pipe)
  for(const k of [-1,1])box(l+.12,.01,.26+k*.604,.173,2.23,.097,white)
  box(l+.19,2.23,.26,.42,.12,1.47,white)

  // Lower return down the slope on the valley side.
  const end=d+6.81,base=site.bottom-1.57
  parget.box(p(.27,base,d+3.36),6.9,2.29-base,5.22,a,wash,foot)
  for(const i of [-1,1]){
    const t=.27+2.77*i
    roof.quad(p(t,2.27,d),p(t,2.27,end),p(.27,4.21,end-1.86),p(.27,4.21,d),tile,3.39,1.63)
    box(t,2.146,d+3.42,.11,.136,6.88,pipe)
  }
  const hip=p(.27,4.21,end-1.86)
  roof.quad(p(-2.5,2.27,end),p(3.04,2.27,end),hip,hip,tile,2.68,1.39)
  trim.line(p(.27,4.21,d),hip,.082,steel)
  pane(-2.34,.51,d+2.17,.974,1.28,-1)
}

// Mountain marshal boxes have stone end walls and a sheltered watch
// window facing the course. Set the threshold at the uphill end of the
// porch, leaving the masonry below it to follow the bank.
export function marshalBox({trim,roof,ashlar,window},site,a,side,length,depth){
  const [x,y,z]=site.centre,cs=Math.cos(a),sn=Math.sin(a),l=length/2,d=depth/2
  const level=Math.max(0,site.slope(l),site.slope(-l))+.04
  const p=(t,h,u)=>[x+t*sn+side*cs*u,y+level+h,z-t*cs+side*sn*u]
  const box=(t,h,u,w,b,r,tint)=>trim.box(p(t,h,u),r,b,w,a,tint)
  const rock=color(0xc7c0af),lead=color(0x36363a),glass=color(0x62707a)
  const wood=color(0x564e47),tile=color(0x777f98),shade=color(0x665d59)
  const bottom=site.bottom-level
  ashlar.box(p(0,bottom,.17),depth-.34,2.23-bottom,length,a,rock,shade)
  ashlar.box(p(0,bottom,-d+.17),.34,.73-bottom,length,a,rock,shade)
  box(0,.727,-d+.13,length+.08,.09,.47,wood)
  // Recess the panes behind the jambs and the lower edge of the roof.
  box(0,.83,-d+.295,length-.32,1.41,.109,dark)
  for(const i of [-1,1]){
    const t=i*(l-.13)
    ashlar.box(p(t,.815,-d+.17),.34,1.44,.26,a,rock)
    box(i*(l-.297),.805,-d+.09,.077,1.43,.134,lead)
    const tEnd=(l+.036)*i
    box(tEnd,1.29,.11,.085,.943,1.62,lead)
    const pane=(h,u)=>p(tEnd+i*.048,h,u)
    window.quad(pane(1.36,-.62),pane(1.36,.84),pane(2.14,.84),pane(2.14,-.62),glass)
    box(tEnd,1.24,.11,.19,.102,1.73,wood)
    box(i*(l-.11),.014,d+.044,.078,2.39,.087,lead)
  }
  const pane=(l-.314)/2
  for(let k=-2;k<2;k++){
    const glassPoint=(i,h)=>p((k+i)*pane,h,-d+.121)
    window.quad(glassPoint(0,.806),glassPoint(1,.806),glassPoint(1,2.23),glassPoint(0,2.23),glass)
    if(k> -2)box(k*pane,.806,-d+.09,.074,1.424,.122,wood)
  }
  // The two hips meet at a short ridge aligned with the longer walls.
  const end=l+.364,edge=d+.372,eave=2.417
  const peak=eave+.622*Math.min(end,edge)
  const t=Math.max(0,end-edge),u=Math.max(0,edge-end)
  box(0,2.216,0,2*end,.207,2*edge,lead)
  for(const i of [-1,1]){
    const corner=p(end*i,eave,edge*i),ridge=p(t*i,peak,u*i)
    const next=p(end*i,eave,-edge*i)
    roof.quad(corner,next,p(t*i,peak,-u*i),ridge,tile,edge,1.41)
    roof.quad(corner,p(-end*i,eave,edge*i),p(-t*i,peak,u*i),ridge,tile,end,1.41)
    trim.line(corner,ridge,.049,lead)
    trim.line(next,p(t*i,peak,-u*i),.049,lead)
    trim.line(corner,next,.061,lead)
    trim.line(corner,p(-end*i,eave,edge*i),.061,lead)
  }
  if(t||u)trim.line(p(-t,peak,-u),p(t,peak,u),.063,lead)
}

function cubicle(trim,heights,s,x){
  const [u,y,z]=bankPoint(heights,s,x),a=heading(s)+.2,cs=Math.cos(a),sn=Math.sin(a)
  const side=Math.sign(x)
  const box=(t,h,d,w,b,l,c)=>trim.box([u+sn*t+side*cs*d,y+h,z-cs*t+side*sn*d],l,b,w,a,c)
  const shell=color(0x2452a1),door=color(0x18386b)
  box(0,-.29,0,1.13,.46,1.09,dark)
  box(0,.14,0,1.104,1.991,1.08,shell)
  box(0,2.12,0,1.144,.122,1.104,white)
  box(0,2.239,0,.987,.051,.91,white)
  box(0,.17,-.548,.879,1.88,.034,door)
  for(let i=-2;i<=2;i++)box(i*.17,.32,-.58,.129,.96,.041,shell)
  box(.35,1.193,-.6,.084,.146,.06,dark)
  for(const t of [-.566,.566]){
    for(let j=-2;j<=2;j++)box(t,.29,j*.19,.063,1.35,.12,shell)
    box(t,1.81,0,.051,.21,.47,white)
  }
  box(0,1.76,-.577,.476,.204,.037,white)
  for(let i=0;i<4;i++)box(0,1.76+i*.051,-.602,.389,.014,.024,blue)
}

// Single-bay timber flag posts, with the open side towards the A18.
function flagPost(section,batch,heights,s,x,seated=false){
  const {trim}=batch,side=Math.sign(x)
  const [u,y,v]=bankPoint(heights,s,x),a=heading(s),sn=Math.sin(a),cs=Math.cos(a)
  const p=(t,h,d)=>[u+sn*t+side*cs*d,y+h,v-cs*t+side*sn*d]
  const box=(t,h,d,w,b,l,c)=>trim.box(p(t,h,d),l,b,w,a,c)
  const plank=color(0x51433c),stain=color(0x382e2b),oak=color(0x796451)
  for(const t of [-.64,.64]){
    for(const d of [-.53,.53])box(t,-.49,d,.086,3.01,.092,plank)
    box(t,.16,0,.092,2.29,1.05,stain)
    for(let j=-3;j<=3;j++)box(t,.16,j*.144,.102,2.29,.139,j%2?plank:color(0x4a3e38))
    for(const h of [.16,2.32])box(t,h,0,.138,.101,1.12,oak)
  }
  box(0,.11,.536,1.29,2.34,.082,stain)
  box(0,.14,0,1.4,.14,1.19,oak)
  box(0,.33,-.33,1.29,.109,.42,plank)
  box(0,2.4,0,1.53,.139,1.24,stain)
  box(0,2.53,0,1.58,.047,1.32,dark)
  if(seated){
    const place=onBank(heights,s,x-side*.423)
    place.seat=y+.439
    group(section,batch,{s,side,n:1,area:'marshals',places:[place],heights})
  }
}

// The Windy Corner sock streams with the other course flags. Use a
// single cloth coordinate around each hoop so the mouth stays open.
function windsock(section,trim,heights,s,x){
  const [u,h,v]=bankPoint(heights,s,x)
  const tube=new Batch(),orange=color(0xe96c32),seam=color(0xca4e27)
  const pole=y=>[u,h+y,v]
  trim.line(pole(-.31),pole(3.66),.036,galvanised,.026)
  const nose=pole(3.51)
  function hoop(t,i){
    const a=i*Math.PI/6,r=.216-.118*t
    const q=r*Math.sin(a)
    return [u+.846*(.39+1.63*t)-.533*q,h+3.51-.34*t*t+r*Math.cos(a),v+.533*(.39+1.63*t)+.846*q]
  }
  for(let i=0;i<12;i++){
    if(i%4===0)trim.line(nose,hoop(0,i),.007,steel,.007,4)
    for(let j=0;j<12;j++){
      const t=j/12,next=(j+1)/12
      tube.quad(hoop(t,i),hoop(next,i),hoop(next,i+1),hoop(t,i+1),j===0||j===11?seam:orange,1/12,0,t,0)
    }
  }
  section.add('flag',tube.geometry())
}

// The weather instruments stand separately from the stone shelter.
function weatherStation(trim,heights,s,x){
  const [u,y,z]=bankPoint(heights,s,x),a=heading(s),sn=Math.sin(a),cs=Math.cos(a)
  const p=(t,h,d=0)=>[u+sn*t+cs*d,y+h,z-cs*t+sn*d]
  trim.line(p(0,-.32),p(0,4.85),.058,galvanised,.035)
  trim.line(p(-.61,4.34),p(.67,4.34),.028,white)
  for(const t of [-.58,.64]){
    trim.line(p(t,4.32),p(t,4.61),.023,steel)
    trim.box(p(t,4.48),.067,.106,.122,a,white)
  }
  trim.box(p(0,1.27,.167),.264,.52,.414,a,galvanised)
  for(const t of [-.47,.48])trim.line(p(t,2.72,-.41),p(0,1.79),.026,steel)
  const panel=(t,d)=>p(t,2.81+.56*d,d-.44)
  trim.quad(panel(-.76,-.422),panel(.76,-.422),panel(.76,.422),panel(-.76,.422),blue)
  for(const d of [-.44,.44])trim.line(panel(-.776,d),panel(.776,d),.024,galvanised)
  for(const t of [-.76,0,.76])trim.line(panel(t,-.44),panel(t,.44),.024,galvanised)
}

// Keep the officials above the runoff, in front of their shelters.
const observers=[
  [[50655.19,-6.56],[50656.07,-6.48]],
  [[50895.8,10.8],[50896.7,11.27],[50898.4,10.5],[50899.3,10.32],[50901.9,9.67],
    [50907.4,7.75],[50908.3,7.69],[50910.1,7.74],[50912.6,7.72],[50913.34,7.65]],
  [[51734.8,-7.36],[51735.69,-7.63]],
  [[51896.7,-6.77]],
  [[52324.7,-17.66],[52325.49,-17.8],[52328.71,-17.29],[52330.09,-16.88]],
  [[53567.33,7.46],[53570.13,7.04]],
  [[53720.1,-7.36],[53723.32,-7.1],[53724.92,-7.4]],
  [[54348,10.26],[54349.28,10.13],[54351.4,10.46],[54356.2,10.77],[54356.97,10.48]],
  [[54726.83,5.42],[54728.1,5.96],[54729.5,5.63],[54730.48,6.26],[54731.57,5.69]]
]

function marshals(section,batch,heights,line){
  const places=line.map(([s,x])=>onBank(heights,s,x))
  const {s,x}=places[0]
  group(section,batch,{s,side:Math.sign(x),n:line.length,area:'marshals',places})
}

// Short painted concrete units on the inside of the mountain bends.
function racingKerb(trim,from,to,start,end,side){
  const pitch=kerbLength
  const p=(s,d,h)=>point(s,side*(width(s)+d),h)
  for(let j=Math.max(0,Math.ceil((from-start)/pitch));start+j*pitch<Math.min(to,end);j++){
    const s=start+j*pitch,t=Math.min(end,s+pitch)-.007
    const paint=color(j%2?0x27282b:0xe7e6de).multiplyScalar(.914+.11*Math.sin(s*6.83))
    const base=color(0x403d35)
    const h=racingHeight(s)
    const profile=[[.029,-.123],[.042,h-.023],[.061,h],[.231,h],[.245,-.14]]
    const row=u=>profile.map(([x,y])=>p(u,x,y))
    const l=row(s),r=row(t)
    for(let i=1;i<profile.length;i++)trim.quad(l[i-1],r[i-1],r[i],l[i],paint,1,1,0,0,i===1?base:paint)
    for(const q of [l,r])trim.quad(q[0],q[1],q[3],q[4],paint,1,1,0,0,base)
  }
}

// The channel beside the apex has a shallow V section. Match the
// half-metre samples of the asphalt so its inner edge follows the camber.
function channel({paving},from,to){
  const concrete=color(0xf2f4f9).multiplyScalar(1.82),silt=color(0xd4dadb),seam=color(0x756f66)
  function column(s){
    const p=(x,y)=>point(s,-width(s)-x,y)
    const d=channelWidth(s)
    return [p(.014,-.003),p(d*.61,-.023),p(d,-.004),p(d+.081,-.1)]
  }
  const v=[.01,.47,.76,.89]
  const raised=p=>[p[0],p[1]+.002,p[2]]
  for(let s=Math.max(from,54717);s<Math.min(to,54787);s+=.5){
    const a=column(s),b=column(s+.5)
    const stain=.92+.14*Math.sin(s*.207)+.07*Math.cos(s*1.07)
    const hue=concrete.clone().multiplyScalar(stain)
    for(let j=0;j<3;j++){
      paving.quad(a[j],b[j],b[j+1],a[j+1],j===2?silt:hue,.5,v[j+1]-v[j],s%17,v[j],j===1?hue:j===2?seam:silt)
    }
    if(s%4===0&&channelWidth(s)>.34){
      const c=column(s+.016)
      for(let j=0;j<2;j++){
        paving.quad(raised(a[j]),raised(c[j]),raised(c[j+1]),raised(a[j+1]),seam)
      }
    }
  }
}

export function mountainFeatures(section,batch,from,to,heights){
  mountainSigns(batch,heights,from,to)
  if(from<54787&&to>54717)channel(batch,from,to)
  if(from<=54710&&54710<to)pens(batch,heights)
  for(const [s,x,seated] of [[50657.6,-7.64],[51898.2,-7.71],[52194.48,-6.51,true],[53569,8.5]]){
    if(from<=s&&s<to)flagPost(section,batch,heights,s,x,seated)
  }
  if(from<=52176&&52176<to)windsock(section,batch.trim,heights,52176,7.7)
  if(from<=53569&&53569<to){
    const [x,y,z]=bankPoint(heights,53569.92,9.06)
    batch.trim.line([x,y-.32,z],[x,y+4.8,z],.049,galvanised,.036)
    batch.trim.box([x,y+4.57,z],.17,.28,.19,heading(53569),steel)
  }
  const bridge=49849.8
  for(const line of observers){
    const [[s]]=line
    if(from<=s&&s<to)marshals(section,batch,heights,line)
  }
  for(const [s,x] of [[53727.26,-8.72],[54350.18,13.93]]){
    if(from<=s&&s<to)cubicle(batch.trim,heights,s,x)
  }
  if(from<=50903.32&&50903.32<to)weatherStation(batch.trim,heights,50903.32,14)
  for(const [a,b,side] of racingKerbs)if(from<b&&to>a)racingKerb(batch.trim,from,to,a,b,side)
  if(from<=49681.5&&49681.5<to)warning(batch,heights)
  if(from<=49753.66&&49753.66<to)railway(section,batch,heights)
  if(from<=bridge&&bridge<to)footbridge(section,batch,heights,bridge)
}
