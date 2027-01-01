import * as T from 'three'
import {Batch,canvasMap,color,vec} from './geometry.js'
import {point,width,heading,rng,airFences,guidePost,boards,mountain,junctionClearance,boundaries,buildings} from './track.js'
import {roadCoordinates,bankReach} from './course/survey.js'
import {ground,landPoint,bankPoint} from './terrain.js'
import {seatedRows} from './spectators.js'
import {landmarks} from './landmarks.js'
import {roadSigns} from './roadsigns.js'
import {mountainFeatures} from './mountain.js'

const cream=color(0xf1f0df),red=color(0xc12e1e),navy=color(0x1a2b43),steel=color(0x9a9993)
function airFence({pads,trim},start,side,n,distance,heights,taper=0){
  const bank=mountain(start)
  const rnd=rng(start*113)
  const web=color(0x282727)
  const blue=color(0x1c50a3)
  for(let j=0;j<n;j++){
    const s=start+2.05*j
    let panel=j%4<2?red:cream
    if(start===54374||start===15514||start===35160)panel=j%2?cream:red
    else if(start===15927)panel=color(0x1a2363)
    else if(start===15935||start===15968)panel=red
    else if(start===32385)panel=color(0xc11c32)
    else if(start===27611||start===27702||start===32583||start===32670)panel=color(0x153562)
    else if(bank||start===36699||start===36712||start===35309||start===33313||start===29716||start===29879||start===21831||start===22957&&j<5||start>=24568&&start<=24726)panel=blue
    else if(start===32691||start===22957||start===26583||start===29934||start===29978)panel=j%2?red:cream
    const fabric=panel.clone().multiplyScalar(.82+.29*rnd())
    const height=.971+rnd()*.078
    const setback=distance+.057*rnd()
    const profile=[[-.21,.03],[.043,0],[.52,-.035],[.91,0],[.991,.046],[1,.139],[.984,.391],[.917,.452],[-.21,.45]]
    let last,u
    for(const t of [0,.021,.076,.28,.39,.421,.485,.93,1.54,1.61,1.647,1.731,1.974,2.027,2.047]){
      const dip=Math.max(0,1-Math.min(Math.abs(t-.407),Math.abs(t-1.632))/.087)
      const round=Math.max(0,1-Math.min(t,2.047-t)/.084)
      const seam=.041*dip+.082*round
      const station=s+t,edge=width(station)+setback+taper*(station-start)
      const base=bank?bankPoint(heights,station,side*(edge+.22))[1]:0
      const next=profile.map(([y,d],k)=>{
        const x=side*(edge+d+seam*(1-4*d)+.016*Math.sin(k*23+t*16))
        const h=height*y-seam*Math.max(0,y)
        if(!bank)return point(station,x,h+Math.min(.06,ground(station,x)))
        const p=point(station,x)
        p[1]=base+h
        return p
      })
      if(last)for(let k=1;k<next.length;k++){
        const strap=(u>=.39&&t<=.421)||(u>=1.61&&t<=1.647)
        const c=strap?web:fabric,base=k<=2?c.clone().multiplyScalar(k===1?.21:.64):c
        pads.quad(last[k-1],next[k-1],next[k],last[k],c,t-u,.39,u,k*.39,base)
      }
      if(t===0||t===2.047)trim.quad(next[0],next[3],next[7],next[8],fabric)
      last=next
      u=t
    }
  }
}

const graphite=color(0x242729),ivory=color(0xe8e7e3),glass=color(0x34454a)
const labels=['MOUNTAIN COURSE','ISLE OF MAN','GRANDSTAND','MOTUL','BRADDAN BRIDGE','UNION MILLS',
  '300','250','200','150','100','50','START  /  FINISH','PIT LANE','BLIND CREST','RAMSEY',
  'DOUGLAS','60.72 KM','ROAD RACING','BLIND CREST','METZELER','RST','ISLE OF MAN','ISLE OF MAN']
const pitBoards=[14,0,17,1,1,16,18,19,14,14,13,0,17,1,16,1,18,14,19]
function lettering(){
  const map=canvasMap(2048,128*labels.length,ctx=>{
    for(const [i,text] of labels.entries()){
      const board=i>=6&&i<=11
      const crest=i===14||i===19,flag=i===12||i===17,light=board||i===16||i===19
      ctx.save()
      ctx.translate(0,128*i)
      ctx.fillStyle=i===20?'#111b35':i===3?'#cf2722':light?'#f4f3ea':i===5||i===18?'#164779':i===1||i===13?'#b5261f':'#131921'
      ctx.fillRect(0,0,2048,128)
      if(crest){
        ctx.save()
        ctx.transform(1,0,-.67,1,268,0)
        ctx.fillStyle=light?'#141b21':'#deff30'
        for(const x of [0,93])ctx.fillRect(x,24,67,80)
        ctx.restore()
      }
      ctx.fillStyle=light?'#141b21':'#edece6'
      if(i===22||i===23){
        ctx.fillStyle=i===22?'#bd873c':'#191717'
        ctx.fillRect(0,0,2048,128)
        ctx.fillStyle=i===22?'#fff6d7':'#d09c4d'
      }
      if(flag)for(const x of [0,1792])for(let k=0;k<16;k++){
        const row=k%4
        ctx.fillRect(x+(Math.floor(k/4)*2+row%2)*32,row*32,32,32)
      }
      ctx.textAlign='center'
      ctx.font=i===20?'900 75px Arial':i===3?'italic 100px Arial Black, sans-serif':'italic 900 96px Arial'
      if(i===20){
        // The white roundel at the end of each blue banner.
        ctx.save()
        ctx.translate(1831,64)
        ctx.scale(3.83,1)
        ctx.strokeStyle=ctx.fillStyle
        ctx.lineWidth=3
        ctx.beginPath()
        ctx.arc(0,0,45,0,2*Math.PI)
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(-3,-1,25,21,.13,0,2*Math.PI)
        ctx.ellipse(19,-7,14,16,0,0,2*Math.PI)
        ctx.fill()
        for(const x of [-23,-9,6,15])ctx.fillRect(x,11,6,15)
        ctx.lineWidth=5
        ctx.beginPath()
        ctx.moveTo(27,-5)
        ctx.quadraticCurveTo(39,24,22,23)
        ctx.stroke()
        ctx.restore()
      }
      if(i===22||i===23){
        ctx.translate(0,23)
        ctx.scale(1,.63)
      }
      ctx.translate(i===20?885:crest?1136:1024,i===20?92:99)
      ctx.scale((i>=22?1190:i===20?1480:i===3?1090:board?1690:flag?1280:crest?1370:1720)/ctx.measureText(text).width,1)
      if(i===21){
        ctx.strokeStyle='#dce2ea'
        ctx.lineWidth=4.36
        ctx.strokeText(text,0,0)
      }else ctx.fillText(text,0,0)
      ctx.restore()
    }
  })
  return new T.MeshStandardMaterial({map,side:T.DoubleSide})
}
// All event lettering samples the same atlas, including the junction
// banners placed by the landmark builder.
class RaceSigns extends Batch {
  sign(id,a,b,c,d,u=0,span=1,tint=ivory){
    this.quad(a,b,c,d,tint,.996*span,.976/labels.length,.002+.996*u,1-(id+.99)/labels.length)
  }
}
// St Ninian's temporary crossing spans the start of the descent. The deck
// crowns at midspan. Both stairways descend towards the crossroads.
function bridge({trim,print},s){
  const [x,y,z]=point(s),a=heading(s),c=Math.cos(a),sn=Math.sin(a)
  const p=(d,h,t=0)=>[x+d*c+t*sn,y+h,z+d*sn-t*c]
  const box=(d,h,t,w,b,l,tint=steel)=>trim.box(p(d,h,t),w,b,l,a,tint)
  const end=7.94,deck=5.41
  const span=(d,h,t)=>p(d,deck+.49*(1-(d/end)**2)+h,t)
  for(let i=0;i<16;i++){
    const u=(i/8-1)*end,v=u+end/8
    const here=(h,t)=>span(u,h,t),next=(h,t)=>span(v,h,t)
    for(const h of [-.39,0])trim.quad(here(h,-1),next(h,-1),next(h,1),here(h,1),grey)
    for(const t of [-1,1]){
      trim.quad(here(-.39,t),next(-.39,t),next(0,t),here(0,t),steel)
      trim.quad(here(0,t),next(0,t),next(1.24,t),here(1.24,t),graphite)
      trim.line(here(1.24,t),next(1.24,t),.044,steel)
    }
    // Keep the painted board on the same curve as the girder.
    print.sign(0,here(-.21,-1.02),next(-.21,-1.02),next(1.18,-1.02),here(1.18,-1.02),i/16,1/16)
    if(i%2===1)for(const t of [-1,1]){
      trim.line(here(-.31,t*.94),here(1.87,t*.94),.053,grey)
      trim.line(here(1.87,t*.94),here(1.87,0),.032,grey)
    }
  }
  const steps=14,tread=.276,run=steps*tread,landing=1.42
  const length=1+2*run+landing
  for(const side of [-1,1]){
    const d=side*(end+.89)
    const at=(u,h,t)=>p(d+u,h,-t)
    const foot=point(s-length,d,ground(s-length,d))[1]-y+.086
    const rise=(deck-foot)/2
    const mid=1+run+landing*.5
    for(const [t,h,l] of [[0,deck,2],[mid,foot+rise,landing]]){
      box(d,h-.25,-t,1.78,.25,l)
      for(const i of [-1,1])for(const j of [-1,1]){
        const v=t+j*(l*.5-.09),u=i*.79
        box(d+u,-.39,-v,.136,h+.39,.136,grey)
        trim.line(at(u,h-.26,v),at(-u,.21,v),.056,grey)
        trim.line(at(u,h,v),at(u,h+1.13,v),.046,grey)
      }
    }
    for(const h of [.54,1.13])trim.line(at(.82,deck+h,-1),at(-.82,deck+h,-1),.034,grey)
    for(const i of [-1,1]){
      const u=i*.82
      for(const h of [.54,1.13]){
        if(i===side)trim.line(at(u,deck+h,-1),at(u,deck+h,1),.034,grey)
        trim.line(at(u,foot+rise+h,mid-landing*.5),at(u,foot+rise+h,mid+landing*.5),.036,grey)
      }
    }
    box(d,foot-.34,-length-.43,1.87,.34,.86,grey)
    for(let j=0;j<2;j++){
      const t=1+j*(run+landing),h=deck-j*rise
      for(let i=0;i<steps;i++){
        const top=h-rise*(i+1)/steps
        box(d,top-.072,-t-(i+.5)*tread,1.7,.072,.29)
      }
      for(const u of [-.82,.82]){
        const rail=(i,b)=>at(u,h-i*rise/steps+b,t+i*tread)
        for(const b of [-.173,.54,1.13])trim.line(rail(0,b),rail(steps,b),b<0?.104:.037,grey)
        for(let i=0;i<=steps;i++)trim.line(rail(i,-.2),rail(i,1.13),i%7?.015:.041,steel)
      }
    }
  }
}

