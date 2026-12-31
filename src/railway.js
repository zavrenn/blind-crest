import {color} from './geometry.js'
import {group} from './spectators.js'
import {point,width,heading,tramway} from './track.js'
import {landPoint,railHeight,bankPoint} from './terrain.js'

const iron=color(0x303130),zinc=color(0x919492),white=color(0xebe7db)
const red=color(0xb62219),black=color(0x131617),cream=color(0xe7d9b9)

// Keep the gauge normal to the rails even as the centreline bends away
// from the road. A metre in survey station is not a metre on the bank.
export function railPoint(x,t=0,h=0){
  const s=tramway(x),a=heading(s),c=Math.cos(a),sn=Math.sin(a)
  const [e,,n]=point(s,x)
  const [u,,v]=point(tramway(x+.05),x+.05)
  const dx=u-e,dz=v-n
  const d=t*Math.hypot(dx,dz)/(c*dx+sn*dz)
  return [e+sn*d,railHeight(x)+h,n-c*d]
}

// On race days the line is split at the A18. Passengers transfer on
// foot, with the Laxey car waiting below the gates on the east side.
function tram({trim,window}){
  const centre=-29,route=-1.63
  const [x,y,z]=railPoint(centre,route)
  const [l,,b]=railPoint(centre-6,route),[r,,d]=railPoint(centre+6,route)
  const a=Math.atan2(d-b,r-l),c=Math.cos(a),sn=Math.sin(a)
  const p=(u,h,t=0)=>[x+c*u+sn*t,y+h+.034*u,z+sn*u-c*t]
  const beam=(l,r,size,tint)=>trim.line(p(...l),p(...r),size,tint)
  const teak=color(0x643724),paint=color(0x952322),glass=color(0x888779)
  const gold=color(0xcc9753)
  // The body, clerestory and window rails follow the gradient.
  function panel(start,end,bottom,top,depth,tint,base=tint){
    for(const i of [-1,1]){
      const u=i<0?start:end,v=i<0?end:start
      trim.quad(p(u,bottom,i*depth),p(v,bottom,i*depth),p(v,top,i*depth),p(u,top,i*depth),tint,1,1,0,0,base)
      trim.quad(p(v,bottom,i*depth),p(v,bottom,-i*depth),p(v,top,-i*depth),p(v,top,i*depth),tint,1,1,0,0,base)
    }
    trim.quad(p(start,top,-depth),p(end,top,-depth),p(end,top,depth),p(start,top,depth),tint)
  }
  for(const bogie of [-3.86,3.86]){
    panel(bogie-1.1,bogie+1.1,.225,.766,.76,iron,black)
    for(const u of [bogie-.79,bogie+.79]){
      beam([u,.326,-.62],[u,.326,.62],.095,black)
      for(const i of [-1,1]){
        trim.line(p(u,.326,.449*i),p(u,.326,.627*i),.326,iron,.326,14)
        beam([u,.326,.64*i],[u,.326,.79*i],.107,zinc)
      }
    }
  }
  panel(-6.4,6.4,.58,.84,1.14,iron,black)
  panel(-6.27,6.27,.812,1.704,1.126,paint,teak)
  panel(-5.21,5.21,1.63,2.848,1.119,teak)
  panel(-5.23,5.23,.871,1.05,1.136,cream)
  panel(-6.28,6.28,1.587,1.635,1.153,gold)
  for(const i of [-1,1]){
    for(let j=0;j<12;j++){
      const u=-5.166+j*.864,v=u+.762,t=i*1.127
      const pane=(h,k,tint)=>{
        trim.quad(p(u,h,t),p(v,h,t),p(v,k,t),p(u,k,t),tint)
        const z=t+i*.01
        window.quad(p(u,h,z),p(v,h,z),p(v,k,z),p(u,k,z),tint)
      }
      pane(1.763,2.51,glass.clone().multiplyScalar(.7+.31*Math.cos(j*5.28)))
      pane(2.554,2.741,iron)
      trim.box(p(u-.045,1.689,t),.068,1.063,.081,a,teak)
      for(const h of [1.14,1.49])beam([u,h,t],[v,h,t],.012,gold)
    }
    for(const u of [-6.23,-5.29,5.29,6.23])beam([u,.91,i*1.066],[u,2.88,i*1.066],.055,teak)
    for(const u of [-5.74,5.74]){
      trim.box(p(u,.419,i*1.143),.94,.083,.288,a,iron)
      trim.box(p(u,1.625,i*1.095),.944,1.186,.051,a,teak)
      window.box(p(u,1.749,i*1.126),.789,.941,.019,a,glass)
      beam([u-.37,.753,i*1.181],[u-.37,1.773,i*1.181],.022,cream)
    }
    const cab=(t,h)=>p(i*6.294,h,t)
    for(let j=-1;j<=1;j++){
      const t=.712*j
      window.quad(cab(t-.323,1.697),cab(t+.323,1.697),cab(t+.323,2.694),cab(t-.323,2.694),glass)
      trim.box(p(i*6.29,1.63,t+.356),.082,1.151,.073,a,teak)
    }
    trim.box(p(i*6.28,1.63,0),.043,1.164,2.25,a,glass)
    trim.box(p(i*6.335,.945,0),.084,.566,1.667,a,cream)
    beam([i*6.35,1.294,0],[i*6.46,1.294,0],.147,white)
    beam([i*6.1,.52,0],[i*6.79,.52,0],.096,iron)
  }
  panel(-6.45,6.45,2.765,2.91,1.23,teak)
  panel(-6.46,6.46,2.91,3.015,1.235,cream)
  panel(-5.26,5.26,3.015,3.283,.746,iron)
  panel(-5.39,5.39,3.283,3.378,.844,cream)
  for(const i of [-1,1]){
    for(let j=-5;j<=5;j++)trim.box(p(j*.948,3.018,i*.755),.846,.209,.042,a,glass)
    beam([-3.29,3.39,.488*i],[-1.35,5.46,.577*i],.036,zinc)
    beam([3.69,3.39,.482*i],[1.68,3.52,.57*i],.036,zinc)
  }
  beam([-1.35,5.46,-.69],[-1.35,5.46,.69],.045,iron)
}

