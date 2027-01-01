import {countdown} from './roadsigns.js'
import {color} from './geometry.js'
import {point,heading,width,wallEdge,quarterbridge,braddanBanners,valleyBanners,jubileeOak,peelLights,junctionsBySide,lezayrePoles} from './track.js'
import {ground} from './terrain.js'

const zinc=color(0x6c6961),white=color(0xe6dfce),cream=color(0xd8d0bd)
const iron=color(0x333536),blue=color(0x224782),black=color(0x14161a)
const red=color(0xb9281a),grey=color(0x808483)
const scale=(col,v)=>col.clone().multiplyScalar(v)

// Taper the dry stone towards the crest. Both ends follow the land,
// including where a wall crosses the hillside at a steep angle.
export function fieldWall(batch,p,q,h,angle,size){
  const dx=Math.cos(angle),dz=Math.sin(angle)
  function section([x,y,z],end){
    const at=(w,lift)=>[x+w*dx-.046*end*dz,y+lift,z+w*dz+.046*end*dx]
    return [at(-.36,-.19),at(.36,-.19),at(.218,h),at(-.218,h)]
  }
  const a=section(p,-1),b=section(q,1)
  const face=scale(white,1.58),moss=scale(cream,1.17)
  batch.quad(a[0],b[0],b[3],a[3],face,size*.64,.79,p[0]*.41,0,zinc)
  batch.quad(b[1],a[1],a[2],b[2],face,size*.64,.79,q[2]*.41,0,zinc)
  batch.quad(a[3],b[3],b[2],a[2],moss,size,.46)
  batch.quad(a[1],a[0],a[3],a[2],face,.49,.83,0,0,zinc)
  batch.quad(...b,face,.49,.83,0,0,zinc)
}

function disc(trim,[x,y,z],angle,radius,tint){
  const first=trim.vertices.length/3
  trim.vertex([x,y,z],tint,0,0)
  for(let i=0;i<=24;i++){
    const u=radius*Math.cos(i*Math.PI/12),v=radius*Math.sin(i*Math.PI/12)
    trim.vertex([x+u*Math.cos(angle),y+v,z+u*Math.sin(angle)],tint,u,v)
    if(i)trim.index.push(first,first+i,first+i+1)
  }
}

function roundaboutSign({trim},s,x){
  const a=heading(s),[u,y,v]=point(s,x,2.51),c=Math.cos(a),sn=Math.sin(a)
  trim.line(point(s,x,-.1),point(s,x,2.91),.044,zinc)
  disc(trim,point(s-.06,x,2.51),a,.381,cream)
  disc(trim,point(s-.073,x,2.51),a,.368,blue)
  if(s===2924){
    const edge=(dx,h)=>[u+dx*c-.087*sn,y+h,v+dx*sn+.087*c]
    trim.line(point(s,x,2.89),point(s,x,3.82),.042,zinc)
    for(const [size,col,k] of [[1,red,0],[.74,white,.01]]){
      const at=(dx,h)=>{
        const q=edge(dx*size,.879+h*size)
        q[0]-=sn*k
        q[2]+=c*k
        return q
      }
      trim.quad(at(-.51,.29),at(.51,.29),at(0,-.563),at(0,-.563),col)
    }
  }
  const arc=(angle,r)=>{
    const dx=Math.cos(angle)*r
    return [u+c*dx-.087*sn,y+r*Math.sin(angle),v+sn*dx+.087*c]
  }
  for(let j=0;j<3;j++){
    const t=j*Math.PI*2/3
    for(let k=0;k<7;k++){
      const a=t+.216*k
      trim.quad(arc(a,.191),arc(a,.244),arc(a+.216,.244),arc(a+.216,.191),white)
    }
    trim.quad(arc(t,.129),arc(t,.307),arc(t-.443,.216),arc(t-.443,.217),white)
  }
}

// The lamps stay dark while the roads are closed. Each lens sits under
// a short hood on the approach side of the pole.
function signals({trim},s,side){
  const a=heading(s),x=side*(width(s)+.8)
  const at=(h,d=0,u=0)=>point(s+u,x+d,h)
  trim.line(at(0),at(3.88),.062,iron,.047,10)
  trim.box(at(-.06),.42,1.95,.46,a,red,black)
  for(const h of [.24,1.57])trim.box(at(h),.435,.04,.48,a,black)
  trim.box(at(2.26,0,-.14),.563,1.49,.131,a,white)
  trim.box(at(2.29,0,-.17),.508,1.428,.19,a,black)
  for(const [i,c] of [0x5b1917,0x61422a,0x183a32].entries()){
    const h=3.41-i*.41
    trim.line(at(h,0,-.254),at(h,0,-.287),.157,iron,.154,16)
    disc(trim,at(h,0,-.295),a,.134,color(c))
    for(let j=0;j<12;j++){
      const edge=(i,t)=>at(h+.154*Math.sin(i*Math.PI/12),.154*Math.cos(i*Math.PI/12),t)
      trim.quad(edge(j,-.26),edge(j,-.475),edge(j+1,-.475),edge(j+1,-.26),iron)
    }
  }
}

function beacon({trim},s,side){
  const pt=h=>point(s,side*(width(s)+.77),h)
  for(let i=0;i<8;i++)trim.line(pt(.37*i),pt(.37*(i+1)),.045,i%2?white:black,.045,10)
  trim.line(pt(2.92),pt(3.02),.084,iron,.117,12)
  const amber=color(0xffc426).multiplyScalar(1.47)
  const globe=t=>pt(3.16-.166*Math.cos(t))
  for(let j=0;j<10;j++){
    const a=j*Math.PI/10,b=(j+1)*Math.PI/10
    trim.line(globe(a),globe(b),.166*Math.sin(a),amber,.166*Math.sin(b),16)
  }
}

// The kerb follows the edge of the raised island, not the curve of
// the racing line. The oak grows through the grass in the middle.
function oakIsland({paving,trim}){
  const [x,y,z]=point(...jubileeOak)
  const p=(i,r,h)=>[x+Math.cos(i*Math.PI/24)*r,y+h,z+Math.sin(i*Math.PI/24)*r]
  const grass=color(0x4f5e32)
  for(let i=0;i<48;i++){
    const tint=scale(grey,1.08+.26*Math.sin(i*3.68))
    const row=(r,h)=>[p(i,r,h),p(i+1,r,h)]
    paving.quad(...row(1.91,-.19),...row(1.91,.128).reverse(),tint,.25,.32,0,.11,iron)
    paving.quad(...row(1.91,.128),...row(1.74,.158).reverse(),tint,.25,.17)
    trim.quad(...row(1.75,.153),...row(.043,.228).reverse(),grass)
  }
}

// Galvanised pedestrian rails approach the left apex. The section
// across the river on the right has a heavier top rail and mesh infill.
function bridgeRails({trim},side,start,end){
  const steel=color(0xa8aaa6)
  const at=(s,h)=>point(s,side*(width(s)+(side<0?.37:1.96)),h+.099)
  const bays=Math.round((end-start)/2.19)
  for(let i=0;i<=bays;i++){
    const s=start+i*(end-start)/bays
    trim.line(at(s,-.21),at(s,1.13),.039,grey)
    if(i===bays)break
    const t=start+(i+1)*(end-start)/bays
    for(const h of [.061,.49,.996])trim.line(at(s,h),at(t,h),side<0?.022:.037,steel)
    if(side>0)trim.line(at(s,1.12),at(t,1.12),.043,steel)
    const count=side<0?22:12,radius=side<0?.008:.005
    for(let j=1;j<count;j++){
      const u=s+(t-s)*j/count
      trim.line(at(u,.06),at(u,side<0?1.102:.995),radius,steel,radius,4)
    }
  }
}

// Individual spans have a sag proportional to the square of their
// length. Anchor both ends in world space so bends stay under the wire.
function overhead({trim},from,to,start,end,bank,taps,offset=0){
  const wood=color(0x614634)
  const tap=(s,side,h,d=0)=>{
    const pad=start===32433&&lezayrePoles.find(([t])=>t===s)?.[2]
    if(pad)return point(s,side*(width(s)+pad)+d,h)
    const edge=side>0&&(s===27720||s===27762)?width(s)+1.13:wallEdge(s,side)+.77
    return point(s,side*edge+d,h)
  }
  const single=s=>s>=28796&&s<29030||s>=30326&&s<31015||s>=32433&&s<=lezayrePoles.at(-1)[0]
  function pole(s,side){
    trim.line(tap(s,side,-.61),tap(s,side,7.95),.141,wood,.091,10)
    if(single(s)){
      trim.line(tap(s,side,7.64),tap(s,side,7.85),.124,grey,.124,9)
      return
    }
    trim.line(tap(s,side,7.57,-.47),tap(s,side,7.57,.47),.052,iron)
    for(const d of [-.35,.35])trim.line(tap(s,side,7.59,d),tap(s,side,7.79,d),.064,cream)
  }
  function wire(p,q){
    const sag=.00029*((p[0]-q[0])**2+(p[2]-q[2])**2)
    let prev=p
    for(let j=1;j<=10;j++){
      const t=j*.1
      const v=p.map((x,i)=>x+(q[i]-x)*t)
      v[1]-=4*t*(1-t)*sag
      trim.line(prev,v,.014,black,.014,5)
      prev=v
    }
  }
  let last,lastSide
  const poles=start===32433?lezayrePoles:[]
  if(!poles.length)for(let t=start;t<end;t+=start===27678?(t<27846?42:38):39)poles.push([t])
  for(const [t,verge=bank] of poles){
    const s=t===28834?28840.4:t===28948?28943:t===30755?30758:t
    // The line crosses to the pavement and back before Ballacrye Farm.
    const side=s===30326?1:s>=28264&&s<28568?-1:verge
    if(junctionsBySide[side>0?1:0].some(([a,b])=>s>a-1&&s<b+1))continue
    if(s>=to)break
    if(s>=from){
      pole(s,side)
      // The line leaves Lezayre Road before returning beyond Glen Duff.
      if(last&&(start!==32433||s-last<90))for(const d of single(s)?[0]:[-.35,.35]){
        wire(tap(last,lastSide,7.77,d),tap(s,side,7.77,d))
      }
      if(taps.includes(s)){
        pole(s+offset,-side)
        wire(tap(s,side,7.88),tap(s+offset,-side,7.88))
      }
    }
    last=s
    lastSide=side
  }
}

// Close off junctions on the outside of bends. The banners
// follow the curve in short chords so they cannot cut through the road.
function boards(batch,start,end,side,label,reach){
  const series=[14,14,19,18,0,17,14,19,1,1]
  for(let s=start;s<end;s+=5){
    const t=Math.min(end,s+5)
    const pt=(u,h)=>point(u,side*(width(u)+reach),h)
    for(const u of [s,t])batch.trim.line(pt(u,-.22),pt(u,1.19),.038,grey)
    const l=side>0?t:s,r=side>0?s:t
    if(typeof label==='number'){
      const id=label===14?series[Math.floor(s/5)%series.length]:label
      batch.print.sign(id,pt(l,.14),pt(r,.14),pt(r,1.163),pt(l,1.163),0,1,cream)
    }else{
      batch.trim.quad(pt(l,.14),pt(r,.14),pt(r,.39),pt(l,.39),label)
      batch.trim.quad(pt(l,.39),pt(r,.39),pt(r,1.163),pt(l,1.163),blue)
    }
    batch.trim.line(pt(s,1.19),pt(t,1.19),.031,black)
  }
}