function braddanChurchyard({trim,ashlar},heights){
  const rand=rng(2881)
  const granite=color(0xd0d3d7).multiplyScalar(2.6)
  const footing=(s,x)=>{
    const [u,y,v]=bankPoint(heights,s,x)
    return h=>[u,y+h,v]
  }
  // The first rows climb away from the parking area behind the
  // stand. The older stones have settled to different depths.
  for(let row=0;row<12;row++)for(let j=0;j<13;j++){
    const s=2862.87+row*2.41+rand()*.47
    const x=-18.26-j*2.43-.42*rand()
    if(x>Math.min(-17,-28+(s-2863)*1.16)||rand()<.163)continue
    const p=footing(s,x),a=.22+.39*rand(),h=.56+.94*rand()
    const col=steel.clone().multiplyScalar(.19+1.11*rand())
    if(rand()<.13){
      trim.box(p(-.31),.2,h+.88,.17,a,col,graphite)
      trim.box(p(h+.13),.77,.16,.18,a,col)
    }else{
      const w=.429+rand()*.41
      trim.box(p(-.38),w,h+.38,.15,a,col,graphite)
      trim.box(p(h-.091),w*.79,.192,.153,a,col)
    }
  }
  const a=heading(2854)
  for(const s of [2853.1,2855.64]){
    const p=footing(s,-7.16)
    ashlar.box(p(-.3),.81,2.48,.83,a,granite)
    trim.box(p(2.11),.96,.16,.98,a,steel)
    trim.box(p(2.27),.69,.14,.69,a,grey)
  }
  const hut=footing(2849,-10.4)
  trim.box(hut(-.43),1.48,2.52,2.84,a,color(0x294d46),graphite)
  trim.box(hut(2.09),1.72,.18,3.1,a,grey)
  // The war memorial on the corner of Saddle Road.
  const p=footing(2947.8,-13.4),turn=heading(2948)+.84
  for(const [h,w,b] of [[-.28,2.76,.53],[.25,2.15,.2],[.45,1.63,.31],[.76,1.04,1.32],[2.08,1.27,.2]])
    ashlar.box(p(h),w,b,w,turn,granite)
  trim.box(p(2.28),.29,2.67,.29,turn,steel)
  trim.box(p(3.95),.28,.28,1.66,turn,steel)
}

// Tiered temporary seating faces the outside of the right-hander.
// Each bay is straight, with an aisle where the road changes direction.
function braddanStand(section,{trim},heights,s,n){
  const length=n*.56,back=5,rand=rng(3182+s)
  const [x,y,z]=point(s,-width(s)-2.53)
  const a=heading(s),sn=Math.sin(a),c=Math.cos(a)
  const p=(t,d,h)=>[x+t*sn-c*d,y+h,z-t*c-sn*d]
  const rail=(a,b,r=.031)=>trim.line(a,b,r,steel)
  const seats=seatedRows(section,.458)
  const deck=color(0x43403b)
  for(let j=0;j<=back;j++){
    const d=.76*j,h=.712+.417*j
    trim.box(p(0,d,h-.136),.783,.136,length,a,deck)
    trim.box(p(0,d+.323,h),.079,.431,length,a,grey)
    trim.box(p(0,d+.143,h+.381),.42,.073,length,a,navy)
    for(let i=0;i<n;i++){
      if(rand()<.071)continue
      const t=.56*(i+.5)-length*.5
      seats.sit(p(t,d+.117,h+.458),a,s+t,rand)
    }
  }
  const bays=Math.ceil(length/2.46)
  for(let i=0;i<=bays;i++){
    const t=length*(i/bays-.5),start=t-length/bays
    for(const [d,h] of [[-.45,1.86],[4.27,4.02]]){
      const foot=p(t,d,0)
      const [u,v]=roadCoordinates(s,foot[0],foot[2])
      foot[1]=landPoint(heights,u,v)[1]-.24
      rail(foot,p(t,d,h),.043)
      if(i){
        for(const y of [h-.47,h])rail(p(start,d,y),p(t,d,y))
        rail(p(start,d,.068),p(t,d,h-1.21))
      }
    }
    rail(p(t,-.45,.45),p(t,4.27,2.63),.06)
    if(!i||i===bays)for(const h of [1.39,1.86])rail(p(t,-.45,h),p(t,4.27,h+2.16))
  }
  seats.finish()
}

