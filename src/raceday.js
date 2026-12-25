import * as T from 'three'
import {Batch,canvasMap,color,vec} from './geometry.js'
import {point,width,heading,rng,airFences,boards} from './track.js'
import {ground} from './terrain.js'
import {landmarks} from './landmarks.js'

const cream=color(0xf1f0df),red=color(0xc12e1e),navy=color(0x1a2b43),steel=color(0x9a9993)
function airFence({pads,trim},start,side,n,distance){
  const rnd=rng(start*113)
  const web=color(0x282727)
  const blue=color(0x1c50a3)
  const alternate=start===15646||start===15687?navy:cream
  for(let j=0;j<n;j++){
    const s=start+2.05*j
    let panel=j%4<2?red:alternate
    if(start===21831||start===22957&&j<5)panel=blue
    else if(start===22957)panel=j%2?red:cream
    const fabric=panel.clone().multiplyScalar(.82+.29*rnd())
    const height=.971+rnd()*.078
    const setback=distance+.057*rnd()
    const eye=(t,h,d)=>{
      const station=s+t
      const x=side*(width(station)+setback+d)
      return point(station,x,h+Math.min(.06,ground(station,x)))
    }
    const profile=[[-.21,.03],[.043,0],[.52,-.035],[.91,0],[.991,.046],[1,.139],[.984,.391],[.917,.452],[-.21,.45]]
    let last,u
    for(const t of [0,.021,.076,.28,.39,.421,.485,.93,1.54,1.61,1.647,1.731,1.974,2.027,2.047]){
      const dip=Math.max(0,1-Math.min(Math.abs(t-.407),Math.abs(t-1.632))/.087)
      const round=Math.max(0,1-Math.min(t,2.047-t)/.084)
      const seam=.041*dip+.082*round
      const next=profile.map(([y,d],k)=>eye(t,height*y-seam*Math.max(0,y),
        d+seam*(1-4*d)+.016*Math.sin(k*23+t*16)))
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

// Course colours on telescopic poles. The leading edge is hoisted
// against the pole. Wind lifts the free edge and curves the hem.
const graphite=color(0x242729),ivory=color(0xe8e7e3),glass=color(0x34454a)
const labels=['MOUNTAIN COURSE','ISLE OF MAN','GRANDSTAND','QUARTERBRIDGE','BRADDAN BRIDGE','UNION MILLS',
  '300','250','200','150','100','50','START  /  FINISH','PIT LANE','BLIND CREST','RAMSEY']
function lettering(){
  const map=canvasMap(2048,2048,ctx=>{
    for(const [i,text] of labels.entries()){
      const board=i>=6&&i<=11
      ctx.fillStyle=board?'#f4f3ea':i===5?'#164799':i%3===1?'#b5261f':'#131921'
      ctx.fillRect(0,i*128,2048,128)
      ctx.fillStyle=board?'#141b21':'#edece6'
      ctx.textAlign='center'
      ctx.font='italic 900 96px Arial'
      ctx.save()
      ctx.translate(1024,128*i+99)
      ctx.scale((board?1690:1720)/ctx.measureText(text).width,1)
      ctx.fillText(text,0,0)
      ctx.restore()
    }
  })
  return new T.MeshStandardMaterial({map,side:T.DoubleSide})
}
function sign(b,id,a,d,c,e){
  b.quad(a,d,c,e,ivory,.996,.061,.002,1-(id+1)/16+.0006)
}
function bridge(batch,s){
  const {trim,print}=batch
  const p=(x,y,z=0)=>point(s+z,x,y)
  for(const side of [-1,1]){
    const x=side*(width(s)+1.14)
    for(const z of [-.86,.86]){
      trim.box(p(x,-.2,z),.28,6.18,.35,heading(s),steel)
      trim.box(p(x,0,z),.62,2.18,.68,heading(s),red)
      trim.line(p(x,4.2,z),p(x*.67,5.14,z),.095,graphite)
    }
    for(let i=0;i<30;i++)trim.box(p(x+side*(1+.27*i),.173*i),.34,.19,1.6,heading(s),steel)
  }
  const w=width(s)+2
  trim.box(p(0,5.09),2*w,.42,2.36,heading(s),graphite)
  for(const z of [-1.16,1.16]){
    trim.box(p(0,5.51,z),2*w,1.47,.17,heading(s),steel)
    for(let i=-w;i<w;i+=.44)trim.line(p(i,6.78,z),p(i,7.71,z),.021,steel)
    trim.line(p(-w,7.71,z),p(w,7.71,z),.043,steel)
  }
  sign(print,0,p(-w,5.26,-1.31),p(w,5.26,-1.31),p(w,6.91,-1.31),p(-w,6.91,-1.31))
}

function pits(batch,from,to){
  const {trim,print,asphalt,window}=batch
  const random=rng(7568+from)
  const palette=[0x323039,0x27436b,0xddddce,0x9c2c1e,0xd38931,0x1b2024].map(color)
  for(let s=from;s<to;s+=2){
    if(s>=240&&s<60640)continue
    const p=(t,d,y)=>point(s+t,-width(s+t)-d,y)
    const inner=u=>s>60600?9:Math.max(0,Math.min(12,(245-s-u)*.14))
    asphalt.quad(p(0,.013,.002),p(0,inner(0)+.1,.002),p(2,inner(2)+.1,.002),p(2,.013,.002),ivory,3,.59,0,s/3.4)
    if(s<170||s>60600){
      trim.line(p(0,.57,.1),p(0,.57,2.77),.042,steel)
      for(const y of [1.28,2.77])trim.line(p(0,.57,y),p(2,.57,y),.032,steel)
      for(let j=0;j<9;j++){
        const y=1.21+j*.178
        trim.line(p(0,.57,y),p(2,.57,y),.009,ironWire,.009,3)
        trim.line(p(j*.22,.57,1.19),p(j*.22,.57,2.77),.009,ironWire,.009,3)
      }
      if(s%8===0)sign(print,s%16===0?1:14,p(0,.17,.15),p(8,.17,.15),p(8,.17,1.12),p(0,.17,1.12))
    }
    if(s>=16&&s<134){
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
        const h=3.4+i*.418,d=19.1+i*.916
        box(d,h,.97,.46,2.03,grey)
        if(s%20===0||s>74&&s<90)continue
        for(let j=0;j<4;j++){
          const t=.27+.495*j+random()*.081
          const size=.39+random()*.096
          trim.box(p(t,d,h+.42),.419,size+.22,.411,a,palette[random()*palette.length|0])
          trim.box(p(t,d-.07,h+.58+size),.212,.261,.222,a,random()>.56?shell:grey)
        }
      }
      if(s%8===0){
        box(29.14,3.26,.21,6.57,.22,graphite)
        trim.line(p(1,29.14,6.76),p(1,19.14,9.59),.116,steel)
      }
    }
  }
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
    sign(print,2,p(-5.3,-22.58,12.36),p(-5.3,-14.31,12.36),p(-5.3,-14.31,13.61),p(-5.3,-22.58,13.61))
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
      if(j%4===0)sign(print,j===4?12:0,point(u+10.5,6.98,4.4),point(u-1.41,6.98,4.4),point(u-1.41,6.98,5.31),point(u+10.5,6.98,5.31))
    }
  }
}
const grey=color(0x62676d),shell=color(0xd6af89),ironWire=color(0x696d73)

