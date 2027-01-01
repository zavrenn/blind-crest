import * as T from 'three'
import {Batch,color,grid,distanceIndex} from './geometry.js'
import {terrainStride} from './culling.js'
import {rng,point,heading,smooth,wallEdge,wallTop,urban} from './track.js'

export function masonry(maps){
  const stone=new T.MeshStandardMaterial({map:maps.lichen,normalMap:maps.lichenN,
    normalScale:new T.Vector2(.56,.56),roughness:.94,flatShading:true,vertexColors:true,side:T.DoubleSide})
  stone.onBeforeCompile=shader=>{
    shader.uniforms.slate={value:maps.cliff}
    shader.fragmentShader='uniform sampler2D slate;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 lichen=texture2D(map,vMapUv,-.36).rgb;
      vec3 land=texture2D(slate,vMapUv*.447).rgb;
      float grain=texture2D(map,vMapUv*1.92,-.34).g;
      float y=dot(lichen,vec3(.31,.63,.06));
      float growth=smoothstep(.194,.354,lichen.g+.21*(land.g-.13));
      float crust=smoothstep(.168,.256,land.g+grain*.42-lichen.r*.43);
      vec3 rock=mix(vec3(y),lichen,.167)*vec3(.84,.96,1.134)*.73;
      rock+=vec3(.056,.061,.067)+land*.173+max(.0,grain-.064)*.19;
      rock=mix(rock,vec3(.406,.467,.47)*(.59+1.42*y),growth*.62);
      rock=mix(rock,vec3(.349,.296,.119)*(.43+1.82*y),crust*.247);
      diffuseColor.rgb*=rock;`)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        // Warm diffuse fill from sunlit tarmac on the lower faces.
        vec3 n=normal*mat3(viewMatrix);
        float road=1.-smoothstep(-.65,.83,n.y);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.123,.108,.086)*road;
      `)
  }
  return stone
}

function hotelFence(section,start,end){
  const rail=new Batch(),wood=color(0x3e3430),endGrain=color(0x241e1a)
  const sill=color(0x8c8071),shade=color(0x51473f)
  const at=(s,d,h)=>point(s,-wallEdge(s,-1)-d,h)
  // Four horizontal boards follow the gradient on a low concrete sill.
  for(let s=start;s<end;s++){
    const t=Math.min(s+1,end)
    const face=(d,y)=>at(s,d,y),next=(d,y)=>at(t,d,y)
    rail.quad(face(-.04,-.21),next(-.04,-.21),next(-.04,.29),face(-.04,.29),sill,1,1,0,0,shade)
    rail.quad(face(-.04,.29),next(-.04,.29),next(.25,.29),face(.25,.29),sill)
    if(s>start&&s%2===0)rail.box(face(.104,.22),.116,.94,.127,heading(s),wood,endGrain)
    for(let i=0;i<4;i++){
      const y=.307+.211*i,h=y+.193
      rail.quad(face(0,y),next(0,y),next(0,h),face(0,h),wood,1,1,0,0,endGrain)
      rail.quad(face(0,h),next(0,h),next(.05,h),face(.05,h),wood)
    }
  }
  for(const s of [start,end]){
    rail.box(at(s,.1,.18),.108,.996,.118,heading(s),wood,endGrain)
    rail.quad(at(s,-.04,-.21),at(s,.25,-.21),at(s,.25,.29),at(s,-.04,.29),shade)
  }
  section.add('trim',rail.geometry())
}

const renderedWalls=[[12666,12734],[16360,16396],[20409,20458],[20484,20509],[21022,21044],[21824,21853],[23310,23369],[23443,23509],[23888,23906],[24121,24132],[24483,24517,1],
  [27722,27732,1],[27765,27768],[32720,32731],[32934,32951,1],[33139,33157],[33199,33211],[33250,33271,1],[33273,33289,1],
  [33479,33520,1],[33558,33585,1],[34177,34199,1],[54537,54549,1],[54670,54689,1]]

