import {LENGTH,station,curvature,heading,elevation,position,width,grade} from './course/survey.js'
import {clamp,mix,smooth} from './math.js'
import footprints from './course/buildings.json' with {type:'json'}
import junctions from './course/junctions.json' with {type:'json'}
import woodland from './course/woodland.json' with {type:'json'}

export {curvature,heading,elevation,station,grade,width}
// Estimates for the stone and white houses visible beyond Ballig junction.
export const buildings=footprints.concat([
  [13316,-14,8.1,10.8,-4,0,2],[13342,-11.6,13.4,8.1,-8,0,2]
])
export {clamp,mix,smooth,rng,damp} from './math.js'
export const FINISH=LENGTH
export const CREST=1252
export const BRAKE_BOARD=1840
export const TURN_IN=2080
export const BEND_EXIT=2250
export const resurfaced=[[1201.3,22.75],[1506.4,34.71],[1706.5,14.82]]

// Reinstated service crossings. Station, inspection cover offset, skew
// across the lane and settlement in metres. Index by metre because both
// the road mesh and every tyre sample use the same survey.
const crossings=[]
for(const cut of [[13.7,-1.63,.076,.0034],[78.6,1.38,-.14,.0057],[153.1,-1.17,-.209,.0043],
  [203.5,2.12,.165,.0039],[278.2,-2.28,.104,.0058],[364.7,.92,-.095,.0037],[448.2,-1.37,.27,.0053],
  [537.3,2.39,-.116,.0033],[747.9,-2.59,.151,.0038],[829.1,1.6,-.18,.0046],
  [977.2,-2.44,.132,.0042],[1135.4,1.97,.189,.0045],[1314.8,-2.47,-.24,.0057],
  [1436.3,2.1,-.061,.0047],[1618.9,-1.62,-.118,.0054],[1788.1,2.4,.206,.0038],[1840.6,-1.93,-.047,.0049]]){
  for(let i=Math.floor(cut[0])-10;i<cut[0]+10;i++)crossings[i]=cut
}
export const crossingAt=s=>crossings[Math.floor(s)]
// Short wavelengths go through the tyres and the two ends of the
// suspension. Keep them out of the grade used for gravity and grip.
export function roadRelief(s,x){
  const u=station(s)
  if(u<LENGTH-60)return textureHeight(u,x)
  const approach=textureHeight(u-LENGTH,x)
  if(u>=LENGTH-40)return approach
  return mix(textureHeight(u,x),approach,smooth(LENGTH-60,LENGTH-40,u))
}
function textureHeight(s,x){
  const cut=crossingAt(s)
  const d=cut?s-cut[0]+cut[2]*x:0
  const dip=cut?cut[3]*(.31*smooth(3.4,0,Math.abs(d+3.7))-smooth(2.82,0,Math.abs(d))):0
  const wear=.68+.27*Math.sin(s*.087+.69*x)+.19*Math.cos(s*.043-x*1.35)
  const chatter=.00187*Math.sin(s*.892+x)+.00117*Math.cos(s*1.53-x*.72)
  const swell=.00314*Math.cos(.407*s+.632*x)+.00238*Math.sin(.296*s-x)
  return (dip+wear*(swell+chatter))*smooth(4.2,2.79,Math.abs(x))
}

export const surfaceY=elevation
export const bank=s=>-.028*Math.tanh(curvature(s)*238)+.006*Math.sin(station(s)*Math.PI*2*160/LENGTH)
export const camber=(s,x)=>x*bank(s)-.004*x*x

export function point(s,x=0,h=0){
  const edge=width(s)
  return position(s,x,surfaceY(s)+h+camber(s,clamp(x,-edge,edge)))
}

const streets=[[0,2795],[2880,3050],[3590,4610],[5980,6300],[7520,8230],
  [10688,11408],[12280,12520],[22760,24300],[25770,26270],[27200,28230],[30450,31300],[36990,39410],
  [58340,59658],[60100,LENGTH]]
