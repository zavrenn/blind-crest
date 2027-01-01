import test from 'node:test'
import assert from 'node:assert/strict'
import {LENGTH,heading,curvature,elevation,position,width,roundabouts} from '../src/course/survey.js'
import {buildings,boundaries,kerbs,junctionsBySide,junctionClearance,setback,paths,paved,peelLights,roadRelief,vergeObstacles} from '../src/track.js'
import {racingLine,lineSlope,lineBend,pace,TOP_SPEED} from '../src/course/line.js'

const near=(actual,target,tolerance)=>assert.ok(Math.abs(actual-target)<tolerance,
  `${actual} outside ${target} ± ${tolerance}`)

test('one metre of progress follows one metre of the three-dimensional road',()=>{
  assert.equal(LENGTH,60720)
  let p=position(0),distance=0
  for(let s=.5;s<=LENGTH;s+=.5){
    const q=position(s)
    const step=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])
    near(step,.5,.0025)
    assert.ok(Math.abs(q[1]-p[1])<.06)
    const k=curvature(s)
    assert.ok(Math.abs(k)<1/7)
    near(heading(s+.25)-heading(s-.25),k*.5,.0013)
    distance+=step
    p=q
  }
  near(distance,LENGTH,.1)
})

test('start, run-in and finish share one road with a continuous heading',()=>{
  for(const s of [-75.25,-.125,0,.25,14.5,59960]){
    assert.deepEqual(position(s,2),position(LENGTH+s,2))
    assert.equal(curvature(s),curvature(LENGTH+s))
    near(heading(LENGTH+s)-heading(s),2*Math.PI,1e-12)
  }
  near(heading(.01)-heading(-.01),0,.00005)
  near(heading(-1e-12),heading(0),1e-10)
  const [x,,z]=position(0,3)
  near(x,3*Math.cos(heading(0)),.001)
  near(z,3*Math.sin(heading(0)),.001)
})

test('the descent from St Ninian’s compresses at Bray Hill before Ago’s Leap',()=>{
  near(elevation(0),84,2)
  near(elevation(555),74,2)
  near(elevation(1134),32,2)
  assert.ok(elevation(1060)-elevation(1000)<-6)
  assert.ok(elevation(1258)-elevation(1134)>6)
  assert.ok(curvature(1138)>0)
  assert.ok(curvature(2115)>.04)
  assert.ok(curvature(2795)<-.025)
  assert.ok(curvature(2872)>.02)
})

test('the descent into Barregarrow bottoms out as the road turns left',()=>{
  assert.ok(elevation(20840)-elevation(21040)>14)
  assert.ok(elevation(21040)+1<elevation(21100))
  assert.ok(curvature(21011)>0&&curvature(21054)<0)
})

test('the two Rhencullen crests rise above the approach and the dip between them',()=>{
  assert.ok(elevation(24400)-elevation(24290)>2.5)
  assert.ok(elevation(24400)-elevation(24648)>2.5)
  assert.ok(elevation(24727)-elevation(24648)>2)
  assert.ok(elevation(24727)-elevation(24870)>2.5)
})

test('the road descends past the Alpine shelter and levels out towards Ballacurn',()=>{
  near(elevation(26388),33.2,.45)
  near(elevation(26530),32.6,.45)
  near(elevation(26631),31.1,.45)
  assert.ok(elevation(26530)>elevation(26630)+1)
  assert.ok(elevation(26750)<32)
})

test('Ballaugh Bridge rises between a tight left and the village crossroads',()=>{
  assert.ok(heading(27612)-heading(27636)>.48)
  assert.ok(heading(27674)-heading(27636)>.39)
  assert.ok(width(27635)<3.2&&width(27654)>4)
  assert.ok(elevation(27636)>elevation(27622)+.8)
  assert.ok(elevation(27636)>elevation(27650)+.7)
  assert.ok(pace(27636)>20&&pace(27636)<27)
  for(const side of [-1,1]){
    assert.ok(!boundaries(side).some(([a,b])=>a<27637&&b>27637))
    assert.ok(vergeObstacles(side).some(([a,b,d])=>a<27637&&b>27637&&d<.5))
    assert.ok(!paved(27637,side)&&setback(27637,side)<.51)
  }
})