function pits(section,batch,from,to){
  const {trim,print,asphalt,window}=batch
  const fenceStart=60640,fenceEnd=168
  const random=rng(7568+from)
  // Isolate the seats from the long pit wall so the rows can leave
  // the view together.
  const seats=seatedRows(section,.418),fans=rng(4168+from)
  for(let s=from;s<to;s+=2){
    if(s>=240&&s<fenceStart)continue
    const p=(t,d,y)=>point(s+t,-width(s+t)-d,y)
    const inner=u=>s>=fenceStart?9:Math.max(0,Math.min(12,(245-s-u)*.14))
    asphalt.quad(p(0,.013,.002),p(0,inner(0)+.1,.002),p(2,inner(2)+.1,.002),p(2,.013,.002),ivory,3,.59,0,s/3.4)
    if(s<fenceEnd||s>=fenceStart){
      // Four fence bays share a board. Carry the backing all the way
      // to the ground even where the inflatable pads end before it.
      trim.line(p(0,.57,0),p(0,.57,2.77),.042,steel)
      if(s+2===fenceEnd)trim.line(p(2,.57,0),p(2,.57,2.77),.042,steel)
      trim.quad(p(0,.2,0),p(2,.2,0),p(2,.2,1.18),p(0,.2,1.18),graphite)
      trim.quad(p(0,.2,1.18),p(2,.2,1.18),p(2,.65,1.18),p(0,.65,1.18),steel)
      if(s===fenceStart||s+2===fenceEnd){
        const t=s===fenceStart?0:2
        trim.quad(p(t,.2,0),p(t,.65,0),p(t,.65,1.18),p(t,.2,1.18),graphite)
      }
      for(const y of [1.28,2.77])trim.line(p(0,.57,y),p(2,.57,y),.032,steel)
      for(let j=0;j<9;j++){
        const y=1.21+j*.178
        trim.line(p(0,.57,y),p(2,.57,y),.009,ironWire,.009,3)
        trim.line(p(j*.22,.57,1.19),p(j*.22,.57,2.77),.009,ironWire,.009,3)
      }
      print.sign(pitBoards[Math.floor(s/8)%pitBoards.length],
        p(0,.17,.15),p(2,.17,.15),p(2,.17,1.12),p(0,.17,1.12),s%8/8,.25)
    }
    if(s>=16&&s<134){
      // Split the long rows into 16-bit batches at the aisles.
      if(s%20===0)seats.finish()
      const a=heading(s)
      const box=(d,h,w,r,l,c)=>trim.box(p(1,d,h),w,r,l,a,c)
      box(25,0,11.5,3.3,2.04,grey)
      box(24.8,9.65,13.66,.42,2.12,steel)
      box(18.33,9.21,.49,.78,2.1,red)
      box(18.29,3.07,.33,.5,2.06,cream)
      box(13.67,0,.34,1.22,2.14,graphite)
      box(13.78,2.97,3.28,.235,2.1,ivory)
      trim.line(p(0,13.67,.82),p(0,13.67,3.02),.058,steel)
      for(let i=0;i<=10;i++){
        const seat=3.86+i*.418,d=19.1+i*.916
        box(d,3.28,.97,seat-3.28,2.03,grey)
        if(s%20===0||s>74&&s<90)continue
        for(let j=0;j<4;j++){
          if(fans()<.067)continue
          const t=.25+.5*j+.06*(fans()-.5)
          seats.sit(p(t,d-.261+.066*fans(),seat),a,s+t,fans)
        }
      }
      if(s%8===0){
        box(29.14,3.26,.21,6.57,.22,graphite)
        trim.line(p(1,29.14,6.76),p(1,19.14,9.59),.116,steel)
      }
    }
  }
  seats.finish()
  if(from===0){
    const s=78,a=heading(s)
    const box=(x,h,w,height,d,c)=>trim.box(point(s,x,h),w,height,d,a,c)
    for(let floor=0;floor<5;floor++){
      const y=floor*3.03
      box(-18.57,y,8.1,2.66,10.16,glass)
      box(-18.57,y+2.57,8.92,.54,10.97,ivory)
      for(let i=0;i<6;i++){
        trim.box(point(s+2*i-5,-14.4,y),.17,2.71,.11,a,steel)
        trim.box(point(s-5.16,-22.42+1.54*i,y),.12,2.71,.18,a,steel)
      }
      window.quad(point(s-5.21,-22.6,y+.4),point(s-5.21,-14.48,y+.4),
        point(s-5.21,-14.48,y+2.53),point(s-5.21,-22.6,y+2.53),glass)
    }
    box(-18.57,15.27,9.1,.24,11.15,graphite)
    const p=(t,x,h)=>point(s+t,x,h)
    for(let j=0;j<22;j++){
      const y=15+1.27*j,r=.64-.019*j
      for(const side of [-1,1]){
        trim.line(p(side*r,-19,y),p(side*(r-.019),-19,y+1.27),.069,grey)
        trim.line(p(side*r,-19,y),p(-side*(r-.019),-19,y+1.27),.038,steel)
      }
    }
    print.sign(2,p(-5.3,-22.58,12.36),p(-5.3,-14.31,12.36),p(-5.3,-14.31,13.61),p(-5.3,-22.58,13.61))
    for(let j=0;j<16;j++){
      const u=6+3*j
      trim.box(point(u,8,0),1.76,4.43,3.1,heading(u),graphite)
      for(let i=0;i<7;i++)trim.box(point(u,7.094,.413+i*.558),.09,.046,3.03,heading(u),steel)
      trim.box(point(u+1.46,7.05,0),.122,4.51,.088,heading(u),steel)
      for(let k=0;k<7;k++){
        const y=.53+.558*k
        trim.box(point(u+.965,7.05,y),.043,.31,.641,heading(u),cream)
        for(let l=0;l<7;l++){
          const off=u+.416-l*.24
          trim.box(point(off,7.04,y),.064,.32,.218,heading(u),random()>.64?grey:navy)
          if(random()>.3)trim.box(point(off,6.99,y+.034),.034,.23,.061,heading(u),ivory)
        }
      }
      if(j%4===0)print.sign([14,12,0,17][j/4],point(u+10.5,6.98,4.4),point(u-1.41,6.98,4.4),point(u-1.41,6.98,5.31),point(u+10.5,6.98,5.31))
    }
  }
}
const grey=color(0x62676d),ironWire=color(0x696d73)