// White gates close across the railway, well behind the signals.
function crossingGate({trim},x){
  const gate=(t,h)=>railPoint(x,t,h)
  const steel=(a,h,b,k,r=.023)=>trim.line(gate(a,h),gate(b,k),r,white)
  for(const i of [-1,1]){
    steel(i*3.38,-.21,i*3.38,1.59,.067)
    steel(i*3.26,.14,i*3.26,1.418,.045)
    steel(i*.047,.14,i*.047,1.418,.037)
    steel(i*3.26,.19,i*.047,1.36)
    for(let j=0;j<=5;j++)steel(i*.048,.154+.251*j,i*3.26,.154+.251*j,j===5?.041:.024)
  }
  trim.line(railPoint(x-.071,0,.83),railPoint(x+.071,0,.83),.384,white,.384,16)
  trim.line(railPoint(x-.076,0,.83),railPoint(x+.076,0,.83),.349,red,.349,16)
}

// Each side has an approach signal and a repeater facing the other way.
// Signals stay dark throughout a road closure.
function lights({trim},heights,side,front){
  const s=49753.66-.174*side*4.81+(front?-6.04:6.13)
  const x=side*(width(s)+.836),a=heading(s)+(front?0:Math.PI)
  const [e,y,n]=landPoint(heights,s,x)
  const c=Math.cos(a),sn=Math.sin(a)
  const p=(u,h,t=0)=>[e+u*c-t*sn,y+h,n+u*sn+t*c]
  const post=(u,h,t,l,r,d,col)=>trim.box(p(u,h,t),l,r,d,a,col)
  trim.line(p(0,-.36),p(0,4.24),.067,zinc,.051,9)
  post(0,2.11,.094,.405,1.295,.21,black)
  post(0,1.8,-.11,.231,.193,.132,zinc)
  for(let j=0;j<3;j++){
    const h=3.17-j*.41
    trim.line(p(0,h,.197),p(0,h,.231),.133,iron,.133,12)
    post(0,h+.114,.298,.266,.032,.217,black)
    post(0,h+.136,.293,.287,.016,.206,iron)
  }
  for(const sign of [-1,1]){
    const bar=(u,h,offset)=>p(u*.555,3.87+sign*u*.225+h,offset)
    trim.quad(bar(-1,-.078,-.011),bar(1,-.078,-.011),bar(1,.078,-.011),bar(-1,.078,-.011),zinc)
    for(const i of [-1,1]){
      trim.quad(bar(i*.59,-.078,.017),bar(i,-.078,.017),bar(i,.078,.017),bar(i*.59,.078,.017),red)
    }
  }
}

