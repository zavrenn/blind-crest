import * as T from 'three'
import {color,TAU} from './geometry.js'
import {width,point,rng,heading,mix,smooth,boundaries,buildings,urban,junctionsBySide,stationGarden,glenDrives,lezayrePoles,peelLights} from './track.js'
import {roadCoordinates} from './course/survey.js'
import {masonry,wall} from './masonry.js'
import {pavingRuns} from './verge.js'
import {flags,pavement} from './footway.js'
import {ground,landPoint} from './terrain.js'
import {signPaint,shopfront,church,kirkBraddan,braddanHouse,quarterbridgeHotel,upperSchool,roadsideGables,courthouse,bishopscourt,chapel,kiosk,busShelter,garageSign,fillingStation,carSales,raven,gingerHall,sulbyGlenHotel,sulbyChurch,lezayreChurch,sulbySchool,stStephen,stationRoadCorner,stoneShelter,saltBarn,depotBuildings} from './highstreet.js'
import {surroundings} from './model.js'
import {marshalBox,katesCottage} from './mountain.js'

let random=rng(7729)
const pick=a=>a[Math.floor(random()*a.length)]
const between=(a,b)=>mix(a,b,random())
const white=color(0xf5f4e8),black=color(0x171919),iron=color(0x858788)
const stone=color(0xd5d3c9)
const red=color(0xbf2922),grey=color(0x524f49)
const shell=color(0xcac7bb)

// Garden plants share the wall's local axes. A bent set of leaflets
// shadows the slate and stone below it, even from a grazing angle.
function sprig(b,pt,t,y,d,size,rand,flower){
  const crown=color(flower||0x5e752c)
  const fixed=b.index,bands=b.leaves??=Array.from({length:32},()=>[])
  const n=flower?32:46
  for(let j=0;j<n;j++){
    const az=j*2.39996,dx=Math.cos(az),dz=Math.sin(az)
    const radius=size*Math.sqrt(rand())
    const base=y+size*(.86-.93*radius/size+rand()*.46)
    const r=size*(.18+rand()*.42)
    const p=(a,f,h)=>pt(t+dx*(radius+r*f)-dz*r*a,base+h*r,d+dz*(radius+r*f)+dx*r*a)
    const edge=rand()*.88-.86
    const leaf=crown.clone().multiplyScalar((.65+1.3*rand())*(.84+(base-y)*3))
    const foot=p(0,-.71,-.59),tip=p(0,1,edge)
    // Retain a spiral of leaves on every plant. Group the rest by
    // their span in centimetres for gradual thinning at a distance.
    b.index=j%4?bands[Math.min(31,Math.floor(210*r))]:fixed
    b.quad(foot,p(-.49,.12,.02),tip,p(.49,.086,-.095),leaf,1,1,0,0,leaf.clone().multiplyScalar(.37))
  }
  b.index=fixed
}
function windowBox(b,pt,box,t,y,w,random){
  const wood=color(random()<.38?0x375343:0x85482b)
  const n=Math.max(4,Math.floor(w*7))
  const c=[0xa9182c,0xb13445,0xffead9,0x6c4687][Math.floor(random()*4)]
  box(t,y,-.078,w*.93,.117,.17,wood,wood.clone().multiplyScalar(.51))
  box(t,y+.104,-.078,w*.96,.032,.186,wood)
  box(t,y+.128,-.078,w*.906,.012,.155,color(0x31241a))
  for(let j=0;j<n;j++){
    const u=t+((j+.5)/n-.5)*w*.87
    const h=y+.116+random()*.05
    sprig(b,pt,u,h,-.081,.084+random()*.054,random)
    for(let k=0;k<4;k++){
      const x=u+(random()-.46)*.122,v=h+.043+random()*.103
      sprig(b,pt,x,v,-.11-.084*random(),.022+.028*random(),random,c)
    }
  }
}
function entrance(b,pt,box,t,y,h,paint,cap,rand){
  const ash=color(0x3c4240),cream=color(0xd8d6cb)
  const trim=rand()<.49?paint:cream
  const top=y+h+.024
  const pos=(x,v,z)=>pt(t+x,top+v,z)
  const beam=(p,q,r,c=trim)=>b.trim.line(pos(...p),pos(...q),r,c,r,4)
  const surround=rand()
  if(surround>.38){
    for(const i of [-1,1]){
      box(t+i*.571,y-.02,-.032,.12,h+.06,.147,trim,trim.clone().multiplyScalar(.58))
      box(t+i*.574,top-.089,-.064,.163,.109,.169,trim)
      box(t+i*.57,y-.041,-.06,.165,.287,.149,ash)
    }
    box(t,top,-.039,1.347,.136,.173,trim)
    box(t,top+.12,-.058,1.429,.04,.271,cream)
  }
  if(cap&&surround<.815){
    const run=.614+rand()*.248
    const slope=.195+.104*rand()
    for(const i of [-1,1]){
      const x=i*.626
      box(t+x,top-.517,-.103,.084,.672,.131,trim)
      box(t+x,top+.068,-run*.507,.079,.109,run,trim)
      beam([x,-.445,-.09],[x,.098,-run*.84],.048)
      beam([x,-.272,-.08],[x,.107,-run*.526],.024)
    }
    const p=(i,s)=>pos(.814*i,.215+slope*(1-s),-s*run)
    b.roof.quad(p(-1,0),p(1,0),p(1,1),p(-1,1),color(0xa3a6b3),.762,.453)
    for(const i of [-1,1])b.trim.line(p(i,.01),p(i,1),.045,ash,.046,4)
    box(t,top+.124,-run,1.681,.092,.071,trim)
    b.trim.line(p(-1,1),p(1,1),.047,grey)
  }
  if(rand()<.684){
    const x=t+(rand()>.5?-1:1)*.784
    const lamp=(v,d=-.141)=>pt(x,y+v,d)
    box(x,y+1.578,-.019,.106,.225,.082,ash)
    b.trim.line(lamp(1.711,-.042),lamp(1.833),.024,ash)
    b.trim.line(lamp(1.816),lamp(1.851),.137,ash,.044,6)
    b.trim.line(lamp(1.621),lamp(1.816),.067,color(0xb9b295),.097,6)
    b.trim.line(lamp(1.602),lamp(1.633),.034,black,.086,6)
    for(let k=0;k<6;k++){
      const u=Math.sin(TAU*k/6),v=Math.cos(TAU*k/6)
      b.trim.line(pt(x+u*.072,y+1.623,-.141+v*.072),pt(x+.1*u,y+1.817,-.141+v*.1),.006,ash)
    }
  }
}

// Paired timber porches at Sarah's Cottage. The rafters carry the
// pitched slates out over the doors and sit on two short brackets.
function timberPorch({trim,roof},pt,box,t,h){
  const oak=color(0x99643e),board=color(0xcea572)
  const p=(u,v,d)=>pt(t+u,h+v,d)
  box(t,h+.05,-.84,1.68,.106,.094,oak)
  box(t,h+.147,-.84,.082,.456,.076,board)
  for(const side of [-1,1]){
    const u=side*.652
    box(t+u,h-.526,-.062,.103,.603,.128,oak)
    box(t+u,h+.036,-.437,.131,.122,.89,oak)
    trim.line(p(u,-.419,-.08),p(u,.091,-.766),.062,oak,.062,4)
    trim.line(p(.941*side,.119,-.857),p(0,.651,-.857),.073,board,.073,4)
    trim.line(p(0,.128,-.841),p(.373*side,.427,-.841),.038,oak,.038,4)
    const e=.966*side
    roof.quad(p(0,.704,0),p(e,.163,0),p(e,.163,-.939),p(0,.704,-.939),color(0x9a968c),.53,.61)
    trim.line(p(e,.154,-.934),p(e,.154,0),.051,grey,.051,4)
  }
  trim.line(p(0,.694,-.963),p(0,.694,0),.06,grey)
}

// Individual plots on Main Road, where the two terraces close in on
// the rider. Door positions count bays from the Douglas end of the row.
const sulbyFronts={
  31810.7:{wall:0xf2f5f9,door:1,porch:true},
  31820.2:{wall:0xfff2f0,door:1},
  31829.5:{wall:0xfff6d4,door:1,porch:true},
  31819.6:{wall:0x68c9d8,door:1,porch:true},
  31828.6:{wall:0xf6ddae,door:1,porch:true,stone:true},
  31842.4:{wall:0xf9f9f4,door:2,porch:true},
  31843.5:{wall:0xffdfa0,door:1,stair:true},
  31854.1:{wall:0xf1f2ee,door:2,porch:true},
  31865.1:{wall:0x438fc7,door:2},
  31876.3:{wall:0xfff7db,door:0},
  31893:{wall:0xf1f6f7,door:1},
  31902.9:{wall:0xffedbe,door:3,porch:true},
  31908:{wall:0xe6ecee,door:1,stone:true},
  31922.5:{wall:0xf5f6fa,door:0},
  31928:{wall:0xf8f7f3,door:1},
  31935.6:{wall:0xf5efdc,door:2,veranda:true},
  31942.1:{wall:0xb8b6b2,door:0,veranda:true},
  31943.5:{wall:0x86c2e6,door:2,stair:true},
  31953.6:{wall:0xf5f7fa,door:1},
  31954.1:{wall:0xf9fbff,door:2,porch:true},
  31978.8:{wall:0xf0f3fb,door:1},
  31993.2:{wall:0xe7eeff,door:3},
  32109.7:{wall:0xd8d4cf,door:1,rubble:true},
  32119.7:{wall:0xc8c4bf,door:1,rubble:true},
  32127.4:{wall:0xd6d1cc,door:1,rubble:true},
  32213.5:{wall:0xf7f9fa,door:1,bays:3,porch:'stone'},
  32231.5:{wall:0xedf3ff,door:1,bays:3,porch:'stone'},
  32264.3:{wall:0xc4cfe1,door:1,rubble:true},
  32272.8:{wall:0xc4cfe1,door:0,rubble:true},
  32294.4:{wall:0xf0f4fa,door:1,bays:3},
  32322.3:{wall:0xbec8db,door:1,rubble:true},
  32468.3:{wall:0xf2f1e9,door:2,porch:true},
  32494.9:{wall:0xf4f7ff,door:-1,bays:3},
  32682.6:{wall:0xf6f9ff,door:2,bays:5,porch:true},
  33107.4:{wall:0xe2e1d9,door:1,bays:3},
  33145.7:{wall:0xfffdf4,door:2,bays:5},
  33203.2:{wall:0xf5eddd,door:0,bays:4},
  33218.7:{wall:0xf8f8f5,door:2,bays:5,porch:true},
  33263.8:{wall:0xf4f2e8,door:2,bays:5},
  33321.7:{wall:0xfdfcf8,door:2,bays:5},
  33367.9:{wall:0xf5dda1,door:1,bays:3},
  33456.2:{wall:0xf7f8f1,door:1,bays:3},
  33509.6:{wall:0xf7fcff,door:2,bays:6,porch:true},
  34188.3:{wall:0xf5d18c,door:3,bays:5},
  34325.1:{wall:0xe9e6db,door:1,bays:3},
  35346:{wall:0xfff7e1,door:1,bays:3,ridge:3.59,slate:0x57575e},
  36726:{wall:0xffffff,door:2,bays:5,ridge:2.86,slate:0x393a40,stacks:2}
}

const rhencullenRow=s=>s===24731.7||s===24736.3||s===24740.4

// Glazed or stone porch under a slate gable.
function porch({trim,window,roof,ashlar},pt,box,t,y,h,masonry){
  const p=(x,v,d)=>pt(t+x,y+v,d)
  if(masonry){
    const rock=color(0x787985)
    for(const i of [-1,1]){
      const x=i*1.06
      ashlar.quad(p(x,-.42,-1),p(i*.507,-.42,-1),p(i*.507,h,-1),p(x,h,-1),rock,.32,1.41)
      ashlar.quad(p(x,-.42,-1),p(x,-.42,.06),p(x,h,.06),p(x,h,-1),rock,.61,1.41)
      roof.quad(p(x*1.13,h-.11,-1.21),p(0,h+.71,-1.21),p(0,h+.71,.05),p(x*1.13,h-.11,.05),iron,.84,.69)
      trim.line(p(x*1.13,h-.11,-1.21),p(0,h+.71,-1.21),.067,grey,.067,5)
      box(t+i*.524,y-.12,-.948,.091,h+.14,.126,black)
    }
    ashlar.quad(p(-1.06,h-.02,-1),p(1.06,h-.02,-1),p(.005,h+.69,-1),p(-.005,h+.69,-1),rock,1.21,.42)
    box(t,y+h,-1,1.23,.132,.124,grey)
    box(t+.81,y+1.18,-1.03,.237,.14,.083,shell)
    return
  }
  for(const side of [-1,1]){
    const x=.73*side
    box(t+x,y-.32,-.48,.116,1.04,1.04,shell,grey)
    window.quad(p(x,.72,-.86),p(x,.72,-.02),p(x,2.13,-.02),p(x,2.13,-.86),color(0x64757e))
    for(const d of [-.99,-.52,-.05])box(t+x,y+.7,d,.095,1.49,.079,white)
    for(const v of [.7,1.57,2.11])box(t+x,y+v,-.47,.117,.063,1.04,white)
    roof.quad(p(0,h+.65,-1.17),p(x*1.21,h,-1.17),p(x*1.21,h,.04),p(0,h+.65,.04),iron,.77,.93)
    trim.line(p(0,h+.65,-1.17),p(x*1.21,h,-1.17),.054,grey,.054,4)
    box(t+.64*side,y-.21,-.96,.251,h+.24,.14,stone,shell)
  }
  trim.quad(p(-.79,h-.03,-1),p(.79,h-.03,-1),p(.01,h+.6,-1),p(-.01,h+.6,-1),shell)
  box(t,y-.37,-.48,1.55,.37,1.07,stone,grey)
}

