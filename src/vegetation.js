import * as T from 'three'
import {Batch,color,TAU} from './geometry.js'
import {width,point,heading,rng,smooth,urban,paved,forecourts,mountain,channelWidth,wooded,cleared,wallEdge,boundaries,boards,vergeObstacles,junctionClearance,buildings,peelGroups,jubileeOak} from './track.js'
import {bankReach} from './course/survey.js'
import {tree,branchRange} from './trees.js'
import {foliage} from './pasture.js'
import {botany} from './botany.js'
import {landPoint} from './terrain.js'

// A gust travels inland. Stem bases stay planted and seed heads lean
// further than leaves. The same wave reaches the gorse a little later.
export function bend(material,clock,flex,rooted=true){
  material.userData.sway=[flex,rooted]
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey()
  // Ivy and crowns share the instanced program from the first frame.
  // Changing the stiffness or anchor should not compile a new shader.
  const wake=flex>=.1
  material.customProgramCacheKey=()=>key+(wake?'-wake':'-sway')
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer)
    shader.uniforms.windTime=clock
    // A short pressure pulse runs down the verge behind each bike.
    // Only the soft grasses bend appreciably in the slipstream.
    if(wake)shader.uniforms.wakes=clock.wakes
    shader.uniforms.flex={value:flex}
    shader.uniforms.rooted={value:rooted}
    shader.vertexShader='uniform float windTime,flex; uniform bool rooted; uniform vec4 wakes[4];\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      mat4 placement=modelMatrix;
      #ifdef USE_INSTANCING
        placement*=instanceMatrix;
      #endif
    `)
    if(!material.isMeshDepthMaterial)shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      // Nearby crowns share soil and exposure but vary in leaf age.
      // Anchor both the larger patches and individual tints in world space.
      vec2 patchAt=rooted?(placement*vec4(position,1.)).xz:placement[3].xz;
      float growth=.57*sin(dot(patchAt,vec2(.037,.061)))+.43*sin(dot(patchAt,vec2(.117,-.051)));
      float warmth=sin(dot(patchAt,rooted?vec2(.45,.32):vec2(1.37,2.61)));
      vColor.rgb*=vec3(1.+.21*warmth,1.+.049*warmth,1.-.18*warmth)*(1.+.18*growth);
    `)
    shader.vertexShader=shader.vertexShader
    .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 field=(placement*vec4(position,1.)).xz;
      float front=dot(field,vec2(.83,.52))-windTime*3.7;
      float phase=.93*front+1.53*sin(.43*field.y+.114*front);
      float breeze=.58+.3*sin(phase)+.21*sin(front*2.08+.35*phase);
      float flutter=.114*sin(dot(field,vec2(4.9,3.7))-windTime*11.4+phase);
      // All four atlas cells grow from a fixed stem, including on a bough.
      float weight=fract(uv.y*2.);
      float travel=flex*weight*weight*(breeze+flutter);
      transformed+=inverse(mat3(placement))*vec3(.84*travel,-.31*travel*abs(breeze),.53*travel);
      ${!wake?'':`
      vec2 gust=vec2(0.);
      for(int i=0;i<4;i++){
        vec2 delta=field-wakes[i].xy;
        if(dot(delta,delta)>625.)continue;
        float speed=max(.01,length(wakes[i].zw));
        vec2 along=wakes[i].zw/speed, across=vec2(-along.y,along.x);
        float side=dot(delta,across);
        float t=-dot(delta,along)/speed-.017*abs(side);
        if(t<=0.||t>.31)continue;
        float jet=(1.-smoothstep(1.,4.,abs(side)))*pow(speed/70.,2.);
        float pulse=sin(t*17.)*(1.-smoothstep(.075,.31,t));
        gust+=jet*pulse*(.57*along+sign(side)*across);
      }
      transformed.xz+=.18*weight*weight*gust;
      transformed.y-=.073*weight*weight*dot(gust,gust);
      `}
    `)
  }
}

function spray(b,p,w,h,angle,tilt,c,shadow,variant,rnd,slope){
  const [x,y,z]=p, dx=w*.5*Math.cos(angle), dz=w*.5*Math.sin(angle)
  const tx=Math.sin(angle)*tilt,tz=-Math.cos(angle)*tilt
  const radius=.84+rnd()*.3
  const l=.23*(2*rnd()-1)*h
  const u=.5*(variant%2),v=.5-.5*Math.floor(variant/2)
  const rise=slope?dx*slope.x+dz*slope.z:0
  b.quad([x-dx*radius,y-rise*radius,z-dz*radius],[x+dx*radius,y+rise*radius,z+dz*radius],
    [x+dx+tx,y+h+l+rise,z+dz+tz],[x-dx+tx,y+h-l-rise,z-dz+tz],
    c,.498,.498,u+.001,v+.001,c.clone().multiplyScalar(shadow))
}

// The woody interior keeps a hedge opaque in silhouette. A longer wave
// follows the bank under the hedge, with much smaller breaks in its crown.
function hedgerow(core,leaves,side,lo,hi,stone,high,rand){
  const bank=side<0&&lo>=1703&&hi<=2075
  const wild=bank||!urban((lo+hi)*.5)&&(hi<=22663||lo>=23027&&hi<=23786||lo>=24142)
  const clipped=side<0&&(lo>=29104&&hi<=29127||lo>=32534&&hi<=32608||lo>=33095&&hi<=33102||lo>=33175&&hi<=33194||lo>=36482&&hi<=36672)
  const variation=clipped?.11:wild?1:.28
  const paling=side<0&&(lo>=24622&&hi<=24700||lo>=27135&&hi<=27353)
  const reach=bank?.09:(stone||paling)?.53:.088
  const base=stone?stone-.15:-.17
  // Tuck the distance boards into the hedge and keep the approach clear.
  const recess=s=>bank?boards.reduce((d,t)=>Math.max(d,.91*smooth(t-12,t-1,s)*smooth(t+2.5,t+.52,s)),0):
    side<0&&s>32533&&s<32540?1.23*Math.min(1,(32540-s)/3):
    side<0&&s>29532&&s<29541?.89*Math.min(1,(s-29532)/3,(29541-s)/2):0
  const pt=(s,d,h)=>point(s,side*(wallEdge(s,side)+reach+d+recess(s)+(bank?.086*h:0)),h)
  const top=s=>high+(bank?.59*Math.cos(.117*s)+.23*Math.sin(.533*s):0)+variation*(.16*Math.sin(.389*s)+.086*Math.sin(1.41*s+side)+.069*Math.sin(3.71*s)
    +.32*Math.max(0,Math.sin(s*.217+side)+.3*Math.cos(.61*s))**3)
  const n=Math.ceil((hi-lo)/.33)
  const ridge=new Float32Array((n+1)*3)
  const tint=color(0x889c55),shadow=color(0x384624)
  const glen=side>0&&lo>=15709&&hi<=15967
  const leaf=color(glen?0x95aa81:wild?0xb5cf74:0xb2cf85)
  let last
  for(let j=0;j<=n;j++){
    const s=lo+(hi-lo)*j/n,h=top(s)
    const d=.118+.072*Math.cos(s*2.7)
    const row=[pt(s,d,-.32),pt(s,d-.054,h-.29),pt(s,d+.093,h-.124),pt(s,.92,h-.166),pt(s,1.19,-.32)]
    ridge.set(row[2],j*3)
    if(!j||j===n){
      core.quad(row[0],row[4],row[3],row[2],tint,1,h+.32,s,0,shadow)
      core.quad(row[0],row[2],row[1],row[0],tint,.19,h+.32,s,0,shadow)
      // Sprigs wrap the exposed ends at gateways and steps in the hedge.
      const tip=rng(Math.round(7919*s)+side)
      for(let y=-.12;y<h-.25;y+=.49)for(const u of [.32,.83])
        spray(leaves,pt(s+(j?.09:-.09),u,y),.87,Math.min(.76,h-y),heading(s)+.38*(tip()-.5),.08,leaf,.52,tip()*4|0,tip)
    }
    if(last)for(let k=0;k<4;k++){
      const c=tint.clone().multiplyScalar((.67+.6*rand())*(k===2?1.6:1))
      core.quad(last[k],row[k],row[k+1],last[k+1],c,.42,k===0?high:1,s,0,k===0?shadow:c)
    }
    last=row
    if(j===n)break
    const size=.55+rand()*.41
    const flush=.5+.29*Math.sin(s*.67+side)+.21*Math.sin(s*.18)
    const shade=leaf.clone().lerp(color(0xe6d289),flush*(bank?.23:.67)).multiplyScalar((bank?1.17:.76)+.51*rand()+.27*flush)
    if(glen)shade.lerp(color(0x667b64),.62)
    const a=heading(s)-side*Math.PI/2
    for(let y=base;y<h-.37;y+=.51){
      // Stagger the shoots across the face, with longer new growth
      // spilling out of the unclipped upper branches.
      const shoot=variation*Math.sin(5.16*s+11.3*y)
      spray(leaves,pt(s+.13*shoot,d-.13+.088*shoot,y+.163*shoot),size*1.24,
        Math.min(size,h-y+.04),a+rand()-.5,.12+.093*shoot,shade,.51,rand()*4|0,rand)
    }
    if(glen&&s>15816&&s<15876&&Math.sin(s*.391)+.39*Math.sin(s*1.14)>.18){
      const bud=rng(Math.round(s*1007)),pink=color(0xbd65f4).multiplyScalar(2.53)
      pink.b*=2.37
      for(let i=0;i<9;i++){
        const y=h-.84+.89*bud()
        spray(leaves,pt(s+.38*bud(),d-.23,y),.16+.17*bud(),.18+.2*bud(),
          a+bud()-.5,.06,pink,.43,bud()*4|0,bud)
      }
    }
    if(side<0&&(s>23828&&s<23877||s>26036&&s<26049)&&Math.sin(s*1.23)+.57*Math.sin(s*.74)>.12){
      const petals=color(Math.cos(s*.53)>.5?0xffca5b:Math.sin(s*1.47)>.2?0xfe7398:0xd74854).multiplyScalar(2.5)
      for(let i=0;i<6;i++){
        const y=h-.69*rand()-.23
        spray(leaves,pt(s+.31*rand(),d-.19,y),.16+.22*rand(),.23+.14*rand(),a+rand()-.5,.08,petals,.69,rand()*4|0,rand)
      }
    }
    for(let i=0;i<3;i++){
      const u=.28+rand()*.84
      spray(leaves,pt(s,u-.145,h-.42),size,.43+rand()*.26*variation,a+i*2.19,.19,shade,.34,rand()*4|0,rand)
    }
    // Thin bramble canes arch out over the clipped face in patches.
    // Anchor them above the woody core and away from the road edge.
    if(wild&&flush>.65&&j%2===0&&wallEdge(s,side)-width(s)>.76){
      const cane=rng(317*side+Math.round(913*s))
      for(let i=0;i<3;i++)spray(leaves,pt(s,.03,h-.19),.43+.26*cane(),.27+.48*cane(),
        a+i*1.84,.24,shade,.48,cane()*4|0,cane)
    }
  }
  return ridge
}

// Some narrow lanes have a closed canopy on one bank only.
const avenues=[
  [1015,1310],[1650,2110],[3075,3275],[3530,4020],[4150,4340],[4480,5090],
  [6760,7310,-1],[8020,8260],[8416,8625,1],[8885,9225,-1],[9120,9580,1],
  [9685,9810],[9926,10260,-1],[10026,10580,1],[10293,10521,-1],
  [10927,11218,1],[11119,11272,-1],[11394,11813],[11876,12045,1],
  [12038,12322],[12418,12533,1],[12535,12865],[12865,13113,1],
  [13057,13248,-1],[13356,13538,-1],[13419,13571,1],[13618,14207,-1],
  [13948,14198,1],[14408,15510,-1],[15402,15524,1],[15645,15766],[15952,16097,-1],
  [16073,16268,1],[16420,16588,-1],[17326,17449,-1],[17586,17674,1],[17891,18022],
  [18122,18261,-1],[18834,19080],[19662,19918],[19991,20207],[20315,20443,1],
  [20605,20808],[20923,21062],[21093,21173,-1],[21322,21404],
  [21508,21640,-1],[21640,21983],[22026,22221],[22530,22671],[22841,22894,-1],
  [23179,23185,1],[23448,23507,-1],[23627,23639,1],[23655,23694,-1],[23724,23746,-1],[23764,23785,1],[23839,23895,1],
  [23943,23981,-1],[23955,24022,1],[23988,24143,-1],[24096,24172,1],
  [24534,24575,-1],[24596,24606],[24620,24667,-1],[24744,24804,-1],[24852,24955,-1],
  [24934,24995,1],[24986,25038,-1],[25038,25183],[25183,25245,1],[25336,25361,1],
  [25428,25515],[25515,25584,-1],[25583,25829],[25829,25867,1],
  [25987,26036,-1],[26059,26121],[26121,26398,-1],[26201,26289,1],[26317,26386,1],
  [26585,26651,-1],[26650,26790],[26611,26650,1],[26790,27042,1],
  [26845,26972,-1],[27017,27051,-1],[27091,27134,-1],[27385,27423],
  [27423,27485,-1],[27465,27496,1],[27571,27600,-1],[27581,27626,1],
  [27848,27998,-1],[27853,27903,1],[27925,27977,1],[28011,28054,-1],[28152,28244],[28230,28345,1],
  [28345,28453,1],[28367,28409,-1],[28710,28809,-1],[28754,28799,1],
  [28848,29089,-1],[28980,29113,1],[29167,29324,-1],[29141,29353,1],
  [29358,29437,-1],[29431,29483,1],[29531,29674,1],[29578,29591,-1],[29718,29772,1],
  [30254,30349,-1],[30336,30448,1],[30490,30568],[30718,30755,1],[30782,30872],[31082,31240,-1],[31239,31315,-1],[31321,31434],
  [32744,32772,-1],[32789,32844,-1],[32860,32936,-1],[32954,33084,-1],
  [34412,34514,1],[34420,34480,-1],[34521,34579,1],[34671,34711,-1],[34679,34830,1],
  [34727,34937,-1],[34842,35045,1],[35041,35118,-1],[35204,35268],[35264,35355,-1],
  [35351,35471,1],[35352,35427,-1],[35485,35671,1],[35514,35566,-1],[35668,35808,1],
  [36272,36443,1],[36726,36790]
]
const roadsideTypes=12,woodlandTypes=6,oldOak=roadsideTypes+woodlandTypes

// Build the verge with the road on the worker. The shared tree models
// stay on the renderer, so only their placement needs to travel with it.
export function planting(section,from,to,heights){
  const trees=[]
  const rand=rng(1012+from*9341),cover=rng(12782+from*74)
  const scrub=new Batch(),grass=new Batch(),leaves=new Batch(),core=new Batch()
  const green=color(0x9faf78),gold=color(0xffde87),dark=color(0x97a799)
  const jitter=()=>2*rand()-1
  const clump=(batch,p,w,h,shade,n,slope,bloom=1)=>{
    const a=rand()*TAU
    // Short grass bends over its height, even on a broad patch of bank.
    const reach=batch===grass?Math.min(w,h):w
    for(let i=0;i<n;i++){
      const head=[p[0]+w*.11*jitter(),p[1]+h*.07*jitter(),p[2]+w*.11*jitter()]
      if(slope)head[1]+=(head[0]-p[0])*slope.x+(head[2]-p[2])*slope.z
      spray(batch,head,w*(.72+.48*rand()),h*(.84+.35*rand()),a+i*2.19,jitter()*reach*.36,shade,batch===grass?.36:.235,rand()*4*bloom|0,rand,slope)
    }
  }
  const local=buildings.filter(([s])=>s>from-45&&s<to+45)
  for(const side of [-1,1]){
    const obstacles=vergeObstacles(side).filter(([a,b])=>a<to&&b>from)
    const clear=(s,d,pad=.5)=>junctionClearance(s,side,d)>pad
    const field=(s,d,h=0)=>{
      const p=landPoint(heights,s,side*(width(s)+d))
      p[1]+=h
      return p
    }
    // Let the roots follow the bank across the width of each spray.
    // Estimate the tangent over the footprint, including the road grade.
    const along=new T.Vector3(),across=new T.Vector3(),end=new T.Vector3()
    function bank(s,d){
      along.fromArray(field(s+.5,d)).sub(end.fromArray(field(s-.5,d)))
      across.fromArray(field(s,d+.5)).sub(end.fromArray(field(s,d-.5)))
      const n=along.cross(across)
      if(Math.abs(n.y)<.1)return
      return n.multiplyScalar(-1/n.y).clampScalar(-.8,.8)
    }
    // Wind from the same direction as the moving grass meets the
    // uphill face. The downhill lee shelters taller, flowering growth.
    function exposure(root,slope){
      const uphill=slope?.83*slope.x+.52*slope.z:0
      return smooth(224,376,root[1])*(.47+.53*smooth(-.21,.19,uphill))
    }
    const room=(s,x,pad)=>local.every(([u,y,w,h])=>
      Math.abs(u-s)>w/2+pad||Math.abs(y-x)>h/2+pad+.7)
    const within=(runs,s)=>runs.some(([a,b,bank])=>s>a&&s<b&&(!bank||bank===side))
    // The road sits below the brow of the gardens. Leave the mapped
    // entrances open and keep foliage away from pit lane and the tower.
    for(let s=from+rand()*3;s<to;){
      const forest=wooded(s,side)
      const clearing=cleared(s,side)
      const pits=(s<253||s>60600)&&side<0
      const cemetery=side>0&&s>116&&s<369
      const dense=forest||cemetery||within(avenues,s)
      const town=urban(s)
      const spacing=dense?5.8:town?15:24
      const distance=dense?3.1+rand()*6.5:town?4.1+rand()*10:1.95+rand()*11
      const d=Math.min(distance,bankReach(s,side)-width(s)-.5)
      const x=side*(width(s)+d)
      if(!clearing&&!pits&&clear(s,d,1.1)&&!mountain(s)&&room(s,x,.9)&&(!town||dense||rand()>.21)){
        const scale=Math.max(d<7?.98:.8,(dense?.92:.56)+rand()*.57)
        const shape=scale*(.79+rand()*.37)
        const angle=rand()*TAU
        const variant=Math.floor(rand()*roadsideTypes)
        // Ivy persists in sheltered runs, sometimes outlasting the crown.
        const shade=(dense?.41:.14)+.19*Math.sin(.078*s+side)+.16*Math.cos(.032*s)
        const ivy=!town&&cover()<shade
        const bare=ivy&&variant>5&&cover()<.095
        trees.push({variant,position:field(s,d,-.45),shape,scale,angle,ivy,bare})
      }
      s+=spacing*(.56+rand()*.86)
    }
    // Wind-pruned thorn trees below the cottage and above the cutting.
    if(from<54880&&to>54745){
      for(const [s,x,variant,size] of [[54752,9.24,13,.55],[54763,8.92,15,.34],[54783,-9.7,12,.45],[54823,-11.6,16,.33]]){
        if(Math.sign(x)===side&&from<=s&&s<to)
          trees.push({variant,position:field(s,Math.abs(x)-width(s),-.24),shape:size*1.08,scale:size,angle:s})
      }
    }
    if(side>0&&from<=jubileeOak[0]&&to>jubileeOak[0]){
      const [s,x]=jubileeOak
      trees.push({variant:oldOak,position:point(s,x,.098),shape:1.14,scale:1.02,angle:1.37})
    }
    // The car park and the seating lie below the mature trees around
    // the two churchyards. Leave the line of sight up to the tower open.
    if(from<3025&&to>2773){
      for(const [s,bank,d,size,k] of [
        [2777,-1,4.12,1.37,6],[2797,-1,4.51,1.16,3],[2808,-1,3.84,1.35,8],
        [2819,-1,6.02,1.08,5],[2822,1,8.13,1.2,11],[2826,1,7.2,1.4,5],
        [2831,-1,5.15,1.24,6],[2827,-1,9.84,1.3,4],
        [2854,-1,8.31,1.6,3],[2860,-1,9.42,1.37,2],[2873,-1,8.46,1.53,6],
        [2882,-1,9.23,1.36,4],[2896,-1,10.09,1.24,0],
        [2958,-1,5.71,1.29,6],
        [2971,-1,4.33,1.18,8],[2865,1,4.35,1.13,5],[2882,1,3.94,1.23,4]
      ]){
        if(s<from||s>=to||bank!==side)continue
        trees.push({variant:k,position:field(s,d,-.39),shape:size,scale:size,angle:s,ivy:k>=6})
      }
      for(const [s,bank,d,size,k] of [
        [2776,1,12.8,1.4,0],[2784,1,24.42,1.12,3],[2800,1,24.38,1.47,3],[2824,1,18.23,1.23,1],
        [2820,-1,15.3,1.41,2],[2831,-1,20.5,1.15,3],[2848,-1,22.4,1.68,2],
        [2851,-1,31.2,1.47,1],[2854,-1,16.2,1.42,3],[2861,-1,25.4,1.46,2],
        [2857,-1,17.3,1.36,2],[2868,-1,17.8,1.69,1],[2883,-1,15.3,1.21,0],
        [2867,-1,38.25,2,4],[2871,-1,48.12,1.84,1],[2888,-1,31.24,1.66,4],
        [2893,-1,19.1,1.12,2],[2904,-1,24.2,1.28,4],[2912,-1,19.16,1.52,2],
        [2918,-1,23.17,1.43,1],[2949,-1,12.46,1.67,5],
        [2962,-1,10.74,1.57,1],[2973,-1,14.62,1.28,2],
        [2861,1,10.6,1.41,3],[2870,1,9.6,1.04,0],[2887,1,12.5,1.38,1]
      ]){
        if(s<from||s>=to||bank!==side)continue
        trees.push({variant:roadsideTypes+k,position:field(s,d,-.35),shape:size,scale:size,angle:s})
      }
      if(side>0)for(let s=Math.max(2857,from);s<Math.min(3025,to);s+=.72){
        clump(leaves,field(s,3.21,.06),2.46,1.85+rand()*2,green,7)
        clump(leaves,field(s,5.44,.21),4.09,2.3+rand()*3.23,dark,6)
      }
    }
    if(side>0){
      for(const [s,d,scale,variant] of [
        [24246,5.13,.64,3],[24263,7.9,.58,2],[24309,12,.35,1],
        [24366,4.65,1.08,3],[24429,8,.57,5],[24463,8,.57,5]
      ])if(s>=from&&s<to)trees.push({variant,position:field(s,d,-.44),shape:.96,scale,angle:s})
      for(let s=Math.max(24240,from);s<Math.min(24363,to);s+=.69){
        if(s>24287&&s<24301)continue
        clump(leaves,field(s,2.47+Math.sin(s)*.37,.07),1.68,1.32+Math.sin(s*.29)*.36,green,5)
      }
    }
    if(side<0&&from<=24403&&to>24403)
      trees.push({variant:3,position:field(24403,3.2,-.32),shape:.97,scale:1.05,angle:2.8})
    for(const [s,bank,d,scale] of [[24599,-1,3.42,.86],[24603,1,3.7,1.04],[24722,1,8.3,.57],[24820,-1,4.4,.97],[24823,1,21,1.33],[24839,1,5.7,.89],
      [25250,-1,4.4,1.22],[25264,-1,9.8,1.31],[25287,-1,3.8,.99],[25306,-1,6.1,1.22],[25327,-1,4.2,1.17],
      [25316,1,3.7,1.35],[25358,-1,5.3,1.2],[25372,-1,11.5,1.29],[25409,-1,3.48,1.04],
      [25864,-1,3.8,.79],[26164,-1,4.1,1.17],[26376,-1,3.37,1.09],[26469,-1,7.36,.89],
      [26585,-1,3.15,1.35],[26657,-1,2.71,.96],[26847,-1,4.27,1.29],[26917,1,2.75,1.05],
      [27043,-1,4.1,1.22],[27117,-1,3.95,1.24],[27193,-1,12.6,.71],[27282,-1,9.2,.82],
      [27348,-1,6.3,1.06],[27394,1,3.95,1.15],[27427,-1,4.7,1.18],
      [27469,1,4.38,1.12],[27572,-1,11.12,1.09],[27581,1,4.18,1.38],
      [27603,-1,6.22,.94],[27613,1,3.6,1.2],[27627,1,5.29,1.03],[27633,1,7.95,.84],
      [27640,-1,9.7,.81],[27658,1,19.7,.68],[27684,1,27.8,1.32],
      [27753,-1,4.88,.57],[27762,-1,5.63,.54],[27789,-1,5.07,.45],
      [27828,-1,5.14,.84],[27847,1,4.98,1.38],[27854,1,9.14,1.03],
      [27906,-1,4.74,1.26],[27995,-1,3.28,1.13],[28012,-1,3.75,1.29],
      [28047,-1,5.19,1.23],[28063,-1,5.68,.91],[28107,1,5.21,.94],[28148,-1,3.92,1.26],
      [28272.4,-1,8.4,1.34],[28288,-1,4.6,1.24],[28363,-1,4.5,1.21],
      [28435,-1,7.1,1.29],[28464,1,4.7,1.42],[28496,-1,3.6,1.18],
      [28562,-1,3.85,1.37],[28586,1,5.64,1.43],[28626,1,11.1,1.06],
      [28728,-1,4.9,1.41],[28742,-1,6.8,1.53],[28761,1,5.82,1.26],
      [28793,-1,3.87,1.38],[28824,-1,7.66,1.25],[28830,-1,3.42,1.38],
      [28864,-1,5.47,1.27],[28917,-1,3.17,1.27],[28985,1,5.12,1.5],
      [29025,-1,4.36,1.36],[29042,1,3.22,1.27],[29142,-1,6.51,1.04],[29174,1,4.75,1.33],
      [29271,-1,4.6,1.26],[29294,1,5.33,1.4],[29328,-1,3.17,1.09],[29353,-1,5.6,1.31],
      [29378,1,4.3,1.22],[29431,1,3.7,1.34],[29480,-1,5.8,1.23],[29528,-1,3.75,1.41],
      [29553,1,4.64,1.42],[29568,-1,3.61,1.41],[29593,1,3.2,1.22],[29602,-1,8.6,1.22],
      [29641,-1,3.34,1.25],[29648,1,4.35,1.4],[29672,1,3.83,1.57],[29681,1,3.1,1.05],
      [29712,1,8.6,1.29],[29726,1,3.23,1.32],[29756,1,4.39,1.34],
      [30267,-1,4.8,1.19],[30285,-1,5.89,1.55],[30303,-1,4.44,1.32],[30318,-1,5.63,1.49],
      [30337,-1,3.92,1.39],[30311,1,5.1,1.38],[30325,1,4.51,1.31],[30342,1,3.7,1.4],[30357,1,4.23,1.25],[30394,1,3.27,1.38],
      [30406,-1,5.38,1.27],[30422,1,4.38,1.49],[30479,1,4.28,1.28],[30495,-1,4.15,1.31],
      [30507,1,4.26,1.32],[30522,-1,3.44,1.39],[30533,1,3.99,1.43],[30555,-1,3.12,1.46]]){
      if(s>=from&&s<to&&side===bank)trees.push({variant:3,position:field(s,d,-.43),shape:scale,scale,angle:s})
    }
    if(from<32744&&to>30568){
      // Mature trees frame the open meadows either side of the Sulby kink.
      for(const [s,bank,d,size,kind] of [
        [30570,-1,3.84,1.36,9],[30595,-1,9.1,1.04,7],[30614,-1,4.51,1.32,2],
        [30633,1,4.36,1.51,8],[30647,-1,3.83,1.09,9],[30653,1,3.64,1.37,6],
        [30672,-1,3.37,1.27,3],[30679,1,3.82,1.34,10],[30692,1,4.83,1.34,8],
        [30707,-1,4.14,1.14,9],[30717,1,4.21,1.48,1],[30720,-1,6.76,.88,4],
        [30736,1,3.22,1.22,3],[30751,-1,4.26,1.38,10],[30762,1,4.29,1.57,2],
        [30776,1,3.58,1.48,3],[30799,-1,3.93,1.17,9],[30817,1,4.32,1.46,7],
        [30834,-1,3.64,1.43,10],[30855,-1,3.78,1.01,1],[30869,-1,4.71,1.43,6],
        [30885,1,4.28,1.24,9],[30897,-1,4.21,.92,4],[30916,1,4.26,1.37,6],
        [30935,-1,5.11,1.48,9],[30940,1,3.39,1.44,3],[30965,-1,4.68,1.26,7],
        [30976,1,4.88,1.53,10],[30996,1,3.42,1.27,3],
        [31005,1,3.83,1.41,10],[31024,1,2.95,1.21,7],[31041,1,4.56,1.4,6],
        [31049,1,2.45,1.44,9],[31086,1,4.82,.79,3],
        [31088,-1,4.82,1.18,9],[31109,-1,4.75,1.46,4],[31115,1,3.35,1.36,6],
        [31121,-1,4.41,1.49,9],[31131,1,3.14,1.56,9],[31141,-1,3.61,1.37,8],
        [31148,1,2.25,1.51,6],[31166,1,2.47,1.46,3],[31177,1,3.15,1.62,8],
        [31190,1,2.24,1.52,10],[31202,1,2.37,1.35,6],[31221,1,2.38,1.46,8],
        [31231,1,4.32,1.49,2],[31237,1,2.9,1.37,7],[31229,-1,2.9,1.17,9],
        [31252,-1,3.21,1.13,9],[31273,-1,3.21,1.57,8],[31334,1,2.31,1.49,9],
        [31374,1,3.37,1.63,6],[31413,1,2.63,1.54,7],[31428,-1,3.47,1.26,9],
        [31445,1,2.72,1.54,6],[31448,-1,3.71,1.47,4],[31468,1,3.06,1.39,9],
        [31477,-1,3.46,1.61,6],[31487,1,2.95,1.41,2],[31502,1,3.61,1.51,8],
        [31516,-1,3.28,1.36,7],[31523,1,3.71,1.44,4],[31538,1,2.85,1.52,9],
        [31557,1,3.18,1.27,1],[31573,1,3.91,1.59,8],[31587,-1,3.05,1.13,6],
        [31591,1,3.11,1.45,3],[31603,1,3.47,1.57,9],[31610,-1,4.14,1.49,7],
        [31621,1,3.86,1.49,2],[31632,-1,3.11,1.42,9],[31642,1,4.12,1.21,3],
        [31674,-1,4.21,1.62,6],[31683,1,3.33,1.38,8],[31699,1,4.21,1.48,3],
        [31708,-1,3.27,1.29,6],[31721,1,3.5,1.19,7],[31745,-1,3.83,1.53,9],
        [31764,-1,3.57,1.35,2],[31775,1,5.55,1.43,3],[31796,1,4.44,1.49,1],
        [31810,-1,5.11,1.34,6],
        [31916,-1,4.34,1.08,0],[31928,1,6.37,.97,7],
        [32003,1,3.65,1.54,8],[32012,1,4.24,1.32,6],
        [32019,1,3.95,1.51,9],[32030,1,4.57,1.64,3],
        [32039,1,3.18,1.38,10],[32049,1,3.51,1.44,7],
        [32063,1,3.56,1.42,7],[32073,1,4.15,1.52,2],[32080,1,3.92,1.19,6],
        [32116,-1,6.87,1.14,2],
        [32151,1,5.98,1.65,1],[32159,-1,5.43,1.22,7],
        [32167,1,4.37,1.4,3],[32183,-1,5.47,1.21,8],[32186,1,6.2,1.39,2],
        [32196,-1,6.1,1.45,1],[32207,-1,5.79,1.27,6],[32219,-1,6.07,1.2,8],
        [32232,-1,7.12,1.14,3],[32252,-1,6.21,1.4,4],[32265,-1,6.98,1.09,10],
        [32289,-1,8.2,1.13,3],[32304,-1,7.16,1.39,6],[32323,-1,7.14,1.36,8],
        [32341,1,4.17,1.34,8],[32349,1,6.83,1.54,2],[32359,1,3.94,1.12,3],
        [32369,1,4.87,1.21,4],[32379,1,5.38,1.25,1],[32389,1,4.26,1.55,6],
        [32393,-1,4.73,1.06,2],[32397,1,3.54,1.68,7],[32417,-1,4.45,1.21,4],
        [32418,1,3.12,1.39,9],
        [32613,-1,2.33,1.37,6],[32628,-1,3.19,1.32,9],[32634,-1,2.99,1.41,3],
        [32646,-1,2.41,1.34,6],[32653,-1,4.52,1.09,8],[32699,1,3.59,1.27,6],
        [32707,1,4.89,1.49,3],[32714,1,3.12,1.11,8],[32721,-1,3.82,1.2,6],
        [32728,1,4.36,1.35,9],[32737,-1,4.17,1.26,3]]){
        if(bank===side&&s>=from&&s<to)
          trees.push({variant:kind,position:field(s,d,-.41),shape:size,scale:size,angle:s,ivy:kind>=6})
      }
    }
    if(from<33616&&to>32744){
      // Mature crowns arch over the cutting below the brow. The
      // short gaps through the gardens leave the cable against the sky.
      for(const [s,bank,d,size,kind] of [
        [32745,1,3.9,1.31,6],[32757,-1,4.17,1.15,2],[32767,1,5.12,1.27,4],
        [32790,-1,3.94,1.49,8],[32806,1,2.67,1.38,5],[32814,-1,3.41,1.51,6],
        [32829,1,4.2,1.11,7],[32840,-1,3.54,1.36,1],[32862,1,4.71,1.07,6],
        [32875,-1,4.1,1.24,0],[32886,1,4.45,1.15,9],[32904,-1,3.36,1.42,7],
        [32917,1,4.61,1.23,6],[32931,-1,4.16,1.27,3],[32958,1,3.56,1.47,9],
        [32967,-1,4.31,1.29,1],[32981,1,3.04,1.46,8],[32996,-1,2.96,1.27,3],
        [33012,1,3.8,1.3,6],[33033,-1,3.45,1.4,1],[33053,1,3.71,1.37,9],
        [33071,-1,3.09,1.31,8],[33082,1,3.87,1.18,3],[33097,1,3.21,1.37,7],
        [33109,1,4.31,1.18,6],[33123,-1,2.18,1.04,6],[33132,1,3.1,1.21,2],
        [33147,1,4.32,1.18,9],[33163,1,3.45,1.14,4],[33182,1,4.13,1.47,6],
        [33194,1,3.82,1.16,2],[33203,1,3.64,1.21,1],[33242,-1,4.01,1.23,6],
        [33254,-1,3.51,1.17,4],[33270,-1,4.23,1.36,8],[33298,1,3.65,1.19,3],
        [33309,1,3.73,1.4,8],[33313,-1,3.82,1.17,2],[33326,1,3.48,1.46,7],
        [33337,-1,3.54,1.52,6],[33343,1,3.76,1.37,4],[33357,-1,3.29,1.31,3],
        [33363,1,3.84,1.36,7],[33383,1,4.16,1.38,4],[33390,-1,4.42,1.36,2],
        [33406,1,3.39,1.32,3],[33421,-1,4.01,1.17,2],[33433,1,3.34,1.4,8],
        [33445,1,4.11,1.52,1],[33462,1,3.19,1.31,6],[33474,-1,3.74,1.36,8],
        [33494,-1,4.26,1.28,3],[33516,-1,3.47,1.38,4],[33533,1,3.27,1.29,7],
        [33545,-1,4.1,1.26,2],[33551,1,3.5,1.43,8],[33571,-1,4.41,1.39,4],
        [33587,1,3.64,1.29,7],[33597,-1,3.73,1.37,1],[33611,1,3.86,1.11,6]]){
        if(side===bank&&s>=from&&s<to)
          trees.push({variant:kind,position:field(s,d,-.41),shape:size,scale:size,angle:s,ivy:kind>=6,bare:s===33270})
      }
    }
    if(from<30887&&to>30580){
      for(const [s,bank,d,size,kind] of [
        [30591,-1,15.7,1.19,2],[30612,-1,13.2,1.01,1],[30618,-1,11.6,.94,3],
        [30628,1,9.67,1.12,4],[30639,1,10.45,1.12,2],[30664,1,13.84,.83,1],
        [30713,1,8.86,1.17,0],[30725,1,10.6,1.44,2],[30732,-1,8.6,1.04,3],
        [30745,-1,9.35,.93,2],[30754,1,13.96,1.29,3],[30792,-1,8.6,.9,4],
        [30828,-1,10.4,1.21,1],[30856,-1,10.88,1.1,2],[30871,-1,14.3,1.25,4]]){
        if(bank===side&&s>=from&&s<to)
          trees.push({variant:roadsideTypes+kind,position:field(s,d,-.34),shape:size,scale:size,angle:s})
      }
    }
    if(from<30346&&to>30262){
      // Bushy low crowns screen the farm and frame the entrance to the workshops.
      for(const [s,bank,d,size,type] of [[30265,-1,8.72,.84,0],[30275,-1,7.89,.92,4],
        [30292,-1,8.73,.93,1],[30307,-1,8.71,1.03,2],[30325,-1,9.2,1.07,0],
        [30334,-1,8.4,1.08,4],[30311,1,8.3,.93,1],[30324,1,8.1,1.16,2],
        [30333,1,9.1,.89,0],[30345,1,11.3,1.25,4]]){
        if(side===bank&&s>=from&&s<to)
          trees.push({variant:roadsideTypes+type,position:field(s,d,-.36),shape:size,scale:size,angle:s})
      }
    }
    if(side<0&&from<30264&&to>29603){
      // The garden trees stand back from the white wall. A second row
      // runs along the far edge of the car park, behind both entrances.
      for(const [s,d,size,kind] of [[29606,17,.94,2],[29625,21,1.48,4],[29632,12,1.27,1],
        [29648,16,1.42,3],[29656,26,1.31,2],[29666,19,1.23,4],[29684,22,.83,1],
        [29697,32,.96,4],[29718,33,.84,3],[29734,28,1.16,1],[29762,22,1.31,0],
        [29779,23,1.09,4],[29791,9.73,1.26,2],[29804,11.5,1.46,1],[29815,17,1.52,4],
        [29823,9.4,1.16,1],[29837,11.8,1.58,2],[29852,8.1,1.21,4],
        [29866,10,1.37,3],[29897,16.5,.99,2],[29911,8.7,1.14,0],[29923,11.1,.84,3],
        [29968,9.8,1.12,4],[29983,8.7,1.34,1],[29994,11.3,1.3,0],[30017,8,.89,4],
        [30057,14,.73,3],[30093,11,1.37,2],[30119,14,1.23,1],[30148,16.6,.97,0],
        [30172,13.6,1.53,2],[30184,11.8,1.31,3],[30227,15.1,1.76,4],[30251,11,1.12,2]]){
        if(s>=from&&s<to)trees.push({variant:roadsideTypes+kind,position:field(s,d,-.43),shape:size,scale:size,angle:s})
      }
    }
    // The paddock oaks have room to spread their lower limbs over the lawn.
    if(side<0&&to>25250&&from<25420){
      for(const [s,d,size,kind] of [[25259,15,1.19,2],[25284,19,1.37,4],[25301,13,1.39,1],
        [25326,21,1.59,2],[25334,11.68,1.21,3],[25354,17,1.35,2],[25368,23,1.31,4],
        [25379,14.2,1.56,1],[25397,8.7,1.39,5],[25412,18.7,1.39,2]]){
        if(s>=from&&s<to)trees.push({variant:roadsideTypes+kind,position:field(s,d,-.43),shape:size,scale:size,angle:s})
      }
    }
    if(side<0&&from<26632&&to>26579){
      // Low branches behind the bank screen Alpine Cottage on the exit.
      for(const [s,d] of [[26583,11.7],[26594,9.2],[26605,7.3],[26622,7.4]]){
        if(s>=from&&s<to)trees.push({variant:roadsideTypes+1,position:field(s,d,-.59),shape:.83,scale:.91,angle:s})
      }
    }
    if(from<2250&&to>1680){
      // Low overhanging boughs and mature riverside trees behind the two
      // side roads. The trunks stand clear of the junction mouths.
      for(const [s,bank,d,size,kind] of [
        [1714,-1,2.17,1.34,7],[1738,-1,1.84,1.26,10],[1764,1,3.35,1.31,7],[1784,-1,2.7,1.28,3],
        [1805,-1,3.63,1.31,8],[1818,-1,1.9,1.22,11],[1889,-1,3.32,1.42,10],
        [1906,1,3.1,1.46,9],[1929,-1,2.84,1.44,6],[1959,-1,2.1,1.21,7],[1982,-1,2.84,1.3,7],
        [2018,-1,1.92,1.38,10],[2043,-1,2.28,1.21,6],[2061,-1,2.49,1.19,9],
        [2096,-1,21.24,1.32,2],[2100,-1,14.42,1.64,7],[2104,-1,20.21,1.54,5],
        [2107,-1,25.74,1.23,6],[2116,-1,33,1.54,1],[2120,-1,30.8,1.24,8],
        [2125,1,3.58,1.37,10],[2137,1,4.57,1.49,3],[2146,1,3.17,1.38,5],[2159,1,4.21,1.24,7],
        [2143,-1,12.8,1.37,8],[2141,-1,19.4,1.46,9],[2140,-1,26,1.25,6],
        [2163,-1,18.5,1.51,3],[2165,-1,29,1.32,2],[2166,-1,12.71,1.17,8],
        [2173,-1,8.55,1.53,10],[2181,-1,18,1.32,1],[2204,-1,3.82,1.31,8],
        [2214,1,3.4,1.32,4],[2238,-1,3.11,1.26,6]
      ])if(bank===side&&s>=from&&s<to)
        trees.push({variant:kind,position:field(s,d,-.35),shape:size,scale:size,angle:s,ivy:kind>=6})
      if(side<0){
        // Behind the fencing, the bushy lower storey follows each road
        // back to the woods lining the River Glass.
        for(const [s,d,size,kind] of [
          [1807,5.63,.83,1],[1831,10.5,1.12,2],[1859,15.81,1.27,3],[1887,6.79,1.09,3],
          [1924,6.31,.96,2],[1939,7.13,.86,4],[1987,6.14,.93,1],[2008,7.71,1.11,0],
          [2023,7.97,1.18,0],[2034,8.41,1.31,2],[2053,8.31,1.24,3],[2065,6.12,1.19,1],
          [2099,12.72,1.39,0],[2105,18.89,1.63,3],[2108,20.6,1.18,1],
          [2110,14.1,1.41,4],[2109,24,1.59,0],[2111,38.1,1.78,3],[2114,41,1.51,1],
          [2117,20.89,1.19,2],[2120,23.2,1.54,4],[2123,25.9,1.49,0],
          [2140,25.46,1.27,0],[2145,21.2,1.52,2],[2146,14.6,1.39,4],
          [2142,40,1.84,1],[2153,42.8,1.62,0],[2164,39.9,1.79,2],
          [2163,23.94,1.67,2],[2165,16.51,1.44,3],[2168,9.41,1.25,0],[2171,5.44,.72,4],
          [2176,4.22,.43,2],[2201,7.36,1.23,1]
        ])if(s>=from&&s<to)
          trees.push({variant:roadsideTypes+kind,position:field(s,d,-.43),shape:Math.min((d-.82)/7.2,size*1.13),scale:size,angle:s})
      }
    }
    const seed=rng(139+from*421+side)
    // Mature trees behind the car park and the sheltered copper beech
    // above the right bank. Keep the gaps into the car park open.
    if(side>0&&from<15672&&to>15554){
      for(const [s,d,k,size] of [
        [15557,8.2,0,1.24],[15568,11.2,1,1.5],[15576,8.2,2,1.13],
        [15584,14,4,1.23],[15589,19,1,1.41],[15596,11.6,4,1.56],
        [15599,18.7,3,1.82],[15609,12.1,1,1.55],[15614,22.7,4,1.88],
        [15620,12.2,2,1.64],[15628,16.4,3,1.81],[15631,11.2,1,1.88],
        [15638,9.6,5,1.79],[15645,7.52,5,1.83],[15652,8.8,3,1.63],[15661,9.2,1,1.17]
      ]){
        if(s<from||s>=to)continue
        const shape=Math.min(size*1.16,(d-.91)/7.5)
        trees.push({variant:roadsideTypes+k,position:field(s,d,-.37),angle:s,scale:size,shape})
      }
    }
    if(side<0&&from<15608&&to>15586){
      for(const [s,d,k,r,scale] of [[15588,5.92,4,.76,1.47],[15596,5.36,2,.62,1.62],[15601,4.13,4,.5,1.47]]){
        if(s>=from&&s<to)trees.push({variant:roadsideTypes+k,position:field(s,d,-.37),angle:s,shape:r,scale})
      }
      for(let s=Math.max(15596,from);s<Math.min(to,15607.6);s+=.54){
        clump(leaves,field(s,1.92,-.28),2.16,4.53+seed()*2.44,dark,8)
        clump(leaves,field(s,2.46,2.82),2.62,4.67+seed()*2.59,green,7)
      }
    }
    // Ivy-covered trunks line the cutting above Sarah's Cottage.
    // The surviving high crowns knit together over the second bend.
    if(from<16344&&to>15966){
      const grow=rng(75029+side)
      const row=(start,end,spacing,live)=>{
        for(let s=start;s<end;s+=spacing*(.63+.74*grow())){
          const d=2.11+2.62*grow(),scale=1.28+.51*grow()
          const bare=grow()>live,variant=bare?9+(grow()*3|0):grow()*12|0
          const shape=scale*(.71+.27*grow())
          if(s>=from&&s<to&&clear(s,d,1.56))
            trees.push({variant,position:field(s,d,-.52),shape,scale,angle:s,ivy:true,bare})
        }
      }
      if(side<0){
        row(15974,16049,5.41,.19)
        row(16049,16119,4.93,.72)
        row(16122,16148,16.86,.67)
        row(16177,16202,16.3,.67)
        for(const s of [16161,16171])if(s>=from&&s<to)
          trees.push({variant:s===16161?3:7,position:field(s,10.4,-.57),shape:1.33,scale:1.34,angle:s})
        row(16229,16242,9.51,.33)
        row(16286,16330,20,.44)
      }else{
        row(16021,16056,4.42,.17)
        row(16057,16127,5.21,.57)
        row(16147,16184,7.41,.19)
        row(16197,16237,13.9,.14)
      }
    }
    if(from<16434&&to>15965){
      const tuft=rng(from*3+side),shade=color(0x819c6d)
      for(let s=Math.max(from,15965);s<Math.min(to,side<0?16357:16434);s+=.21+.24*tuft()){
        const d=(paved(s,side)?1.38:.514)+1.22*tuft()**2
        if(!clear(s,d,.48))continue
        const slope=bank(s,d),h=.25+.099*Math.sin(s*.4)+tuft()*.296
        clump(grass,field(s,d,-.095),.62,h,shade,6,slope,.18)
        const lip=d+.604+tuft()*.558
        if(clear(s,lip,.52))clump(grass,field(s,lip,-.091),.89,h*1.22,shade,6,bank(s,lip),.18)
        const thicket=side<0?s>16032&&s<16124:s<16182||s>16237
        if(thicket&&Math.sin(s*.217+side)+.63*Math.cos(.57*s)>-.18){
          const offset=1.97+tuft()*1.56
          if(clear(s,offset,.72))
            clump(leaves,field(s,offset,-.24),2.08,1.13+tuft()*1.44,shade,6)
        }
      }
    }
    if(side<0&&from<16404&&to>16322){
      for(const [s,d,k,r] of [[16333,3.12,8,1.17],[16342,5.6,6,1.42],[16353,2.86,9,1.18],[16395,6.12,4,1.15]]){
        if(s>=from&&s<to)trees.push({variant:k,position:field(s,d,-.39),shape:r,scale:r,ivy:k>=6,angle:s})
      }
      for(let s=Math.max(16337,from);s<Math.min(16361,to);s+=.93){
        clump(leaves,field(s,2.28,-.49),3.06,2.24+1.38*Math.sin(s*.29),green,7)
      }
    }
    // The field boundary curls behind Sarah's Cottage. The hedge is
    // broken by the field gate and the mown bank below the house.
    if(side<0&&from<15975&&to>15840){
      for(const [s,d,k,shape,scale] of [
        [15848,5.7,4,.73,1.09],[15869,9.6,0,1.13,1.19],[15877,7.1,1,.84,1.38],
        [15883,16.8,4,1.48,1.61],[15894,12.3,2,1.14,1.25],[15902,27.4,1,1.68,1.29],
        [15909,20.3,4,1.19,1.73],[15917,25.4,2,1.44,1.17],[15924,29.3,0,1.27,1.68],
        [15931,28.3,3,.98,1.51],[15936,32.4,2,1.62,1.26],[15942,22.3,4,1.15,1.76],
        [15947,29.1,2,1.91,2.05],[15957,24.28,3,1.43,1.74],
        [15943,15.9,1,.82,1.22],[15945,19.8,2,1.42,1.46],[15950,15.4,0,1.18,1.51],
        [15953,16.8,1,.84,.92],[15961,15.4,3,1.12,1.34],[15966,14.3,4,1.23,1.27]
      ]){
        if(s>=from&&s<to)trees.push({variant:roadsideTypes+k,position:field(s,d,-.34),angle:s,shape,scale})
      }
      for(const [s,d,k,r,scale] of [
        [15935.6,2.65,9,1.14,1.42],[15943.9,1.87,10,1.16,1.52],[15947.2,3.84,8,.91,1.37],
        [15953,1.93,11,1.21,1.51],[15959,2.51,8,1.22,1.41],[15963.2,1.48,10,1.09,1.57],
        [15968.1,2.71,9,1.39,1.37]
      ]){
        if(s>=from&&s<to)trees.push({variant:k,position:field(s,d,-.34),angle:s,shape:r,scale,ivy:true,bare:s<15960})
      }
      const shrubs=rng(619+from)
      for(let s=Math.max(from,15840);s<Math.min(to,15975);s+=.86+shrubs()){
        if(s>=15897&&s<15906||s>15923&&s<15936)continue
        const screen=s<15897?3.13:s<15923?15.8:14.3
        const d=screen+shrubs()*2.36
        clump(leaves,field(s,d,-.39),4.16,2.44+shrubs()*3.57,dark,7)
        clump(leaves,field(s,d-1.35,-.23),2.52,1.36+shrubs()*1.42,green,6)
      }
    }
    // Evergreen scrub below the trunks fills the gaps between the high
    // canopy and the ivy on the banks. Rhododendrons flower in late spring.
    if(from<15909&&to>15303){
      const shade=green.clone().lerp(dark,.67).multiplyScalar(.82)
      const pink=color(0xb375ad)
      for(let s=Math.max(15303,from);s<Math.min(to,15909);s+=.47+seed()*1.14){
        if(side<0&&s>15606&&s<15642||side<0&&s>15843)continue
        const parking=side>0&&s>15575&&s<15644
        const d=parking?9.9+seed()*5.53:2.65+seed()*2.17
        if(!clear(s,d,1.21)||!room(s,side*(width(s)+d),.88))continue
        const h=1.47+seed()*2.17+.84*Math.sin(.093*s)
        clump(leaves,field(s,d,-.35),3.37,h,shade,6)
        if(parking)clump(leaves,field(s,d+2,.21),4.13,h+3.8,green,7)
        if(side>0&&s>=15644&&s<15709)clump(leaves,field(s,2.14,.12),2.31,h*.63,green,5)
        if(side>0&&s>15708&&Math.sin(s*.267)+.5*Math.sin(.12*s)>.93){
          for(let j=0;j<9;j++){
            clump(leaves,field(s+.27*j,d-1.1,h*(.31+.49*seed())),.36,.32,pink,4)
          }
        }
      }
    }
    if(from<16708&&to>16406){
      for(const [s,d,variant,r] of [[16451,9.5,6,.87],[16519,3.81,4,.69],[16539,-3.1,7,1],[16652,-4.2,8,.92],[16681,-5.7,4,1.02]]){
        if(s>=from&&s<to&&Math.sign(d)===side)
          trees.push({variant,position:field(s,Math.abs(d),-.4),shape:r*.91,scale:r,angle:s})
      }
    }
    // On the exposed straight the grass is cut along the white line.
    // Taller flower heads follow the ditch beyond that narrow strip.
    for(let i=Math.max(side>0?16408:16624,from);i<Math.min(17294,to);i+=.24){
      if(i>16457&&i<16529)continue
      if(!clear(i,1.3))continue
      const d=(side<0?.68:1.89)+seed()*.76
      const h=.26+.42*seed()+.16*Math.sin(i*.061+side)
      const tip=seed()<.44?1:0
      spray(grass,field(i,d,-.09),.92+seed()*.73,h,heading(i)+1.26+seed()*.87,.12,green,.42,tip,seed)
    }
    if(side>0)for(let s=Math.max(24234,from);s<Math.min(24387,to);s+=.16){
      if(s>24289&&s<24300||!clear(s,1.34,.5))continue
      const d=.88+.72*seed()
      spray(grass,field(s,d,-.09),1.02,.79+.37*seed(),heading(s)+1.1+seed()*.79,.16,green,.48,0,seed)
    }
    if(side<0)for(let s=Math.max(24215,from);s<Math.min(24447,to);s+=.16){
      if(!clear(s,2,.5))continue
      const d=1.55+.83*seed()
      const h=.63+.31*seed()+.17*Math.sin(s*.37)
      spray(grass,field(s,d,-.09),.91+.45*seed(),h,heading(s)+1.34+seed()*.51,.17,green,.51,1,seed)
    }
    if(side>0)for(const [s,d] of [[27753,3.19],[27759,3.3],[27764,3.1],[27773,3.19],[27784,3.1],[27799,3.29],[27811,3.11]]){
      if(s>=from&&s<to)clump(leaves,field(s,d,.23),1.79,1.104,green,7)
    }
    if(side>0&&from<=27914&&to>27914){
      const pink=color(0xff8497)
      for(const s of [27914,27915.4,27916.8,27918.2,27919.6]){
        clump(leaves,field(s,2.58,-.11),1.93,1.68,green,8)
        for(let j=0;j<8;j++)clump(leaves,field(s+j*.14,1.93,.98+.38*seed()),.29,.24,pink,4)
      }
    }
    if(side>0)for(let s=Math.max(from,27922);s<Math.min(to,28084);s+=.27){
      if(s>27979&&s<28010)continue
      const d=.99+.76*seed()
      spray(grass,field(s,d,-.103),.72,.24+seed()*.27,heading(s)+1.52,.14,green,.42,1,seed)
      if(s<27976&&seed()>.64)clump(leaves,field(s,3.74+seed(),-.19),2.43,2.79,green,6)
    }
    if(side<0&&from<=28272&&to>28272){
      for(const s of [28271.9,28272.5,28273.1])clump(grass,field(s,8.11,-.11),1.14,.63,green,5)
    }
    if(side>0){
      for(const [s,d,scale,kind] of [[28820.6,5.96,1.03,1],[28841,10.12,.73,4],[28937,6.17,.58,5],[28944,8.26,.51,4]]){
        if(s>=from&&s<to)trees.push({variant:roadsideTypes+kind,position:field(s,d,-.21),shape:scale*.74,scale,angle:s})
      }
      const blue=color(0x8585e9),rose=color(0xf597b5)
      for(let s=Math.max(28796,from);s<Math.min(to,28818);s+=.43){
        const h=.63+.36*Math.sin(.71*s)
        clump(leaves,field(s,1.19,.85),1.42,h,green,7)
        if(seed()<.47)continue
        for(let j=0;j<6;j++)clump(leaves,field(s+.37*seed(),.81,.91+.61*h+seed()*.38),.24,.24,j%3?blue:rose,4)
      }
      for(let s=Math.max(28931,from);s<Math.min(to,28947);s+=.83){
        clump(leaves,field(s,3.9,.14),2.17,1.74,seed()>.74?gold:green,6)
      }
    }
    if(side>0&&from<29736&&to>29643){
      for(const [a,b] of [[29643,29678],[29682,29692],[29711,29736]]){
        for(let s=Math.max(from,a);s<Math.min(to,b);s+=.27+.24*seed()){
          const d=wallEdge(s,side)-width(s)
          const cover=.78+.45*Math.sin(.27*s)+.26*Math.sin(.6*s)
          clump(leaves,field(s,d+.59,.69),1.5,cover+.47,green,6)
          if(cover>1.06)clump(leaves,field(s,d+.016,.52),.87,.66,dark,5)
        }
      }
    }
    if(side>0&&from<29915&&to>29842){
      // Keep the lay-by clear up to the wooded bank behind the marshals.
      for(let s=Math.max(from,29842);s<Math.min(to,29915);s+=.81+seed()){
        const d=5.32+.79*seed()
        clump(leaves,field(s,d,-.24),3.57,1.68+seed()*2.03,green,7)
        clump(grass,field(s,d-.57,-.14),1.45,.77+seed()*.82,green,6)
      }
    }
    if(side<0&&from<30264&&to>29822){
      for(let s=Math.max(from,29822);s<Math.min(to,30264);s+=.44+.4*seed()){
        if(!clear(s,2.4))continue
        const d=1.99+.31*seed()
        const tuft=.28+.81*(.5+.5*Math.sin(.177*s))
        clump(grass,field(s,d,-.07),1.03,tuft,green,5)
        if(s<29866||s>29958&&s<30024||s>30146&&s<30187||s>30226)
          clump(leaves,field(s,3.42+seed(),-.13),3.15,1.42+2.18*seed(),green,5)
      }
    }
    if(side>0&&from<31244&&to>31117){
      for(const [a,b,d] of [[31117,31145,9.6],[31156,31164,11.3],[31183,31192,12.1],[31214,31241,8.7]]){
        for(let s=Math.max(a,from);s<Math.min(to,b);s+=.72){
          clump(leaves,field(s,d,.21),2.42,1.01+.51*seed(),green,7)
          clump(grass,field(s,d-.63,-.09),1.91,.53+seed()*.32,dark,5)
        }
      }
      for(const [s,d,k,size] of [[31127,12,1,.91],[31161,12,4,.69],[31187,12.76,3,.83],[31227,14,2,1.13],[31237,17,0,1.24]]){
        if(s>=from&&s<to)trees.push({variant:roadsideTypes+k,position:field(s,d,-.37),shape:size,scale:size,angle:s})
      }
    }
    if(from<31806&&to>31445){
      for(const [s,bank,d,k,size] of [
        [31453,-1,9.32,2,1.27],[31474,1,10.34,4,1.11],[31541,1,11.45,2,.91],
        [31577,1,9.63,0,.87],[31603,-1,11.75,4,1.21],[31686,1,9.12,3,.96],
        [31679,-1,9.9,1,1.28],[31714,1,12.26,4,1.02],[31758,1,8.22,3,.76],
        [31763,-1,12.39,2,1.17],[31774,1,12.42,4,.98],[31774,-1,9.07,1,.68]]){
        if(bank===side&&s>=from&&s<to)trees.push({variant:roadsideTypes+k,position:field(s,d,-.34),shape:size,scale:size,angle:s})
      }
    }
    if(from<31919&&to>31809){
      for(const [s,bank,d,k,size] of [
        [31816,-1,18.2,4,.94],[31843,-1,16.9,0,1.1],[31859,-1,8.12,1,.62],
        [31872,1,19.42,2,.95],[31884,-1,9.92,3,.76],[31912,-1,7.26,4,.77]]){
        if(bank===side&&s>=from&&s<to)trees.push({variant:roadsideTypes+k,position:field(s,d,-.34),shape:size,scale:size,angle:s})
      }
      for(const [s,bank,d,h] of [
        [31812,1,2.51,.92],[31816,1,3.17,1.13],[31826,1,2.32,.97],[31834,1,2.31,1.27],
        [31826,-1,2.04,1.09],[31832,-1,2.07,.82],[31847,1,1.09,.69],
        [31850,1,1.64,1.32],[31858,1,1.52,1.87],[31860,1,1.29,2.2],[31907,-1,2.11,1.2]]){
        if(bank!==side||s<from||s>=to)continue
        clump(leaves,field(s,d,.06),1.23,h,green,6)
        if(h<1.2)for(let j=0;j<5;j++)clump(grass,field(s+seed()-.5,d-.24,h*.68),.33,.27,j%2?gold:color(0xe777a7),4)
      }
    }
    if(from<32350&&to>32181){
      if(side<0){
        // The grass is cut short where people sit above the footway.
        for(let s=Math.max(from,32182);s<Math.min(32350,to);s+=.53+seed()*.37){
          clump(grass,field(s,2.42,-.028),.79,.14+seed()*.15,seed()<.26?gold:green,4)
          const under=green.clone().lerp(dark,.48+.49*seed())
          if(s<32341&&seed()<.76){
            clump(leaves,field(s,6.52+seed()*.96,.19),3.34,2.58+seed()*2.36,under,6)
            clump(leaves,field(s,8.29,2.1+seed()),3.6,2.46+seed()*2.94,green,6)
          }
          const tufts=gold.clone().lerp(green,.21+seed()*.51)
          for(let j=0;j<3;j++)clump(grass,field(s+seed()*.51,2.04+seed()*.94,-.023),.46+seed()*.53,.14+seed()*.18,tufts,5)
        }
        for(const [s,k,d,size] of [[32215,1,9.54,1.07],[32240,4,7.6,1.06],[32247,0,8.59,.91],
          [32269,4,7.37,.92],[32278,3,9.17,1.24],[32296,1,10.34,.98],[32315,2,8.22,1.09],[32331,0,9.85,1.16]]){
          if(s>=from&&s<to)trees.push({variant:roadsideTypes+k,position:field(s,d,-.29),shape:size,scale:size,angle:s})
        }
      }else{
        for(let s=Math.max(from,32313);s<Math.min(32328,to);s+=.87){
          clump(leaves,field(s,2.71,.16),1.94,1.32+seed()*1.37,green,7)
          if(seed()<.36)clump(grass,field(s,1.46,.62),.63,.85,gold,5)
        }
      }
    }
    if(from<32526&&to>32417){
      if(side<0){
        // The hedge cuts across the far end of the hay field to meet the rails.
        for(let s=Math.max(from,32488);s<Math.min(to,32515);s+=.37){
          const d=2.34*(32515-s)+2.71
          clump(leaves,field(s,d,-.34),2.92,2.12+.51*seed(),green,7)
          clump(leaves,field(s,d+1.62,-.03),3.38,1.32+seed(),dark,6)
        }
        for(let s=Math.max(from,32420);s<Math.min(to,32524);s+=.43+seed()*.47){
          if(s<32490){
            const straw=gold.clone().lerp(green,.22*seed()).multiplyScalar(.83)
            clump(grass,field(s,1.56+seed()*3.67,-.04),1.41,.43+.21*seed(),straw,6)
          }else{
            clump(grass,field(s,1.44,-.04),1.27,.74+seed()*.58,green,5)
            if(seed()<.23)clump(leaves,field(s,1.92,-.11),1.86,1.1+seed()*.58,dark,5)
          }
        }
      }else for(const [s,d,k,scale] of [
        [32423,6.31,2,.64],[32444,7.29,1,.57],[32457,5.88,3,.84],
        [32473,10.83,4,1.17],[32481,9.49,0,1.16],[32505,8.01,3,.88],[32513,7.63,1,.91]]){
        if(s>=from&&s<to)
          trees.push({variant:roadsideTypes+k,position:field(s,d,-.19),shape:scale,scale,angle:s})
      }
    }
    if(from<32744&&to>32519){
      // A solitary crown breaks the open view across the field before Ginger Hall.
      for(const [s,bank,d,k,scale] of [
        [32532,1,18.7,0,.92],[32561,1,21.7,2,.85],[32579,1,28.9,1,1.21],
        [32588,1,22.7,3,1.27],[32596,1,23.8,2,1.16],[32608,1,23.1,4,1.33],
        [32614,1,17.5,1,1.24],[32625,1,28.87,3,1.51],[32634,1,26.07,4,1.05],
        [32615,-1,8.46,1,1.38],[32620,-1,7.73,4,1.37],[32633,-1,7.12,3,1.27],
        [32639,-1,8.75,2,1.33],[32649,-1,6.68,1,1.29],[32655,-1,7.6,0,1.28],
        [32655,-1,28.36,0,1.62],[32663,1,18.86,4,1.47],[32671,1,14.97,0,1.48],[32685,-1,12.38,3,1.42],
        [32693,1,9.29,0,1.24],[32694,-1,12.23,1,1.09],[32701,1,9.97,2,1.35],
        [32711,1,8.71,4,1.32],[32715,-1,7.99,0,1.14],[32729,-1,8.13,1,1.19],
        [32733,1,8.22,3,1.29]]){
        if(side===bank&&s>=from&&s<to)
          trees.push({variant:roadsideTypes+k,position:field(s,d,-.22),shape:scale,scale,angle:s})
      }
      if(side<0)for(let s=Math.max(from,32608);s<Math.min(to,32664);s+=.48+seed()*.46){
        clump(leaves,field(s,1.6+seed()*.71,-.17),2.16,1.79+seed()*.83,dark,6)
        if(seed()<.31)clump(grass,field(s,.48,-.08),.93,.68+seed()*.41,green,5)
      }
    }
    if(side>0&&from<33306&&to>32744){
      for(const [s,d,k,size] of [
        [32749,8.2,1,1.11],[32778,10.6,4,.76],[32790,8.9,2,.94],[32816,9.6,1,1.04],
        [32839,14,3,.88],[32845,16.1,1,1.09],[32868,14.9,2,.94],[32869,11.4,0,1.14],[32901,9.8,2,.97],[32927,10.5,4,.79],
        [32962,8.35,1,1.12],[32968,10.32,2,1.36],[32988,8.87,0,1.21],[32999,7.79,4,1.09],
        [33022,8.73,3,1.14],[33043,8.6,1,1.26],[33062,9.7,0,.92],[33074,9.47,4,1.14],[33088,8.94,2,.94],
        [33117,9.47,2,1.06],[33123,7.69,4,1.14],[33138,8.14,1,1.11],[33159,8.63,3,1.26],
        [33167,5.95,2,1.15],[33173,7.74,1,.96],[33189,6.39,0,1.03]]){
        if(s>=from&&s<to)trees.push({variant:roadsideTypes+k,position:field(s,d,-.24),shape:size,scale:size,angle:s})
      }
    }
    if(side<0&&to>33076&&from<33190){
      for(const [s,d,k,size] of [[33084,11.2,0,.94],[33091,14.67,2,1.22],[33099,8.15,4,1.08],
        [33125,7.58,4,1.03],[33126,13.23,1,.87],[33153,13.45,0,.98],[33167,5.02,3,.76],
        [33172,7.13,4,.91],[33185,9.73,1,1.06]]){
        if(s>=from&&s<to)trees.push({variant:roadsideTypes+k,position:field(s,d,-.24),shape:size,scale:size,angle:s})
      }
    }
    if(from<34166&&to>33616){
      // Ivy-clad trunks stand above the pasture, with a gap at each gateway.
      const rows=side<0?[
        33626,33637,33651,33681,33693,33706,33722,33748,33763,33780,
        33796,33812,33826,33843,33867,33884,33902,33923,33944,33965,
        33981,33999,34024,34049,34057,34079,34105,34124,34139,34157
      ]:[
        33620,33639,33653,33667,33681,33701,33714,33736,33757,33774,
        33794,33808,33836,33859,33877,33912,33939,33948,33971,33986,
        34001,34013,34035,34052,34065,34082,34114,34136,34154,34164
      ]
      for(const s of rows){
        if(s<from||s>=to)continue
        const grow=rng(s*137)
        const bare=s===34139||s===34154
        const kind=bare?8:grow()<.72?6+Math.floor(4*grow()):Math.floor(6*grow())
        const size=1.28+.31*grow()
        const d=(side<0?3.37:2.92)+grow()*1.43
        trees.push({variant:kind,position:field(s,d,-.41),shape:size,scale:size,angle:s,ivy:kind>=6,bare})
      }
      for(const s of side<0?[33625,33682,33694,33734,33746,33771,33810,33839,33855,
        33868,33918,33979,34062,34078,34094,34108,34131]:[33624,33641,33660,33683,33705,
        33729,33767,33783,33822,33873,33947,33964,33987,34014,34034,34049,34126,34155]){
        if(s<from||s>=to)continue
        const grow=rng(s*151)
        const size=1.04+.39*grow()
        const pos=field(s,Math.max(size*6.94+.43,8.12+grow()*3.61),-.29)
        trees.push({variant:roadsideTypes+Math.floor(grow()*5),position:pos,shape:size,scale:size,angle:s})
      }
      if(side<0)for(let s=Math.max(33621,from);s<Math.min(34166,to);s+=.84+seed()*.63){
        if(s>33996&&s<34050)continue
        const d=2.62+.86*seed()
        clump(grass,field(s,d,-.14),1.38,.37+seed()*.61,green,6)
        if(seed()<.19)clump(leaves,field(s,d+.35,-.18),2.02,.77+.62*seed(),dark,7)
      }
    }
    if(from<35356&&to>34412){
      // The tall, ivy-clad trees beside the stone entrances close over
      // the footpath. Lower planting leaves the outside of the bend open.
      for(const [s,bank,d,size,k] of [
        [34486,1,3.17,1.43,8],[34575,1,3.75,1.35,9],[34610,1,4.32,1.48,7],
        [34634,1,3.82,1.44,9],[34650,1,5.23,1.35,2],
        [34671,1,3.1,1.37,5],[34693,-1,3.5,1.22,6],[34717,1,3.82,1.42,9],
        [34763,-1,3.32,1.34,3],[34812,1,3.4,1.32,8],[34851,-1,3.03,1.29,7],
        [34886,1,2.91,1.4,6],[34906,-1,3.16,1.57,0],[34938,1,2.78,1.38,6],
        [34918,1,3.32,1.47,8],[35007,1,1.83,1.42,7],[34936,-1,5.39,1.56,2],[34954,-1,6.8,1.34,7],
        [34964,1,3.14,1.39,8],[34969,-1,6.37,1.29,3],[34977,-1,8.42,1.29,3],[35002,-1,8.73,1.32,5],[34991,1,3.17,1.36,2],[35020,-1,4.05,1.36,3],[35027,1,2.96,1.39,8],
        [35072,-1,3.43,1.36,9],[35119,-1,2.82,1.23,6],[35152,-1,2.62,1.29,8],
        [35191,-1,3.44,1.46,2],[35217,-1,3.22,1.42,9],[35253,1,3.34,1.57,7],
        [35266,-1,3.16,1.23,8],[35283,1,2.81,1.46,4],[35333,1,2.72,1.51,9]]){
        if(s>=from&&s<to&&side===bank)trees.push({variant:k,position:field(s,d,-.36),
          shape:size,scale:size,angle:s,ivy:k>=6,bare:s===35072})
      }
      if(side<0){
        for(const s of [34609,34614,34618,34623,34628,34633,34637,34639,34643]){
          if(s>=from&&s<to)clump(leaves,field(s,10.22+.42*Math.sin(s),-.16),3.52,2.78,green,8)
        }
      }else{
        for(const [s,d,size] of [
          [34608,16,1.34],[34629,13,1.24],[34645,12,1.12],[34902,8,1.27],[34923,11,1.39],
          [34951,9,1.21],[34975,11,1.34],[34989,14,1.16],[35005,10,1.21],[35026,9,1.4],
          [35052,13,.84],[35061,5,.65],[35072,11,.51],[35079,7,.49],[35087,13,.74],[35095,17,.68],
          [35159,33,1.29],[35170,26,1.04],[35176,43,1.13],[35187,28,.88],[35192,18,.97],
          [35198,36,1.28],[35199,14,1.12],[35205,18,.94],[35206,9,.96],
          [35216,31,1.18],[35217,16,1.02],[35223,9,1.15],[35234,12,1.31],[35261,9,1.41],[35274,10,1.54]]){
          if(s>=from&&s<to)trees.push({variant:roadsideTypes+s%5,position:field(s,d,-.32),shape:size,scale:size,angle:s})
        }
        for(let s=from;s<to;s+=1.3){
          if(s<35052||s>35098&&s<35162||s>35214)continue
          const d=s<35162?3.47+seed()*6:3.57+seed()*8
          const size=1.47+1.85*seed()
          clump(leaves,field(s,d,-.19),size,size*(.69+.54*seed()),seed()<.5?dark:green,7)
        }
      }
    }
    if(from<35817&&to>35308){
      // Mature ash and sycamores arch over the narrower footpath.
      // A few open crowns stand out above the clipped churchyard hedge.
      for(const [s,bank,d,size,k] of [
        [35310,1,16,1.45,5],[35326,1,23,1.41,2],[35342,1,28,1.34,3],
        [35346,-1,3.76,1.36,7],[35364,1,2.26,1.34,9],[35381,-1,4.29,1.24,4],
        [35403,1,2.87,1.53,8],[35425,-1,3.88,1.4,8],[35438,1,3.46,1.31,7],
        [35454,1,2.44,1.43,5],[35468,1,2.16,1.38,7],[35492,1,3.25,1.27,5],
        [35461,-1,6.1,1.33,3],[35478,-1,4.32,1.24,6],
        [35518,1,3.15,1.42,8],[35543,-1,2.87,1.47,9],[35558,1,2.37,1.51,7],
        [35578,-1,5.14,1.39,3],[35606,-1,4.61,1.51,8],[35636,-1,5.86,1.45,4],
        [35654,-1,4.31,1.38,9],[35683,-1,6.41,1.54,6],[35691,-1,4.87,1.32,5],
        [35592,1,2.87,1.42,6],[35622,1,2.52,1.33,8],[35657,1,3.72,1.56,3],
        [35673,1,2.35,1.4,8],[35698,1,3.38,1.33,2],[35722,1,2.07,1.45,9],
        [35704,-1,3.14,1.51,9],[35718,-1,4.62,1.53,4],[35742,1,3.1,1.54,6],
        [35748,-1,19.63,1.46,3],[35763,-1,20.34,1.39,5],
        [35767,1,3.71,1.51,7],[35792,-1,5.67,1.23,4],[35817,-1,3.12,1.55,7],
        [35809,1,3.36,1.32,9]]){
        if(s>=from&&s<to&&side===bank)trees.push({variant:k,position:field(s,d,-.34),
          shape:size,scale:size,angle:s,ivy:k>=6,bare:s===35543})
      }
      if(side<0){
        for(let s=from;s<to;s+=2.31){
          if(s<35390||s>35411&&s<35445||s>35502&&s<35523||s>35806)continue
          const edge=s>35664?21:8
          const size=4.23+4.17*seed()
          clump(leaves,field(s,edge+seed()*11,-.27),size,size*(.71+.47*seed()),seed()<.52?green:dark,6)
        }
      }else{
        for(let s=Math.max(from,35308);s<Math.min(to,35348);s+=1.17){
          const d=11.4+.394*(s-35308)
          if(clear(s,d,2.28))clump(leaves,field(s,d,-.17),4.71,3.84+seed()*2.67,dark,7)
        }
        for(let s=Math.max(from,35312);s<Math.min(to,35339);s+=.84){
          const d=7.45+.19*(s-35312)
          if(clear(s,d,1.19))clump(leaves,field(s,d,-.11),2.13,2.49+.42*seed(),green,8)
        }
        for(let s=from;s<to;s+=2.24){
          if(s<35354||s>35470&&s<35486||s>35699&&s<35763||s>35770)continue
          const size=1.45+1.67*seed()
          clump(leaves,field(s,2.36+seed()*2.91,-.19),size,size*(1.09+.58*seed()),seed()<.66?dark:green,7)
        }
      }
    }
    if(from<36272&&to>35817){
      if(side<0&&from<=35909&&to>35909){
        trees.push({variant:3,position:field(35909,1.68,-.39),shape:1.47,scale:1.32,angle:-heading(35909)})
      }
      // Orchard trees stand well inside the field. The avenue opens up
      // after the K Tree before closing over both footway and road again.
      for(const [s,bank,d,size,k] of [
        [35828,-1,3.28,1.73,6],[35841,-1,2.87,1.81,3],[35858,-1,2.94,1.72,0],
        [35869,-1,3.37,1.71,3],[35884,-1,2.68,1.69,6],[35897,-1,3.36,1.76,4],
        [35919,-1,4.16,1.38,3],[35934,-1,3.16,1.62,6],[35974,-1,8.98,1.12,5],
        [36018,-1,12.17,1.26,1],[36050,-1,3.27,1.49,6],[36068,-1,3.53,1.42,0],
        [36093,-1,2.82,1.52,3],[36116,-1,11.57,1.27,4],[36141,-1,3.25,1.42,5],
        [36167,-1,10.49,1.16,1],[36215,-1,3.87,1.4,5],[36228,-1,5.71,1.31,6],
        [36239,-1,5.39,1.48,9],[36253,-1,3.14,1.4,8],[36264,-1,3.25,1.12,4],
        [35831,1,6.76,1.63,6],[35852,1,21.68,1.43,2],[35868,1,16.81,1.22,1],
        [35842,1,5.32,1.27,5],[35862,1,9.38,1.24,4],[35876,1,7.01,1.57,6],
        [35893,1,6.92,1.32,0],[35903,1,16.25,1.28,3],[35909,1,6.47,1.41,5],
        [35918,1,8.37,1.72,3],[35928,1,5.83,1.68,6],[35962,1,8.15,1.27,2],
        [35991,1,4.78,1.29,5],[36002,1,5.28,1.19,1],[36021,1,3.81,1.31,3],[36081,1,4.58,1.44,0],[36093,1,6.07,1.59,5],
        [36106,1,3.48,1.39,6],[36133,1,2.41,1.43,3],[36172,1,5.11,1.38,4],
        [36196,1,2.69,1.43,3],[36229,1,2.47,1.4,6],[36263,1,2.72,1.46,7]]){
        if(side===bank&&s>=from&&s<to)trees.push({variant:k,position:field(s,d,-.37),
          shape:size,scale:size,angle:s,ivy:k>=6&&s>36162})
      }
      const first=Math.max(from,35818),end=Math.min(to,36270)
      if(side<0){
        for(let s=first;s<Math.min(36182,end);s+=8.6+seed()*11.43){
          const size=.79+.38*seed()
          trees.push({variant:Math.floor(seed()*6),position:field(s,15+seed()*29,-.45),
            shape:size,scale:size,angle:s})
        }
      }else{
        for(let s=first;s<end;s+=.95+seed()){
          if(s<35987){
            clump(grass,field(s,.64,.13),.86,.67+.63*seed(),green,7)
            if(s<35854||s>35897&&s<35909||s>35983)clump(leaves,field(s,4.89,-.13),2.17,1.48+2.78*seed(),green,6)
          }else if(s<36041||s>36067&&s<36112||s>36151){
            clump(leaves,field(s,2.9+seed()*2.71,-.14),3.2,2.56+seed()*3.71,green,6)
          }
        }
      }
    }
    if(from<36776&&to>36272){
      // Two wrapped trunks beside the field gate. Keep the root and the
      // sleeve on the same strip of ground behind the black and white kerb.
      if(side<0)for(const s of [36353,36366]){
        if(s>=from&&s<to)trees.push({variant:3,position:field(s,1.62,-.39),shape:1.32,scale:1.49,angle:-heading(s)})
      }
      for(const [s,bank,d,size,k] of [
        [36282,-1,3.58,1.33,4],[36301,-1,3.28,1.27,9],[36318,-1,3.66,1.33,7],
        [36341,-1,4.03,1.29,5],[36376,-1,3.84,1.29,4],[36414,-1,4.41,1.06,1],
        [36443,-1,2.49,1.51,7],[36457,-1,2.34,1.51,8],[36471,-1,2.39,1.48,9],
        [36663,-1,10.7,1.18,2],[36693,-1,8.11,1.17,4],[36701,-1,16.25,1.39,7],[36708,-1,19.31,1.28,2],
        [36739,-1,2.61,1.49,7],[36751,-1,2.9,1.47,9],[36766,-1,3.71,1.33,8],
        [36287,1,3.16,1.51,7],[36312,1,3.46,1.36,8],[36334,1,2.63,1.31,6],
        [36361,1,3.48,1.49,5],[36389,1,3.15,1.38,7],[36422,1,3.27,1.54,8],
        [36438,1,6.12,1.47,2],[36461,1,5.12,1.49,9],[36479,1,8.77,1.26,4],
        [36563,1,12.71,1.29,2],[36617,1,2.69,1.61,7],[36647,1,18.35,1.39,0],
        [36665,1,11.65,1.18,2],[36678,1,17.16,1.34,1],[36686,1,8.48,1.22,4],
        [36701,1,9.21,1.38,3],[36748,1,4.49,1.49,9],[36766,1,3.13,1.39,6],
        [36717,1,5.34,1.54,6],[36733,1,3.71,1.49,2],[36759,1,4.18,1.55,8]]){
        if(s>=from&&s<to&&side===bank)trees.push({variant:k,position:field(s,d,-.36),
          scale:size,shape:size,angle:s,ivy:k>=6})
      }
      for(let s=Math.max(from,36272);s<Math.min(to,36776);s+=.92+seed()){
        if(side<0){
          if(s<36328||s>36672&&s<36699||s>36734){
            clump(leaves,field(s,4.1+seed()*3.76,-.21),3.86,2.54+seed()*3.05,green,7)
          }
          if((s>36286&&s<36417||s>36588&&s<36714)&&seed()<.19){
            trees.push({variant:1,position:field(s,19+seed()*7,-.35),
              shape:1.12,scale:1+seed()*.37,angle:s})
          }
        }else if(s<36443||s>36712){
          clump(leaves,field(s,2.93+seed()*2.73,-.13),3.37,3.36+seed()*2.67,dark,6)
          clump(grass,field(s,.96,.21),.83,.66+seed()*.712,green,6,undefined,.15)
        }else if(s<36521||s>36532){
          if(s>36451&&s<36489||s>36671)clump(leaves,field(s,7.41+seed()*4.39,-.21),5.09,4.1+seed()*3.8,dark,7)
          for(const d of [1.04,1.72,2.39]){
            const root=field(s,d,-.045)
            clump(grass,root,1.21,.45+seed()*.42,green,6,bank(s,d),.12)
          }
        }
      }
    }
    if(from<34412&&to>34166){
      // From the apex the salt store is screened by a line of trees on
      // top of the bank. The next opening looks across the workshop lawn.
      for(const [s,bank,d,size,k] of [
        [34176,-1,3.29,1.46,8],[34195,-1,3.71,1.21,4],[34210,-1,3.25,1.37,7],
        [34213,1,3.83,1.29,2],[34224,-1,3.87,1.42,9],[34229,1,3.73,1.53,8],
        [34244,1,3.38,1.34,7],[34257,1,4.47,1.19,1],[34259,-1,9.88,1.22,4],
        [34280,-1,4.17,1.5,3],[34282,1,3.37,1.28,3],[34292,1,2.63,1.36,7],
        [34303,1,2.94,1.37,8],[34311,-1,3.8,1.29,1],[34315,1,3.21,1.24,2],
        [34328,-1,4.24,1.21,7],[34318,1,2.55,1.27,3],[34346,-1,3.71,1.33,8],
        [34355,1,3.26,1.19,5],[34368,-1,4.63,1.52,6],[34382,1,4.41,1.13,4],
        [34387,-1,4.28,1.36,3],[34406,-1,3.76,1.32,7],[34410,1,4.19,1.27,2]]){
        if(s<from||s>=to||side!==bank)continue
        trees.push({variant:k,position:field(s,d,-.34),shape:size,scale:size,angle:s,ivy:k>=6,bare:s===34224})
      }
      if(side>0)for(const [s,d] of [[34178,16],[34195,23],[34208,13],[34226,9],[34237,8],
        [34254,9],[34313,7],[34358,11],[34386,14],[34411,9],
        [34334,34],[34349,33],[34362,30],[34371,32],[34383,29],[34392,36]]){
        if(s<from||s>=to)continue
        trees.push({variant:roadsideTypes+s%5,position:field(s,d,-.34),shape:1.06,scale:1.22,angle:s})
      }
    }
    if(from<33616&&to>33194){
      // Broken crown opposite the porch, beside the overhead line.
      for(const [s,bank,d,k,size] of [
        [33199,-1,23.32,1,1.12],[33209,-1,21.71,4,1.39],[33219,-1,24.81,3,1.21],
        [33209,1,4.81,2,.84],[33221,1,6.57,1,.76],[33231,1,4.94,0,.89],
        [33237,-1,18.26,4,1.1],[33253,-1,8.74,2,1.26],
        [33279,1,9.61,3,1.39],[33295,1,6.17,2,1.16],[33301,-1,5.75,4,.96],
        [33316,1,9.22,2,1.31],[33320,-1,19.3,3,.98],[33334,1,8.4,4,1.21],
        [33311,-1,18.23,0,1.27],[33331,-1,19.81,4,1.23],[33340,-1,12.48,1,1.29],
        [33350,-1,7.33,2,1.24],[33353,1,8.17,0,.93],[33369,-1,7.19,1,1.15],
        [33389,1,6.51,4,1.07],[33399,-1,8.11,2,1.39],[33427,-1,6.42,4,1.02],
        [33439,-1,7.31,3,1.27],[33452,1,6.73,2,1.18],[33463,-1,11.68,4,.87],
        [33476,1,8.06,1,1.05],[33488,-1,7.93,0,1.28],[33524,-1,10.05,4,1.27],
        [33486,1,20.3,4,1.09],[33501,1,27.8,2,1.22],[33512,1,29.7,3,1.27],
        [33542,1,7.84,2,1.24],[33560,-1,8.65,4,1.13],[33583,-1,9.88,2,1.22],
        [33595,1,7.47,1,1.19],[33610,-1,9.53,0,1.04]]){
        if(bank===side&&s>=from&&s<to)
          trees.push({variant:roadsideTypes+k,position:field(s,d,-.34),shape:size,scale:size,angle:s})
      }
      if(side>0)for(let s=33464;s<33478;s+=1.54){
        if(s<from||s>=to)continue
        clump(leaves,field(s,2.56,-.12),2.78,2.52+seed()*.87,dark,7)
        clump(leaves,field(s,3.23,1.38),2.94,1.79+seed()*1.72,green,7)
      }
      if(side>0)for(const s of [33574,33577,33580,33583]){
        if(s<from||s>=to)continue
        const p=field(s,2.96,-.14)
        clump(leaves,p,1.84,1.79,dark,8)
        clump(leaves,field(s,2.96,.39),1.48,1.27,green,7)
      }
      if(side<0)for(let s=Math.max(33203,from);s<Math.min(to,33211);s+=.42){
        clump(leaves,field(s,2.16+.98*seed(),.23),1.62,1.13+.73*seed(),seed()<.61?green:dark,6)
      }
    }
    if(from<32423&&to>32339){
      // A broken crown stands against the sky beyond the bridge.
      for(const [s,bank,d,k,size] of [
        [32347,1,9.3,2,1.06],[32357,1,10.62,4,1.32],[32369,1,9.9,0,1.06],[32381,1,9.87,3,1.11],
        [32386,-1,7.66,1,1.14],[32393,-1,9.2,2,1.43],[32398,-1,4.45,0,.92],
        [32395,1,8.82,1,1.54],[32416,-1,7.42,4,1.07],[32419,1,6.34,3,1.1]]){
        if(bank===side&&s>=from&&s<to)
          trees.push({variant:roadsideTypes+k,position:field(s,d,-.31),shape:size,scale:size,angle:s,bare:s===32398})
      }
      for(let s=Math.max(from,32339);s<Math.min(32423,to);s+=.75+seed()*.51){
        if(side>0&&s<32392){
          clump(grass,field(s,.74+seed()*1.32,.021),1.41,.15+.14*seed(),green,6)
        }
        if(side<0&&s<32386||s>32398&&s<32416)continue
        const d=side>0&&s<32392?5.28:3.49
        const shade=green.clone().lerp(dark,.47*seed())
        clump(leaves,field(s,d,-.19),2.65,.97+seed()*1.35,shade,7)
      }
    }
    if(from<32182&&to>31919){
      // Low field trees fork at the base, unlike the row overhanging the road.
      for(const [s,bank,d,k,size] of [
        [31942,-1,5.32,2,.52],[31981,1,22.83,3,1.16],[31994,1,16.3,4,1.11],
        [32006,1,12.5,1,1.24],[32010,-1,6.24,2,.65],[32017,-1,7.43,1,.96],
        [32025,-1,6.33,4,.8],[32036,1,8.72,3,1.11],[32054,-1,5.77,4,.92],
        [32078,1,12.27,1,1.23],[32102,-1,8.25,0,1.07],[32111,-1,5.64,3,.81],
        [32132,-1,7.26,4,1.09],[32147,-1,8.14,3,1.02],[32152,1,11.1,2,1.35]]){
        if(bank===side&&s>=from&&s<to)
          trees.push({variant:roadsideTypes+k,position:field(s,d,-.28),shape:size,scale:size,angle:s})
      }
      if(side>0){
        for(let s=Math.max(31974,from);s<Math.min(to,31987.6);s+=.77){
          clump(leaves,field(s,1.6,.16),1.14,.56+seed()*.28,green,6)
          for(let i=0;i<4;i++)clump(grass,field(s+seed()*.51,1.17,.56+seed()*.19),.28,.25,gold,4)
        }
        // The trees grow through a deep bank of ivy. Loose sprays break
        // the flat face of the hedge in the shade beside the road.
        for(let s=Math.max(from,32002);s<Math.min(to,32083);s+=.48+seed()*.9){
          const d=1.62+.29*Math.cos(.27*s)
          clump(leaves,field(s,d+.57,2.47+.41*Math.cos(.11*s)),2.38,1.79+seed()*2.93,dark,7)
          if(seed()<.72)clump(leaves,field(s,d,.28),1.08,1.51+seed(),green,5)
        }
      }else{
        for(let s=Math.max(from,31974);s<Math.min(to,32170);s+=.63+seed()*.56){
          if(Math.abs(s-32014)<2||Math.abs(s-32046)<2||Math.abs(s-32125)<2)continue
          clump(grass,field(s,1.64,.14),1.34,.57+.37*seed(),green,6)
          if(s<32029||s>32101&&s<32116||s>32146)clump(leaves,field(s,3.13,.21),2.81,1.24+seed()*1.47,green,5)
        }
      }
    }
    if(from<31809&&to>28792||from<35356&&to>32719){
      // Brambles spill over the uncut banks. Leave paths and the
      // clipped garden hedge at Elmville clear of trailing branches.
      for(const [a,b,,high] of boundaries(side)){
        if(!high||a<28792||b>31809&&a<32719||b>35356||side<0&&(a>=29083&&a<29128||a>=29580&&a<29620||a>=33095&&a<33102||a>=33175&&a<33194))continue
        for(let s=Math.max(a,from)+.32;s<Math.min(to,b)-.19;s+=.59+.62*seed()){
          if(seed()>.59+.28*Math.sin(.32*s)||side>0&&(s>29140&&s<29157||s>34283&&s<34290)||side<0&&s>29534&&s<29540)continue
          const d=wallEdge(s,side)-width(s)
          const h=high*.63+.51*seed()
          clump(leaves,field(s,d+.78,h-.24),1.06+.48*seed(),.77+seed(),green,5)
          if(side>0&&d>.5)clump(grass,field(s,d+.06,.08),.53,.42+.72*seed(),green,5)
        }
      }
    }
    // The woodland edge is staggered. Leave space for the lower branches
    // on both arms of a hairpin and keep them out of adjoining buildings.
    for(let s=from+6*seed();s<to;s+=4+seed()*7){
      if(mountain(s)||cleared(s,side))continue
      const forest=wooded(s,side)
      if(!forest&&!within(avenues,s))continue
      const reach=bankReach(s,side)-width(s)
      const d=Math.min(reach-.6,7.8+seed()**2*(forest?16:6))
      if(d<5.5||!clear(s,d,1.1)||!room(s,side*(width(s)+d),3.6))continue
      const scale=.51+.75*seed()
      const shape=Math.min((d-.82)/8.4,scale*(.78+.48*seed()))
      const copper=side>0&&(s>8502&&s<8581||s>15620&&s<15661)
      const kind=copper?woodlandTypes-1:Math.floor(seed()*(woodlandTypes-1))
      trees.push({variant:roadsideTypes+kind,position:field(s,d,-.37),shape,scale,angle:seed()*TAU})
    }
    for(const [a,b,h,high] of boundaries(side)){
      const lo=Math.max(from,a),hi=Math.min(to,b)
      if(lo>=hi)continue
      if(high)section.ridges.push(hedgerow(core,leaves,side,lo,hi,h,high,rand))
      for(let s=lo+.08;s<hi;s+=.16+rand()*.42){
        const growth=.48+.44*Math.sin(.072*s+side)+.39*Math.cos(.169*s)
        const d=wallEdge(s,side)-width(s)
        const town=paved(s,side)
        const tint=green.clone().multiplyScalar(.63+.72*rand())
        const hedgeHeight=town?.72+growth:.86+.46*growth
        if(high===undefined&&(growth>.19||wooded(s,side))){
          const p=field(s,d+.99,.35)
          clump(leaves,p,.78+rand()*.68,hedgeHeight,tint,5)
          if(!town&&rand()>.6)clump(scrub,field(s,d+1.37,h*.66),1.7,1.43,rand()<.16?gold:dark,4)
        }
        if(s>15303&&s<15878||side<0&&s>34766&&s<35044){
          const bank=side<0?s>34766||s<15496||s>15525&&s<15600||s>15642&&s<15776:s>15519&&s<15580
          const glen=side<0&&s>15642&&s<15735
          const cover=(glen?.904:.46)+.38*Math.cos(s*.17+side)+.31*Math.sin(s*.39)
          if(bank&&h&&cover>.04){
            const foot=Math.max(.04,h-.95*cover)
            const yaw=heading(s)-side*Math.PI/2
            for(let k=0;k<4;k++){
              spray(leaves,field(s+k*.082,d-.082,foot),.77,h+(glen?.61:.27)-foot,
                yaw+.44*rand()-.22,.09*rand(),dark,.52,rand()*4|0,rand)
            }
            clump(leaves,field(s,d+.54,h-.23),1.08,.67+cover*.33,green,6)
          }
        }
        // Ivy overhangs the low wall along the Peel Road footway.
        if(side>0&&s>=2130&&s<2747&&clear(s,d,.46)){
          const fall=.155+.32*growth+.16*rand()
          if(fall>.2)clump(leaves,field(s,d-.063,h-fall*.71),.87+rand()*.3,fall+.34,tint,6)
          if((s>2570||growth>.64)&&!peelGroups.some(([a,n])=>s>a-1&&s<a+.84*n+.54))
            clump(leaves,field(s,d+.58,h-.28),1.42,.57+growth*.36,green,6)
        }
        if(side<0&&s>=2188&&s<2223){
          clump(grass,field(s,.99,-.04),.82,.24+.19*rand(),tint,6,undefined,.27)
          clump(grass,field(s,1.54,-.07),1.12,.26+.22*rand(),tint,6,undefined,.32)
        }
        if(s>2617&&s<2777){
          if(side<0||s>2747)clump(leaves,field(s,d+.041,h-.37),1.03,.57+.41*growth,tint,6)
          if(side>0&&s>2642&&s<2697)clump(leaves,field(s,d+.83,.21),2.66,1.23+growth,green,5)
        }
        if(side>0&&s>=2844&&s<2861)clump(leaves,field(s,d+1.36,.29),2.88,2.27+growth,tint,6)
        if(side<0&&s>2232&&s<2774){
          if(growth>.46)clump(leaves,field(s,d+.36,h-.19),.89,.25+growth*.39,tint,5)
          if(growth>.81)clump(grass,field(s,.345,-.054),.44,.22*growth,tint,4)
          continue
        }
        if(s>15781&&s<16357||side<0&&(s>15640&&s<15736||s>=15905&&s<15931||s>=16360&&s<16396))continue
        if(!town&&!(side>0&&s>=33250&&s<33289)&&!(side<0&&(s>2833&&s<2863||s>=32416&&s<32489||s>=32534&&s<32608||s>=32664&&s<32714))&&d>.36&&!obstacles.some(([a,b])=>s>a-.6&&s<b+.6))
          clump(grass,field(s,.411+rand()*.093,-.07),.37+rand()*.31,.16+.44*rand(),tint,4)
      }
    }
    // A narrow mown strip, then wind-combed tussocks and rushes. Use
    // their own seed so this fringe cannot relocate a tree or a gateway.
    const verge=rng(32911+from*53+side)
    if(mountain(from)||mountain(to))for(let s=from+verge()*.31;s<to;s+=.19+.32*verge()){
      if(!mountain(s)||paved(s,side))continue
      if(side>0&&s>=54537&&s<54737)continue
      const d=.53+verge()*1.13
      if(side<0&&d<channelWidth(s)+.26)continue
      if(!clear(s,d,1.4)||d+.4>bankReach(s,side)-width(s))continue
      const patch=.5+.27*Math.sin(s*.53+side)+.23*Math.cos(s*.154+1.8*d)
      const h=.191+(.087+.249*patch)*(d-.29)
      const tip=green.clone().lerp(gold,.04+.11*patch)
      const root=field(s,d,-.062),slope=bank(s,d)
      for(let i=0;i<3;i++)spray(grass,root,.36+.46*verge(),h*(.72+.46*verge()),
        heading(s)+i*2.09,.09*h,tip,.28,verge()*(1.3+patch)|0,verge,slope)
    }
    if(!urban(from)||wooded(from,side))for(let s=from;s<to;s+=.218+rand()*.22){
      if(s>2804&&s<2850||within(forecourts,s))continue
      // At a switchback the next verge can be just metres away.
      const reach=bankReach(s,side)-width(s)
      const near=paved(s,side)?wallEdge(s,side)-width(s)+1.24:1.6
      const d=near+rand()**2*Math.min(17,Math.max(0,reach-near))
      if(!clear(s,d,mountain(s)?1.6:.5))continue
      if(side<0&&(s>16159&&s<16166&&d<7||s>15895&&s<15942&&d<21||s>=16358&&s<16399&&d<14.5))continue
      if(s>=16454&&s<16529&&side>0&&d<24||side<0&&s>=16558&&s<16565&&d<5.8)continue
      if(side>0&&s>=33250&&s<33273&&d<3.9)continue
      if(side>0&&s>=32336&&s<32394&&d<4.18||side<0&&s>32358&&s<32370&&d<3.48)continue
      if(side<0&&s>32170&&s<32184&&d<5.6||side<0&&s>31768&&s<31809||s>=31809&&s<31970&&d<6||side>0&&s>31970&&s<32138&&d<8)continue
      if(side>0&&(s>=31113&&s<31317||s>31686&&s<31750||s>=32553&&s<32583&&d<4.9||s>=32665&&s<32710&&d<6.9))continue
      if(side>0&&s>=33476&&s<33529&&d<8.6)continue
      if(side>0&&s>=34274&&s<34406&&d>1.17)continue
      if(side>0&&s>=34836&&s<35043&&d>1.26)continue
      if(side>0&&s>=54688&&s<54737&&d<23)continue
      if(s>24560&&s<34412&&!room(s,side*(width(s)+d),.28))continue
      const tint=green.clone().lerp(gold,rand()**3).multiplyScalar(.67+.66*rand())
      const pasture=s>36444&&s<36774||side<0&&s>35687&&s<36189||s>34412&&s<35356||s>=33616&&s<34166||side<0&&s>31968&&s<32608||side>0&&(s>33170&&s<33250||s>33381&&s<33465)||s>31442&&s<31697||side<0&&s>8325&&s<8835||s>16652&&s<17295||side>0&&s>21100&&s<21630||s>22255&&s<22532||side<0&&(s>24215&&s<24447||s>25206&&s<25418)
      const root=field(s,d,-.14),slope=bank(s,d)
      const upland=mountain(s),wind=upland?exposure(root,slope):0
      if(upland)tint.lerp(green,.61).multiplyScalar(1.17)
      else if(s>15781&&s<16357)tint.lerp(color(0x749159),.75)
      const growth=upland?.69-.33*wind:pasture?.39:1
      clump(grass,root,.84+rand()*.78,(.53+.48*rand())*growth,tint,4,slope,upland?.42-.39*wind:s>15781&&s<16357?.21:1)
      if(upland){
        const offset=4.1+rand()*Math.min(34,reach-4.1)
        if(reach<5||!clear(s,offset,1.2)||s>49658&&s<49858&&offset<19)continue
        const p=field(s,offset,-.136)
        // Sheltered thickets give way to short, dry growth. Carry the
        // change across section boundaries in the bank coordinates.
        const size=.58+.35*Math.sin(s*.067+side+offset*.21)
          +.25*Math.sin(.274*s+offset*.63)+.18*Math.cos(s*.483+side)
        if(size<.62)continue
        const incline=bank(s,offset),exposed=exposure(p,incline)
        const bloom=Math.max(.21,Math.min(1,.41+.46*Math.sin(.094*s+side)+.14*size))*(.47-.43*exposed)
        const hue=dark.clone().lerp(gold,.21*(1.38-size))
        clump(scrub,p,.48+1.18*size,(.18+(.29+rand()*.61)*size)*(1-.61*exposed),hue,4,incline,bloom)
      }else if(wooded(s,side)&&!cleared(s,side)){
        const shrub=Math.min(reach,5+rand()*11)
        if(clear(s,shrub,1.8))clump(leaves,field(s,shrub,-.27),3.5,2.28+rand()*2,green,4)
      }
    }
  }
  section.add('interior',core.geometry())
  section.add('hedge',leaves.geometry())
  section.add('gorse',scrub.geometry())
  section.add('tufts',grass.geometry())
  return trees
}

// Ivy follows the bends in the trunk and thins out below the crown.
function ivy({trunk,rings},seed){
  const leaves=new Batch(),rand=rng(seed)
  const green=color(0x879958)
  for(let k=1;k<=4;k++){
    const foot=trunk[k-1],tip=trunk[k]
    const n=Math.ceil(foot.distanceTo(tip)*11)
    for(let j=0;j<n;j++){
      const t=j/n,p=foot.clone().lerp(tip,t)
      const a=j*2.4+.29*rand()+k,r=rings[k-1]*(1-t)+rings[k]*t
      const w=.64+.61*rand()+.16*Math.sin(3*p.y)
      const shade=green.clone().multiplyScalar(.46+.62*rand())
      spray(leaves,[p.x+r*Math.cos(a),p.y,p.z+r*Math.sin(a)],w,.74+.51*rand(),
        a+1.57,.16+.35*rand(),shade,.34,rand()*4|0,rand)
    }
  }
  return leaves
}

// Mature trees share branch and leaf buffers. Vary rotation, scale and
// canopy width independently of the patch in which the tree is loaded.
function specimens(bark,oak,hedge){
  const types=[]
  for(let i=0;i<=oldOak;i++){
    const wood=new Batch(),crown=new Batch()
    const pruned=i<roadsideTypes
    const wind=pruned?i>8?.45:0:i%4===1?.55:0
    const base=[0,0,i*3.45]
    const stem=i===oldOak?tree(wood,crown,base,12.8,true,0,true,1.76):
      tree(wood,crown,base,pruned?10:8,pruned&&i%3===0,wind,pruned)
    if(i===roadsideTypes+woodlandTypes-1){
      for(let j=0;j<crown.colors.length;j+=3){
        crown.colors[j]*=.81
        crown.colors[j+1]*=.225
        crown.colors[j+2]*=.62
      }
    }
    const sample=new T.Group()
    wood.add(sample,bark)
    sample.children[0].geometry.userData.branches=stem.counts
    crown.add(sample,oak)
    if(pruned)ivy(stem,i+144).add(sample,hedge)
    for(const mesh of sample.children){
      mesh.geometry.translate(0,0,-i*3.45)
      mesh.geometry.userData.shared=true
    }
    types.push(sample.children)
  }
  return types
}

function branchShadow(renderer,object,view,light,geometry){
  branchRange.call(this,renderer,null,light,geometry)
}

export function vegetation(maps,renderer){
  const bark=new T.MeshLambertMaterial({vertexColors:true,map:maps.bark,side:T.DoubleSide})
  const {oak,hedge,gorse,tufts}=botany(maps)
  // A species can first appear kilometres into the race. Finish its
  // canvas upload and mip chain before the lighting survey can request it.
  for(const {map} of [oak,hedge,gorse,tufts])renderer.initTexture(map)
  const interior=new T.MeshLambertMaterial({map:maps.moss,vertexColors:true,side:T.DoubleSide})
  // Block leaf sprays on the far side before sampling their masks and lighting.
  interior.userData.earlyDepth=true
  const models=specimens(bark,oak,hedge)
  const branches=foliage(renderer,[roadsideTypes,roadsideTypes+2,0,9].map(i=>models[i].slice(0,2)),hedge.map)
  const clock={value:0,wakes:{value:Array.from({length:4},()=>new T.Vector4())}}
  bend(tufts,clock,.105)
  bend(gorse,clock,.052)
  bend(hedge,clock,.035)
  bend(oak,clock,.032,false)
  const shadows=new Map()
  function build(scene,trees){
    for(const {variant,position,shape,scale,angle,ivy,bare} of trees){
      const breadth=shape*(1+.121*Math.sin(position[0]*.32+position[2]*.71))
      for(const type of models[variant]){
        if(type.material===hedge&&!ivy||type.material===oak&&bare)continue
        const mesh=new T.Mesh(type.geometry,type.material)
        mesh.castShadow=mesh.receiveShadow=true
        mesh.position.set(...position)
        mesh.scale.set(shape,scale,breadth)
        mesh.rotation.y=angle
        if(type.material===bark){
          const g=mesh.geometry
          if(!g.boundingSphere)g.computeBoundingSphere()
          mesh.userData.extent=(g.boundingSphere.center.length()+g.boundingSphere.radius)*Math.max(shape,scale,breadth)
          mesh.onBeforeRender=branchRange
          mesh.onBeforeShadow=branchShadow
        }
        scene.add(mesh)
      }
    }
    for(const mesh of scene.children){
      const m=mesh.material
      if(!m.userData.sway||!mesh.castShadow)continue
      if(!shadows.has(m)){
        const depth=new T.MeshDepthMaterial({map:m.map,alphaTest:m.alphaTest,side:m.side})
        bend(depth,clock,...m.userData.sway)
        shadows.set(m,depth)
      }
      mesh.customDepthMaterial=shadows.get(m)
    }
  }
  function update(r){
    clock.value=r.elapsed
    r.riders.forEach(({s,x,v,vx},i)=>{
      const [px,,pz]=point(s,x),a=heading(s)
      clock.wakes.value[i].set(px,pz,v*Math.sin(a)+vx*Math.cos(a),vx*Math.sin(a)-v*Math.cos(a))
    })
  }
  return {materials:{interior,hedge,gorse,tufts},branches,build,update}
}