test('the line straightens over Ballacrye before the descent to Quarry Bends',()=>{
  assert.ok(elevation(28816)>elevation(28595)+2.5)
  assert.ok(elevation(28816)>elevation(28836)+.29)
  for(let s=28810;s<=28842;s+=2){
    assert.ok(Math.abs(racingLine(s))<.65)
    assert.ok(Math.abs(lineBend(s))<.00005)
  }
  near(elevation(28905),27.1,.4)
  near(elevation(29010),25.3,.4)
  near(elevation(29219),23.5,.4)
  near(elevation(29727),18,.4)
})

test('riders open up the long left at Quarry Bends before changing sides',()=>{
  assert.ok(racingLine(29710)>1.5)
  near(pace(29710)*3.6,230,7)
  assert.ok(racingLine(29844)>1.6)
  assert.ok(racingLine(29960)<-1.65)
  assert.ok(racingLine(30080)>1.65)
  near(pace(29960)*3.6,195,6)
  for(let s=29900;s<=30020;s+=2)assert.ok(lineBend(s)<0)
  for(let s=30040;s<=30112;s+=2)assert.ok(lineBend(s)>0)
})

test('Sulby Straight descends gently from the school to the bridge',()=>{
  near(elevation(31231),21.6,.25)
  for(let s=31060;s<=32340;s+=10)assert.ok(Math.abs(elevation(s+10)-elevation(s))<.12)
  assert.ok(elevation(32407)>elevation(32396)+.1)
  assert.ok(elevation(32407)>elevation(32416)+.1)
  near(elevation(32670),19.8,.35)
  assert.ok(elevation(32945)>elevation(33230)+8)
})

test('the road follows the foot of Sky Hill before rising over Milntown Bridge',()=>{
  near(elevation(34203),17.4,.25)
  near(elevation(34322),17.4,.25)
  near(elevation(35257),18.96,.35)
  for(let s=36100;s<36500;s+=20){
    const drop=elevation(s)-elevation(s+20)
    assert.ok(drop>0&&drop<.45)
  }
  assert.ok(elevation(36530)<12)
  assert.ok(elevation(37022)>elevation(37004)+.23)
  assert.ok(elevation(37022)>elevation(37040)+.2)
})

test('Kerrowmoar and Conker Fields are rougher than Sulby Straight and the run into Ramsey',()=>{
  function roughness(start){
    let sum=0
    for(let s=start;s<start+500;s+=.5){
      const y=roadRelief(s,1.2)
      assert.ok(Math.abs(y)<.03)
      sum+=y*y
    }
    return Math.sqrt(sum/1000)
  }
  const baseline=Math.max(roughness(31600),roughness(37600))
  for(const s of [33000,33700,35700,36300])assert.ok(roughness(s)>baseline*2)
})

test('the route turns north at Ballacraine, climbs from Ramsey and returns to Douglas',()=>{
  for(const [s,east,south] of [[555,-436,342],[2115,-1569,1408],[12411,-9910,-3836],
    [38268,5888,-17131],[39462,6005,-16104],[59956,606,-387]]){
    const [x,,z]=position(s)
    near(Math.hypot(x-east,z-south),0,10)
  }
  assert.ok(elevation(38268)<10)
  assert.ok(heading(39485)-heading(39438)<-2.5)
  near(elevation(50677),422,1)
  assert.ok(heading(59978)-heading(59936)>2.9)
})

test('a single sweeping right sets up the tighter left at Brandywell',()=>{
  assert.ok(racingLine(50660)<-1.3&&racingLine(50764)>1.8)
  assert.ok(racingLine(50825)<1&&racingLine(50912)<-1.8)
  for(let s=50700;s<50820;s+=2){
    assert.ok(lineBend(s)>0&&lineBend(s)<.003)
  }
  for(let s=50834;s<50940;s+=2)assert.ok(lineBend(s)<0)
  near(pace(50764)*3.6,237,9)
  near(pace(50914)*3.6,135,7)
})