// The last doorway opens onto a landing on the exposed end of the row.
function outsideSteps({ashlar,trim},pt,box,end,a){
  const rail=(d,h)=>pt(end+1.23,h,d)
  const level=d=>2.79-Math.max(0,d-2.83)*.7
  ashlar.box(pt(end+.62,-.55,1.45),2.9,3.32,1.26,a,shell,grey)
  box(end+.62,2.76,1.45,1.34,.074,2.96,stone,grey)
  box(end+.025,2.83,1.46,.088,2.12,1.04,black)
  for(const d of [.93,1.99])box(end+.06,2.83,d,.147,2.15,.08,shell)
  box(end+.08,4.95,1.46,.18,.114,1.21,shell)
  for(let i=0;i<15;i++){
    const d=2.96+.26*i,h=level(d)
    ashlar.box(pt(end+.62,-.54,d),.26,h+.54,1.23,a,shell,grey)
    box(end+.62,h,d,1.34,.069,.285,stone,grey)
  }
  for(let i=0;i<=40;i++){
    const d=i*.166,h=level(d)
    trim.line(rail(d,h-.06),rail(d,h+1.04),i%8?.019:.041,black)
  }
  for(const [d,e] of [[0,2.83],[2.83,6.64]])trim.line(rail(d,level(d)+1.04),rail(e,level(e)+1.04),.047,black)
  for(let i=0;i<7;i++)box(end+.145+i*.156,2.82,.05,.035,.99,.035,black)
  box(end+.61,3.8,.05,1.25,.076,.076,black)
}

// The sashes overlap on separate planes at the back of the reveal.
function frontage(batch,pt,box,face,tint,doorPaint,frame,s,length,eave,stories,pavement,bottom) {
  const garden=rng(Math.floor(s*6563))
  const sarahs=s===15932.7
  const planted=!sarahs&&garden()<.315&&s!==31059.8&&s!==31008.2
  const left=-length/2,right=length/2
  const ballacaley=s===30585.4
  const plot=sulbyFronts[s]
  const hasPorch=plot?.porch||s===31736.35||s>=31690&&s<31709||ballacaley||s===24731.7||s===27685||s===27694.8||s===27987.7||s===27993.4
  const count=plot?.bays||(ballacaley?7:s===27673.5||s===29704?4:s===24589.1?5:s===24740.4?2:Math.max(3,Math.floor(length/2.36)))
  const ww=s===33218.7||s===33203.2||s===33321.7||s===33456.2?1.19:s===32682.6||s===33145.7?.96:plot?.bays?1.48:ballacaley?1.07:s===29704?.967:Math.min(length/count-.36,between(.735,1.557))
  const door=plot?plot.door:s===31736.35?4:s===31016.4?0:s===31059.8||s===31008.2||ballacaley||s===27987.7||s===27993.4?1:s===27673.5?3:s===24589.1||s===27685?2:s===27694.8||s===24731.7?1:s===24736.3?0:s===24740.4?-1:Math.floor(random()*count)
  const cols=plot?.bays?2:s===31736.35||s===31008.2||ballacaley?1:pick([1,2,2,3,3,4])
  const rows=plot||s===31736.35||s===31008.2||ballacaley?1:pick([1,1,1,2,2])
  const bays=sarahs?[
    {t:-5.88,w:1.94},{t:-3.96,w:1.01,isDoor:true},{t:-1.24,w:1.94},
    {t:1.53,w:1.01,isDoor:true},{t:4.57,w:1.94}
  ]:Array.from({length:count},(_,j)=>({t:left+(j+.5)*length/count,w:j===door?1.03:ww,isDoor:j===door}))
  const base=between(.545,.858)
  const recess=sarahs?.139:hasPorch?.092:between(.069,.377)
  const cottage=s===29704||stories===1&&Math.sin(1.637*s)>.057
  const timber=frame.clone().multiplyScalar(.701+.4*garden())
  const glazingBars=sarahs?4:cottage?Math.max(2,cols):cols
  const threshold=t=>Math.max(pavement(t-.6),pavement(t+.6))+.102
  const patina=tint.clone().multiplyScalar(.71)
  const stonework=face===batch.milk
  const tile=stonework?3.041:2.36
  const wall=(a,b,l,h)=>{
    if(b-a<.001||h-l<.001)return
    if(s===33203.2&&h>2.87){
      // Exposed stone and red brick over a rendered ground floor.
      const y=Math.max(2.87,l)
      batch.ashlar.quad(pt(a,y),pt(b,y),pt(b,h),pt(a,h),color(0xffe7c8).multiplyScalar(3.92),
        (b-a)/2,(h-y)/2,a/2,y/2)
      if(y===l)return
      h=y
    }
    const slab=(bottom,top,low,high)=>face.quad(pt(a,bottom),pt(b,bottom),pt(b,top),pt(a,top),
      tint.clone().multiplyScalar(high),(b-a)/tile,(top-bottom)/tile,a/tile,bottom/tile,tint.clone().multiplyScalar(low))
    if(l<-.01&&h>.28){
      slab(l,-.012,.29,.516)
      slab(-.012,.258,.61,.99)
      slab(.258,h,.99,1.07)
    }else slab(l,h,l<0?.44:.893,1.073)
  }
  let last=left
  for(const {t,w:span,isDoor} of bays){
    const start=t-span*.5
    wall(last,start,bottom,eave)
    last=t+span*.5
    let floor=bottom
    for(let f=0;f<stories;f++){
      if(s===33509.6&&t>1.8)continue
      if((s===33218.7||sarahs)&&isDoor&&f>0)continue
      const w=sarahs&&f?1.23:span
      const lo=t-w*.5,hi=t+w*.5
      if((s===31016.4||s===32322.3)&&t>=0)continue
      // The adjoining cottage at Ballacaley Road has just one low window.
      if(ballacaley&&!f&&t>1&&t<6)continue
      const small=ballacaley&&!f&&t>6
      const entry=isDoor&&f===0
      const step=threshold(t)
      // The terraced houses step up the hill. Keep the upstairs lintels
      // level and set the ground-floor bays above the sloping footway.
      const y=small?1.06:entry?step:sarahs?f?3.56:.61:f===0?base+Math.min(.44,Math.max(-.47,step-.12)):f*2.71+base
      const h=small?.74:entry?2.17:sarahs?f?1.385:1.62:s===32682.6?1.54:cottage?1.063+.117*Math.sin(s):f===0?1.427+.217*Math.cos(s*.39):1.192+.157*Math.cos(s*.61)
      const top=y+h
      if(s===33203.2&&f>0){
        for(const sign of [-1,1])for(let i=0;i<7;i++){
          const span=i%2?.28:.175
          box(t+sign*(w+span)*.5,y+i*h/7,-.032,span,h/7-.009,.077,color(0x9f4c39))
        }
      }
      wall(start,last,floor,y)
      if(w<span){
        wall(start,lo,y,top)
        wall(hi,last,y,top)
      }
      floor=top
      for(const x of [lo,hi]) {
        face.quad(pt(x,y),pt(x,top),pt(x,top,recess),pt(x,y,recess),patina,h/2,recess/2)
      }
      for(const v of [y,top]){
        face.quad(pt(lo,v),pt(hi,v),pt(hi,v,recess),pt(lo,v,recess),patina,w/2,recess/2)
      }
      if(entry){
        const paint=sarahs?color(t<0?0x612e23:0xeae7d7):doorPaint
        const front=hasPorch?-.98:0
        const doorBox=(u,h,d,...rest)=>box(u,y+h,front+d,...rest)
        const inset=paint.clone().multiplyScalar(.68)
        const brass=color(0xba9953)
        doorBox(t,0,recess+.048,w,h,.102,paint,inset)
        for(const i of [-1,1])doorBox(t+i*(w*.5-.029),0,recess-.045,.062,h,.089,paint)
        for(const i of [-1,1])for(const dy of [.257,1.083]){
          const l=t+i*.204
          doorBox(l,dy,recess-.014,.312,.664,.026,inset)
          for(const q of [-1,1]){
            doorBox(l+.164*q,dy-.015,recess-.027,.026,.703,.036,paint)
            doorBox(l,dy+.333+.333*q,recess-.027,.36,.025,.035,paint)
          }
        }
        doorBox(t,1.812,recess-.018,w-.116,.282,.032,black)
        for(const i of [-1,0,1])doorBox(t+i*.232,1.812,recess-.046,.021,.282,.032,paint)
        doorBox(t,.967,recess-.045,.332,.063,.043,brass)
        doorBox(t,.975,recess-.07,.27,.026,.008,black)
        doorBox(t+.33,1.079,recess-.069,.049,.193,.061,brass)
        doorBox(t+.301,1.156,recess-.117,.124,.024,.021,brass)
        doorBox(t+.297,1.124,recess-.124,.095,.033,.023,brass)
        const stoneBase=stone.clone().multiplyScalar(.484)
        doorBox(t,-.42,-.064,1.234,.371,.468,stoneBase,grey)
        doorBox(t,-.048,-.066,1.293,.061,.493,color(0x827e76),grey)
        doorBox(t,.003,-.022,1.086,.024,.352,grey)
        if(sarahs){
          timberPorch(batch,pt,box,t,top)
          if(t<0){
            // The climbing plant winds around the left-hand entrance.
            const stem=h=>t+.82+.12*Math.sin(h*4)-1.57*smooth(2.47,3.29,h)
            for(let h=0;h<3.27;h+=.116){
              batch.trim.line(pt(stem(h),h,-.21),pt(stem(h+.116),h+.116,-.21),.028,grey)
              sprig(batch.trim,pt,stem(h),h,-.24,.154+garden()*.162,garden)
            }
          }
        }else if(front)porch(batch,pt,box,t,y,h,plot?.porch==='stone')
        else entrance(batch,pt,box,t,y,h,paint,(stories===2||top<eave-.619)&&frame!==white,garden)
        continue
      }
      // Curtains and dark rooms can be seen through the lower pane.
      const lining=color(pick([0xcec7b2,0xedeee8,0xf4ebde,0xe6e6e0]))
      const closed=between(.05,.481)
      box(t,y,recess+.22,w+.01,h,.018,color(0x17191c))
      const lit=between(.39,.87)*(.292+1.93*garden())
      for(const i of [-1,1]){
        let prev=null
        for(let k=0;k<=18;k++){
          const x=t+i*w*(.498-closed*k/18)
          const dist=recess+.123+.022*Math.cos(k*2.15)
          const hue=lining.clone().multiplyScalar((.196+.082*Math.sin(k*2.15))*lit*(.827+.316*Math.sin(3.87*t)))
          const bot=pt(x,y+.033+.008*Math.sin(k*2),dist)
          const up=pt(x-i*.052*k/18,top,dist+.02)
          if(prev)batch.trim.quad(prev.bot,bot,up,prev.up,hue,1,1,0,0,prev.hue)
          prev={bot,up,hue}
        }
      }
      for(const x of [lo,hi])box(x,y,recess-.032,.109,h+.03,.093,frame)
      for(const v of [y,top])box(t,v-.033,recess-.046,w+.062,.067,.09,frame)
      const glass=color(pick([0x718591,0x708692,0x92a194,0x3c5669,0x7f8183,0x343b42]))
      const ajar=Math.sin(s*7.42+t*14.6+1.62*f)>.71?.212:0
      for(let k=0;k<2;k++) {
        const v=y+h*.5*k+(k?0:ajar)
        const d=recess+.026-.042*k
        batch.window.quad(pt(lo,v,d),pt(hi,v,d),pt(hi,v+h*.5,d),pt(lo,v+h*.5,d),glass)
        for(let j=1;j<glazingBars;j++)box(lo+j*w/glazingBars,v,d-.021,.022,h*.5,.031,frame)
        if(!sarahs&&(rows>1||cottage))box(t,v+.25*h,d-.023,w,.02,.027,frame)
        box(t,v-.025,d-.059,w,.057,.075,frame,timber)
        for(const x of [lo+.065,hi-.065])box(x,v,d-.033,.034,h*.5,.047,frame)
      }
      const sill=ballacaley?iron:frame
      box(t,y-.107,.008,w+.245,.109,.363,sill,sill.clone().multiplyScalar(.73))
      box(t,y-.036,-.015,w+.259,.051,.383,sill,timber)
      if(planted&&f===0&&garden()>.299)windowBox(batch.trim,pt,box,t,y+.012,w,garden)
      if(!sarahs&&random()<.59)box(t,top+.015,.007,w+.296,.153,.075,shell,shell.clone().multiplyScalar(.723))
    }
    wall(start,last,floor,eave)
  }
  wall(last,right,bottom,eave)
}


