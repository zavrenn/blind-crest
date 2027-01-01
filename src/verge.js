import {point,width,setback,station,urban,streetGrade,paved,mountain,mountainGrade,mountainBank,junctionClearance,channelWidth,paths,roadRelief,tramway,elevation} from './track.js'
import {clamp,mix,smooth} from './math.js'

export function ground(distance,x,clearance){
  const s=station(distance)
  const d=Math.max(0,Math.abs(x)-width(s))
  const edge=clearance??junctionClearance(s,Math.sign(x),d)
  if(edge<2.4){
    const depot=x>0&&s>34260&&s<34409
    const track=x>0&&s>16079&&s<16143
    const sideRoad=-.012+(depot?2.03*smooth(.3,18,d):track?1.39*smooth(.26,9,d):.16*smooth(.3,8,d))
    if(edge<.18)return sideRoad
    // A retaining wall lifts the lawn sharply behind the apron.
    const garden=x<0&&s>15903&&s<15929?smooth(15903,15906,s)*smooth(15929,15926,s):0
    return mix(sideRoad,bankHeight(s,x,d),smooth(.18,2.4-1.56*garden,edge))
  }
  return bankHeight(s,x,d)
}

function streetHeight(s,d,rough){
  return -.05+smooth(1.85,3.33,d)*.178+smooth(2.6,8,d)*(.12+rough+.15*Math.cos(s*.097))
}

function bankHeight(s,x,d){
  if(mountain(s))return mountainBank(s,x,d)
  const rough=.053*Math.cos(1.09*s+.967*x)+.087*Math.sin(s*.31-.713*x)
  // River Dhoo under Braddan Bridge. Carry the deck beneath the
  // parking apron on the left and the footway along the right bank.
  if(s>2820&&s<2866&&d>2.3){
    const offset=s-2842.51-.377*x
    const channel=smooth(2.3,4.4,d)*smooth(8.38,4.5,Math.abs(offset))*smooth(28,18,d)
    if(channel>0)return mix(.052,16.85+rough-point(s,x)[1],channel)
  }
  // The Sulby River cuts diagonally beneath the A3. Hold both edges of
  // the bridge level with the deck until the outside of each parapet.
  if(s>32391&&s<32425&&d>1.54){
    const offset=s-32407.75+.1925*x
    const channel=smooth(1.54,2.96,d)*smooth(10.17,5.52,Math.abs(offset))*smooth(30,17,d)
    if(channel>0)return mix(-.047,11.66+rough-point(s,x)[1],channel)
  }
  const town=streetGrade(s)
  if(town===1){
    // The Ballaugh stream runs along the left gardens, then crosses
    // obliquely below the deck and turns away from Ballaugh Glen Road.
    if(s>27590&&s<27641&&d>.43){
      const offset=x<0?x+11-.0096*Math.max(0,s-27608)**2:s-27637.5+.19*(x-5.1)
      const bank=smooth(.43,1.45,d)*smooth(3.55,1.46,Math.abs(offset))
      const channel=smooth(27590,27600,s)*smooth(22,14,d)*bank
      if(channel>0)return mix(-.05,32.29+rough-point(s,x)[1],channel)
    }
    // The pub garden is held above the road by the wall past the shelter.
    if(x>0&&s>27694&&s<27718&&d>.38&&d<5.5){
      const garden=smooth(27694,27695,s)*smooth(27718,27713,s)
      const rise=smooth(.38,.8,d)*smooth(5.5,3.3,d)
      return -.033+garden*rise*(.932+.019*Math.cos(.74*s))
    }
    if(x<0&&s>=4398&&s<=4437&&d<12.2)return -.052
    if(x<0&&(s<243||s>60639))return -.065+smooth(12,19,d)*(.27+rough)
    return streetHeight(s,d,rough)
  }
  const side=Math.sign(x)
  const rise=.061*Math.sin(s*.017+side)
  const start=d<4&&paved(s,side)?2.31:.25
  const natural=smooth(start,4,d)*(rough+rise*Math.min(d,15)+.29*Math.cos(.047*s)+.416)
  const hill=mountainGrade(s)
  if(hill>0)return mix(natural-.047,mountainBank(s,x,d),hill)
  if(town>0)return mix(countryHeight(s,x,d,natural,rough),streetHeight(s,d,rough),town)
  return countryHeight(s,x,d,natural,rough)
}