// Flexible panels follow the stone wall. Across a driveway the
// uprights stand on the apron behind the continuous face.
function valleyBoards({trim,print},from,to){
  for(const [a,b,side,d,finish,rows] of valleyBanners){
    if(from>=b||to<=a)continue
    const n=Math.round((b-a)/(finish==='gold'?5.21:3.47))
    for(let i=0;i<n;i++){
      const s=a+(b-a)*i/n,t=a+(b-a)*(i+1)/n
      if(s<from||s>=to)continue
      const pt=(u,h,z=0)=>point(u,side*(width(u)+d+z),h)
      const l=side>0?t:s,r=side>0?s:t
      const height=.978*rows
      trim.line(pt(s,-.17,.088),pt(s,height+.017,.088),.037,iron)
      if(i===n-1)trim.line(pt(t,-.17,.088),pt(t,height+.017,.088),.037,iron)
      trim.line(pt(s,height,.06),pt(t,height,.06),.024,grey)
      const id=finish==='gold'?22+i%2:21
      for(let j=0;j<rows;j++){
        const y=j*.978
        print.sign(id,pt(l,y-.012),pt(r,y-.012),pt(r,y+.965),pt(l,y+.965))
      }
    }
  }
}

// Padded closures follow the pavement, then sweep across the mouths
// of Peel Road and New Castletown Road. Leave the painted islands free.
// Galvanised temporary fencing spans Peel Road. On the outside of the
// bend only the part above the pads is exposed.
function catchFence({trim},stations,open){
  const steel=color(0xa5a7a8),wire=color(0x696b68)
  for(let i=1;i<stations.length;i++){
    const [a,d]=stations[i-1],[b,e]=stations[i]
    const p=(s,r)=>{
      const x=-width(s)-r-(open?.084:.328)
      return point(s,x,ground(s,x))
    }
    const start=p(a,d),end=p(b,e)
    const at=(t,h)=>start.map((v,k)=>v+(end[k]-v)*t+(k===1?h:0))
    const n=Math.round(Math.hypot(end[0]-start[0],end[2]-start[2])/.106)
    const low=open?.133:1.059
    for(const j of [0,1]){
      const t=j?1-.1/n:.1/n
      trim.line(at(t,-.12),at(t,2.04),.021,steel)
      if(open)trim.box(at(t,-.038),.62,.138,.21,heading(j?b:a),iron)
    }
    for(const h of [low,2.02])trim.line(at(0,h),at(1,h),.021,steel)
    for(let j=1;j<n;j++)trim.line(at(j/n,low),at(j/n,2.02),.0038,wire,.0038,3)
    for(let h=low+.186;h<1.985;h+=.186)trim.line(at(0,h),at(1,h),.004,wire,.004,3)
  }
}

function raceBanners({trim,print},side,stations,label=3){
  const backing=label===3?red:color(0x15233e)
  for(let i=1;i<stations.length;i++){
    const [a,d]=stations[i-1],[b,e]=stations[i]
    const start=side>0?1:0
    const panel=(t,h,depth=0)=>{
      const s=a+(b-a)*t
      const fold=(.016*Math.sin(t*21+i*17)+.014*Math.cos(t*15+4*h))*Math.sin(Math.PI*t)
      const x=side*(width(s)+d+(e-d)*t+depth+fold)
      const foot=Math.min(.11,ground(s,x))
      return point(s,x,h+foot-.028*Math.sin(Math.PI*t)*h)
    }
    const top=1.122+.023*Math.sin(i*137)
    for(const u of [0,1])trim.line(panel(u,-.16,.078),panel(u,1.11,.078),.033,iron)
    const sections=12
    for(let k=0;k<sections;k++){
      const u=start-side*k/sections,v=start-side*(k+1)/sections
      print.sign(label,panel(u,-.057),panel(v,-.057),panel(v,top),panel(u,top),k/sections,1/sections)
      trim.quad(panel(u,top),panel(v,top),panel(v,top,.27),panel(u,top,.27),backing)
      trim.quad(panel(u,-.13,.27),panel(u,top,.27),panel(v,top,.27),panel(v,-.13,.27),backing)
      if(!k||k===sections-1){
        const t=k?v:u
        trim.quad(panel(t,-.1),panel(t,top),panel(t,top,.27),panel(t,-.1,.27),backing)
      }
    }
  }
}

function douglasCorner({trim}){
  // Slender iron rails sit on the coping of the inside wall.
  const rail=(s,h)=>point(s,wallEdge(s,1)+.24,h)
  for(let s=22955;s<23043;s+=2){
    trim.line(rail(s,.91),rail(s,2.13),.027,iron)
    for(const h of [1.24,1.45,1.68,1.91,2.09])trim.line(rail(s,h),rail(s+2,h),.014,iron)
  }
  noEntry(trim,23042,.76,2.52)
}

function noEntry(trim,s,offset,height){
  const angle=heading(s)-.41
  const [x,y,z]=point(s,width(s)+offset)
  const at=(d,h)=>[x+d*Math.sin(angle),y+h,z-d*Math.cos(angle)]
  trim.line(at(0,0),at(0,height+.22),.046,zinc)
  trim.line(at(-.07,height),at(-.046,height),.343,grey,.343,24)
  disc(trim,at(-.046,height),angle,.343,grey)
  disc(trim,at(-.07,height),angle,.343,white)
  disc(trim,at(-.074,height),angle,.318,red)
  trim.box(at(-.081,height-.055),.493,.11,.01,angle,white)
}

function villageSign({sign,trim},s,side,warning=false){
  const a=heading(s),x=side*(width(s)+(side<0?1.99:.85))
  const [px,y,pz]=point(s,x)
  const p=(u,h,d=0)=>[px+u*Math.cos(a)-d*Math.sin(a),y+h,pz+u*Math.sin(a)+d*Math.cos(a)]
  const h=1.47
  const w=warning?.51:.59,top=h+(warning?1.73:1.23)
  trim.line(p(0,-.3),p(0,top-.35),.048,zinc)
  if(!warning&&side<0){
    for(let i=0;i<6;i++){
      const u=i*.225
      trim.line(p(0,u),p(0,u+.216),.185,blue,.191,10)
    }
  }
  const at=(u,v)=>p(u,v,.056)
  sign.quad(at(-w,h),at(w,h),at(w,top),at(-w,top),white,
    (warning?272:464)/2048,480/2048,(warning?1656:1560)/2048,(warning?1058:1556)/2048)
}

// The paling fence follows the left kerb through the dip and stops
// at a galvanised field gate just before the crest.
function rhencullenFence(trim,from,to){
  const p=(s,h,d=0)=>point(s,-wallEdge(s,-1)+.085-d,h)
  const plank=(s,h,w,l,c,d=0)=>trim.box(p(s,h,d),.023,l,w,heading(s),c,scale(c,.64))
  for(let s=Math.max(24620,from);s<Math.min(24700,to);s+=2){
    plank(s,-.15,.114,1.4,zinc,.1)
    for(const h of [.17,.48,1.06])trim.line(p(s,h,.046),p(s+2,h,.046),h===.17?.085:.051,zinc,h===.17?.085:.051,4)
    for(let i=0;i<11;i++){
      const t=s+(i+.5)*2/11
      const wood=scale(cream,.64+.112*Math.sin(t*31))
      plank(t,.231,.093,.99+.019*Math.sin(t*7),wood)
    }
  }
  if(from>24700||to<=24700)return
  for(const s of [24700,24706])trim.box(p(s,-.16),.156,1.48,.153,heading(s),zinc)
  for(let s=24700;s<24706;s+=3){
    for(let i=0;i<5;i++)trim.line(p(s,.28+i*.216),p(s+3,.28+i*.216),.032,grey)
    trim.line(p(s,.28),p(s+3,1.14),.027,grey)
    trim.line(p(s+3,.28),p(s+3,1.14),.031,grey)
  }
}

// A short close-boarded screen gives way to two rails around the paddock.
function bishopscourtFence(trim,from,to){
  const p=(s,h,d=0)=>point(s,-width(s)-1.54-d,h)
  const timber=color(0xd4a463),oak=color(0x907d5f)
  for(let s=Math.max(25222,from);s<Math.min(to,25246);s+=2){
    trim.box(p(s,-.17,.08),.124,2.16,.13,heading(s),oak)
    for(let i=0;i<14;i++){
      const t=s+(i+.5)/7
      const wood=scale(timber,.84+.137*Math.sin(t*23))
      trim.box(p(t,-.15),.043,2.06,.141,heading(t),wood,oak)
    }
    trim.line(p(s,1.91),p(s+2,1.91),.063,oak,.063,4)
  }
  if(from<=25246&&to>25246)trim.box(p(25246,-.17,.08),.124,2.16,.13,heading(25246),oak)
  if(from<=25338&&to>25338)trim.box(p(25338,-.4,.51),.146,1.59,.15,heading(25338),oak,zinc)
  for(let s=Math.max(from,25250);s<Math.min(to,25338);s+=2){
    trim.box(p(s,-.4,.51),.146,1.59,.15,heading(s),oak,zinc)
    for(const h of [.54,1.06])trim.line(p(s,h,.42),p(s+2,h,.42),.077,oak,.077,4)
  }
}

function estateEntrance({ashlar,trim}){
  const a=heading(25343)
  const p=(s,h,d=0)=>point(s,-width(s)-3.9-d,h)
  const green=color(0x253d31)
  for(const s of [25339.8,25346.2]){
    ashlar.box(p(s,-.28),.82,2.41,.86,a,white,grey)
    trim.box(p(s,2.1),.97,.18,1,a,grey,zinc)
    trim.box(p(s,2.28),.73,.12,.79,a,grey)
    for(const h of [.21,.86,1.6])trim.line(p(s,h),p(25343,h),.04,green)
  }
  for(let i=-17;i<=17;i++){
    const s=25343+.159*i
    trim.line(p(s,.13),p(s,1.83-.09*Math.cos(.18*i)),.018,green)
  }
  // Pillar box in front of the stone pier.
  const box=(h,d=0)=>p(25346.2,h,d-.79)
  trim.line(box(-.18),box(.27),.244,black,.244,16)
  trim.line(box(.27),box(1.41),.221,red,.221,16)
  trim.line(box(1.41),box(1.48),.277,red,.277,16)
  trim.line(box(1.48),box(1.57),.248,red,.031,16)
  trim.box(box(.74,-.22),.014,.24,.16,a,white)
  trim.box(box(1.17,-.215),.043,.058,.26,a,black)
}