function displayCar({trim,window},heights,s,x,angle,paint,estate){
  const a=heading(s)+angle,c=Math.cos(a),sn=Math.sin(a)
  const [px,,pz]=point(s,x)
  const van=estate==='van'
  const length=van?1.18:estate?1.07:.96
  const contact=(u,v)=>{
    const [t,d]=roadCoordinates(s,px+c*u*length+sn*v,pz+sn*u*length-c*v)
    return (mountain(t)||t>24216&&t<24370?bankPoint:landPoint)(heights,t,d)[1]+(t>=33234&&t<33250&&d>0?.018:0)
  }
  // Fit the chassis to all four contact patches. Leave the individual
  // wheel centres on the ground when a drive slopes in two directions.
  const halfTrack=.804
  const tyres=[-1.266,1.284].map(u=>({u,left:contact(u,-halfTrack),right:contact(u,halfTrack)}))
  const [rear,front]=tyres
  const slope=(front.right+rear.right-front.left-rear.left)/(4*halfTrack)
  const rearY=(rear.left+rear.right)/2,frontY=(front.left+front.right)/2
  const groundY=(u,v)=>rearY+(frontY-rearY)*(u-rear.u)/(front.u-rear.u)+slope*v
  const p=(u,h,v)=>[px+c*u*length+sn*v,groundY(u,v)+h,pz+sn*u*length-c*v]
  const tyre=color(0x141619),rim=color(0xbcc1c5),pane=color(0x58778c)
  const body=color(paint),low=body.clone().multiplyScalar(.43),light=body.clone().multiplyScalar(1.22)
  const box=(u,h,v,d,b,w,tint)=>trim.box(p(u,h,v),d*length,b,w,a,tint)
  const top=van?2.13:estate?1.55:1.41,back=van?-2.02:estate?-1.57:-1.08

  // Roll the shoulders from the two bumpers into the wings. The lower
  // edge follows the arch and turns inwards to form the wheel well.
  const belt=u=>.926-.036*u-.23*Math.max(0,u-1.36)**2
  const outline=[[-2.12,.68],[-2.06,.807],[-1.92,.892]]
  for(const {u} of tyres){
    const r=.377/length
    outline.push([u-r-.045,.902])
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/10
      outline.push([u-r*Math.cos(a),.93,.315+.377*Math.sin(a)])
    }
    outline.push([u+r+.045,.902])
    if(u<0)outline.push([-.38,.908],[.61,.915])
  }
  outline.push([1.84,.883],[2,.817],[2.094,.684],[2.12,.51])
  box(0,.164,0,3.98,.565,1.16,tyre)
  for(const side of [-1,1]){
    let prev,previousBase
    for(const [u,w,arch] of outline){
      const y=arch??.179,h=belt(u)
      const at=(z,d)=>p(u,z,d*side)
      const row=[at(y,.58),at(y,w-.025),at(y+.047,w),at(y+(h-y)*.44,w-.009),
        at(h-.091,w+.013),at(h,w*.937),at(h+.026,w*.77),at(h+.048,0)]
      // Shared vertices carry the highlight continuously around each wing.
      const base=trim.vertices.length/3
      for(let i=1;i<=7;i++){
        trim.vertex(row[i],i<=2&&!arch?low:i>=5?light:body,u,i)
        if(prev&&i>1){
          const j=base+i-1
          const k=previousBase+i-1
          trim.index.push(k-1,j-1,j,k-1,j,k)
        }
      }
      if(prev)trim.quad(prev[0],row[0],row[1],prev[1],tyre)
      if(!prev||u===2.12){
        const mid=[0,y,y+.047,y+(h-y)*.44,h-.091,h,h+.026].map(z=>at(z,0))
        for(let i=1;i<6;i++)trim.quad(row[i],mid[i],mid[i+1],row[i+1],i===1?low:body)
        trim.quad(row[6],mid[6],row[7],row[7],light)
      }
      previousBase=base
      prev=row
    }
    for(const {u,left,right} of tyres){
      const offset=(side<0?left:right)-groundY(u,halfTrack*side)
      const wheel=(a,r,d)=>p(u+r*Math.cos(a)/length,.315+offset+r*Math.sin(a),side*d)
      // Reuse the vertices around each ring for smooth tyre shoulders.
      const spokes=estate?6:5,n=spokes*4
      const ring=(r,d,tint,join=true)=>{
        const base=trim.vertices.length/3
        for(let i=0;i<n;i++){
          trim.vertex(wheel(i*2*Math.PI/n,r,d),tint,i/n,d)
          if(join){
            const j=base+i,k=base+(i+1)%n
            trim.index.push(j-n,k-n,k,j-n,k,j)
          }
        }
      }
      ring(.323,.691,tyre,false)
      ring(.323,.881,tyre)
      ring(.289,.913,graphite)
      ring(.214,.916,tyre)
      ring(.216,.922,rim,false)
      ring(.19,.927,rim)
      ring(.19,.89,graphite)
      ring(.004,.89,tyre)
      for(let j=0;j<spokes;j++){
        const a=j*2*Math.PI/spokes+.17*s
        trim.quad(wheel(a-.45,.027,.93),wheel(a-.108,.2,.924),
          wheel(a+.117,.2,.924),wheel(a+.45,.027,.93),rim)
      }
      trim.line(wheel(0,0,.905),wheel(0,0,.942),.052,rim,.04,8)
    }
  }
  // The windscreen bows forwards, with a shallower arc at the roof.
  // Share normals across each pane so the sky reflection stays continuous.
  const glazing=(pairs,du,dv)=>{
    // Negative U selects the curved glass in the shared window material.
    const shade=color(0x23303d)
    for(const surface of [trim,window]){
      const film=surface===window
      for(let i=0;i<pairs.length;i++){
        const base=surface.vertices.length/3
        if(i)surface.index.push(base-2,base,base+1,base-2,base+1,base-1)
        const [a,b]=pairs[i]
        for(const v of [a,b]){
          const [x,y,z]=v
          const pt=film?[x+c*du+sn*dv,y+.008,z+sn*du-c*dv]:v
          surface.vertex(pt,film?pane:v===a?tyre:shade,-1-i/(pairs.length-1),y-a[1])
        }
      }
    }
  }
  const nose=van?.38:.197
  const roof=(u,t)=>p(u,top+.064*(1-t*t),t*(van?.754:.677))
  const screen=(front,t)=>{
    const u=front?1.013:-1.845,arc=1-t*t
    return [p(u+(front?.143:-.067)*arc,belt(u)-.013+.049*arc,t*.836),
      roof((front?nose:back)+(front?.082:-.041)*arc,t)]
  }
  const frontGlass=[],rearGlass=[]
  for(let i=0;i<=8;i++){
    const t=i/4-1
    frontGlass.push(screen(true,t))
    rearGlass.push(screen(false,t))
    if(i)trim.quad(frontGlass[i-1][1],frontGlass[i][1],rearGlass[i][1],rearGlass[i-1][1],light)
  }
  glazing(frontGlass,.016,0)
  if(!van)glazing(rearGlass,-.016,0)
  for(const side of [-1,1]){
    const [a,b]=screen(true,side),[c,d]=screen(false,side)
    const rear=van?p(-.12,.94,.845*side):c,end=van?roof(-.13,side):d
    const sill=p(-.342,.931,.852*side),post=roof(-.41,side)
    glazing(van?[[rear,end],[a,b]]:[[rear,end],[sill,post],[a,b]],0,.015*side)
    if(!van){
      trim.line(sill,post,.055,graphite,.062,5)
      trim.line(rear,sill,.015,rim,.015,4)
      trim.line(sill,a,.015,rim,.015,4)
      trim.line(p(-.84,.218,.917*side),p(.829,.218,.913*side),.037,low,.047,5)
      trim.line(p(-.342,.205,.902*side),p(-.342,.836,.927*side),.007,low,.007,4)
    }
    trim.line(a,b,.046,body,.062)
    trim.line(rear,end,estate?.087:.121,body,.066)
    trim.line(end,b,.052,body,.042)
    if(estate&&!van)trim.line(p(back+.15,top+.046,.562*side),p(.05,top+.046,.562*side),.031,graphite,.023)
    if(!van){
      trim.line(p(.62,.94,.832*side),p(.597,.993,.993*side),.039,graphite)
      box(.582,.967,side*.99,.143,.087,.213,body)
      box(.515,.968,side*.99,.014,.073,.191,rim)
    }
    for(const u of [-.988,-.187])box(u,.747,side*.937,.161,.031,.029,rim)
    // Wrap the lenses around the corner of the wing.
    const at=(u,h,v)=>p(u,h,side*v)
    const lamp=[
      [at(2.142,.523,.399),at(2.141,.648,.401)],
      [at(2.139,.518,.519),at(2.136,.656,.531)],
      [at(2.111,.539,.704),at(2.095,.674,.711)],
      [at(2.017,.597,.837),at(1.995,.709,.842)],
      [at(1.896,.665,.893),at(1.82,.751,.897)]
    ]
    for(let i=1;i<lamp.length;i++){
      const [a,b]=lamp[i-1],[c,d]=lamp[i]
      trim.quad(a,c,d,b,i===2?ivory:rim,1,1,0,0,steel)
      trim.line(b,d,.014,ivory,.013,4)
      trim.line(a,c,.011,graphite,.011,4)
    }
    trim.quad(at(2.138,.247,.475),at(2.091,.289,.758),at(2.097,.413,.748),at(2.138,.386,.498),graphite)
    trim.line(at(2.117,.319,.618),at(2.131,.319,.621),.044,rim,.036,8)
    if(!van){
      trim.quad(at(-2.133,.712,.423),at(-2.117,.734,.717),at(-2.119,.863,.712),at(-2.133,.817,.431),red)
      trim.quad(at(-2.117,.734,.717),at(-2.042,.757,.857),at(-2.04,.894,.853),at(-2.119,.863,.712),red)
      trim.quad(at(-2.042,.757,.857),at(-1.775,.823,.926),at(-1.753,.93,.921),at(-2.04,.894,.853),red)
      trim.line(at(-2.135,.794,.47),at(-2.129,.827,.685),.014,ivory,.011,4)
    }
  }
  if(van){
    box(-1.09,.89,0,1.99,1.189,1.63,body)
    for(const side of [-1,1]){
      const p0=u=>p(u,2,side*.816)
      trim.quad(p0(-2.088),p0(-.091),roof(-.13,side),roof(back,side),light)
    }
    trim.quad(p(-2.088,2,-.816),p(-2.088,2,.816),roof(back,1),roof(back,-1),body)
    box(-2.094,.84,0,.051,1.23,.019,low)
    box(-2.102,1.08,.13,.048,.063,.147,graphite)
    for(const side of [-1,1]){
      box(-2.093,.71,side*.784,.043,.61,.082,red)
      box(-1.09,1.09,side*.816,1.67,.756,.009,light)
      box(-.128,.947,side*.829,.047,1.05,.059,body)
      box(-1.19,.985,side*.842,1.74,.042,.054,low)
      box(-.91,.32,side*.929,2.27,.139,.026,graphite)
      box(-.21,.43,side*.931,.012,.47,.016,low)
      trim.line(p(.684,.953,.911*side),p(.677,1.19,1.044*side),.029,graphite)
      box(.677,1.129,1.055*side,.106,.254,.149,graphite)
    }
  }
  box(2.108,.213,0,.069,.144,.91,tyre)
  box(2.12,.408,0,.049,.21,.813,graphite)
  for(let j=0;j<4;j++)box(2.148,.429+.053*j,0,.012,.012,.78,rim)
  box(2.16,.394,0,.024,.111,.513,ivory)
  box(-2.123,.243,0,.056,.156,1.342,low)
  box(-2.127,.496,0,.033,.244,.661,low)
  box(-2.149,.548,0,.025,.119,.505,color(0xf8c34e))
}