test('the line leaves room to lean and respects braking and acceleration limits',()=>{
  for(let s=0;s<LENGTH;s+=2){
    assert.ok(Math.abs(racingLine(s))<width(s)-1.7)
    // Allow a steeper crossing angle between the two mini-roundabouts.
    const junction=roundabouts.some(([at])=>Math.abs(s-at)<40)
    assert.ok(Math.abs(lineSlope(s))<(junction?.3:.16))
    const v=pace(s)
    assert.ok(v>0&&v<=TOP_SPEED)
    const acceleration=(pace(s+2)**2-v*v)/4
    assert.ok(acceleration>=-9.601&&acceleration<=7.351)
    assert.ok(Math.abs(lineBend(s))*v*v<16.6)
  }
  for(const sample of [racingLine,lineSlope,lineBend,pace,width]){
    assert.equal(sample(-.5),sample(LENGTH-.5))
    near(sample(-1e-12),sample(0),1e-9)
  }
})

test('riders set up outside Quarterbridge and switch sides through Braddan',()=>{
  assert.ok(racingLine(2050)<-1.5&&racingLine(2115)>4.4)
  assert.ok(racingLine(2135)>2&&racingLine(2158)>1&&racingLine(2192)<0)
  assert.ok(pace(1850)>65&&pace(2000)<50&&pace(2115)<20&&pace(2250)>40)
  assert.ok(racingLine(2795)<-1.5&&racingLine(2872)>1.5)
  assert.ok(pace(39462)<pace(2795)&&pace(59955)<pace(2795))
})

test('the Quarterbridge approach has one footway with the wooded bank tight on the left',()=>{
  for(const s of [1780,1923,1996,2042]){
    assert.ok(paved(s,1)&&!paved(s,-1))
    assert.ok(setback(s,-1)<.8&&setback(s,1)>1.8)
    const bank=boundaries(-1).find(([a,b])=>s>=a&&s<b)
    assert.ok(bank[3]>2.5)
  }
  assert.ok(paved(2088,-1)&&paved(2088,1))
})

test('Peel Road narrows against the campsite wall and keeps the lamps on the opposite footway',()=>{
  for(const s of [2244,2370,2494,2571,2715]){
    assert.ok(!paved(s,-1)&&paved(s,1))
    assert.ok(setback(s,-1)<.8&&setback(s,1)>1.8)
    const wall=side=>boundaries(side).find(([a,b])=>a<=s&&s<b)
    assert.ok(wall(-1)[2]>1&&wall(1)[2]<1)
  }
  for(const [s,d] of peelLights){
    assert.ok(paved(s,1)&&d>.6&&setback(s,1)>d+.16)
    assert.ok(junctionClearance(s,1,d)>.5)
    assert.ok(vergeObstacles(1).some(([a,b,x])=>a<=s&&s<=b&&x<d))
  }
})

test('walls and hedges respect the junctions and forecourts on both sides',()=>{
  const covers=s=>([a,b])=>s>=a&&s<b
  for(const side of [-1,1]){
    let last=-1
    for(const [a,b] of paths(side)){
      assert.ok(b>a&&a>last)
      last=b
      assert.ok(kerbs(side).some(([u,v])=>u<=a&&b<=v))
      assert.ok(!junctionsBySide[side>0?1:0].some(([u,v])=>a<v&&b>u))
    }
    let end=0
    for(const [a,b,stone,hedge] of boundaries(side)){
      assert.ok(b>a&&a>=end&&b<=LENGTH)
      assert.ok(stone>0||hedge>0)
      assert.ok(!junctionsBySide[side>0?1:0].some(([u,v])=>a<v&&b>u))
      end=b
    }
  }
  assert.ok(boundaries(1).find(covers(4210))[3]>1.6)
  assert.ok(!boundaries(-1).some(covers(4418)))
  assert.ok(!kerbs(-1).some(covers(4418)))
  assert.ok(kerbs(1).some(covers(6100)))
  assert.ok(!boundaries(1).some(covers(6100)))
  assert.ok(!boundaries(1).some(covers(8915)))
  assert.ok(!boundaries(-1).some(covers(11028)))
  assert.ok(!boundaries(-1).some(covers(12438)))
})