function streamCottage({trim,parget}){
  const p=(s,h,d=0)=>point(s,wallEdge(s,1)+.13+d,h)
  const green=color(0x325241)
  for(const h of [.91,1.58])trim.line(p(28825,h,.078),p(28832,h,.078),.043,iron)
  for(let i=0;i<49;i++){
    const s=28825.11+.14*i
    trim.box(p(s,.68),.056,1.03+.022*Math.sin(i),.126,heading(s),scale(green,.75+.26*Math.cos(31*s)),iron)
  }
  // Whitewashed gateposts and the end of the speed restriction.
  for(const s of [28817.93,28825.16]){
    parget.box(p(s,-.23),.53,1.94,.54,heading(s),scale(white,1.63),grey)
    trim.box(p(s,1.71),.61,.095,.61,heading(s),cream)
    for(const side of [-1,1]){
      const t=s+.31*side
      trim.quad(p(t,1.8,-.31),p(t,1.8,.31),p(s,2.04),p(s,2.04),white)
      trim.quad(p(t,1.8,.31*side),p(s-.31*side,1.8,.31*side),p(s,2.04),p(s,2.04),white)
    }
  }
  const s=28824.56,a=heading(s),x=width(s)+.97
  trim.line(point(s,x,-.21),point(s,x,2.38),.047,zinc)
  disc(trim,point(s-.076,x,2.23),a,.362,grey)
  disc(trim,point(s-.089,x,2.23),a,.352,white)
  const stripe=(d,h)=>point(s-.104,x+d,2.23+h)
  trim.quad(stripe(-.292,-.183),stripe(-.181,-.293),stripe(.292,.183),stripe(.181,.293),black)
  const gate=(s,h)=>point(s,width(s)+1.43,h)
  for(const t of [28832,28833,28838.2,28840])trim.line(gate(t,-.17),gate(t,1.35),.063,zinc)
  for(let j=0;j<6;j++){
    const h=.21+j*.19
    trim.line(gate(28832,h),gate(28840,h),.024,grey)
  }
  trim.line(gate(28833,.21),gate(28835.6,1.16),.028,zinc)
  trim.line(gate(28835.6,1.16),gate(28838.2,.21),.028,zinc)
}

function bendWarning({sign,trim},s,side=-1){
  const a=heading(s),x=side*(width(s)+(s===34287?.82:1.31))
  const p=(d,h)=>point(s-.047,x+d,h)
  trim.line(point(s+.083,x,-.22),point(s+.083,x,3.15),.048,grey)
  if(s===32537||s===34287||s===35055){
    sign.quad(p(.451,2.26),p(-.451,2.26),p(-.451,3.08),p(.451,3.08),white,272/2048,232/2048,1656/2048,1304/2048)
    return
  }
  trim.box(point(s,x,2.07),.99,1.13,.061,a,color(0xffdd23))
  if(s===28860){
    sign.quad(p(-.461,2.286),p(.461,2.286),p(.461,3.17),p(-.461,3.17),white,104/2048,104/2048,1544/2048,1396/2048)
    trim.box(point(s-.045,x,2.09),.889,.175,.024,a,white)
    return
  }
  sign.quad(p(-.451,2.26),p(.451,2.26),p(.451,3.08),p(-.451,3.08),white,272/2048,232/2048,1656/2048,(s===30463?1304:1078)/2048)
  if(s===30463)trim.box(point(s-.055,x+.073,2.519),.161,.066,.009,a,black)
}

// Open front facing the apex, with the marshal position upstream of the hut.
function alpineShelter({trim,window}){
  const s=26532,a=heading(s),c=Math.cos(a),sn=Math.sin(a)
  const [x,y,z]=point(s,-9.1)
  const p=(u,h,d)=>[x+c*d+sn*u,y+h,z+sn*d-c*u]
  const green=color(0x395141),pane=color(0x647779)
  trim.box(p(0,-.57,0),2.44,.91,4.87,a,zinc)
  trim.box(p(0,.34,-1.1),.12,2.27,4.67,a,green,iron)
  trim.box(p(0,2.63,0),2.83,.17,5.18,a,cream,zinc)
  trim.box(p(0,2.8,0),2.69,.07,5.04,a,green)
  for(const side of [-1,1]){
    const u=side*2.27
    trim.box(p(u,.34,0),2.28,.93,.121,a,green)
    for(const d of [-1.14,0,1.14])trim.box(p(u,.34,d),.105,2.32,.105,a,cream)
    window.quad(p(u,1.27,-1.11),p(u,1.27,1.11),p(u,2.63,1.11),p(u,2.63,-1.11),pane)
    trim.box(p(u,1.19,0),2.41,.09,.17,a,cream)
    trim.line(p(u,.34,1.08),p(u-side*.63,2.66,1.08),.034,cream)
  }
  trim.box(p(0,.79,-.74),.57,.14,4.59,a,cream)
  trim.line(p(-3.3,-.41,.64),p(-3.3,4.57,.64),.047,zinc)
  trim.box(p(-3.3,3.59,.64),.11,.98,.23,a,red)
}

function chapelGate({trim,parget}){
  const post=color(0xb2a797),top=color(0x49463f)
  const at=(s,h)=>point(s,-wallEdge(s,-1)-.21,h)
  const left=16370.4,right=16372.16
  for(const s of [16360.2,left,right,16395.7]){
    const a=heading(s)
    parget.box(at(s,-.24),.563,1.52,.471,a,post,grey)
    trim.box(at(s,1.27),.592,.089,.52,a,top)
    if(s===left||s===right){
      for(let n=0;n<10;n++){
        const u=n*Math.PI/10,v=u+Math.PI/10
        trim.line(at(s,1.49-.143*Math.cos(u)),at(s,1.49-.143*Math.cos(v)),
          .143*Math.sin(u),cream,.143*Math.sin(v),10)
      }
    }
  }
  for(const h of [.22,1.06])trim.line(at(left,h),at(right,h),.037,iron,.037,4)
  for(let s=left+.32;s<right-.22;s+=.128)trim.line(at(s,.22),at(s,1.11),.015,iron,.016,4)
}

function bendBoard({trim,sign},s,side,drop=0){
  const x=side*(wallEdge(s,side)+.76),a=heading(s)
  const p=(d,h,r=.059)=>point(s-r,x+d,h-drop)
  trim.line(p(0,-.3,0),p(0,3.46,0),.053,zinc)
  trim.box(p(0,1.03,0),.84,2.54,.082,a,iron)
  sign.quad(p(-.41,2.43),p(.41,2.43),p(.41,3.07),p(-.41,3.07),white,
    111/2048,76/2048,801/2048,175/2048)
  trim.quad(p(-.41,1.21),p(.41,1.21),p(.41,2.43),p(-.41,2.43),color(0xdd4128))
  for(const u of [-.183,.183])trim.box(p(u,3.12),.318,.43,.032,a,grey)
  const edge=(t,d)=>p(-.183+.51*t**3+d,1.21+1.22*t,.073)
  for(let i=0;i<10;i++){
    const t=i*.1
    trim.quad(edge(t,-.072),edge(t,.072),edge(t+.1,.072),edge(t+.1,-.072),white)
  }
}

function approachBoard({trim,sign},s,side){
  const a=heading(s),x=side*(width(s)+.98)
  const p=(d,h)=>point(s-.055,x+d,h)
  trim.line(point(s,x,-.3),point(s,x,2.14),.042,zinc)
  trim.box(point(s,x,.36),.91,1.99,.074,a,grey)
  sign.quad(p(-.45,.37),p(.45,.37),p(.45,2.34),p(-.45,2.34),white,
    111/2048,246/2048,801/2048,5/2048)
}

// Posts and wire continue beside the footway as the fields open up.
function wireFence(trim,from,to,start,end,side=-1){
  const p=(s,h)=>point(s,side*wallEdge(s,side)+.22,h)
  const wood=color(0x827565)
  if(from<end&&end<=to)trim.box(p(end,-.26),.099,1.36,.097,heading(end),wood,iron)
  for(let s=Math.max(start,from);s<Math.min(end,to);s+=4){
    trim.box(p(s,-.26),.099,1.36,.097,heading(s),wood,iron)
    for(const h of [.33,.64,.98])trim.line(p(s,h),p(s+4,h),.012,zinc,.012,4)
  }
}

// The ironwork follows the hump and sweeps away from the course into
// Station Road and Ballaugh Glen Road at two different radii.
function ballaughRails({trim,parget},side){
  const left=side<0,start=left?27617:27635.6,turn=left?27639:27640.7
  const radius=left?5.1:4.72,run=turn-start
  const length=run+radius*Math.PI*.5
  const spans=Math.round(length/.312)
  const whitewash=scale(white,1.81)
  const p=(i,h,offset=0)=>{
    const t=i*length/spans,angle=Math.max(0,t-run)/radius
    const s=start+Math.min(run,t)+Math.sin(angle)*(radius-offset)
    const d=.37+radius-(radius-offset)*Math.cos(angle)
    return point(s,side*(width(s)+d),h)
  }
  const base=left?.232:.331
  const rail=(a,b,r,tint)=>trim.line(a,b,r,tint,r,5)
  for(let i=0;i<spans;i++){
    const colour=left&&Math.floor(i/2)%2===0?black:whitewash
    const face=(j,h)=>p(j,h,-.211)
    const toe=(j,h)=>p(j,h,-.238)
    const back=(j,h)=>p(j,h,.19)
    trim.quad(toe(i,-.44),toe(i+1,-.44),toe(i+1,base-.031),toe(i,base-.031),colour,.32,.73,0,0,iron)
    trim.quad(toe(i,base-.031),toe(i+1,base-.031),face(i+1,base),face(i,base),colour)
    trim.quad(face(i,base),face(i+1,base),back(i+1,base),back(i,base),colour)
    parget.quad(back(i+1,-3.51),back(i,-3.51),back(i,base),back(i+1,base),whitewash,.31,3.46,i*.31,0,iron)
    // Slender white uprights sit in pairs below the black half hoops.
    for(const j of [i,i+.5])rail(p(j,base-.013),p(j,1.109),i%6===0&&j===i?.024:.014,whitewash)
    rail(p(i,1.106),p(i+1,1.106),.018,black)
    rail(p(i,1.259),p(i+1,1.259),.022,black)
    let last=p(i,1.106)
    for(let j=1;j<=6;j++){
      const a=j*Math.PI/6
      const end=p(i+.5-.5*Math.cos(a),1.106+.15*Math.sin(a))
      rail(last,end,.012,black)
      last=end
    }
  }
  for(const j of [0,spans]){
    const angle=j?heading(turn)+side*Math.PI*.5:heading(start)
    parget.box(p(j,-.32),.516,1.53,.42,angle,whitewash,grey)
    trim.box(p(j,1.21),.538,.074,.46,angle,whitewash)
  }
}

// Keep each strip close to the curved face of the inflated packs.
// Thin covers follow the inflated pads on the outside of the bridge.
// Inside, the same fabric hangs between stakes across the grass.
function sulbyCovers({sign,trim},side){
  const grass=side>0
  const start=grass?32346:32385,length=grass?5:6.15
  for(let i=0;i<(grass?8:5);i++){
    const first=start+i*length
    if(grass)for(const s of i===7?[first,first+length]:[first]){
      const post=h=>point(s,width(s)+2.5,h)
      trim.line(post(-.11),post(1.118),.04,iron)
    }
    const p=(j,t)=>{
      const f=grass?1-j/16:j/16,s=first+.011+f*(length-.022)
      const fold=Math.sin(3.14*f)*(.031+.011*Math.sin(j*1.8+i))
      const d=grass?2.48-fold*t:.199-.017*Math.cos(2.17*j+i)
      const h=grass?.18+.914*t-fold:.013+.886*t+.013*Math.cos(j*1.79+i)
      return point(s,side*(width(s)+d),h)
    }
    for(let j=0;j<16;j++)sign.quad(p(j,0),p(j+1,0),p(j+1,1),p(j,1),white,
      30.75/2048,86/2048,(2058+30.75*j)/2048,1512/2048,cream)
  }
}

