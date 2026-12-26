import * as T from 'three'
import {Batch,color,grid,TAU} from './geometry.js'
import {terrainStride} from './culling.js'
import {rng,point,heading,smooth,wallEdge,wallTop} from './track.js'

export function masonry(maps){
  const stone=new T.MeshStandardMaterial({map:maps.lichen,normalMap:maps.lichenN,
    normalScale:new T.Vector2(.87,.87),roughness:.94,vertexColors:true,side:T.DoubleSide})
  stone.onBeforeCompile=shader=>{
    shader.uniforms.slate={value:maps.cliff}
    shader.fragmentShader='uniform sampler2D slate;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 lichen=texture2D(map,vMapUv,-.36).rgb;
      vec3 land=texture2D(slate,vMapUv*.447).rgb;
      float grain=texture2D(map,vMapUv*1.92,-.34).g;
      float y=dot(lichen,vec3(.31,.63,.06));
      float growth=smoothstep(.093,.269,lichen.g+.22*(land.g-.13));
      float crust=smoothstep(.168,.256,land.g+grain*.42-lichen.r*.43);
      vec3 rock=mix(vec3(y),lichen,.23)*vec3(.88,.986,1.114)*1.32;
      rock+=vec3(.024,.026,.031)+land*.268+max(.0,grain-.064)*.46;
      rock=mix(rock,vec3(.61,.667,.69)*(.58+1.85*y),growth*.83);
      rock=mix(rock,vec3(.422,.302,.068)*(.47+2.*y),crust*.417);
      diffuseColor.rgb*=rock;`)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        // Warm diffuse fill from sunlit tarmac on the lower faces.
        vec3 n=normal*mat3(viewMatrix);
        float road=1.-smoothstep(-.65,.83,n.y);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.168,.151,.124)*road;
      `)
  }
  return stone
}

// Twin corrugated steel beams in front of the cottage at Glen Helen.
function guardrail(section,start,end){
  const rail=new Batch(),steel=color(0x878d93),shade=color(0x3f474b)
  const at=(s,d,h)=>point(s,-wallEdge(s,-1)-d,h)
  for(let s=start;s<end;s+=.5){
    const t=Math.min(s+.5,end)
    if(s%2===0)rail.box(at(s,.14,-.24),.11,1.08,.15,heading(s),steel,shade)
    for(const h of [.17,.53]){
      const row=u=>[.046,-.06,-.06,.014,-.06,-.06,.046].map((d,i)=>at(u,d,h+i*.052))
      const a=row(s),b=row(t)
      for(let k=1;k<a.length;k++)
        rail.quad(a[k-1],b[k-1],b[k],a[k],k%3===1?shade:steel)
    }
  }
  section.add('trim',rail.geometry())
}

const renderedWalls=[[12666,12734],[16298,16332],[20409,20458],[20484,20509],[21022,21044],[21824,21853],[23310,23369],[23443,23509],[23888,23906],[24121,24132],[24483,24517,1],
  [27722,27732,1],[27765,27768],[32720,32731],[32934,32951,1],[33139,33157],[33199,33211],[33250,33271,1],[33273,33289,1],
  [33479,33520,1],[33558,33585,1],[34177,34199,1]]