test('Laurel Bank has room for the raised footway on the inside of both right turns',()=>{
  for(const s of [13875,14210]){
    assert.ok(paths(1).some(([a,b])=>a<s&&s<b))
    assert.ok(setback(s,1)>1.5)
    assert.ok(setback(s,-1)<.8)
  }
  assert.ok(setback(12700,-1)<.4)
  assert.ok(boundaries(-1).some(([a,b,h])=>a<12700&&b>12700&&h>1.2))
})

test('the open straight at Cronk-y-Voddy leads to a narrow bridge at Barregarrow',()=>{
  for(const side of [-1,1]){
    assert.ok(!boundaries(side).some(([a,b])=>a<17100&&b>17100))
    assert.ok(boundaries(side).some(([a,b,h])=>a<21028&&b>21028&&h>.8))
  }
  assert.ok(setback(21028,-1)<.4)
})

test('Kirk Michael pavements meet across the village limits and drop at side roads',()=>{
  assert.ok(paths(1).some(([a,b])=>a<22990&&b>23027))
  assert.ok(setback(23027,1)>1.1)
  assert.ok(!paved(23026,-1)&&paved(23028,-1))
  assert.ok(paved(23028,1)&&!paved(23046,1))
  assert.ok(paved(23910,-1)&&!paved(23910,1))
  assert.ok(paved(24162,-1)&&paved(24200,-1))
  assert.ok(!paved(24174,-1)&&!paved(24207,-1))
  assert.ok(!boundaries(-1).some(([a,b])=>a<24162&&b>24162))
})

test('Pennybridge opens onto grass before the hedge at Birkin’s Bend',()=>{
  assert.ok(paved(24314,-1)&&paved(24470,-1)&&!paved(24378,-1))
  assert.ok(!boundaries(-1).some(([a,b])=>a<24370&&b>24216))
  assert.ok(boundaries(1).some(([a,b,h,hedge])=>a<24372&&b>24372&&!h&&hedge>2))
})

test('the footway at Rhencullen runs past the jump and drops across the driveways',()=>{
  assert.ok(paved(24650,-1)&&paved(24729,-1)&&paved(24818,-1))
  assert.ok(!paved(24740,-1)&&!paved(24762,-1))
  assert.ok(setback(24558,1)>2)
  assert.ok(!boundaries(1).some(([a,b])=>a<24742&&b>24729))
  assert.ok(vergeObstacles(1).some(([a,b])=>a<24727&&b>24727))
})

test('the footway follows Dub Cottage and the outside of Alpine',()=>{
  assert.ok(!paved(25858,-1)&&paved(26048,-1)&&!paved(26048,1))
  assert.ok(junctionsBySide[1].some(([a,b])=>a<26045&&b>26045))
  assert.ok(paved(26532,-1)&&!paved(26532,1))
  assert.ok(boundaries(1).some(([a,b,h,hedge])=>a<26532&&b>26532&&!h&&hedge>2))
  assert.ok(vergeObstacles(-1).some(([a,b])=>a<26590&&b>26632))
})

test('the left footway crosses the farm entrance and continues past Ballacurn Road',()=>{
  assert.ok(paved(26995,-1)&&!paved(27011,-1)&&paved(27019,-1))
  assert.ok(junctionsBySide[1].some(([a,b])=>a<27125&&b>27125))
  assert.ok(paved(27298,-1)&&!paved(27298,1))
  assert.ok(paved(27433,-1)&&paved(27433,1))
  assert.ok(paved(27949,-1)&&!paved(27949,1))
  assert.ok(paved(27989,1)&&!paved(28004,1))
  assert.ok(paved(28139,-1)&&!paved(28139,1))
  assert.ok(paved(28681,-1)&&!paved(28681,1))
  assert.ok(paved(28816,-1)&&paved(29142,-1)&&!paved(29155,-1)&&paved(29166,-1))
})

test('the path continues past the Quarry lay-by and the plantation barriers',()=>{
  assert.ok(paths(-1).some(([a,b])=>a<29840&&b>30225))
  assert.ok(!boundaries(1).some(([a,b])=>a<29860&&b>29860))
  assert.ok(vergeObstacles(1).some(([a,b,d])=>a<29990&&b>29990&&d<.7))
})