// Reflections come from the same houses, clouds and trees as the rider
// sees. Old panes have small differences of slope inside the sash.
function glazing(maps){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{surroundings,distortion:{value:maps.lime}},
    vertexShader:`
      attribute vec3 color;
      varying vec3 tint,incident,face;
      varying vec2 st;
      void main(){
        tint=color;
        st=uv;
        face=mat3(modelMatrix)*normal;
        vec4 p=modelMatrix*vec4(position,1.);
        incident=p.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`uniform samplerCube surroundings;
      uniform sampler2D distortion;
      varying vec3 tint,incident,face;
      varying vec2 st;
      void main(){
        vec3 incoming=normalize(incident);
        vec3 grain=texture2D(distortion,st*.53).rgb;
        float dirt=texture2D(distortion,st*vec2(2.76,.57)).r;
        // The curved glass on parked vehicles looks up into the sky.
        // Keep the distant reflection clear of the shopfront projection.
        if(st.x<0.){
          vec3 n=normalize(face+.021*(grain-.5));
          vec3 ray=reflect(incoming,n);
          float f=pow(1.-min(1.,abs(dot(n,incoming))),5.);
          vec3 env=textureLod(surroundings,ray+incident*.013,2.3).rgb;
          vec3 view=env/(1.+.21*env);
          gl_FragColor=vec4(view*vec3(.72,.851,.945)+tint*.055,.129+.615*f+.041*dirt);
          return;
        }
        vec3 n=normalize(face+vec3(0.,sin(tint.b*65.)*.028+.015*sin(st.y*4.),.013*cos(st.x*4.))+.124*(grain-.537));
        vec3 ray=reflect(incoming,n);
        float fresnel=pow(max(0.,1.-abs(dot(n,incoming))),4.);
        // Project onto the opposite frontage using its distance across
        // the lane. This keeps the trees moving behind the sash.
        vec3 dir=normalize(ray+incident*(abs(dot(n,ray))/7.41));
        vec3 view=textureLod(surroundings,dir,1.047+dirt*.68).rgb;
        float patina=smoothstep(.041,.385,tint.r+.161*dirt);
        vec3 pane=tint*(.063+.231*dirt)+view*vec3(.983,1.012,1.067)*(.39+.814*patina);
        float haze=smoothstep(.32,.77,grain.r*.317+dirt*.59+.121*grain.g);
        pane+=vec3(.068,.062,.053)*haze;
        gl_FragColor=vec4(pane,.127+.597*fresnel+.149*dirt+.074*patina);
      }`
  })
}

function gable(batch,t,pt,box,eave,roof,depth,trim,tint,rand,stairWindow,attic=false) {
  const sign=Math.sign(t)
  const line=(y,d,Y,D,x,r,c)=>batch.trim.line(pt(t+sign*x,y,d),pt(t+sign*x,Y,D),r,c,r,9)
  const lead=color(0x41454a)
  for(const u of [0,depth]) {
    line(eave-.08,u,eave+roof,depth*.5,.075,.054,stone)
    line(eave-.189,u,eave+roof-.109,depth*.5,.02,.026,grey)
  }
  // Inset attic casement with lintel, sill and a shaded recess.
  if(attic||!stairWindow&&rand()<.48){
    const d=depth*.5,y=eave+.207,w=.72+rand()*.23,h=.84+.24*rand()
    box(t+.023*sign,y,d,.053,h,w,black)
    box(t+.044*sign,y+.053,d,.033,h*.57,w-.12,color(0x323b3e))
    for(const j of [-1,1])box(t+.077*sign,y,d+j*w*.5,.154,h+.045,.066,trim)
    for(const v of [0,.55,1])box(t+.073*sign,y+h*v,d,.134,.061,w+.081,trim)
    box(t+.077*sign,y,d,.143,h,.032,trim)
    box(t+.096*sign,y-.078,d,.226,.077,w+.245,tint)
    box(t+.058*sign,y+h+.07,d,.136,.129,w+.206,shell)
    for(const i of [-1,1]){
      const pos=(z,r)=>pt(t+.073*sign,y+h*r,d+i*z)
      batch.window.quad(pos(.027,.035),pos(w*.5-.041,.035),pos(w*.5-.041,.97),pos(.027,.97),color(0x627183))
    }
  }else{
    for(let i=-2;i<=2;i++)box(t+sign*.019,eave+.32+.056*i,depth*.5,.042,.034,.407,grey,black)
  }
  // Some end walls carry a small stair window facing the next garden.
  const detail=rng(Math.round((t+roof+eave)*1795))
  if(!attic&&(stairWindow||detail()<.42)){
    const d=depth*(stairWindow?.52:.564+.186*detail())
    const y=eave-2.12,h=1.304,w=.68+.263*detail()
    const pos=(x,z,v)=>pt(t+sign*x,y+v,d+z)
    box(t+sign*.013,y,d,.033,h,w,color(0x1e201e))
    box(t+sign*.036,y+.049,d,.018,h-.089,w-.06,color(0x33302a))
    batch.window.quad(pos(.071,-w*.49,.013),pos(.071,w*.49,.013),
      pos(.071,w*.49,h),pos(.071,-w*.49,h),color(0x798c91))
    for(const z of [-.5,0,.5])box(t+sign*.084,y,d+w*z,.068,h,z?.061:.024,trim)
    for(const v of [0,.27,.51,.76,1])box(t+sign*.09,y+v*h,d,.069,.51===v||v%1===0?.067:.033,w+.05,trim)
    box(t+sign*.061,y+h+.066,d,.127,.114,w+.267,shell)
    box(t+sign*.107,y-.096,d,.221,.096,w+.283,tint)
  }
  if(detail()<.51){
    const plant=(a,h,z)=>pt(t+sign*(.054-z),h,a)
    const center=.86+detail()*1.33
    const top=Math.min(eave+.55,1.89+detail()*4.3)
    // A woody leader branches into smaller shoots near the gutters.
    const bark=color(0x53412c)
    function shoot(u,v,drift,n,r){
      let start=plant(u,v,-.033)
      for(let i=0;i<n;i++){
        drift=drift*.89+(detail()-.526)*.63
        u=Math.max(.159,Math.min(depth*.48,u+drift*.163))
        v+=.121+.076*detail()
        if(v>top+.084)break
        const next=plant(u,v,-.052)
        batch.trim.line(start,next,r,bark)
        if(detail()>.18)sprig(batch.trim,plant,u,v,-.096,.10+.20*detail(),detail)
        if(r>.014&&i>4&&detail()<.228)shoot(u,v,(detail()-.5)*2.65,3+8*detail(),.009)
        start=next
      }
    }
    for(let i=0;i<5;i++)shoot(center,-.25,(detail()-.6)*1.84,(.55+detail()*.62)*top/.151,.021)
  }

  const d=.326+rand()*1.58
  const top=eave-.3+roof*.318
  if(rand()<.56){
    line(-.297,d,top,d,.097,.062,lead)
    line(top,d,top+.14,d+.138,.097,.058,lead)
    for(let y=.36;y<top;y+=1.41)box(t+.079*sign,y,d,.189,.06,.152,black)
    for(const y of [1.63,eave-.46])line(y,d,y+.074,d+.487,.079,.031,lead)
  }
  if(rand()<.73){
    box(t+.059*sign,1.026,d+.412,.126,.514,.34,color(0x858582))
    box(t+.124*sign,1.058,d+.418,.02,.45,.297,stone)
    line(1.535,d+.412,eave-.48,d+.441,.031,.018,grey)
    line(eave-.48,d+.441,eave-.382,0,.03,.014,black)
  }
  if(rand()<.65){
    const z=depth*.56
    const metal=color(0x555550)
    line(eave+roof-.64,z,eave+roof+1.26,z,.173,.018,metal)
    line(eave+roof+1.26,z-.91,eave+roof+1.26,z+.746,.173,.016,metal)
    for(let i=0;i<6;i++){
      const k=z-.79+i*.27,r=.42-.029*i
      batch.trim.line(pt(t-r,eave+roof+1.26,k),pt(t+r,eave+roof+1.26,k),.012,metal)
    }
  }
}

// The cheeks and ridge of a dormer die into the existing slate slope.
function dormer(batch,pt,beam,t,eave,roof,depth,frame,span=1){
  const box=(u,v,d,l,h,w,c)=>beam(t+u*span,v,d,l*span,h,w,c)
  const front=.45,run=(depth*.5+.21)/(roof+.15)
  const y=eave-.15+(front+.21)/run
  const h=Math.min(1.22,roof*.48),peak=h+.361
  const end=v=>front+v*run
  const p=(u,v,d=front)=>pt(t+u*span,y+v,d)
  box(0,y-.063,front,1.184,h+.063,.062,grey)
  box(0,y+.023,front-.036,.986,h-.111,.012,black)
  batch.window.quad(p(-.48,.066,front-.044),p(.48,.066,front-.044),
    p(.48,h-.088,front-.044),p(-.48,h-.088,front-.044),color(0x627d83))
  for(const i of [-1,1]){
    const x=.58*i
    batch.roof.quad(p(x,-.07),p(x,h-.033,end(h)),p(x,h,end(h)),p(x,h),stone,.86,.65)
    batch.roof.quad(p(x*1.14,h-.044,front-.16),p(x*1.14,h-.044,end(h)),p(0,peak,end(peak)),p(0,peak,front-.16),stone,.84,.49)
    batch.trim.line(p(x*1.14,h-.044,front-.16),p(0,peak,front-.16),.051,frame,.051,5)
    batch.trim.line(p(x,-.04,front-.017),p(x,h,end(h)),.049,grey)
    box(i*.523,y,front-.062,.121,h,.131,frame)
  }
  batch.trim.quad(p(-.58,h-.067),p(.58,h-.067),p(.008,peak),p(-.008,peak),shell)
  box(0,y,front-.061,.037,h,.047,frame)
  for(const v of [0,.48,.92])box(0,y+h*v,front-.066,1.081,.064,.084,frame)
  box(0,y-.028,front-.029,1.253,.051,.283,shell)
}

// A plot can run across the slope at an angle to the road. Set the
// entrance on the front of the plot and sink the foundations below the
// lowest corner, including the back wall of houses on the downhill side.
export function houseSite(heights,s,x,length,depth,angle,offset=0){
  const centre=point(s,x),a=heading(s)+angle,cs=Math.cos(a),sn=Math.sin(a)
  centre[0]+=sn*offset
  centre[2]-=cs*offset
  const half=length*.5,front=-Math.sign(x)*depth*.5
  const level=(t,d)=>{
    const [u,v]=roadCoordinates(s,centre[0]+d*cs+t*sn,centre[2]+d*sn-t*cs)
    if(Math.abs(v)<width(u)+2.2)return point(u,Math.sign(x)*width(u))[1]
    return landPoint(heights,u,v)[1]
  }
  const entrance=level(0,front),left=level(-half,front),right=level(half,front)
  const y=Math.max(entrance,left-.54,right-.54)
  centre[1]=y
  const low=Math.min(left,right,entrance,level(-half,-front),level(half,-front),level(0,-front))
  const slope=t=>mix(entrance,t<0?left:right,Math.abs(t)/half)-y
  return {centre,bottom:Math.min(-1.18,low-y-.61),slope}
}

// Three tall sashes face the pavement on the gable at Elmville.
function elmvilleWindows({window},pt,box,t){
  const wine=color(0x793328),glass=color(0x7b868f)
  for(const [d,y] of [[2.38,.38],[2.38,3.31],[7.49,3.31]]){
    const at=(u,h)=>pt(t+.049,y+h,d+u)
    box(t+.014,y,d,.039,1.84,1.083,grey)
    window.quad(at(-.45,.04),at(.45,.04),at(.45,1.76),at(-.45,1.76),glass)
    for(const side of [-1,1]){
      box(t+.049,y,d+side*.507,.132,1.83,.104,wine)
      box(t+.082,y,d+side*.441,.067,1.78,.053,white)
    }
    for(const h of [.03,.94,1.76])box(t+.077,y+h,d,.084,.062,.923,white)
    box(t+.082,y,d,.057,1.77,.031,white)
    box(t+.052,y+1.81,d,.104,.11,1.117,wine)
    box(t+.114,y-.098,d,.249,.133,1.211,wine)
  }
}

// Two-storey canted bays at the hotel yard and Ballahowin.
function sulbyBay({trim,window,roof},pt,eave,dark=false){
  const bead=color(0x292728),glass=color(0x778189),slate=color(0x636670)
  const edge=[[-1.54,.02],[-.76,-.93],[.76,-.93],[1.54,.02]]
  for(let j=0;j<3;j++){
    const [a,d]=edge[j],[b,e]=edge[j+1],span=Math.hypot(b-a,e-d)
    const p=(u,y,r=0)=>pt(1.95+mix(a,b,u)+(e-d)*r/span,y,mix(d,e,u)-(b-a)*r/span)
    trim.quad(p(0,-.2),p(1,-.2),p(1,eave),p(0,eave),dark?grey:white)
    for(const y of [.15,.68,2.74,3.4,eave-.17])trim.line(p(0,y),p(1,y),.091,shell)
    for(const y of [.77,3.51]){
      const pane=(u,v,r)=>p(mix(.137,.863,u),y+1.87*v,r)
      trim.quad(pane(0,0,.018),pane(1,0,.018),pane(1,1,.018),pane(0,1,.018),black)
      window.quad(pane(0,0,.039),pane(1,0,.039),pane(1,1,.039),pane(0,1,.039),glass)
      for(const u of [0,1])trim.line(pane(u,0,.055),pane(u,1,.055),.047,bead)
      for(const v of [0,.55,1])trim.line(pane(0,v,.055),pane(1,v,.055),.041,bead)
    }
    const ridge=pt(1.95,eave+.79,.13)
    roof.quad(p(0,eave,.109),p(1,eave,.109),ridge,ridge,slate,.83,.56)
    trim.line(p(0,eave,.109),ridge,.043,grey)
  }
}

function cottage(batch,s,x,length,stories,depth,a,terrace,{centre,bottom,slope}) {
  random=rng(7729+Math.round(s*10))
  const extra=rng(8713+Math.floor(s*1e4))
  const side=Math.sign(x),left=-length/2,right=length/2
  const elmville=s===29132.5
  const sarahs=s===15932.7
  const ballacaley=s===30585.4
  const plot=sulbyFronts[s]
  const hip=s===2189.8||s===25232.8?depth*.5:s===32294.4?4.17:0
  const roof=plot?.ridge??(sarahs?1.93:plot?Math.min(2.36,depth*.249):s===31025?1.93:s===30616.8?1.44:ballacaley?1.68:elmville?1.69:hip?1.81:s===24456.2?1.84:terrace?Math.min(3,depth*.29):between(1.95,3.48))
  const eave=sarahs?5.42:stories*2.75+(plot?s===31865.1?.41:.092:terrace?.51:between(.31,.74))
  const dx=Math.cos(a),dz=Math.sin(a)
  const [px,cy,pz]=centre
  const cx=px-side*dx*depth*.5,cz=pz-side*dz*depth*.5
  const pt=(t,h,d=0)=>[cx+side*dx*d+dz*t,cy+h,cz+side*dz*d-dx*t]
  const box=(t,h,d,len,ht,w,c,base=c)=>batch.trim.box(pt(t,h,d),w,ht,len,a,c,base)
  const limewashed=[2189.8,8914.8,11028.1,12375.2,12409.9,12437.9,13342,14363.5,15619.6,15932.7,16471.9,17602.4,17893.3,19262.9,
    22767,22802,22844,22913,23035.1,23058.1,23078.3,23090.3,23101.3,23120.2,23137.3,23154.2,23159,23170.5,23192.9,23206,23215.9,23346,
    23375.1,23383.5,23417,23421.9,23427.4,23437.4,23514,23548.9,23622.9,23630.5,23638.2,23645.8,
    23800,23822,23825,23871,23891,23916,23943,23945.5,23963.2,23993.2,24010.6,24030.2,24086,
    24456.2,24493.2,24510.8,24589.1,24611.2,24731.7,24736.3,24740.4,24976,25010.5,25232.8,27003,27443,27457,27526,
    27631.3,27669.4,27673.5,27674.1,27685,27687.9,27694.8,27714.9,27717.5,27726,27726.5,27736,27737.1,27744.3,27744.7,27752.4,
    27755,27767.2,27770.7,27789.4,27796.3,27808,27810.8,27884.9,27914.9,27987.7,27993.4,28125,28328,28699.9,
    28811.2,28949.3,29132.5,29617.5,29692.2,30375.7,30585.4,30608.6,30616.8,31008.2,31016.4,31059.8,31736.35].includes(s)
  const bare=!plot&&!limewashed&&!terrace&&(s===31060.5||s===31025||s===13316||s===23960||s===25003.4||s===26359||s===26372||s===29704||s>=27494&&s<=27508||random()<(s<1900?.085:.29))
  const milk=s===29704||plot?.stone||!plot&&!bare&&!terrace&&!limewashed&&random()<.294
  const face=milk?batch.milk:bare||plot?.rubble?batch.stone:batch.lime
  const start=face.vertices.length
  const tint=bare?color(0xffffff).multiplyScalar(1.45):color(pick([0xfff8e9,0xffffff,0xf8eed9,0xfffafa,0xefecec,0xe6e9e5,0xe1dad0]))
  const paint=color(s<15?0x185456:pick([0x2b4540,0x762c26,0x384746,0x1c3641,0x24252a,0xe1e1d9,0x285656]))
  const row=rhencullenRow(s)
  const ballaugh=s===27673.5||s===27685||s===27694.8
  const windowPaint=sarahs||s===15619.6?white:s===34188.3?color(0x5e3325):s===33218.7?color(0x663b29):s===33145.7?black:plot||s>=31690&&s<=31747||s===31008.2||s===31059.8||ballacaley||row||ballaugh||random()<.53?white:paint
  if(s===31008.2)paint.set(0x836143)
  if(s===31059.8)paint.set(0xb4b2a6)
  if(ballacaley)paint.set(0x21375e)
  if(limewashed)tint.set(0xe3edff).multiplyScalar(1.69)
  if(sarahs||s===15619.6)tint.set(0xf3efe6).multiplyScalar(1.44)
  if(s===24510.8)tint.set(0xb9b4ac)
  if(s===23630.5)tint.set(0x7dcfd6).multiplyScalar(1.45)
  if(s===16471.9||s===23638.2||s===24456.2)tint.set(0xefe1b2).multiplyScalar(1.5)
  if(terrace)tint.set(s>24031&&s<24079?0x787d89:s>38360&&s<38460?0xb96e5c:0xe6ebed).multiplyScalar(.87+.19*extra())
  if(s===31025)tint.set(0xb3aa97)
  if(s===31008.2||s===24611.2||s===25232.8||s===27443||s===27457||s===27526)tint.set(0xfbf4cb).multiplyScalar(1.51)
  if(s>=27494&&s<=27508)tint.set(0xe4bd8f).multiplyScalar(1.71)
  if(s===27714.9)tint.set(0xe5aea0)
  if(s===27726.5)tint.set(0xc8a485)
  if(elmville||s===29617.5||s===29692.2)tint.set(0xfff7cf).multiplyScalar(1.61)
  if(s===29704)tint.set(0xeee1c5).multiplyScalar(1.46)
  if(s===28699.9)tint.set(0xc1a383).multiplyScalar(1.26)
  if(s===27744.7||s===27837.1)tint.set(0x8d9193)
  if(s===27737.1||s===27744.3||s===27752.4)tint.set(0xf9e2b7).multiplyScalar(1.6)
  if(plot){
    tint.set(plot.wall).multiplyScalar(1.57)
    if(plot.porch==='stone')paint.set(0x191d25)
    else if(plot.porch||s===31865.1)paint.set(0xe8ebea)
    if(s===31902.9)paint.set(0x77463a)
    if(s===31953.6)paint.set(0x742328)
    if(s===33145.7||s===33263.8||s===33321.7)paint.set(0x242119)
    if(s===33218.7)paint.set(0x985122)
    if(s===34188.3)paint.set(0x5d3624)
  }
  if(s>=31690&&s<31709)tint.set(0xf9f1d6).multiplyScalar(1.66)
  if(row){
    tint.set(s===24731.7?0xf1f7ff:0xffea9e).multiplyScalar(1.62)
    paint.set(s===24731.7?0x842019:0x525c45)
  }
  const low=tint.clone().multiplyScalar(.61)
  for (const d of [0,depth]) {
    if(d)face.quad(pt(left,bottom,d),pt(right,bottom,d),pt(right,eave,d),pt(left,eave,d),tint,length/2,(eave-bottom)/2,0,0,low)
    box(0,eave-.178,d,length,.175,.143,stone)
    box(0,eave-.09,d,length,.115,.23,grey)
    if(!d)batch.trim.line(pt(left,eave-.136,-.178),pt(right,eave-.136,-.178),.072,black,.072,9)
  }
  for(const t of [left,right]){
    if((!terrace||s<39||plot?.stair)&&t===left&&!hip&&![15932.7,24456.2,27717.5,29704,33107.4,33145.7,33203.2,33218.7,33263.8,33321.7,33456.2,33509.6,34188.3,36726].includes(s))gable(batch,t,pt,box,eave,roof,depth,windowPaint,tint,extra,s===29617.5||plot?.stair)
    if(s===33509.6&&t===right)gable(batch,t,pt,box,eave,roof,depth,white,tint,extra,false,true)
    if(s===31025&&t===right){
      const d=depth*.47
      for(const y of [.72,3.82]){
        box(t+.023,y,d,.06,1.29,.93,black)
        for(const i of [-1,1])box(t+.064,y,d+i*.433,.094,1.27,.066,grey)
        for(const h of [-.09,1.29])box(t+.082,y+h,d,.201,.127,1.24,stone)
        const pane=(u,h)=>pt(t+.091,y+h,d+u)
        batch.window.quad(pane(-.39,.04),pane(.39,.04),pane(.39,1.23),pane(-.39,1.23),grey)
        box(t+.099,y+.6,d,.059,.061,.834,grey)
      }
      box(t+.079,2.55,d,.134,.78,3.77,grey)
      const sign=(u,h)=>pt(t+.154,h,d+u)
      batch.sign.quad(sign(-1.86,2.59),sign(1.86,2.59),sign(1.86,3.29),sign(-1.86,3.29),
        color(0xe5c96d),456/2048,46/2048,1564/2048,470/2048)
    }
    if(sarahs&&t===right){
      box(t+.026,3.51,1.28,.046,1.42,1.15,black)
      batch.window.quad(pt(t+.052,3.51,.71),pt(t+.052,3.51,1.85),pt(t+.052,4.93,1.85),pt(t+.052,4.93,.71),grey)
      for(const d of [.71,1.09,1.47,1.85])box(t+.071,3.51,d,.063,1.42,.048,white)
      for(const y of [3.5,4.22,4.93])box(t+.076,y,1.28,.079,.066,1.21,white)
      box(t+.085,3.39,1.28,.197,.115,1.36,stone)
      const slate=color(0x4c4d52)
      box(t+.029,-.38,depth*.5,.054,3.07,depth,slate)
      for(let h=.087;h<2.68;h+=.17){
        box(t+.072,h,depth*.5,.038,.156,depth,slate,black)
      }
      box(t+.091,2.682,depth*.5,.176,.079,depth,grey)
    }
    if(elmville&&t===right)elmvilleWindows(batch,pt,box,t)
    if(s===33203.2||s===33263.8||!terrace&&!elmville&&!sarahs&&Math.sin(s*6.32)>.042){
      const cut=rng(Math.floor(s*36363))
      const rock=s===33203.2?color(0x9c513a):bare?color(0xa69e91):tint.clone().multiplyScalar(.803+cut()*.256)
      const direction=Math.sign(t)
      const count=Math.round((eave+.53)/.336)
      const h=(eave+.531)/count
      for(let j=0;j<count;j++){
        const y=eave-.561-h*j
        const u=j%2?.263:.405,d=j%2?.496:.284
        const shade=rock.clone().multiplyScalar(.79+cut()*.236)
        box(t-direction*(u*.5-.027),y,-.021,u,h-.017,.052,shade)
        box(t+.012*direction,y,d*.5-.036,.063,h-.018,d,shade)
      }
    }
    if(!row&&s!==33509.6&&side>0&&t===right&&Math.sin(s*.61)>.5){
      // Exposed gables facing the oncoming camera. Recessed glazing,
      // old rainwater goods and a cable drop.
      const pipe=color(0x292d28),putty=color(0xe7dbc1)
      const x=t+.063
      const z=depth*.45,y=1.15
      box(x,y,z,.116,1.36,1.073,grey)
      box(x+.061,y+.064,z,.044,1.221,.937,color(0x20272c))
      for(const i of [-1,0,1]){
        box(x+.089,y,z+i*.476,.058,1.36,i?.074:.037,putty)
        box(x+.093,y+.64+i*.633,z,.067,.061,1.045,putty)
      }
      box(x+.12,y-.127,z,.34,.137,1.256,stone,grey)
      box(x+.06,y+1.35,z,.19,.168,1.245,stone,grey)
      const a=pt(x+.029,.18,.275),b=pt(x+.029,eave-.18,.275)
      batch.trim.line(a,b,.054,pipe,.054,9)
      batch.trim.line(b,pt(x,eave-.136,-.178),.057,pipe)
      for(let h=.25;h<eave-.34;h+=1.48)box(x,h,.275,.19,.063,.18,grey)
      box(x+.049,.25,depth*.71,.182,.484,.394,color(0x747568))
      for(let n=0;n<8;n++){
        const cable=u=>pt(x+.053,eave-.285-.17*Math.sin(Math.PI*u),.31+u*depth*.92)
        batch.trim.line(cable(n/8),cable((n+1)/8),.011,pipe)
      }
    }
    // Keep the same courses and tangent direction across the entire gable.
    const base=face.vertices.length/3
    const endTint=(s===32109.7||s===32264.3||s===36726)&&t===left?tint.clone().multiplyScalar(4.35):tint
    face.quad(pt(t,bottom),pt(t,bottom,depth),pt(t,eave,depth),pt(t,eave),endTint,depth/2,(eave-bottom)/2,0,0,low)
    const middle=depth*.5
    if(!hip){
      face.vertex(pt(t,eave+roof,middle),endTint,middle*.5,(eave+roof-bottom)*.5)
      face.index.push(base+3,base+2,base+4)
      for(const d of [0,depth]){
        const over=t+Math.sign(t)*.17
        batch.trim.line(pt(over,eave-.09,d),pt(over,eave+roof,middle),.076,grey)
      }
    }
    const stack=plot?!hip&&s!==33509.6&&s!==34188.3&&s!==34325.1&&(t===left||plot.stacks===2||s===31902.9||s===31842.4||s===32494.9||s===32682.6||s===33203.2||s===33218.7||s===33263.8||s===33321.7||s===33456.2):sarahs||s===16471.9||s===31736.35||s===31025||s===31059.8||ballacaley||elmville||s===28811.2||s===29617.5||s===30375.7||(hip?t===left:ballaugh?t===right:terrace?t===left||!row&&s>50:random()<.75)
    if(stack) {
      const chimney=sarahs&&t===left?-1.24:t-Math.sign(t)*(.345+hip)
      const chimneyTint=tint.clone().multiplyScalar(sarahs||plot?.stacks===2?1:.583+.272*Math.cos(s*.472))
      face.box(pt(chimney,eave+roof-.93,depth*.5),.94,2.16,.59,a,chimneyTint,tint)
      box(chimney,eave+roof-.42,depth*.5,.64,.479,1.014,grey,black)
      box(chimney,eave+roof+1.19,depth*.5,.74,.14,1.08,grey)
      box(chimney,eave+roof+1.31,depth*.5,.68,.06,1.02,stone)
      for(const d of terrace||plot?.stacks===2||Math.cos(s+t)<.19?[-.207,.207]:[-.27,0,.27]){
        const dh=between(1.614,1.93)+(terrace?.247:0)
        const terra=color(pick([0xb27d54,0xd8bc92,0x814a36,0x8d7562]))
        batch.trim.line(pt(chimney,eave+roof+1.34,depth*.5+d),pt(chimney,eave+roof+dh,depth*.5+d),.105,terra,.085,9)
        batch.trim.line(pt(chimney,eave+roof+dh-.074,depth*.5+d),pt(chimney,eave+roof+dh,depth*.5+d),.112,terra,.103,12)
        batch.trim.line(pt(chimney,eave+roof+dh-.164,depth*.5+d),pt(chimney,eave+roof+dh-.138,depth*.5+d),.097,grey,.099,12)
      }
    }
  }
  const slate=plot?.slate?color(plot.slate):s===30999?color(0x983d34):hip?color(0x888f96):color(s===27789.4||s===27810.8||s===23170.5||s===23891||s===24456.2||s>520&&s<1170&&Math.cos(s*1.52)>.17?0xd6815e:0xa1a5ad).multiplyScalar(between(.6,1))
  if(s===32682.6||s===34188.3){
    const t=s===32682.6?length*.1:0
    face.box(pt(t,eave+roof-.84,depth*.5),1.08,1.91,.73,a,tint)
    box(t,eave+roof+1.06,depth*.5,.85,.13,1.22,grey)
    for(const d of [-.24,.24])batch.trim.line(pt(t,eave+roof+1.18,depth*.5+d),pt(t,eave+roof+1.66,depth*.5+d),.13,black)
  }
  if(s===34188.3)slate.set(0xd5d1cc).multiplyScalar(1.36)
  if(s===32494.9)slate.set(0xdde4eb).multiplyScalar(1.39)
  const ridgeEnd=hip?right-hip:right+.18
  if(hip)for(const side of [-1,1]){
    const end=side*(right+.18),peak=pt(side*ridgeEnd,eave+roof,depth*.5)
    batch.roof.quad(pt(end,eave-.15,-.21),pt(end,eave-.15,depth+.21),peak,peak,slate,depth/2.6,1.8)
  }
  for(const d of [-.21,depth+.21]){
    if(d<0&&Math.abs(x)-depth*.5<width(s)+1.8){
      // The eye passes close enough to see the lapped edges of these slates.
      const rand=rng(381)
      const rows=Math.ceil((depth*.5-d)/.164)
      for(let j=0;j<rows;j++){
        const base=j/rows,top=(j+1.19)/rows
        let u=left-.18
        while(u<right+.18){
          const v=Math.min(right+.18,u+.232+rand()*.16)
          const overlap=.019+rand()*.013
          const tint=slate.clone().multiplyScalar(.923+.703*rand())
          const tile=(x,f,y=0)=>pt(x,eave-.15+(roof+.15)*f+y,mix(d,depth*.5,f))
          const p=tile(u,base,overlap),q=tile(v,base,overlap)
          batch.roof.quad(p,q,tile(v,top),tile(u,top),tint,(v-u)*.64,.177,u*.64,j*.16)
          batch.trim.quad(tile(u,base),tile(v,base),q,p,grey,1,1,0,0,black)
          u=v
        }
      }
      for(const t of [right-.34,right+.05]){
        const end=(f,h)=>pt(t,eave-.16+(roof+.15)*f+h,mix(d,depth*.5,f))
        batch.roof.quad(end(0,0),end(1,0),end(1,.176),end(0,.176),stone,2.44,.122)
      }
      for(let j=0;j<11;j++){
        const p=(f,x,y)=>pt(right+x,eave+.014+(roof+.15)*f+y,mix(d,depth*.5,f))
        const l=j/11,r=(j+1)/11
        batch.roof.quad(p(l,-.35,.023),p(l,.066,.023),p(r,.066,0),p(r,-.35,0),stone,.35,.337,j*.483,.5)
      }
      continue
    }
    batch.roof.quad(pt(left-.18,eave-.15,d),pt(right+.18,eave-.15,d),pt(ridgeEnd,eave+roof,depth*.5),pt(-ridgeEnd,eave+roof,depth*.5),slate,length/2.6,1.8)
  }
  batch.trim.line(pt(-ridgeEnd,eave+roof,depth*.5),pt(ridgeEnd,eave+roof,depth*.5),.115,grey)
  const ridge=[]
  for(let i=0;i<=8;i++)ridge.push(...pt(mix(left+hip,right-hip,i/8),eave+roof,depth*.5))
  batch.roof.ridges.push(new Float32Array(ridge))
  const hasDormer=s===28328||s>24031&&s<24079||roof>1.97&&Math.cos(s*1.427)>(stories===1?-.21:.59)
  const plainRoof=plot||s===16471.9||s>=31690&&s<=31747||s>=31004&&s<=31065||ballacaley||s===30616.8||elmville||ballaugh||s>=27700&&s<=27845||[28699.9,28811.2,29617.5,29692.2,29704,30375.7].includes(s)
  if(s===33509.6){
    dormer(batch,pt,box,3.69,eave,roof,depth,white,1.84)
  }else if(s===32127.4||s===32294.4)dormer(batch,pt,box,0,eave,roof,depth,black)
  else if(row?s===24731.7:hasDormer&&!plainRoof){
    for(const t of length>8.3?[-length*.238,length*.238]:[0])
      dormer(batch,pt,box,t,eave,roof,depth,windowPaint)
  }
  // Keep the flagstones on grade, even as the adjacent houses step up the hill.
  if(Math.abs(x)-depth*.5<width(s)+2.2)for(let t=left;t<right;t+=.15+extra()*.69){
    const y=slope(t)+.036
    sprig(batch.trim,pt,t,y,-.066,.028+extra()*.053,extra)
  }
  const curb=.095
  for(let t=left;t<right;t+=.932){
    const end=Math.min(t+.932,right)
    const h=.206+.058*Math.sin(s+t*.73)
    batch.paving.quad(pt(t,slope(t),-.013),pt(end,slope(end),-.013),
      pt(end,slope(end)+h,-.013),pt(t,slope(t)+h,-.013),stone,.714,.193,t,0,grey)
  }
  const pipes=[left+.117,right-.112]
  if(s===32682.6)pipes.push(length*.1)
  if(ballacaley)pipes.push(length/14)
  for(const t of pipes) {
    const h=slope(t)
    const pipe=black
    batch.trim.line(pt(t,h+.16,-.064),pt(t,eave-.225,-.064),.052,pipe,.054,9)
    batch.trim.line(pt(t,eave-.225,-.064),pt(t,eave-.157,-.178),.052,pipe)
    batch.trim.line(pt(t,h+.16,-.064),pt(t,h+.08,-.16),.051,pipe)
    for(let y=h+.34;y<eave-.3;y+=1.54) {
      batch.trim.line(pt(t,y,-.063),pt(t,y+.059,-.063),.061,grey,.062,9)
      box(t,y,-.043,.165,.037,.069,grey)
    }
  }
  if(s===31025){
    face.quad(pt(left,bottom),pt(right,bottom),pt(right,eave),pt(left,eave),tint,length*.66,(eave-bottom)*.66,0,0,low)
    for(const t of [right-2.2,right-7.6]){
      box(t,3.27,-.011,.36,.5,.034,black)
      box(t,3.73,-.028,.56,.15,.105,grey)
    }
  }else frontage(batch,pt,box,face,tint,paint,windowPaint,s,length,eave,stories,t=>curb+slope(t),bottom)
  if(s===33203.2)box(0,2.79,-.064,length,.14,.18,white)
  if(s===33263.8){
    // The gabled canopy stands on two square columns above the entrance.
    for(const sign of [-1,1]){
      const x=sign*2.02
      box(x,-.24,-1.72,.23,3.77,.24,white)
      box(x,3.28,-1.72,.37,.23,.39,shell)
      box(x,3.48,-.86,.27,.16,1.98,white)
      batch.trim.line(pt(x,2.89,-1.72),pt(x*.63,3.57,-1.72),.08,white,.08,4)
      batch.roof.quad(pt(x*1.15,3.54,-2.06),pt(0,4.98,-2.06),pt(0,4.98,.08),pt(x*1.15,3.54,.08),slate,1.46,1.19)
      batch.trim.line(pt(x*1.15,3.54,-2.06),pt(0,4.98,-2.06),.096,white,.096,4)
    }
    box(0,3.38,-1.79,4.47,.24,.34,shell)
    batch.parget.quad(pt(-2.22,3.56,-1.94),pt(2.22,3.56,-1.94),pt(.01,4.97,-1.94),pt(-.01,4.97,-1.94),tint,4.44,1.4)
    const vent=i=>pt(.242*Math.cos(i*TAU/16),4.14+.242*Math.sin(i*TAU/16),-1.98)
    for(let i=0;i<8;i++)batch.trim.quad(vent(i),vent(i+1),vent(15-i),vent(16-i),grey)
    for(let i=0;i<16;i++)batch.trim.line(vent(i),vent(i+1),.052,white)
  }
  if(plot?.veranda){
    const post=color(0x564d42)
    for(const t of [left+.15,0,right-.15])box(t,-.24,-1.54,.116,2.82,.124,post)
    box(0,2.47,-1.55,length,.173,.151,post)
    box(0,2.484,-.79,length,.064,1.57,shell)
    for(const t of [left+.058,right-.058])batch.trim.line(pt(t,2.5,-1.71),pt(t,2.92),.082,stone,.082,4)
    batch.roof.quad(pt(left,2.52,-1.74),pt(right,2.52,-1.74),pt(right,2.94),pt(left,2.94),slate,length*.56,.93)
  }
  if(s===31943.5){
    const t=left-.04,d=depth*.54
    box(t,.86,d,.086,1.27,2.05,black)
    for(const i of [-1,0,1])box(t-.063,.87,d+i*.99,.078,1.26,.084,white)
    for(const h of [.84,1.82,2.11])box(t-.075,h,d,.101,.07,2.05,white)
    batch.window.quad(pt(t-.05,.88,d-1),pt(t-.05,.88,d+1),pt(t-.05,2.13,d+1),pt(t-.05,2.13,d-1),grey)
  }
  if(s===31865.1){
    // Dentils below the eaves and the deep cornice over the last window.
    for(const [t,h,w] of [[0,eave-.24,length],[right-1.34,2.61,2.72]]){
      box(t,h,-.15,w,.133,.347,white)
      for(let i=.123;i<w;i+=.247)box(t-w*.5+i,h-.14,-.108,.092,.14,.211,shell)
    }
  }
  if(s===31016.4||s===32322.3)sulbyBay(batch,pt,eave,s===32322.3)
  if(row){
    if(s===24740.4)outsideSteps(batch,pt,box,right,a)
    const start=s===24736.3?left+1.34:s===24731.7?.94:left
    box((start+right)/2,-.27,-.31,right-start,.63,.58,shell,grey)
    for(let t=start+.09;t<right;t+=.13)sprig(batch.trim,pt,t,.335,-.34,.17+.141*extra(),extra)
  }
  if(s===28811.2){
    for(const t of [left,right])box(t,-.35,depth*.5,.032,.634,depth,black)
    box(0,-.35,-.01,length,.634,.043,black)
  }
  shopfront(batch,pt,box,s,side,length,eave)
  face.heights??=[]
  for(let j=start;j<face.vertices.length;j+=3){
    const t=dz*(face.vertices[j]-cx)-dx*(face.vertices[j+2]-cz)
    face.heights.push(face.vertices[j+1]-cy-slope(t)-curb)
  }
}
// Vinyl impact sleeves. Webbing compresses the foam at three heights and
// loose fabric puckers towards the vertical overlap.
function pad(batch,s,x,height,vinyl,radius=.241,taper=0) {
  const seed=.42*s
  const foot=ground(s,x)
  const base=point(s,x,foot-.026)
  const top=point(s,x,foot+height)
  const fabric=vinyl??color(s===27602?0x143a77:s===27733.93||s===27737.9?0x252730:0xd5211a).multiplyScalar(.637+.14*Math.cos(s))
  const straps=[.181,.566,.951]
  const cinch=(u,v)=>v+.006*Math.cos(u*TAU+seed)+.002*Math.sin(u*TAU*3+v)
  const cross=(u,v,wrap=0)=>{
    const a=u*TAU+.168*Math.sin(s)
    const seam=.5+.038*Math.sin(v*10+s)
    const dist=Math.abs(u-seam)
    const pull=Math.min(...straps.map(k=>Math.abs(cinch(u,v)-k)))
    const fold=40*v+3*Math.sin(4*a+v*13)+4.64*Math.cos(3*a-seed)
    const crease=(.5+.5*Math.cos(fold))**2
    let r=radius-v*taper-.026*Math.exp(-126*pull)-.015*Math.exp(-625*pull*pull)
      +.011*Math.sin(4*a+v*2.11)+.006*Math.cos(a*3-v*10)-.018*crease*(.56+.44*Math.cos(a+seed+11*v))
      +.01*Math.exp(-2401*dist*dist)+wrap
    if(v>.979)r*=1-.47*((v-.979)/.021)**2
    return [mix(base[0],top[0],v)+r*Math.sin(a),mix(base[1],top[1],v)+.004*Math.cos(fold),mix(base[2],top[2],v)+r*Math.cos(a)]
  }
  const b=batch.pads
  for(let k=0;k<=110;k++){
    const v=k/110
    for(let j=0;j<=44;j++){
      const u=j/44
      const dist=Math.min(...straps.map(t=>Math.abs(cinch(u,v)-t)))
      const tint=fabric.clone().multiplyScalar((.986+.041*Math.sin(u*57+v*22))*(1-.36*Math.exp(-34*dist))*(.72+.28*Math.min(1.,v*5)))
      const index=b.vertices.length/3
      b.vertex(cross(u,v),tint,u+.19,v)
      if(j&&k)b.index.push(index-46,index-45,index,index-46,index,index-1)
    }
  }
  const webbing=color(0x332e24)
  for(const v of straps){
    const strap=(u,t)=>cross(u,2*v-cinch(u,v)+t,.012)
    for(let j=0;j<60;j++){
      const a=j/60,b=(j+1)/60
      batch.trim.quad(strap(a,-.009),strap(b,-.009),strap(b,.009),strap(a,.009),webbing)
    }
  }
  for(const u of [.013,.492]){
    const seam=v=>cross(u+.019*Math.sin(10*v+s),v,.002)
    for(let j=0;j<58;j++)batch.trim.line(seam(j/58),seam((j+1)/58),.0056,color(0xa83906),.0056,5)
  }
}


// Runoff marks begin at pavement height. Pass the height from each
// house's own sloping foundations so stains cross the courses of stone.
function weather(material,maps,key){
  const previous=material.onBeforeCompile
  material.customProgramCacheKey=()=>key+'-render'
  material.onBeforeCompile=shader=>{
    previous.call(material,shader)
    shader.uniforms.salt={value:maps.damage}
    shader.uniforms.film={value:maps.moss}
    const coords='varying vec3 wallCoord; flat varying vec2 wallAxis;\n'
    shader.vertexShader='attribute float wallHeight; '+coords+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      wallCoord=vec3(position.x,wallHeight,position.z);
      // Project onto the nearest of four horizontal axes. Snapping keeps
      // stains aligned across adjacent faces even far from the origin.
      vec2 n=abs(normal.xz);
      wallAxis=n.x<n.y*.414214?vec2(1.,0.):n.y<n.x*.414214?vec2(0.,1.)
        :vec2(.707107,-sign(normal.x*normal.z)*.707107);
      if(abs(normal.y)>.8)wallAxis=vec2(0.);
    `)
    shader.fragmentShader='uniform sampler2D salt,film; '+coords+shader.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvWall=wallAxis==vec2(0.)?wallCoord.xz:vec2(dot(wallCoord.xz,wallAxis),wallCoord.y);
      float wet=texture2D(film,uvWall*vec2(.35,.529)).r;
      float chalk=texture2D(salt,uvWall*vec2(.444,.31),-.47).r;
      float fleck=texture2D(film,uvWall*vec2(1.41,1.243),-.37).r;
      float vertical=texture2D(salt,uvWall*vec2(.817,.12)).r;
      float drip=1.-smoothstep(.022,.071,vertical);
      float dirt=smoothstep(.021,.154,wet+.58*chalk);
      float seep=smoothstep(.103,.212,vertical+.61*wet+.15*fleck);
      float capillary=1.-smoothstep(.062,.658,wallCoord.y+1.18*wet+.674*fleck-.37*seep-.22*drip-.06*dirt);
      float paintChip=smoothstep(.021,.119,.185-chalk-.61*fleck+.025*drip);

      // Windblown salt and the long vertical marks left by leaking gutters.
      float wash=texture2D(film,uvWall*vec2(.123,.154)+.46).g;
      float trail=texture2D(salt,uvWall*vec2(1.42,.043)+.41).r;
      float mildew=smoothstep(.059,.206,wash+.37*wet+.36*trail-.21*chalk);
      float stain=(.54+.46*drip)*(.5+.5*paintChip)*mildew;
      diffuseColor.rgb*=vec3(1.041,1.025,1.)-vec3(.474,.442,.512)*stain;

      float flood=1.-smoothstep(.027,.083,wallCoord.y+.19*chalk);
      diffuseColor.rgb*=vec3(.931+.195*wet)-vec3(.372,.425,.504)*(drip+.49*seep)*paintChip;
      diffuseColor.rgb*=1.-vec3(.703,.758,.864)*capillary*(.264+.674*paintChip+.18*(1.-dirt))-.098*flood;
    `)
  }
}


function distantHouse(batch,s,x,length,depth,a,levels,kind,{centre:[px,y,pz],bottom}){
  const c=Math.cos(a),sn=Math.sin(a)
  const pt=(d,h,u)=>[px+d*c+u*sn,y+h,pz+d*sn-u*c]
  const w=depth*.5,l=length*.5
  const {trim,parget}=batch
  if(kind===7){
    // Freestanding canopies have open sides and a column on each island.
    trim.box(pt(0,4.32,0),depth,.58,length,a,white,stone)
    const band=s===24163.4?.45:.14
    trim.box(pt(0,4.91-band,0),depth+.06,band,length+.06,a,s===24163.4?color(0xc94421):red)
    for(const t of [-l*.59,l*.59])for(const d of w>6?[-w*.51,w*.51]:[0]){
      trim.box(pt(d,-.44,t),.48,4.84,.58,a,shell,grey)
      trim.box(pt(d,-.34,t),1.46,.63,3.9,a,stone,grey)
      trim.box(pt(d,.29,t+.8),.66,1.73,.83,a,white,grey)
      trim.box(pt(d,1.83,t+.8),.71,.27,.91,a,red)
      for(const side of [-1,1]){
        trim.box(pt(d+side*.337,1.19,t+.8),.043,.57,.71,a,black)
        trim.box(pt(d+side*.362,1.41,t+.8),.018,.19,.46,a,shell)
        const hose=h=>pt(d+side*(.36+.23*Math.sin(h*1.8)),h,t+.49)
        for(let j=1;j<8;j++)trim.line(hose(j*.23),hose((j+1)*.23),.022,black)
      }
    }
    return
  }
  const shed=kind===1||kind===0&&depth*length<26
  const mill=kind===2||s>3060&&s<3340&&x>0
  const seed=rng(311+Math.round(s*10))
  const lambfell=s===16456.3||s===16498.7||s===16510.4||s===16515.5
  const barn=s===28680.6||lambfell
  const workshop=mill&&s>30265&&s<30337
  const roof=barn?1.58:shed?Math.min(.92,w*.54):mill?Math.min(2.21,w*.216):Math.min(3.6,w*(.43+.24*seed()))
  const eave=s===16510.4?4.21:barn?3.26:workshop?4.13:s===24166.3?4.32:shed?2.33:mill?5.26:levels*2.88+.22
  const tint=lambfell?color(0xc0beba).multiplyScalar(2.28):s===15926.5?color(0x9b5c31):barn?color(0xcedfff).multiplyScalar(1.94):mill?color(0x98a29f):seed()<.24?color(0xd4ccbb):white
  const slate=lambfell?color(0x71726f):s===32141.5?color(0x858c92):workshop?color(s===30297.4?0xa57250:0x687279):mill?iron:seed()<.14?color(0xb66145):color(0x8f9397)
  const dark=color(0x293438)
  const base=Math.min(-3,bottom)
  const wall=barn?batch.stone:parget
  const first=wall.vertices.length/3
  wall.box(pt(0,base,0),depth,eave-base,length,a,tint,grey)
  for(const side of [-1,1]){
    const d=side*(w+.19)
    batch.roof.quad(pt(d,eave-.1,-l-.24),pt(d,eave-.1,l+.24),pt(0,eave+roof,l+.24),pt(0,eave+roof,-l-.24),
      slate,length/3,depth/4)
    wall.quad(pt(-w,eave-.1,side*l),pt(w,eave-.1,side*l),pt(0,eave+roof,side*l),pt(0,eave+roof,side*l),tint,depth,roof)
    trim.box(pt(d,eave-.21,0),.104,.129,length+.53,a,grey)
    trim.line(pt(d,eave-.13,side*(l+.24)),pt(0,eave+roof,side*(l+.24)),lambfell?.046:.074,lambfell?grey:shell)
  }
  if(barn){
    wall.heights??=[]
    for(let j=first;j<wall.vertices.length/3;j++){
      wall.heights.push(wall.vertices[j*3+1]-y)
      wall.uv[j*2]*=.54
      wall.uv[j*2+1]*=.54
    }
    if(lambfell){
      trim.line(pt(-w-.144,eave-.18,-l),pt(-w-.144,eave-.18,l),.085,iron)
      trim.line(pt(-w-.103,-.32,l-.23),pt(-w-.103,eave-.17,l-.23),.046,iron)
      if(s===16456.3){
        trim.box(pt(0,2.86,l+.06),.751,.96,.16,a,stone)
        trim.box(pt(0,2.96,l+.154),.62,.81,.047,a,dark)
      }
      if(s===16510.4){
        // The gable meets the footpath. The loft and lower bays open into the yard.
        const recess=color(0x151717),lintel=color(0x504f4d)
        for(const t of [-2.55,0,2.55]){
          trim.box(pt(-w-.027,-.16,t),.061,2.44,1.946,a,recess)
          trim.box(pt(-w-.112,2.28,t),.282,.224,2.239,a,lintel)
          trim.box(pt(-w-.027,2.88,t),.061,.974,.796,a,recess)
          trim.box(pt(-w-.116,2.801,t),.295,.115,1.01,a,grey)
          for(const d of [-1,1])
            trim.box(pt(-w-.113,-.29,t+.986*d),.259,2.57,.194,a,lintel,iron)
        }
      }else{
        trim.box(pt(-w-.044,-.44,0),.118,3.16,3.55,a,iron)
        for(let i=-8;i<=8;i++)trim.box(pt(-w-.108,-.36,i*.2),.048,2.98,.181,a,dark)
        trim.box(pt(-w-.044,2.71,0),.227,.153,3.93,a,stone)
      }
      return
    }
    // The stone barn presents a blank wall to the apex. Its doors face the yard.
    trim.line(pt(w+.19,eave-.15,-l-.28),pt(w+.19,eave-.15,l+.28),.095,iron)
    for(const t of [l-.13,-l+.13])trim.line(pt(w+.126,-.21,t),pt(w+.126,eave-.16,t),.052,grey)
  }
  const face=barn?-1:-Math.sign(x)
  const box=(t,h,width,height,thickness,paint,offset=0)=>
    trim.box(pt(face*(w+offset),h,t),thickness,height,width,a,paint)
  if(s===15926.5){
    box(0,-.36,1.66,2.35,.13,dark)
    for(const d of [-.87,.87])box(d,-.31,.132,2.52,.145,tint,.145)
    box(0,1.98,1.87,.147,.133,tint,.112)
    return
  }
  if(shed||mill){
    const bays=mill?Math.max(1,Math.floor(length/7.5)):s===32141.5?4:1
    const garage=s===28829.8
    const door=Math.min(mill?3.88:bays>1?3.45:garage?3.82:2.47,length/bays-.44)
    const top=workshop?3.04:mill?3.77:1.98
    for(let i=0;i<bays;i++){
      const t=(i+.5)*length/bays-l
      box(t,-.65,door+.21,top+.81,.18,garage?shell:grey)
      box(t,-.46,door,top+.46,.12,garage?color(0x75362d):workshop?shell:iron,.058)
      for(let h=.26;h<top;h+=.227)box(t,h,door,.036,.05,garage?color(0x4d231c):grey,.126)
      if(mill&&!workshop)box(t,top+.34,door+.68,.83,.216,dark)
    }
    if(mill)for(let t=-l+.16;t<l;t+=.63){
      box(t,top+.02,.063,eave-top-.09,.126,shell)
    }
    return
  }
  if(kind===9){
    const fascia=color(s===23723?0x262928:s>38000?0x24425a:0x9b3429)
    box(0,2.77,length+.26,.73,.63,fascia,.14)
    box(0,3.51,length+.37,.094,.77,shell,.19)
    const bays=Math.max(3,Math.round(length/2.32))
    const width=length/bays
    for(let i=0;i<bays;i++){
      const t=(i+.5)*width-l,h=i===Math.floor(bays/2)?0:.37
      const pane=(u,v)=>pt(face*(w+.123),v,t+u*width)
      box(t,h,width,2.75-h,.199,dark)
      batch.window.quad(pane(-.5,h),pane(.5,h),pane(.5,2.74),pane(-.5,2.74),color(0x7897a3))
      box(t-width*.5,h,.143,2.79-h,.31,shell,.097)
      box(t,2.12,width,.086,.264,white,.074)
    }
  }
  const n=Math.max(1,Math.floor(length/2.94))
  const pitch=length/n
  const glass=color(0x718391)
  const frame=seed()<.3?stone:white
  // Gables face the rider along the straight. Recess the glazing
  // behind a painted sash and carry a downpipe from the eaves.
  const edge=face*(w-.22)
  trim.line(pt(edge,-.61,-l-.08),pt(edge,eave,-l-.08),.054,grey)
  if(w>2.4&&seed()>.23){
    const offset=face*w*.32
    for(let j=0;j<levels;j++){
      const z=-l-.083,h=.87+j*2.89
      trim.box(pt(offset,h,z),1.4,1.52,.17,a,frame)
      trim.box(pt(offset,h+.073,z-.094),1.24,1.37,.046,a,dark)
      const pane=(d,v)=>pt(offset+d,h+v,z-.133)
      batch.window.quad(pane(-.61,.08),pane(.61,.08),pane(.61,1.43),pane(-.61,1.43),glass)
      trim.box(pt(offset,h+.78,z-.15),1.24,.085,.07,a,frame)
      trim.box(pt(offset,h-.09,z),1.57,.14,.41,a,stone)
    }
  }
  for(let i=0;i<n;i++){
    const t=(i+.5)*pitch-l
    for(let j=kind===9?1:0;j<levels;j++){
      const entry=j===0&&i===Math.floor(n/2)
      const base=entry?-.24:.81+j*2.89
      const high=entry?2.56:1.39
      const span=entry?1.01:Math.min(1.38,pitch*.56)
      box(t,base-.081,span+.21,high+.16,.163,frame)
      box(t,base,span,high,.108,entry?grey:dark,.052)
      if(entry)continue
      const pane=(u,v)=>pt(face*(w+.113),base+v*high,t+u*span)
      batch.window.quad(pane(-.5,0),pane(.5,0),pane(.5,1),pane(-.5,1),glass)
      box(t,base,.059,high,.071,frame,.137)
      box(t,base+high*.57,span,.067,.075,frame,.137)
      box(t,base-.135,span+.34,.12,.352,stone,.095)
    }
  }
  if(kind!==4&&kind!==9){
    const t=.71*l
    parget.box(pt(0,eave+roof-.74,t),.81,1.69,.92,a,tint)
    trim.box(pt(0,eave+roof+.84,t),.93,.19,1.08,a,grey)
    for(const d of [-.18,.18])trim.box(pt(d,eave+roof+1,t),.24,.5,.24,a,color(0x984d36))
  }
  if(kind===4){
    const tow=pt(0,0,-l+2.65)
    batch.ashlar.box(tow,6,18,6,a,color(0xaaa799),grey)
    for(const i of [-1,1])for(const j of [-1,1])
      batch.ashlar.box(pt(i*2.67,16,-l+2.65+j*2.67),.89,3.52,.89,a,stone)
    for(const i of [-1,1])for(const j of [-1,0,1])
      batch.trim.box(pt(i*3.01,13,-l+2.65+j*.87),.17,3.08,.62,a,black)
  }
}

// The two branches of Station Road pass either side of a planted island.
function stationRoad({trim,paving,ashlar,parget}){
  const pt=(s,h,d)=>{
    const x=-width(s)-d
    return point(s,x,h+ground(s,x))
  }
  const outline=[[27653,.53],[27654,.36],[27662.7,.36],[27663.13,.71],[27662.91,1.28],
    [27658.7,3.81],[27654.11,6.04],[27653.18,5.88],[27652.71,5.13],[27652.54,1.33]]
  const centre=pt(27656,.145,2.45),lawn=color(0x98a751).multiplyScalar(4.35)
  let count=0
  for(let i=0;i<outline.length;i++){
    const [s,d]=outline[i],[u,r]=outline[(i+1)%outline.length]
    const n=Math.ceil(Math.hypot(u-s,r-d)/.79)
    const p=(j,h,inset=0)=>pt(mix(mix(s,u,j/n),27656,inset),h,mix(mix(d,r,j/n),2.45,inset))
    for(let j=0;j<n;j++){
      const tint=count++%2?white:black
      trim.quad(p(j,-.08),p(j+1,-.08),p(j+1,.168),p(j,.168),tint,1,1,0,0,grey)
      trim.quad(p(j,.168),p(j+1,.168),p(j+1,.164,.068),p(j,.164,.068),tint)
      paving.quad(p(j,.164,.068),p(j+1,.164,.068),centre,centre,lawn,.47,1.33,j*.47)
    }
  }
  const plants=rng(370)
  for(const [s,d,span] of [[27655.48,1.52,3.46],[27659.62,1.24,2.87],[27654.74,3.74,1.76]]){
    const a=heading(s)
    ashlar.box(pt(s,.047,d),1.07,.438,span,a,stone,grey)
    trim.box(pt(s,.475,d),1.11,.069,span+.08,a,shell)
    trim.box(pt(s,.532,d),.871,.027,span-.14,a,color(0x3b3525))
    for(let i=0;i<span*6;i++){
      const t=s+plants()*(span-.37)-span*.5+.185,x=d+plants()*.694-.347
      sprig(trim,pt,t,.547,x,.156+.127*plants(),plants)
      sprig(trim,pt,t,.685,x,.12,plants,[0xe3aa29,0xd94a18,0xffe587][i%3])
    }
  }
  // The white garden wall turns away from the kerb towards the junction.
  const wash=white.clone().multiplyScalar(1.71)
  for(const [start,end] of [[27666.4,27675.2],[27677,27684.3],[27686.35,27692.1],[27694.2,27699.5]]){
    const line=(s,h,d)=>pt(s,h,stationGarden(s)+d)
    for(let s=start;s<end;s+=.85){
      const t=Math.min(s+.85,end)
      const panel=(a,b,d,e,tint)=>parget.quad(line(s,a,d),line(t,a,d),line(t,b,e),line(s,b,e),tint,t-s,.61,s,0,shell)
      panel(-.09,.572,-.128,-.128,wash)
      panel(.572,.572,-.162,.162,wash)
      panel(.572,-.09,.128,.128,stone)
      if(s>27679&&s<27690) sprig(trim,pt,s,.125,stationGarden(s)+.55,.59,plants)
    }
    for(const s of [start,end]){
      parget.box(line(s,-.124,0),.382,.881,.412,heading(s),wash,shell)
      trim.box(line(s,.741,0),.454,.081,.479,heading(s),stone,grey)
    }
  }
  for(const [from,to] of [[27643.6,27652.2],[27664.2,27676]]){
    for(let s=from;s<to-.6;s+=1.25){
      trim.quad(pt(s,.029,.154),pt(s+.695,.029,.154),pt(s+.695,.029,.33),pt(s,.029,.33),white)
    }
  }
}

// The opening behind the last blue packs leads into the walled garden.
function ballaughGate(batch){
  const {trim,parget}=batch
  const p=(s,h,d=0)=>point(s,-width(s)-2.18-d,h)
  const wood=rng(711),hinge=color(0x313330)
  for(let i=0;i<37;i++){
    const s=27726.57+i*.2
    const board=color(0x855137).multiplyScalar(.74+wood()*.51)
    trim.box(p(s,.068),.1,1.602+wood()*.109,.19,heading(s),board,grey)
  }
  for(const s of [27726.6,27730.8,27733.93,27737.9]){
    const angle=heading(s)
    parget.box(p(s,-.178),.56,1.942,.552,angle,iron,grey)
    trim.box(p(s,1.714),.629,.114,.646,angle,grey)
    if(s<27733)continue
    pad(batch,s,-width(s)-1.75,1.48)
  }
  for(const h of [.246,.39,1.194])trim.line(p(27734.1,h),p(27737.83,h),.034,hinge)
  for(let j=0;j<25;j++){
    const s=27734.25+j*.14
    const cap=1.198+.264*Math.sin(j*Math.PI/24)
    trim.line(p(s,.245),p(s,cap),.014,hinge)
    trim.line(p(s,cap-.02),p(s,cap+.1),.038,hinge,.002,4)
  }
}

function driveGate({parget,trim},{from,to,side,d,timber,half,r}){
  const s=(from+to)/2,a=heading(s)
  const p=(t,y,v=d)=>point(t,side*(width(t)+v),y)
  const frame=timber?color(0x725841):white
  const height=timber?1.26:1.53
  for(const dir of [-1,1]){
    const t=s+dir*(half+r)
    const wall=timber?trim:parget
    wall.box(p(t,-.21),2*r,height+.21,2*r,a,frame)
    trim.box(p(t,height),2*r+.056,.061,2*r+.056,a,grey)
    for(const h of [.28,.96])trim.line(p(t,h),p(s+dir*half,h,d+.63),.054,grey)
    if(!timber){
      const span=(to-from)/2-half
      parget.box(p(s+dir*(half+span/2),-.25),.336,1.44,span,a,frame)
    }
  }
  const wood=timber?color(0x82654e):color(0xe8e7dc)
  const gate=(u,h)=>p(s+u,h,d+.63)
  for(let i=0;i<=4;i++){
    const h=.221+.208*i
    trim.line(gate(-half,h),gate(half,h),.071,wood,.071,4)
  }
  for(const u of [-half,0,half])trim.line(gate(u,.043),gate(u,1.19),.093,frame,.093,4)
  for(const u of [-half,half])trim.line(gate(u,.221),gate(0,1.053),.051,frame,.051,4)
}

function street(batch,side,from,to,skew,heights){
  const s=(from+to)/2,half=(to-from)/2
  const drive=glenDrives.find(g=>side===g.side&&s>g.from&&s<g.to)
  if(drive)return driveGate(batch,drive)
  if(side<0&&s>2096&&s<2171)return // Both mini-roundabouts share the main carriageway markings.
  if(side>0&&s===2796||side<0&&s>2934&&s<2936)return // Braddan roundabouts
  if(side<0&&s>34268&&s<34271){
    // Protective sleeves either side of the closure on the B14.
    for(const [t,paint] of [[34265.4,0xd02d20],[34273.3,0xf8c927]]){
      const x=-width(t)-2.82
      batch.trim.line(point(t,x,-.14),point(t,x,2.18),.053,grey)
      pad(batch,t,x,1.62,color(paint))
    }
  }
  if(side>0&&s>28001&&s<28008)return
  if(side<0&&(s>27640&&s<27677||s>27800&&s<27808))return
  if(side>0&&(s>15511&&s<15519||s>15596&&s<15640))return // Race panels close the drives.
  if(side<0&&s>24132&&s<24191)return // shared garage forecourt
  const p=(u,d,h)=>{
    const t=s+u+d*skew
    const x=side*(width(t)+d)
    return point(t,x,h+ground(t,x))
  }
  if(side>0&&s>35290&&s<35308){
    // Lezayre Church Road runs obliquely out of the turn. The closure
    // stands across that road, behind the grass triangle at its mouth.
    const norm=Math.hypot(1,skew)
    const rail=(u,y,d=0)=>p(u*norm,5.57-u*skew/norm+d,y)
    const yellow=color(0xf9b314)
    for(const dir of [-1,1]){
      const start=dir*3.16
      for(const y of [.18,1.13])batch.trim.line(rail(0,y),rail(start,y),.034,yellow)
      for(let j=0;j<=12;j++){
        const u=start*j/12
        batch.trim.line(rail(u,.18),rail(u,1.13),j%12?.016:.033,yellow)
      }
      for(const u of [start*.16,start*.86]){
        batch.trim.line(rail(u,.28),rail(u,-.09,-.17),.029,grey)
        batch.trim.line(rail(u,.28),rail(u,-.09,.17),.029,grey)
      }
    }
    for(const t of [35312.5,35317.4]){
      const post=y=>point(t,width(t)+2.16,y)
      batch.trim.line(post(-.15),post(.81),.077,white,.077,6)
      batch.trim.box(post(.55),.28,.29,.144,heading(t)+.18,white,stone)
      batch.trim.box(point(t-.079,width(t)+2.16,.63),.159,.11,.051,heading(t)+.18,iron)
    }
    return
  }
  if(side>0&&s>16477&&s<16484){
    const edge=half-.29
    for(const t of [-edge,edge]){
      batch.trim.box(p(t,1.86,-.31),.274,1.83,.269,heading(s),shell,grey)
      batch.trim.line(p(t*.93,1.86,.16),p(t*.93,1.86,1.34),.043,grey)
    }
    for(let i=0;i<6;i++){
      const y=.18+i*.224
      batch.trim.line(p(-edge,1.86,y),p(edge,1.86,y),.037,grey)
    }
    batch.trim.line(p(-edge,1.86,.18),p(edge,1.86,1.31),.047,grey)
    return
  }
  if(s>32848&&s<32944||s>33150&&s<33165||s>33370&&s<33378)return // Private drives on Lezayre Road.
  if(s>31875&&s<31970)return // Race barriers close the mill entrances and Kella Road.
  if(s>32172&&s<32182)return
  if(s>32520&&s<32554||s>32649&&s<32668)return // Roped access and marshal barriers before Ginger Hall.
  if(side<0&&s>32373&&s<32384){
    // Red chevrons across St Jude's Road point into the bridge.
    const {trim}=batch
    const span=half/4
    const face=(u,h)=>p(u,2.74,h)
    for(let i=0;i<8;i++){
      const a=-half+i*span,b=a+span-.017
      trim.line(p(a+.09,2.81,-.2),p(a+.09,2.81,1.14),.042,grey)
      trim.line(p(a+.09,2.81,.82),p(a+.09,3.44,.04),.035,iron)
      trim.quad(face(a,.13),face(b,.13),face(b,1.12),face(a,1.12),white)
      const stripe=(x,h)=>p(a+x*span,2.719,h)
      for(const h of [.134,1.116]){
        trim.quad(stripe(.14,h),stripe(.56,h),stripe(.89,.625),stripe(.47,.625),red)
      }
    }
    return
  }
  if(s>31744&&s<31809)return // The house drive leads into a pair of closed side roads.
  if(s>31432&&s<31445)return // Marshals guard the field gate.
  if(s>31260&&s<31291)return // Stone gateposts flank the two driveways.
  if(s>31018&&s<31080)return // Race barriers span the crossroads and hotel forecourt.
  if(side>0&&s>30598&&s<30600)return // The crowd barriers close Ballacaley Road.
  if(side<0&&s>29149&&s<29160){
    const {trim,sign}=batch
    // The B9 is closed off behind its stop line on race days.
    const yellow=color(0xf4c737)
    const post=(u,h)=>p(u,3.17,h)
    for(const u of [-3.57,0,3.57]){
      trim.line(post(u,-.27),post(u,1.11),.059,yellow)
      trim.line(post(u,.45),p(u,3.95,.044),.045,grey)
    }
    for(const h of [.33,.94])trim.line(post(-3.57,h),post(3.57,h),.061,yellow)
    const face=(u,v)=>p(3.95+u,1.89,v)
    trim.line(p(3.95,1.81,-.18),p(3.95,1.81,2.37),.054,iron)
    sign.quad(face(-.413,1.699),face(.413,1.699),face(.413,2.525),face(-.413,2.525),white,
      104/2048,104/2048,1544/2048,1272/2048)
    return
  }
  if(side>0&&s>49800&&s<49810){
    // The long painted island divides the Bungalow turn-off from
    // through traffic before the double give-way lines on the A14.
    const q=(u,d)=>{
      const t=s+u+d*skew
      const point=landPoint(heights,t,width(t)+d)
      point[1]+=.014
      return point
    }
    const line=(u,d,v,e,w)=>{
      const l=Math.hypot(u-v,d-e),x=w*(e-d)/l,y=w*(u-v)/l
      const n=Math.ceil(l/.72)
      let left=q(u-x,d-y),right=q(u+x,d+y)
      for(let i=1;i<=n;i++){
        const t=mix(u,v,i/n),k=mix(d,e,i/n)
        const a=q(t-x,k-y),b=q(t+x,k+y)
        const paint=white.clone().multiplyScalar(.471+.059*Math.sin(t*7.71+k))
        batch.trim.quad(left,a,b,right,paint)
        left=a
        right=b
      }
    }
    line(-25,.11,-6.38,5.38,.078)
    line(-25,.11,-6.38,.11,.078)
    line(-6.38,.11,-6.38,5.38,.078)
    for(let i=1;i<=8;i++){
      const t=-24.77+1.91*i,v=t+.343*i
      line(t,.144,v,.11+(v+25)*5.27/18.62,.093)
    }
    for(const d of [.164,.539])for(let i=0;i<10;i++){
      const u=-5.95+i*1.18
      line(u,d,u+.611,d,.102)
    }
    for(let d=3;d<14;d+=3)line(.18,d,.18,d+1.5,.066)
    line(-4.56,2.21,-1.13,2.21,.108)
    for(const u of [-4.56,-1.13])line(u,2.21,-2.85,6.76,.108)
    return
  }
  if(side>0&&s>2561&&s<2569)return // Marshals close the rugby ground entrance.
  for(let x=-half+.3;x<half-.52;x+=1.21)
    batch.trim.quad(p(x,.18,.022),p(x+.63,.18,.022),p(x+.63,.37,.022),p(x,.37,.022),white)
  if(side>0&&s>50906&&s<50917)return // B10 closed by air fence
  if(side>0&&s>27649&&s<27658){
    // The stop line crosses just the outbound lane of Ballaugh Glen Road.
    const mark=(u,d)=>p(u,d,.026)
    batch.trim.quad(mark(-3.41,.537),mark(0,.537),mark(0,.795),mark(-3.41,.795),white)
    batch.sign.quad(mark(-2.921,3.34),mark(-.297,3.34),mark(-.297,1.352),mark(-2.921,1.352),white,
      336/2048,86/2048,1048/2048,2/2048)
    return
  }
  for(const d of [3.6,3.94])batch.trim.line(p(-half+1.27,d,.94),p(half-1.27,d,.94),.043,d===3.6?white:red)
  for(const u of [1.27-half,0,half-1.27])batch.trim.line(p(u,3.6,-.12),p(u,3.6,1.18),.049,iron)
}

function lamp(batch,s,side,d=.59){
  const x=side*(width(s)+d)
  const p=(d,h)=>point(s,x-side*d,h)
  if(s<3050){
    const shaft=color(0xcfd1cd),aluminium=color(0x8b8a82),a=heading(s)
    batch.trim.line(p(0,0),p(0,7.35),.087,shaft,.046,9)
    batch.trim.line(p(0,1.82),p(0,1.87),.097,aluminium)
    batch.trim.line(p(0,7.35),p(.043,7.48),.046,shaft)
    batch.trim.line(p(.043,7.48),p(.156,7.55),.046,shaft)
    batch.trim.line(p(.156,7.55),p(.53,7.56),.041,shaft)
    batch.trim.box(p(.674,7.503),.67,.084,.28,a,aluminium)
    batch.trim.box(p(.596,7.586),.448,.036,.241,a,aluminium)
    batch.trim.box(p(.785,7.479),.39,.024,.243,a,white)
    if(s<2100)pad(batch,s,x,1.88)
    else batch.trim.line(p(0,0),p(0,1.42),.105,color(0x253c67),.089,9)
    return
  }
  const post=color(s===31086||s===31933?0x373940:0x949998)
  batch.trim.line(p(0,0),p(0,7.15),.086,post,.048,9)
  batch.trim.line(p(0,7.15),p(.29,7.52),.049,post)
  batch.trim.line(p(.29,7.52),p(1.14,7.65),.049,post)
  batch.trim.box(p(1.24,7.58),.73,.127,.285,heading(s),grey)
  batch.trim.box(p(1.28,7.56),.58,.042,.245,heading(s),white)
  if(s!==31086&&s!==31933)pad(batch,s,x,1.78)
}

export function village(maps,frontages){
  const mats={}
  for(const n of ['stone','moss','lime','slate']){
    mats[n]=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:maps[n],normalMap:maps[n+'N']??null,roughness:.91})
  }
  mats.sign=signPaint()
  mats.roof=mats.slate
  mats.pads=new T.MeshStandardMaterial({vertexColors:true,normalMap:maps.leatherN,normalScale:new T.Vector2(1.67,1.67),side:T.DoubleSide,roughness:.405})
  mats.paving=flags(maps)
  mats.window=glazing(maps)
  mats.lichen=masonry(maps)
  mats.lime.normalScale.set(2.8,2.8)
  mats.lime.onBeforeCompile=shader=>{
    shader.uniforms.mortar={value:maps.relief}
    shader.fragmentShader='uniform sampler2D mortar;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      vec2 uv=vMapUv+.135*texture2D(mortar,vMapUv*.243).rg;
      vec2 grainUV=mat2(.932,.362,-.362,.932)*uv*1.41;
      diffuseColor*=mix(texture2D(map,uv),texture2D(map,grainUV),.38);
      float relief=texture2D(mortar,uv*.698+.31).r;
      float fine=texture2D(mortar,grainUV*2.12).r;
      diffuseColor.rgb*=.661+.648*relief+.246*fine;`)
    .replace('#include <normal_fragment_maps>',`
      vec3 plaster=texture2D(normalMap,uv).xyz*2.-1.;
      normal=normalize(tbn*vec3(plaster.xy*normalScale,plaster.z));
    `)
  }
  // Thick limewash follows the shape of the stone underneath. The paint is
  // still rough where the outer coat has weathered through along the joints.
  mats.milk=mats.lime.clone()
  mats.milk.normalScale.set(1.84,1.84)
  mats.milk.onBeforeCompile=shader=>{
    shader.uniforms.raised={value:maps.relief}
    shader.uniforms.detail={value:maps.stoneN}
    shader.uniforms.wear={value:maps.moss}
    shader.fragmentShader='uniform sampler2D raised,detail,wear;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 uv=vMapUv+.067*texture2D(wear,vMapUv*.514).rg+.011*texture2D(wear,vMapUv*1.74).rg;
      uv+=.0062*sin(21.*vMapUv.yx+sin(31.*vMapUv));
      float bump=texture2D(raised,uv).r*.64+.36*texture2D(raised,uv*.81+vec2(.27,.61)).r;
      float a=texture2D(wear,vMapUv*.57).g;
      float chip=texture2D(wear,vMapUv*1.67).r;
      float flake=smoothstep(.018,.251,.467-bump-a*.574+chip*.801);
      diffuseColor.rgb*=mix(1.17+bump*.457+chip*.526,.08+chip*.82,flake);
    `)
    .replace('#include <normal_fragment_maps>',`
      vec3 rockN=texture2D(detail,uv).xyz*2.-1.;
      vec3 stoneN=texture2D(detail,uv*2.48).xyz*2.-1.;
      vec3 paintN=texture2D(normalMap,vNormalMapUv*1.66).xyz*2.-1.;
      normal=normalize(tbn*vec3(rockN.xy*1.13+stoneN.xy*.613+paintN.xy*1.81,1.));
    `)
  }
  for(const m of ['stone','lime','milk'])weather(mats[m],maps,m)
  mats.trim=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.589})
  mats.ashlar=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:maps.stone,normalMap:maps.stoneN,roughness:.87})
  mats.parget=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:maps.lime,normalMap:maps.limeN,normalScale:new T.Vector2(.13,.13),roughness:.82})
  mats.parget.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      // Broken clouds of lime and vertical rain streaks on continuous
      // render. The granular coat hides the individual masonry joints.
      vec2 st=vMapUv;
      vec3 coat=texture2D(map,st*.53).rgb;
      vec2 drift=mat2(.932,.362,-.362,.932)*st*.092;
      float patina=texture2D(map,drift).g;
      float runoff=texture2D(map,st*vec2(.84,.105)+.13*patina).r;
      float stain=1.-smoothstep(.353,.438,.67*patina+.33*runoff);
      diffuseColor.rgb*=(.21+.925*coat)*(1.-vec3(.151,.166,.208)*stain);
    `)
  }
  mats.asphalt=new T.MeshStandardMaterial({vertexColors:true,map:maps.road,normalMap:maps.roadN,side:T.DoubleSide})
  for(const [s,x,w,d] of buildings)if(Math.abs(x)-d*.5<16)
    frontages.push([s-w*.5,s+w*.5,x-Math.sign(x)*d*.5])
  return mats
}