export function warning({trim,pads,sign},heights){
  const s=49681.5,a=heading(s-9),c=Math.cos(a),sn=Math.sin(a)
  const [x,y,z]=landPoint(heights,s,-width(s)-1.67)
  const p=(d,h,t=0)=>[x+c*d+sn*t,y+h,z+sn*d-c*t]
  trim.box(p(0,1.044),1.041,2.52,.064,a,zinc)
  sign.quad(p(-.519,1.05,-.037),p(.519,1.05,-.037),p(.519,3.56,-.037),p(-.519,3.56,-.037),white,
    182/2048,446/2048,2065/2048,779/2048)
  for(const i of [-1,1]){
    const d=i*.334
    trim.line(p(d,-.25,.098),p(d,3.33,.098),.036,zinc)
    pads.box(p(d,-.23,.049),.661,1.464,.641,a,iron,black)
    for(const h of [.104,.99])trim.box(p(d,h,.049),.671,.05,.648,a,black)
    for(const dx of [-.064,.083]){
      const stripe=(u,h)=>p(d+dx+u-.18*h,.28+h,-.281)
      trim.quad(stripe(.026,0),stripe(.103,0),stripe(.103,.58),stripe(.026,.58),color(0x8ca833))
    }
  }
}

// The booking office sits broadside to the platforms. The low masonry
// and dark timber of the gable are visible below the oversailing roof.
function station({trim,ashlar,roof,window,sign,pads},heights){
  const a=heading(49751.8)+.192,c=Math.cos(a),sn=Math.sin(a)
  const [x,y,z]=landPoint(heights,49751.8,39.6)
  const p=(u,h,t)=>[x+c*u+sn*t,y+h,z+sn*u-c*t]
  const box=(u,h,t,w,b,d,col)=>trim.box(p(u,h,t),w,b,d,a,col)
  const beam=(l,r,size,tint)=>trim.line(p(...l),p(...r),size,tint)
  const stone=color(0xb7b2a7),slate=color(0x989bac),shale=color(0x343e48)
  const boards=color(0x44312f),glass=color(0x577078)
  ashlar.box(p(0,-1,.35),14.96,4.07,6.67,a,stone)
  box(0,.021,-3.72,15.44,.313,1.72,zinc)
  box(0,.337,-3.039,6.48,2.69,.114,shale)
  for(let i=-3;i<=3;i++){
    const u=i*.88
    box(u,.46,-3.116,.806,1.98,.087,iron)
    window.quad(p(u-.378,.49,-3.168),p(u+.378,.49,-3.168),p(u+.378,2.386,-3.168),p(u-.378,2.386,-3.168),glass)
    box(u,1.695,-3.198,.812,.067,.072,shale)
  }
  for(const i of [-1,1]){
    const u=i*7.496
    for(let j=-13;j<=13;j++){
      const d=j*.251
      box(u,3.047,d,.063,4.42-1.073*Math.abs(d),.248,shale)
    }
    box(u,2.89,.27,.135,.177,6.66,zinc)
    roof.quad(p(-8.08,2.923,i*4.19),p(8.08,2.923,i*4.19),p(8.08,7.44,0),p(-8.08,7.44,0),slate,3.95,1.4)
    box(0,2.648,i*4.148,16.21,.279,.124,zinc)
    beam([-8.114,2.884,i*4.256],[8.114,2.884,i*4.256],.094,iron)
    for(const side of [-1,1])beam([side*8.08,2.813,4.243*i],[side*8.08,7.44,0],.097,shale)
    for(let j=0;j<5;j++){
      const d=i*(3.77+j*.73)
      box(d,1.118,-3.006,.383,1.08,.124,iron)
      window.box(p(d,1.14,-3.085),.308,1.042,.037,a,glass)
    }
  }
  beam([-8.11,7.44,0],[8.11,7.44,0],.118,iron)
  box(-7.56,3.44,0,.113,1.621,4.325,iron)
  for(let j=-2;j<=2;j++){
    const d=j*.851
    window.quad(p(-7.63,3.54,d-.39),p(-7.63,3.54,d+.39),p(-7.63,4.972,d+.39),p(-7.63,4.972,d-.39),glass)
  }
  box(-7.66,4.38,0,.069,.063,4.34,shale)
  for(let i=0;i<50;i++)box(-7.87+i*.32,-.26,-4.48,.296,1.71,.105,boards)
  for(let i=0;i<6;i++){
    const d=29.83-i*1.97
    const edge=railPoint(d,4.14,-.17),next=railPoint(d+1,4.14,-.17)
    pads.box(edge,2.06,1.61,.38,Math.atan2(next[2]-edge[2],next[0]-edge[0]),color(0x234fa6))
  }
  for(const u of [-4.51,-3.3])box(u,-.31,-4.742,.077,1.99,.077,boards)
  const board=(u,h)=>p(-3.91+u,h,-4.791)
  sign.quad(board(-.768,.584),board(.768,.584),board(.768,1.714),board(-.768,1.714),white,
    261/2048,191/2048,2276/2048,1034/2048)
  // The platforms divide at the bend beyond the level crossing.
  for(const i of [-1,1])for(let d=17;d<58;d++){
    const v=3.23*i,w=i*(d<27?4.98:5.53)
    trim.quad(railPoint(d,v,-.204),railPoint(d+1,v,-.204),railPoint(d+1,v,.298),railPoint(d,v,.298),zinc)
    trim.quad(railPoint(d,v,.298),railPoint(d+1,v,.298),railPoint(d+1,w,.298),railPoint(d,w,.298),stone)
    trim.line(railPoint(d,v,.294),railPoint(d+1,v,.294),.046,cream)
  }
}