const paving=new Uint8Array(LENGTH)
for(const [a,b] of streets)paving.fill(1,a,b)
export const urban=s=>paving[Math.floor(station(s))]===1
export const mountain=s=>s>=41400&&s<55300

// Side road directions are measured from the outward normal towards
// the direction of travel. End walls and kerbs at the mouth of each road.
export const junctionsBySide=[[],[]]
for(const [s,side,angle,w] of junctions){
  const tan=Math.tan(angle*Math.PI/180)
  const centre=s+tan*width(s)
  const span=Math.min(14,.5*w*Math.hypot(1,tan)+1.5)
  const list=junctionsBySide[side>0?1:0]
  const last=list.at(-1)
  if(last&&centre-span<last[1]&&centre+span>last[0]){
    last[0]=Math.min(last[0],centre-span)
    last[1]=Math.max(last[1],centre+span)
  }else list.push([centre-span,centre+span,tan])
}
const forest=new Uint8Array(LENGTH/20)
for(const [s,kind] of woodland)forest.fill(kind,s/20)
export const wooded=(s,side)=>forest[Math.floor(station(s)/20)]>>(side>0?2:0)&3

export const airFences=[[0,-1,76,.33],[13,1,51,.42],[518,-1,14,.42],[557,1,12,.68],
  [1110,1,11,.19],[1136,-1,7,.47],[2081,-1,12,.39],[2768,-1,12,.32],
  [2807,1,9,.23],[2860,-1,17,.34],[2895,1,8,.34],
  [9770,1,6,.36],[10692,1,9,.47],[13978,-1,6,.3],[14408,1,5,.32],
  [15646,-1,5,.31],[15687,-1,4,.27],[60701,-1,9,.32]]
// Allow for the inflated packs and the projecting faces of the stones.
const backing=[new Float32Array(LENGTH+1),new Float32Array(LENGTH+1)]
for(const [s,side,count,distance] of airFences){
  const end=s+2.05*count
  const edge=backing[side>0?1:0]
  for(let i=Math.max(0,s-6);i<=Math.min(LENGTH,Math.ceil(end)+6);i++){
    const ramp=smooth(s-6,s-1,i)*smooth(end+6,end+1,i)
    edge[i]=Math.max(edge[i],(distance+.71)*ramp)
  }
}
for(const side of backing)side[0]=side[LENGTH]=Math.max(side[0],side[LENGTH])

// Distance from asphalt to the face of the nearest wall. Ease the
// pavement into the village and drop to a narrow verge at each bridge.
const footway=new Float32Array(LENGTH+1)
for(const [a,b] of streets){
  for(let i=a;i<=b;i++)footway[i]=(a?smooth(a,a+16,i):1)*(b<LENGTH?smooth(b,b-16,i):1)
}

// Paved pull-ins, measured from the edge of the carriageway.
export const forecourts=[[8878,8944,1,7.5],[12958,13008,-1,4.3],[13299,13351,-1,5.7],
  [14351,14396,-1,2.36],[14689,14736,1,3.51]]