function gingerCovers({sign},start,side,n){
  const pads=side>0
  for(let i=0;i<n;i++){
    const face=(j,h)=>{
      const f=side>0?1-j/16:j/16,s=start+6.15*i+.013+6.124*f
      const fold=.027*Math.sin(Math.PI*f)+.011*Math.sin(2.42*j+i)
      const d=(pads?.291:wallEdge(s,-1)-width(s)+.037)-fold
      return point(s,side*(width(s)+d),(pads?.142:.39)+h*.894-fold)
    }
    for(let j=0;j<16;j++)sign.quad(face(j,0),face(j+1,0),face(j+1,1),face(j,1),white,
      30.75/2048,86/2048,(2058+30.75*j)/2048,1410/2048,cream)
  }
}

function ballaughCovers({sign},start,side,distance){
  for(let i=0;i<4;i++){
    const p=(j,h)=>{
      const s=start+.05+i*6.15+(side<0?10-j:j)*.605
      return point(s,side*(width(s)+distance-.059),h+.009*Math.sin(j*2.1+i))
    }
    for(let j=0;j<10;j++)sign.quad(p(j+1,.157),p(j,.157),p(j,.929),p(j+1,.929),white,
      49.4/2048,81/2048,(1545+(9-j)*49.4)/2048,258/2048)
  }
}

// The gateways follow the individual front doors around the left bend.
function gardenWalls({trim,parget},side,start,gates){
  const whitewash=scale(white,1.75)
  const p=(s,h,d=0)=>point(s,side*(wallEdge(s,side)+d),h)
  for(const gate of gates){
    const end=gate-.97,cap=.68+.086*Math.cos(gate)
    for(let s=start;s<end;s++){
      const t=Math.min(end,s+1)
      const face=(y,h,d,r)=>parget.quad(p(s,y,d),p(t,y,d),p(t,h,r),p(s,h,r),whitewash,t-s,.72,s,0,cream)
      face(-.14,cap,0,0)
      face(cap,cap,-.047,.394)
      face(cap,-.17,.34,.34)
      trim.line(p(s,cap),p(t,cap),.047,whitewash,.047,5)
    }
    for(const s of [start,end]){
      parget.box(p(s,-.073,.15),.49,1.032,.481,heading(s),whitewash,grey)
      trim.box(p(s,.946,.15),.577,.082,.574,heading(s),whitewash,cream)
      trim.line(p(s,1.016,.15),p(s,1.156,.15),.229,whitewash,.056,4)
    }
    if(gate>31808&&gate<31836){
      for(const h of [.79,.96])trim.box(p((start+end)/2,h,.14),.107,.082,end-start,heading(start),whitewash)
    }
    if(gate===27787.5||gate===27808.1||gate===27831.4||gate===29634){
      for(const h of [.31,.941])trim.line(p(end,h,.168),p(gate+.97,h,.168),.026,black)
      for(let i=-5;i<=5;i++)trim.line(p(gate+i*.126,.29,.168),p(gate+i*.126,1.02,.168),.018,black)
    }
    start=gate+.97
  }
}

function bridgeGates({parget,trim}){
  const p=(s,h,d=2.31)=>point(s,width(s)+d,h)
  const wash=scale(white,1.83)
  for(const s of [32421.46,32423.23,32425.41]){
    const a=heading(s)
    parget.box(p(s,-.12),.56,1.977,.57,a,wash,cream)
    trim.box(p(s,1.81),.68,.101,.68,a,wash)
    trim.box(p(s,1.91),.47,.112,.47,a,wash)
    // Cast stone balls sit on square plinths over the iron gates.
    for(let j=0;j<9;j++){
      const h=i=>2.229-.242*Math.cos(Math.PI*i/9)
      const r=i=>Math.max(.006,.242*Math.sin(Math.PI*i/9))
      trim.line(p(s,h(j)),p(s,h(j+1)),r(j),wash,r(j+1),14)
    }
  }
  for(const [start,end] of [[32421.7,32423],[32423.47,32425.15]]){
    for(const h of [.29,.67,1.39])trim.line(p(start,h),p(end,h),.034,iron)
    for(let s=start;s<end;s+=.119)trim.line(p(s,.28),p(s,1.56),.018,iron,.016)
  }
  parget.box(p(32426.14,-.18),.51,1.65,1.43,heading(32426),wash,cream)
  trim.box(p(32426.14,1.47),.62,.12,1.53,heading(32426),iron)
  trim.box(p(32425.49,1.32,2.01),.042,.148,.366,heading(32425),black)

  // A pair of timber gates, weathered most heavily along the foot.
  const grey=color(0xc1b8a9)
  for(const s of [32437,32441])trim.box(p(s,-.12),.19,2.57,.18,heading(s),grey,iron)
  for(let i=0;i<48;i++){
    const s=32433+(i+.5)/6
    const height=2.18+.032*Math.cos(s*41)
    trim.box(p(s,.16),.082,height,.153,heading(s),scale(grey,.92+.23*Math.cos(22*s)),zinc)
  }
  for(const s of [32433,32437]){
    for(const h of [.39,2.07])trim.line(p(s,h,2.24),p(s+4,h,2.24),.072,zinc,.072,4)
    trim.line(p(s,.39,2.24),p(s+4,2.07,2.24),.069,zinc,.069,4)
  }
}

// The multi-stemmed cabbage tree just beyond Ballacaley Road.
function cabbageTree(trim,s,x){
  const bark=color(0x756250),green=color(0x617039),gold=color(0xc2b875)
  const p=(u,h,d)=>point(s+u,x+d,h)
  trim.line(p(0,-.25,0),p(.17,2.43,.08),.31,bark,.222,9)
  for(const [i,u,h,d] of [[0,0,5.27,.27],[1,-.62,4.32,-.38],[2,.84,4.51,.21],[3,.43,3.98,-.74]]){
    const head=p(u,h,d)
    trim.line(p(.17,2.37,.08),head,i?.109:.142,bark,.081,8)
    for(let j=0;j<76;j++){
      const a=i+j*2.4,b=j/76,r=.43+.63*Math.sin(3.1*b)
      const leaf=green.clone().lerp(gold,b<.2?.47:.13).multiplyScalar(.57+.74*b+.17*Math.cos(j))
      const frond=(t,k)=>{
        const w=.037*k*(1-t*t)
        return p(u+r*t*Math.cos(a)+w*Math.sin(a),h+t*(.64+1.17*b)-t*t*(1.52-.73*b),d+r*t*Math.sin(a)-w*Math.cos(a))
      }
      for(let k=0;k<4;k++)trim.quad(frond(k/4,-1),frond(k/4,1),frond((k+1)/4,1),frond((k+1)/4,-1),leaf)
    }
  }
}

function wildlifePark({trim,sign}){
  const s=29685.4,a=heading(s)-.38,c=Math.cos(a),sn=Math.sin(a)
  const [x,y,z]=point(s,-9.65)
  const p=(d,h,u=0)=>[x+c*d+sn*u,y+h,z+sn*d-c*u]
  for(const d of [-1.08,1.08]){
    trim.box(p(d,-.15),.146,2.49,.156,a,zinc,iron)
    trim.box(p(d,2.32),.21,.081,.208,a,cream)
  }
  trim.box(p(0,1.59,-.126),2.95,.714,.107,a,color(0x1b5241))
  sign.quad(p(-1.46,2.28,-.19),p(-1.46,1.607,-.19),p(1.46,1.607,-.19),p(1.46,2.28,-.19),
    white,94/2048,410/2048,1943/2048,1118/2048)
  // Low guard rails between the viewing area and the first blue pads.
  const rail=(s,h)=>point(s,-width(s)-1.71,h)
  for(let s=29692;s<=29716;s+=2){
    trim.box(rail(s,-.21),.131,1.29,.145,heading(s),grey,zinc)
    if(s===29716)break
    for(const y of [.39,.79])trim.box(rail(s+1,y),.079,.206,2.023,heading(s+1),blue,iron)
  }
}

// A low pitched roof with a wide opening towards the approaching riders.
function quarryPost({trim,parget,window}){
  const s=29720,a=heading(s)+.08,c=Math.cos(a),sn=Math.sin(a)
  const [x,y,z]=point(s,-8.4)
  const p=(t,h,d)=>[x+c*d+sn*t,y+h,z+sn*d-c*t]
  const paint=scale(cream,1.42),slate=color(0x66636a)
  parget.box(p(0,-.3,0),3.2,2.73,5.4,a,paint,grey)
  for(const dir of [-1,1]){
    const d=1.94*dir,t=2.71*dir
    parget.quad(p(t,2.42,-1.61),p(t,2.42,1.61),p(t,3.07,.01),p(t,3.07,-.01),paint,1.6,.34)
    trim.quad(p(-3.07,2.32,d),p(3.07,2.32,d),p(3.07,3.13,0),p(-3.07,3.13,0),slate)
    trim.box(p(0,2.17,d),.123,.163,6.14,a,iron)
    for(const u of [-3,3])trim.line(p(u,2.29,d),p(u,3.11,0),.083,zinc)
    trim.box(p(t,1.07,0),1.94,1.15,.106,a,iron)
    window.quad(p(t*1.023,1.151,-.91),p(t*1.023,1.151,.91),p(t*1.023,2.12,.91),p(t*1.023,2.12,-.91),grey)
  }
  for(const t of [-1.71,.16,1.94]){
    trim.box(p(t,1.05,1.62),.084,1.13,1.16,a,iron)
    trim.box(p(t,1,1.63),.217,.077,1.24,a,grey)
    window.quad(p(t-.49,1.13,1.68),p(t+.49,1.13,1.68),p(t+.49,2.09,1.68),p(t-.49,2.09,1.68),grey)
  }
}

// Lezayre Parish War Memorial at the east end of Church Road.
// Both plinths and the shaft are octagonal. A pale figure stands
// under the gabled canopy on the face towards the road.
function lezayreMemorial({trim}){
  const s=35789.9,a=heading(s)+.26
  const [x,y,z]=point(s,8.1,ground(s,8.1))
  const stone=color(0x8d7464),edge=color(0x9e8773),shade=color(0x655043)
  const profile=[[-.36,1.25],[.22,1.25],[.22,1.16],[.83,1.16],[.87,1.22],[.96,1.22],
    [1.04,.72],[1.14,.72],[1.18,.65],[1.84,.65],[1.87,.72],[1.98,.72],[2.06,.4],
    [2.34,.4],[2.39,.33],[2.56,.33],[2.64,.27],[3.55,.27],[3.59,.32],[3.69,.32],
    [3.74,.2],[4.38,.16],[4.46,.22],[4.52,.22],[4.58,.13],[4.58,0]]
  const face=b=>(u,h,d)=>[x-d*Math.cos(b)+u*Math.sin(b),y+h,z-d*Math.sin(b)-u*Math.cos(b)]
  for(let i=0;i<8;i++){
    const b=a+i*Math.PI/4,p=face(b)
    const corner=(side,r,h)=>p(side*r*Math.tan(Math.PI/8),h,r)
    for(let j=1;j<profile.length;j++){
      const [v,r]=profile[j-1],[w,t]=profile[j]
      const cap=t>r?shade:t<r?edge:stone
      trim.quad(corner(1,r,v),corner(-1,r,v),corner(-1,t,w),corner(1,t,w),cap,1,1,0,0,v===w?cap:shade)
    }
    for(const [d,h,l,w] of [[1.17,.31,.42,.64],[.66,1.28,.44,.38]]){
      trim.box(p(0,h,d),.047,l,w,b,cream,zinc)
      for(let j=0;j<6;j++)trim.box(p(0,h+.08+.054*j,d+.023),.012,.014,w*.73,b,zinc)
    }
  }
  const p=face(a)
  trim.box(p(0,4.51,0),.177,1.04,.202,a,stone,shade)
  trim.box(p(0,5.07,0),.178,.17,.78,a,edge,stone)
  trim.box(p(0,2.74,.38),.301,.081,.5,a,edge,shade)
  trim.box(p(0,2.82,.27),.024,.74,.228,a,iron)
  for(const side of [-1,1]){
    const u=.18*side
    trim.box(p(u,2.82,.34),.18,.679,.085,a,stone,shade)
    trim.line(p(u*1.42,3.49,.37),p(0,3.81,.37),.088,edge)
    trim.line(p(u*.24,2.81,.375),p(u*.16,3.13,.385),.037,cream,.048)
    trim.line(p(u*.42,3.31,.38),p(u*.32,3.11,.43),.032,white)
  }
  trim.line(p(0,3.01,.38),p(0,3.34,.38),.103,white,.077)
  trim.line(p(0,3.32,.38),p(0,3.45,.38),.044,cream,.062)
  trim.line(p(0,3.44,.38),p(0,3.5,.38),.078,white,.023)
}