function countryHeight(s,x,d,natural,rough){
  // The Neb runs below the car park. The road climbs out of the
  // cutting on the left before the hillside changes sides at Sarah's.
  if(s>15292&&s<16698){
    let height=natural
    if(x<0){
      const approach=smooth(15292,15375,s)*smooth(15589,15545,s)
      const exit=smooth(15638,15652,s)*smooth(15799,15745,s)
      height+=(2.4*approach+1.61*exit)*smooth(.64,3.68,d)*smooth(24,9,d)
      if(s>15903&&s<15929){
        const lawn=smooth(15903,15907,s)*smooth(15929,15924,s)*smooth(11,6,d)
        return mix(natural-.047,.553+rough*.22+.018*d,lawn)
      }
    }else{
      const cutting=smooth(15715,15790,s)*smooth(16085,15991,s)
      const rise=smooth(.27,2.16,d)*1.34+smooth(1.72,5.6,d)*1.53
      height+=cutting*rise*smooth(21,8,d)
    }
    // Above the cottage the road climbs through two grassy cuts.
    // The right bank falls away where the footway begins.
    const climb=x<0?smooth(15967,15981,s)*smooth(16357,16336,s):
      smooth(15950,15985,s)*smooth(16461,16438,s)
    if(climb){
      const path=x>0?smooth(16218,16248,s):0
      const face=x<0?.73+.17*Math.cos(.061*s):
        mix(2.18-.83*smooth(16010,16051,s)*smooth(16189,16107,s),.66,path)
      const dip=x>0?smooth(16104,16126,s)*smooth(16159,16134,s):smooth(16146,16158,s)*smooth(16182,16166,s)
      const bank=(face+rough+.19*Math.sin(s*.113))*(1-.32*dip)*smooth(.18+path,x<0?1.42:2.74,d)
      height=mix(height,bank*smooth(24,7,d)+natural*smooth(2.47,5.61,d),climb)
    }
    // The field beyond the yard climbs away from the path.
    if(x>0&&s>16525){
      const pasture=smooth(16525,16546,s)*smooth(16698,16656,s)
      const rise=(.73+.26*Math.cos(.042*s)+rough)*smooth(1.14,3.89,d)
      height=mix(height,rise+natural*smooth(4,12,d),pasture)
    }
    return height-.047
  }
  if(x>0&&s>27918&&s<28051){
    // The garden gives way to a grass spectator bank across the lane.
    const garden=smooth(27918,27929,s)*smooth(27986,27975,s)
    const meadow=smooth(28008,28013,s)*smooth(28051,28042,s)
    const lip=smooth(.56,1.71,d)*smooth(9,4,d)
    return -.047+mix(natural,.862+rough*.37,Math.max(garden,meadow)*lip)
  }
  if(x<0&&s>24212&&s<24374){
    // A grassy lip screens the wheels of the vans at Pennybridge.
    const bank=smooth(1.41,3.43,d)*(.81+rough*.64+.08*Math.cos(s*.19))
    return -.047+mix(natural,bank,smooth(24212,24231,s)*smooth(24374,24357,s))
  }
  if(x<0&&s>30872&&s<31008){
    const bank=smooth(1.27,3.58,d)*(.89+rough+.09*Math.cos(.16*s))
    return -.047+mix(natural,bank,smooth(30872,30898,s)*smooth(31008,30983,s))
  }
  if(x>0&&s>31105&&s<31334){
    // The grass beyond the kerb is almost level across the school grounds.
    const lawn=smooth(31105,31132,s)*smooth(31334,31316,s)
    return -.047+mix(natural,smooth(.26,1.27,d)*(.136+.19*rough+.009*d),lawn)
  }
  if(x>0&&s>32334&&s<32395){
    const lawn=smooth(32334,32341,s)*smooth(32395,32390,s)
    const turf=smooth(.16,.36,d)*(.123+.22*rough+.027*Math.min(d,5))
    return -.047+mix(natural,turf,lawn)
  }
  if(x>0&&s>33473&&s<33524){
    const lawn=smooth(33473,33486,s)*smooth(33524,33513,s)
    const turf=smooth(1.79,2.34,d)*(.69+.17*rough-.015*Math.min(d,17))
    return -.047+mix(natural,turf,lawn)
  }
  if(s>33620&&s<34182){
    // Fields rise to the right while the left pasture falls away beyond the footpath.
    const run=smooth(33620,33641,s)*smooth(34182,34161,s)
    const riseFromEdge=x<0?smooth(2.02,3.91,d):smooth(.56,2.6,d)
    const bank=smooth(33974,33997,s)*smooth(34073,34053,s)
    const turf=x<0?.345+.59*bank-.021*Math.min(d,17):.44+.063*Math.min(d,16)
    return -.047+mix(natural,riseFromEdge*(turf+.56*rough+.066*Math.cos(.19*s)),run)
  }
  if(x>0&&s>34165&&s<34228){
    const cottage=smooth(34165,34178,s)*smooth(34228,34211,s)
    return -.047+mix(natural,smooth(.55,2.21,d)*(.12+.15*rough+.012*d),cottage)
  }
  if(x>0&&s>34224&&s<34421){
    // The quarry yard sits on a shelf cut into the hill above the A3.
    const yard=smooth(34224,34270,s)*smooth(34421,34407,s)
    const bank=smooth(.64,1.42,d)*(.94+.24*rough)+smooth(1.94,13,d)*1.13
    return -.047+mix(natural,bank,yard)
  }
  if(x<0&&s>36711&&s<36742){
    // The cottage sits below the footway behind the retaining wall.
    const yard=smooth(36711,36715,s)*smooth(36742,36734,s)
    return -.047+mix(natural,-1.59*smooth(1.51,2.61,d)+.18*rough,yard*smooth(23,14,d))
  }
  if(x>0&&s>36630&&s<36778){
    const corner=smooth(36630,36695,s)*smooth(36778,36736,s)
    const crown=smooth(.15,2.64,d)*(1.53+.36*rough)
    return -.047+mix(natural,crown,corner*smooth(12,5,d))
  }
  if(x<0&&s>31961&&s<32189){
    const field=smooth(31961,31979,s)*smooth(32189,32169,s)
    return -.047+mix(natural,smooth(1.65,3.71,d)*(.26+.57*rough+.012*Math.min(d,17)),field)
  }
  if(x<0&&s>=32189&&s<32367){
    // Cut back the grass above the footpath to form the spectator bank.
    const bank=smooth(32189,32198,s)*smooth(32367,32350,s)
    const turf=smooth(1.76,3.48,d)*(.936+rough*.58+.094*Math.cos(.142*s))
    return -.047+mix(natural,turf,bank*smooth(16,7,d))
  }
  if(s>31433&&s<31722){
    // A low field edge at the foot of the slope leaves a clear view north.
    const field=smooth(31433,31464,s)*smooth(31722,31668,s)
    const rise=smooth(x<0?1.74:.41,4,d)*(.21+rough*.47+Math.min(d,16)*(x<0?.032:.012))
    return -.047+mix(natural,rise,field)
  }
  if(x<0&&s>24699&&s<24832){
    const bank=smooth(24700,24711,s)*smooth(24739,24733,s)
    const garden=smooth(24769,24789,s)*smooth(24832,24812,s)
    const rise=smooth(1.5,2.92,d)*(.91+rough)
    return -.047+mix(natural,rise,Math.max(bank,garden))
  }
  return -.047+natural
}

