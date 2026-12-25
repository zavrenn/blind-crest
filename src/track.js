import {LENGTH,station,curvature,heading,elevation,position,width,grade} from './course/survey.js'
import {clamp,mix,smooth} from './math.js'
import footprints from './course/buildings.json' with {type:'json'}
import junctions from './course/junctions.json' with {type:'json'}
import woodland from './course/woodland.json' with {type:'json'}

export {curvature,heading,elevation,station,grade,width}
// Buildings visible from the course where there is no mapped outline.
export const buildings=footprints.concat([
  [13316,-14,8.1,10.8,-4,0,2],[13342,-11.6,13.4,8.1,-8,0,2],
  [16314,-10.3,16.7,9.3,4,4,1],
  [22767,18.2,12.5,9.4,-3,0,2],[22802,16,11.9,9.2,1,0,1],
  [22844,18,12.6,8.6,5,0,1],[22913,20.4,13.9,10.5,-9,0,2],
  [23346,-15.6,14.9,9.3,3,0,2],[23576,-13.1,12.6,11.3,-2,0,1],
  [23605,17.6,13.2,12.9,8,0,1],[23684,9.1,12.4,7.7,2,0,2],
  [23723,10.3,8.4,10,-1,9,1],[23739,11.2,10.8,10.5,2,0,2],
  [23752,-10.3,13.2,9.8,3,0,2],[23763,-10,8.8,9.4,1,0,2],
  [23800,9.4,12.7,8.7,3,0,2],[23825,10,13.2,9,1,0,2],
  [23822,-16,13.7,10,7,0,1],[23871,-15.8,15.7,9.3,2,0,2],
  [23891,-17.9,12.7,9.8,-8,0,2],[23916,8.3,17.4,7.6,-1,0,2],
  [23943,12,10.3,7.6,6,0,1],[23960,8.65,11.4,8.7,1,0,2],
  [24044,10.4,20.7,9.2,-2,6,2],[24068,10.6,18.8,8.6,-4,6,2],
  [24086,12.2,11.1,11.1,-1,0,2],[24829,-9.9,7.1,9.46,2,0,1],
  [26359,-10.3,7.2,7.6,2,0,1],[26372,-18.4,14.6,6.7,16,0,2],
  [26617,-16.3,8.4,12.2,24,0,2],[26631,-24.6,4.1,6.8,25,1,1],
  [26823,-10.4,9.8,9.7,-2,0,2],[27003,-23.6,14.8,8.9,6,0,1],
  [27443,13.2,14.6,8.6,-1,0,2],[27457,13.6,11.5,9.1,-1,0,2],
  [27494,-11.2,7.4,8.1,0,0,2],[27501.2,-11.2,7,8.1,0,0,2],
  [27508,-11.2,6.6,8.1,0,0,2],[27517,-10.9,8.9,10.6,0,0,1],
  [27526,9.9,14.7,8.4,0,0,1],[27526,24.5,32,14,1,2,1],
  [27537,-18.1,13.8,9.1,0,2,1],
  [27673.5,-16.9,17.5,7.6,25,0,2],[27685,-12.9,11.1,8.7,11.5,0,2],[27694.8,-10.8,11.4,8.1,6,0,2],
  [27674.1,34.9,11.3,6.8,87,0,2],[27687.9,24,10.4,3.5,-4,0,1],
  [27714.9,11.8,13.4,7.9,4,0,2]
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
  [10688,11408],[12280,12520],[23027,23786],[27423,28230],[30450,31300],[36990,39410],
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
// Paved pull-ins, measured from the edge of the carriageway.
export const forecourts=[[558,589,1,13.6],[8878,8944,1,7.5],[12958,13008,-1,4.3],[13299,13351,-1,5.7],
  [14351,14396,-1,2.36],[14689,14736,1,3.51],[17685,17711,-1,3.8],[17873,17902,-1,3.1],
  [23049,23107,1,12.2],[23140,23183,1,16],[23216,23241,-1,7.4],[23696,23723,-1,9.2],[24132,24191,-1,15.5],
  [26049,26061,-1,5.5],[26651,26666,-1,6.5],[26815,26844,-1,6.9],
  [27501,27526,1,11],[27512,27588,-1,13.4],[27641,27694,-1,15.8],[27641,27668,1,12],[27657,27693,1,16]]

// Cut each side road into the bank itself. Use the same flared mouth
// and skew to keep the trunks and undergrowth out of the carriageway.
const approaches=junctionsBySide.map((roads,i)=>{
  const bins=Array.from({length:Math.ceil(LENGTH/80)},()=>[])
  const aprons=forecourts.filter(([,,side])=>side===(i?1:-1)).map(([a,b,,span])=>[a,b,0,span])
  for(const road of roads.concat(aprons)){
    const [a,b,skew]=road
    const lo=Math.max(0,a+Math.min(0,22*skew)-3)
    const hi=Math.min(LENGTH-1,b+Math.max(0,22*skew)+3)
    for(let i=Math.floor(lo/80);i<=Math.floor(hi/80);i++)bins[i].push(road)
  }
  return bins
})

export function junctionClearance(s,side,d){
  if(d>22)return 4
  const nearby=approaches[side>0?1:0][Math.floor(station(s)/80)]
  let edge=4
  for(const [a,b,skew,span] of nearby){
    if(span){
      // Taper each end of the pull-in back to the carriageway.
      edge=Math.min(edge,Math.max(d-span,d-.24-.91*Math.min(s-a,b-s)))
      continue
    }
    const t=s-d*skew
    edge=Math.min(edge,Math.max(a-t,t-b)+Math.min(1.29,.46*d))
  }
  return Math.max(d-19,edge)
}

const forest=new Uint8Array(LENGTH/20)
for(const [s,kind] of woodland)forest.fill(kind,s/20)
export const wooded=(s,side)=>forest[Math.floor(station(s)/20)]>>(side>0?2:0)&3

export const airFences=[[0,-1,76,.33],[13,1,51,.42],[518,-1,14,.42],[557,1,12,.68],
  [1110,1,11,.19],[1136,-1,7,.47],[2081,-1,12,.39],[2768,-1,12,.32],
  [2807,1,9,.23],[2860,-1,17,.34],[2895,1,8,.34],
  [9770,1,6,.36],[10692,1,9,.47],[13978,-1,6,.3],[14408,1,5,.32],
  [15646,-1,5,.31],[15687,-1,4,.27],[21831,-1,8,.29],
  [22957,-1,47,.34],[24568,-1,5,.47],[24604,-1,1,.5],
  [24718,1,2,.48],[24726,1,1,.43],[26583,-1,30,.45],[26657,-1,1,.63],
  [27611,1,12,.35],[60701,-1,9,.32]]
// Allow for the inflated packs and the projecting faces of the stones.
const backing=[new Float32Array(LENGTH+1),new Float32Array(LENGTH+1)]
for(const [s,side,count,distance] of airFences){
  const end=s+2.05*count
  const edge=backing[side>0?1:0]
  for(let i=Math.max(0,s-6);i<=Math.min(LENGTH,Math.ceil(end)+6);i++){
    // At Ballaugh the stone backing ends square against the ironwork.
    const tail=s===27611?smooth(end+.41,end-.58,i):smooth(end+6,end+1,i)
    const ramp=smooth(s-6,s-1,i)*tail
    edge[i]=Math.max(edge[i],(distance+.71)*ramp)
  }
}
for(const side of backing)side[0]=side[LENGTH]=Math.max(side[0],side[LENGTH])

// Short lengths of raised footway outside the villages, by bank.
const leftPaths=[[15185,15303],[16300,16331],[20486,20508],[23786,27423,.86]]
const rightPaths=[[9467,9584],[10018,10117],[13744,13935,1.23],[14170,14279,1.18],
  [16248,17555,.85],[17555,19218,1.12],[19328,20461,1.18],
  [20697,21019,.87],[21043,22071,.96],[22194,23027,.76],
  [24717,24744,.42],[24853,25016,.46]]

// Blend the space behind the kerb from one path width to the next.
// A joining pavement continues through the transition into a village.
function widening(paths){
  const extra=new Float32Array(LENGTH+1)
  const runs=[...streets.map(([a,b])=>[a,b,1.51]),...paths].sort((p,q)=>p[0]-q[0])
  for(const [j,[a,b,w=0]] of runs.entries()){
    const before=runs[j-1],after=runs[j+1]
    const approach=before?.[1]===a?before[2]:0
    const end=b<LENGTH&&after?.[0]!==b
    for(let i=a;i<=b;i++){
      const start=a?mix(approach,w,smooth(a,a+16,i)):w
      extra[i]=end?start*smooth(b,b-16,i):start
    }
  }
  return extra
}
const leftWidth=widening(leftPaths),rightWidth=widening(rightPaths)
export function setback(s,side){
  const u=station(s),i=Math.floor(u)
  const extra=side<0?leftWidth:rightWidth
  const path=mix(extra[i],extra[i+1],u-i)
  const bridge=Math.max(smooth(2740,2792,u)*smooth(2930,2876,u),
    smooth(27603,27617,u)*smooth(27653,27641,u),
    side>0?smooth(27677,27686,u)*smooth(27719,27712,u):0)
  const inside=side>0?smooth(1060,1110,u)*smooth(1215,1155,u):
    Math.max(smooth(12650,12670,u)*smooth(12749,12727,u),
      smooth(21011,21023,u)*smooth(21094,21068,u))
  const line=u>LENGTH/2?u-LENGTH:u
  const pit=side<0?smooth(-45,0,line)*smooth(185,158,line):0
  const lawn=side>0?2.1*smooth(24517,24542,u)*smooth(24615,24584,u):0
  const base=mix(.57+path+lawn+.13*Math.sin(u*Math.PI*2*1198/LENGTH),.32,Math.max(inside,bridge,pit))
  const edge=backing[side>0?1:0]
  return Math.max(base,mix(edge[i],edge[i+1],u-i))
}
export const stationGarden=s=>2.28+.49*Math.max(0,27679-s)
export const wallEdge=(s,side)=>width(s)+setback(s,side)
export const wallTop=(s,h)=>h+.029*Math.sin(.49*s)+.027*Math.sin(.183*s)+.014*Math.sin(2.04*s)

function uninterrupted(side){
  const runs=[]
  const gaps=junctionsBySide[side>0?1:0].map(([a,b])=>[a,b])
  gaps.push([2806,2848],[41500,43020],[43143,46000],[46112,48500],[48650,49780],[49950,52110],
    [52372,54370],[54500,55340])
  // The bridge plinths replace the pavement up to the two side roads.
  gaps.push([side<0?27617:27635.6,27651])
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

// A dropped kerb at each intersection leaves the way into the side road clear.
function footpaths(runs,side){
  const result=[]
  const areas=[...streets,...runs].sort((p,q)=>p[0]-q[0])
  for(const [u,v] of kerbs(side))for(const [a,b] of areas){
    const start=Math.max(u,a),end=Math.min(v,b)
    if(end<=start+.7)continue
    const last=result.at(-1)
    if(last&&last[1]===start)last[1]=end
    else result.push([start,end])
  }
  return result
}
const leftPaving=footpaths(leftPaths,-1),rightPaving=footpaths(rightPaths,1)
export const paths=side=>side<0?leftPaving:rightPaving
const flags=new Uint8Array(LENGTH)
for(const side of [-1,1])for(const [a,b] of paths(side)){
  for(let i=Math.floor(a);i<b;i++)flags[i]|=side<0?1:2
}
export const paved=(s,side)=>!!(flags[Math.floor(station(s))]&(side<0?1:2))

// Heights of the stonework and hedge above road level, left then right.
// A zero pair leaves the view open across a lawn or forecourt.
const verges=[
  [558,.82,0,0,0],[587,.79,0,.72,0],[630,.52,0,.66,0],[695],
  [3020,.63,1.54,.86,1.92],[3140,0,1.77,0,2.14],[3500,.54,1.03,0,2.21],
  [3660,0,1.73,.46,1.26],[3886,.76,1.42,.56,1.75],[4030,.71,1.04,.43,1.39],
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
  [15957,.68,1.29,0,1.91],
  // Creg Willey's Hill and the open straight at Cronk-y-Voddy
  [16058,.76,2.11,.54,1.41],[16201,.91,1.73,0,2.17],[16268,0,1.81,.66,1.29],
  [16298,.64,0,0,1.24],[16332,.66,1.33,.54,1.19],[16412,0,1.15,0,1.81],
  [16531,.71,1.16,.46,1.28],[16632,0,.87,0,1.16],[16783,0,0,0,.93],
  [16922,0,0,0,0],[17261,0,1.32,.48,1.28],[17364,.66,0,0,1.81],
  [17453,0,1.83,.54,1.04],[17530,.62,0,.71,1.24],[17602,0,1.38,.54,1.09],
  [17685,0,0,0,1.17],[17711,.72,0,0,.94],[17801,.64,1.12,.62,1.24],
  [17873,0,0,.43,1.61],[17902,.61,2.03,0,1.78],[18044,0,1.97,0,1.14],
  // Drinkwater's and Handley's
  [18139,.64,1.85,0,.84],[18307,0,1.45,.47,1.11],[18461,0,1.13,1.11,1.49],
  [18635,.68,1.73,.57,1.16],[18782,0,1.16,0,1.25],[18841,0,.64,0,0],
  [18993,.68,1.11,.65,1.26],[19121,.73,1.76,.52,1.15],[19179,1.12,0,.62,1.36],
  [19251,.97,1.84,.75,0],[19327,0,1.77,0,1.24],[19467,.64,2.11,0,1.91],
  [19629,.59,1.52,0,1.39],[19709,.84,1.16,0,1.36],[19795,.62,1.81,.58,1.45],
  [19955,.55,1.86,.71,2.13],[20151,0,1.48,.64,1.99],[20322,0,1.21,.89,2.13],
  // Barregarrow crossroads, descent and bridge
  [20409,.8,0,.62,1.99],[20458,.59,1.23,0,.91],[20484,.67,0,0,0],
  [20509,0,1.67,0,.92],[20633,0,1.38,.46,1.97],[20713,0,1.83,.7,2.17],
  [20806,0,1.19,0,1.53],[20928,0,1.16,0,1.06],[21005,.81,1.53,.68,1.41],
  [21022,.93,0,.87,0],[21044,1.38,2.08,.66,1.24],[21092,.72,2.31,0,.86],
  [21205,.71,2.03,0,1.12],[21337,.8,1.27,0,0],[21408,0,1.91,0,0],[21508,0,2.21,0,.97],
  [21640,0,2.08,0,1.61],[21774,.61,1.78,.72,1.46],[21824,.93,0,.63,0],
  [21853,.89,1.55,.81,0],[21904,.94,1.29,.75,1.63],[21926,.78,1.93,0,2.13],
  [22071,0,2.1,.8,1.31],[22194,.52,1.85,0,1.79],[22269,0,1.45,0,1.66],
  [22429,0,1.74,0,1.47],[22534,.63,1.49,0,1.84],[22663,.74,1.52,.68,1.24],
  [22719,0,1.71,.59,0],[22752,0,1.63,.48,.96],[22806,0,.72,0,1.18],
  [22896,0,1.67,0,.91],[22911,0,1.48,0,0],[22928,0,1.63,0,.98],
  [22954,0,1.54,1.06,0],[22976,.54,1.32,1.06,0],[23010,0,1.18,1.06,0],
  [23043,0,1.34,0,0],[23069,0,1.21,.74,0],[23106,0,1.14,0,0],
  [23177,.71,1.12,.99,1.52],[23186,.71,1.12,0,0],[23215,0,0,0,0],
  [23221,0,0,1.33,2.38],[23242,.67,1.54,.84,0],[23257,.67,1.54,0,0],
  [23272,.62,1.01,.65,0],[23289,0,1.19,0,0],[23310,.55,.92,.48,0],
  [23322,.68,.97,1.28,2.38],[23355,.67,0,1.28,2.38],[23369,0,0,1.16,0],
  [23377,0,0,0,0],[23383,.66,0,0,0],[23410,0,0,0,0],[23443,1.22,2.05,.86,1.34],
  [23451,1.22,2.05,0,0],[23490,1.22,1.84,.71,1.14],[23509,0,0,.72,1.04],
  [23531,0,0,0,0],[23534,.54,1.28,0,0],[23559,.6,.98,.71,1.28],
  [23567,0,0,0,1.4],[23585,0,1.39,.38,0],[23619,0,0,.68,1.85],
  [23639,0,0,0,0],[23650,.55,1.58,.68,1.66],[23677,0,1.85,0,0],
  [23696,0,0,0,0],[23725,0,1.9,0,0],[23745,0,0,0,2.24],[23769,0,2.04,.81,1.43],
  [23786,0,2.23,0,0],[23837,.54,1.61,.48,1.07],[23865,.61,1.27,.64,0],
  [23888,.75,0,.58,0],[23906,1.04,0,0,0],[23927,.85,0,.67,1.32],[23955,.68,1.22,0,0],
  [23966,0,.86,1.16,1.48],[23986,0,1.13,.87,1.57],[24031,0,1.88,.64,0],[24066,0,2.23,.58,0],
  [24097,.81,2.18,.63,1.31],[24121,1.11,0,.38,1.65],[24132,0,0,.42,1.83],[24179,0,0,0,1.22],
  [24191,0,1.73,0,1.02],[24216,0,0,0,.88],[24268,0,0,0,.68],[24319,0,0,0,1.34],
  [24341,0,0,0,1.94],[24364,0,0,0,2.24],[24384,0,.83,0,2.24],[24400,0,1.11,0,1.32],
  [24411,0,0,0,1.12],[24448,.67,0,0,.83],[24460,.67,1.42,0,.89],[24483,0,.49,.86,0],
  [24517,0,.62,0,.47],[24534,.82,1.83,1.37,0],[24566,.71,0,1.37,0],
  [24578,0,0,1.37,0],[24590,.74,0,1.37,1.96],[24600,.57,.72,1.16,2.05],
  [24606,0,0,1.11,1.82],[24616,0,0,0,1.07],[24622,0,1.31,0,1.07],
  [24674,0,1.14,0,1.19],[24700,0,0,0,1.61],[24706,0,1.06,0,1.61],
  [24717,0,1.14,0,0],[24734,0,0,0,0],[24744,.76,1.94,0,0],
  [24751,.76,1.94,.81,.94],[24765,1.18,2.27,.81,1.92],[24782,1.24,2.46,.56,1.84],
  [24799,1.35,0,0,.87],[24816,0,0,0,.69],[24832,0,0,0,1.23],
  [24840,0,0,.88,1.51],[24852,.82,0,.88,0],[24859,0,2.65,.88,0],
  [24870,0,2.85,0,0],[24878,0,2.93,.84,1.47],[24912,0,2.13,.81,1.82],[24934,.71,1.93,.74,1.92],
  [24962,.56,1.17,.71,1.88],[24969,0,0,.71,1.92],[24983,.67,1.53,0,1.54],
  [24997,.67,1.79,0,0],[25014,.73,1.95,.83,1.37],[25031,.78,2.07,0,0],
  [25039,.78,2.07,.84,2.21],[25076,1.17,1.94,1.18,2.13],[25140,.61,1.85,.82,1.94],
  [25176,.6,1.44,.63,1.21],[25202,.48,.95,.5,1.29],[25222,0,0,.5,1.29],[25252,0,0,.63,1.77],
  [25309,0,0,1.13,2.04],[25346,0,0,1.47,2.5],[25347,.94,0,.63,1.47],
  [25374,.76,0,.66,1.32],[25418,1.07,0,.92,1.82],[25448,1.45,0,1.13,1.98],
  [25488,1.53,2.46,1.24,2.1],[25507,1.45,2.2,0,0],[25517,1.12,2.17,1.01,1.85],
  [25561,1.13,2.51,.86,1.92],[25586,.68,1.47,.91,2.13],[25600,1.24,2.04,1.06,1.94],
  [25653,.66,1.96,.82,2.17],[25688,0,2.21,.81,1.95],[25720,0,2.61,0,1.87],[25770,0,2.13,0,1.97],
  [25817,0,1.93,0,2.24],[25851,0,0,0,1.96],[25865,0,2.49,0,1.29],
  [25921,0,2.71,0,1.08],[25967,0,2.83,0,1.43],[26009,0,2.66,0,1.14],
  [26034,0,2.54,0,.71],[26040,0,.69,0,0],[26051,0,0,0,1.44],
  [26058,0,1.34,0,1.48],[26086,0,1.63,0,2.19],[26131,0,1.44,0,2.31],
  [26174,0,1.85,0,2.42],[26222,0,1.52,0,2.24],[26271,.38,1.93,0,1.82],
  [26313,0,1.68,0,1.42],[26347,.96,1.43,0,1.3],[26355,.86,0,0,1.88],
  [26377,.71,1.12,0,1.64],[26393,0,1.82,0,1.19],[26421,0,1.78,0,1.16],
  [26453,0,1.07,0,1.13],[26482,0,.74,0,1.74],[26517,0,0,0,2.41],
  [26541,0,.82,0,2.61],[26570,0,.79,0,1.98],[26579,0,1.65,0,1.94],[26583,.84,2.43,0,1.84],
  [26626,.87,1.8,0,1.62],[26645,.74,0,0,2.26],[26654,0,0,0,2.01],
  [26669,.53,1.41,0,1.87],[26708,0,1.92,0,1.34],[26748,0,2.13,0,1.76],[26790,0,0,0,2.32],
  [26843,0,1.25,0,1.82],[26874,0,1.97,0,2.33],[26923,.47,1.27,0,1.69],
  [26969,0,1.58,0,1.98],[26996,0,1.14,0,1.63],[27017,0,2.26,0,1.86],
  [27048,0,1.85,0,1.21],[27080,0,1.51,0,.77],[27108,0,2,0,1.14],
  [27135,0,.87,0,1.81],[27179,0,.57,0,2.24],[27231,0,.65,0,1.42],
  [27293,0,.92,0,.97],[27353,0,1.43,0,1.08],[27372,0,1.03,0,1.15],
  [27383,0,2.22,0,1.19],[27393,0,1.28,0,1.89],
  [27423,0,2.42,0,1.23],[27433,0,2.12,0,0],[27463,0,2.48,0,1.99],
  [27481,0,1.19,.74,1.63],[27488,0,0,.74,1.63],[27501,0,0,0,0],
  [27536,0,0,0,1.08],[27563,0,0,0,1.34],[27587,.82,0,0,1.74],
  [27600,.92,0,0,1.13],[27611,.92,0,.83,0],[27650,0,0,0,0],
  [27686,0,0,1.02,0],[27690,0,0,0,0],[27694,0,0,1.01,0],[27714]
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
const obstacles=side=>[[2806,2848,.71],[side<0?27617:27635.6,27641,.32],
  ...airFences.filter(a=>a[1]===side).map(([s,,n,d])=>[s,s+n*2.05,d-.035])]
const leftObstacles=obstacles(-1),rightObstacles=obstacles(1)
export const vergeObstacles=side=>side<0?leftObstacles:rightObstacles