function flags(trim,section,from,to){
  const graphite=color(0x383b3f)
  for(const [start,side,count,setback] of [[17,-1,13,5.94],[482,-1,3,4.6],[1111,-1,4,3],[2109,-1,4,3.2],[2786,1,3,2.14],[2871,-1,4,3.55],
    [22758,1,2,4.7],[23345,-1,2,3.63],[23601,1,1,4.74]]){
    if(start<from||start>=to)continue
    const sails=new Batch()
    for(let i=0;i<count;i++){
      const s=start+i*(side<0&&start>900?7.8:4.3),x=side*(width(s)+setback)
      const p=vec(point(s,x,ground(s,x)))
      const height=4.88+.24*Math.cos(s)-.39*(i%2)
      trim.line(p.clone().setY(p.y-.35).toArray(),p.clone().setY(p.y+height+.144).toArray(),.051,graphite,.038)
      const tint=[red,navy,cream][i%3]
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

export function raceFurniture(section,batch,from,to){
  batch.print=new Batch()
  landmarks(batch,from,to)
  flags(batch.trim,section,from,to)
  for(const [s,side,n,d] of airFences)if(s>=from&&s<to)airFence(batch,s,side,n,d)
  if(from<250||from>=60640)pits(batch,from,to)
  if(from<=531&&to>531)bridge(batch,531)
  for(const [i,s] of boards.entries())if(s>=from&&s<to){
    for(const side of [-1,1]){
      const x=side*(width(s)+.84)
      const p=(d,y)=>point(s,x+d,y)
      batch.trim.line(p(0,0),p(0,1.65),.043,steel)
      sign(batch.print,6+i,p(-.5,.88),p(.5,.88),p(.5,1.66),p(-.5,1.66))
    }
  }
  section.add('print',batch.print.geometry())
  delete batch.print
}