test('the farmyard opens towards the road beside the Quarry Bends workshops',()=>{
  const barns=buildings.filter(([s,x,,,,kind])=>s>30345&&s<30390&&x<0&&kind===1)
  assert.ok(barns.length>0)
  for(const [s,x,length,depth,deg] of barns){
    const angle=deg*Math.PI/180
    const end=s+.5*(length*Math.cos(angle)+depth*Math.abs(Math.sin(angle)))
    const front=x+.5*(length*Math.abs(Math.sin(angle))+depth*Math.cos(angle))
    assert.ok(end<30370||front< -21)
  }
  assert.ok(paved(30375,-1)&&!paved(30375,1))
  assert.ok(setback(30318,1)>2.4)
})

test('the cottages beside Ballacaley Road end before the staggered junction',()=>{
  const [s,x,length,depth]=buildings.find(([s,x])=>s>30576&&s<30595&&x>0&&x<10)
  const end=s+length/2
  assert.ok(x-depth/2>width(s)+1.2&&x-depth/2<width(s)+1.6)
  assert.ok(paved(s,1)&&!paved(30599,1)&&!paved(30605,-1))
  assert.ok(!boundaries(1).some(([a,b])=>a<end-.1&&b>s-length/2))
  assert.ok(junctionsBySide[1].some(([a,b])=>a>=end&&a<30599&&b>30599))
  assert.ok(vergeObstacles(1).some(([a,b,d])=>a<30580&&b>30580&&d<.5))
  assert.ok(paved(30683,-1)&&!paved(30683,1))
})

test('the Sulby crossroads separate the hotel frontage from the chapel grounds',()=>{
  const hotel=buildings.find(([s,x,,,,kind])=>s>31034&&s<31064&&x<0&&kind===3)
  const church=buildings.find(([s,x,,,,kind])=>s>31085&&s<31115&&x>0&&kind===4)
  assert.ok(hotel&&church)
  const [start,end]=junctionsBySide[0].find(([a,b])=>a<31072&&b>31072)
  assert.ok(hotel[0]+hotel[2]/2<start&&church[0]-church[2]/2>end)
  assert.ok(paved(31045,-1)&&!paved(31045,1))
  for(let s=31036;s<=31056;s++)assert.ok(junctionClearance(s,-1,4)<0)
  assert.ok(!boundaries(-1).some(([a,b])=>a<start&&b>31035))
  assert.ok(boundaries(1).some(([a,b,h])=>a<=31100&&b>31100&&h<1))
})

test('the school drive connects the tree-lined verge to the parking area',()=>{
  assert.ok(paved(31170,-1)&&!paved(31170,1))
  assert.ok(junctionClearance(31170,1,5)>0)
  for(let d=0;d<=21;d++)assert.ok(junctionClearance(31210-.176*d,1,d)<0)
  for(let s=31142;s<31207;s++)assert.ok(junctionClearance(s,1,18)<0)
  assert.ok(paved(31276,1)&&!paved(31326,1))
  assert.ok(!boundaries(-1).some(([a,b])=>a<31441&&b>31433))
})

test('the path beside the Sulby fields reaches the two Ballabrodie entrances',()=>{
  for(let s=31450;s<=31723;s+=10){
    assert.ok(paved(s,-1)&&!paved(s,1))
    for(const side of [-1,1])assert.ok(!boundaries(side).some(([a,b,h])=>a<=s&&b>s&&h>0))
  }
  const mouths=junctionsBySide[1].filter(([a,b])=>a<31810&&b>31778)
  assert.equal(mouths.length,2)
  assert.ok(mouths[0][1]<mouths[1][0])
})

test('the Main Road terraces lead into the open mill yard at Sulby',()=>{
  for(const side of [-1,1]){
    assert.ok(paved(31840,side))
    assert.ok(!boundaries(side).some(([a,b])=>a<31849&&b>31836))
  }
  assert.ok(paved(31879,-1)&&!paved(31879,1))
  assert.ok(junctionClearance(31875,1,11)<0)
  const mill=buildings.find(([s,x])=>s>31882&&s<31891&&x>0&&x<19)
  assert.ok(mill&&mill[3]>mill[2])
  assert.ok(paved(31887,1)&&!paved(31916,1))
})