export function railway(section,batch,heights){
  const {trim,pads}=batch
  const sleeper=color(0x54463b),green=color(0x41663e),stone=color(0x675e57)
  // A narrow channel on either side of the crossing carries each pair
  // of running rails. Keep the raised centre brake rail off the A18.
  for(const side of [-1,1]){
    for(let i=0;i<98;i++){
      const x=side*(4.04+.721*i),u=x+.721*side
      const a=railPoint(x,-3.06,-.094),b=railPoint(x,3.06,-.094)
      trim.quad(a,b,railPoint(u,3.06,-.094),railPoint(u,-3.06,-.094),stone)
      for(const centre of [-1.63,1.63]){
        const r=railPoint(u,centre,-.103)
        if(Math.abs(x)>5.84){
          const l=railPoint(x,centre)
          trim.box(r,.205,.062,1.84,Math.atan2((r[2]-l[2])*side,(r[0]-l[0])*side),sleeper,iron)
        }
        for(const offset of [-.565,0,.565]){
          if(!offset&&Math.abs(x)<14)continue
          const t=centre+offset,h=offset?-.027:.054
          trim.line(railPoint(x,t,h),railPoint(u,t,h),offset?.0315:.053,offset?zinc:iron,offset?.0315:.053,4)
        }
      }
    }
    lights(batch,heights,side,true)
    lights(batch,heights,side,false)
    crossingGate(batch,side*13.1)
  }
  let last
  for(const x of [-71,-52,-38,-10.8,11.3,29,48,72]){
    trim.line(railPoint(x,0,-.31),railPoint(x,0,6.49),.087,green,.052,8)
    trim.line(railPoint(x,-2.32,5.83),railPoint(x,2.32,5.83),.039,iron)
    for(const i of [-1,1]){
      const t=i*1.63
      trim.line(railPoint(x,t,5.83),railPoint(x,0,6.25),.016,iron)
      trim.line(railPoint(x,t,5.43),railPoint(x,t,5.83),.041,iron)
      if(!last)continue
      const mid=(x+last)/2
      trim.line(railPoint(last,t,5.5),railPoint(mid,t,5.438),.012,iron,.012,4)
      trim.line(railPoint(mid,t,5.438),railPoint(x,t,5.5),.012,iron,.012,4)
    }
    if(last)trim.line(railPoint(last,0,6.358),railPoint(x,0,6.358),.011,iron,.011,4)
    last=x
  }
  tram(batch)
  station(batch,heights)
  // Officials watch from behind the gates and the temporary spectator
  // barrier around the station. Sample the same slope as the rail bed.
  const bank=(start,side,spots)=>{
    const places=spots.map(([s,x,marshal])=>{
      const pos=bankPoint(heights,s,x)
      pos[1]-=.023
      return {s,x,marshal,pos}
    })
    group(section,batch,{s:start,side,n:places.length,places})
  }
  bank(49752,-1,[[49750.71,-14],[49751.64,-13.8,true],[49761.9,-14.3],[49762.63,-14.9],[49764.12,-15.45]])
  bank(49717,1,[[49714,18.6],[49716,18.7],[49717.5,18.9,true],[49719,18.4],[49720.01,18.9],[49723,18.52],[49725.84,18.91]])
  for(let j=0;j<12;j++){
    const s=49709+j*2,x=17.47
    pads.box(bankPoint(heights,s,x),.53,1.129,1.97,heading(s),color(0x1d4181))
  }
}
