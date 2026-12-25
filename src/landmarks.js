import * as T from 'three'
import {Batch,canvasMap,color,TAU} from './geometry.js'
import {point,heading,rng,smooth,width} from './track.js'
import {ground} from './landscape.js'
import {coast,stone,crag} from './coast.js'

const at=(s,x,h=0)=>point(s,x,ground(s,x)+h)
const soot=color(0x22282b), zinc=color(0x6c6961), white=color(0xe6dfce)
const cream=color(0xd8d0bd),iron=color(0x353536),brick=color(0x862f20)
const lantern=color(0xa22215)
const scale=(col,v)=>col.clone().multiplyScalar(v)

// Taper the dry stone towards the crest. Both ends follow the land,
// including where a wall crosses the hillside at a steep angle.
export function fieldWall(batch,p,q,h,angle,size){
  const dx=Math.cos(angle),dz=Math.sin(angle)
  function section([x,y,z],end){
    const at=(w,lift)=>[x+w*dx-.046*end*dz,y+lift,z+w*dz+.046*end*dx]
    return [at(-.36,-.19),at(.36,-.19),at(.218,h),at(-.218,h)]
  }
  const a=section(p,-1),b=section(q,1)
  const face=scale(white,1.58),moss=scale(cream,1.17)
  batch.quad(a[0],b[0],b[3],a[3],face,size*.64,.79,p[0]*.41,0,zinc)
  batch.quad(b[1],a[1],a[2],b[2],face,size*.64,.79,q[2]*.41,0,zinc)
  batch.quad(a[3],b[3],b[2],a[2],moss,size,.46)
  batch.quad(a[1],a[0],a[3],a[2],face,.49,.83,0,0,zinc)
  batch.quad(...b,face,.49,.83,0,0,zinc)
}