test('Kella Road opens onto a footpath with open fields opposite the wooded bank',()=>{
  assert.ok(paved(31956,-1)&&paved(31956,1))
  assert.ok(!paved(31965,-1)&&junctionClearance(31965,-1,8)<0)
  for(let s=32010;s<=32080;s+=5){
    assert.ok(paved(s,-1)&&!paved(s,1))
    assert.ok(boundaries(-1).some(([a,b,h,hedge])=>a<=s&&s<b&&!h&&hedge<1))
    assert.ok(boundaries(1).some(([a,b,,hedge])=>a<=s&&s<b&&hedge>2.5))
  }
  assert.ok(junctionClearance(32175,1,9)<0)
})

test('the grass at Sulby gives way to a raised footway opposite the outside padding',()=>{
  assert.ok(!paved(32370,1)&&setback(32370,1)>2.6)
  assert.ok(junctionClearance(32379,-1,8)<0)
  assert.ok(vergeObstacles(-1).some(([a,b,d])=>a<32379&&b>32379&&d>2))
  for(const s of [32398,32407,32414]){
    assert.ok(paved(s,1)&&!paved(s,-1))
    assert.ok(vergeObstacles(-1).some(([a,b,d])=>a<s&&b>s&&d<.4))
    assert.ok(setback(s,1)>1.22)
  }
})

test('the field beside the bridge exit opens behind the rails before Carrick Park',()=>{
  const wall=boundaries(-1).some(([a,b,h])=>a<=32475&&b>32475&&h>.5&&h<.8)
  assert.ok(wall&&!boundaries(-1).some(([a,b])=>a<=32502&&b>32502))
  assert.ok(vergeObstacles(-1).some(([a,b,d])=>a<32502&&b>32502&&d<1))
  assert.ok(paved(32512,1)&&!paved(32523,1))
  for(const s of [32430,32438,32481,32495])assert.ok(junctionClearance(s,1,4)<0)
})

test('the approach to Ginger Hall passes the field gate and protected viewing area',()=>{
  const hotel=buildings.find(([s,x,,,,kind])=>s>32630&&s<32649&&x>0&&kind===3)
  assert.ok(hotel&&hotel[6]===2)
  assert.ok(junctionClearance(32530,-1,4)<0&&junctionClearance(32655,1,5)<0)
  assert.ok(boundaries(-1).some(([a,b,h,hedge])=>a<32579&&b>32579&&!h&&hedge>1))
  for(const s of [32589,32603,32615]){
    assert.ok(paved(s,1)&&junctionClearance(s,1,10)<0)
    assert.ok(vergeObstacles(1).some(([a,b,d])=>a<s&&s<b&&d<.5))
  }
})

test('at Ginger Hall the inside wall follows the bend opposite the protected frontage',()=>{
  const house=buildings.find(([s,x])=>s>32672&&s<32689&&x>0)
  assert.ok(house&&house[2]>12&&house[4]<-12)
  for(const s of [32675,32681,32689]){
    assert.ok(boundaries(-1).some(([a,b,h,hedge])=>a<=s&&b>s&&h<.5&&!hedge))
    assert.ok(vergeObstacles(1).some(([a,b,d])=>a<s&&s<b&&d<.5))
    assert.ok(setback(s,-1)<.48)
  }
})

test('the footway crosses Lezayre Road between the drives above Ginger Hall',()=>{
  assert.ok(paved(32835,1)&&!paved(32835,-1))
  assert.ok(paved(32893,-1)&&!paved(32893,1))
  for(const [s,side] of [[32852,-1],[32855,1],[32940,1]]){
    assert.ok(junctionClearance(s,side,1)<0)
    assert.ok(!paved(s,side))
    assert.ok(!boundaries(side).some(([a,b])=>a<s&&s<b))
  }
  assert.ok(boundaries(1).some(([a,b,h,hedge])=>a<32950&&b>32950&&h>1&&!hedge))
})