// Race-week camping at Pennybridge and the motorhome outside Lambfell.
function campsite(trim,heights,from,to){
  const pitches=[[16489,-9.36,-48],[24227,13.5,76],[24250,13.8,14],[24268,15.3,95],[24275,31.2,-11],
    [24288,26.2,77],[24296,34.8,86],[24352,28.2,68],[24364,33.4,74],
    [35732,-27.6,18],[35743,-24.35,-9],[35760,-42.9,81],[35767,-34.61,36]]
  const tyre=color(0x191b21),chrome=color(0xbdbdb6),pane=color(0x2b404b)
  for(const [s,x,l,tint] of [[24219,-12.5,3.6,ivory],[24256,-13.9,2.46,color(0xc1c3c6)]]){
    if(s<from||s>=to)continue
    const [cx,y,cz]=bankPoint(heights,s,x),a=heading(s),c=Math.cos(a),sn=Math.sin(a)
    const p=(u,t,h)=>[cx+u*c+t*sn,y+h,cz+u*sn-t*c]
    const roof=(u,t)=>p(u,t,2.93-Math.abs(u)*.377)
    for(const side of [-1,1]){
      const e=2.12*side
      trim.quad(roof(0,-l),roof(e,-l),roof(e,l),roof(0,l),tint)
      trim.quad(roof(e,-l),p(e,-l,1.96),p(e,l,1.96),roof(e,l),tint)
      for(const t of [-l,0,l])trim.line(p(e,t,-.48),roof(e,t),.038,chrome)
      const t=l*side
      trim.quad(roof(-2.12,t),roof(0,t),roof(2.12,t),roof(2.12,t),tint)
      trim.quad(roof(-2.12,t),p(-2.12,t,-.36),p(2.12,t,-.36),roof(2.12,t),tint)
      const face=t+.03*side
      trim.quad(p(-1.43,face,.74),p(1.43,face,.74),p(1.43,face,1.69),p(-1.43,face,1.69),pane)
    }
    trim.quad(p(-2.12,-l,2.12),p(-2.12,l,2.12),p(-2.12,l,-.31),p(-2.12,-l,-.31),tint)
  }
  const post=(s,h)=>point(s,-width(s)-4.82,ground(s,-width(s)-4.82)+h)
  for(let s=24219;s<=24369;s+=3){
    if(s<from||s>=to)continue
    trim.box(post(s,-.18),.11,1.09,.11,heading(s),chrome,steel)
    if(s<24369)for(const h of [.47,.81])trim.line(post(s,h),post(s+3,h),.013,steel,.013,4)
  }
  for(const [s,x,turn] of pitches){
    if(s<from||s>=to)continue
    const a=heading(s)+turn*Math.PI/180,c=Math.cos(a),sn=Math.sin(a)
    const [px,,pz]=point(s,-x),first=trim.vertices.length
    const p=(u,h,t)=>[px+c*u+sn*t,h,pz+sn*u-c*t]
    const box=(u,h,t,w,r,l,tint,base=tint)=>trim.box(p(u,h,t),w,r,l,a,tint,base)
    const panel=s%2?ivory:cream
    const stripe=s%3?s%5?navy:steel:red
    const camper=s%4!==0,end=camper?1.39:2.87
    const stations=camper?[-1.63,2.08]:[-.441,.441],half=1.09
    const centre=(end-2.87)/2,length=2.87+end
    box(0,.218,0,1.76,.37,5.8,graphite)
    box(0,.48,centre,2.29,2.1,length,panel,chrome)
    box(0,2.58,centre,2.12,.107,length-.13,panel)
    box(0,2.32,-2.883,1.22,.086,.048,red)
    box(.24,2.685,-.64,.67,.124,.85,chrome)
    if(s===16489){
      const band=color(0x713135)
      for(const sign of [-1,1])for(const rise of [0,.184]){
        const line=t=>p(1.186*sign,.94+rise+.174*Math.sin(2.3*t+.4)-.153*t,t)
        for(let j=0;j<18;j++){
          const t=-2.74+.21*j
          trim.line(line(t),line(t+.21),rise?.027:.064,band,rise?.027:.064,4)
        }
      }
    }else box(0,1.02,centre,2.31,.083,length,stripe)
    box(0,1.44,-2.886,1.85,.76,.06,glass,graphite)
    box(0,.69,-2.904,.51,.128,.04,color(0xf3b940))
    for(const side of [-1,1]){
      box(side*.98,.53,-2.897,.24,.27,.06,red)
      const door=p(side*1.153,.49,-.57)
      trim.box(door,.057,1.91,.806,a,steel)
      box(side*1.19,.53,-.57,.039,1.83,.742,panel)
      box(side*1.22,1.47,-.57,.024,.59,.44,glass)
      box(side*1.22,1.19,-.83,.039,.059,.105,graphite)
      for(const t of [-1.73,.55]){
        box(side*1.151,1.4,t,.051,.87,1.34,graphite)
        box(side*1.181,1.453,t,.036,.755,1.23,pane,tyre)
      }
      trim.line(p(side*1.066,2.58,-2.79),p(side*1.066,2.58,end-.05),.093,panel,.093,8)
      for(const t of stations){
        const x=side*(t>1.5?1.032:1.154)
        const edge=(a,r)=>p(x,.322+r*Math.sin(a),t+r*Math.cos(a))
        for(let i=0;i<10;i++){
          const l=i*Math.PI/10,r=l+Math.PI/10
          trim.quad(edge(l,.331),edge(r,.331),edge(r,.402),edge(l,.402),graphite)
          trim.line(edge(l,.413),edge(r,.413),.027,chrome,.027,5)
        }
      }
    }
    if(camper){
      box(0,.45,2.25,2,.85,1.82,panel,steel)
      box(0,1.3,1.94,1.98,.89,1.15,pane,tyre)
      trim.quad(p(-.99,1.3,2.98),p(.99,1.3,2.98),p(.99,2.19,2.51),p(-.99,2.19,2.51),pane,1,1,0,0,tyre)
      // Round the front of the overcab bunk into the roof.
      const crown=[[1.34,2.19],[2.974,2.19],[3.11,2.32],[3.046,2.48],
        [2.74,2.68],[2.24,2.814],[1.66,2.843],[1.23,2.68]]
      for(let i=1;i<crown.length;i++){
        const [u,h]=crown[i-1],[v,k]=crown[i]
        trim.quad(p(-1.113,h,u),p(1.113,h,u),p(1.113,k,v),p(-1.113,k,v),panel)
        for(const d of [-1.11,1.11]){
          const centre=p(d,2.431,1.334)
          trim.quad(p(d,h,u),p(d,k,v),centre,centre,panel)
          trim.line(p(d,h,u),p(d,k,v),.034,chrome,.034,5)
        }
      }
      box(0,.68,3.16,1.32,.46,.064,graphite)
      for(let i=0;i<4;i++)box(0,.736+i*.104,3.206,1.23,.027,.026,steel)
      box(0,.514,3.161,1.91,.146,.116,graphite)
      box(0,.541,3.223,.547,.124,.039,ivory)
      for(const side of [-1,1]){
        box(side*.8,1,3.17,.35,.173,.079,ivory)
        box(side*1.093,1.47,2.19,.24,.28,.14,graphite)
        for(const t of [1.4,2.38])box(side*1.003,1.29,t,.045,.876,.052,panel)
        box(side*1.002,1.11,1.61,.039,.065,.176,ironWire)
        box(side,1.28,1.88,.058,.072,.98,graphite)
        const sill=p(side*.99,1.3,2.98),top=p(side*.99,2.19,2.51)
        trim.quad(sill,top,p(side*.99,1.3,2.51),sill,glass)
        trim.line(sill,top,.048,panel)
      }
    }else box(0,1.26,end+.024,1.94,1.02,.063,glass,tyre)

    // A rigid body rests on the mean plane of the contact patches.
    // Keep each axle end on the actual triangulated field beneath it.
    const rows=stations.map(t=>[-half,half].map(u=>{
      const [east,,south]=p(u,0,t)
      return bankPoint(heights,...roadCoordinates(s,east,south))[1]
    }))
    const [[rl,rr],[fl,fr]]=rows
    const pitch=(fl+fr-rl-rr)/(2*(stations[1]-stations[0]))
    const roll=(rr+fr-rl-fl)/(4*half)
    const height=(rl+rr)/2-stations[0]*pitch
    const up=new T.Vector3(-c*roll-sn*pitch,1,c*pitch-sn*roll).normalize()
    const tilt=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),up)
    const v=new T.Vector3(),vertices=trim.vertices
    for(let j=first;j<vertices.length;j+=3){
      v.set(vertices[j]-px,vertices[j+1],vertices[j+2]-pz).applyQuaternion(tilt)
      v.set(v.x+px,v.y+height,v.z+pz).toArray(vertices,j)
    }
    for(const [j,t] of stations.entries())for(const side of [-1,1]){
      const y=rows[j][side>0?1:0]
      const axle=u=>p(side*(half+u),y+.315,t)
      trim.line(axle(-.25),axle(.05),.326,tyre,.326,12)
      trim.line(axle(.05),axle(.071),.326,tyre,.192,12)
      trim.line(axle(.071),axle(.083),.193,chrome,.085,12)
      trim.line(axle(.083),axle(.097),.086,graphite,.001,12)
    }
  }
}

function flags(trim,section,from,to,heights){
  const graphite=color(0x383b3f)
  for(const [start,side,count,setback,spacing] of [[17,-1,13,5.94],[482,-1,3,4.6],[578,-1,1,15.6],[1111,-1,4,3],
    [22758,1,2,4.7],[23345,-1,2,3.63],[23601,1,1,4.74],
    [24271,-1,2,6.71,11.3],[24337,-1,2,6.66,18.22],[27655,-1,1,5.48],[31988.1,1,1,2.8],[32137,1,1,3.26]]){
    if(start<from||start>=to)continue
    const sails=new Batch()
    for(let i=0;i<count;i++){
      const s=start+i*(spacing??(side<0&&start>900?7.8:4.3)),x=side*(width(s)+setback)
      const p=vec(landPoint(heights,s,x))
      const height=(s>24240&&s<24430?6.8:4.88)+.24*Math.cos(s)-.39*(i%2)
      trim.line(p.clone().setY(p.y-.35).toArray(),p.clone().setY(p.y+height+.144).toArray(),.051,graphite,.038)
      const tint=start===31988.1?graphite:start===24337||start===24271?red:[red,navy,cream][i%3]
      const atUV=(u,v)=>[p.x+1.39*u,p.y+height-1.014*v-.21*u*u,p.z+.876*u]
      // Three lines of chequers by the hoist. Keep the outer panel plain
      // so that the changing light on folds is visible at speed.
      for(let j=0;j<12;j++)for(let k=0;k<8;k++){
        const u=j/12,v=k/8
        const check=j<3&&(j+k)%2
        sails.quad(atUV(u,v),atUV(u+1/12,v),atUV(u+1/12,v+.125),atUV(u,v+.125),
          check?(tint===cream?navy:cream):tint,1/12,.125,u,v)
      }
    }
    section.add('flag',sails.geometry())
  }
}