// Uneven courses of split fieldstone. Each stone has a broken face, a
// rounded shoulder and an inset edge darkened where it beds on its neighbours.
export function wall(section,side,start,end,high){
  if(side<0&&start>=15600&&start<15633)return guardrail(section,start,end)
  const random=rng(918+start*147+side*43)
  const rand=(min,max)=>min+(max-min)*random()
  const edge=s=>wallEdge(s,side)
  const fieldWall=side<0&&(start>=32416&&end<=32489||start>=32664&&end<=32714||start>=33448&&end<=33463||start>=34242&&end<=34266)
  const sleepers=side>0&&start>=34276&&end<=34291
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
      const pigment=side>0&&start>=34177&&end<=34199?[shade*.84,shade*.62,shade*.349]:
        side>0&&start>=33250&&end<=33271&&k<2?[shade*.17,shade*.047,shade*.032]:[shade*.89,shade,shade*1.13]
      b.vertex(point(s,side*(edge(s)+d),y),pigment,s,wrap)
      return
    }
    const inset=[.078,.088,.094,.224,.477,.493][k]
    const h=[-.26,.45,.96,.98,.97,-.4][k]
    b.vertex(point(s,side*(edge(s)+inset),h*top(s)),[.245,.258,.256],s/2,h*.6)
  })
  if(rendered){
    // Return the render around the ends, including gaps for side roads.
    for(const i of [0,bed.getAttribute('position').count-6]){
      bed.setIndex([...bed.index.array,i,i+1,i+4,i,i+4,i+5,i+1,i+2,i+3,i+1,i+3,i+4])
    }
  }
  section.add(rendered?'parget':'moss',bed)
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
  if(fieldWall){
    const cap=grid(3,Math.ceil(length*2),(b,u,v,j)=>{
      const s=start+v*length
      const d=[.53,.53,-.143,-.143][j],h=j===1||j===2?.107:-.024
      b.vertex(point(s,-edge(s)-d,high+h),[1.12,1.03,.91],s*.61,j*.21)
    })
    section.add('parget',cap)
  }
  const levels=Math.round((high+.096)/(fieldWall?.117:.208))
  const bedHeight=(s,k)=>{
    const f=k/levels
    return (top(s)+.116)*f-.116+Math.sin(f*Math.PI)*(.046*Math.sin(s*2.8+k*1.2)+.043*Math.sin(s*.35+k*5.1)+.042*Math.cos(.48*s+1.9*k))
  }
  for(let row=0;row<levels+(fieldWall?0:1);row++){
    const coping=row===levels
    const capped=coping&&(side<0?start>=25347&&start<25488:start>=31080&&start<31113)
    const repair=side===1&&start>975&&start<1649
    let prev=start
    while(prev<end-.002){
      const soldier=coping&&repair&&Math.sin(.35*prev)+Math.sin(.104*prev)>.68
      const len=capped?rand(.77,1.33):rand(.172,.743)*(soldier?.62:coping?.769:.949+.294*Math.cos(.377*prev+row*2.65))
      const next=prev+len+.153>end?end:prev+len
      const s=(prev+next)*.5
      const strip=Math.floor(s-start)
      b.index=strips[strip]
      const ds=.532*(next-prev)
      const low=bedHeight(s,row)
      const high=capped?low+.14:coping?low+rand(.087,.213)*(soldier?1.35:.92):bedHeight(s,row+1)
      const dh=(high-low)*.559
      const y=(high+low)*.5
      const count=11
      const reach=fieldWall?rand(.023,.071):capped?.195:rand(.048,.152)
      const shape=fieldWall?.275:rand(.216,.791)
      const tilt=capped?0:rand(-.307,.307),skew=capped?0:rand(-.224,.224)
      const col=rand(.61,1.48)*(side>0?s>=32337&&s<32421||s>=34327&&s<34393?.71:s>1000?1.916:1.5:1.186)
      const r=rand(.92,1.13),blue=rand(.83,1.07)
      // Adjacent runs come from the same quarry. The sheltered lower
      // courses carry moss, while exposed slate bleaches along the top.
      const slate=.5+.32*Math.sin(s*.087+side)+.18*Math.cos(s*.033)
      const damp=smooth(.77,.12,y)*smooth(-.35,.68,Math.sin(s*.61+side)+.53*Math.sin(s*.241))
      const bedTint=col*(.79+.44*slate)*(1-.463*damp)
      const red=r*(1.092-.178*slate-.19*damp),green=1+.061*damp,cool=blue*(.883+.222*slate-.327*damp)
      // Whitewash the ends of village walls and alternate dark and
      // light bands on the low inside stones at the apex.
      const marked=side>0&&(s>1092&&s<1162||s>2090&&s<2167)&&low<.387
      const endPaint=s<478&&Math.min(s-start,end-s)<.891&&length<46
      const paint=capped&&side>0?2.21:marked?(Math.floor(s/2.74)%2?.216:3.19):endPaint?1.37:1
      const endFace=next===end?1:prev===start?-1:0
      const u0=random(),v0=random(),scale=rand(.43,1.09)
      const slope=(top(next)-top(prev))/(next-prev)
      const startIndex=b.vertices.length/3
      function corner(f,h,d,ao){
        const along=s+ds*(f+h*skew)
        const height=y+dh*(h+f*tilt)+(along-s)*slope*(coping?.69:.24)
        const x=side*(edge(along)+d+height*(.036+.026*Math.cos(.34*s)))
        const coat=1+(paint-1)*smooth(.18,-.04,d)*smooth(.28,.79,ao)
        const shade=bedTint*coat*ao*(.43+.57*smooth(-.14,.367,height))
        // Unfold the shoulders away from the centre on both sides.
        // At a gateway carry the grain around the exposed end as well.
        const wrap=.714*(d+reach)
        const face=Math.max(0,endFace*f)
        const u=along-s+f*(wrap+face*(d-wrap))
        const v=height-y+h*wrap*(1-face)
        b.vertex(point(along,x,height),[red*shade,green*shade,cool*shade],
          u0+scale*u,v0+scale*v)
      }
      corner(rand(-.36,.36),rand(-.32,.32),-reach,1)
      const arc=[]
      for(let j=0;j<count;j++){
        const a=-side*(j+.075+rand(-.19,.19))*TAU/count
        const half=x=>Math.sign(x)*Math.abs(x)**shape*rand(.891,1.108)
        arc.push([half(Math.cos(a)),half(Math.sin(a))])
      }
      // The continuous wall core hides the backs of bedded stones.
      // Keep the exposed ends and upper courses in the round. Consume
      // the same quarry variations so the face of every stone is fixed.
      const enclosed=!endFace&&high+.12<.93*top(s)
      for(let band=0;band<(enclosed?3:4);band++){
        const base=startIndex+1+band*count
        for(let j=0;j<count;j++){
          const [f,h]=arc[j]
          if(!band)corner(f*rand(.56,.84),h*rand(.58,.84),-reach*rand(.704,1.116),rand(.86,1.08))
          if(band===1)corner(f,h,rand(-.048,.023),coping&&h>0?.99:rand(.504,.788))
          if(band===2)corner(f*1.047,h*1.019,rand(.078,.18),coping&&h>0?1:.34)
          if(band===3)corner(f*rand(.68,1.05),h*rand(.61,1.04),rand(.408,.57),coping?.86:.42)
          const a=base+j,c=base+(j+1)%count
          if(!band)b.index.push(startIndex,a,c)
          else b.index.push(a-count,a,c,a-count,c,c-count)
        }
      }
      if(enclosed){
        for(let j=0;j<count*3;j++)random()
      }else{
        const rear=startIndex+1+count*3
        for(let j=1;j<count-1;j++)b.index.push(rear,rear+j+1,rear+j)
      }
      // At a distance the chips around the rim are below a pixel.
      // Keep the face, shoulder and exposed back, reusing six points
      // from each ring with the normals of the fully rounded stone.
      const far=distant[strip]
      for(let j=0;j<count;j+=2){
        const a=startIndex+1+j,c=startIndex+1+(j+2<count?j+2:0)
        far.push(startIndex,a,c)
        for(let k=count;k<=(enclosed?2:3)*count;k+=count){
          far.push(a+k-count,a+k,c+k,a+k-count,c+k,c+k-count)
        }
        if(!enclosed&&j&&j+2<count)far.push(startIndex+1+3*count,c+3*count,a+3*count)
      }
      prev=next
    }
  }
  b.index=[].concat(...strips)
  const g=b.geometry()
  if(g&&g.index.count>=3*terrainStride){
    const full=g.index.array
    const index=new full.constructor(full.length+distant.reduce((n,row)=>n+row.length,0))
    index.set(full)
    let offset=full.length
    for(const row of distant){index.set(row,offset);offset+=row.length}
    g.setIndex(new T.BufferAttribute(index,1))
    g.userData.detailCount=full.length
    g.setDrawRange(0,full.length)
  }
  section.add('lichen',g)
}