// The two rails in each pair sit level across the ballast. Both
// approaches meet the road flush at the edges of the crossing.
export const railHeight=x=>elevation(49753.66)-.101+(x<0?-.034:.019)*Math.max(0,Math.abs(x)-4)

export function ballast(s,x,d,y){
  const bed=smooth(7.4,2.76,Math.abs(s-tramway(x)))*smooth(.12,1.1,d)*smooth(86,71,d)
  return mix(y,railHeight(x)-.135,bed)
}

export const bankStrips=[-.25,.015,.25,.54,.8,1.22,1.85,2.4,3.3,4.7,6.9,9.6,14,21,30,44,63,90,119]

// The contact patch follows the triangles between strips on the bank.
// Over this first metre the coarser elevation grid has no influence.
function shoulder(s,side,d){
  const w=width(s)
  const at=t=>{
    const x=side*(w+t),y=ground(s,x)
    if(s<=49701||s>=49783)return y
    const level=point(s,x)[1]
    return ballast(s,x,t,level+y)-level
  }
  let i=2
  while(bankStrips[i]<d&&i<bankStrips.length-1)i++
  const a=bankStrips[i-1],b=bankStrips[i]
  return mix(at(a),at(b),clamp((d-a)/(b-a)))
}

// Between Lambfell and the Cronk-y-Voddy crossroads the walking strip
// is flush with the road. Broken white paint marks its inside edge.
export const levelPath=[16481,17554]
export const flushPath=(s,side)=>side>0&&s>levelPath[0]&&s<levelPath[1]
export const pathEdge=(s,side)=>setback(s,side)+.36
export const pathRise=(height,d)=>.014*d*smooth(-.012,0,height)

// Each length of kerb has settled separately. Stone flags have a slight
// crossfall for drainage. The footway dips through the gates at either end.
export function kerbHeight(s,side,from,to){
  const ramp=smooth(from-.687,from+1.184,s)*smooth(to+.63,to-1.28,s)
  if(flushPath(s,side))return -.012+ramp*(.016+.003*Math.sin(s*1.16))
  return .014+ramp*(.086+.009*Math.sin(2.57*s)+.015*Math.cos(.87*s)+.011*Math.sin(.39*s+side))
}

// The raised edge continues along the grass in places, including the
// inside of Sulby Bridge where the footway starts partway along it.
const rightPaths=paths(1).map(([a,b])=>[a===32392?32336:a,b,a])
for(const [a,b] of [[24522,24612],[27127.3,27238],[30008,30164],[30297,30348],[31135,31206],[31213,31240]])
  rightPaths.push([a,b,Infinity])
