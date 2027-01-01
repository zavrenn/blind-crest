import * as T from 'three'
import {paintRoadSigns} from './roadsigns.js'
import {canvasMap,color,TAU} from './geometry.js'
import {heading,point,rng} from './track.js'

const limestone=color(0xc9bca5), iron=color(0x252a28), cream=color(0xf5eace)
const lead=color(0x565852),brass=color(0xb99b5d)
const shops=[
  ['RAILWAY INN','#264e48'],
  ['THE CROSBY','#294154'],
  ['THE MITRE','#313635'],
  ['QUAYLE’S FOODSTORE','#364660'],
  ['VILLAGE PHARMACY','#255140'],
  ['MOTORS & MOWERS','#254778']
]

// The long fascia and the projecting sign share a coat of paint.
// Leave a gutter between them so the lettering survives the mip chain.
export function signPaint(){
  const map=canvasMap(2560,2048,ctx=>{
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    paintRoadSigns(ctx)
    // The brewery name is painted directly onto the blank end wall.
    ctx.fillStyle='#171a1d'
    ctx.font='bold 116px Georgia, serif'
    ctx.fillText("OKELL'S",303,74,479)
    ctx.font='bold 58px Georgia, serif'
    ctx.fillText('FINE ALES',303,197,345)
    ctx.font='bold 87px Georgia, serif'
    ctx.fillText('THE QUARTERBRIDGE',1066,68,883)
    for(const [i,[name,paint]] of shops.entries()){
      const y=(i+1)*256
      ctx.fillStyle=paint
      ctx.fillRect(0,y,1536,256)
      ctx.strokeStyle='#d6b974'
      ctx.lineWidth=4
      ctx.strokeRect(20,y+19,1220,218)
      ctx.fillStyle='#fff3cf'
      ctx.font='bold 130px Georgia, serif'
      ctx.fillText(name,630,y+133,1160)
      if(name==='THE MITRE'){
        ctx.fillRect(1280,y,256,256)
        ctx.fillStyle=paint
      }
      ctx.beginPath()
      ctx.arc(1408,y+128,99,0,TAU)
      ctx.stroke()
      ctx.font='italic bold 146px Georgia, serif'
      ctx.fillText(name.replace(/^THE /,'')[0],1405,y+136)
      const random=rng(i+9)
      for(let j=0;j<4700;j++){
        ctx.fillStyle=j%2?'#fff1d919':'#0b0c102a'
        ctx.fillRect(random()*1528,y+random()*256,1+random()*4,random()*6)
      }
    }
    ctx.save()
    ctx.fillStyle='#116044'
    ctx.fillRect(2058,221,390,216)
    ctx.strokeStyle=ctx.fillStyle='#f4f6e9'
    ctx.lineWidth=5
    ctx.strokeRect(2066,229,374,200)
    ctx.font='bold 39px Arial'
    ctx.fillText('St Jude’s   ↑',2253,263)
    ctx.fillText('Andreas  A17',2253,310)
    ctx.fillRect(2066,341,374,4)
    ctx.fillText('Ramsey  A3  →',2253,387)
    ctx.restore()
    // Race-day covers around the Sulby Bridge right-hander.
    ctx.save()
    ctx.fillStyle='#c31433'
    ctx.fillRect(2054,446,500,94)
    ctx.font='47px Arial'
    ctx.fillStyle='#ffffff'
    ctx.fillText('RL',2252,491)
    ctx.fillRect(2287,513,85,3)
    ctx.fillStyle='#321a23'
    ctx.fillText('360',2328,491)
    ctx.restore()
    // Yellow cloth across the spectator area and the inside of Ginger Hall.
    ctx.save()
    ctx.fillStyle='#ffdf39'
    ctx.fillRect(2054,548,500,94)
    ctx.fillStyle='#fffdf6'
    ctx.beginPath()
    ctx.moveTo(2403,548)
    ctx.lineTo(2554,548)
    ctx.lineTo(2554,642)
    ctx.lineTo(2352,642)
    ctx.fill()
    ctx.fillStyle='#202028'
    ctx.font='900 26px Arial'
    ctx.fillText('ENTIRE',2231,574)
    ctx.fillText('COVER',2231,596)
    ctx.font='bold 19px Arial'
    ctx.fillText('insurance',2231,617)
    ctx.fillStyle='#a22945'
    ctx.font='italic 900 55px Arial'
    ctx.fillText('E',2142,595)
    ctx.fillStyle='#302b28'
    ctx.font='bold 14px Arial'
    ctx.fillText('Compare bike and',2405,585)
    ctx.fillText('multi-bike insurance',2405,603)
    ctx.fillStyle='#17181b'
    ctx.font='bold 63px Georgia, serif'
    ctx.fillText('Ginger Hall Hotel',2304,688,477)
    ctx.font='bold 55px Georgia, serif'
    for(const [i,label] of ['Ginger','Hall','Hotel'].entries())ctx.fillText(label,2144+i*161,759,149)
    ctx.restore()
    // Level crossing warning panel and the booking office on the A18.
    ctx.save()
    ctx.translate(2064,822)
    ctx.fillStyle='#efaa31'
    ctx.fillRect(0,0,184,171)
    ctx.beginPath()
    ctx.moveTo(92,17)
    ctx.lineTo(170,151)
    ctx.lineTo(14,151)
    ctx.closePath()
    ctx.lineJoin='round'
    ctx.lineWidth=12
    ctx.strokeStyle='#bd2719'
    ctx.fillStyle='#f7f6f0'
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle='#161819'
    ctx.fillRect(53,113,74,7)
    ctx.fillRect(57,93,16,23)
    ctx.fillRect(72,103,28,15)
    ctx.fillRect(98,80,19,36)
    ctx.fillRect(94,78,27,6)
    for(const [x,y,r] of [[65,86,5],[75,75,7],[80,61,7],[87,48,5],[66,128,7],[89,128,7],[111,128,7]]){
      ctx.beginPath()
      ctx.arc(x,y,r,0,TAU)
      ctx.fill()
    }
    ctx.fillStyle='#fbfaf3'
    ctx.fillRect(102,85,10,13)
    ctx.fillRect(0,172,184,276)
    ctx.strokeStyle=ctx.fillStyle='#171719'
    ctx.lineWidth=5
    ctx.strokeRect(4,176,176,268)
    ctx.beginPath()
    ctx.roundRect(68,191,48,117,23)
    ctx.fill()
    for(const [y,paint] of [[216,'#c43125'],[250,'#cc8a22'],[284,'#393a36']]){
      ctx.fillStyle=paint
      ctx.beginPath()
      ctx.arc(92,y,14,0,TAU)
      ctx.fill()
    }
    ctx.fillStyle='#111416'
    ctx.font='bold 30px Arial'
    ctx.fillText('STOP',92,335)
    ctx.font='bold 23px Arial'
    for(const [i,t] of ['when','lights','show'].entries())ctx.fillText(t,92,365+27*i)
    ctx.fillStyle='#ece4bc'
    ctx.fillRect(211,0,263,193)
    ctx.fillStyle='#832e28'
    ctx.font='bold 19px Georgia, serif'
    ctx.fillText('SNAEFELL MOUNTAIN',343,26,245)
    ctx.fillText('RAILWAY',343,53)
    ctx.fillStyle='#382321'
    ctx.font='bold 27px Georgia, serif'
    for(const [i,t] of ['BUNGALOW','STATION','BOOKING OFFICE'].entries())ctx.fillText(t,343,89+34*i,238)
    ctx.restore()
    ctx.fillStyle='#ffdb59'
    ctx.font='bold 29px Arial'
    ctx.fillText('JOEY DUNLOP FOUNDATION',2304,1339,476)
    // Paint directly onto the exposed stone at Kella Mill.
    ctx.fillStyle='#20212a'
    ctx.font='67px Arial'
    ctx.fillText('K E L L A',2183,87,182)
    ctx.font='32px Arial'
    ctx.fillText('DISTILLERS',2183,137,154)
    ctx.save()
    ctx.translate(2428,106)
    ctx.lineWidth=10
    ctx.strokeStyle='#383b40'
    for(let i=0;i<3;i++){
      ctx.rotate(TAU/3)
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.bezierCurveTo(62,2,77,-78,24,-86)
      ctx.bezierCurveTo(-26,-93,-22,-24,13,-35)
      ctx.bezierCurveTo(28,-39,32,-53,27,-62)
      ctx.stroke()
    }
    ctx.restore()
    ctx.fillStyle='#145093'
    ctx.fillRect(1542,486,120,76)
    ctx.fillStyle=ctx.strokeStyle='#eff5ff'
    ctx.lineWidth=2
    ctx.strokeRect(1545,489,114,70)
    ctx.font='bold 18px Arial'
    ctx.fillText('POLICE',1602,503)
    ctx.font='bold 13px Arial'
    ctx.fillText('Road closed',1602,520)
    ctx.fillText('during racing',1602,535)
    ctx.fillText('No access',1602,550)
    ctx.fillStyle='#f8f6ed'
    ctx.fillRect(1935,948,106,69)
    ctx.fillStyle='#931630'
    ctx.fillRect(1939,952,98,31)
    ctx.fillStyle='#fffaf0'
    ctx.font='bold 17px Arial'
    ctx.fillText('FOR SALE',1988,969)
    ctx.fillStyle='#232329'
    ctx.font='bold 12px Arial'
    ctx.fillText('NEW HOMES',1988,999)
    // Rhencullen village boards and the two advance warnings at Pennybridge.
    ctx.save()
    ctx.translate(1792,208)
    ctx.fillStyle='#f7f6ed'
    ctx.fillRect(-220,-103,440,375)
    ctx.beginPath()
    ctx.arc(0,0,191,0,TAU)
    ctx.fill()
    ctx.strokeStyle='#ac1d21'
    ctx.lineWidth=32
    ctx.beginPath()
    ctx.arc(0,0,166,0,TAU)
    ctx.stroke()
    ctx.fillStyle='#222524'
    ctx.font='bold 193px Arial'
    ctx.fillText('40',0,10,253)
    ctx.font='bold 51px Arial'
    ctx.fillText('RHENCULLEN',0,229,392)
    ctx.translate(0,-208)
    ctx.lineJoin='round'
    for(const y of [529,755]){
      ctx.lineWidth=20
      ctx.strokeStyle='#b0221f'
      ctx.fillStyle='#f7f6ed'
      ctx.beginPath()
      ctx.moveTo(0,y)
      ctx.lineTo(116,y+195)
      ctx.lineTo(-116,y+195)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle='#151515'
      ctx.beginPath()
      if(y===529){
        ctx.moveTo(0,y+167)
        ctx.lineTo(0,y+70)
        ctx.moveTo(0,y+119)
        ctx.lineTo(-49,y+119)
      }else{
        ctx.moveTo(-45,y+168)
        ctx.bezierCurveTo(-36,y+67,47,y+203,0,y+74)
      }
      ctx.stroke()
    }
    // Turn the park name along the unused edge of the sheet.
    ctx.save()
    ctx.translate(198,725)
    ctx.rotate(-Math.PI/2)
    ctx.fillStyle='#1b5241'
    ctx.fillRect(-210,-51,420,102)
    ctx.strokeStyle=ctx.fillStyle='#fff5c8'
    ctx.lineWidth=3
    ctx.strokeRect(-198,-41,396,82)
    ctx.font='bold 49px Georgia, serif'
    ctx.fillText('WILDLIFE PARK',0,3,380)
    ctx.restore()
    // Small approach signs in the margin beside the village boards.
    ctx.translate(-196,600)
    ctx.strokeStyle='#b0221f'
    ctx.lineWidth=8
    ctx.fillStyle='#fffbea'
    ctx.beginPath()
    ctx.moveTo(0,-41)
    ctx.lineTo(44,36)
    ctx.lineTo(-44,36)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle='#181817'
    ctx.beginPath()
    for(const [x,y] of [[-21,17],[-18,9],[-19,6],[-14,8],[-8,5],[13,6],[18,8],[18,13],[20,19],[17,18],
      [16,24],[13,24],[12,17],[10,17],[8,24],[5,24],[6,16],[-6,16],[-7,24],[-10,24],[-11,15],[-18,19]])ctx.lineTo(x,y)
    ctx.fill()
    ctx.translate(0,124)
    ctx.strokeStyle='#fffdf5'
    ctx.lineWidth=4
    ctx.fillStyle='#bb231a'
    ctx.beginPath()
    for(let j=0;j<8;j++){
      const a=(j+.5)*TAU/8
      ctx.lineTo(49*Math.cos(a),49*Math.sin(a))
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle='#fffdf5'
    ctx.font='bold 32px Arial'
    ctx.fillText('STOP',0,2,79)
    ctx.fillStyle='#ff6913'
    ctx.fillRect(-52,74,104,104)
    ctx.fillStyle='#151515'
    ctx.font='bold 83px Arial'
    ctx.fillText('18',0,130,92)
    ctx.restore()
    ctx.translate(0,1024)
    ctx.fillStyle='#bd241e'
    ctx.fillRect(0,768,424,256)
    ctx.fillStyle='#fff9e8'
    ctx.font='italic 900 132px Arial'
    ctx.fillText('FUEL',208,908,363)
    ctx.fillStyle='#1b262d'
    ctx.fillRect(440,768,344,256)
    ctx.fillStyle='#fbf8e8'
    ctx.font='bold 70px Arial'
    ctx.fillText('PETROL',612,812,316)
    ctx.fillText('DIESEL',612,896,316)
    ctx.fillText('SHOP',612,980,316)
    ctx.fillStyle='#efe8d0'
    ctx.fillRect(1536,560,512,108)
    ctx.fillStyle='#1a2026'
    ctx.font='bold 76px Georgia, serif'
    ctx.fillText('TELEPHONE',1792,620,459)
    // Ballaugh's red approach board and the low place sign on the field side.
    ctx.fillStyle='#bd241e'
    ctx.fillRect(800,772,113,248)
    ctx.fillStyle='#162d49'
    ctx.fillRect(800,772,113,60)
    ctx.fillStyle='#f8f7ec'
    ctx.fillRect(800,832,113,17)
    ctx.font='italic 900 46px Arial'
    ctx.fillText('TT',855,806)
    ctx.strokeStyle='#fbede5'
    ctx.lineWidth=11
    ctx.beginPath()
    ctx.moveTo(860,1020)
    ctx.bezierCurveTo(861,944,831,943,852,906)
    ctx.lineTo(857,849)
    ctx.stroke()
    ctx.fillRect(932,778,580,159)
    ctx.fillStyle='#161815'
    ctx.font='bold 64px Arial'
    ctx.fillText('BALLAUGH BRIDGE',1222,827,556)
    ctx.font='bold 48px Arial'
    ctx.fillText('17 MILES',1222,900)
    ctx.fillStyle='#18396b'
    ctx.fillRect(1544,684,496,83)
    ctx.font='italic 900 51px Arial'
    ctx.fillStyle='#fcf7e9'
    ctx.fillText('MOUNTAIN COURSE',1792,727,465)
    ctx.fillRect(1544,783,496,87)
    ctx.font='italic 900 76px Arial'
    ctx.fillStyle='#9c2136'
    ctx.fillText('FAST LANE',1792,829,439)
    ctx.fillStyle='#19171a'
    ctx.font='bold 67px Georgia, serif'
    ctx.fillText('THE',1792,914)
    ctx.fillText('RAVEN',1792,984)
    ctx.fillStyle='#fffaec'
    ctx.font='bold 104px Arial'
    ctx.fillText('STOP',1216,982)
    ctx.fillStyle='#23323a'
    ctx.fillRect(943,941,91,81)
    ctx.strokeStyle='#b59d69'
    ctx.lineWidth=2
    ctx.strokeRect(948,946,81,70)
    ctx.fillStyle='#f6dd98'
    ctx.beginPath()
    ctx.moveTo(956,969)
    ctx.lineTo(969,963)
    ctx.bezierCurveTo(977,951,985,961,987,970)
    ctx.bezierCurveTo(1007,972,1001,990,1025,1001)
    ctx.lineTo(1002,997)
    ctx.bezierCurveTo(970,997,978,977,972,970)
    ctx.fill()
    ctx.fillRect(986,991,2,13)
    ctx.fillRect(992,991,2,13)
    ctx.fillRect(961,1004,54,2)
    // Direction board in the meadow before the Sulby crossroads.
    ctx.fillStyle='#14634f'
    ctx.fillRect(1390,942,135,78)
    ctx.fillStyle='#814c32'
    ctx.fillRect(1390,1002,135,18)
    ctx.fillStyle=ctx.strokeStyle='#f7f5dc'
    ctx.lineWidth=1.5
    ctx.strokeRect(1393,945,129,73)
    ctx.font='bold 14px Arial'
    for(const [name,y] of [['Ramsey  ↑',955],['←  Clenagh',974],['Sulby Glen  →',993],['Reservoir  →',1011]]){
      ctx.fillText(name,1458,y,121)
      if(y<1010)ctx.fillRect(1393,y+8,129,1)
    }
    ctx.fillStyle='#fff1d4'
    ctx.fillRect(1558,506,468,51)
    ctx.fillStyle='#3f332e'
    ctx.font='bold 39px Georgia, serif'
    ctx.fillText('SULBY GLEN HOTEL',1792,533,421)
    ctx.translate(1792,256)
    ctx.fillStyle='#1a2026'
    ctx.beginPath()
    ctx.arc(0,0,240,0,TAU)
    ctx.fill()
    ctx.strokeStyle='#ffde93'
    ctx.lineWidth=9
    ctx.beginPath()
    ctx.arc(0,0,224,0,TAU)
    ctx.stroke()
    ctx.fillStyle='#ffde93'
    for(let i=0;i<60;i++){
      const major=i%5===0
      ctx.fillRect(major?-8:-3,-207,major?16:6,major?49:18)
      ctx.rotate(TAU/60)
    }
    ctx.rotate(-1.01)
    ctx.fillRect(-11,-129,22,166)
    ctx.rotate(2.16)
    ctx.fillRect(-8,-181,16,231)
  })
  // Keep all the signs in the same 2048-unit UV grid as the sheet grows.
  map.repeat.x=2048/map.image.width
  return new T.MeshStandardMaterial({map,roughness:.57,alphaTest:.48,side:T.DoubleSide})
}

export function shopfront(batch,pt,box,s,side,length,eave){
  const index=[4213.6,7862.7,23159,23383.5,23437.4,23228.5].indexOf(s)
  if(index<0)return
  const {trim,sign}=batch,paint=color(shops[index][1])
  const span=length*.44,y=Math.min(2.67,eave-.68)
  // Projecting painted timber cornice and brass-edged sign on chains.
  box(0,y,-.162,span*2,.492,.301,paint)
  box(0,y+.481,-.188,span*2+.14,.064,.407,lead)
  box(0,y-.018,-.158,span*2+.075,.057,.372,paint)
  const v=.75-index*.125
  const face=(i,h)=>pt(-side*span*i,y+h,-.314)
  sign.quad(face(-1,.036),face(1,.036),face(1,.48),face(-1,.48),cream,.609,.121,.003,v+.002)
  if(s===23159){
    // The Mitre stands across an open yard, with its sign at the kerb.
    const at=(x,h,d=0)=>point(23150-d,x,h)
    trim.line(at(7.17,-.32),at(7.17,4.24),.104,iron,.076)
    trim.line(at(7.33,4.03),at(5.69,4.03),.045,iron)
    trim.line(at(7.17,3.43),at(6.64,4.03),.032,iron)
    for(const x of [5.91,6.56])trim.line(at(x,4.03),at(x,3.8),.014,iron)
    trim.box(at(6.24,2.59),1.04,1.22,.11,heading(23150),iron)
    const front=(x,h)=>at(x,h,.058)
    sign.quad(front(5.76,2.64),front(6.72,2.64),front(6.72,3.76),front(5.76,3.76),cream,.119,.12,.628,v+.0025)
    return
  }
  const t=-span+.29,h=y+.376
  const p=(d,r)=>pt(t,r,-d)
  trim.line(p(.11,h),p(1.386,h),.036,iron)
  trim.line(p(.145,Math.min(eave-.08,h+.632)),p(.938,h),.026,iron)
  for(const d of [.547,1.134])trim.line(p(d,h),p(d,h-.244),.012,iron)
  box(t,h-1.054,-.84,.104,.86,.84,iron)
  const q=(i,j)=>pt(t-.053,h-.624+j*.392,-.84+side*i*.392)
  sign.quad(q(-1,-1),q(1,-1),q(1,1),q(-1,1),cream,.119,.12,.628,v+.0025)
  if(index>=2||y<2.5)return
  const lo=-span+1.05,hi=span-.31
  for(const t of [lo,hi]){
    trim.line(pt(t,y-.68),pt(t,y-.415,-1.242),.022,iron)
    trim.line(pt(t,y),pt(t,y-.415,-1.242),.023,iron)
  }
  const stripes=Math.floor((hi-lo)/.244)|1
  for(let j=0;j<stripes;j++){
    const a=lo+(hi-lo)*j/stripes,b=lo+(hi-lo)*(j+1)/stripes
    const c=j%2?cream:paint
    const edge=(u,h=0)=>pt(u,y-.414-h,-1.252)
    trim.quad(pt(a,y,-.264),pt(b,y,-.264),edge(b),edge(a),c)
    trim.quad(edge(a),edge(b),edge(b,.113),edge(a,.113),c)
  }
}

function lancet(trim,face,centre,h,frame=lead){
  const at=(d,y,z)=>face(centre+d,y+.91,z)
  const radius=.61
  const arch=(d,y)=>at(d,y,.12)
  const glass=color(0x26333e)
  // The sill, glazing bars and arch stand clear of the rendered wall.
  trim.quad(arch(-radius,0),arch(radius,0),arch(radius,h),arch(-radius,h),glass)
  for(const side of [-1,1]){
    trim.line(at(side*radius,-.06,.13),at(side*radius,h,.13),.09,frame)
    for(let j=0;j<8;j++){
      const x=i=>side*radius*(1-(i/8)**1.83),y=i=>h+i*.112
      trim.quad(arch(0,y(j)),arch(x(j),y(j)),arch(x(j+1),y(j+1)),arch(0,y(j+1)),glass)
      trim.line(at(x(j),y(j),.13),at(x(j+1),y(j+1),.13),.089,frame)
    }
  }
  for(let i=1;i<4;i++)
    trim.line(at(-.62,i*h/4,.158),at(.62,i*h/4,.158),i===2?.052:.024,limestone)
  trim.line(at(0,0,.15),at(0,h+.85,.15),.035,limestone)
  if(frame===cream)for(const side of [-1,1]){
    trim.line(at(side*.31,0,.15),at(side*.31,h,.15),.019,frame)
    trim.line(at(side*.31,h,.15),at(0,h+.42,.15),.026,frame)
    trim.line(at(0,h,.15),at(side*.43,h+.42,.15),.024,frame)
  }
  trim.line(at(-.77,-.03,.13),at(.77,-.03,.13),.104,cream,.104,4)
}

// A slate hip on a projecting timber fascia. Collapse the ridge to a
// point on a square plan and keep the hip rolls on the slope.
function hipRoof({roof,trim},p,t,d,h,length,depth,rise,run){
  const l=length/2,w=depth/2,end=l-Math.min(l,run??w)
  const slate=color(0x716d6d),roll=color(0x44413d)
  const at=(u,v,y=0)=>p(t+u,h+y,d+v)
  for(const sign of [-1,1]){
    const tip=at(sign*end,0,rise)
    roof.quad(at(-l,w*sign),at(l,w*sign),at(end,0,rise),at(-end,0,rise),slate,length*.52,w*.57)
    roof.quad(at(l*sign,-w),at(l*sign,w),tip,tip,slate,depth*.51,w*.56)
    for(const i of [-1,1])trim.line(at(l*sign,w*i),tip,.064,roll)
    trim.line(at(-l,sign*w),at(l,sign*w),.089,iron)
    trim.line(at(sign*l,w),at(sign*l,-w),.089,iron)
  }
  if(end>.01)trim.line(at(-end,0,rise),at(end,0,rise),.079,roll)
  roof.ridges.push(new Float32Array([...at(-end,0,rise),...at(end,0,rise)]))
}

// The twin brick wings face the A6. In the middle the eaves come
// down to the balcony, with a pair of doors through the roof.
export function braddanHouse({ashlar,trim,roof,window,sign},site,a){
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const p=(t,h,d)=>[x+t*sn+c*d,y+h,z-t*c+sn*d]
  const box=(t,h,d,l,b,w,col)=>trim.box(p(t,h,d),w,b,l,a,col)
  const brick=color(0xff9174).multiplyScalar(3.2),kiln=color(0x8a5940)
  const slate=color(0x9c9ba5),sash=color(0x452e24),pane=color(0x323236)
  const base=site.bottom
  ashlar.box(p(0,base,.54),7.69,3.63-base,18.36,a,brick,kiln)
  for(const i of [-1,1]){
    const eave=p(-6.97,3.59,.54+i*4.14)
    roof.quad(eave,p(6.97,3.59,.54+i*4.14),p(6.97,7.46,.54),p(-6.97,7.46,.54),slate,6.4,3.3)
    const t=i*6.79
    ashlar.box(p(t,base,-.12),9.18,5.02-base,5.62,a,brick,kiln)
    for(const f of [-1,1]){
      const d=-.12+f*4.59
      ashlar.quad(p(t-2.81,5.02,d),p(t+2.81,5.02,d),p(t,7.68,d),p(t,7.68,d),brick,2.87,1.41)
      const b=t+f*3.01
      roof.quad(p(b,4.87,-4.95),p(b,4.87,4.77),p(t,7.78,4.77),p(t,7.78,-4.95),slate,4.68,2.31)
      trim.line(p(b,4.87,-4.95),p(t,7.78,-4.95),.121,iron)
      trim.line(p(b,4.89,-4.96),p(b,4.89,4.78),.081,iron)
      const u=t+f*.75
      box(u,3.13,-4.746,1.14,2.04,.109,sash)
      box(u,3.22,-4.81,.982,1.94,.046,pane)
      const arch=(j,r,d)=>p(u+r*Math.cos(j*Math.PI/10),5.16+r*Math.sin(j*Math.PI/10),d)
      for(let j=0;j<10;j++){
        trim.quad(p(u,5.15,-4.826),arch(j,.53,-4.826),arch(j+1,.53,-4.826),p(u,5.15,-4.826),pane)
        trim.quad(arch(j,.51,-4.85),arch(j+1,.51,-4.85),arch(j+1,.677,-4.85),arch(j,.677,-4.85),j%3?kiln:brass)
      }
      box(u,3.07,-4.89,1.31,.129,.24,limestone)
      box(u,3.17,-4.861,.056,2.49,.043,sash)
      box(u,4.98,-4.861,1.04,.045,.039,sash)
      box(u,.46,-4.748,1.16,1.81,.11,iron)
      window.quad(p(u-.47,.51,-4.82),p(u+.47,.51,-4.82),p(u+.47,2.17,-4.82),p(u-.47,2.17,-4.82),pane)
    }
    box(t,2.42,-4.77,5.65,.142,.17,brass)
    trim.line(p(t,7.79,-4.98),p(t,7.79,4.81),.081,lead)
    trim.line(p(t+i*2.8,base,-4.82),p(t+i*2.8,4.95,-4.82),.076,iron)
    const u=i*2.06
    box(u,base,-3.41,2.04,5.18-base,.39,sash)
    window.quad(p(u-.89,3.04,-3.654),p(u+.89,3.04,-3.654),p(u+.89,5.02,-3.654),p(u-.89,5.02,-3.654),pane)
    box(u,3.04,-3.674,.096,1.97,.069,sash)
    box(u,.03,-3.632,1.73,2.38,.075,pane)
    for(const f of [-1,1]){
      const b=u+f*1.34
      trim.quad(p(b,5.04,-3.61),p(u,5.04,-3.61),p(u,6.11,-3.61),p(u,6.11,-3.61),sash)
      roof.quad(p(b,5.04,-3.82),p(b,5.04,.13),p(u,6.13,.13),p(u,6.13,-3.82),slate,1.92,1.05)
      trim.line(p(b,5.04,-3.82),p(u,6.13,-3.82),.118,iron)
    }
  }
  box(0,2.78,-4.69,18.28,.259,3.02,lead)
  for(let i=-3;i<=3;i++)box(i*2.97,base,-6.03,.128,2.86-base,.13,iron)
  for(let i=-55;i<=55;i++)trim.line(p(i*.164,3,-6.12),p(i*.164,4.01,-6.12),i%10?.014:.042,iron)
  for(const h of [3.14,3.9,4.03])box(0,h,-6.12,18.16,.044,.058,iron)
  box(0,2.33,-6.17,18.39,.694,.158,iron)
  sign.quad(p(5.2,2.34,-6.269),p(-5.2,2.34,-6.269),p(-5.2,3.016,-6.269),p(5.2,3.016,-6.269),
    cream,488/2048,36/2048,2060/2048,691/2048)
}

// At the Quarter Bridge Hotel the blank end wall faces the riders.
// The entrance and two-storey bay look down New Castletown Road.
export function quarterbridgeHotel(batch,site,a){
  const {parget,roof,window,trim,sign}=batch
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const p=(t,h,d)=>[x+t*sn+c*d,y+h,z-t*c+sn*d]
  const box=(t,h,d,l,b,w,col)=>trim.box(p(t,h,d),w,b,l,a,col)
  const render=color(0xf9faff).multiplyScalar(1.69),sill=color(0x273047),pane=color(0x5b6769)
  const low=site.bottom
  const wing=(t,d,length,depth,h)=>{
    parget.box(p(t,low,d),depth,h-low,length,a,render,color(0xdedbd4))
    box(t,h-.17,d,length+.39,.16,depth+.39,lead)
    box(t,-.26,d,length+.08,.51,depth+.08,sill)
  }
  wing(.76,1.75,10.1,13.2,5.13)
  hipRoof(batch,(d,h,t)=>p(t,h,d),1.75,.76,5.13,13.88,10.76,2.54,4.38)
  wing(-6.34,.58,4.18,13.81,4.84)
  hipRoof(batch,(d,h,t)=>p(t,h,d),.58,-6.34,4.84,14.19,4.58,1.31)
  wing(-.56,-5.29,15.38,5.93,5.29)
  hipRoof(batch,p,-.56,-5.29,5.29,15.91,6.33,1.95)
  for(const [t,d,top,w] of [[-7.63,-2.91,6.9,.96],[-5.96,5.38,7.04,1.56],[.39,2.05,8.48,1.22]]){
    parget.box(p(t,4.44,d),1.06,top-4.44,w,a,render)
    box(t,top-.34,d,w+.09,.087,1.16,limestone)
    box(t,top-.07,d,w+.19,.169,1.26,cream)
    box(t,top+.09,d,w+.1,.056,1.16,lead)
  }
  // A continuous wall over the river, with two courses of dark coping.
  box(.76,.06,8.39,10.15,1.21,.16,limestone)
  box(.76,1.25,8.4,10.24,.091,.25,lead)
  for(const t of [-4.23,5.78]){
    trim.line(p(t,-.22,8.52),p(t,5.14,8.52),.046,iron)
    for(const h of [.45,2.17,3.88])box(t,h,8.52,.176,.051,.13,lead)
  }
  const end=(t,h)=>p(.72+t,h,8.38)
  sign.quad(end(-2.42,2.18),end(2.42,2.18),end(2.42,4.38),end(-2.42,4.38),cream,588/2048,245/2048,8/2048,1798/2048)
  // The low, flat-roofed annex and its railing overlook Peel Road.
  wing(-6.51,8.47,4.12,2.93,2.92)
  for(let i=0;i<=12;i++){
    const t=-8.64+i*.353
    trim.line(p(t,2.92,9.97),p(t,3.88,9.97),i%4?.013:.025,iron)
    if(i%4)continue
    box(t,1.04,9.967,.092,1.46,.087,cream)
  }
  for(const h of [3.42,3.88])trim.line(p(-8.64,h,9.97),p(-4.26,h,9.97),.033,iron)
  for(const d of [.09,3.37,6.66]){
    for(const h of [.68,3.13]){
      box(5.848,h,d,.123,1.47,1.26,cream)
      box(5.928,h+.05,d,.06,1.36,1.1,iron)
      const paneAt=(u,v)=>p(5.966,h+v,d+u)
      window.quad(paneAt(-.55,.05),paneAt(.55,.05),paneAt(.55,1.41),paneAt(-.55,1.41),pane)
      box(5.99,h+.71,d,.049,.063,1.12,cream)
      box(5.99,h+.05,d,.049,1.38,.04,cream)
      box(5.9,h-.1,d,.3,.121,1.41,sill)
    }
  }
  box(6.43,2.32,1.87,1.68,.16,6.72,iron)
  for(const d of [-1.24,1.46,4.99])box(7.04,.02,d,.11,2.31,.11,cream)
  box(6.97,-.27,1.87,.26,1.02,6.42,limestone)
  sign.quad(p(5.857,2.51,7.84),p(5.857,2.51,3.73),p(5.857,2.94,3.73),p(5.857,2.94,7.84),cream,
    907/2048,109/2048,613/2048,1926/2048)
  const bay=(i,h,r=3.23)=>{
    const angle=(i-.5)*Math.PI/4
    return p(5.33+r*Math.cos(angle),h,-5.53+r*Math.sin(angle))
  }
  const apex=p(5.33,8.44,-5.53)
  for(let i=0;i<8;i++){
    parget.quad(bay(i,low),bay(i+1,low),bay(i+1,6.52),bay(i,6.52),render,2.46,7.3,0,0,cream)
    roof.quad(bay(i,6.51,3.56),bay(i+1,6.51,3.56),apex,apex,lead,1.4,2.14)
    trim.line(bay(i,6.51,3.56),apex,.064,color(0x95523b))
    for(const h of [1.13,3.82,6.49])trim.line(bay(i,h,3.36),bay(i+1,h,3.36),.104,sill)
    if(i>1&&i<7)continue
    for(const h of [1.22,4.04]){
      const face=(u,v,r)=>{
        const left=bay(i,h+v,r),right=bay(i+1,h+v,r)
        return left.map((x,k)=>x+(right[k]-x)*u)
      }
      trim.quad(face(.13,0,3.26),face(.87,0,3.26),face(.87,2.06,3.26),face(.13,2.06,3.26),cream)
      trim.quad(face(.18,.05,3.29),face(.82,.05,3.29),face(.82,1.96,3.29),face(.18,1.96,3.29),iron)
      window.quad(face(.18,.05,3.31),face(.82,.05,3.31),face(.82,1.96,3.31),face(.18,1.96,3.31),pane)
      trim.line(face(.18,1.19,3.36),face(.82,1.19,3.36),.031,cream)
      trim.line(face(.5,.05,3.37),face(.5,2,3.37),.046,cream)
    }
  }
}

// The entrance looks diagonally across the junction. The classroom wing
// runs down Bray Hill and exposes a lower floor as the road drops away.
export function upperSchool({trim,roof,parget,window},s,site,a,length,depth){
  const entrance=s===609.6,extension=s===678.9
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const half=length*.5,w=depth*.5
  const p=(t,h,d=0)=>[x+(w+d)*c+t*sn,y+h,z+(w+d)*sn-t*c]
  const box=(t,h,d,l,b,r,col)=>trim.box(p(t,h,d),r,b,l,a,col)
  const brick=color(0x99776c),brickRed=color(0xa85a48),blue=color(0x283859)
  const pale=color(0xe7ded2),back=color(0x293644),pane=color(0x7c99b4)
  const top=extension?6.66:8.58
  const base=site.bottom-.57
  parget.box(p(0,base,-w),depth,top-base,length,a,extension?pale:brick,lead)
  box(0,top-.18,-w,length+.42,.26,depth+.53,extension?lead:blue)
  if(!extension){
    const ridge=half-w*.84
    for(const i of [-1,1]){
      const d=-w+i*(w+.31)
      const l=i*(half+.26)
      roof.quad(p(-half-.26,top,d),p(half+.26,top,d),p(ridge,top+1.96,-w),p(-ridge,top+1.96,-w),lead,half,w*.6)
      roof.quad(p(l,top,-depth-.31),p(l,top,.31),p(i*ridge,top+1.96,-w),p(i*ridge,top+1.96,-w),lead,w,w*.61)
    }
    box(0,4.55,.04,length,.15,.22,lead)
  }
  function sash(t,h,width,height){
    const r=width*.5
    box(t,h,.045,width+.16,height+.09,.148,pale)
    box(t,h+.06,.125,width,height-.04,.072,back)
    const glass=(u,v)=>p(t+u,h+v,.17)
    window.quad(glass(-r,.06),glass(r,.06),glass(r,height),glass(-r,height),pane)
    for(const f of [.24,.61])box(t,h+f*height,.19,width,.062,.048,pale)
    box(t,h,.19,.057,height,.048,pale)
    box(t,h-.07,.1,width+.32,.116,.382,limestone)
  }
  const count=entrance?15:extension?8:17
  const step=length/count
  for(let i=0;i<count;i++){
    const t=(i+.5)*step-half
    const centre=entrance&&i===7
    const width=entrance?2.04:i%4===1?2.15:1.42
    if(!centre)sash(t,1.04,width,2.86)
    sash(t,extension?4.35:5.1,width,extension?1.79:2.89)
    if(!entrance&&!extension&&t>1)sash(t,-1.83,1.47,1.84)
    if(extension||i%4!==0)continue
    const edge=t-step*.46
    box(edge,base,.091,.41,top-base,.28,brick)
    for(let h=.09;h<top-.32;h+=.72)box(edge,h,.24,.422,.269,.022,brickRed)
    trim.line(p(edge+.32,base,.24),p(edge+.32,top,.24),.069,blue)
  }
  if(!entrance)return
  box(0,-.45,.12,2.42,4.51,.26,back)
  for(const h of [.45,1.88,3.63]){
    box(0,h,.29,2.19,.11,.09,blue)
  }
  window.quad(p(-1.06,.55,.26),p(1.06,.55,.26),p(1.06,3.63,.26),p(-1.06,3.63,.26),pane)
  box(0,.16,.29,.086,3.49,.08,blue)
  for(const i of [-1,1]){
    box(i*1.22,-.45,.21,.29,4.72,.48,limestone)
    box(i*3.96,-.45,.15,.51,top+.41,.36,brick)
  }
  box(0,3.93,.2,3.31,.63,.57,limestone)
  box(0,4.42,.22,3.6,.17,.76,pale)
  const arch=t=>top+1.82*(1-(t/4.36)**2)
  for(let i=-8;i<8;i++){
    const u=i*.545,v=u+.545
    trim.quad(p(u,top,.19),p(v,top,.19),p(v,arch(v),.19),p(u,arch(u),.19),limestone)
    roof.quad(p(u,arch(u),.31),p(v,arch(v),.31),p(v,arch(v),-4.7),p(u,arch(u),-4.7),lead,.32,2)
    trim.line(p(u,arch(u),.24),p(v,arch(v),.24),.14,blue)
  }
  trim.line(p(0,top+.83,.18),p(0,top+.83,.3),.63,lead,.63,16)
  trim.line(p(0,top+.83,.3),p(0,top+.83,.35),.48,pale,.48,16)
}

// These cottages turn their gable ends towards the kerb.
export function roadsideGables({lime,milk,ashlar,trim,window,roof,sign},site,a,s,length,depth){
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const side=s===24872.2||s===31744.36||s===31897.9||s===31917.9||s===31969.3||s===32248.1||s===32313.3||s===32426.5||s===32541.1||s===32546.5||s===33251.5||s===33377.8||s===33524.9||s===34198.6?1:-1
  const pt=(t,h,d)=>[x+side*c*(d-depth/2)+t*sn,y+h,z+side*sn*(d-depth/2)-t*c]
  const plaster=color(0xe7eff9).multiplyScalar(1.74),slate=color(0x838794)
  const glass=color(0x56707b),shadow=color(0x202425)
  const box=(t,h,d,l,b,w,tint)=>trim.box(pt(t,h,d),w,b,l,a,tint)
  function casement(t,h,d,w,b,n){
    box(t,h,d,w,b,.052,shadow)
    window.quad(pt(t-w/2,h,d-.04),pt(t+w/2,h,d-.04),pt(t+w/2,h+b,d-.04),pt(t-w/2,h+b,d-.04),glass)
    for(let i=0;i<=n;i++)box(t+w*(i/n-.5),h,d-.073,.052,b,.08,cream)
    for(const f of [0,.62,1])box(t,h+b*f,d-.068,w,.043,.089,cream)
    box(t,h-.087,d-.082,w+.21,.089,.23,lead)
  }
  function wing(t,w,d,eave,rise,stone=false){
    const wall=stone?ashlar:s===31886.9||s===33117.6?milk:lime
    const shade=stone?limestone:s===33117.6?color(0xefe2ca).multiplyScalar(1.17):plaster
    const start=wall.vertices.length
    const half=w/2,peak=eave+rise
    wall.box(pt(t,site.bottom,(depth+d)/2),depth-d,eave-site.bottom,w,a,shade,shade.clone().multiplyScalar(.66))
    for(const v of [d,depth]){
      wall.quad(pt(t-half,eave,v),pt(t+half,eave,v),pt(t+.003,peak,v),pt(t-.003,peak,v),shade,w,rise)
    }
    if(!stone){
      wall.heights??=[]
      for(let i=start+1;i<wall.vertices.length;i+=3)wall.heights.push(wall.vertices[i]-y)
      for(let i=start/3*2;i<wall.uv.length;i++)wall.uv[i]*=wall===milk?.314:.43
    }
    for(const dir of [-1,1]){
      const u=t+dir*(half+.14)
      roof.quad(pt(u,eave-.08,d-.19),pt(u,eave-.08,depth+.19),
        pt(t,peak,depth+.19),pt(t,peak,d-.19),slate,depth*.57,w*.27)
      trim.line(pt(u,eave-.12,d-.19),pt(t,peak,d-.19),.091,shade,.091,4)
      trim.line(pt(u,eave-.14,d-.19),pt(u,eave-.14,depth),.061,lead)
      trim.line(pt(u-dir*.26,-.12,d-.08),pt(u-dir*.26,eave-.14,d-.08),.049,stone?lead:cream)
    }
    roof.ridges.push(new Float32Array([...pt(t,peak,d),...pt(t,peak,depth)]))
    trim.line(pt(t,peak,d-.19),pt(t,peak,depth+.16),.105,lead)
  }
  if(s===34658){
    // Twin white gables and two lifts of scaffolding at the end wall.
    for(const dir of [-1,1]){
      const t=dir*length/4,d=dir<0?.91:0
      wing(t,length*.5,d,5.36,2.16)
      casement(t,.62,d,2.28,1.73,3)
      casement(t,3.36,d,1.27,1.39,2)
    }
    const end=length/2,pole=color(0x8f9294)
    box(end-.42,5.16,2.49,.77,2.87,1.23,plaster)
    for(const d of [2.21,2.77])trim.line(pt(end-.42,8,d),pt(end-.42,8.6,d),.16,color(0x82381e))
    for(const t of [end+.21,end+1.29]){
      for(const d of [-.49,1.84,4.17,6.5]){
        trim.line(pt(t,-.15,d),pt(t,7.37,d),.026,pole)
        if(d<6)trim.line(pt(t,3.73,d),pt(t,6.23,d+2.33),.022,pole)
      }
      for(const h of [2.87,3.72,6.16,6.68,7.26])trim.line(pt(t,h,-.56),pt(t,h,6.55),.027,pole)
    }
    for(const h of [2.87,6.16])box(end+.75,h,3.01,1.18,.088,7.11,color(0xa19379))
    return
  }
  if(s===33117.6){
    // Two arched openings, one onto the yard and one onto the footway.
    wing(0,length,0,4.38,1.97)
    const oak=color(0x554538),greyStone=color(0x7b766d)
    for(const yard of [false,true]){
      const at=(u,h,v)=>yard?pt(-length/2-v,h,5.38+u):pt(-.24+u,h,-v)
      const arc=(i,r,v)=>at(r*Math.cos(i*Math.PI/16),1.94+r*Math.sin(i*Math.PI/16),v)
      for(let i=0;i<16;i++){
        trim.quad(at(0,1.94,.033),arc(i,.68,.033),arc(i+1,.68,.033),at(0,1.94,.033),shadow)
        trim.quad(arc(i,.68,.08),arc(i,.876,.08),arc(i+.976,.876,.08),arc(i+.976,.68,.08),i%3?lead:greyStone)
      }
      for(let i=-6;i<=6;i++){
        const u=i*.101,h=1.94+Math.sqrt(.68**2-u*u)
        trim.quad(at(u-.048,-.36,.04),at(u+.048,-.36,.04),at(u+.048,h,.04),at(u-.048,h,.04),i%3?oak:lead)
      }
      for(const j of [-1,1]){
        trim.line(at(j*.707,-.42,.045),at(j*.707,1.96,.045),.094,lead,.094,4)
        trim.line(at(0,1.98,.063),at(j*.45,2.36,.063),.026,iron)
      }
      for(const h of [.41,1.35])trim.line(at(-.62,h,.061),at(.24,h,.061),.034,iron)
    }
    casement(1.78,1.14,0,.68,1.18,1)
    box(-length*.5-.41,-.22,2.34,.74,1.34,1.24,oak)
    box(-length*.5-.41,1.12,2.34,.83,.096,1.33,lead)
    return
  }
  if(s===33133.4||s===33251.5||s===33377.8||s===33524.9||s===34198.6){
    const single=s!==33133.4&&s!==33377.8,w=single?3.56:2.76
    wing(0,length,0,2.62,single?.81:1.62)
    for(const t of single?[0]:[-1.54,1.54]){
      const paint=s===33377.8?color(0x767772):s===33524.9||s===34198.6?cream:single?color(0x70645c):t>0?color(0x745944):cream
      box(t,-.28,-.029,w,2.61,.08,shadow)
      for(let j=0;j<12;j++)box(t+(j-5.5)*w/12,-.21,-.076,w/12-.011,2.456,.045,paint)
      for(const i of [-1,0,1])box(t+i*(w-.08)/2,-.19,-.102,.079,2.5,.082,lead)
      for(const h of [.19,1.39,2.25])box(t,h,-.106,w,.078,.094,lead)
      box(t,2.32,-.082,w+.11,.18,.21,cream)
    }
    return
  }
  if(s===26823){
    wing(-1.14,7.52,0,5.38,2.56)
    wing(3.76,2.28,.21,3.05,1.1)
    casement(-1.02,3.55,0,1.06,1.41,2)
    casement(3.73,1.45,.21,.87,1.17,2)
    box(-1.03,.15,-.034,1.09,2.18,.112,iron)
    for(const t of [-1.62,-.44])box(t,.11,-.04,.077,2.3,.17,cream)
    box(-1.03,2.33,-.064,1.29,.14,.16,lead)
    box(-1.14,7.41,1.73,1.23,1.58,.78,plaster)
    for(const t of [-1.43,-.85])trim.line(pt(t,8.93,1.73),pt(t,9.32,1.73),.164,lead)
    return
  }
  if(s===26048.4){
    // Dub Cottage has a blank white gable and a recessed stone wing.
    wing(-1.72,5.56,0,5.37,1.71)
    wing(2.78,3.44,2.84,2.64,1.38,true)
    box(-1.64,.16,-.22,1.83,1.36,.34,color(0x214533))
    box(-1.64,1.52,-.22,1.94,.09,.41,iron)
    trim.line(pt(-2.4,1.6,-.07),pt(-2.4,6.37,-.07),.036,lead)
    trim.line(pt(-2.4,6.37,-.07),pt(-1.73,6.73,-.07),.035,lead)
    // Oval plaque on the rendered end.
    const edge=i=>pt(.36+.248*Math.cos(i*TAU/20),3.26+.178*Math.sin(i*TAU/20),-.028)
    const centre=pt(.36,3.26,-.028)
    for(let j=0;j<20;j++){
      trim.quad(centre,edge(j),edge(j+1),centre,iron)
      trim.line(edge(j),edge(j+1),.018,lead)
    }
    return
  }
  if(s===32541.1||s===32546.5){
    // The bungalow sits end-on to the narrow footway at Carrick Park.
    slate.set(0xb7b9bc)
    wing(0,length,0,2.59,1.31)
    if(s===32546.5)return
    casement(-1.81,1.28,0,1.42,1.01,2)
    casement(1.05,1.49,0,.91,.81,1)
    const pane=(t,d)=>pt(-t,3.93-t*.389,d)
    for(const d of [1.74,6.1,10.64]){
      window.quad(pane(2.44,d),pane(2.44,d+1.24),pane(1.38,d+1.24),pane(1.38,d),glass)
      for(const t of [1.38,2.44])trim.line(pane(t,d),pane(t,d+1.24),.038,shadow)
      for(const v of [d,d+1.24])trim.line(pane(1.38,v),pane(2.44,v),.036,shadow)
    }
    for(const d of [2.96,9.31]){
      box(-length/2,.91,d,.075,1.43,2.79,shadow)
      for(const offset of [-1.33,-.68,.68,1.33])box(-length/2-.045,.96,d+offset,.069,1.34,.067,cream)
      for(const h of [.87,1.87,2.32])box(-length/2-.069,h,d,.13,.063,2.82,cream)
    }
    return
  }
  if(s===32426.5){
    // A half-timbered garage faces the road at the far end of the bridge.
    wing(0,length,0,1.78,1.72)
    const wood=color(0x1f2023),door=color(0xc6d5df)
    const beam=(t,h,u,k)=>trim.line(pt(t,h,-.237),pt(u,k,-.237),.103,wood,.103,4)
    box(0,0,-.036,2.94,2.44,.064,shadow)
    box(0,.045,-.076,2.84,2.337,.055,door)
    for(let i=1;i<22;i++)box(0,.045+i*.106,-.108,2.84,.009,.009,color(0x838e99))
    for(const i of [-1,1]){
      beam(0,3.56,3.24*i,1.726)
      beam(1.42*i,2.686,3.016*i,.584)
      beam(.879*i,3.019,0,2.486)
      for(const t of [1.52,2.989])box(i*t,.015,-.131,.148,t>2?1.819:2.653,.213,wood)
      for(const y of [.025,.62])box(2.23*i,y,-.088,1.58,.135,.154,wood)
    }
    box(0,2.414,-.173,3.77,.151,.142,wood)
    box(0,2.49,-.173,.142,1.076,.121,wood)
    box(-.54,2.75,5.48,1.41,1.38,.946,plaster)
    box(-.54,4.09,5.48,1.54,.194,1.078,wood)
    for(const t of [-.84,-.28])trim.line(pt(t,4.24,5.48),pt(t,4.61,5.48),.16,shadow,.139,9)
    for(const d of [7.43,10.78,16.43,21.7,27.19]){
      box(-3.06,.63,d,.035,.963,1.15,glass)
      for(const u of [-.57,0,.57])box(-3.11,.61,d+u,.074,1.019,.062,cream)
      box(-3.11,.58,d,.215,.085,1.298,lead)
    }
    return
  }
  if(s===32248.1){
    plaster.set(0xded8d5).multiplyScalar(1.42)
    wing(-3.82,5.22,0,2.69,1.58)
    wing(2.61,7.64,1.33,2.64,1.91)
    casement(-3.82,1.06,0,2.18,1.01,2)
    casement(.11,.78,1.33,1.05,1.36,2)
    casement(4.48,.79,1.33,1.83,1.39,3)
    box(2.12,.02,1.28,1.01,2.18,.12,cream)
    box(2.12,.64,1.204,.72,1.39,.046,glass)
    box(-4.22,3.52,4.19,.76,1.81,.79,plaster)
    trim.line(pt(-4.23,5.24,4.21),pt(-4.23,6.51,4.21),.023,lead)
    trim.line(pt(-4.23,6.42,3.55),pt(-4.23,6.42,4.83),.014,lead)
    return
  }
  if(s===32313.3){
    plaster.set(0xbebcba)
    wing(0,length,0,5.96,2.89)
    const shade=color(0x36363c)
    const face=(t,h,d=-.019)=>pt(t,h,d)
    ashlar.quad(face(-3.31,-.36),face(3.31,-.36),face(3.31,5.96),face(-3.31,5.96),shade,3.31,3.11)
    ashlar.quad(face(-3.31,5.96),face(3.31,5.96),face(.004,8.85),face(-.004,8.85),shade,3.31,1.43)
    casement(0,6.24,-.05,.74,1.05,1)
    for(const h of [.73,3.56])for(const t of [-1.39,1.32])casement(t,h,-.06,1.07,1.66,1)
    for(const i of [-1,1]){
      const d=depth*.43
      box(-3.34,2.2+i*1.37,d,.082,1.416,1.14,iron)
      for(const z of [-.58,.58])box(-3.37,2.2+i*1.37,d+z,.077,1.43,.063,cream)
      for(const y of [0,.72,1.42])box(-3.39,2.2+i*1.37+y,d,.113,.061,1.24,cream)
    }
    trim.line(pt(0,8.72,-.01),pt(0,9.28,-.01),.067,lead,.023)
    return
  }
  if(s===31886.9){
    wing(0,length,0,4.71,3.32)
    const face=(t,h)=>pt(t,h,-.019)
    sign.quad(face(-5.18,2.14),face(5.17,2.14),face(5.17,5.96),face(-5.18,5.96),cream,
      492/2048,202/2048,2058/2048,1840/2048)
    const end=-length*.5
    const green=color(0x1e4845)
    box(end,.071,5.3,.116,4.09,4.56,iron)
    for(let i=0;i<32;i++){
      const d=3.12+i*.14
      box(end-.068,.09,d,.07,3.99,.132,green)
      if(i%16===0)box(end-.09,.09,d-.06,.094,3.98,.094,lead)
    }
    box(end-.071,4.15,5.3,.213,.172,5.21,lead)
    for(const d of [2.94,7.66])box(end-.04,.03,d,.16,4.2,.18,iron)
    for(const d of [3.92,6.73])box(end-.121,1.24,d,.031,.17,.044,brass)
    return
  }
  if(s===31897.9){
    for(const dir of [-1,1]){
      const t=dir*length*.25
      wing(t,length*.5,0,4.83,1.95)
      box(t,.08,0,1.81,2.78,.17,iron)
      box(t,2.82,-.084,2.26,.14,.38,lead)
      casement(t,3.56,0,1.17,1.57,2)
      casement(t-1.97,1.04,0,.84,1.34,1)
    }
    return
  }
  if(s===31917.9){
    // Rough stone return and a whitewashed end on the old mill lane.
    wing(0,length,0,4.21,2.91,true)
    const w=length*.5
    trim.quad(pt(-w,site.bottom,-.019),pt(w,site.bottom,-.019),pt(w,4.21,-.019),pt(-w,4.21,-.019),cream)
    trim.quad(pt(-w,4.21,-.019),pt(w,4.21,-.019),pt(.001,7.12,-.019),pt(-.001,7.12,-.019),cream)
    box(0,.08,-.057,1.24,2.56,.146,color(0x203e3e))
    box(0,2.58,-.09,1.54,.134,.218,lead)
    ashlar.box(pt(2.87,site.bottom,4.55),2.42,7.48-site.bottom,2.37,a,lead)
    trim.line(pt(-w,2.91,-.054),pt(w,3.04,-.054),.022,iron)
    return
  }
  if(s===31969.3){
    wing(0,length,0,2.64,2.03)
    box(0,.04,0,5.62,2.33,.182,lead)
    for(let j=0;j<14;j++)box(0,.09+j*.158,-.095,5.39,.147,.073,plaster)
    return
  }
  if(s===31744.36){
    wing(0,length,0,2.78,1.64)
    casement(0,.79,0,2.44,1.72,3)
    const t=-length*.5
    for(const d of [1.07,3.97]){
      box(t,.78,d,.066,1.61,1.36,shadow)
      for(const j of [-1,0,1])box(t-.055,.78,d+j*.63,.077,1.61,.075,cream)
      for(const h of [.79,1.82,2.39])box(t-.064,h,d,.111,.071,1.33,cream)
      box(t-.113,.66,d,.283,.124,1.48,limestone)
    }
    return
  }
  if(s>=31778&&s<=31808){
    // The first gable is stone. Twin white gables and dark full-height
    // window surrounds face the access road on the other plots.
    if(s===31781.2){
      wing(0,length,0,5.57,3.02,true)
      casement(-2.67,1.72,0,.58,1.38,1)
      return
    }
    for(const dir of [-1,1]){
      const t=length*dir*.25,d=dir>0?.53:0
      const garage=s!==31796.7&&dir<0
      wing(t,length*.5,d,5.52,2.22)
      box(t,0,d,2.91,5.12,.168,shadow)
      casement(t,3.21,d-.108,2.41,1.68,3)
      if(garage){
        for(let i=0;i<14;i++)box(t,.078+i*.157,d-.111,2.78,.15,.079,lead)
      }else casement(t,.21,d-.108,2.41,2.29,3)
    }
    return
  }
  if(s===24829){
    wing(0,length,0,2.68,1.62,true)
    return
  }
  if(side<0){
    wing(-2.44,5.12,.14,3.18,1.56)
    wing(2.56,4.88,0,2.89,1.41)
    casement(-2.09,2.03,.14,.86,1.19,2)
    casement(2.61,1.74,0,.81,1.13,2)
    casement(2.61,.21,0,.89,.79,2)
  }else{
    wing(-2.61,4.58,3.91,5.46,1.62)
    wing(2.29,5.22,0,5.39,1.76)
    // The return beside the walled garden faces the approaching rider.
    const t=-length/2
    box(t,.85,6.49,.075,1.34,2.83,shadow)
    for(let i=0;i<=4;i++)box(t-.061,.83,5.09+.7*i,.097,1.41,.073,cream)
    for(const h of [.83,1.68,2.17])box(t-.061,h,6.49,.114,.067,2.92,cream)
    box(t-.119,.74,6.49,.29,.1,3.02,limestone)
    casement(-2.75,.78,3.91,2.42,1.34,4)
    casement(2.44,3.24,0,1.51,1.57,2)
    casement(2.44,.76,0,1.72,1.39,3)
  }
  const cap=side<0?4.73:7.42
  box(2.24,cap-1.7,2,.76,1.7,.79,plaster)
  box(2.24,cap,2,.86,.14,.91,lead)
  for(const d of [1.83,2.17])trim.line(pt(2.24,cap,d),pt(2.24,cap+.46,d),.118,color(0x9c684c))
}

function stonework({stone,trim},site,a,brightness=2.57){
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const pt=(t,h,d)=>[x+d*c+t*sn,y+h,z+d*sn-t*c]
  const start=stone.vertices.length
  const rock=color(0xd2e1f4).multiplyScalar(brightness)
  const low=rock.clone().multiplyScalar(.72)
  const block=(t,b,d,w,h,l)=>stone.box(pt(t,b,d),w,h,l,a,rock,low)
  const coping=color(0xb9b9b2),base=site.bottom
  function battlements(t,span,w,h,d=0){
    block(t,base,d,w,h-base,span)
    trim.box(pt(t,h-.14,d),w+.22,.18,span+.22,a,coping,lead)
    trim.box(pt(t,h,d),w-.25,.064,span-.25,a,lead)
    for(const side of [-1,1]){
      const count=Math.round(span/1.32)
      for(let i=0;i<=count;i++){
        const u=t+(span-.56)*(i/count-.5)
        block(u,h,d+side*(w*.5-.23),.5,.61,.61)
        trim.box(pt(u,h+.61,d+side*(w*.5-.23)),.57,.066,.66,a,coping)
      }
      const n=Math.round(w/1.32)
      for(let j=1;j<n;j++)block(t+side*(span*.5-.25),h,d+(j/n-.5)*(w-.56),.64,.61,.52)
    }
  }
  function finish(){
    // Weather the stonework from ground level across all the wings.
    stone.heights??=[]
    for(let j=start+1;j<stone.vertices.length;j+=3)stone.heights.push(stone.vertices[j]-y)
    for(let j=start/3*2;j<stone.uv.length;j++)stone.uv[j]*=.38
  }
  return {pt,battlements,block,coping,rock,finish}
}

// The lower entrance wings step out from the long courtroom by the school.
export function courthouse(batch,site,a,length,depth){
  const {trim}=batch
  const {pt,battlements,coping,finish}=stonework(batch,site,a)
  const wing=4.36,hall=length-2*wing
  battlements(0,hall,depth,6.49)
  const front=(u,h,r)=>pt(u,h,-depth*.5-r)
  for(const side of [-1,1]){
    const t=side*(hall+wing)*.5
    battlements(t,wing,depth+.54,3.63)
    trim.box(front(t,-.34,.284),.14,3.08,1.34,a,iron)
    trim.box(front(t,.16,.368),.054,2.49,1.15,a,color(0x293843))
    trim.box(front(t,2.74,.32),.28,.16,1.59,a,coping)
    trim.line(front(side*(hall*.5-.23),-.31,.11),front(side*(hall*.5-.23),6.41,.11),.067,lead)
  }
  for(const t of [-4,0,4])lancet(trim,front,t,2.63,cream)
  finish()
}

// The hall and tower hide their roofs behind high parapets. The chapel
// steps back from the tower and ends in a faceted apse under green slate.
export function bishopscourt(batch,site,a){
  const {trim,stone,roof}=batch
  const {pt,battlements,block,coping,rock,finish}=stonework(batch,site,a)
  const base=site.bottom,slate=color(0x788886),pane=color(0x314148)
  battlements(-13.58,13.5,16.8,10.55,2.48)
  battlements(-1.82,10.1,11.9,14.03,3.94)
  for(const [t,length,d,floors,cols] of [[-13.58,13.5,10.88,3,3],[-1.82,10.1,9.89,4,2]]){
    const face=(u,h,r)=>pt(t+u,h,d+r)
    trim.box(face(0,3.37,.03),.27,.18,length,a,coping)
    for(let i=0;i<cols;i++)for(let j=0;j<floors;j++){
      const u=(i-(cols-1)*.5)*3.62,h=.85+j*3.28
      trim.box(face(u,h,.04),.14,1.97,1.32,a,cream)
      trim.box(face(u,h+.09,.12),.033,1.79,1.13,a,pane)
      trim.box(face(u,h+.91,.15),.03,.068,1.17,a,cream)
      trim.box(face(u,h,.15),.03,1.94,.052,a,cream)
      trim.box(face(u,h-.11,.08),.33,.13,1.58,a,coping)
    }
  }
  for(const d of [-9.15,-4.49]){
    block(-3.37,base,d,4.71,8.25-base,7.1)
    for(const side of [-1,1])roof.quad(pt(-7,8.17,d+side*2.45),pt(.29,8.17,d+side*2.45),
      pt(.29,10.92,d),pt(-7,10.92,d),lead,2.6,1.52)
  }
  block(8.39,base,-4.02,8.18,6.74-base,16.58)
  const tip=pt(16.68,11.47,-4.02)
  for(const side of [-1,1]){
    const d=-4.02+side*4.09
    roof.quad(pt(0,6.67,d+side*.17),pt(16.68,6.67,d+side*.17),tip,pt(0,11.47,-4.02),slate,5.84,2.7)
    for(const t of [5.3,8.83,12.36,15.89])lancet(trim,(u,h,r)=>pt(u,h,d+side*r),t,3.26,coping)
    const edge=(q,h)=>pt(16.68+4.09*Math.sin(q),h,-4.02+side*4.09*Math.cos(q))
    for(let i=0;i<2;i++){
      const q=i*Math.PI/4,r=q+Math.PI/4
      stone.quad(edge(q,base),edge(r,base),edge(r,6.74),edge(q,6.74),rock,3.13,6.74-base)
      roof.quad(edge(q,6.74),edge(r,6.74),tip,tip,slate,1.19,2.65)
    }
  }
  finish()
}

// Small roadside chapels with lancets on the long walls. At Barregarrow
// the three taller windows in the end gable face the crossroads.
export function chapel(batch,site,angle,length,depth,s){
  const stone=s===23923.3,lambfell=s===16375.5
  const {trim,roof}=batch
  const faceMaterial=stone?batch.stone:batch.lime
  const start=faceMaterial.vertices.length
  const [x,y,z]=site.centre
  const across=depth>length
  const a=across?angle+Math.PI/2:angle
  const u=Math.cos(a),v=Math.sin(a)
  const pt=(d,h,t)=>[x+d*u+t*v,y+h,z+d*v-t*u]
  const l=.5*Math.max(length,depth),w=.5*Math.min(length,depth)
  const eaves=lambfell?4.73:across?5.54:5.19,pitch=(lambfell?.828:.54)*w
  const tint=stone?color(0xc4dafa).multiplyScalar(2.17):(across?cream:limestone).clone().multiplyScalar(1.43)
  if(lambfell)tint.set(0xe7dbca).multiplyScalar(1.21)
  const slate=color(0x73777d)
  const base=Math.min(-1.95,site.bottom)
  faceMaterial.box(pt(0,base,0),2*w,eaves-base,2*l,a,tint,limestone)
  for(const side of [-1,1]){
    const edge=side*(w+.19),end=side*l
    faceMaterial.quad(pt(-w,eaves,end),pt(w,eaves,end),pt(0,eaves+pitch,end),pt(0,eaves+pitch,end),tint,w,pitch)
    roof.quad(pt(edge,eaves-.09,-l-.23),pt(edge,eaves-.09,l+.23),
      pt(0,eaves+pitch,l+.23),pt(0,eaves+pitch,-l-.23),slate,l*.66,w*.76)
    trim.line(pt(edge,eaves-.08,-l-.26),pt(edge,eaves-.08,l+.26),.094,iron)
    for(const i of [-1,1]){
      const t=side*(l+.23)
      trim.line(pt(i*(w+.25),eaves-.12,t),pt(0,eaves+pitch,t),.108,cream)
      trim.box(pt(i*w,base,end),.37,eaves-base+.03,.37,a,limestone)
    }
    const wall=(d,h,r)=>pt(side*(w+r),h,d)
    const n=lambfell?4:Math.round(l*.56)
    for(let j=0;j<n;j++){
      const t=2*l*((j+.5)/n-.5)
      if(lambfell)lancet(trim,(u,h,r)=>wall(t+.59*u,h-.11,r),0,2.47,cream)
      else lancet(trim,wall,t,2.36)
    }
    if(lambfell&&side>0){
      // The converted chapel has narrow lights set into the pitched roof.
      const pane=(t,u,h=0)=>pt(edge*(1-u),eaves-.09+(pitch+.09)*u+h,t)
      for(const t of [-5.37,-1.81,1.85,5.46]){
        const l=t-.556,r=t+.556
        roof.quad(pane(l,.264,.044),pane(r,.264,.044),pane(r,.619,.044),pane(l,.619,.044),iron)
        batch.window.quad(pane(l+.071,.29,.076),pane(r-.071,.29,.076),
          pane(r-.071,.594,.076),pane(l+.071,.594,.076),color(0x81919e))
        for(const v of [.269,.612])trim.line(pane(l,v,.068),pane(r,v,.068),.052,lead,.052,4)
        for(const edge of [l,r])trim.line(pane(edge,.264,.071),pane(edge,.619,.071),.053,lead,.053,4)
      }
    }
    trim.line(wall(.91*l,.11,.12),wall(.91*l,eaves,.12),.068,iron)
  }
  if(lambfell){
    const corner=w-1.85,t=-l-1.23
    faceMaterial.box(pt(corner,base,t),3.15,2.12-base,2.51,a,tint,limestone)
    hipRoof(batch,pt,corner,t,2.09,3.52,2.91,.847)
    trim.box(pt(corner,-.73,t-1.29),1.01,2.35,.112,a,color(0x343937))
    for(const d of [-.53,.53])trim.box(pt(corner+d,-.73,t-1.36),.093,2.41,.096,a,cream)
    trim.box(pt(corner,1.62,t-1.36),1.17,.076,.109,a,cream)
    const b=corner+1.61
    trim.box(pt(b,.24,t),.104,1.38,1.44,a,lead)
    for(const h of [.23,.86,1.61])trim.box(pt(b+.05,h,t),.085,.071,1.53,a,cream)
    for(const u of [-.72,0,.72])trim.box(pt(b+.047,.26,t+u),.086,1.39,.065,a,cream)
    trim.box(pt(b+.068,.146,t),.205,.093,1.61,a,limestone)
    trim.line(pt(0,eaves+pitch,-l-.25),pt(0,eaves+pitch,l+.25),.136,lead)
  }
  faceMaterial.heights??=[]
  for(let j=start+1;j<faceMaterial.vertices.length;j+=3)faceMaterial.heights.push(faceMaterial.vertices[j]-y)
  if(stone)for(let i=start/3*2;i<faceMaterial.uv.length;i++)faceMaterial.uv[i]*=.32
  if(lambfell)return
  if(!across){
    const back=(d,h,r)=>pt(d,h,-l-r)
    for(const i of [-1,1])lancet(trim,back,i*w*.52,2.44)
    if(stone){
      const upper=(d,h,r)=>back(d,h+3.59,r)
      for(const i of [-1,0,1])lancet(trim,upper,i*1.66,i?.94:1.78,limestone)
      trim.box(back(0,eaves+pitch-.23,-.19),.74,.94,.65,a,lead)
      trim.box(back(0,eaves+pitch+.64,-.19),.87,.16,.76,a,limestone)
    }else{
      trim.box(back(0,-.29,.09),1.88,3.05,.25,a,limestone)
      trim.box(back(0,-.26,.23),1.55,2.77,.11,a,iron)
      trim.box(back(0,2.48,.24),1.85,.17,.44,a,cream)
      trim.line(back(0,eaves+.52,.05),back(0,eaves+.52,.18),.43,limestone,.43,20)
      trim.line(back(0,eaves+.52,.18),back(0,eaves+.52,.21),.32,lead,.32,20)
    }
  }
  const face=(d,h,r)=>pt(d,h,l+r)
  for(const i of [-1,0,1])lancet(trim,face,i*w*.46,i?3.04:3.69)
  trim.box(face(0,eaves+1.24,.08),1.34,.78,.145,a,lead)
  trim.box(face(0,eaves+1.24,.145),1.17,.61,.12,a,cream)
  trim.line(pt(0,eaves+pitch,-l-.25),pt(0,eaves+pitch,l+.25),.136,lead)
}

// Holy Trinity stands back behind the churchyard. The west tower
// faces oncoming riders and carries a tapering stone spire.
export function lezayreChurch(batch,site,a){
  const {trim,stone,roof}=batch
  const {pt,block,coping,rock,finish}=stonework(batch,site,a,1.48)
  const base=site.bottom,slate=color(0x56585c)
  coping.set(0x827e76)
  block(1,base,0,9.8,6.03-base,18.4)
  for(const side of [-1,1]){
    const t=1+9.2*side,d=5.07*side
    stone.quad(pt(t,6.03,-4.9),pt(t,6.03,4.9),pt(t,8.87,0),pt(t,8.87,0),rock,9.8,2.84)
    roof.quad(pt(-8.41,5.95,d),pt(10.39,5.95,d),pt(10.39,8.87,0),pt(-8.41,8.87,0),slate,9.1,2.54)
    trim.line(pt(-8.38,5.97,d),pt(10.36,5.97,d),.085,lead)
    for(let j=0;j<6;j++){
      const u=-7.77+3.51*j
      block(u,base,d,.51,5.34-base,.72)
      trim.box(pt(u,5.34,d),.62,.174,.81,a,coping)
      if(j<5)lancet(trim,(t,h,r)=>pt(t,h+.52,side*(4.9+r)),u+1.76,3.06,coping)
    }
  }
  trim.line(pt(-8.43,8.87,0),pt(10.4,8.87,0),.112,lead)
  const tower=-8.31
  block(tower,base,0,5.42,16.65-base,5.42)
  for(const h of [3.16,10.83,15.84,16.57])trim.box(pt(tower,h,0),5.73,.186,5.73,a,coping,lead)
  for(const side of [-1,1]){
    block(tower-2.62,base,side*2.51,.52,15.71-base,.68)
    lancet(trim,(u,h,r)=>pt(tower-2.71-r,h+10.63,u*.63),side*1.01,2.98,coping)
  }
  for(const i of [-1,0,1])lancet(trim,(u,h,r)=>pt(tower-2.71-r,h+7.38,u*.43),i*2.04,1.04,coping)
  lancet(trim,(u,h,r)=>pt(tower-2.71-r,h+2.62,u),0,2.6,coping)
  trim.box(pt(tower-2.71,-.14,0),.21,2.82,1.91,a,iron)
  trim.line(pt(tower,16.67,0),pt(tower,27.69,0),2.7,slate,.041,8)
  trim.line(pt(tower,27.61,0),pt(tower,28.77,0),.046,iron)
  finish()
}

// The gable faces the course. The square corner of the chapel gives
// way to an octagonal belfry and a flared slate spire.
export function sulbyChurch(batch,site,a){
  const {trim,stone,roof}=batch
  const {pt,block,rock,coping,finish}=stonework(batch,site,a,1.96)
  coping.multiplyScalar(.73)
  const w=5.26,l=10.51,base=site.bottom,eave=5.61,peak=11.42
  const slate=color(0x727888),glass=color(0x1d252b)
  block(0,base,0,l*2,eave-base,2*w)
  for(const side of [-1,1]){
    const t=side*(w+.19),d=side*l
    stone.quad(pt(-w,eave,d),pt(w,eave,d),pt(0,peak,d),pt(0,peak,d),rock,w*2,peak-eave)
    roof.quad(pt(t,eave-.09,-l-.21),pt(t,eave-.09,l+.21),pt(0,peak,l+.21),pt(0,peak,-l-.21),slate,6.7,2.24)
    trim.line(pt(t,eave-.083,-l-.22),pt(0,peak,-l-.22),.104,coping)
    trim.line(pt(t,eave-.08,-l-.22),pt(t,eave-.08,l+.22),.084,lead)
    const wall=(u,h,r)=>pt(side*(w+r),h,u)
    for(let i=0;i<6;i++){
      const at=-6.16+2.76*i
      lancet(trim,wall,at,2.97,coping)
      block(side*w,base,at-1.38,.45,4.93-base,.87)
      trim.box(wall(at-1.38,4.87,.13),.55,.139,.72,a,coping)
    }
  }
  trim.line(pt(0,peak,-l-.25),pt(0,peak,l+.25),.1,lead)
  roof.ridges.push(new Float32Array([...pt(0,peak,-l),...pt(0,peak,l)]))
  const front=(t,h,r=.11)=>pt(t,h,-l-r)
  for(const t of [-1.55,0,1.55])lancet(trim,(u,h,r)=>front(u,h+3.1,r),t,t?2.84:3.62,coping)
  for(const side of [-1,1]){
    const edge=i=>front(side*2.35*(1-(i/12)**1.82),6.18+3.19*i/12,.23)
    for(let j=0;j<12;j++)trim.line(edge(j),edge(j+1),.115,coping)
    trim.line(front(side*2.35,3.74,.23),edge(0),.115,coping)
    block(side*3.07,base,-l,.97,7.54-base,.54)
    trim.box(front(side*3.07,7.52,0),1.07,.18,.64,a,coping)
    trim.box(front(side*1.64,.07,.37),.07,2.51,1.47,a,iron)
    trim.box(front(side*1.64,.11,.43),.08,2.27,1.29,a,color(0x573028))
    for(let j=-3;j<=3;j++)trim.line(front(side*1.64+j*.17,.18,.48),front(side*1.64+j*.17,2.37,.48),.014,iron)
    trim.line(front(side*3.16,2.75,.72),front(0,3.57,.72),.091,lead)
  }
  trim.line(front(0,8.28,.15),front(0,8.28,.19),.617,glass,.617,20)
  for(let j=0;j<6;j++){
    const petal=i=>front(.54*Math.cos(i*TAU/6),8.28+.54*Math.sin(i*TAU/6),.225)
    trim.line(petal(j),petal(j+1),.075,coping)
    trim.line(petal(j),front(0,8.28,.225),.032,coping)
  }
  block(0,base,-l,.71,2.74-base,6.31)
  stone.quad(front(-3.16,2.74,.36),front(3.16,2.74,.36),front(0,3.54,.36),front(0,3.54,.36),rock,6.3,.86)
  for(const side of [-1,1])roof.quad(front(0,3.57,0),front(0,3.57,.77),front(side*3.19,2.74,.77),front(side*3.19,2.74,0),slate,.29,1.3)
  const tower=(t,y,d)=>pt(t-4.45,y,d-9.48)
  block(-4.45,base,-9.48,3.18,8.78-base,3.18)
  for(const h of [.35,4.58,8.64])trim.box(tower(0,h,0),3.39,.167,3.39,a,coping,lead)
  for(const h of [.31,4.18]){
    lancet(trim,(u,y,r)=>tower(.68*u,h+y,-1.59-r),0,2.11,coping)
    for(const d of [-.58,.58])lancet(trim,(u,y,r)=>tower(-1.59-r,h+y,d+u*.51),0,2.11,coping)
  }
  const ring=(i,r,h)=>tower(Math.cos(i*TAU/8)*r,h,Math.sin(i*TAU/8)*r)
  for(let i=.5;i<8;i++){
    stone.quad(ring(i,1.61,8.73),ring(i+1,1.61,8.73),ring(i+1,1.61,11.96),ring(i,1.61,11.96),rock,1.29,3.23)
    trim.line(ring(i,1.62,8.76),ring(i,1.62,12),.134,coping)
    for(const j of [.19,.5,.81])trim.line(ring(i+j,1.56,11.58),ring(i+j,1.61,11.89),.095,coping,.124,6)
    trim.line(ring(i,1.67,11.89),ring(i+1,1.67,11.89),.13,lead)
    for(const [r,h,q,y] of [[1.77,12,.89,13.82],[.89,13.82,.044,17.16]]){
      roof.quad(ring(i,r,h),ring(i+1,r,h),ring(i+1,q,y),ring(i,q,y),slate,.43,1.2)
      trim.line(ring(i,r,h),ring(i,q,y),.029,lead)
    }
  }
  trim.line(tower(0,17,0),tower(0,17.87,0),.038,iron)
  trim.line(tower(-.24,17.58,0),tower(.24,17.58,0),.033,iron)
  finish()
}

// Separate bellcotes rise above the old school and St Stephen's.
// The opening goes through the masonry, leaving the sky behind the bell.
function bellcote({trim},p,a){
  const block=(u,h,d,w,b,r,paint)=>trim.box(p(u,h,d),r,b,w,a,paint,lead)
  for(const side of [-1,1]){
    block(side*.532,-.44,0,.366,1.47,.764,lead)
    block(side*.532,.92,0,.429,.127,.84,lead)
    for(let j=0;j<6;j++){
      const edge=i=>p(side*.357*Math.cos(Math.PI*i/12),.93+.49*Math.sin(Math.PI*i/12),-.417)
      trim.line(edge(j),edge(j+1),.107,limestone)
    }
    const x=side*.894
    trim.quad(p(x,1.26,-.56),p(x,1.26,.56),p(0,2.08,.56),p(0,2.08,-.56),lead)
    for(const d of [-.55,.55]){
      trim.line(p(x,1.26,d),p(0,2.08,d),.091,limestone)
      trim.quad(p(0,1.3,d),p(x,1.3,d),p(0,2.04,d),p(0,2.04,d),limestone)
    }
    trim.line(p(side*.63,.95,0),p(side*.47,1.32,0),.199,limestone,.226,6)
  }
  block(0,1.21,0,1.46,.24,.856,limestone)
  trim.line(p(0,.31,0),p(0,.75,0),.226,iron,.14,12)
  trim.line(p(0,.271,0),p(0,.34,0),.283,lead,.23,12)
  trim.line(p(0,.18,0),p(0,1.29,0),.046,iron)
  trim.line(p(0,2.05,0),p(0,2.59,0),.053,iron)
  trim.line(p(-.17,2.42,0),p(.17,2.42,0),.047,iron)
}

export function sulbySchool(batch,site,a,length,depth,school){
  const {roof,stone,trim,window}=batch
  const {pt,rock,block,finish}=stonework(batch,site,a,school?1.61:2.06)
  const eave=school?4.79:3.54,peak=school?8.36:6.67
  const w=depth*.5,l=length*.5,base=site.bottom
  const slate=color(school?0x81858a:0x9b9c9f)
  const front=(u,h,r=0)=>pt(u,h,-w-r)
  const box=(t,h,r,b,rise,d,paint)=>trim.box(front(t,h,r),d,rise,b,a,paint,lead)
  block(0,base,0,depth,eave-base,length)
  for(const side of [-1,1]){
    const t=side*l,d=side*(w+.19)
    stone.quad(pt(t,eave,-w),pt(t,eave,w),pt(t,peak,0),pt(t,peak,0),rock,depth,peak-eave)
    roof.quad(pt(-l-.13,eave-.1,d),pt(l+.13,eave-.1,d),pt(l+.13,peak,0),pt(-l-.13,peak,0),slate,.32*length,2.1)
    trim.line(pt(-l-.18,eave-.12,d),pt(l+.18,eave-.12,d),.095,iron)
    trim.line(pt(t+side*.15,eave-.11,d),pt(t+side*.15,peak,0),.107,limestone)
    for(let j=0;j<eave/.337;j++)box(t-side*.079,j*.337,.012,j%2?.235:.38,.319,.111,limestone)
    trim.line(front(t-side*.197,-.07,.12),front(t-side*.197,eave,.12),.066,iron)
  }
  trim.line(pt(-l,peak,0),pt(l,peak,0),.087,lead)
  roof.ridges.push(new Float32Array([...pt(-l,peak,0),...pt(l,peak,0)]))
  // A modest cross-gable projects into the lawn on both sites.
  const wing=school?2.54:1.86,r=school?1.13:1.76,h=school?7.62:5.09
  block(0,base,-w-r*.5,r,eave-base,2*wing)
  stone.quad(front(-wing,eave,r),front(wing,eave,r),front(0,h,r),front(0,h,r),rock,wing*2,h-eave)
  for(const side of [-1,1]){
    const t=side*(wing+.12)
    roof.quad(front(t,eave-.119,r+.178),front(t,eave-.119,-w),front(0,h,-w),front(0,h,r+.178),slate,2.2,1.6)
    trim.line(front(t,eave-.119,r+.178),front(0,h,r+.178),.113,limestone)
    box(side*wing,base,r,.22,eave-base,.19,limestone)
    if(!school)for(const t of [side*3.84,side*5.33]){
      roof.quad(front(t-.41,eave+.716,-1.2),front(t+.41,eave+.716,-1.2),
        front(t+.41,eave+1.485,-2.52),front(t-.41,eave+1.485,-2.52),iron)
    }
  }
  if(school){
    bellcote(batch,(u,y,d)=>front(u,h+y+.035,r-.61-d),a)
    for(const [t,d,b] of [[0,r,5.05],[-(l+wing)*.5,0,l-wing],[(l+wing)*.5,0,l-wing]])box(t,1.74,d,b,.137,.22,lead)
  }else{
    box(0,0,r,1.32,2.52,.11,lead)
    box(0,0,r+.099,1.15,2.41,.091,color(0x2e3f4c))
    box(0,1.02,r+.162,.89,1.21,.06,iron)
  }
  for(const t of school?[-8.17,-4.99,0,4.99,8.17]:[-4.1,4.1]){
    const panes=t?2:3,b=panes*.61,y=school?2.06:.83,h=school?2.12:1.86,d=t?0:r
    box(t,y-.043,d,b+.36,h+.29,.188,limestone)
    box(t,y,d+.11,b,h,.073,iron)
    const p=(q,v)=>front(t+b*q,y+v,d+.159)
    window.quad(p(-.5,0),p(.5,0),p(.5,h),p(-.5,h),color(0x678293))
    for(let i=0;i<=panes;i++)box(t+b*(i/panes-.5),y,d+.17,.089,h,.102,cream)
    for(const v of [0,h*.56,h])box(t,y+v,d+.17,b+.08,.082,.105,cream)
    box(t,y-.124,d+.082,b+.481,.14,.32,limestone)
  }
  finish()
}

// The nave runs away from the road. The lower hall joins the west side.
export function stStephen(batch,site,a,length,depth){
  const {stone,roof,trim}=batch
  const {pt,rock,block,finish}=stonework(batch,site,a,1.84)
  const l=depth*.5,w=length*.5,eave=5.01,peak=9.06
  const front=(u,h,r=0)=>pt(u,h,-l-r)
  const slate=color(0x858687)
  block(0,site.bottom,0,depth,eave-site.bottom,length)
  for(const side of [-1,1]){
    const t=side*(w+.18),d=side*l
    stone.quad(pt(-w,eave,d),pt(w,eave,d),pt(0,peak,d),pt(0,peak,d),rock,length,peak-eave)
    roof.quad(pt(t,eave-.13,-l-.16),pt(t,eave-.13,l+.16),pt(0,peak,l+.16),pt(0,peak,-l-.16),slate,l*.64,2.11)
    trim.line(front(t,eave-.12,.19),front(0,peak,.19),.142,limestone)
    trim.line(pt(t,eave-.138,-l-.16),pt(t,eave-.138,l+.16),.106,iron)
    for(const d of [-7.16,-4.15,-1.14,1.87,4.88,7.59]){
      if(side<0&&d>-3&&d<7)continue
      lancet(trim,(u,y,r)=>pt(side*(w+r),y,d+u),0,2.75,limestone)
    }
    block(side*(w-.16),site.bottom,-l,.67,5.27-site.bottom,.49)
    trim.box(front(side*(w-.16),5.22,0),.832,.194,.61,a,limestone)
  }
  trim.line(pt(0,peak,-l-.17),pt(0,peak,l+.17),.113,lead)
  roof.ridges.push(new Float32Array([...pt(0,peak,-l),...pt(0,peak,l)]))
  for(const i of [-1,0,1])lancet(trim,(u,y,r)=>front(u*.82,y+2.7,r),1.51*i,i?1.46:2.61,limestone)
  lancet(trim,(u,y,r)=>front(u*1.81,y-.92,r),0,2.13,limestone)
  for(const i of [-1,1]){
    trim.box(front(i*.493,.03,.218),.1,2.11,.956,a,color(0x422f26),iron)
    for(let j=1;j<6;j++)trim.line(front(i*j*.166,.08,.28),front(i*j*.166,2.1,.28),.013,iron)
    trim.line(front(i*.93,1.67,.296),front(i*.35,1.67,.296),.046,iron)
  }
  bellcote(batch,(u,y,d)=>front(u,peak-.17+y,-.12-d),a)
  finish()
}

// Old Kirk Braddan has a low bellcote over the west end. Across
// the churchyard the new church has a square, flat-topped tower
// beside the rounded chancel.
export function kirkBraddan(batch,site,a,old){
  const {roof,stone,trim}=batch
  const {pt:p,block,rock,finish}=stonework(batch,site,a,old?2.89:2.03)
  const base=site.bottom,slate=color(0x777783),dress=color(0x99958a)
  const eave=old?5.18:9.35,peak=old?7.37:13.67
  const west=-13.11,east=old?12.81:9.44,r=4.21
  block(0,base,(west+east)/2,east-west,eave-base,r*2)
  for(const side of [-1,1]){
    const d=side<0?west:east
    if(side<0||old)stone.quad(p(-r,eave,d),p(r,eave,d),p(0,peak,d),p(0,peak,d),rock,r,peak-eave)
    const q=side*(r+.236)
    roof.quad(p(q,eave-.13,west-.26),p(q,eave-.13,east),p(0,peak,east),p(0,peak,west-.26),slate,9.4,2.27)
    trim.line(p(q,eave-.13,west-.26),p(q,eave-.13,east),.094,iron)
  }
  trim.line(p(0,peak,west-.26),p(0,peak,east),.13,lead)
  roof.ridges.push(new Float32Array([...p(0,peak,west),...p(0,peak,east)]))
  if(old){
    block(0,base,west+1.96,4.42,8.29-base,4.45)
    trim.box(p(0,8.27,west+1.96),4.71,.21,4.7,a,dress)
    for(const side of [-1,1]){
      bellcote(batch,(t,h,d)=>p(t+side*.74,8.67+h,west+1.43+d),a)
      const wall=(u,h,w)=>p(side*(r+w),h,u)
      for(let j=-2;j<=2;j++)lancet(trim,wall,j*4.03,2.06,dress)
      lancet(trim,(u,h,w)=>p(u,h,east+w),side*1.05,2.46,dress)
    }
    finish()
    return
  }
  for(const side of [-1,1]){
    // Lean-to roofs over the side aisles.
    block(6.08*side,base,-4.66,16.83,5.51-base,3.82)
    roof.quad(p(side*8.16,5.47,west-.2),p(side*8.16,5.47,3.89),p(side*4.17,8.57,3.89),p(side*4.17,8.57,west-.2),slate,7,2.62)
    for(let j=0;j<5;j++){
      const d=-11.41+j*3.23
      lancet(trim,(u,h,w)=>p(side*(7.99+w),h,u),d,2.27,dress)
      block(8*side,base,d-1.52,.54,4.98-base,.79)
    }
  }
  const flank=(i,h,radius)=>p(Math.sin(Math.PI*i/6)*radius,h,east+Math.cos(Math.PI*i/6)*radius)
  for(let i=-3;i<3;i++){
    stone.quad(flank(i,base,r),flank(i+1,base,r),flank(i+1,eave,r),flank(i,eave,r),rock,2.18,eave-base)
    roof.quad(flank(i,eave-.13,r+.24),flank(i+1,eave-.13,r+.24),p(0,peak,east),p(0,peak,east),slate,1.02,2.27)
    const theta=Math.PI*(i+.5)/6,u=Math.sin(theta),v=Math.cos(theta)
    const face=(t,h,w)=>p(t*v+u*(4.07+w),3.71+h,east+v*(4.07+w)-t*u)
    lancet(trim,face,0,3.19,dress)
    trim.line(flank(i,4.14,r+.11),flank(i+1,4.14,r+.11),.101,dress)
    stone.box(flank(i,base,r+.176),.624,eave-base-.79,.481,a-i*Math.PI/6,rock)
    trim.box(flank(i,eave-.81,r+.176),.714,.154,.541,a-i*Math.PI/6,dress)
    trim.line(flank(i,eave-.11,r+.22),flank(i+1,eave-.11,r+.22),.099,iron)
  }
  trim.line(p(0,peak,east),p(0,peak+1.35,east),.054,lead)
  trim.line(p(-.379,peak+.97,east),p(.379,peak+.97,east),.045,lead)
  const t=-6.27,d=5.78,top=20.21
  block(t,base,d,5.52,top-base,5.52)
  for(const h of [1.27,5.61,10.04,18.92,top])
    trim.box(p(t,h,d),5.72,.149,5.72,a,dress,lead)
  for(const i of [-1,1])for(const j of [-1,1]){
    for(const [low,high,w] of [[base,5.61,1.14],[5.61,10.04,.89],[10.04,18.92,.62]]){
      const at=h=>p(t+i*2.62,h,d+j*2.62)
      stone.box(at(low),w,high-low,w,a,rock)
      trim.box(at(high-.07),w+.09,.122,w+.09,a,dress)
    }
  }
  for(const [u,v] of [[-1,0],[0,1],[0,-1]]){
    const face=(x,h,w)=>p(t+u*(2.76+w)+x*v,h,d+v*(2.76+w)-x*u)
    for(const j of [-1,0,1]){
      const slot=(x,h,w)=>face(x*.685,h+10.19,w)
      lancet(trim,slot,j*1.89,6.14,dress)
      for(let i=0;i<18;i++)trim.line(slot(j*1.89-.59,1+i*.332,.16),slot(j*1.89+.59,1+i*.332,.16),.053,lead)
    }
    for(const sign of [-1,1])lancet(trim,(x,h,w)=>face(x*.65,h+5.22,w),sign*.94,2.06,dress)
    lancet(trim,face,0,2.68,dress)
  }
  finish()
}

// A square stone bell tower stands above the trees in the churchyard.
// Model the projecting string courses, buttresses and recessed belfry
// individually. The silhouette is visible from the foot of the climb.
export function church(batch,s,offset,angle){
  const {ashlar:stone,roof,trim,sign}=batch
  const a=heading(s)+angle,[x,y,z]=point(s,offset)
  const p=(u,h,v)=>[x+Math.cos(a)*u-Math.sin(a)*v,y+h,z+Math.sin(a)*u+Math.cos(a)*v]
  const ashlar=color(0xf2ebdc).multiplyScalar(1.27)
  const box=(b,u,h,v,w,l,d,c)=>b.box(p(u,h,v),w,l,d,a,c)
  box(stone,0,-2,0,6.42,20.7,6.42,ashlar)
  for(const [h,r] of [[5.6,3.39],[12.95,3.36],[17.31,3.46],[18.69,3.35]])
    box(trim,0,h,0,r*2,.216,r*2,limestone)
  for(const i of [-1,1])for(const j of [-1,1]){
    for(const [h,r,l] of [[-1.6,1.51,7.24],[5.6,1.23,7.43],[12.96,.932,6.78]]){
      box(stone,i*3,h,j*3,r,l,r,ashlar)
      box(trim,i*3,h+l-.093,j*3,r+.115,.154,r+.115,limestone)
    }
    trim.line(p(i*3,19.8,j*3),p(i*3,21.23,j*3),.514,limestone,.074,8)
  }
  const louvre=(at,x,y,w,h)=>{
    const slot=(u,v,depth)=>at(x+u*w,y+v*h,depth)
    trim.quad(slot(-.5,0,.013),slot(.5,0,.013),slot(.5,.76,.013),slot(-.5,.76,.013),iron)
    trim.quad(slot(-.5,.76,.013),slot(.5,.76,.013),slot(.003,1,.013),slot(-.003,1,.013),iron)
    for(const i of [-.5,.5]){
      trim.line(slot(i,0,.025),slot(i,.76,.025),.082,limestone)
      trim.line(slot(i,.76,.025),slot(0,1,.025),.084,limestone)
    }
    for(let j=0;j<9;j++)trim.line(slot(-.44,.072*j+.04,.04),slot(.44,.072*j+.04,.04),.038,lead)
  }
  for(let n=0;n<4;n++){
    const c=Math.cos(n*TAU/4),k=Math.sin(n*TAU/4)
    const side=(t,h,d)=>p(t*c+k*(3.21+d),h,(3.21+d)*c-k*t)
    for(const j of [-1,0,1])louvre(side,j*1.27,13.74,.87,2.91)
    for(let i=-2;i<=2;i++){
      const q=side(i*1.14,18.88,-.23)
      trim.box(q,.557,.644,.57,a,limestone)
    }
    if(n>0&&n<3)continue
    trim.line(side(0,10.18,0),side(0,10.18,.122),1.582,brass,1.53,32)
    const dial=(u,h)=>side(u*1.496,10.18+h*1.496,.13)
    sign.quad(dial(-1,-1),dial(1,-1),dial(1,1),dial(-1,1),cream,.248,.248,.751,.251)
    for(const j of [-1,1])louvre(side,j*.63,2.24,.91,2.862)
  }
  box(stone,0,-2,-10.6,8.6,9.2,15.4,ashlar)
  for(const i of [-1,1]){
    roof.quad(p(i*4.54,7.05,-2.9),p(i*4.54,7.05,-18.64),p(0,11,-18.64),p(0,11,-2.9),cream,6,2.3)
    for(let j=0;j<4;j++){
      const v=-5-j*3.66
      box(stone,i*4.33,-1,v+.95,.8,8.49,.61,ashlar)
      louvre((t,h,d)=>p(i*(4.3+d),h,v-t-.74),0,2.6,1.65,3.93)
    }
  }
  stone.quad(p(-4.3,7,-18.3),p(4.3,7,-18.3),p(.01,11,-18.3),p(-.01,11,-18.3),ashlar,4,2)
}

export function busShelter({trim,window},s,offset){
  const a=heading(s),[x,y,z]=point(s,offset)
  const p=(u,h,d=0)=>[x+d*Math.cos(a)+u*Math.sin(a),y+h,z+d*Math.sin(a)-u*Math.cos(a)]
  const green=color(0x124433),glass=color(0x618283)
  const beam=(u,h,d,w,b,l,c=green)=>trim.box(p(u,h,d),w,b,l,a,c)
  beam(0,-.41,0,1.62,.55,4.34,limestone)
  for(const i of [-1,1]){
    beam(i*2,.09,.63,.092,2.29,.092)
    window.quad(p(i*2,.39,-.64),p(i*2,.39,.63),p(i*2,2.22,.63),p(i*2,2.22,-.64),glass)
  }
  for(const u of [-2,-1,0,1,2])beam(u,.09,-.64,.086,2.29,.092)
  window.quad(p(-2,.39,-.64),p(2,.39,-.64),p(2,2.22,-.64),p(-2,2.22,-.64),glass)
  for(const h of [.16,1.18,2.23]){
    beam(0,h,-.64,.103,h===.16?.27:.094,4.09)
    for(const i of [-1,1])beam(i*2,h,0,1.34,h===.16?.27:.094,.105)
  }
  beam(0,2.29,0,1.66,.22,4.31)
  beam(0,2.5,0,1.58,.07,4.22,lead)
  for(const u of [-1.32,1.32])beam(u,.13,-.31,.38,.47,.106)
  beam(0,.58,-.31,.46,.094,3.58,color(0x916549))
}

// Red K6 telephone kiosks along the course. The
// glazing shares the cottages' live reflections and recessed frames.
export function kiosk({trim,window,sign},s,offset){
  const a=heading(s),[x,y,z]=point(s,offset,.092)
  const p=(u,h,v)=>[x+u*Math.cos(a)-v*Math.sin(a),y+h,z+u*Math.sin(a)+v*Math.cos(a)]
  const red=color(0xb61913),dark=color(0x6b1510)
  const box=(u,h,v,w,l,d,c)=>trim.box(p(u,h,v),w,l,d,a,c)
  box(0,-.154,0,1.038,.319,1.038,iron)
  box(0,.15,0,.923,2.16,.923,iron)
  for(const i of [-1,1])for(const j of [-1,1])
    box(i*.443,.15,j*.443,.123,2.135,.123,red)
  for(let i=0;i<4;i++){
    const c=Math.cos(i*TAU/4),k=Math.sin(i*TAU/4)
    const pane=(u,h,d)=>p(u*c-d*k,h,u*k+d*c)
    const rail=(u,h,d,w,l,t,col)=>trim.box(pane(u,h,d),w,l,t,a+i*TAU/4,col)
    const face=(batch,h,t,d,tint,v=0)=>batch.quad(pane(-.392,h,d),pane(.392,h,d),pane(.392,h+t,d),pane(-.392,h+t,d),tint,.244,batch===sign?.051:.102,.753,v)
    face(window,.347,1.685,.471,color(0x51738b))
    rail(0,.16,.469,.823,.207,.053,red)
    for(const j of [-1,1])rail(j*.206,.334,.486,.024,1.705,.035,red)
    for(let j=0;j<=8;j++)rail(0,.34+j*.207,.486,.823,.031,.036,red)
    rail(0,2.006,.467,.847,.26,.076,red)
    face(sign,2.045,.168,.507,cream,.1745)
    if(i===3)rail(.321,.96,.534,.037,.204,.066,brass)
  }
  box(0,2.26,0,1.066,.069,1.066,dark)
  for(let j=0;j<8;j++){
    const w=1.04*Math.sqrt(1-(j/8)**2)
    box(0,2.329+j*.023,0,w,.025,w,red)
  }
}

// A narrow price board at the exit from the garage.
export function garageSign({trim,sign},s,offset){
  const [x,y,z]=point(s,offset),a=heading(s)
  const p=(u,h,v=0)=>[x+u*Math.cos(a)-v*Math.sin(a),y+h,z+u*Math.sin(a)+v*Math.cos(a)]
  const orange=color(0xc94421)
  trim.box(p(0,-.4),1.17,4.44,.37,a,orange)
  trim.box(p(0,3.19),1.51,1.06,.46,a,cream)
  const face=(u,h)=>p(u,h,.24)
  sign.quad(face(-.66,3.32),face(.66,3.32),face(.66,4.12),face(-.66,4.12),cream,.199,.119,.002,.003)
  sign.quad(face(-.51,1.06),face(.51,1.06),face(.51,3.09),face(-.51,3.09),cream,.165,.123,.216,.001)
}

// The paired bay fronts on Station Road have different plot depths,
// but share a cornice and a continuous slate roof above the dormers.
export function stationRoadCorner({trim,lime,window,roof},site,a,length,depth){
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const l=length*.5,w=depth*.5
  const p=(t,h,d=0)=>[x+t*sn+c*(w+d),y+h,z-t*c+sn*(w+d)]
  const box=(t,h,d,b,v,r,col,foot=col)=>trim.box(p(t,h,d),r,v,b,a,col,foot)
  const start=lime.vertices.length
  const render=color(0xe6e3bd).multiplyScalar(1.51),stone=color(0xfffaee).multiplyScalar(1.36)
  const white=color(0xf4f3e9),slate=color(0x827c80),glass=color(0x65777d)
  const eave=6.54,ridge=9.11
  lime.box(p(0,site.bottom,-w),depth,eave-site.bottom,length+.24,a,render,limestone)
  for(const h of [.3,3.19,6.13,6.37])box(0,h,0,length+.29,.146,.38,stone,limestone)
  for(const d of [.24,-depth-.23]){
    roof.quad(p(-l-.23,eave,d),p(l+.23,eave,d),p(l+.23,ridge,-3.92),p(-l-.23,ridge,-3.92),slate,length*.44,2.3)
    trim.line(p(-l-.21,eave,d),p(l+.21,eave,d),.077,lead)
  }
  roof.ridges.push(new Float32Array([...p(-l,ridge,-3.92),...p(l,ridge,-3.92)]))
  for(const t of [-l-.12,l+.12]){
    const peak=p(t,ridge,-3.92)
    lime.quad(p(t,eave,-depth),p(t,eave),peak,peak,render,depth/2,1.28)
  }
  const stack=l-.53
  lime.box(p(stack,7.64,-3.92),1.36,2.39,.87,a,render)
  box(stack,9.89,-3.92,1.076,.21,1.54,lead)
  for(const d of [-4.29,-3.56])trim.line(p(stack,10.03,d),p(stack,10.47,d),.137,iron,.112,10)
  function sash(t,h,d,b,v,angle=0){
    const cs=Math.cos(angle),ss=Math.sin(angle)
    const pt=(u,k,r)=>p(t+cs*u-ss*r,h+k,d+ss*u+cs*r)
    const rail=(u,k,length,height,r)=>trim.box(pt(u,k,r),.082,height,length,a+angle,white)
    trim.box(pt(0,0,.024),.08,v,b,a+angle,iron)
    for(const side of [-1,1]){
      for(let i=0;i<5;i++){
        const u=side*b*(.451-i*.032)
        const shade=.298+.117*Math.cos(i*2.89+t*7)
        trim.box(pt(u,0,.071),.012,v,b*.033,a+angle,white.clone().multiplyScalar(shade))
      }
    }
    window.quad(pt(-b/2,0,.091),pt(b/2,0,.091),pt(b/2,v,.091),pt(-b/2,v,.091),glass)
    for(const u of [-b/2,b/2])rail(u,0,.083,v,.107)
    if(b>1.26)rail(0,0,.056,v,.114)
    for(const k of [0,v*.59,v])rail(0,k,b+.117,.072,.125)
    trim.box(pt(0,-.102,.124),.27,.122,b+.239,a+angle,stone,limestone)
  }
  const bay=l*.414,door=-l*.479
  // Canted windows turn back into the render on either side.
  for(const [t,d,b,angle] of [[bay,1.01,1.84,0],[bay-1.269,.505,1.229,.966],[bay+1.269,.505,1.229,-.966]]){
    lime.box(p(t,-.58,d),.126,6.964,b+.079,a+angle,render,limestone)
    for(const h of [.32,3.12,3.31,6.07,6.28])trim.box(p(t,h,d),.349,.162,b+.168,a+angle,stone,limestone)
    for(const h of [.706,3.808])sash(t,h,d+.065,b-.351,1.961,angle)
  }
  lime.quad(p(bay-1.62,6.39),p(bay+1.62,6.39),p(bay+.94,6.39,1.04),p(bay-.94,6.39,1.04),stone)
  for(const t of [door,bay]){
    const twin=t===bay,d=twin?.39:.093,r=twin?1.358:.806
    lime.box(p(t,6.46,d-1.18),2.36,1.704,r*2,a,render)
    const peak=p(t,8.736,d)
    lime.quad(p(t-r,8.16,d),p(t+r,8.16,d),peak,peak,stone,r,.29)
    for(const side of [-1,1]){
      const edge=t+side*(r+.09)
      roof.quad(p(edge,8.14,d+.129),p(edge,8.14,-2.58),p(t,8.76,-2.58),p(t,8.76,d+.129),slate,1.31,.71)
      trim.line(p(edge,8.12,d+.137),p(t,8.742,d+.137),.089,stone)
    }
    for(const off of twin?[-.551,.551]:[0])sash(t+off,6.683,d,.752,1.127)
  }
  sash(door,3.829,0,1.186,1.77)
  box(door,.032,.042,1.863,2.502,.121,lead)
  box(door,.092,.117,1.176,2.289,.117,color(0x324844))
  box(door,.998,.187,.411,.062,.044,brass)
  for(const i of [-1,1]){
    box(door+i*.867,.046,.228,.218,2.26,.513,stone)
    box(door+i*.867,2.24,.228,.383,.149,.652,stone,limestone)
  }
  const arch=u=>p(door+1.027*Math.cos(u),2.382+.479*Math.sin(u),.417)
  for(let i=0;i<12;i++)trim.line(arch(i*Math.PI/12),arch((i+1)*Math.PI/12),.14,stone)
  trim.line(p(l-.069,.092,.116),p(l-.069,eave,.116),.059,lead)
  lime.heights??=[]
  for(let i=start+1;i<lime.vertices.length;i+=3)lime.heights.push(lime.vertices[i]-y)
}

// The two-storey gable overlooks the spectator shelter. The oriel and
// main entrance turn the corner onto Claddagh Road.
export function gingerHall({trim,lime,window,roof,sign},site,a,s,length,depth){
  const [x,y,z]=site.centre,sn=Math.sin(a),c=Math.cos(a)
  const p=(t,h,d)=>[x+sn*t+c*(d-depth/2),y+h,z-c*t+sn*(d-depth/2)]
  const plaster=color(0xf0f5f9).multiplyScalar(2.39),shade=color(0xc4c8cb).multiplyScalar(1.23)
  const dark=color(0x20202a),slate=color(0x605e60),glass=color(0x526476)
  const box=(t,h,d,l,b,w,tint)=>trim.box(p(t,h,d),w,b,l,a,tint)
  if(s===32622.7){
    const half=length/2
    for(const side of [-1,1]){
      const u=side*half
      roof.quad(p(u,2.62,0),p(u,2.62,depth),p(0,3.68,depth),p(0,3.68,0),dark,4,2)
      trim.quad(p(0,3.68,0),p(u,2.62,0),p(0,2.62,0),p(0,3.68,0),dark)
      box(u,2.36,depth/2,.14,.29,depth,dark)
      for(let j=0;j<=6;j++){
        const d=depth*j/6
        box(u,-1.08,d,.077,3.73,.079,lead)
        trim.line(p(u,2.63,d),p(0,3.68,d),.031,lead)
      }
    }
    return
  }
  const start=lime.vertices.length
  const eave=6.53,peak=8.86
  const wing=(u,v,d,w,h)=>{
    lime.box(p((u+v)/2,site.bottom,d+w/2),w,h-site.bottom,v-u,a,plaster,shade)
  }
  wing(-7.36,7.81,.16,9.27,eave)
  wing(-7.79,6.94,9.36,8.64,3.06)
  wing(6.93,8.98,6.61,6.32,3.12)
  box(7.95,3.12,9.77,2.24,.15,6.58,slate)
  const gable=(u,d,w,h,r)=>{
    const apex=p(u,h+r,d+w/2)
    lime.quad(p(u,h,d),p(u,h,d+w),apex,apex,plaster,w,r)
    for(const edge of [d-.12,d+w+.12])trim.line(p(u-.047,h-.09,edge),apex,.091,dark)
  }
  gable(-7.36,.16,9.27,eave,peak-eave)
  gable(-7.79,9.36,8.64,3.06,1.32)
  gable(6.94,9.36,8.64,3.06,1.32)
  for(const d of [9.29,18.13])roof.quad(p(-7.92,3.02,d),p(7.07,3.02,d),p(7.07,4.38,13.68),p(-7.92,4.38,13.68),slate,5,2)
  const ridge=p(3.54,peak,4.79)
  for(const d of [-.03,9.6]){
    roof.quad(p(-7.51,eave-.074,d),p(8,eave-.074,d),ridge,p(-7.51,peak,4.79),slate,5.19,1.81)
    trim.line(p(-7.47,eave-.084,d),p(7.9,eave-.084,d),.099,dark)
  }
  roof.quad(p(8,eave-.074,-.03),p(8,eave-.074,9.6),ridge,ridge,slate,3.23,1.81)
  roof.ridges.push(new Float32Array([...p(-7.51,peak,4.79),...ridge]))
  for(const [u,d,h] of [[7.66,3.43,9.19],[-1.26,4.63,9.77]]){
    box(u,5.56,d,.93,h-5.56,1.34,plaster)
    box(u,h,d,1.04,.143,1.47,lead)
    for(const i of [-1,0,1])trim.line(p(u,h+.09,d+i*.41),p(u,h+.53,d+i*.41),.144,slate)
  }
  // Each face has its own sash orientation and continuous black string courses.
  function face(t,d,u,v,upper,lower,label=-1){
    const span=Math.hypot(u-t,v-d),r=(u-t)/span,q=(v-d)/span
    const at=(l,h,f=0)=>p(t+l*r+q*f,h,d+l*q-r*f)
    const band=(l,h,f,w,b,breadth,tint)=>trim.box(at(l,h,f),breadth,b,w,a+Math.atan2(q,r),tint)
    if(label>=0&&label<3){
      lime.quad(at(0,site.bottom),at(span,site.bottom),at(span,eave),at(0,eave),plaster,span*.47,3.41,0,0,shade)
      roof.quad(at(-.06,eave,.156),at(span+.06,eave,.156),ridge,ridge,slate,1.7,2.26)
      trim.line(at(0,eave,.142),ridge,.059,lead)
    }
    if(label!==-2){
      for(const [h,b] of [[.31,.154],[2.48,.097],[3.64,.141],[6.34,.128]])
        band(span/2,h,.034,span+.059,b,.191,dark)
      if(label>=0){
        const long=label===3,w=long?6.66:span-.23,m=long?span/2+.34:span/2
        sign.quad(at(m+w/2,3.014,.046),at(m-w/2,3.014,.046),at(m-w/2,3.62,.046),at(m+w/2,3.62,.046),
          cream,(long?490:157)/2048,(long?77:64)/2048,(long?2059:2066+161*label)/2048,(long?1321:1257)/2048)
      }
    }
    for(const first of [false,true])for(const l of first?upper:lower){
      const door=!first&&label===1
      const w=door?.67:label===-2?.36:.493
      const bottom=first?4.02:door?.44:.94,top=first?6.016:2.77
      const frame=first?plaster:dark
      band(l,bottom,.107,w*2+.13,top-bottom,.099,dark)
      if(!door){
        window.quad(at(l-w,bottom,.168),at(l+w,bottom,.168),at(l+w,top,.168),at(l-w,top,.168),glass)
        band(l,first?5.041:2.153,.187,w*2,.058,.038,plaster)
        band(l,bottom-.073,.112,w*2+.24,.105,.33,dark)
      }else for(let i=0;i<3;i++)band(l,.139*i,.42-.086*i,1.89,.15,.94-.172*i,plaster)
      for(const side of [-1,1])band(l+side*w,bottom,.177,.087,top-bottom,.076,frame)
      if(first)band(l,top,.169,w*2+.23,.121,.144,frame)
      else{
        const arch=j=>at(l+(w+.02)*(j/4-1),2.758+.213*(1-(j/4-1)**2),.17)
        for(let i=0;i<8;i++){
          trim.quad(at(l+w*(i/4-1),2.73,.145),at(l+w*((i+1)/4-1),2.73,.145),arch(i+1),arch(i),dark)
          trim.line(arch(i),arch(i+1),.086,dark)
        }
      }
    }
  }
  face(-7.36,9.43,-7.36,.16,[4.36,5.51],[],-2)
  face(-7.36,.16,2,.16,[1.24,3.63,6.31],[1.24,3.63,6.31])
  wing(2,7.81,-1.19,1.36,eave)
  face(2,-1.19,4.28,-2.43,[1.3],[1.3],2)
  face(4.28,-2.43,6.18,-2.62,[.956],[.956],1)
  face(6.18,-2.62,8.27,-1.29,[],[1.26],0)
  face(8.27,-1.29,7.81,6.61,[2.52,3.97,6.28],[1.97,3.56,5.61,6.89],3)
  for(const t of [-7.21,1.84])trim.line(p(t,-.16,.036),p(t,eave,.036),.071,dark)
  box(-7.68,2.27,5.39,1.18,.22,8.42,dark)
  lime.heights??=[]
  for(let j=start+1;j<lime.vertices.length;j+=3)lime.heights.push(lime.vertices[j]-y)
  for(let j=start/3*2;j<lime.uv.length;j++)lime.uv[j]*=.31
}

// A pair of canted bays flank the entrance. Continue the dark bands
// around all three faces and set the sash frames behind their surrounds.
export function sulbyGlenHotel({trim,parget,roof,window,sign},site,a,length,depth){
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const l=length*.5,w=depth*.5,eave=9.43,peak=12.38
  const plaster=color(0xffebbf).multiplyScalar(1.58),stone=color(0xc6b99d)
  const wood=color(0x403334),dark=color(0x1d191c),slate=color(0x707279)
  const p=(t,h,d=0)=>[x+t*sn+c*(d+w),y+h,z-t*c+sn*(d+w)]
  const box=(t,h,d,span,b,r,tint,base=tint)=>trim.box(p(t,h,d),r,b,span,a,tint,base)
  parget.box(p(0,site.bottom,-w),depth,eave-site.bottom,length,a,plaster,stone)
  for(const side of [-1,1]){
    const edge=side*l,d=side*(w+.17)-w
    parget.quad(p(edge,eave),p(edge,eave,-depth),p(edge,peak,-w),p(edge,peak,-w),plaster,depth,peak-eave)
    roof.quad(p(-l-.13,eave-.12,d),p(l+.13,eave-.12,d),p(l+.13,peak,-w),p(-l-.13,peak,-w),slate,l*.68,w*.38)
    trim.line(p(-l,eave-.14,d),p(l,eave-.14,d),.091,wood)
    trim.line(p(edge,eave,d),p(edge,peak,-w),.099,stone)
    box(side*(l-.42),peak-.93,-w,.79,1.97,1.64,plaster)
    box(side*(l-.42),peak+1.02,-w,.96,.18,1.86,lead)
    trim.line(p(side*(l-.16),-.1,.08),p(side*(l-.16),eave-.11,.08),.06,wood)
  }
  roof.ridges.push(new Float32Array([...p(-l,peak,-w),...p(l,peak,-w)]))
  const floor=[.93,4.19,7.31]
  const bands=[[.04,.29],[.81,.103],[3.48,.121],[3.98,.093],[6.44,.13],[7.09,.084],[9.22,.12]]
  for(const [h,b] of bands)box(0,h,0,length,b,.22,wood,dark)
  for(let t=-l+.16;t<l;t+=.39)box(t,9.03,.12,.066,.229,.194,wood)
  for(let t=-l+1;t<l;t+=1.93)box(t,6.69,.052,1.34,.286,.086,wood)
  function sash(t,f,d,theta,b){
    const h=floor[f],rise=f===0?2.16:f===1?1.96:1.62
    const face=(u,v,r)=>p(t+u*Math.cos(theta)-r*Math.sin(theta),h+v,d+u*Math.sin(theta)+r*Math.cos(theta))
    const bevel=(u,v,r,span,height,depth,tint)=>trim.box(face(u,v,r),depth,height,span,a+theta,tint)
    bevel(0,0,.016,b,rise,.048,dark)
    for(const side of [-1,1]){
      bevel(side*(b*.5+.067),-.052,.064,.152,rise+.148,.125,plaster)
      bevel(side*(b*.5+.147),.02,.079,.057,rise+.17,.158,wood)
      bevel(side*(b*.5-.02),.03,.071,.057,rise,.046,wood)
      bevel(side*b*.342,.04,.052,b*.236,rise-.052,.014,stone)
    }
    const glass=color(f?0x84929e:0x485459)
    window.quad(face(-b/2,0,.069),face(b/2,0,.069),face(b/2,rise,.069),face(-b/2,rise,.069),glass)
    bevel(0,rise*.56,.089,b,.072,.074,wood)
    bevel(0,-.06,.09,b+.35,.093,.24,wood)
    bevel(0,rise,.104,b+.34,.164,.157,plaster)
    bevel(0,rise+.152,.091,b+.39,.065,.19,wood)
    for(const i of [-1,0,1])bevel(i*b*.394,rise+.055,.196,.049,.044,.027,dark)
  }
  for(const t of [-8.99,-6.71,-4.37,-2.06,5.11]){
    for(let f=0;f<3;f++)if(f||t!==-6.71&&t!==5.11)sash(t,f,0,0,1.18)
  }
  const entrance=5.11
  for(const t of [entrance-3.27,entrance+3.27]){
    const edge=[[-1.76,-.02],[-.85,1.05],[.85,1.05],[1.76,-.02]]
    for(let j=0;j<3;j++){
      const [u,d]=edge[j],[v,e]=edge[j+1]
      const r=(u+v)*.5,q=(d+e)*.5,angle=Math.atan2(e-d,v-u)
      parget.quad(p(t+u,-.18,d),p(t+v,-.18,e),p(t+v,eave,e),p(t+u,eave,d),plaster,1.56,5.21,0,0,stone)
      for(const [h,b] of bands)trim.box(p(t+r,h,q),.21,b,Math.hypot(v-u,e-d)+.092,a+angle,wood,dark)
      for(let f=0;f<3;f++)sash(t+r,f,q,angle,j===1?1.07:.74)
      trim.box(p(t+r,6.68,q),.164,.264,.986,a+angle,wood)
      const tip=p(t,10.64,.34)
      roof.quad(p(t+u,eave,d+.18),p(t+v,eave,e+.18),tip,tip,slate,1,.8)
      trim.line(p(t+u,eave,d+.18),tip,.061,lead)
    }
    trim.line(p(t,10.64,.34),p(t,10.64,-2.34),.068,lead)
    for(const side of [-1,1]){
      const q=side*1.83
      roof.quad(p(t+q,eave,.17),p(t+q,eave,-2.44),p(t,10.64,-2.44),p(t,10.64,.34),slate,1.2,1.06)
    }
  }
  for(const t of [-6.71,entrance]){
    const main=t===entrance,d=main?1.59:1.19
    box(t,.04,.082,1.79,2.96,.176,wood)
    for(const side of [-1,1]){
      box(t+side*.397,.13,.168,.741,2.59,.062,dark)
      box(t+side*.397,1.02,.2,.57,1.47,.024,color(0x465559))
      box(t+side*.11,1.04,.245,.034,.27,.052,brass)
      const s=t+side*1.45
      trim.line(p(s,.12,d-.17),p(s,2.99,d-.17),main?.072:.163,main?iron:plaster,.092,10)
      for(const h of [.06,2.88])box(s,h,d-.17,.407,.168,.391,wood)
    }
    box(t,.051,.36,2.69,.128,.96,lead)
    box(t,3.001,d*.5,3.84,.583,d,main?plaster:stone,stone)
    for(const h of [2.97,3.55])box(t,h,d*.5,4.04,.097,d+.16,main?stone:wood)
    for(let i=-8;i<=8;i++)trim.line(p(t+i*.21,3.61,d),p(t+i*.21,4.18,d),.045,main?plaster:iron)
    box(t,4.17,d,3.71,.083,.152,wood)
    if(main){
      const face=(i,h)=>p(t+1.83*i,h,d+.014)
      sign.quad(face(-1,3.09),face(1,3.09),face(1,3.51),face(-1,3.51),cream,456/2048,46/2048,1564/2048,470/2048)
    }
  }
}

// The short, twin-chimney elevation of The Raven faces the bridge.
// Its public entrance is around the corner on the long north wall.
export function raven({trim,lime:plaster,window,sign,pads,roof},site,a,length,depth){
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const l=length*.5,w=depth*.5,eave=5.72,peak=7.63
  const p=(t,h,d)=>[x+t*sn+c*d,y+h,z-t*c+sn*d]
  const box=(t,h,d,span,b,r,tint,base=tint)=>trim.box(p(t,h,d),r,b,span,a,tint,base)
  const lime=color(0xfff6e2).multiplyScalar(1.69),slate=color(0x716d6d)
  const paint=color(0xfaffff),blue=color(0x193453),tile=color(0x972e25)
  const glass=color(0x7992a2)
  const start=plaster.vertices.length
  plaster.box(p(0,site.bottom,0),depth,eave-site.bottom,length,a,lime,lime.clone().multiplyScalar(.85))
  box(0,5.52,0,length+.17,.234,depth+.19,lime)
  box(0,-.18,0,length+.12,.297,depth+.093,lead)
  for(const i of [-1,1]){
    const d=i*(w+.15),edge=i*(l+.16)
    roof.quad(p(-l-.16,eave,d),p(l+.16,eave,d),p(l-2.02,peak,0),p(2.02-l,peak,0),slate,l,w*.61)
    roof.quad(p(edge,eave,-w-.15),p(edge,eave,w+.15),p(i*(l-2.02),peak,0),p(i*(l-2.02),peak,0),slate,w,w*.61)
    trim.line(p(-l,eave,d),p(l,eave,d),.07,lead)
    box(edge-.16*i,.01,-w-.12,.092,eave,.091,lead)
  }
  roof.ridges.push(new Float32Array([...p(2.02-l,peak,0),...p(l-2.02,peak,0)]))
  for(const d of [-2.34,2.02]){
    plaster.box(p(.743-l,5.44,d),1.51,2.68,1.49,a,lime)
    box(.74-l,8.11,d,1.63,.123,1.68,slate)
    for(const k of [-1,1]){
      const u=d+.337*k
      trim.line(p(.76-l,8.13,u),p(.76-l,8.64,u),.155,k>0?tile:cream,.12,10)
      trim.line(p(.76-l,8.61,u),p(.76-l,8.69,u),.159,iron,.161,10)
    }
  }
  plaster.heights??=[]
  for(let i=start+1;i<plaster.vertices.length;i+=3)plaster.heights.push(plaster.vertices[i]-y)
  const face=(u,h,out=0)=>p(-l-out,h,u)
  function sash(u,h,front=false){
    const pt=(k,v,d)=>front?p(u+k,h+v,-w-d):face(u+k,h+v,d)
    const beam=(k,v,b,r,d)=>trim.box(pt(k,v,d),front?.093:b,r,front?b:.093,a,paint)
    trim.box(pt(0,0,.021),front?.052:1.064,1.44,front?1.064:.052,a,iron)
    window.quad(pt(-.51,0,.058),pt(.51,0,.058),pt(.51,1.42,.058),pt(-.51,1.42,.058),glass)
    for(const k of [-.508,0,.508])beam(k,0,.078,1.421,.104)
    for(const v of [0,.812,1.386])beam(0,v,1.1,.063,.104)
    beam(0,-.08,1.284,.129,.141)
  }
  for(const d of [.041,1.93])sash(d,2.963)
  for(const t of [-5.41,-2.93,0,2.97,5.54]){
    sash(t,3.279,true)
    if(t)sash(t,1.041,true)
  }
  box(0,.03,-w-.049,1.58,2.6,.121,paint)
  box(0,.08,-w-.127,1.351,2.416,.052,blue)
  box(0,2.57,-w-.321,2.16,.189,.784,lead)
  for(const t of [-.31,.31])box(t,1.18,-w-.16,.481,1.061,.077,glass)
  trim.line(face(.99,.19,.064),face(.99,eave,.064),.042,lead)
  box(-l-.067,.268,3.04,.139,1.08,1.43,tile)
  box(-l-.094,3.011,3.691,.178,1.346,1.562,iron)
  sign.quad(face(2.946,3.057,.196),face(4.414,3.057,.196),face(4.414,4.308,.196),face(2.946,4.308,.196),
    cream,87/2048,76/2048,945/2048,5/2048)
  for(const d of [-4.176,-2.725,-1.274]){
    trim.line(face(d,4.98),face(d,4.98,.371),.03,lead)
    trim.line(face(d,4.98,.37),face(d,4.83,.3),.072,lead,.116)
  }
  sign.quad(face(-4.435,2.82,.044),face(-.512,2.82,.044),face(-.512,4.61,.044),face(-4.435,4.61,.044),
    cream,388/2048,142/2048,1598/2048,7/2048)
  // Two stacked packs wrap the corner, leaving the pavement on Glen Road clear.
  for(const h of [.087,1.171]){
    pads.box(face(-2.98,h,.462),4.63,1.071,.93,a,blue,iron)
    for(const d of [-5.29,-.66]){
      trim.line(face(d,h,.515),face(d,h+1.058,.515),.42,blue,.408,10)
    }
    sign.quad(face(-5.26,h+.069,.939),face(-.72,h+.069,.939),face(-.72,h+.993,.939),face(-5.26,h+.993,.939),
      cream,494/2048,81/2048,1545/2048,258/2048)
  }
}

// Open-fronted shelters inset into the village boundary walls.
export function stoneShelter({trim,lime:plaster,roof},s,x,base=point(s,x)){
  const a=heading(s),[u,y,z]=base,c=Math.cos(a),sn=Math.sin(a)
  const yellow=color(0xffe2a8).multiplyScalar(1.6)
  const side=Math.sign(x)
  const p=(t,h,d)=>[u+side*d*c+t*sn,y+h,z+side*d*sn-t*c]
  const box=(t,h,d,b,r,w,tint)=>trim.box(p(t,h,d),w,r,b,a,tint)
  box(0,-.21,0,3.75,.319,2.23,lead)
  const start=plaster.vertices.length
  plaster.box(p(0,-.12,.95),.25,2.48,3.71,a,yellow,limestone)
  for(const k of [-1,1]){
    plaster.box(p(k*1.73,-.09,0),2.12,2.47,.294,a,yellow,limestone)
    box(k*1.419,.082,-.927,.57,2.19,.28,yellow)
    box(k*1.11,.106,.55,.142,.392,.46,lead)
    const t=k*1.972
    roof.quad(p(t,2.38,-1.24),p(t,2.38,1.207),p(0,2.97,1.207),p(0,2.97,-1.24),lead,1.41,1.62)
    trim.line(p(t,2.37,-1.221),p(0,2.96,-1.221),.071,iron)
  }
  plaster.quad(p(-1.86,2.27,-1.071),p(1.86,2.27,-1.071),p(0,2.951,-1.071),p(0,2.951,-1.071),yellow)
  plaster.heights??=[]
  for(let i=start+1;i<plaster.vertices.length;i+=3)plaster.heights.push(plaster.vertices[i]-y)
  box(0,2.181,-.962,3.68,.221,.204,yellow)
  box(0,.483,.55,3.13,.083,.43,color(0x835737))
  if(x<0)return
  box(-1.406,1.03,-1.104,.445,.86,.089,color(0xaa2424))
  box(-1.406,1.112,-1.153,.357,.643,.024,cream)
  for(let j=0;j<9;j++)box(-1.406,1.2+j*.061,-1.171,.306,.013,.021,lead)
}

// The showroom doors sit behind the display cars on the left of Main Road.
export function carSales({parget,trim,window,sign},site,a,length,depth){
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const p=(t,h,d=0)=>[x+t*sn+c*(depth*.5+d),y+h,z-t*c+sn*(depth*.5+d)]
  const box=(t,b,d,w,h,l,paint)=>trim.box(p(t,b,d),l,h,w,a,paint)
  const yellow=color(0xeed194).multiplyScalar(1.57),slate=color(0x595858)
  parget.box(p(0,site.bottom,-depth*.5),depth,3.97-site.bottom,length,a,yellow,lead)
  box(0,3.96,-depth*.5,length+.1,.145,depth+.11,slate)
  const w=length*.5
  const top=(t,h)=>p(t,h,.08)
  parget.quad(top(-w,3.73),top(w,3.73),top(w-1.04,4.75),top(1.04-w,4.75),yellow,length,.63)
  for(const k of [-1,1]){
    trim.line(top(k*w,3.73),top(k*(w-1.04),4.75),.066,lead)
    box(k*(w-.27),-.31,.08,.54,4.16,.23,yellow)
  }
  trim.line(top(1.04-w,4.75),top(w-1.04,4.75),.061,lead)
  for(const t of [-4.3,0,4.3]){
    box(t,-.31,.021,3.88,3.43,.142,iron)
    const q=(s,h)=>p(t+s,h,.105)
    window.quad(q(-1.88,.08),q(1.88,.08),q(1.88,3.03),q(-1.88,3.03),color(0x62879c))
    for(const d of [-1.86,0,1.86])box(t+d,0,.133,.065,3.05,.069,cream)
    box(t,2.57,.161,3.79,.067,.095,cream)
  }
  box(0,3.38,.153,7.39,1.05,.225,slate)
  const panel=(t,h)=>p(t,h,.274)
  sign.quad(panel(-3.65,3.41),panel(3.65,3.41),panel(3.65,4.4),panel(-3.65,4.4),cream,
    494/2048,85/2048,1545/2048,155/2048)
}

// The canopy follows the skew of the forecourt and projects almost
// to the kerb at the exit. The pump islands sit behind the crash drums.
export function fillingStation({asphalt,trim,sign,parget}){
  const red=color(0xc82a25),white=color(0xfdfcf2),glass=color(0x304555)
  const tar=color(0x99999b)
  const a=heading(4418)
  const p=(s,x,y=0)=>point(s,-x,.075+y)
  const box=(s,x,h,w,y,d,c,base=c)=>trim.box(p(s,x,h),w,y,d,a,c,base)
  for(let s=4399;s<4436;s++){
    const at=(u,x)=>p(u,x,x<5?-.066:0)
    for(const [x,y] of [[3.99,5],[5,16]])asphalt.quad(at(s,x),at(s+1,x),at(s+1,y),at(s,y),tar,.32,(y-x)*.32,s*.32,x*.32)
    if(s%3===0)box(s,4.29,-.037,.137,.012,1.38,white)
  }
  // Low shop and windows beneath the rear edge of the canopy.
  const shop=heading(4416)+.087
  parget.box(p(4416.2,19.2,-.5),10.8,4.06,11.1,shop,white)
  trim.box(p(4416.2,19.2,3.47),11.05,.27,11.39,shop,lead)
  for(let j=-3;j<=3;j++){
    const s=4416.2+j*1.42,x=13.64-j*.125
    trim.box(p(s,x,.24),.177,2.44,1.42,shop,white)
    trim.box(p(s,x-.094,.36),.08,2.23,1.34,shop,glass)
    trim.box(p(s,x-.143,1.97),.072,.054,1.34,shop,lead)
  }
  const u=a+.095
  for(const [h,w,t,c] of [[4.24,8.19,.27,lead],[4.48,8.28,.59,white],[4.94,8.32,.24,red],[5.18,8.34,.052,iron]]){
    trim.box(p(4419.2,9.4,h),w,t,14.69,u,c)
  }
  for(const s of [4414,4421]){
    const x=9.6-(s-4414)*.09
    box(s,x,0,1.51,.172,4.58,limestone,lead)
    box(s,x,.12,.46,4.4,.52,white,limestone)
    for(const d of [-1.16,1.16]){
      const t=s+d
      box(t,x,.13,.72,1.95,1.12,white,lead)
      box(t,x-.363,1.24,.056,.63,.96,iron)
      box(t,x-.397,1.46,.03,.205,.52,glass)
      box(t,x,1.97,.78,.22,1.27,red)
      for(const side of [-1,1]){
        const hose=h=>p(t+.54*side,x-.47-.17*Math.sin(2.2*h),h)
        for(let i=1;i<8;i++)trim.line(hose(i*.24),hose((i+1)*.24),.023,iron)
      }
    }
    for(const d of [-1.36,-.03,1.3]){
      const at=y=>p(s+d,x-1.9,y)
      for(const [h,k,c] of [[0,.18,iron],[.18,.84,white],[.84,1.06,red],[1.06,1.24,white]])
        trim.line(at(h),at(k),.583,c,.583,16)
    }
  }
  for(const x of [6.9,11.8])for(const s of [4413,4417,4421,4425])box(s,x,4.19,.49,.08,.71,white)
  box(4430,5.3,0,1.66,4.79,.39,lead)
  box(4430,5.3,3.93,1.87,1.23,.45,red)
  const [east,base,south]=p(4430,5.3)
  // Mount both panels in the sign's frame. The road turns between
  // the pumps and the exit, enough to bury a corner in the housing.
  const c=Math.cos(a),sn=Math.sin(a)
  const face=(u,h)=>[east+c*u-sn*.24,base+h,south+sn*u+c*.24]
  sign.quad(face(-.8,1.49),face(.8,1.49),face(.8,3.89),face(-.8,3.89),white,.165,.123,.216,.001)
  sign.quad(face(-.88,4),face(.88,4),face(.88,5.11),face(-.88,5.11),white,.199,.119,.002,.003)
}

// The circular salt store sits behind the high bank at the turn into the quarry.
export function saltBarn({parget,trim,roof},[x,y,z],a,radius){
  const p=(t,h,d)=>[x+Math.cos(a)*d+Math.sin(a)*t,y+h,z+Math.sin(a)*d-Math.cos(a)*t]
  const ring=(i,h,r)=>p(-Math.cos(TAU*i/32)*r,h,Math.sin(TAU*i/32)*r)
  const eave=2.86,slate=color(0x695e54),base=color(0x8d8982)
  const arch=(i,j)=>{
    const angle=j*Math.PI/18
    return ring(i,eave+8.7*Math.sin(angle),(radius+.18)*Math.cos(angle))
  }
  for(let i=-16;i<16;i++){
    const entry=i===-1||i===0
    if(!entry){
      const wall=(k,h)=>ring(k,h,radius)
      parget.quad(wall(i,-2),wall(i+1,-2),wall(i+1,eave),wall(i,eave),base,2.8,4.86,0,0,lead)
      trim.line(wall(i,eave-.14),wall(i+1,eave-.14),.16,lead)
    }
    for(let j=entry?2:0;j<9;j++){
      const l=arch(i,j),r=arch(i+1,j),u=arch(i,j+1)
      const tone=slate.clone().multiplyScalar(.86+.18*Math.cos(i*1.61+j*.72))
      roof.quad(l,r,arch(i+1,j+1),u,tone,1.1*Math.cos(j*Math.PI/18),.79)
      if(i%2===0)trim.line(l,u,.042,lead)
    }
  }
  // The loader enters on the uphill drive, under a short projecting hood.
  for(const k of [-1,1]){
    parget.box(p(-radius,.01,k*2.69),.24,5.94,2.68,a,base,lead)
    trim.line(p(-radius-1.36,0,k*2.69),p(-radius-1.36,5.94,k*2.69),.105,lead)
  }
  trim.box(p(-radius,5.9,0),5.81,.24,3.25,a,slate)
  trim.box(p(-radius+1.1,0,0),5.42,5.94,.17,a,iron)
}

// The workshop has open bays facing the road. A row of low cabins
// stands farther along the same raised strip of grass.
export function depotBuildings({trim,parget,window},site,a,length,depth,open){
  const [x,y,z]=site.centre,c=Math.cos(a),sn=Math.sin(a)
  const at=(t,h,d)=>[x+c*d+sn*t,y+h,z+sn*d-c*t]
  const wall=color(0xd2d6d4),shadow=color(0x343632)
  const l=length/2,w=depth/2,h=open?4.21:2.78
  parget.box(at(0,-1.14,0),depth,1.23,length,a,lead)
  trim.box(at(0,h,0),depth+.52,.18,length+.54,a,wall,lead)
  if(open){
    parget.box(at(0,.08,w-.11),.22,h,length,a,shadow,iron)
    for(const t of [-l,l])parget.box(at(t,.08,0),depth,h,.21,a,lead,iron)
    for(let j=0;j<=6;j++){
      const t=length*j/6-l
      trim.box(at(t,.03,-w),.19,h,.18,a,cream,limestone)
      trim.line(at(t,h-1,-w),at(t,h,-w+1.42),.069,lead)
      if(j===6)continue
      const u=t+length/12
      if(j===2||j===5){
        for(let k=0;k<4;k++)trim.box(at(u,.09+k*.34,-.83),1.87,.29,2.43,a,limestone,iron)
      }else{
        trim.box(at(u,.16,-1.16),2.91,.99,2.53,a,j%2?color(0xad7d24):lead,iron)
        trim.box(at(u,1.15,-1.15),2.79,.143,2.6,a,lead)
      }
    }
  }else{
    trim.box(at(0,.08,0),depth,h,length,a,cream,wall)
    for(let i=0;i<=4;i++)trim.box(at(length*i/4-l,0,-w),.14,h,.09,a,lead)
    for(const t of [-l,l]){
      const end=t+Math.sign(t)*.052
      for(const d of [-w,0,w])trim.box(at(end,0,d),.09,h,.12,a,limestone)
      trim.box(at(end,2.36,0),depth,.11,.12,a,limestone)
    }
    for(const t of [-5.46,-1.74,1.74,5.46]){
      const door=t===-1.74,y=door?.14:.92
      trim.box(at(t,y,-w),.05,2.19-y,1.64,a,cream)
      trim.box(at(t,y+.08,-w-.05),.06,2.01-y,1.46,a,door?lead:color(0x22292d))
      window.quad(at(t+.73,y+.08,-w-.09),at(t-.73,y+.08,-w-.09),
        at(t-.73,2.09,-w-.09),at(t+.73,2.09,-w-.09),color(0x465b65))
      trim.box(at(t,y,-w-.096),.068,2.19-y,.062,a,cream)
    }
  }
}
