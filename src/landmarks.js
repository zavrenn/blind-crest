import {color} from './geometry.js'
import {point,heading,width,wallEdge,junctionsBySide} from './track.js'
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

function parapet({trim},side){
  const pt=(s,h)=>point(s,side*(width(s)+.78),h)
  for(let s=2806;s<2848;s+=2){
    trim.box(pt(s,-.13),.128,1.48,.113,heading(s),blue)
    for(let j=1;j<8;j++)trim.line(pt(s+j*.25,.38),pt(s+j*.25,1.24),.015,blue)
    for(const y of [.36,.85,1.27])trim.line(pt(s,y),pt(s+2,y),.046,blue)
  }
}

// Individual spans have a sag proportional to the square of their
// length. Anchor both ends in world space so bends stay under the wire.
function overhead({trim},from,to,start,end,bank,taps,offset=0){
  const wood=color(0x614634)
  const tap=(s,side,h,d=0)=>point(s,side*(wallEdge(s,side)+.77)+d,h)
  function pole(s,side){
    trim.line(tap(s,side,-.61),tap(s,side,7.95),.141,wood,.091,10)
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
  let last
  for(let s=start;s<end;s+=39){
    if(s<from-78||junctionsBySide[bank>0?1:0].some(([a,b])=>s>a-1&&s<b+1))continue
    if(s>=to)break
    if(s>=from){
      pole(s,bank)
      if(last)for(const d of [-.35,.35])wire(tap(last,bank,7.77,d),tap(s,bank,7.77,d))
      if(taps.includes(s)){
        pole(s+offset,-bank)
        wire(tap(s,bank,7.88),tap(s+offset,-bank,7.88))
      }
    }
    last=s
  }
}

// Close off junctions on the outside of bends. The banners
// follow the curve in short chords so they cannot cut through the road.
function boards(batch,start,end,side,label,reach){
  for(let s=start;s<end;s+=5){
    const t=Math.min(end,s+5)
    const pt=(u,h)=>point(u,side*(width(u)+reach),h)
    for(const u of [s,t])batch.trim.line(pt(u,-.22),pt(u,1.19),.038,grey)
    const l=side>0?t:s,r=side>0?s:t
    if(typeof label==='number')
      batch.print.quad(pt(l,.14),pt(r,.14),pt(r,1.163),pt(l,1.163),cream,.996,.061,.002,1-(label+1)/16+.0006)
    else{
      batch.trim.quad(pt(l,.14),pt(r,.14),pt(r,.39),pt(l,.39),label)
      batch.trim.quad(pt(l,.39),pt(r,.39),pt(r,1.163),pt(l,1.163),blue)
    }
    batch.trim.line(pt(s,1.19),pt(t,1.19),.031,black)
  }
}

function douglasCorner({trim}){
  // Slender iron rails sit on the coping of the inside wall.
  const rail=(s,h)=>point(s,wallEdge(s,1)+.24,h)
  for(let s=22955;s<23043;s+=2){
    trim.line(rail(s,.91),rail(s,2.13),.027,iron)
    for(const h of [1.24,1.45,1.68,1.91,2.09])trim.line(rail(s,h),rail(s+2,h),.014,iron)
  }
  // The one-way exit beside the school faces approaching riders.
  const s=23042,angle=heading(s)-.41
  const [x,y,z]=point(s,width(s)+.76)
  const at=(d,h)=>[x+d*Math.sin(angle),y+h,z-d*Math.cos(angle)]
  trim.line(at(0,0),at(0,2.74),.046,zinc)
  trim.line(at(-.07,2.52),at(-.046,2.52),.343,grey,.343,24)
  disc(trim,at(-.046,2.52),angle,.343,grey)
  disc(trim,at(-.07,2.52),angle,.343,white)
  disc(trim,at(-.074,2.52),angle,.318,red)
  trim.box(at(-.081,2.465),.493,.11,.01,angle,white)
}

function rhencullenSign({sign,trim},s,side,warning=false){
  const a=heading(s),x=side*(width(s)+(side<0?1.99:.85))
  const [px,y,pz]=point(s,x)
  const p=(u,h,d=0)=>[px+u*Math.cos(a)-d*Math.sin(a),y+h,pz+u*Math.sin(a)+d*Math.cos(a)]
  const h=warning?1.47:side>0?1.98:1.49
  const w=warning?.51:.59,top=h+(warning?1.73:1.23)
  trim.line(p(0,-.3),p(0,top-.35),.048,zinc)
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
  if(here(2099))boards(batch,2099,2139,-1,3,1.37)
  if(here(2111))boards(batch,2111,2141,1,14,1.91)
  if(here(2770))boards(batch,2770,2805,-1,14,.16)
  if(here(2806))for(const side of [-1,1])parapet(batch,side)
  if(here(2854))boards(batch,2854,2904,-1,14,.19)
  if(here(2887))boards(batch,2887,2902,1,4,.2)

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
  if(here(15880))boards(batch,15880,15910,-1,white,.18)
  if(here(15910))boards(batch,15910,15955,-1,14,.18)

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

  if(here(24241))rhencullenSign(batch,24241,-1,true)
  if(here(24371))for(const side of [-1,1])rhencullenSign(batch,24371,side)
  if(to>24524&&from<24570)overhead(batch,from,to,24524,24570,1,[24563])
  if(to>24620&&from<=24700)rhencullenFence(batch.trim,from,to)
  if(to>24742.5&&from<24935)overhead(batch,from,to,24742.5,24935,1,[24742.5],-7.5)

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
