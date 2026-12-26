import {position,heading,LENGTH} from './course/survey.js'
import {smooth} from './math.js'

const paint={0:'#e0ff34',27:'#ff5261',8:'#ff943d',64:'#3ee5ce'}
const ink='#071019'
const mapSize=420
const route=[]
let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
for(let s=0;s<=LENGTH;s+=12){
  const [x,,z]=position(s)
  west=Math.min(west,x);east=Math.max(east,x)
  north=Math.min(north,z);south=Math.max(south,z)
  route.push([x,z])
}
const scale=(mapSize-68)/Math.max(east-west,south-north)
function project(x,z){
  return [210+(x-(east+west)/2)*scale,210+(z-(south+north)/2)*scale]
}
export function mapPoint(s,offset=0){
  const [x,,z]=position(s,offset)
  return project(x,z)
}
export function nearestStation(x,y){
  let d=Infinity,station=0
  for(let i=0;i<route.length;i++){
    const [a,b]=project(...route[i])
    const gap=(a-x)**2+(b-y)**2
    if(gap<d){d=gap;station=12*i}
  }
  return station
}
export function ridingMap(p){
  const [x,,z]=position(p.s,p.x)
  const yaw=heading(p.s)+Math.atan2(p.vx,Math.max(1,p.v))
  const c=Math.cos(yaw),r=Math.sin(yaw)
  const zoom=200/(110+365*smooth(0,90,p.v))
  const locate=(s,offset=0)=>{
    const [a,,b]=position(s,offset)
    return [100+zoom*((a-x)*c+(b-z)*r),134+zoom*((b-z)*c-(a-x)*r)]
  }
  return {zoom,locate}
}

function context(canvas,size,width){
  const pixels=Math.round((width||canvas.clientWidth||size)*devicePixelRatio)
  if(canvas.width!==pixels)canvas.width=canvas.height=pixels
  const c=canvas.getContext('2d')
  c.setTransform(pixels/size,0,0,pixels/size,0,0)
  c.clearRect(0,0,size,size)
  c.lineCap=c.lineJoin='round'
  return c
}
function stroke(c,path,color,width){
  c.lineWidth=width
  c.strokeStyle=color
  c.stroke(path)
}
function dot(c,x,y,color,r=5){
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
  c.strokeStyle=ink
  c.lineWidth=2
  c.stroke()
}

export function drawMini(canvas,race,corner,width){
  const c=context(canvas,200,width),p=race.player
  const {zoom,locate}=ridingMap(p)
  const before=new Path2D(),after=new Path2D(),bend=new Path2D()
  after.moveTo(100,134)
  const range=230/zoom
  const start=Math.floor((p.s-range)/4)*4
  for(let s=start;s<p.s+range;s+=4){
    const [x,y]=locate(s)
    if(s<p.s)before.lineTo(x,y)
    else after.lineTo(x,y)
    if(corner&&s>=corner.turn&&s<=corner.exit)bend.lineTo(x,y)
  }
  before.lineTo(100,134)
  stroke(c,before,ink,9)
  stroke(c,after,ink,9)
  stroke(c,before,'#80909d',5)
  stroke(c,after,'#fff',5)
  if(corner)stroke(c,bend,paint[0],5)
  // The rider dots stay on the surveyed surface. Short leaders separate
  // close opponents whose gaps project to less than a marker diameter.
  const lanes=[-Infinity,-Infinity]
  for(const b of race.rivals){
    if(Math.abs(b.s-p.s)>range)continue
    const [x,y]=locate(b.s,b.x)
    if(Math.abs(x-100)<16&&Math.abs(y-134)<23){
      const side=b.x<p.x?-1:1,lane=side<0?0:1
      const at=Math.max(lanes[lane]+13,y)
      lanes[lane]=at
      const marker=100+side*24
      const stem=new Path2D()
      stem.moveTo(x,y);stem.lineTo(marker,at)
      stroke(c,stem,ink,4)
      stroke(c,stem,paint[b.number],2)
      dot(c,marker,at,paint[b.number])
    }else dot(c,x,y,paint[b.number])
  }
  const arrow=new Path2D('M100 120 L109 144 L100 140 L91 144 Z')
  stroke(c,arrow,ink,5)
  c.fillStyle=paint[0]
  c.fill(arrow)
}

export function drawCourse(canvas,race,section){
  const c=context(canvas,mapSize)
  const road=new Path2D(),highlight=new Path2D()
  const from=section?.from??0,to=section?.to??race?.player.s
  for(let i=0;i<route.length;i++){
    const [x,y]=project(...route[i])
    road.lineTo(x,y)
    if(12*i>=from&&12*i<=to)highlight.lineTo(x,y)
  }
  stroke(c,road,'#080e15',8)
  stroke(c,road,'#d9e1ea',3.3)
  stroke(c,highlight,paint[0],4.2)
  const labels=[[0,'Grandstand',1,14],[13000,'Glen Helen',1,0],[27640,'Ballaugh',-1,-6],
    [38350,'Ramsey',-1,-18],[49500,'Mountain',1,0]]
  c.font='bold 12px Arial'
  c.textBaseline='middle'
  for(const [s,name,side,offset] of labels){
    const [x,y]=mapPoint(s)
    c.fillStyle='#d7dfea'
    c.textAlign=side<0?'right':'left'
    c.fillText(name,x+side*15,y+offset)
    dot(c,x,y,'#fff',3.7)
  }
  if(section){
    dot(c,...mapPoint(from),paint[0],7)
    dot(c,...mapPoint(to),'#fff',6)
  }
  if(race){
    // At course scale the whole pack can fit inside a single pixel.
    // Keep each rider tethered to the exact position when dots collide.
    const placed=[]
    for(const b of race.riders){
      const [x,y]=mapPoint(b.s,b.x)
      let a=x,d=y
      for(let j=0;j<8&&placed.some(([u,v])=>Math.hypot(a-u,d-v)<14);j++){
        const angle=Math.atan2(210-y,210-x)+(j%2?1:-1)*Math.ceil(j/2)*Math.PI/4
        a=x+22*Math.cos(angle)
        d=y+22*Math.sin(angle)
      }
      const path=new Path2D()
      path.moveTo(x,y);path.lineTo(a,d)
      stroke(c,path,paint[b.number],2)
      placed.push([a,d,b.number])
    }
    for(const [x,y,n] of placed)dot(c,x,y,paint[n],n?5:8)
  }
}