// Opposite the churchyard a low timber fence sits on the wall.
// The lane opens onto estate railings beside the campsite.
function churchtownFences({trim},from,to){
  const oak=color(0x6c503e)
  for(let s=35471;s<35508;s+=2){
    if(s<from||s>=to)continue
    const p=(t,h,d=.21)=>point(t,-wallEdge(t,-1)-d,h)
    trim.box(p(s,.39),.108,1.12,.107,heading(s),oak,iron)
    const t=Math.min(35508,s+2)
    for(const h of [.547,.739,.931,1.123,1.315]){
      const top=h+.18
      trim.quad(p(s,h,.145),p(t,h,.145),p(t,top,.145),p(s,top,.145),scale(oak,.89+.13*Math.sin(h*39)),2,1,0,0,iron)
      trim.quad(p(s,top,.145),p(t,top,.145),p(t,top),p(s,top),oak)
    }
  }
  for(const [a,b,n] of [[35684,35694,5],[35701,35797,53],[35817,35908.22,49],[35909.77,36186,149]]){
    const field=a!==35684,tint=field?iron:white
    const rails=a>=35817?[.22,.51,.79,1.06]:field?[.31,.66,1.06]:[.47,.96]
    const p=(t,h)=>point(t,-width(t)-(a<35817?1.49:1.74),h)
    for(let j=0;j<=n;j++){
      const s=a+(b-a)*j/n
      if(s<from||s>=to)continue
      trim.box(p(s,-.29),.068,1.39,.068,heading(s),tint,iron)
      if(j<n)for(const h of rails){
        const r=field?.018:.052
        trim.line(p(s,h),p(a+(b-a)*(j+1)/n,h),r,tint,r,4)
      }
    }
  }
}