export function raceDay(){
  const time={value:0}
  function flutter(material){
    material.onBeforeCompile=shader=>{
      shader.uniforms.seconds=time
      shader.vertexShader='uniform float seconds;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float d=uv.y;
        float gust=sin(.8*position.x-.67*position.z-5.2*seconds);
        float ripple=sin(5.*position.x+2.4*position.z+8.*d-19.*seconds);
        // The pennant vertices use signed side indices (+/-2).
        // A rectangular flag uses true UVs, with zero at the hoist.
        if(abs(uv.x)<1.5){
          float fold=sin(9.*uv.x-13.*seconds+.34*position.z+1.4*d);
          float wave=uv.x*(.38*gust+.136*fold+.066*ripple);
          transformed.xz+=vec2(-.52,.85)*wave-vec2(.139,.088)*uv.x*fold*fold;
          transformed.y+=uv.x*(.127*gust+.065*fold);
        }else{
          float angle=.37+.29*gust+.22*d*ripple;
          transformed.xz+=vec2(.404,.281)*sin(angle)*d;
          transformed.y+=.492*(1.-cos(angle))*d;
        }
      `)
    }
    return material
  }
  const cloth=flutter(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}))
  const depth=flutter(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}))
  const print=lettering()
  return {time,flag:cloth,flagDepth:depth,print}
}

// Projected field edges in course metres. The posts on Hailwood’s
// Rise and below Brandywell follow the crest of the cutting.
const sheepFences=[
  [[52576,-19.3],[52578,-13.2],[52622,-15],[52817,-15.7],[52935,-13.5],[52966,-10]],
  [[54411,10.29],[54422,10.4],[54477,8.6],[54527,9.3]],
  [[49864,-13.2],[49915,-14.8],[49996,-12],[50140,-8.2],[50225,-6.7],
    [50394,-7.3],[50544,-7],[50638,-8.1]],
  [[50699,-13.6],[50751,-15.4],[50782,-15],[50861,-13.2],[50915,-12.4],
    [50992,-8.2],[51108,-6.9],[51344,-7.4],[51516,-7.7],[51724,-8.4]],
  [[51737,-8],[51896,-10.2],[52076,-8.4],[52191,-8.6],[52237,-13.8],[52278,-24]],
  [[49864,18.7],[49906,22.3],[49949,24.6],[50074,20.3],[50267,17],[50317,16.2],
    [50412,16.4],[50576,12.2],[50761,10.8],[50793,7.9],[50894,19.1]],
  [[50914,23.4],[51020,15.2],[51087,7.2],[51147,13.7],[51326,12.4],[51416,12.2],
    [51557,13.3],[51653,14],[51684,18.4],[51770,23.9],[51877,22.8],
    [51983,12.9],[52146,16.7],[52264,21.4],[52321,19.9]],
  [[52329,19.9],[52403,28],[52451,18.3],[52525,18],[52604,16.7],[52766,16.3],
    [52860,13.3],[52988,14],[53171,13],[53241,12.8],[53374,14.3],[53449,13.2],
    [53536,14.3],[53610,23.4],[53693,22.4],[53749,20.9],[53770,23.4],
    [53902,17.3],[53968,12],[54071,12.3],[54259,10.1],[54344,17.5]]
]

// The long upland walls sit on the lip of the cuttings. Several turn
// back up the hill on either side of a field gate.
const fieldWalls=[
  [[41906,-11.2],[41965,-53.2],[42019,-70],[42038,-50.3],[42060,-23.8],[42066,-17.6]],
  [[42087,-12.1],[42114,-11.8],[42175,-14.7]],
  [[42200,-16.2],[42328,-15],[42375,-12.7],[42413,-13.6],[42460,-10.9],[42507,-10.5]],
  [[42528,-9.9],[42665,-10.1],[42733,-10],[42793,-8.3],[42823,-9.5]],
  [[52342,-21.8],[52354,-28.9],[52395,-23.7],[52408,-15.4],[52479,-14.4],[52555,-14.1]],
  [[52576,-19.3],[52643,-76]],[[52921,-72],[52935,-13.5]],
  [[52966,-10],[53042,-10.8],[53107,-13.4],[53155,-13.5],[53214,-11.1],[53243,-12],
    [53281,-11.6],[53338,-12.9],[53407,-14.2],[53448,-13],[53503,-13.2],[53563,-10.1],
    [53585,-9.4],[53625,-11.4],[53653,-14.2],[53690,-14.5],[53713,-16.8],
    [53733,-16.8],[53769,-10.8],[53784,-10.9],[53804,-14.3],[53856,-20.5],
    [53878,-21.4],[53905,-11.8],[53988,-19.2],[54029,-18.8],[54066,-14.6],
    [54105,-13.9],[54155,-15],[54228,-14.1],[54257,-12.4],[54307,-11],[54351,-9.9]],
  [[54360,-10.2],[54386,-14],[54433,-19.1],[54479,-23.2],[54503,-22.7],[54529,-17.3],
    [54538,-16],[54655,-13.6],[54695,-12.7],[54745,-7.6],[54793,-42.6],[54825,-64]]
]

// The texture follows the actual length of the field boundary, including
// the steep returns at gates. Retain that distance over streaming joins.
for(const line of fieldWalls){
  line[0].push(0)
  for(let j=1;j<line.length;j++){
    const [s,x,u]=line[j-1],[t,y]=line[j]
    line[j].push(u+Math.hypot(t-s,y-x))
  }
}

function fieldOffset(line,s,axis=1){
  let i=1
  while(line[i][0]<s)i++
  const a=line[i-1],b=line[i]
  return a[axis]+(s-a[0])/(b[0]-a[0])*(b[axis]-a[axis])
}

function stoneField({ashlar,lichen,trim},heights,line,from,to){
  const start=line[0][0],end=line.at(-1)[0]
  if(start>=to||end<=from)return
  const foot=[.55,.633,.67],dark=color(0x4b4841),wire=color(0x716f66)
  function column(s){
    const x=fieldOffset(line,s)
    const [u,y,v]=bankPoint(heights,s,x)
    const slope=(fieldOffset(line,Math.min(end,s+1))-fieldOffset(line,Math.max(start,s-1)))/(s===start||s===end?1:2)
    const a=heading(s)+Math.atan(slope),c=Math.cos(a),sn=Math.sin(a)
    return (d,h)=>[u+d*c,y+h,v+d*sn]
  }
  function profile(s,p){
    const h=.886+.056*Math.sin(s*.54)+.048*Math.sin(s*1.6)
    return [p(-.36,-.32),p(.36,-.32),p(.224,h),p(-.224,h)]
  }
  const first=Math.max(start,from)
  let p=column(first),a=profile(first,p)
  for(let s=first;s<Math.min(end,to);s++){
    const q=column(s+1),b=profile(s+1,q)
    const light=2.08+.34*Math.sin(s*.74)+.24*Math.cos(s*.156)
    const stone=[light,light*1.176,light*1.378]
    const u=fieldOffset(line,s,2)*.48
    const span=fieldOffset(line,s+1,2)*.48-u
    ashlar.quad(a[1],b[1],b[2],a[2],stone,span,.58,u,0,foot)
    ashlar.quad(a[0],b[0],b[3],a[3],stone,span,.58,u,0,foot)
    ashlar.quad(a[2],b[2],b[3],a[3],stone,span,.238,u,.58)
    if(s===start)ashlar.quad(...a,stone,.32,.58,0,0,foot)
    if(s===end-1)ashlar.quad(...b,stone,.32,.58,0,0,foot)
    // Uneven capstones and their dark joints break up the skyline.
    const random=rng(s*13+941)
    const n=Math.round(span*(6.3+1.88*random()))
    let t=0
    for(let j=0;j<n;j++){
      const next=(j+1+(j<n-1?.36*random()-.18:0))/n
      const rise=.092+.158*random(),lean=.036*random(),shade=.68+1.18*random()
      const rock=[shade,shade*.989,shade*.94]
      const at=(f,i,h)=>[0,1,2].map(k=>a[i][k]+(b[i][k]-a[i][k])*f+(k===1?h:0))
      const l=at(t,2,-.097),r=at(next,2,-.097)
      const c=at(t+lean,2,rise),d=at(next-.014,2,rise*(.69+.46*random()))
      const e=at(next-.029,3,rise*.87),f=at(t+.021,3,rise*.93)
      lichen.quad(l,r,d,c,rock,.34,.23,t,.25,dark)
      lichen.quad(c,d,e,f,rock,.34,.38,t,.48)
      lichen.quad(l,c,f,at(t,3,-.065),rock,.23,.34,.15,t)
      lichen.quad(r,d,e,at(next,3,-.065),rock,.23,.34,.15,t)
      t=next
    }
    // Long pieces of split slate project from the battered face. Stagger
    // the courses and bury the edges in the smaller stone behind them.
    for(let row=0;row<5;row++){
      if(random()<.48)continue
      const t=.06+.86*random()
      const reach=.019+.015*random(),hh=.047+.037*random(),r=(.057+.073*random())/span
      const base=.11+row*.167+.067*random()
      const value=.72+.936*random(),hue=[value*.94,value,value*1.075]
      const corner=(f,h,d=reach)=>{
        const height=base+hh*h
        const offset=.324-.117*height+d
        const v=p(offset,height),w=q(offset,height)
        return v.map((a,k)=>a+(w[k]-a)*(t+r*f))
      }
      const l=corner(-1,-.8),r0=corner(.89,-.95),r1=corner(1,.66),l1=corner(-.79,.99)
      lichen.quad(l,r0,r1,l1,hue,.43,.19,t,base,[value*.43,value*.46,value*.48])
      lichen.quad(l1,r1,corner(.81,1,-.02),corner(-.9,1.2,-.02),hue,.43,.09,t,base+.19)
      lichen.quad(l,l1,corner(-1.19,.61,-.02),corner(-1.14,-.64,-.02),hue,.09,.19,t,base,dark)
    }
    if(s%5===0&&span<.78){
      const tip=p(-.34,1.42+.085*Math.cos(s))
      trim.line(p(-.39,-.41),tip,.053,dark,.047,5)
      if(s>=start+5&&fieldOffset(line,s,2)-fieldOffset(line,s-5,2)<5.37)trim.line(column(s-5)(-.34,1.3),p(-.34,1.3),.008,wire,.008,3)
    }
    p=q
    a=b
  }
}

function fenceLine(s,side){
  for(const line of sheepFences){
    if(s<line[0][0]||s>line.at(-1)[0]||side*line[0][1]<0)continue
    return fieldOffset(line,s)
  }
}

// Two leaves between the ends of the drystone enclosures at Keppel.
function fieldGate(trim,heights){
  const timber=color(0x786b54),zinc=color(0x939895)
  function foot(s){
    const [x,y,z]=bankPoint(heights,s,-9.9-(s-54351)/30)
    return h=>[x,y+h,z]
  }
  for(const s of [54351.23,54359.77]){
    const post=foot(s)
    trim.line(post(-.42),post(1.54),.112,timber,.112,5)
    const dir=Math.sign(54355-s)
    const a=foot(s+dir*.16),b=foot(54355.5-dir*.036)
    for(const p of [a,b])trim.line(p(.12),p(1.26),.039,zinc,.039,6)
    for(const h of [.14,.29,.47,.7,.95,1.24])trim.line(a(h),b(h),.023,zinc,.023,5)
    trim.line(a(.16),b(1.23),.022,zinc,.022,5)
  }
}

// Weathered stock fences on the open moor. Anchor each span to the
// same two posts even across a streaming boundary. Leave side roads,
// buildings and existing dry stone enclosures clear.
export function stockFence(trim,from,to,heights){
  const wire=color(0x64625c),foot=color(0x43392d)
  const local=buildings.filter(([s])=>s>=from-40&&s<=to+40)
  for(const side of [-1,1]){
    const walls=boundaries(side).filter(([a,b])=>a<to+6&&b>from-6)
    function post(s){
      let x
      if(side>0&&(s>=15973&&s<16031||s>16139&&s<16453||s>16530&&s<16664)){
        x=width(s)+3.21+.27*Math.sin(.11*s)
      }else if(!mountain(s)||s>49640&&s<49854)return
      else if(s>=49854&&s<54825||side<0&&s>41895&&s<42827){
        x=fenceLine(s,side)
        if(x===undefined)return
      }else{
        if(Math.sin(s*.009+side*1.7)+.57*Math.cos(.022*s)<.14)return
        x=side*(width(s)+4.87+1.34*Math.cos(.043*s+side)+.68*Math.sin(.087*s))
      }
      const d=Math.abs(x)-width(s)
      if(bankReach(s,side)<Math.abs(x)+1||junctionClearance(s,side,d)<4||
        walls.some(([a,b])=>s>a-2&&s<b+2)||
        local.some(([u,y,w,h])=>Math.abs(u-s)<w/2+4&&Math.abs(y-x)<h/2+4))return
      const p=bankPoint(heights,s,x)
      return h=>[p[0]+h*.051*Math.sin(s),p[1]+h,p[2]+h*.043*Math.cos(s*.377)]
    }
    const pitch=3.2
    let prev
    for(let k=Math.ceil(from/pitch)-1;k*pitch<to;k++){
      const s=k*pitch,next=post(s)
      if(next&&s>=from){
        const wood=color(0x948877).multiplyScalar(.71+.33*Math.cos(s*.94))
        const end=next(1.14+.069*Math.sin(.67*s))
        trim.line(next(-.32),end,.071,wood,.058,5)
        trim.line(next(-.32),next(.19),.073,foot,.072,5)
        trim.line(end,[end[0],end[1]+.026,end[2]],.058,wood,.012,5)
        if(prev){
          for(const h of [.28,.57,.84,1.015])trim.line(prev(h),next(h),.006,wire,.006,3)
          if(k%11===0)trim.line(prev(.06),next(.88),.048,wood,.049,5)
        }
      }
      prev=next
    }
  }
}

export function guidePosts(trim,from,to){
  const rubber=color(0x24272a),white=color(0xdeddd6),lens=color(0xb9c3ca)
  for(const side of [-1,1]){
    for(let s=Math.ceil(from);s<to;s++){
      const post=guidePost(s,side)
      if(!post)continue
      const {x,base,height:top}=post
      const [east,y,south]=point(s,x,base)
      const a=heading(s),sn=Math.sin(a),cs=Math.cos(a)
      const p=(u,h,z=0)=>[east+cs*u-sn*z,y+h,south+sn*u+cs*z]
      trim.box(p(0,-.15),.153,.42,.083,a,rubber)
      trim.box(p(0,.27),.148,top-.58,.078,a,white,steel)
      // Fit the reflector into the black surround. Overlapping a dark
      // face makes it flicker in the distance on the approach.
      const panel=(l,r,b,t,c,z=.04)=>trim.quad(p(l,top+b,z),p(r,top+b,z),p(r,top+t,z),p(l,top+t,z),c)
      panel(.075,-.075,-.31,-.03,rubber,-.04)
      panel(-.075,.075,-.31,-.259,rubber)
      panel(-.075,-.045,-.259,-.057,rubber)
      panel(-.045,.045,-.259,-.057,side<0?red:lens)
      panel(.045,.075,-.259,-.057,rubber)
      panel(-.075,.075,-.057,-.03,rubber)
      for(const i of [-1,1]){
        const cap=(u,h)=>p(u*i,top+h,.04*i)
        trim.quad(cap(.075,-.31),p(.075*i,top-.31,-.04*i),p(.075*i,top-.03,-.04*i),cap(.075,-.03),rubber)
        trim.quad(cap(-.075,-.03),cap(.075,-.03),cap(.041,0),cap(-.041,0),rubber)
        trim.quad(cap(.075,-.03),p(.075*i,top-.03,-.04*i),p(.041*i,top,-.04*i),cap(.041,0),rubber)
      }
      trim.quad(p(-.041,top,.04),p(.041,top,.04),p(.041,top,-.04),p(-.041,top,-.04),rubber)
    }
  }
}

export function raceFurniture(section,batch,from,to,heights){
  batch.print=new RaceSigns()
  landmarks(batch,from,to)
  roadSigns(batch,heights,from,to)
  if(from<=15634&&to>15634)displayCar(batch,heights,15634,-6.68,-1.289,0xa82d23)
  if(from<=2881&&2881<to)braddanChurchyard(batch,heights)
  for(const [s,n] of [[2865,21],[2878,22],[2892,20],[2904,17]]){
    if(from<=s&&s<to)braddanStand(section,batch,heights,s,n)
  }
  if(from<16664&&to>15973)stockFence(batch.trim,from,to,heights)
  if(mountain(from)||mountain(to)){
    mountainFeatures(section,batch,from,to,heights)
    for(const line of fieldWalls)stoneField(batch,heights,line,from,to)
    if(from<=54355&&54355<to)fieldGate(batch.trim,heights)
    stockFence(batch.trim,from,to,heights)
    guidePosts(batch.trim,from,to)
    // Beyond the Windy Corner runoff the fence converges on the field wall.
    if(from<=52336&&52336<to)airFence(batch,52336,-1,33,15.04,heights,-.068)
    if(from<=53864&&53864<to)displayCar(batch,heights,53864,-6.42,-1.41,0xe1e3de,1)
    if(from<=54398&&54398<to){
      // The access track climbs behind the closure to a parking area.
      for(const [s,x,a,paint,type] of [
        [54382,26.8,.31,0xdde1dc,'van'],[54378,26,-.41,0x445261,1],
        [54397,27.84,.39,0xd3d1cf],[54404,31.43,-.04,0x1b1e24],
        [54412,34.65,1.86,0xdb6d28,1],[54419,31.88,.39,0xeceeee,'van'],
        [54423.6,32.41,-.47,0x3b434d]
      ])displayCar(batch,heights,s,x,a,paint,type)
    }
    if(from<=50911&&50911<to){
      // Park along Brandywell Road behind the B10 closure.
      for(const [s,x,a,paint,type] of [
        [50905.8,23.3,.06,0xe2e4e4,'van'],[50905.65,29.2,.01,0x344158,1],
        [50905.4,34.8,.045,0xd3d4cb],[50905.14,41.2,3.18,0xf5f5f3,'van'],
        [50905.18,47.46,-.04,0x857b72,1],[50905.01,52.94,.02,0x333d4f],
        [50916.8,26.97,3.07,0x4a4b50],[50916.57,32.66,.07,0xe2e0dc,'van'],
        [50916.4,38.39,.03,0xd7d8d8,1],[50916.1,44.11,.01,0x29384a]
      ])displayCar(batch,heights,s,x,a,paint,type)
    }
  }
  if(to>27521&&from<27580){
    for(const [s,x,angle,paint,estate] of [[27525,-8.6,.39,0x3d4050,1],[27527.8,-8.5,.4,0xd9d9db],
      [27530.6,-8.8,.34,0x384a6c,1],[27533.5,-8.4,.22,0x272731],[27537.2,-8.9,.34,0xf1dfb1],
      [27540,-8.4,.28,0x4472a4],[27543.3,-9.4,2.99,0x9a1424,1],[27546.1,-9.1,.23,0x424449],
      [27555.2,-9.7,.28,0xcd8722],[27558.7,-9.71,.04,0x92202a,1],[27569,-8.1,1.27,0x898891,1]]){
      if(s>=from&&s<to)displayCar(batch,heights,s,x,angle,paint,estate)
    }
  }
  if(from<=27811&&to>27811)displayCar(batch,heights,27811,-8.98,1.731,0xf9f9f5,1)
  if(from<=28264&&to>28264){
    displayCar(batch,heights,28262.4,-8.99,-.87,0xe8e9e3,1)
    displayCar(batch,heights,28258,-8.62,-.42,0x29373c)
  }
  if(from<=31879&&31879<to){
    displayCar(batch,heights,31878.9,9.04,.42,0xe1e3e5,'van')
    displayCar(batch,heights,31876.8,14.57,-.18,0x343250,'van')
  }
  if(from<=31936&&31936<to)displayCar(batch,heights,31936,9.13,3.38,0x34465d)
  if(from<=31963&&31963<to)displayCar(batch,heights,31963,8.93,3.41,0xedbd35,'van')
  if(from<=31993&&31993<to)displayCar(batch,heights,31993,9.39,2.81,0x262b36)
  if(from<=32096&&32096<to)displayCar(batch,heights,32096,9.54,3.38,0xf3f5f6,true)
  if(from<=32134&&32134<to)displayCar(batch,heights,32134,10.91,3.76,0x252329)
  if(from<=32550&&32550<to)displayCar(batch,heights,32550,8.89,3.17,0x173362,true)
  if(from<=32221&&32221<to)displayCar(batch,heights,32221,9.06,3.15,0x232429)
  if(from<=32224&&32224<to)displayCar(batch,heights,32224,10.16,3.27,0xf3f4f6,'van')
  if(from<=36708&&36708<to)displayCar(batch,heights,36708,-9.04,1.03,0xe8e5e1,true)
  if(from<=36190&&36190<to)displayCar(batch,heights,36190,-9.43,.69,0xf3eee8,'van')
  if(from<=36206&&36206<to)displayCar(batch,heights,36206,-9.45,1.49,0x43464b,true)
  if(from<=35309&&35309<to)airFence(batch,35309,1,1,4.38,heights)
  if(from<=34618&&34618<to)displayCar(batch,heights,34618,-8.92,.28,0x16283e,true)
  if(from<=33091&&33091<to)displayCar(batch,heights,33091,-9.36,.4,0xe3e5e5,true)
  if(from<=33234&&to>33234){
    // Stagger the joints in the block paving up to the garage doors.
    const block=color(0xdfc4a8),random=rng(33234)
    const corner=(s,d)=>{
      const p=landPoint(heights,s,width(s)+d)
      p[1]+=.018
      return p
    }
    for(let row=0;row<36;row++){
      const d=.16+.24*row
      for(let u=33234-row%2*.24;u<33250;u+=.48){
        const s=Math.max(33234,u)+.003,t=Math.min(33250,u+.48)-.003
        const tint=block.clone().multiplyScalar(1.62+.59*random())
        batch.paving.quad(corner(s,d),corner(s,d+.234),corner(t,d+.234),corner(t,d),tint,
          .078,(t-s)/3,d/3,(s-33234)/3)
      }
    }
  }
  if(from<33250&&to>33194){
    for(const [s,x,yaw,paint,estate] of [
      [33196,-8.75,-.31,0x9d9e9e],[33230,-8.96,.18,0xe0e1dc,true],
      [33239.1,7.42,1.96,0x474e59,true],[33245.1,8.57,-1.04,0x233653,true]
    ])if(s>=from&&s<to)displayCar(batch,heights,s,x,yaw,paint,estate)
  }
  if(from<=30288&&to>30288)displayCar(batch,heights,30288,11.6,2.93,0xf4f5f1,1)
  if(from<31292&&to>31139){
    for(const [s,x,angle,paint,estate] of [
      [31148,21.8,3.16,0x34394a,1],[31151,21.8,-.04,0xc7c3b8],
      [31168,21.8,.07,0x71879a],[31173.8,21.6,3.18,0x372d29,1],
      [31177,21.9,.03,0xe5e5df],[31197,21.9,3.1,0x384156,1],
      [31250.4,8.89,1.53,0x9e272c],[31289,10.4,-.11,0x27313b,1]]){
      if(s>=from&&s<to)displayCar(batch,heights,s,x,angle,paint,estate)
    }
  }
  if(from<29760&&to>29665){
    const paints=[0x334574,0x414140,0xe4e5e1,0x997254,0x29323b,0xd2d2d3,0xa4292e]
    const random=rng(29665)
    for(let i=0;i<28;i++){
      const s=29667.2+i*3.16+.33*Math.sin(i*1.457)
      const x=-14.72-random()*.81,angle=(random()<.35?Math.PI:0)+.16*random()-.074
      const paint=paints[Math.floor(random()*paints.length)]
      if(s>=from&&s<to&&i%8!==4&&i!==12)displayCar(batch,heights,s,x,angle,paint,i%3===1)
    }
  }
  if(from<=16489&&to>16489||from<24370&&to>24216||from<35768&&to>35731)campsite(batch.trim,heights,from,to)
  if(from<24370&&to>24216){
    for(const [s,x,a,paint,type] of [
      [24294,-22,.14,0x242330,1],[24297.3,-22,.18,0xcac7bd],[24300.6,-22,.21,0x1f2033,1],
      [24304,-22,.15,0x464841,1],[24313.4,-41,.11,0xe9e6db,'van'],
      [24317,-41,.12,0xeeb318,'van'],[24328,-34,1.51,0x182736]
    ])if(s>=from&&s<to)displayCar(batch,heights,s,x,a,paint,type)
  }
  flags(batch.trim,section,from,to,heights)
  for(const [s,side,n,d] of airFences)if(s>=from&&s<to)airFence(batch,s,side,n,d,heights)
  if(from<250||from>=60640)pits(section,batch,from,to)
  if(from<=591&&to>591)bridge(batch,591)
  for(const [i,s] of boards.entries())if(s>=from&&s<to){
    for(const side of [-1,1]){
      const x=side*(width(s)+.78)
      const p=(d,y)=>point(s,x+d,y)
      // The printed face marks the braking distance. Mount its post
      // behind it, clear of the numerals on both sides of the road.
      batch.trim.line(point(s+.087,x,-.147),point(s+.087,x,1.52),.039,steel)
      batch.trim.box(point(s+.026,x,.896),.956,.706,.031,heading(s),steel)
      batch.print.sign(6+i,p(-.466,.907),p(.466,.907),p(.466,1.59),p(-.466,1.59))
    }
  }
  section.add('print',batch.print.geometry())
  delete batch.print
}