// Short lengths of raised footway outside the villages, by bank.
const leftPaths=[[15185,15303]]
const rightPaths=[[9467,9584],[10018,10117],[13744,13935,1.23],[14170,14279,1.18]]
export const paths=side=>side<0?leftPaths:rightPaths
const pathWidth=new Float32Array(LENGTH+1)
for(const [a,b,extra] of rightPaths){
  if(!extra)continue
  for(let i=a;i<=b;i++)pathWidth[i]=extra*smooth(a,a+14,i)*smooth(b,b-16,i)
}
export function setback(s,side){
  const u=station(s),i=Math.floor(u)
  const town=mix(footway[i],footway[i+1],u-i)
  const bridge=smooth(2740,2792,u)*smooth(2930,2876,u)
  const inside=side>0?smooth(1060,1110,u)*smooth(1215,1155,u):
    smooth(12650,12670,u)*smooth(12749,12727,u)
  const line=u>LENGTH/2?u-LENGTH:u
  const pit=side<0?smooth(-45,0,line)*smooth(185,158,line):0
  const base=mix(.57+1.51*town+.13*Math.sin(u*Math.PI*2*1198/LENGTH),.32,Math.max(inside,bridge,pit))
  const edge=backing[side>0?1:0]
  const path=side>0?mix(pathWidth[i],pathWidth[i+1],u-i):0
  return Math.max(base+path,mix(edge[i],edge[i+1],u-i))
}
export const wallEdge=(s,side)=>width(s)+setback(s,side)
export const wallTop=(s,h)=>h+.029*Math.sin(.49*s)+.027*Math.sin(.183*s)+.014*Math.sin(2.04*s)

function uninterrupted(side){
  const runs=[]
  const gaps=junctionsBySide[side>0?1:0].map(([a,b])=>[a,b])
  gaps.push([2806,2848],[41500,43020],[43143,46000],[46112,48500],[48650,49780],[49950,52110],
    [52372,54370],[54500,55340])
  if(side<0)gaps.push([0,246],[4399,4436],[60620,LENGTH])
  gaps.sort((a,b)=>a[0]-b[0])
  let start=0
  for(const [a,b] of [...gaps,[LENGTH,LENGTH]]){
    if(a>start+.55)runs.push([start,a])
    start=Math.max(start,b)
  }
  return runs
}
const leftKerbs=uninterrupted(-1),rightKerbs=uninterrupted(1)
export const kerbs=side=>side<0?leftKerbs:rightKerbs