export const pavingRuns=side=>side<0?paths(-1):rightPaths

export function footwayHeight(s,side){
  const run=paths(side).find(([a,b])=>s>=a-.69&&s<=b+.64)
  if(run)return kerbHeight(s,side,...run)
}

export const racingKerbs=[[49667,49746,-1],[50851,51008,-1]]
export const kerbLength=.914
export const racingHeight=s=>.126+.006*Math.cos(s*1.61)
export const kerbOffset=(s,side)=>.112+.032*Math.sin(s*.76)+.013*Math.cos(s*3.44)+.027*Math.cos(.287*s+side)
export const roadLip=(s,side,town)=>town?.025:.076+.023*Math.cos(s*3.27+side)+.041*Math.sin(s*7.247*side+.14*s)

const kerbRun=(s,side,reach=0)=>pavingRuns(side).find(([a,b])=>s>=a-.69-reach&&s<=b+.64+reach)
function apron(s,x){
  if(x<0&&(s<240||s>=60640))return .002
  if(s>=4399&&s<4436&&x<=-3.99)return .009+.066*clamp((-x-3.99)/1.01)
}

export const pavingTop=(kerb,d)=>kerb.height+.016*Math.max(0,d-kerb.near-.153)

// Sample under the axle first, then at the nearest end within reach.
export function kerbProfile(s,side,reach=0){
  if(mountain(s)){
    for(const [a,b,bank] of racingKerbs)if(side===bank&&s>=a-reach&&s<=b+reach){
      const u=clamp(s,a,b)
      const height=racingHeight(a+kerbLength*Math.floor((u-a)/kerbLength))
      return {near:.037,far:.24,height,painted:true,ds:u-s}
    }
    return
  }
  let run=kerbRun(s,side)
  if(!run&&reach)run=kerbRun(s,side,reach)
  if(!run)return
  const [from,to,flags=from]=run
  const u=clamp(s,from-.69,to+.64),height=kerbHeight(u,side,from,to)
  if(flushPath(u,side))return {near:0,far:pathEdge(u,side),height,flush:true,ds:u-s}
  const near=kerbOffset(u,side)
  return {near,far:flags>from&&u<flags?near+.15:Infinity,height,ds:u-s}
}

// A side road still carries grit but offers much more grip than the
// soft shoulder. The hard lip of a kerb briefly unloads the tyre.
export function vergeLoss(s,x,d){
  const side=Math.sign(x)
  s=station(s)
  if(side<0&&d<channelWidth(s))return .38
  if(apron(s,x)!==undefined)return .16
  const kerb=kerbProfile(s,side)
  if(kerb?.flush)return .22+.78*smooth(kerb.far-.12,kerb.far+.12,d)
  if(kerb&&d<=kerb.far)return .37+.63*smooth(.12,0,Math.abs(d-kerb.near))
  return .16+.84*smooth(.18,1.1,junctionClearance(s,side,d))
}

// Sample the same dropped edge, turnouts and raised kerbs for both the
// visible tread and the suspension. The camber ends at the road edge.
export function wheelRelief(s,x){
  const road=roadRelief(s,x),d=Math.abs(x)-width(s)
  if(d<=0)return road
  s=station(s)
  const side=Math.sign(x)
  // The last ribbon strip falls away over 32 cm. Interpolate between
  // its half-metre vertices, including broken patches at the edge.
  const a=Math.floor(s*2)*.5,b=a+.5
  const lip=mix(roadLip(a,side,urban(a)),roadLip(b,side,urban(b)),(s-a)*2)
  const edge=mix(road,-.129,clamp((d-lip)/.32))
  const base=Math.max(edge,shoulder(s,side,d))
  const kerb=kerbProfile(s,side)
  if(kerb){
    const z=d-kerb.near
    if(kerb.painted)return mix(base,kerb.height,smooth(-.006,.009,z)*smooth(.006,-.009,d-kerb.far))
    if(d>kerb.far)return base
    if(kerb.flush)return Math.max(base,kerb.height+pathRise(kerb.height,d))
    // Round the sharp corner over the width of the contact patch.
    const top=pavingTop(kerb,d)
    return mix(Math.max(road,.001),top,smooth(-.005,.014,z))
  }
  const size=side<0?channelWidth(s):0
  if(size>0&&d<size+.081){
    const h=d<size*.61?mix(-.003,-.023,d/(size*.61)):d<size?
      mix(-.023,-.004,(d/size-.61)/.39):mix(-.004,-.1,(d-size)/.081)
    return Math.max(base,h)
  }
  return apron(s,x)??base
}