function station(world,maps){
  const rand=rng(2411)
  const [cx,cy,cz]=at(1618,-139)
  const base=heading(1618)
  const trim=new Batch(),slate=new Batch(),rock=new Batch(),paint=new Batch(),glass=new Batch()
  const shell=new Batch()
  shell.normals=[]
  const p=(y,r=0,a=0)=>[cx+Math.cos(a)*r,cy+y,cz+Math.sin(a)*r]
  // Independent smooth frusta keep the bevels sharp. Coordinates run
  // through the painted band to continue the streaks from the gallery.
  function course(y,r,h,end,tint,foot=tint,steps=144){
    const k=(r-end)/(h-y),len=Math.hypot(1,k)
    for(let i=0;i<=steps;i++){
      const a=i*TAU/steps
      const normal=[Math.cos(a)/len,k/len,Math.sin(a)/len]
      const v=shell.vertices.length/3
      shell.vertex(p(y,r,a),foot,i*5/steps,(y+3)*.225)
      shell.vertex(p(h,end,a),tint,i*5/steps,(h+3)*.225)
      shell.normals.push(...normal,...normal)
      if(i)shell.index.push(v-2,v-1,v+1,v-2,v+1,v)
    }
  }
  // Stone foot on a level terrace cut into the slope.
  course(-3,5.4,.42,5.36,zinc,soot)
  course(.42,5.36,.56,4.8,cream,zinc)
  course(.56,4.78,1.32,4.64,white,scale(cream,.56))
  course(1.32,4.72,1.43,4.74,cream,soot)
  course(1.43,4.74,1.62,4.28,white)
  const radius=h=>4.41-.078*h
  for(const [h,l,c,d] of [
    [1.62,3.3,white,scale(cream,.73)],[3.3,12.24,white,white],
    [12.24,17.06,lantern,brick],[17.06,20.1,white,white],[20.1,21.15,scale(cream,.56),white]
  ])course(h,radius(h),l,radius(l),c,d)
  for(const [lo,r,top,R,c] of [
    [21.15,2.76,21.26,2.98,zinc],[21.26,2.98,21.44,3,cream],
    [21.44,3,22.12,3.68,scale(cream,.64)],[22.12,3.68,22.28,3.75,soot],
    [22.28,3.75,22.54,3.73,cream],[22.54,3.73,22.6,.02,iron],
    [22.6,2.39,23.66,2.29,brick],[23.66,2.38,23.86,2.38,soot],
    [23.86,2.21,26.43,2.21,soot],[26.42,2.47,26.61,2.47,soot],
    [26.61,2.49,26.77,2.44,lantern]
  ])course(lo,r,top,R,c)
  for(let j=0;j<10;j++){
    const a=j*Math.PI/20,b=a+Math.PI/20
    course(26.77+1.65*Math.sin(a),2.44*Math.cos(a),26.77+1.65*Math.sin(b),2.44*Math.cos(b),brick)
  }
  course(28.39,.27,28.86,.16,iron)
  course(28.84,.088,30,.027,soot)
  const bar=(u,v,r,c=soot)=>trim.line(u,v,r,c,r,7)
  for(let i=0;i<24;i++){
    const t=i*TAU/24,b=t+TAU/24
    bar(p(22.52,3.64,t),p(23.81,3.64,t),.043)
    for(const h of [22.77,23.23,23.8])bar(p(h,3.64,t),p(h,3.64,b),h>23.4?.058:.029)
    if(i%2===0)bar(p(21.05,2.7,t),p(22.16,3.63,t),.105,zinc)
    bar(p(26.78,2.45,t),p(27.82,1.94,t),.032,brick)
  }
  for(let i=0;i<16;i++){
    const a=i*TAU/16,b=a+TAU/16
    glass.quad(p(23.84,2.31,a),p(26.44,2.31,a),p(26.44,2.31,b),p(23.84,2.31,b),
      scale(color(0x6897ad),.27+rand()*.85),1,1/16,0,i/16)
    bar(p(23.8,2.32,a),p(26.55,2.32,a),.064,iron)
    for(const h of [24.67,25.56])bar(p(h,2.32,a),p(h,2.32,b),.023,iron)
    bar(p(23.86,2.32,a),p(26.45,2.32,b),.022,iron)
  }
  // Splayed window reveals, projecting sills, drainpipes and an iron door.
  for(const a of [base-.11,base+1.51,base+3.03,base+4.6]){
    for(const h of [4,8.22,13.81,18.44]){
      const r=radius(h)
      trim.box(p(h-.13,r-.08,a),.45,1.71,1.164,a,scale(cream,.76))
      trim.box(p(h,r+.096,a),.223,1.37,.86,a,soot)
      trim.box(p(h-.21,r-.01,a),.692,.177,1.39,a,white,zinc)
      trim.box(p(h+1.42,r-.105,a),.614,.164,1.29,a,cream,iron)
      trim.box(p(h,r+.226,a),.056,1.36,.062,a,cream)
      trim.box(p(h+.73,r+.215,a),.063,.068,.91,a,cream)
    }
    if(a>base)bar(p(1.64,4.35,a+.43),p(21.3,2.83,a+.43),.051,iron)
  }
  trim.box(p(.56,4.44,base+1),.63,2.77,1.56,base+1,soot)
  const surface=new T.MeshStandardMaterial({map:maps.lime,normalMap:maps.limeN,normalScale:new T.Vector2(2.2,2.2),
    vertexColors:true,side:T.DoubleSide,roughness:.84})
  surface.onBeforeCompile=shader=>{
    shader.uniforms.patina={value:maps.lichen}
    shader.fragmentShader='uniform sampler2D patina;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 coord=vMapUv;
      vec3 lime=texture2D(map,coord).rgb;
      float wash=texture2D(patina,coord*vec2(.69,.091)).r;
      float stain=texture2D(patina,coord*vec2(1.73,.39)).g;
      float flecks=smoothstep(.026,.185,stain+wash*.315);
      float streak=1.-smoothstep(.063,.217,wash+.32*lime.b);
      float damp=1.-smoothstep(.67,1.31,coord.y+.263*stain);
      float bed=smoothstep(.46,.499,abs(fract(coord.y*12.2+.04*wash)-.5));
      diffuseColor.rgb*=clamp(lime*1.76,vec3(.67),vec3(1.2))*(.795+flecks*.246-.094*bed)
          *(1.-.23*streak-.4*damp);
    `)
  }
  shell.add(world,surface)
  // One turn around the lantern room. The rotating optic is visible
  // through the glazing for only a short part of each revolution.
  const lens=canvasMap(64,352,c=>{
    c.translate(32,176);c.scale(.69,1)
    const g=c.createRadialGradient(0,0,0,0,0,44)
    g.addColorStop(0,'#ffffff');g.addColorStop(.37,'#706753');g.addColorStop(.68,'#221d1a');g.addColorStop(1,'#000')
    c.fillStyle=g;c.fillRect(-46,-176,92,352)
  })
  lens.wrapT=T.RepeatWrapping
  const panes=new T.MeshStandardMaterial({vertexColors:true,metalness:.47,roughness:.14,
    side:T.DoubleSide,emissive:0xfff5dc,emissiveMap:lens})
  glass.add(world,panes)
  const slateCol=color(0x979596)
  const yard=(x,y,z)=>[cx+Math.cos(base)*x-Math.sin(base)*z,cy+y,cz+Math.sin(base)*x+Math.cos(base)*z]
  const box=(batch,x,y,z,w,h,d,c,b=c)=>batch.box(yard(x,y,z),w,h,d,base,c,b)
  function lodge(x,z,l,w,h){
    const peak=h+w*.66
    box(rock,x,-4,z,2*l+.16,4.24,2*w+.16,cream,zinc)
    box(paint,x,.22,z,2*l,h-.22,2*w,white,scale(cream,.66))
    for(const i of [-1,1]){
      const edge=z+i*w
      box(trim,x,h-.18,edge,2*l+.54,.157,.29,soot)
      const x0=x-l-.27,x1=x+l+.27
      slate.quad(yard(x0,h-.109,edge+.29*i),yard(x1,h-.109,edge+.29*i),
        yard(x1,peak,z),yard(x0,peak,z),slateCol,l*.63,w*.34)
      paint.quad(yard(x+i*l,h,z-w),yard(x+i*l,h,z+w),yard(x+i*l,peak,z+.01),yard(x+i*l,peak,z),white)
      box(trim,x+i*(l-.84),h+.46,z,.87,peak-h+1.07,.79,cream)
      box(trim,x+i*(l-.84),peak+1.48,z,1.02,.18,.98,zinc)
      for(const s of [-1,1])box(trim,x+i*(l-.84)+s*.228,peak+1.65,z,.22,.45,.22,brick)
      for(let j=-l+1.37;j<l-.5;j+=2.5){
        box(trim,x+j,.87,edge,1.09,1.63,.136,iron)
        box(trim,x+j,.74,edge,1.27,.129,.35,cream)
        box(trim,x+j,1.61,edge+.084*i,1.1,.077,.036,white)
        box(trim,x+j,.87,edge+.084*i,.069,1.64,.036,white)
      }
    }
    bar(yard(x-l-.24,peak,z),yard(x+l+.24,peak,z),.101,iron)
  }
  lodge(10.33,-2,6.34,3,3.43)
  lodge(-7.86,-4.13,3.84,2.87,3.02)
  // The road-facing wall steps down with the slope. Keep the gate posts
  // and handrail on top of the masonry rather than a floating platform.
  for(const [x,z,w,d] of [[0,8.1,24,.52],[16,8.1,5,.52],[-12,0,.52,16],[18,0,.52,16],[3,-8,30,.52]]){
    const count=Math.round(Math.max(w,d))
    for(let i=0;i<count;i++){
      const a=x+(w>1?i+.5-w/2:0),b=z+(d>1?i+.5-d/2:0)
      const ht=1.12+Math.round((at(1618-b,-139+a)[1]-cy)*3.5)/3.5
      const W=Math.min(1.006,w),D=Math.min(1.006,d)
      box(rock,a,-4.46,b,W,4.46+ht,D,scale(cream,1.54),zinc)
      box(trim,a,ht,b,W+.05,.119,D+.075,cream,zinc)
      if(i%6===0)box(trim,a,ht-.85,b,.69,1.17,.78,cream,zinc)
    }
  }
  const gateLevel=at(1610,-126)[1]-cy
  for(const x of [12,13.5])box(trim,x,gateLevel-.53,8,.63,1.93,.75,cream,zinc)
  for(let j=0;j<9;j++)box(trim,12+j*.185,gateLevel+.11,8,.061,.99,.051,iron)
  const mat=(tex,v)=>new T.MeshStandardMaterial({map:maps[tex],normalMap:maps[tex+'N'],
    normalScale:new T.Vector2(v,v),vertexColors:true,side:T.DoubleSide,roughness:.87})
  trim.add(world,new T.MeshStandardMaterial({vertexColors:true,roughness:.568,side:T.DoubleSide}))
  slate.add(world,mat('slate',1.3))
  paint.add(world,mat('lime',2))
  rock.add(world,mat('moss',1.4))
  return (time,eye)=>{
    const angle=2.36+.54*time
    const bearing=Math.atan2(eye.z-cz,eye.x-cx)
    lens.offset.y=.5-angle/TAU
    panes.emissiveIntensity=.09+29*Math.exp(328*(Math.cos(bearing-angle)-1))
  }
}

// The headland and the run-out both have long sight lines. Keep individual
// bushes in drifts aligned with the folds of the bank, with exposed stone
// where the soil is too thin to support a full canopy.
function slopes(world,maps,{gorse,tufts}){
  const rand=rng(314159)
  const rockMat=new T.MeshStandardMaterial({map:maps.lichen,normalMap:maps.lichenN,
    normalScale:new T.Vector2(1.7,1.7),roughness:.87,vertexColors:true,side:T.DoubleSide})
  const wallMat=new T.MeshStandardMaterial({map:maps.moss,normalMap:maps.mossN,
    roughness:.91,vertexColors:true,side:T.DoubleSide})
  const sunlit=color(0xdfd394),green=color(0xa2ae8d)
  function tuft(batch,p,r,h,variant,angle,tint){
    const [x,y,z]=p,dx=Math.cos(angle)*r,dz=Math.sin(angle)*r
    const a=rand()*.23-.075,b=rand()*.39-.24
    batch.quad([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx+a,y+h,z+dz+b],[x-dx+a,y+h*.928,z-dz+b],tint,
      .496,.496,.002+(variant%2)*.5,.502-.5*(variant>>1),scale(tint,.22))
  }
  function bush(batch,s,x,r,flower){
    const a=TAU*rand(),h=r*(.56+.74*rand()),site=at(s,x,-.14*h)
    const tint=scale(flower?sunlit:green,.67+rand()*.55)
    for(let j=0;j<4;j++){
      const v=flower&&j>1?1+Math.floor(rand()*3):0
      tuft(batch,site,r*(.91+.29*rand()),h*(.87+.31*rand()),v,a+2.399*j,tint)
    }
  }
  // Erode each bank of rock along a common bedding plane. The displaced
  // vertices are shared across the ridges for natural changes in slope.
  const dodeca=new T.IcosahedronGeometry(1,2)
  const unit=dodeca.attributes.position
  function outcrop(batch,[cx,y0,cz],r,h){
    const cy=y0-.39*h
    const clr=scale(color(0xc8c9bd),.83+rand()*.75)
    const length=.46+.56*rand(),slope=rand()*.56
    const off=rand()*56
    const count=batch.vertices.length/3
    for(let j=0;j<unit.count;j++){
      const a=unit.getX(j),b=unit.getY(j),c=unit.getZ(j)
      const d=.83+.3*stone(2.7*a+off+.46*b,3*c-b)+.1*stone(6*a,7*b+c)
      const y=Math.min(.74,b*d+.23*a)+.051*Math.sin(18*b+4*a+7*c)
      const X=r*(a*d+b*slope),Z=r*c*length*d
      batch.vertex([cx+X,cy+h*y,cz+Z],scale(clr,.53+.45*y+.32*d),.31*X-.2*Z+.18*y,.41*Z+.47*y)
      batch.index.push(count+j)
    }
  }
  for(const [start,end,side,depth] of [[520,832,-1,22],[934,1400,-1,53],[1400,1530,-1,79],
    [1530,1660,-1,223],[1660,1840,-1,166],[1840,2100,-1,139],[2100,2440,-1,209],
    [2000,2360,1,67]]){
    const brush=new Batch(),stones=new Batch(),walls=new Batch(),grass=new Batch()
    const count=(end-start)*depth
    const limit=s=>side<0?Math.min(depth,coast(s)):depth
    for(let j=0;j<count*.118;j++){
      const s=start+rand()*(end-start),d=4+rand()*depth,x=side*(width(s)+d)
      if(d>limit(s)||Math.abs(s-1618)<10&&x< -120&&x> -154)continue
      const wind=stone(s*.068+d*.016,d*.096)+.41*stone(s*.174,-d*.133)
      const cover=stone(s*.023,d*.045+s*.011)
      const lip=side<0&&coast(s)-d<5
      if(wind>.37||lip||cover>.47&&wind>.11){
        const r=.68+rand()*1.27
        const flowers=cover>.19&&wind>.32
        bush(brush,s,x,r,flowers)
        bush(brush,s+rand()*1.84,x+rand()*.98,r*.67,flowers)
      }else if(wind<-.68&&rand()<.51){
        const size=.35+rand()*(lip?2.31:1.44)
        outcrop(stones,at(s,x),size,size*(.49+.52*rand()))
        outcrop(stones,at(s-.73,x+.28),size*.62,size*.44)
        bush(brush,s+.18,x-.4,size*.59,false)
      }
    }
    if(side<0&&start>=1530){
      // Stone enclosures affect both the skyline and the shadowed grass
      // underneath. Leave actual breaks in the wall at the farm gates.
      for(const [x0,mid,len] of [[-152,1602,43],[-119,1607,42],[-73,1625,64],
          [-55,2189,132],[-102,2236,146],[-39,2334,109],[-162,2361,83]]){
        if(mid<start||mid>=end)continue
        let previous
        for(let n=0;n<=len;n++){
          const s=mid-len*.5+n
          const x=x0+1.9*Math.sin(.046*s+x0)+.075*rand()
          const y=at(s,x,-.29)
          if(previous&&Math.abs(n-len*.61)>1.86&&-x<coast(s)+2){
            const [cx,,cz]=y
            const [px,,pz]=previous
            const h=1.14+rand()*.15
            fieldWall(walls,previous,y,h,Math.atan2(px-cx,cz-pz),Math.hypot(cx-px,cz-pz))
            if(rand()<.43)bush(brush,s,x+.52,1.2+rand(),rand()<.29)
          }
          previous=y
        }
      }
    }
    if(start===934||start===1400||start===2100){
      const a=start===934?1335:start
      for(let j=0;j<2400;j++){
        const s=a+rand()*(end-a),d=.3+Math.pow(rand(),1.5)*6
        if(d>coast(s))continue
        const x=side*(width(s)+d),size=.2+.51*rand()
        if(d>1.15&&rand()<.19)bush(brush,s,x,size*1.38,rand()<.35)
        else tuft(grass,at(s,x,-.08),size*.78,.14+.55*size,Math.floor(rand()*4),TAU*rand(),scale(sunlit,.86+rand()))
      }
    }
    if(start===1530){
      for(let j=0;j<163;j++){
        const s=1603+rand()*5, x=-153+rand()*35
        const hill=stone(s*.29,x*.23)
        bush(brush,s,x,.67+1.08*rand()+.64*hill,rand()<.21)
      }
    }
    if(start===934){
      for(let j=0;j<28;j++){
        const s=1372.7+rand()*1.7,x=-8.64+rand()*.69
        const size=1.82+.81*rand()
        const foot=at(s,x,-.12)
        for(let k=0;k<3;k++)tuft(brush,foot,.58+rand()*.55,size,rand()<.63?2:0,TAU*rand(),scale(sunlit,.93+rand()*.35))
      }
    }
    stones.add(world,rockMat)
    walls.add(world,wallMat)
    brush.add(world,gorse)
    grass.add(world,tufts)
  }
  // Continue wind-scoured turf onto the cliff shelves. Follow the rock
  // surface beyond the last row of pasture, clear of the bare faces.
  const ledges=new Batch(),scrub=new Batch()
  for(let j=0;j<4200;j++){
    const near=j>=3610
    const s=near?1415+.5*Math.floor(57*rand()):1516+.5*Math.floor(103*rand())
    const {pos,turf}=crag(s,.05+.71*rand())
    const [x,y,z]=pos
    if(near?y<4.55:turf<.43||y<5)continue
    const band=stone(.14*x-.036*z,.22*z)+.32*stone(x*.58,z*.46)
    if(band<-.52&&rand()<.29){
      const size=(.61+rand()*1.76)*(near?.67:1)
      outcrop(ledges,pos,size,size*(.53+.43*rand()))
    }else if(band>.16){
      const size=(.46+rand()*.61+.37*band)*(near?.78:1)
      const tint=scale(band>.63&&rand()<.51?sunlit:green,.57+rand()*.52)
      for(let i=0;i<3;i++)tuft(scrub,[x,y-.17,z],size,size*.88,rand()<.36?2:0,s+i*2.4,tint)
    }
  }
  ledges.add(world,rockMat)
  scrub.add(world,gorse)
}

export function landmarks(world,maps,plants){
  const beacon=station(world,maps)
  slopes(world,maps,plants)
  return beacon
}