// Heights of the stonework and hedge above road level, left then right.
// A zero pair leaves the view open across a lawn or forecourt.
const verges=[
  [3020,.63,1.54,.86,1.92],[3140,0,1.77,0,2.14],[3500,.54,1.03,0,2.21],
  [3660,0,1.73,.46,1.26],[3886,.76,1.42,.56,1.75],[4031,.71,1.04,.43,1.39],
  [4153,0,0,.42,1.89],[4235,.69,0,.41,2.31],[4306,.56,1.25,0,0],
  [4364,0,0,0,0],[4392,0,0,.43,1.12],[4437,.57,1.19,.43,1.36],
  [4610,.71,2.11,0,2.12],[4745,.86,0,.52,1.42],[4970,.76,0,0,1.78],
  [5140,.51,1.23,0,1.55],[5402,0,1.48,.42,1.79],[5619,.53,1.46,0,1.24],
  [5792,0,2.02,0,1.17],[5927,.83,0,0,0],[6058,.56,1.07,0,0],
  [6136,.62,1.12,.48,1.94],[6312,0,1.53,.48,1.64],[6498,0,1.97,.66,1.02],
  [6626,.45,1.81,.78,1.32],[6820,.84,1.22,.62,0],[7022,.72,0,0,1.19],
  [7164,.53,2.03,0,1.36],[7368,.58,1.34,.49,1.91],[7577,0,0,0,1.98],
  [7695,0,0,.42,1.37],[7762,0,0,0,0],[7900,0,1.15,.45,1.74],
  [8060,0,1.87,0,1.92],[8230,.76,1.42,0,1.74],[8416,.73,0,0,1.87],
  [8625,.64,0,.51,1.19],[8835,.69,1.36,.68,0],[8878,.84,1.24,0,0],
  [8944,.72,1.31,0,2.15],[9118,.67,2.04,0,1.82],[9204,.89,0,0,2.46],
  [9368,.68,1.27,.61,2.11],[9474,.78,0,0,1.52],[9590,.65,1.21,.48,2.16],
  [9702,.73,0,0,1.7],[9855,.6,1.69,0,1.49],[10002,.72,0,0,2.35],
  [10108,.68,1.33,.46,1.79],[10241,.91,1.85,.58,1.64],[10355,0,2.12,0,2.24],
  [10516,.53,1.63,.74,1.46],[10643,.82,0,.68,1.31],[10690,.89,0,0,0],
  [10755,.59,1.1,0,1.08],[10841,.73,0,0,0],[10907,.76,0,.51,1.24],
  [11010,0,0,.59,1.82],[11052,.72,0,.43,1.74],[11108,.71,1.43,0,2.23],
  [11270,.62,1.28,0,0],[11348,0,0,.59,1.52],[11390,.66,1.34,.71,1.49],
  [11502,.83,0,.62,1.67],[11609,0,1.77,0,2.19],[11765,.65,1.93,.68,1.25],
  [11915,.76,0,0,1.86],[11969,.56,1.94,0,1.47],[12166,.75,1.34,0,2.09],
  [12273,.83,0,.62,1.32],[12332,.74,0,.43,1.14],[12380,.68,0,0,.97],
  [12410,0,0,0,2.02],[12466,.68,0,0,2.31],
  // Ballig and Doran's Bend
  [12535,.76,2.08,.41,1.91],[12666,1.31,2.41,0,1.68],[12734,.68,1.67,.59,2.17],
  [12858,.56,1.08,.47,2.24],[12958,0,0,0,2.34],[13008,.65,1.36,0,2.15],
  [13117,.57,2.16,.73,1.32],[13248,.7,1.32,.8,0],[13299,0,0,.71,0],
  [13351,.71,1.69,.81,1.27],[13464,.58,2.28,.57,1.13],[13618,.51,1.54,.78,1.92],
  // Laurel Bank and the wooded valley above the River Neb
  [13744,.92,2.21,.38,1.52],[13935,1.02,1.91,0,2.17],[14038,.59,2.32,.74,1.62],
  [14170,.83,0,.53,1.34],[14231,.47,1.03,.93,0],[14295,0,1.66,.81,1.91],
  [14351,0,0,.67,1.18],[14396,1.09,2.24,0,1.83],[14583,.86,1.95,.73,1.36],
  [14642,.5,2.64,0,0],[14736,.66,2.34,.57,1.65],[14841,.7,1.47,.89,2.07],
  [15043,.53,1.78,.75,1.53],[15185,0,1.12,.58,2.19],[15303,.51,1.27,.91,1.78],
  [15437,.63,1.14,1.04,2.32],[15510,.88,1.94,.6,0],
  // Glen Helen to Sarah's Cottage
  [15600,.84,0,.6,0],[15633,.62,1.31,.57,1.14],[15674,.84,1.53,.73,2.38],
  [15730,.89,0,.57,2.45],[15814,.65,1.94,.98,2.28],[15892,.76,0,.44,2.26],
  [15957,.68,1.29,0,1.91],[16058]
]

function limits(side){
  const runs=[],k=side<0?1:3
  let i=0
  for(const [a,b] of kerbs(side)){
    for(let s=a;s<b;){
      while(verges[i]?.[0]<=s)i++
      const end=Math.min(b,verges[i]?.[0]??b)
      const edge=verges[i-1]
      if(edge?.[k]===undefined)runs.push([s,end,.93+.22*Math.sin(a*.13)])
      else if(edge[k]||edge[k+1])runs.push([s,end,edge[k],edge[k+1]])
      s=end
    }
  }
  return runs
}
const leftWalls=limits(-1),rightWalls=limits(1)
export const boundaries=side=>side<0?leftWalls:rightWalls

export const boards=[1815,1865,1915,1965,2015,2065]
const obstacles=side=>[[2806,2848,.71],...airFences.filter(a=>a[1]===side).map(([s,,n,d])=>[s,s+n*2.05,d-.035])]
const leftObstacles=obstacles(-1),rightObstacles=obstacles(1)
export const vergeObstacles=side=>side<0?leftObstacles:rightObstacles