test('Kerrowmoar keeps the inside footway clear past the stone gable and marshal post',()=>{
  const gable=buildings.find(([s,x])=>s>33114&&s<33121&&x<0)
  const [s,x,,depth,angle]=gable
  const front=-x-depth/2-width(s)
  assert.ok(Math.abs(angle)<5&&paved(s,-1))
  assert.ok(front>setback(s,-1)&&front<2)
  assert.ok(vergeObstacles(-1).some(([a,b,d])=>s>a&&s<b&&d<=front))
  for(const [t,side] of [[33091,-1],[33155,1],[33160,-1]]){
    assert.ok(junctionClearance(t,side,2)<0&&!paved(t,side))
    assert.ok(!boundaries(side).some(([a,b])=>t>a&&t<b))
  }
  assert.ok(paved(33172,-1)&&!paved(33172,1))
})

test('the next Kerrowmoar gardens face the garage forecourt across the right bend',()=>{
  assert.ok(paved(33232,-1)&&!paved(33232,1))
  const plots=buildings.filter(([s])=>s>33200&&s<33275)
  assert.ok(plots.filter(([,x,,,,,levels])=>x<0&&levels===2).length>=2)
  assert.ok(plots.some(([,x,,,angle])=>x>0&&angle<-45))
  assert.ok(setback(33232,1)>1.1)
  for(const [s,side] of [[33196,-1],[33230,-1],[33242,1]]){
    assert.ok(junctionClearance(s,side,6)<0)
    assert.ok(!boundaries(side).some(([a,b])=>a<s&&s<b))
  }
})

test('the Kerrowmoar footway follows the left cottages past the apex and the drive opposite',()=>{
  for(const s of [33319,33373,33450,33519,33568])assert.ok(paved(s,-1))
  assert.ok(vergeObstacles(-1).some(([a,b,d])=>a<33318&&b>33318&&d<.6))
  assert.ok(paved(33539,1)&&setback(33539,1)>1.2)
  for(const [s,side] of [[33331,-1],[33374,1],[33465,-1],[33525,1],[33568,1]]){
    assert.ok(junctionClearance(s,side,4)<0)
    assert.ok(!boundaries(side).some(([a,b])=>a<s&&s<b))
  }
})

test('the left footway passes the open pasture on the run to Glen Duff',()=>{
  for(const s of [33632,33718,33874,34025,34121])assert.ok(paved(s,-1)&&!paved(s,1))
  assert.ok(!boundaries(-1).some(([a,b])=>a<34025&&34025<b))
  for(const s of [33693,33746]){
    assert.ok(junctionClearance(s,1,2)<0)
    assert.ok(vergeObstacles(1).some(([a,b,d])=>a<s&&s<b&&d>2))
  }
})

test('Glen Duff has opposing entrances to the B14 and the depot',()=>{
  for(const [s,side] of [[34237,-1],[34269,-1],[34269,1],[34399,1]]){
    assert.ok(junctionClearance(s,side,5)<0)
    assert.ok(!boundaries(side).some(([a,b])=>a<s&&s<b))
  }
  assert.ok(paved(34260,-1)&&!paved(34269,-1)&&paved(34284,-1))
  assert.ok(boundaries(1).some(([a,b,h])=>a<34365&&b>34365&&h>.7))
})

test('the kerbs change sides at the Wildlife Park entrance',()=>{
  assert.ok(paved(29598,-1)&&!paved(29598,1))
  assert.ok(!paved(29653,-1)&&paved(29653,1))
  assert.ok(paved(29705,1)&&!paved(29705,-1))
  assert.ok(vergeObstacles(-1).some(([a,b,d])=>a<29720&&b>29720&&d<.5))
  assert.ok(paved(29800,-1)&&!paved(29800,1))
})

test('the pads close the outside junction at Douglas Road Corner',()=>{
  const s=23002
  assert.ok(junctionsBySide[0].some(([a,b])=>a<s&&s<b))
  assert.ok(vergeObstacles(-1).some(([a,b,d])=>a<s&&s<b&&d>0&&d<.5))
  assert.ok(boundaries(1).some(([a,b,h])=>a<s&&s<b&&h>1))
  assert.ok(!boundaries(1).some(([a,b])=>a<23046&&b>23046))
})