// Dressed stone around the houses gives way to irregular field walls.
// Keep the chipped shoulders tight against the mortar between courses.
export function wall(section,side,start,end,high){
  if(side<0&&start>=15600&&start<15633)return hotelFence(section,start,end)
  const random=rng(918+start*147+side*43)
  const rand=(min,max)=>min+(max-min)*random()
  const edge=s=>wallEdge(s,side)
  const bridge=side>0&&start>=2014&&end<=2248
  const peel=start>=2129&&end<=2974
  const valley=start>=15303&&end<=15957
  const garden=side<0&&start>=15905.7&&end<=15930.7
  const fieldWall=garden||side<0&&(start>=32416&&end<=32489||start>=32664&&end<=32714||start>=33448&&end<=33463||start>=34242&&end<=34266)
  const sleepers=side>0&&start>=34276&&end<=34291
  const town=!bridge&&!peel&&!fieldWall&&urban((start+end)/2)
  const top=s=>fieldWall||sleepers?high:wallTop(s,high)
  const length=end-start
  const rendered=renderedWalls.some(([a,b,bank=-1])=>side===bank&&start>=a&&end<=b)
  const bed=grid(5,Math.ceil(length*2),(b,u,v,j)=>{
    const s=start+v*length, k=side>0?j:5-j
    if(rendered){
      // White rendered masonry has a narrow projecting cap.
      const d=[-.063,-.059,-.089,-.089,.475,.475][k]
      const y=[-.24,high,high,high+.084,high+.084,-.36][k]
      const shade=[.86,1.62,1.35,1.62,1.21,.65][k]
      const wrap=[-.24,high,high+.03,high+.114,high+.678,high+2.43][k]
      const pigment=side<0&&start>=16360&&end<=16396?(k<2?[shade*.42,shade*.39,shade*.34]:[.09,.082,.079]):
        side>0&&start>=34177&&end<=34199?[shade*.84,shade*.62,shade*.349]:
        side>0&&start>=33250&&end<=33271&&k<2?[shade*.17,shade*.047,shade*.032]:[shade*.89,shade,shade*1.13]
      b.vertex(point(s,side*(edge(s)+d),y),pigment,s,wrap)
      return
    }
    const inset=[.011,.012,.016,.224,.477,.493][k]
    const h=[-.26,.45,.96,.98,.97,-.4][k]
    b.vertex(point(s,side*(edge(s)+inset),h*top(s)),town?[.169,.194,.222]:[.49,.574,.74],s/2,h*.6)
  })
  if(rendered){
    // Return the render around the ends, including gaps for side roads.
    for(const i of [0,bed.getAttribute('position').count-6]){
      bed.setIndex([...bed.index.array,i,i+1,i+4,i,i+4,i+5,i+1,i+2,i+3,i+1,i+3,i+4])
    }
  }
  section.add(rendered||town?'parget':'moss',bed)
  // The continuous core blocks the fields behind the individual stones.
  // Use the actual upper edge so gaps and lowered walls stay open.
  const ridge=[],positions=bed.getAttribute('position')
  for(let j=side>0?2:3;j<positions.count;j+=6)
    ridge.push(positions.getX(j),positions.getY(j),positions.getZ(j))
  section.ridges.push(new Float32Array(ridge))
  if(rendered)return
  const b=new Batch()
  if(sleepers){
    // Stacked sleepers retain the bank at the foot of the quarry drive.
    const post=color(0x665e50)
    const p=(s,h,d)=>point(s,edge(s)+d,h)
    for(let i=0;i<5;i++){
      const y=high-(i+1)*.19,tone=color(i%2?0xbcad98:0xc4b8a7)
      for(const s of [start,end]){
        b.quad(p(s,y,.016),p(s,y,.51),p(s,y+.178,.51),p(s,y+.178,.016),tone,.49,.178,0,0,post)
      }
      for(let a=start;a<end;a++){
        const t=Math.min(a+1,end)
        b.quad(p(t,y,.016),p(a,y,.016),p(a,y+.178,.016),p(t,y+.178,.016),tone,1,.178,a,0,post)
        b.quad(p(t,y+.178,.016),p(a,y+.178,.016),p(a,y+.178,.51),p(t,y+.178,.51),tone)
      }
    }
    for(let s=start+.073;s<end;s+=2.48)b.line(p(s,-.23,-.016),p(s,high+.03,-.016),.079,post)
    section.add('trim',b.geometry())
    return
  }
  // Store consecutive stones together across all courses. This lets a
  // reflection face skip the parts of a long wall outside its frustum.
  const strips=Array.from({length:Math.ceil(length)},()=>[])
  const distant=strips.map(()=>[])
  // Thin courses of slate beneath a continuous pale concrete cap.
  if(garden){
    const cap=grid(8,Math.ceil(length*2),(b,u,v,j)=>{
      const s=start+v*length
      const d=[.54,.54,.49,.39,.218,.04,-.058,-.105,-.105][j]
      const h=[-.041,.06,.113,.164,.186,.164,.113,.06,-.041][j]
      b.vertex(point(s,-edge(s)-d,high+h),[1.32,1.25,1.14],s*.52,j*.079)
    })
    section.add('parget',cap)
  }else if(fieldWall){
    const cap=grid(3,Math.ceil(length*2),(b,u,v,j)=>{
      const s=start+v*length
      const d=[.53,.53,-.143,-.143][side<0?j:3-j],h=j===1||j===2?.107:-.024
      b.vertex(point(s,side*(edge(s)+d),high+h),[1.12,1.03,.91],s*.61,j*.21)
    })
    section.add('parget',cap)
  }
  const levels=Math.round((high+.096)/(fieldWall?.117:town?.134:.16))
  const bedHeight=(s,k)=>{
    const f=k/levels
    const split=.029*Math.sin(s*1.6+k*1.2)+.032*Math.sin(s*.35+k*5.1)+.03*Math.cos(.48*s+1.9*k)
    return (top(s)+.116)*f-.116+Math.sin(f*Math.PI)*split*(town?.46:.93)
  }
  for(let row=0;row<levels+(fieldWall?0:1);row++){
    const coping=row===levels
    const capped=coping&&(town||(side<0?start>=25347&&start<25488:start>=31080&&start<31113))
    let prev=start
    while(prev<end-.002){
      const len=capped?rand(.77,1.33):rand(.146,.632)*(coping?.86:1+.186*Math.cos(.377*prev+row*2.65))
      const next=prev+len+.119>end?end:prev+len
      const s=(prev+next)*.5
      const strip=Math.floor(s-start)
      b.index=strips[strip]
      const ds=(capped?.5:town?.502:.517)*(next-prev)
      // Lay coping slabs on the chord between their two ends so that
      // adjacent tops meet even when the wall changes slope.
      const low=capped?(top(prev)+top(next))*.5:bedHeight(s,row)
      const high=capped?low+.093:coping?low+rand(.081,.177):bedHeight(s,row+1)
      const dh=(high-low)*(capped||town?.5:.537)
      const y=(high+low)*.5
      const reach=capped?.093:town?rand(.006,.024):rand(.014,.053)
      const tilt=capped?0:rand(-1,1)*(town?.056:.125)
      const skew=capped?0:rand(-1,1)*(town?.035:.085)
      const col=capped?rand(1.16,1.35):rand(.653,1.246)*(town?.74:1)
      const r=rand(.96,1.09),blue=rand(.93,1.072)
      // Adjacent runs come from the same quarry. The sheltered lower
      // courses carry moss, while exposed slate bleaches along the top.
      const slate=.5+.32*Math.sin(s*.087+side)+.18*Math.cos(s*.033)
      const damp=smooth(.77,.12,y)*smooth(-.35,.68,Math.sin(s*.61+side)+.53*Math.sin(s*.241))
      const bedTint=col*(valley?.52:peel?.71:1)*(.817+.419*slate)*(1-.352*damp)
      const red=r*(1.034-.164*slate-.16*damp),green=1+.054*damp,cool=blue*(.953+.216*slate-.289*damp)
      // Whitewash the ends of village walls.
      const endPaint=s<478&&Math.min(s-start,end-s)<.891&&length<46
      const paint=capped&&side>0&&start>=31080&&start<31113?2.21:endPaint?1.37:1
      const endFace=next===end?1:prev===start?-1:0
      const u0=random(),v0=random(),scale=rand(.43,1.09)
      const slope=(top(next)-top(prev))/(next-prev)
      const startIndex=b.vertices.length/3
      function corner(f,h,d,ao){
        const along=s+ds*(f+h*skew)
        const height=y+dh*(h+f*tilt)+(along-s)*slope*(coping?1:row/levels)
        const x=side*(edge(along)+d+height*.019)
        const coat=1+(paint-1)*smooth(.18,-.04,d)*smooth(.28,.79,ao)
        const shade=bedTint*coat*ao*(.43+.57*smooth(-.14,.367,height))
        // Unfold the shoulders away from the centre on both sides.
        // At a gateway carry the grain around the exposed end as well.
        const wrap=.693*(d+reach)
        const face=Math.max(0,endFace*f)
        const u=along-s+f*(wrap+face*(d-wrap))
        const v=height-y+h*wrap*(1-face)
        b.vertex(point(along,x,height),[red*shade,green*shade,cool*shade],
          u0+scale*u,v0+scale*v)
      }
      // Four broken corners define the silhouette. The intermediate
      // points split each long edge in the near mesh only.
      const arc=[]
      const clip=()=>capped?.995:rand(town?.93:.812,1)
      for(let i=0;i<4;i++){
        const f=i===0||i===3?1:-1,h=i<2?-side:side
        arc.push([f*clip(),h*clip()])
        const d=rand(-.64,.64)
        arc.push(i%2?[f,d]:[d,h])
      }
      const count=arc.length,exposed=endFace||row>=levels-1
      corner(rand(-.36,.36),rand(-.32,.32),-reach,1)
      for(const [f,h] of arc){
        const r=capped?.984:rand(town?.943:.902,.998)
        corner(f*r,h*r,-reach*(capped?1:rand(.68,1.217)),rand(.723,1.039))
      }
      for(const [f,h] of arc){
        const d=capped?-.073:rand(.019,.032)
        corner(f,h,d,coping&&h>0?1:rand(.537,.766))
      }
      // The core hides the backs except at the ends and on top.
      if(exposed)for(const [f,h] of arc)corner(f,h,capped?.526:rand(.437,.554),coping?.88:.53)
      function faces(index,step){
        const back=startIndex+1+2*count
        for(let j=0;j<count;j+=step){
          const a=startIndex+1+j,c=startIndex+1+(j+step)%count
          index.push(startIndex,a,c)
          for(let k=count;k<=(exposed?2:1)*count;k+=count){
            index.push(a+k-count,a+k,c+k,a+k-count,c+k,c+k-count)
          }
          if(exposed&&j&&j+step<count)index.push(back,back+j+step,back+j)
        }
      }
      faces(b.index,1)
      faces(distant[strip],2)
      prev=next
    }
  }
  b.index=[].concat(...strips)
  const g=b.geometry()
  if(g&&g.index.count>=3*terrainStride)distanceIndex(g,distant)
  section.add('lichen',g)
}