export function streets(section,batch,from,to,heights){
  batch.roof.ridges=section.ridges
  if(from<=27734&&27734<to)ballaughGate(batch)
  if(from<=27656&&27656<to)stationRoad(batch)
  if(from<=24171&&24171<to)garageSign(batch,24171,-6.6)
  if(from<=31880.5&&31880.5<to)stoneShelter(batch,31880.5,-6.47)
  if(from<=23714&&23714<to)busShelter(batch,23714,-8.24)
  if(from<=4418&&4418<to)fillingStation(batch)
  for(const [s,x] of [[1116,-11.8],[4369,8],[10704,12.8],[15617,10.47],[23301,5.7],[31851,-6.1],[38409,-12],[38879,9.9],[60129,-7.1]]){
    if(s>=from&&s<to)kiosk(batch,s,x)
  }
  for(const [s,x,length,depth,deg,kind,floors] of buildings){
    if(s<from||s>=to)continue
    section.nextPlot()
    const angle=deg*Math.PI/180
    if(s===49751.8)continue // Bungalow Station belongs to the railway
    if(s===4416.2)continue // shop beneath the filling station canopy
    if(kind===8)continue // the Grandstand has its own pits and seating
    if(s===23468.4){
      church(batch,23461,-49,55*Math.PI/180)
      continue
    }
    if(kind===4&&s===538.2){
      church(batch,s-6,x+3,angle)
      continue
    }
    const rise=floors||(kind===3||kind===6&&s>38000&&s<38200?3:2)
    if(s===49730.3){
      stoneShelter(batch,s,x,landPoint(heights,s,x))
      continue
    }
    if(s===34294.5){
      // The corners of the rotated bounding square are outside the round footprint.
      saltBarn(batch,landPoint(heights,s,x),heading(s),depth/2)
      continue
    }
    const distance=Math.abs(x)-.5*(depth*Math.cos(angle)+length*Math.abs(Math.sin(angle)))
    if(distance<width(s)+.74||Math.abs(x)>95)continue
    const a=heading(s)+angle
    if(distance<24&&kind===6&&length>11&&depth>=4){
      // Long terraces are mapped as one outline. Step the individual
      // houses up the slope without bending the row around the road.
      const n=Math.round(length/6.2),span=length/n
      for(let i=0;i<n;i++){
        section.nextPlot()
        const offset=(i+.5)*span-length*.5
        const u=s+offset*Math.cos(angle),v=x+offset*Math.sin(angle)
        const plot=houseSite(heights,s,x,span,depth,angle,offset)
        cottage(batch,u,v,span-.023,rise,depth,a,true,plot)
      }
      continue
    }
    if(s===16456.3||s===16510.4){
      const plot=houseSite(heights,s,x,depth,length,angle-Math.PI/2)
      distantHouse(batch,s,x,depth,length,a-Math.PI/2,rise,kind,plot)
      continue
    }
    if(s===16515.5){
      distantHouse(batch,s,x,length,depth,a,rise,kind,houseSite(heights,s,x,length,depth,angle))
      continue
    }
    if(s===15932.7){
      // The long front looks down the hill, across the approach.
      const plot=houseSite(heights,s,x,depth,length,angle+Math.PI/2)
      cottage(batch,s,x,depth,rise,length,a+Math.PI/2,false,plot)
      continue
    }
    const site=houseSite(heights,s,x,length,depth,angle)
    if(kind===10){
      marshalBox(batch,site,a,Math.sign(x),length,depth)
    }else if(s===54718.1){
      katesCottage(batch,site,a,length,depth)
    }else if(s===2133.6){
      quarterbridgeHotel(batch,site,a)
    }else if(s===2812.1){
      braddanHouse(batch,site,a)
    }else if(s===2881||s===2952.5){
      kirkBraddan(batch,site,a,s===2881)
    }else if(s===2189.8){
      cottage(batch,s,x,length,1,depth,a,false,site)
    }else if(s===34344.3||s===34376.4){
      depotBuildings(batch,site,a,length,depth,s===34344.3)
    }else if(s===29132.5){
      // On this square footprint the entrance is on the garden side.
      cottage(batch,s,x,length,rise,depth,a+Math.PI/2,false,site)
    }else if(s===609.6||s===641.2||s===678.9){
      upperSchool(batch,s,site,a,length,depth)
    }else if(s===27658.3||s===27664.6){
      stationRoadCorner(batch,site,a,length,depth)
    }else if(s===31025){
      // The stone gable faces the course, with the long wall on the drive.
      cottage(batch,s,x,depth,rise,length,a+Math.PI/2,false,site)
    }else if(s===32622.7||s===32639){
      gingerHall(batch,site,a,s,length,depth)
    }else if(s===31045.8){
      sulbyGlenHotel(batch,site,a,length,depth)
    }else if(s===31100.2){
      sulbyChurch(batch,site,a)
    }else if(s===35459.2){
      lezayreChurch(batch,site,a)
    }else if(s===31253||s===31273.7){
      sulbySchool(batch,site,a,length,depth,s===31273.7)
    }else if(s===31308.5){
      stStephen(batch,site,a,length,depth)
    }else if(s===31297.2){
      distantHouse(batch,s,x,length,depth,a,rise,kind,site)
    }else if(s===27675.2){
      raven(batch,site,a,length,depth)
    }else if(s===27692.2&&x>0){
      stoneShelter(batch,s,x)
    }else if(s===27537){
      carSales(batch,site,a,length,depth)
    }else if(s===25400.9){
      bishopscourt(batch,site,a)
    }else if(s===23128.6){
      courthouse(batch,site,a,length,depth)
    }else if(kind===4&&(s===16375.5||s===20496.8||s===23277.6||s===23923.3||s===27663.2)){
      chapel(batch,site,a,length,depth,s)
    }else if(s===31886.9){
      // The mill's long axis follows the road. Its painted end faces the yard.
      roadsideGables(batch,site,a+Math.PI/2,s,depth,length)
    }else if(s===31897.9||s===31917.9||s===31969.3||s===32248.1||s===32313.3||s===32426.5||s===32541.1||s===32546.5){
      roadsideGables(batch,site,a,s,length,depth)
    }else if(s===31744.36||s>=31778&&s<=31808&&x<0){
      const inward=s===31782||s===31807.3
      roadsideGables(batch,site,inward?a+(s===31782?-1:1)*Math.PI/2:a,s,inward?depth:length,inward?length:depth)
    }else if(s===24829||s===24845.9||s===24872.2||s===26048.4||s===26823||s===33117.6||s===33133.4||s===33251.5||s===33377.8||s===33524.9||s===34198.6||s===34658){
      roadsideGables(batch,site,a,s,length,depth)
    }else if(rhencullenRow(s)){
      cottage(batch,s,x,length+.045,rise,depth,a,true,site)
    }else if(distance<24&&length>4.8&&length<26&&depth>=4&&[0,3,5,6].includes(kind)){
      cottage(batch,s,x,length-.08,rise,depth,a,kind===6,site)
    }else distantHouse(batch,s,x,length,depth,a,rise,kind,site)
  }
  section.nextPlot()
  for(const side of [-1,1]){
    for(const [a,b,h] of boundaries(side)){
      const lo=Math.max(a,from),hi=Math.min(b,to)
      if(h&&hi-lo>=.2)wall(section,side,lo,hi,h)
    }
    for(const [a,b,flags] of pavingRuns(side)){
      const lo=Math.max(a,from),hi=Math.min(b,to)
      if(hi>lo)pavement(batch,side,lo,hi,a,b,flags)
    }
    for(const [a,b,tan] of junctionsBySide[side>0?1:0]){
      const mid=(a+b)/2
      if(mid>=from&&mid<to)street(batch,side,a,b,tan,heights)
    }
  }
  for(const s of [36353,36366]){
    if(s>=from&&s<to)pad(batch,s-.085,-width(s)-1.57,1.46,color(0x245399),.663,.096)
  }
  if(from<=35909&&to>35909){
    // The K is brushed onto the fluted trunk just above its blue wrap.
    const s=35909,x=-width(s)-1.68
    pad(batch,s-.093,x+.047,1.23,color(0x345b88),.731,.103)
    const paint=(u,h)=>{
      const r=.505-.043*(h-1.42)+.184*Math.abs(u-.056)
      return point(s+.416*u-.909*r,x+.909*u+.416*r,ground(s,x)+h)
    }
    const line=(a,b,r)=>batch.trim.line(paint(...a),paint(...b),r,white,r*.9,6)
    line([-.103,1.368],[-.119,1.746],.042)
    line([-.106,1.54],[.136,1.738],.039)
    line([-.071,1.566],[.153,1.361],.041)
  }
  for(const [s,side,d,paint=0xffdc16] of lezayrePoles){
    if(d&&s>=from&&s<to)pad(batch,s,side*(width(s)+d),1.74,color(paint))
  }
  for(const s of [1711,1745,1780,1819,1862,1899,1946,1987,2029,2061,2096]){
    if(s>=from&&s<to)lamp(batch,s,1,s>2050&&s<2100?.93:1.57)
  }
  for(const [s,d] of peelLights)if(s>=from&&s<to)lamp(batch,s,1,d)
  for(const s of [23839,23883,27016,27642,31086,31933])if(s>=from&&s<to)lamp(batch,s,-1)
  for(const s of [22692,22736,22778,22826,22876,22922,23953,27602])if(s>=from&&s<to)lamp(batch,s,1)
  for(let j=Math.ceil((from-12)/34);12+j*34<to;j++){
    const s=12+34*j,side=j%2||s<247?1:-1
    if(!urban(s)||s>1690&&s<3050||s>31000&&s<31140||s>23027&&s<23176||s>23342&&s<23372||s>27423&&s<28230||s>10688&&s<11408||s>12388&&s<12430||side<0&&s>4399&&s<4436||junctionsBySide[side>0?1:0].some(([a,b])=>s>a-1&&s<b+1))continue
    lamp(batch,s,side)
  }
}
