import {color} from './geometry.js'
import {heading,point,width,roadBoards,windyCountdown} from './track.js'
import {bankPoint} from './terrain.js'

// Spare area at the right edge of the high street sign sheet, in pixels.
const plates={
  cottage:[2462,225,76,200],
  lights:[2276,1028,128,120],hazard:[2418,1028,128,120],
  oneWay:[2276,1164,128,138],mile34:[2426,1164,110,126],
  bend:[2058,1378,154,144],double:[2224,1378,154,144],skid:[2390,1378,154,144],
  junction:[2058,1534,154,144],wind:[2224,1534,154,144],control:[2390,1534,154,144],motorcycle:[2404,1836,110,110],
  douglas:[2058,1690,320,134],chevron:[2390,1690,154,80],
  brandywell:[2058,1836,76,200],windy:[2146,1836,76,200],
  speed:[2234,1836,154,60],distance:[2234,1908,154,60],turning:[2234,1980,154,60],
  mile:[2390,1780,154,46],fifty:[2406,1954,87,87]
}

export function paintRoadSigns(ctx){
  const white='#fffef5',black='#181919',amber='#ffb823'
  for(const [name,[x,y,w,h]] of Object.entries(plates)){
    ctx.save()
    ctx.translate(x,y)
    const rect=(ink,l=0,t=0,a=w,b=h)=>{
      ctx.fillStyle=ink
      ctx.fillRect(l,t,a,b)
    }
    const text=(label,x,y,size,ink=white,span=w-14,weight='bold')=>{
      ctx.fillStyle=ink
      ctx.font=weight+' '+size+'px Arial'
      ctx.fillText(label,x,y,span)
    }
    if(name==='fifty'){
      rect('#dc8b43')
      for(const [radius,ink] of [[38,'#c01d18'],[31,white]]){
        ctx.fillStyle=ink
        ctx.beginPath()
        ctx.arc(43.5,43.5,radius,0,2*Math.PI)
        ctx.fill()
      }
      text('50',43.5,44,39,black,54)
    }else if(name==='douglas'){
      rect('#165842')
      ctx.strokeStyle=white
      ctx.lineWidth=4
      ctx.strokeRect(7,7,306,120)
      rect(white,8,64,303,4)
      text('↑',35,32,50)
      text('Douglas',130,40,38)
      text('A18',262,40,38,amber)
      rect(white,16,74,245,45)
      text('Kirk Michael  B10',138,98,33,black,232)
      text('→',284,94,42)
    }else if(name==='chevron'){
      rect(black)
      for(const u of [0,77]){
        ctx.save()
        ctx.translate(u,0)
        ctx.fillStyle=white
        ctx.fill(new Path2D('M4 0H43L75 40 43 80H4L36 40Z'))
        ctx.restore()
      }
    }else if(name==='mile34'){
      rect('#ff631b')
      text('34',55,68,93,black,101)
    }else if(name==='oneWay'){
      rect(amber)
      ctx.fillStyle='#1f579d'
      ctx.beginPath()
      ctx.arc(64,52,47,0,2*Math.PI)
      ctx.fill()
      ctx.fillStyle=white
      ctx.fill(new Path2D('M28 43H68L52 25H76L103 52 76 79H52L68 61H28Z'))
      rect(black,8,102,112,32)
      rect(white,11,105,106,26)
      text('One way',64,119,23,black,99)
    }else if(name==='mile'){
      rect(white)
      text('For 1 mile',77,24,31,black,136)
    }else if(name==='speed'||name==='distance'||name==='turning'){
      rect(amber)
      rect(black,6,0,142,54)
      rect(white,9,3,136,48)
      if(name==='distance')text('200 yds',77,29,32,black,126)
      else if(name==='turning'){
        text('Turning',77,16,22,black)
        text('traffic',77,39,22,black)
      }
      else{
        text('Max',43,18,19,black)
        text('speed',43,36,19,black)
        text('40',106,30,46,black)
      }
    }else if(name==='motorcycle'){
      rect(white)
      ctx.fillStyle=black
      for(const x of [25,84]){
        ctx.beginPath()
        ctx.arc(x,64,15,0,2*Math.PI)
        ctx.fill()
      }
      ctx.fill(new Path2D('M9 25L45 36 55 29H69L55 12 81 23 94 40 80 45 69 68H40Z'))
      ctx.lineWidth=5
      ctx.strokeStyle=black
      ctx.stroke(new Path2D('M25 64L47 54M72 37L84 64'))
      for(let j=0;j<8;j++)rect(j%2?black:amber,j*14,95,14,15)
    }else if(name==='control'){
      rect('#bb251f')
      ctx.strokeStyle=white
      ctx.lineWidth=4
      ctx.strokeRect(7,7,140,130)
      for(const [j,line] of ['TRAFFIC','CONTROL','AHEAD'].entries())text(line,77,38+j*36,35,white,124)
    }else if(name==='brandywell'||name==='windy'||name==='cottage'){
      rect('#de5a31')
      rect('#1c2a3c',0,0,w,45)
      rect(white,0,45,w,16)
      text('TT',37,25,38,white,57,'italic 900')
      const label=name==='cottage'?'KATE’S COTTAGE':name==='brandywell'?'BRANDYWELL':'WINDY CORNER'
      text(label,38,54,12,black,73)
      ctx.lineWidth=10
      ctx.strokeStyle=white
      const turn=name==='cottage'?'M53 186Q56 115 9 82':'M24 186Q20 96 76 89'
      ctx.stroke(new Path2D(name==='brandywell'?'M24 186C22 138 96 129 10 76':turn))
      for(let j=0;j<16;j++)rect((j^(j>>3))&1?white:black,j%8*9.5,184+(j>>3)*8,9.5,8)
    }else{
      rect(amber)
      ctx.scale(w/154,h/144)
      ctx.lineJoin='round'
      ctx.lineWidth=12
      ctx.strokeStyle='#ba201b'
      ctx.fillStyle=white
      const triangle=new Path2D('M77 10L145 131H9Z')
      ctx.fill(triangle)
      ctx.stroke(triangle)
      ctx.lineWidth=14
      ctx.strokeStyle=ctx.fillStyle=black
      if(name==='hazard')text('!',77,91,77,black)
      if(name==='lights'){
        rect(black,63,54,28,67)
        for(const [i,ink] of ['#ed2720','#fab317','#25a960'].entries()){
          ctx.fillStyle=ink
          ctx.beginPath()
          ctx.arc(77,66+i*21,8,0,2*Math.PI)
          ctx.fill()
        }
      }
      if(name==='junction')ctx.stroke(new Path2D('M77 118V51M77 92H53'))
      if(name==='bend')ctx.stroke(new Path2D('M62 119V99Q62 81 92 71'))
      if(name==='double')ctx.stroke(new Path2D('M56 119V111C56 97 101 106 90 89L70 62'))
      if(name==='skid'){
        ctx.fill(new Path2D('M55 87L59 73H64L69 61H86L91 73H96L100 87H95V93H87V87H68V93H60V87Z'))
        rect(white,71,65,13,7)
        ctx.lineWidth=5
        for(const d of [0,29]){
          ctx.save()
          ctx.translate(d,0)
          ctx.stroke(new Path2D('M64 96C64 106 37 100 46 107S72 107 80 120'))
          ctx.restore()
        }
      }
      if(name==='wind'){
        rect(black,54,81,5,37)
        ctx.fill(new Path2D('M59 81L104 96V107L59 102Z'))
        rect(white,68,87,7,15)
        rect(white,84,93,6,11)
      }
    }
    ctx.restore()
  }
}