export function landmarks(batch,from,to){
  const here=s=>s>=from&&s<to
  for(const s of [274,284,527,575,1112,1156,7655,7684,23361]){
    if(here(s))for(const side of [-1,1])signals(batch,s,side)
  }
  // The school's iron fence follows the descent on top of the stone wall.
  for(const [a,b,h] of [[610,630,.79],[630,694,.52]]){
    const rail=(s,r)=>point(s,-wallEdge(s,-1)-.28,h+r)
    for(let s=Math.max(from,a);s<Math.min(to,b);s+=2){
      for(const y of [.13,1.04])batch.trim.line(rail(s,y),rail(s+2,y),.033,blue)
      for(let i=0;i<12;i++){
        const t=s+i/6
        batch.trim.line(rail(t,i?.12:-.2),rail(t,1.11),i?.014:.048,blue)
      }
    }
  }
  // Paired 40 mph signs at the entrance to the campsite.
  if(here(2220))for(const side of [-1,1]){
    const s=2220,a=heading(s),x=side*(width(s)+(side<0?1.64:1.49))
    const p=(d,h)=>point(s-.088,x+d,h)
    batch.trim.line(point(s,x,-.21),point(s,x,2.995),.056,zinc)
    batch.trim.box(point(s-.061,x,2.16),.852,.852,.037,a,grey)
    batch.sign.quad(p(-.394,2.192),p(.394,2.192),p(.394,2.98),p(-.394,2.98),
      white,376/2048,376/2048,1604/2048,1652/2048)
  }
  // Vertical vinyl boards are strapped above the foot of the column.
  for(const [s,d,h] of peelLights)if(h&&here(s)){
    const a=heading(s)+.21,c=Math.cos(a),r=Math.sin(a)
    const [x,y,z]=point(s,width(s)+d)
    const p=(t,v,depth=.141)=>[x+c*t-r*depth,y+h+v,z+r*t+c*depth]
    batch.trim.box(p(0,0,.114),.47,1.82,.036,a,red)
    batch.print.sign(3,p(.235,0),p(.235,1.82),p(-.235,1.82),p(-.235,0),.13,.74)
    for(const v of [.21,1.61])batch.trim.box(p(0,v,.052),.44,.044,.092,a,zinc)
  }
  for(const [side,stations,mesh] of quarterbridge)if(here(stations[0][0])){
    if(mesh!=='open')raceBanners(batch,side,stations)
    if(mesh)catchFence(batch,stations,mesh==='open')
  }
  if(here(2792))roundaboutSign(batch,2792,-width(2792)-.6)
  if(here(2924))roundaboutSign(batch,2924,-width(2924)-1.08)
  if(here(jubileeOak[0]))oakIsland(batch)
  if(here(2842)){
    const surface=(s,x)=>{
      const [u,,v]=point(s+.377*x,x)
      return [u,17.66-.006*x+.017*Math.sin(1.18*u+.94*v),v]
    }
    const water=color(0x314543)
    for(let s=2836;s<2849;s++)
      batch.window.quad(surface(s,-22),surface(s+1,-22),surface(s+1,22),surface(s,22),water,.72,29,s*.72)
  }
  for(const [side,a,b] of [[-1,2774,2793],[-1,2818,2833],[1,2861,2885]]){
    if(here(a))bridgeRails(batch,side,a,b)
  }
  for(const [side,run] of braddanBanners)if(here(run[0][0]))raceBanners(batch,side,run,20)

  if(to>5821&&from<7450)overhead(batch,from,to,5821,7450,1,[6094,6484,6991])
  if(here(4197))boards(batch,4197,4237,-1,5,1.32)
  if(here(4314))boards(batch,4314,4354,1,14,1.3)

  if(to>10255&&from<12190)overhead(batch,from,to,10255,12190,-1,[10411,10840,11152,11815])
  if(here(11507))boards(batch,11507,11562,-1,1,.16)
  if(here(12394))signals(batch,12394,-1)
  if(here(12398))boards(batch,12398,12433,-1,14,1.04)
  if(here(12421))signals(batch,12421,1)

  if(to>12564&&from<13256)overhead(batch,from,to,12564,13256,-1,[12681,12876,13188])
  if(here(14219))boards(batch,14219,14244,-1,color(0xe7bc3c),.18)
  valleyBoards(batch,from,to)
  if(here(15618)){
    // The post box stands on the roadside of the pole beside the red kiosk.
    const at=(s,x,h)=>point(s,x,ground(s,x)+h)
    const a=heading(15618)
    batch.trim.line(at(15618.1,9.61,-.28),at(15618.1,9.61,7.64),.132,color(0x5a4c41),.083,9)
    batch.trim.line(at(15617.8,9.12,-.12),at(15617.8,9.12,.83),.068,black)
    batch.trim.box(at(15617.8,9.12,.67),.386,.683,.453,a,red)
    batch.trim.box(at(15617.8,9.12,1.34),.417,.061,.476,a,red)
    batch.trim.box(at(15617.8,8.921,1.21),.025,.046,.312,a,black)
    batch.trim.box(at(15617.8,8.921,.81),.021,.214,.173,a,cream)
  }

  if(here(15900)){
    // Five-bar gate at the top of the field entrance.
    const a=heading(15900.3),wood=color(0x796455)
    const post=(s,h)=>point(s,-13.8,h)
    for(const s of [15898,15902.6])batch.trim.box(post(s,-.47),.187,2.24,.184,a,wood,grey)
    for(let i=0;i<5;i++){
      const h=.417+.264*i
      batch.trim.line(post(15898,h),post(15902.6,h),.051,wood,.051,4)
    }
    batch.trim.line(post(15898,.417),post(15902.6,1.472),.051,wood,.051,4)
  }
  if(here(15829))bendBoard(batch,15829,-1)
  if(here(16370))chapelGate(batch)
  if(to>16204&&from<16412)overhead(batch,from,to,16204,16412,1,[16321])
  if(to>17195&&from<18295)overhead(batch,from,to,17195,18295,1,[17351,17585,17897])
  if(to>20066&&from<20583)overhead(batch,from,to,20066,20583,-1,[20339,20456])
  if(to>21049&&from<21508)overhead(batch,from,to,21049,21508,-1,[21049,21322])
  if(here(20919)){
    const rail=(s,h)=>point(s,wallEdge(s,1)-.12,h)
    for(let s=20919;s<21015;s+=2){
      batch.trim.box(rail(s,-.21),.136,1.42,.131,heading(s),white,zinc)
      for(const h of [.49,1.14])batch.trim.line(rail(s,h),rail(s+2,h),.061,white)
    }
  }

  if(to>22669&&from<22988)overhead(batch,from,to,22669,22988,-1,[22708,22864,22981])
  if(here(22806)){
    const rail=(s,h)=>point(s,-wallEdge(s,-1)-1.42,h)
    for(let s=22806;s<22896;s+=2.5){
      if(s>22828&&s<22836)continue
      batch.trim.box(rail(s,-.14),.12,1.45,.12,heading(s),cream,zinc)
      if(s+2.5>22828&&s<22836)continue
      for(const h of [.84,1.21])batch.trim.line(rail(s,h),rail(s+2.5,h),.061,white)
    }
  }
  if(here(22955))douglasCorner(batch)
  for(const s of [23099,23698])if(here(s))for(const side of [-1,1])beacon(batch,s+side*1.72,side)

  if(here(24241))villageSign(batch,24241,-1,true)
  if(here(24298))bendBoard(batch,24298,1,.68)
  if(here(24371))for(const side of [-1,1])villageSign(batch,24371,side)
  if(to>24524&&from<24570)overhead(batch,from,to,24524,24570,1,[24563])
  if(to>24620&&from<=24700)rhencullenFence(batch.trim,from,to)
  if(to>24742.5&&from<25052)overhead(batch,from,to,24742.5,25052,1,[24742.5],-7.5)
  if(to>25222&&from<25338)bishopscourtFence(batch.trim,from,to)
  if(here(25343))estateEntrance(batch)
  if(here(25392))bendWarning(batch,25392)
  if(to>25522&&from<25740)overhead(batch,from,to,25522,25740,1,[25600])

  if(here(26045))noEntry(batch.trim,26045,1.55,.91)
  if(to>26040&&from<26080)overhead(batch,from,to,26040,26080,1,[26040],-5.7)
  if(here(26532))alpineShelter(batch)

  if(to>26790&&from<26842){
    const p=(s,h)=>point(s,-wallEdge(s,-1),h)
    const whitewash=scale(white,1.65)
    for(let s=Math.max(26790,from);s<Math.min(to,26815);s++){
      batch.parget.box(p(s+.5,-.13),.32,1.96,1.02,heading(s),whitewash,zinc)
      batch.trim.line(p(s,1.83),p(s+1,1.83),.19,iron,.19,4)
    }
    for(const s of [26815,26832,26841])if(here(s)){
      batch.trim.box(p(s,-.1),.54,1.61,.54,heading(s),whitewash,grey)
      batch.trim.box(p(s,1.51),.62,.086,.62,heading(s),cream)
    }
    if(here(26836))for(const h of [.38,.74,1.12])batch.trim.line(p(26832,h),p(26841,h),.057,white)
  }
  if(here(27125))noEntry(batch.trim,27125,2.21,1.48)
  if(to>27136&&from<27344)wireFence(batch.trim,from,to,27136,27344)
  if(here(27351)){
    const x=-width(27351)-1.67
    const p=(d,h)=>point(27350.93,x+d,h)
    for(const d of [-.72,.72])batch.trim.line(point(27351,x+d,-.21),point(27351,x+d,1.41),.046,zinc)
    batch.sign.quad(p(-.97,1.06),p(.97,1.06),p(.97,1.59),p(-.97,1.59),white,
      578/2048,157/2048,933/2048,88/2048)
  }
  if(here(27379))approachBoard(batch,27379,-1)
  if(here(27403))villageSign(batch,27403,-1,true)

  if(to>27435&&from<27600)overhead(batch,from,to,27435,27600,1,[27474,27552])
  if(here(27566))approachBoard(batch,27566,1)
  for(const [start,end,side] of [[27433,27463,1],[27488,27512,-1]]){
    const p=(s,h)=>point(s,side*wallEdge(s,side),h)
    for(let s=Math.max(start,from);s<Math.min(end,to);s++){
      const pier=(s-start)%8
      if(pier===2)continue
      batch.parget.box(p(s+.5,-.19),.29,.981,1.019,heading(s),scale(white,1.77),grey)
      if(pier===1||pier===3){
        const t=s+(pier===1?.842:.158)
        batch.trim.box(p(t,.16),.39,.89,.36,heading(s),white)
        batch.trim.box(p(t,1.05),.45,.066,.423,heading(s),cream)
      }
    }
  }
  if(to>27552&&from<27587){
    // Timber screen wraps around the display row, then meets the stone wall.
    const plank=(s,x,a,c)=>batch.trim.box(point(s,x,-.09),.082,2.19,.205,a,c,zinc)
    for(let j=0;j<156;j++){
      const t=j*.212,s=27554+t,x=-width(s)-Math.min(8,2.27+.55*(27587-s))
      if(s>=from&&s<to)plank(s,x,heading(s)+(s>27576.6?.5:0),scale(cream,.66+.115*Math.sin(j*19.8)))
    }
  }

  if(here(27611))ballaughCovers(batch,27611,1,.35)
  if(here(27779))gardenWalls(batch,1,27749,[27756.4,27767.4,27777.9,27787.5,27793.7,27808.1,27813.7,27824.7,27831.4,27840.1])
  if(here(27702))ballaughCovers(batch,27702,-1,1.39)
  if(here(27634)){
    for(const side of [-1,1])ballaughRails(batch,side)
    // The water stays nearly level underneath the rising deck.
    const surface=(s,x)=>{
      const [u,,v]=point(s,x)
      return [u,32.94+.012*x+.006*Math.cos(u+v*3),v]
    }
    const water=color(0x31494a)
    for(let s=27590;s<27641;s++){
      const x=s>27628?25:0
      batch.window.quad(surface(s,-15),surface(s+1,-15),surface(s+1,x),surface(s,x),water,.78,(15+x)*.61,s*.78)
    }
  }

  if(to>27678&&from<29030)overhead(batch,from,to,27678,29030,1,[27678,27762],19)
  if(here(28425))bendWarning(batch,28425)
  if(here(28825))streamCottage(batch)
  if(here(28860))bendWarning(batch,28860)
  if(here(29154)){
    const x=width(29154)+.88,a=heading(29154)
    const p=(u,h)=>point(29153.88,x+u,h)
    batch.trim.line(point(29154,x,-.56),point(29154,x,3.32),.092,zinc,.071,10)
    batch.trim.box(point(29153.91,x,2.35),.632,.65,.044,a,iron)
    batch.sign.quad(p(-.309,2.37),p(.309,2.37),p(.309,2.988),p(-.309,2.988),white,100/2048,100/2048,1546/2048,1148/2048)
  }
  if(here(29537))approachBoard(batch,29537,-1)
  if(here(29628))bendWarning(batch,29628,1)
  if(here(29634))gardenWalls(batch,-1,29623,[29634,29643])
  if(here(29685.4))wildlifePark(batch)
  if(here(29720))quarryPost(batch)
  if(here(29873)){
    const gate=(s,h)=>point(s,-width(s)-2.32,h)
    const green=color(0x38473a)
    for(const s of [29870.9,29875.8])batch.ashlar.box(gate(s,-.23),.433,1.47,.454,heading(s),grey,iron)
    for(let i=0;i<=4;i++)batch.trim.line(gate(29871,.29+i*.2),gate(29875.8,.29+i*.2),.029,green)
    for(const s of [29871.24,29873.36,29875.51])batch.trim.line(gate(s,.22),gate(s,1.16),.032,green)
    batch.trim.line(gate(29871.24,.29),gate(29875.51,1.09),.022,green)
  }
  if(here(29994)){
    // The trough is set against the plantation wall, behind the pads.
    const t=29994,a=heading(t),x=width(t)+1.39
    batch.ashlar.box(point(t,x,-.18),.71,.66,2.17,a,grey,iron)
    for(const side of [-1,1]){
      batch.ashlar.box(point(t,x+.287*side,.47),.134,.176,2.17,a,cream,grey)
      batch.ashlar.box(point(t+side,x,.47),.69,.176,.135,a,cream,grey)
    }
    batch.trim.box(point(t,x,.52),.49,.019,1.85,a,iron)
  }
  if(here(30313)){
    const at=(s,h)=>point(s,wallEdge(s,1),h)
    for(let s=30304;s<=30322;s+=3){
      batch.trim.line(at(s,-.12),at(s,1.48),.061,zinc,.046,8)
      if(s<30322)for(const h of [.96,1.39])batch.trim.line(at(s,h),at(s+3,h),.037,white)
    }
  }
  if(to>30326&&from<31015)overhead(batch,from,to,30326,31015,-1,[30599,30833],13)
  if(here(30380))gardenWalls(batch,-1,30369,[30382,30391])
  if(here(30463))bendWarning(batch,30463)
  if(to>30581&&from<30601)wireFence(batch.trim,from,to,30581,30601)
  if(here(30574))gardenWalls(batch,1,30573,[30576.5])
  if(here(30608))cabbageTree(batch.trim,30608,6.99)
  if(here(31036))boards(batch,31036,31056,-1,0,.48)
  if(here(31274)){
    // Iron rails sit on the low stone plinth, with a pier at each driveway.
    const p=(s,h)=>point(s,wallEdge(s,1)+.22,h)
    for(const [a,b] of [[31241,31259.8],[31266.2,31284.6],[31291.5,31303],[31309,31318]]){
      const n=Math.ceil((b-a)/2.5)
      for(let j=0;j<n;j++){
        const u=a+(b-a)*j/n,v=a+(b-a)*(j+1)/n
        for(const h of [.68,1.12])batch.trim.line(p(u,h),p(v,h),.028,iron)
        if(j){
          batch.trim.line(p(u,.27),p(u,1.27),.042,black)
          batch.trim.line(p(u,1.21),p(u,1.36),.079,iron,.011,5)
        }
      }
      for(const s of [a,b]){
        batch.parget.box(p(s,-.04),.56,1.32,.54,heading(s),grey,iron)
        batch.trim.box(p(s,1.26),.61,.11,.61,heading(s),white,grey)
      }
    }
  }
  if(here(31700)){
    const fence=(s,y)=>point(s,width(s)+3.42,y)
    for(let s=31686;s<=31716;s+=2.5){
      batch.trim.box(fence(s,-.09),.13,1.22,.13,heading(s),iron)
      if(s<31716)for(const h of [.46,.89])batch.trim.line(fence(s,h),fence(s+2.5,h),.061,iron,.061,4)
    }
  }
  if(here(31732)){
    const s=31732,x=-width(s)-1.27
    const at=(u,h)=>point(s-.058,x+u,h)
    batch.trim.line(point(s,x,-.09),point(s,x,3.18),.047,zinc)
    batch.sign.quad(at(-.613,2.38),at(.613,2.38),at(.613,3.18),at(-.613,3.18),white,
      118/2048,74/2048,1543/2048,1487/2048)
  }
  if(here(31735))gardenWalls(batch,1,31726.9,[31734,31745])
  if(here(31806)){
    const s=31806,x=-width(s)-2.36
    for(const u of [-1.06,1.06])batch.trim.box(point(s,x+u,-.17),.096,3.14,.076,heading(s),zinc)
    const panel=(u,y)=>point(s-.059,x+u,y)
    batch.sign.quad(panel(-1.31,1.22),panel(1.31,1.22),panel(1.31,2.89),panel(-1.31,2.89),white,
      104/2048,67/2048,1936/2048,1032/2048)
  }
  if(here(31821))gardenWalls(batch,1,31809.46,[31813,31820.2,31829.5,31835])
  if(here(31845))gardenWalls(batch,-1,31836.21,[31842.4,31849.85])
  if(here(31856)){
    // Tall timber gate just beyond the telephone box.
    const wood=color(0x995c37)
    const p=(s,h)=>point(s,-wallEdge(s,-1)-.19,h)
    for(const s of [31853,31857.9])batch.parget.box(p(s,-.06),.398,1.56,.348,heading(s),cream)
    for(let j=0;j<32;j++){
      const s=31853.261+.141*j
      batch.trim.box(p(s,.09),.122,1.04+.23*Math.sin(j*Math.PI/31),.13,heading(s),scale(wood,.9+.19*Math.cos(s*2)))
    }
  }
  if(here(31902))gardenWalls(batch,-1,31890.5,[31893,31905.3,31909.71])
  if(here(31923))gardenWalls(batch,-1,31919,[31923,31927.75])
  if(here(31954))gardenWalls(batch,-1,31947.98,[31954,31960.84])
  if(here(31945)){
    const p=(s,y)=>point(s,width(s)+.958,y)
    for(const [a,b,shade] of [[31938.1,31944,white],[31945.1,31949.2,white],[31949.2,31958.9,iron]]){
      batch.parget.box(p((a+b)/2,.01),.306,1.027,b-a,heading((a+b)/2),scale(shade,1.66),shade)
      batch.trim.box(p((a+b)/2,1.037),.38,.076,b-a,heading((a+b)/2),white)
    }
  }
  if(here(31998)){
    cabbageTree(batch.trim,31998,7.49)
    gardenWalls(batch,1,31997,[32002])
  }
  if(here(32014.5))approachBoard(batch,32014.5,-1)
  if(here(32046.5))countdown(batch.trim,32046.5,4)
  if(here(32125.5))countdown(batch.trim,32125.5,3)
  if(here(32205.5))countdown(batch.trim,32205.5,2)
  if(here(32266))gardenWalls(batch,1,32260.2,[32264.4,32271.7,32277.3])
  if(here(32294)){
    gardenWalls(batch,1,32288,[32294.7,32300.4])
    const p=(u,h,d=0)=>point(32294+d,-width(32294)-3.48+u,h)
    for(const i of [-1,1])batch.trim.line(p(i*.798,.37),p(i*.798,3.11),.043,zinc)
    batch.trim.box(p(0,1.99),2.28,1.264,.129,heading(32294),zinc)
    batch.sign.quad(p(-1.13,2,-.073),p(1.13,2,-.073),p(1.13,3.244,-.073),p(-1.13,3.244,-.073),
      white,390/2048,216/2048,2058/2048,1611/2048)
  }
  if(here(32366)){
    sulbyCovers(batch,1)
    const pole=h=>point(32360,-width(32360)-2.1,h)
    batch.trim.line(pole(-.37),pole(7.38),.142,iron,.09,9)
    batch.trim.line(pole(7.28),point(32360,-width(32360)-.34,7.71),.043,zinc)
    batch.trim.box(point(32360,-width(32360)-.26,7.66),.74,.133,.27,heading(32360),grey)
  }
  if(here(32406)){
    sulbyCovers(batch,-1)
    const water=color(0x364e47)
    const surface=(s,x)=>{
      const [u,,v]=point(s,x)
      return [u,12.43+.004*x+.013*Math.sin(.8*u+v*1.7),v]
    }
    for(let s=32395;s<32420;s++){
      batch.window.quad(surface(s,-26),surface(s+1,-26),surface(s+1,26),surface(s,26),water,.83,37,s*.83)
    }
  }
  if(here(32431))bridgeGates(batch)
  if(to>35471&&from<36187)churchtownFences(batch,from,to)
  if(here(35789.9))lezayreMemorial(batch)
  if(to>35817&&from<36136){
    const post=(s,h)=>point(s,width(s)+1.77,ground(s,width(s)+1.77)+h)
    for(let s=35841;s<36136;s+=3.6){
      if(s<from||s>=to)continue
      batch.trim.box(post(s,-.31),.101,1.42,.108,heading(s),white,zinc)
      for(const h of [.41,.76,1.04])batch.trim.line(post(s,h),post(s+3.6,h),.008,iron,.008,4)
    }
  }
  if(to>36468&&from<36632){
    wireFence(batch.trim,from,to,36468,36524,1)
    wireFence(batch.trim,from,to,36532,36632,1)
  }
  if(here(36335)){
    const p=(s,h)=>point(s,-width(s)-1.79,h)
    for(const s of [36333.12,36337.88])batch.trim.box(p(s,-.23),.172,1.54,.173,heading(s),zinc,iron)
    for(let i=0;i<6;i++)batch.trim.line(p(36333.19,.15+.182*i),p(36337.81,.15+.182*i),.024,iron)
    batch.trim.line(p(36333.23,.16),p(36337.76,1.06),.032,iron)
  }
  if(here(36526)){
    const p=(s,h)=>point(s,width(s)+4.41,h)
    for(const s of [36524.6,36528.2])batch.trim.line(p(s,-.12),p(s,1.15),.073,zinc)
    for(const h of [.32,.93])batch.trim.line(p(36524.6,h),p(36528.2,h),.037,grey)
    batch.trim.box(p(36524.6,.65),.057,.44,.53,heading(36524.6),white)
  }
  if(here(36201)){
    const p=(s,d,h)=>point(s,-width(s)-d,h)
    for(const s of [36186.33,36193.67,36209.34]){
      batch.ashlar.box(p(s,1.83,-.26),.68,2.11,.66,heading(s),cream,grey)
      batch.trim.box(p(s,1.83,1.83),.78,.131,.75,heading(s),grey)
    }
    // Open shelter and low table for the marshals at the end of the estate.
    const s=36200,a=heading(s)
    batch.trim.box(p(s,5.72,-.17),.109,2.34,3.7,a,grey,iron)
    for(const t of [s-1.8,s+1.8])batch.trim.box(p(t,4.73,-.16),2.1,2.33,.082,a,cream,zinc)
    batch.trim.box(p(s,4.61,2.13),2.56,.13,3.98,a,iron)
    batch.trim.box(p(s,4.95,.51),.42,.065,3.54,a,zinc)
    for(const t of [s-1.66,s+1.66])batch.trim.box(p(t,4.95,-.13),.36,.64,.085,a,iron)
  }
  for(const [s,x] of [[35671,-5.11],[35770.6,4.1]]){
    if(!here(s))continue
    const p=h=>point(s,x,h)
    batch.trim.line(p(-.28),p(2.68),.046,zinc)
    batch.trim.box(p(2.13),.45,.48,.069,heading(s),white)
    batch.trim.box(p(2.61),.48,.08,.085,heading(s),blue)
    batch.trim.box(p(1.26),.061,.543,.34,heading(s),cream,grey)
  }
  if(here(35804.2)){
    const a=heading(35804.2)+1.08,p=h=>point(35804.2,9,ground(35804.2,9)+h)
    batch.trim.line(p(-.33),p(.68),.073,iron)
    batch.trim.box(p(.65),.45,.69,.39,a,red)
    batch.trim.box(p(1.34),.49,.049,.431,a,red)
  }
  const end=lezayrePoles.at(-1)[0]+1
  if(to>32433&&from<end)overhead(batch,from,to,32433,end,1,[32950,33385],18)
  if(here(32494))gardenWalls(batch,1,32488,[32492.2,32496.4,32500.4])
  if(here(32504)){
    const green=color(0x254346)
    const rail=(s,h,d=.779)=>point(s,-width(s)-d,h)
    for(let s=32489;s<=32525;s+=2){
      batch.trim.box(rail(s,-.32,.87),.146,1.49,.14,heading(s),green,iron)
      if(s===32525)break
      for(const h of [.116,.54,1.012]){
        const face=(u,y)=>rail(u,h+y)
        batch.trim.quad(face(s,0),face(s+2,0),face(s+2,.137),face(s,.137),green)
        batch.trim.quad(face(s,.137),face(s+2,.137),rail(s+2,h+.137,.851),rail(s,h+.137,.851),scale(green,1.33))
      }
    }
  }
  if(here(32531)){
    // The field gate is roped off opposite the turn into Carrick Park.
    const post=(s,h)=>point(s,-width(s)-1.41,h)
    for(const s of [32525.59,32533.94])batch.trim.line(post(s,-.2),post(s,1.21),.06,iron)
    const rope=i=>post(32525.59+i*.835,.91-.22*Math.sin(i*Math.PI/10))
    for(let i=0;i<10;i++)batch.trim.line(rope(i),rope(i+1),.019,white)
    approachBoard(batch,32535.14,-1)
    bendWarning(batch,32537)
  }
  if(here(32568)){
    for(let s=32554;s<32582;s+=2){
      const pos=t=>point(t,width(t)+4.22,.14)
      fieldWall(batch.ashlar,pos(s),pos(s+2),.55,heading(s),2)
    }
  }
  if(here(32599))gingerCovers(batch,32587.1,1,5)
  if(here(32680)){
    gingerCovers(batch,32664,-1,4)
    gingerCovers(batch,32684.34,1,1)
  }
  if(here(32689)){
    const post=(s,h)=>point(s,-wallEdge(s,-1)-.77,h)
    const lamp=(x,h)=>point(32689,-wallEdge(32689,-1)-.77+x,h)
    batch.trim.line(lamp(0,6.04),lamp(.93,6.61),.043,grey)
    batch.trim.box(lamp(.93,6.55),.47,.122,.28,heading(32689),grey,iron)
    batch.trim.line(post(32689,7.53),point(32683,7.1,5.58),.016,black)
  }
  if(to>32664&&from<32714){
    // White ironwork continues behind the banners along the inside wall.
    const rail=(s,h)=>point(s,-wallEdge(s,-1)-.092,h)
    const enamel=scale(white,1.84)
    for(let s=Math.max(from,32664);s<Math.min(to,32714);s++){
      batch.trim.line(rail(s,.38),rail(s,1.167),.022,enamel)
      for(const h of [.61,.824,1.04,1.236])batch.trim.line(rail(s,h),rail(s+1,h),.018,enamel)
      batch.trim.line(rail(s,1.16),rail(s+.077,1.236),.021,enamel)
    }
    if(here(32714))batch.trim.line(rail(32714,.39),rail(32714,1.236),.021,enamel)
  }
  if(here(32940)){
    // Capped piers at the ends of the whitewashed wall on the brow.
    const face=s=>point(s,wallEdge(s,1)+.171,-.21)
    for(const s of [32936.71,32943.93]){
      const cap=face(s),angle=heading(s)
      batch.parget.box(cap,.57,1.83,.59,angle,scale(white,1.66),grey)
      cap[1]+=1.81
      batch.trim.box(cap,.632,.096,.662,angle,scale(white,1.38),grey)
    }
    batch.trim.box(point(32946.71,wallEdge(32946.71,1)-.095,.79),.048,.156,.31,heading(32946.71),iron)
  }
  if(here(33156.4)){
    // The red cross faces approaching riders just before the marshal post.
    const s=33156.4,x=-width(s)-1.04
    const p=(u,h)=>point(s-.071,x+u,h)
    batch.trim.line(point(s,x,-.21),point(s,x,2.18),.048,zinc)
    batch.trim.box(point(s,x,1.27),.89,.89,.068,heading(s),scale(white,2.03),iron)
    for(const d of [-1,1]){
      batch.trim.quad(p(-.44*d,1.27),p(-.305*d,1.27),p(.44*d,2.16),p(.305*d,2.16),red)
    }
  }
  for(const s of [33179,33191])if(here(s)){
    const p=(t,h)=>point(t,wallEdge(t,1)-.095,h)
    batch.trim.quad(p(s,.14),p(s+2.15,.14),p(s+2.15,1.05),p(s,1.05),scale(white,1.64))
    for(const t of [s+.2,s+1.94])batch.trim.line(p(t,-.23),p(t,1.04),.027,grey)
  }
  if(here(33193)){
    // The narrow leaves fan out from forks above the clipped hedge.
    const p=(u,h,d=0)=>point(33193+u,-width(33193)-2.73-d,h)
    batch.trim.line(p(0,-.3),p(.12,2.71),.179,zinc,.128)
    for(const [x,y,z] of [[-.64,4.19,.36],[.32,4.57,.16],[.71,3.67,-.34]]){
      batch.trim.line(p(.12,2.63),p(x,y,z),.112,zinc,.083)
      for(let i=0;i<94;i++){
        const angle=i*2.4,r=.24+.69*i/94,h=1.02-1.85*(i/94)**1.6
        const leaf=(t,w)=>p(x+r*t*Math.cos(angle)-w*Math.sin(angle),y+t*h+.84*t*(1-t),z+r*t*Math.sin(angle)+w*Math.cos(angle))
        const shade=scale(i>82?zinc:color(0x69793c),.92+.42*Math.cos(1.72*i))
        batch.trim.quad(leaf(0,0),leaf(.38,.046),leaf(1,0),leaf(.38,-.046),shade)
      }
    }
  }
  if(here(33271)){
    const gate=(s,h)=>point(s,wallEdge(s,1)+.16,h)
    for(const s of [33270.84,33273.13])batch.parget.box(gate(s,-.13),.42,1.41,.42,heading(s),white)
    for(const h of [.27,.88])batch.trim.line(gate(33271,h),gate(33273,h),.069,white,.069,4)
    for(let i=0;i<13;i++){
      const s=33271.14+.14*i
      batch.trim.box(gate(s,.16),.113,.92,.067,heading(s),white,grey)
    }
    const oak=color(0xaa926a)
    for(let i=0;i<100;i++){
      const s=33273.2+i*.158
      batch.trim.box(gate(s,.83),.146,.971+.026*Math.sin(i*2),.052,heading(s),scale(oak,.94+.09*Math.cos(i*6.83)),zinc)
    }
  }
  if(here(33336)){
    // The low wall and iron palings turn in at the gate beside the tree.
    const fence=(s,h)=>point(s,-wallEdge(s,-1)-.19,h)
    for(const s of [33328.81,33334.13,33342.84]){
      batch.ashlar.box(fence(s,-.14),.49,1.42,.49,heading(s),grey,iron)
      batch.trim.box(fence(s,1.26),.58,.103,.58,heading(s),cream)
    }
    for(const h of [.633,1.18]){
      for(let s=33334;s<33343;s++)batch.trim.line(fence(s,h),fence(s+1,h),.024,iron)
    }
    for(let j=0;j<58;j++){
      const s=33334.4+j*.142
      batch.trim.line(fence(s,.57),fence(s,1.266),.015,black)
      batch.trim.line(fence(s,1.266),fence(s,1.369),.038,iron,.002,4)
    }
  }
  if(here(33555)){
    const gate=(t,h)=>point(t,-wallEdge(t,-1)-.19,h)
    const green=color(0x3b523f)
    for(const s of [33552.87,33558.16])batch.ashlar.box(gate(s,-.12),.52,1.71,.53,heading(s),grey)
    for(let i=0;i<38;i++){
      const s=33553.2+.124*i
      batch.trim.box(gate(s,.17),.074,1.24,.119,heading(s),green,iron)
    }
    for(const h of [.24,1.32])batch.trim.line(gate(33553,h),gate(33558,h),.056,green,.056,4)
  }
  if(here(33568)){
    const wash=scale(white,1.79)
    for(const s of [33564.85,33571.15]){
      const p=(h,d=.21)=>point(s,wallEdge(s,1)+d,h)
      const a=heading(s)
      batch.parget.box(p(-.17),.59,1.74,.61,a,wash,white)
      batch.trim.box(p(.08),.682,.197,.71,a,wash)
      batch.trim.box(p(1.544),.73,.11,.75,a,wash)
      batch.trim.line(p(1.643),p(1.814),.472,wash,.1,4)
      batch.trim.box(p(1.083,-.1),.035,.217,.369,a,iron)
      for(const h of [1.13,1.22])batch.trim.box(p(h,-.122),.016,.013,.297,a,cream)
    }
  }
  if(here(33618)){
    const cap=color(0x514e47)
    for(const s of [33615.86,33621.15]){
      const p=point(s,-wallEdge(s,-1)-.23,-.12)
      batch.ashlar.box(p,.611,1.56,.591,heading(s),cap,iron)
      batch.trim.box([p[0],p[1]+1.55,p[2]],.68,.097,.674,heading(s),grey)
    }
  }
  for(const [s,d] of [[33693.5,2.42],[33746,3.02]]){
    if(!here(s))continue
    const gate=(t,h)=>point(s+t,width(s+t)+d,h)
    const steel=s===33746?zinc:scale(iron,.69)
    for(const t of [-2.36,2.36])batch.trim.box(gate(t,-.17),.179,1.52,.181,heading(s),grey)
    for(let j=0;j<6;j++)batch.trim.line(gate(-2.31,.22+j*.192),gate(2.31,.22+j*.192),.025,steel)
    for(const t of [-2.19,0,2.19]){
      batch.trim.line(gate(t,.2),gate(t,1.2),.031,steel)
      if(t)batch.trim.line(gate(t,1.18),gate(0,.23),.021,steel)
    }
  }
  if(here(34237)){
    const p=(s,h)=>point(s,-width(s)-4.19,h)
    for(const s of [34232.38,34234.52,34237.07,34239.48,34241.65])batch.trim.line(p(s,-.17),p(s,1.36),.077,grey)
    for(let i=0;i<6;i++){
      const h=.27+.19*i
      batch.trim.line(p(34232.38,h),p(34241.65,h),.027,zinc)
    }
    for(const s of [34232.38,34237.07])batch.trim.line(p(s,1.2),p(s+4.58,.26),.032,zinc)
  }
  if(here(34270)){
    const p=(s,h)=>point(s,-width(s)-4.39,h)
    const green=color(0x324d3b)
    batch.trim.box(p(34266.88,-.08),1.65,.54,2.54,heading(34267),green,iron)
    batch.trim.box(p(34266.88,2.53),2.03,.16,2.88,heading(34267),green)
    for(const s of [34265.76,34268])for(const d of [-.63,.63]){
      const q=h=>point(s,-width(s)-4.39+d,h)
      batch.trim.line(q(.394),q(2.55),.048,green)
    }
    batch.trim.box(point(34266.83,-width(34267)-3.57,1.86),.08,.44,1.17,heading(34267),white)
  }
  if(here(34287))bendWarning(batch,34287,1)
  if(to>34900&&from<35028)wireFence(batch.trim,from,to,34900,35028,1)
  if(here(35055))bendWarning(batch,35055)
  if(here(35010)){
    // The marshal post faces the drive opposite the estate fence.
    const p=(s,h,d)=>point(s,-width(s)-d,h)
    for(const s of [35007.29,35012.71]){
      batch.ashlar.box(p(s,-.19,1.74),.66,2.14,.58,heading(s),cream,grey)
      batch.trim.box(p(s,1.95,1.74),.76,.112,.68,heading(s),grey)
      batch.ashlar.box(p(s,-.19,2.51),1.63,1.81,.395,heading(s),cream,grey)
    }
    const green=color(0x324a40)
    batch.trim.box(p(35010,-.11,3.23),.12,1.86,5.47,heading(35010),green,iron)
    for(let i=-13;i<=13;i++){
      batch.trim.box(p(35010+i*.196,.06,3.164),.043,1.69,.026,heading(35010),iron)
    }
  }
  if(here(30923)){
    const s=30923,a=heading(s),x=-width(s)-2.54
    const p=(u,h)=>point(s-.055,x+u,h)
    for(const d of [-.69,.69])batch.trim.line(point(s,x+d,-.15),point(s,x+d,2.69),.047,zinc)
    batch.trim.box(point(s,x,1.31),2.16,1.8,.084,a,grey)
    batch.sign.quad(p(-1.07,1.32),p(1.07,1.32),p(1.07,3.1),p(-1.07,3.1),white,
      131/2048,76/2048,1392/2048,4/2048)
  }
  if(here(27998)){
    // A lamp extends over the carriageway from the last cottage pole.
    const arm=(d,h)=>point(27998,wallEdge(27998,1)+.77-d,h)
    batch.trim.line(arm(0,6.52),arm(2.33,6.87),.045,grey)
    batch.trim.box(arm(2.44,6.739),.65,.15,.249,heading(27998),iron)
    batch.trim.box(arm(2.44,6.72),.55,.034,.179,heading(27998),cream)
    const post=(s,h)=>point(s,width(s)+.814,h)
    for(const s of [27982.4,27986.2,27988.1,27992.6,27994.4,27999.3]){
      batch.parget.box(post(s,-.09),.517,1.287,.54,heading(s),scale(cream,1.42),grey)
      batch.trim.box(post(s,1.18),.62,.123,.621,heading(s),white)
    }
    for(const [a,b] of [[27982.4,27986.2],[27988.1,27992.6],[27994.4,27999.3]]){
      for(let j=0;j<4;j++)batch.trim.box(post((a+b)/2,.211+.202*j),.131,.128,b-a,heading((a+b)/2),j?iron:grey)
    }
  }
  if(here(28036)){
    batch.trim.line(point(28040,width(28040)+2.7,-.33),point(28036,wallEdge(28036,1)+.77,6.63),.113,zinc,.096,9)
  }
  if(here(28138)){
    const gate=(s,h)=>point(s,width(s)+1.16,h)
    for(const s of [28135,28138,28143,28146])batch.trim.box(gate(s,-.26),.15,1.62,.16,heading(s),grey)
    for(const h of [.4,.79,1.15]){
      batch.trim.line(gate(28135,h),gate(28138,h),.041,zinc)
      batch.trim.line(gate(28143,h),gate(28146,h),.041,zinc)
    }
    for(let i=0;i<6;i++)batch.trim.line(gate(28138,.24+.2*i),gate(28143,.24+.2*i),.029,red)
    for(const s of [28138,28140.5,28143])batch.trim.line(gate(s,.24),gate(s,1.24),.035,red)
    batch.trim.line(gate(28138,.24),gate(28143,1.24),.025,red)
  }
  if(here(27686)){
    const rail=(s,h)=>point(s,wallEdge(s,1)+.25,h)
    const post=(s,h)=>batch.trim.line(rail(s,.94),rail(s,h),.025,black)
    for(const [a,b] of [[27686,27690],[27694,27714]]){
      for(let s=a;s<b;s++){
        for(const y of [1.13,1.682])batch.trim.line(rail(s,y),rail(s+1,y),.032,black)
        for(let j=0;j<6;j++){
          const at=s+j/6
          post(at,1.742)
          batch.trim.line(rail(at,1.742),rail(at,1.823),.041,iron,.003,4)
        }
        if(s>=27694){
          const board=(u,h)=>point(u,wallEdge(u,1)-.165,h)
          batch.sign.quad(board(s+1,.437),board(s,.437),board(s,1.243),board(s+1,1.243),cream,
            98.8/2048,81/2048,(1545+98.8*(4-(s-a)%5))/2048,258/2048)
        }
      }
      post(b,1.818)
    }
    // Temporary closure on the pub car park.
    const sign=(s,h,d=0)=>point(s,width(s)+4.229+d,h)
    const a=heading(27684)-Math.PI*.5
    for(const h of [.35,.96])batch.trim.line(sign(27679,h),sign(27686,h),.043,grey)
    for(const s of [27679,27682,27685.8]){
      batch.trim.line(sign(s,-.09),sign(s,1.17),.029,iron)
      if(s===27682)continue
      disc(batch.trim,sign(s,.729,-.045),a,.343,red)
      batch.trim.box(sign(s,.658,-.071),.043,.122,.524,a+Math.PI*.5,white)
    }
  }

  // Split stone garden returns running back from the footways.
  if(from>1610)return
  for(const side of [-1,1]){
    for(let s=Math.ceil(Math.max(600,from)/13)*13;s<to;s+=13){
      if(junctionsBySide[side>0?1:0].some(([a,b])=>s>a-1&&s<b+1))continue
      const x=side*(wallEdge(s,side)+.29)
      const p=d=>point(s,x+d*side,ground(s,x+d*side))
      fieldWall(batch.ashlar,p(0),p(5.6),.78,heading(s)+Math.PI/2,5.6)
    }
  }
}