const zinc=color(0x939495),steel=color(0x4a535a),white=color(0xf3f3ed)
const red=color(0xb9281a),gold=color(0xf3bb29),post=color(0x6c6961)

// Keep the face level on the bank. Only the feet follow the verge.
function signboard({sign,trim},heights,s,x,name,bottom,w,h,reverse=false,plate){
  // The one-way sign faces the driver leaving the cottage across the road.
  const a=name==='oneWay'?heading(s)-Math.PI/2:heading(s-12)+(name==='repeater'&&reverse?Math.PI:0)
  const c=Math.cos(a),sn=Math.sin(a)
  const [px,py,pz]=bankPoint(heights,s,x)
  const p=(u,y,t=0)=>[px+c*u+sn*t,py+y,pz+sn*u-c*t]
  const top=bottom+h
  const single=w<.98,back=name?1:-1
  if(name==='repeater'){
    // Only the round face of the 50 sign is used on the smaller posts.
    const [u,v,span]=plates.fifty,cy=bottom+h*.5,r=w*.5
    trim.line(p(0,-.26,back*.068),p(0,cy+r*.72,back*.068),.032,zinc,.032,6)
    const start=sign.vertices.length/3
    const centre=p(0,cy,.014)
    trim.line(centre,p(0,cy,-.014),r,zinc,r,24)
    sign.vertex(p(0,cy,-.014),white,(u+span*.5)/2048,1-(v+span*.5)/2048)
    const rim=i=>{
      const angle=i*Math.PI/12,c=Math.cos(angle),s=Math.sin(angle)
      sign.vertex(p(r*c,cy+r*s,-.014),white,(u+span*.5+c*37.6)/2048,1-(v+span*.5-s*37.6)/2048)
      return p(r*c,cy+r*s,.014)
    }
    let prev=rim(0)
    for(let i=1;i<=24;i++){
      const next=rim(i)
      sign.index.push(start,start+i,start+i+1)
      trim.quad(centre,next,prev,centre,zinc)
      prev=next
    }
    return
  }
  const extension=single&&bottom>1.26?.26:.042
  const border=name==='chevron'&&x>0?.064:0
  for(const u of single?[0]:[-.29*w,.29*w]){
    trim.line(p(u,-.55,back*.092),p(u,top+extension,back*.092),.038,zinc,.038,6)
  }
  for(const y of [bottom+.13*h,top-.13*h])trim.box(p(0,y,back*.043),w*.92,.047,.042,a,steel)
  trim.box(p(0,bottom),w,h,.04,a,border?color(0xe7ef49):zinc)
  if(!name)return
  function face(key,b,t,margin=0,flip=false){
    const [u,v,du,dv]=plates[key],r=w*.5-margin
    sign.quad(p(-r,b,-.032),p(r,b,-.032),p(r,t,-.032),p(-r,t,-.032),white,
      (flip?-du:du)/2048,dv/2048,(flip?u+du:u)/2048,1-(v+dv)/2048)
  }
  const split=bottom+(plate?h*(plate==='control'?.429:.294):0)
  if(name==='control'){
    trim.box(p(0,bottom-.76),w-.25,.69,.042,a,zinc)
    face('motorcycle',bottom-.76,bottom-.07,.125)
  }
  if(plate)face(plate,bottom,split)
  face(name,split+border,top-border,border,reverse)
}

// Yellow braking markers at Sulby Bridge and on the Windy descent.
export function countdown(trim,s,bands,x=-width(s)-1.48,h=.83){
  const front=(u,y)=>point(s-.082,x+u,h+y)
  trim.line(point(s,x,h-.98),point(s,x,h+1.28),.043,post)
  trim.box(point(s,x,h),.694,1.47,.126,heading(s),gold)
  for(let j=0;j<bands;j++){
    const y=.736+(j-(bands-1)/2)*.303
    trim.quad(front(-.261,y-.207),front(.261,y+.044),front(.261,y+.202),front(-.261,y-.049),red)
  }
}

export function roadSigns(batch,heights,from,to){
  for(const board of roadBoards)if(board[0]>=from&&board[0]<to)signboard(batch,heights,...board)
  for(const [s,n] of windyCountdown)if(s>=from&&s<to){
    const x=-width(s)-1.29
    countdown(batch.trim,s,n,x,bankPoint(heights,s,x)[1]-point(s,x)[1]+.44)
  }
}
