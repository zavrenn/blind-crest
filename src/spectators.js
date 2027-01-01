import * as T from 'three'
import {Batch,color,TAU,distanceIndex} from './geometry.js'
import {rng,width,point,heading,mix,clamp,smooth,urban,quarterbridge,peelGroups,wallEdge,stationGarden,paved as hasFootway,FINISH} from './track.js'
import {roadCoordinates} from './course/survey.js'
import {ground,landPoint,bankPoint} from './terrain.js'
import {sprints} from './events.js'
import {footwayHeight} from './footway.js'

// Sections of freestanding barriers with projecting feet and rounded corners.
function barrier(batch,start,side,n,paved,distance=.354){
  const steel=color(start>550&&start<590||start>23040&&start<23120||start>23780&&start<23792||start>24130&&start<24216||start===2562.61||start===25852||start>=27521&&start<27580||start===29773||start===30596.7||start>=31057&&start<31080||start===31433||start>=31779&&start<31971||start===32173||start===32362||start>=32529&&start<32666||start===35694||start===35809.4?0xfada58:0x8b8e90),shoe=color(0x585e5c)
  const groundY=(s,x)=>paved&&hasFootway(s,side)?.091:ground(s,x)
  const pos=(s,h=0)=>{
    const x=side*(width(s)+distance)
    return point(s,x,groundY(s,x)+h)
  }
  for(let i=0;i<n;i++){
    const a=start+2.33*i,b=a+2.31
    for(const j of [-1,1]){
      const s=j<0?a:b
      batch.box(pos(s),.51,.057,.112,heading(s),shoe)
      batch.line(pos(s),pos(s,1.064),.02,steel,.02,10)
      for(let k=0;k<5;k++){
        const bend=t=>pos(s-j*.089*(1-Math.cos(t*Math.PI*.1)),1.064+.089*Math.sin(t*Math.PI*.1))
        batch.line(bend(k),bend(k+1),.02,steel,.02,9)
      }
    }
    batch.line(pos(a+.089,1.153),pos(b-.089,1.153),.02,steel,.02,10)
    batch.line(pos(a,.185),pos(b,.185),.019,steel)
    for(let j=1;j<17;j++){
      const s=a+(b-a)*j/17
      batch.line(pos(s,.185),pos(s,1.14),.0084,steel,.0084,5)
    }
  }
  // On a bank the rigid steel chord stands slightly off the verge.
  // The fingers follow the horizontal tube and avoid the rounded returns.
  return s=>{
    const a=start+2.33*clamp(Math.floor((s-start)/2.33),0,n-1)+.089
    const length=2.31-.178,t=clamp((s-a)/length,.022,.978)
    const l=pos(a,1.153),r=pos(a+length,1.153)
    return l.map((v,i)=>mix(v,r[i],t))
  }
}

// One axis per observer in the static geometry. Weight the turn through
// hips, shoulders and neck, with the feet fixed to the verge.
function turn(material,field){
  material.onBeforeCompile=shader=>{
    shader.uniforms.riderPositions=field
    shader.vertexShader=`uniform vec4 riderPositions;
      attribute vec4 joint;
      attribute vec2 sight;
      mat2 swivel(){
        // Follow a favourite in a bunch, then return attention to the
        // next approach. Use the same preference for every joint.
        vec4 gap=riderPositions-joint.z;
        gap-=round(gap/${FINISH.toFixed(1)})*${FINISH.toFixed(1)};
        float pick=floor(fract(joint.z*.793)*4.);
        vec4 interest=1.-step(.5,abs(vec4(0.,1.,2.,3.)-pick));
        vec4 weight=(1.+7.*interest)/(1.+.004*gap*gap);
        weight*=weight;
        float azimuth=atan(sight.y*dot(weight,vec4(1.)),-dot(weight,clamp(gap,-40.,40.)));
        float angle=clamp(azimuth-sight.x,-1.03,1.29)*joint.w;
        return mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      }
      `+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      objectNormal.xz=swivel()*objectNormal.xz;
    `)
    .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.xz=swivel()*(transformed.xz-joint.xy)+joint.xy;
    `)
  }
  return material
}

// The marshal rolls the staff in the outstretched hand. The bottom
// hem trails each reversal of the hoist and billows away from the road.
const flagMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
export function chequeredFlag(scene,{grip,s,finish}){
  const cloth=new Batch(),white=color(0xc4c1b6),black=color(0x14151b)
  cloth.line([-.12,0,0],[1.89,0,0],.019,color(0x533828))
  const fabric=cloth.vertices.length/3
  const pt=(i,j)=>[.64+.205*i,.205*j,0]
  for(let j=0;j<4;j++)for(let i=0;i<6;i++){
    cloth.quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),(i+j)%2?white:black)
  }
  const g=cloth.add(scene,flagMaterial).geometry
  const pos=g.attributes.position.setUsage(T.DynamicDrawUsage)
  g.boundingSphere=new T.Sphere(new T.Vector3(...grip),2.6)
  g.boundingBox=g.boundingSphere.getBoundingBox(new T.Box3())
  const c=Math.cos(heading(s)),a=Math.sin(heading(s))
  return race=>{
    const lead=Math.max(...race.riders.map(b=>b.s))-finish
    const swing=smooth(-106,-71,lead)
    const t=race.time*6.34-.31
    for(let k=0;k<pos.count;k++){
      const u=cloth.vertices[k*3],v=cloth.vertices[k*3+1]
      // Keep the trailing corner above the wall and passing helmets
      // even at the bottom of the stroke.
      const angle=1.21+.39*swing*Math.cos(t-.32*v)
      const ripple=k<fabric?0:v*(.125*Math.sin(7*u+3*v-t*2)+.31*Math.sin(t-v))
      const x=-u*Math.cos(angle)-v*Math.sin(angle),y=u*Math.sin(angle)-v*Math.cos(angle)
      const z=cloth.vertices[k*3+2]+ripple-.33*u
      pos.setXYZ(k,grip[0]+x*c-z*a,grip[1]+y,grip[2]+x*a+z*c)
    }
    pos.needsUpdate=true
    g.computeVertexNormals()
  }
}

// Scaffolding follows the field on its adjustable legs. All spectators
// stand on the same level boards, including those in the second row.
function viewingDeck(trim,heights,start,n){
  const length=n*.837+.86,mid=start+(n-1)*.837*.5
  const front=7.21,depth=3.45
  const x=-width(mid)-front-depth*.5
  const [px,y,pz]=landPoint(heights,mid,x),a=heading(mid)
  const level=y+2.24
  const p=(t,d,h=0)=>{
    const u=depth*.5-d
    return [px+u*Math.cos(a)+t*Math.sin(a),level+h,pz+u*Math.sin(a)-t*Math.cos(a)]
  }
  const zinc=color(0xa8a9a5),steel=color(0x646772),timber=color(0xac9271)
  const rail=(u,v,r=.038)=>trim.line(u,v,r,zinc)
  for(let i=0;i<10;i++)trim.box(p(0,(i+.5)*depth/10,-.12),depth/10-.006,.12,length,a,timber,steel)
  const bays=Math.ceil(length/2.5),span=length/bays
  for(let i=0;i<=bays;i++){
    const t=i*span-length*.5
    for(const d of [0,depth]){
      const foot=p(t,d)
      foot[1]=landPoint(heights,mid+t,-width(mid)-front-d)[1]-.27
      rail(foot,p(t,d,1.28),.048)
      if(!i)continue
      for(const h of [-.21,.52,1.12]){
        const gate=d&&i===bays&&h>0
        rail(p(t-span,d,h),p(gate?t-1:t,d,h))
      }
      rail(p(t-span,d,i%2?-1.89:-.17),p(t,d,i%2?-.17:-1.89))
    }
    rail(p(t,0,-.19),p(t,depth,-.19),.072)
    if(!i||i===bays)for(const h of [.52,1.12])rail(p(t,0,h),p(t,depth,h))
  }
  const end=length*.5
  rail(p(end-1,depth,-.19),p(end-1,depth,1.28))
  for(const t of [end-.79,end-.18])rail(p(t,depth+.52,-3.12),p(t,depth,1.27))
  for(let i=0;i<11;i++)rail(p(end-.79,depth+.15+.032*i,-.27*i),p(end-.18,depth+.15+.032*i,-.27*i),.025)
  // A high panel on the rear rail remains visible above the spectators.
  for(const t of [-1.04,1.04])rail(p(t,depth,.06),p(t,depth,3.13))
  trim.box(p(0,depth-.09,2.03),.092,.95,2.18,a,color(0xaf2a21))
  for(const h of [2.29,2.52])for(const t of [-.51,.44])
    trim.box(p(t,depth-.143,h),.033,.093,.857,a,color(0xf4e2c8))
  return {front,level}
}

export function onBank(heights,s,x){
  const surface=(east,south)=>bankPoint(heights,...roadCoordinates(s,east,south))[1]
  return {s,x,pos:bankPoint(heights,s,x),surface}
}

export function group(section,batch,{s:start,side,n,area,rails,deck,places,setback=0,heights}){
  const starter=area==='finish',hillside=area==='hillside',bench=area==='bench',chairRow=area==='chairs'
  const random=rng(2349+start*83)
  const pick=a=>a[Math.floor(random()*a.length)]
  const rand=(a,b)=>mix(a,b,random())
  const bodies=new Batch(),joints=[],sight=[]
  // A second index range reuses the very same animated vertices and
  // normals. Preserve limbs, phones and cameras, omit subpixel fittings.
  const distant=[]
  const keep=n=>{
    for(let i=bodies.index.length-n;i<bodies.index.length;i++)distant.push(bodies.index[i])
  }
  const extra=rng(218454+start*1933)
  const paved=area==='paving'
  const grip=rails&&barrier(batch.trim,rails.start,side,rails.count,paved,rails.distance)
  const ink=color(0x151415),white=color(0xf5f3ea),steel=color(0x9a9a95)
  // People arrive in pairs and small groups, leaving gaps by the wall.
  // Back-row observers stand between shoulders to see the approaching bikes.
  const layout=rng(72261+37*start)
  let gap=2+Math.floor(layout()*3),lastCamera=-10,behind=false
  for(let j=0;j<n;j++){
    const place=places?.[j]
    if(!place&&j===gap&&j<n-1){
      gap+=3+Math.floor(layout()*3)
      behind=false
      continue
    }
    const begin=bodies.vertices.length/3
    const pair=Math.sin(j*2.11+start)
    const back=hillside?layout()<.137:!place&&!bench&&area!=='bank'&&!paved&&!behind&&layout()<.479
    behind=back
    const seat=place?.seat!==undefined
    const seated=bench||chairRow||seat||hillside&&!back
    const chair=bench||chairRow||seated&&!seat&&layout()<.217
    const step=hillside?.936:area==='bank'?2.16:area==='fence'?1.065:rails?.679:.837
    const shift=back?(j&&j!==gap-1?-.312:.294):0
    const s=place?.s??start+step*j+shift+(rails?.045:.121)*pair+rand(-.043,.046)
    const verge=hillside?(back?rand(4.62,5.08):chair?rand(3.79,3.96):rand(3.11,3.82)):deck?deck.front+(back?rand(1.68,2.12):rand(.59,.91)):
      area==='bank'?rand(2.83,3.55):
      area==='fence'?(back?rand(4.61,5.12):rand(3.17,3.69)):
      (rails?rand(.834,paved?1.056:1.176):rand(1.131,1.549))+(back?.927+layout()*.491:0)
    const height=rand(1.566,1.947),scale=height/1.8
    let stanceYaw=rand(.238,1.64)
    // Stand facing uphill to follow the bikes over the jump.
    if(seated)stanceYaw=bench?1.5:1.283+rand(-.52,.54)
    if(area==='crest')stanceYaw=1.789+.245*pair
    const w=rand(.886,1.187),slim=random()<.368
    let slack=rand(-.054,.151)+(!back&&rails?.094*extra():0)
    const pose=rand(-.139,.136)
    const top=color(pick([0x1d2e45,0xc6c9bb,0xb1362b,0x42454a,0x244078,0x484b51,0x161b23,0x40686a,0x76666c,0x932627,0x343c44]))
    if(bench)top.set(0x236a99)
    if(rails&&pair>.694)top.set(j%2?0xa5292d:0xb3b3ab)
    top.multiplyScalar(.61+.213*Math.abs(pair))
    const tee=color(pick([0xede8d3,0x3a3b41,0xc6342a,0x323640,0x8f9baa]))
    const marshal=starter||place?.marshal||area==='marshals'||start===27667&&j<7||j===0&&[4,493,1107,1855,4312,12390,17518,20414,20961,21836,23014,24734,25595,26045,26527,26733,27553,28001,28345,39462,55555,60095].includes(start)
    const jacket=random()<.48||marshal
    if(marshal){
      top.set(place&&!area||start===33160&&j===1?0xcafa27:0xff5b0f).multiplyScalar(1.19)
      tee.set(0xe4ebe1)
      stanceYaw=.443
    }
    const skin=color(pick([0xc58366,0xa57351,0xdea77d,0xe5b89a,0xba8266,0xce936a,0xe0ac8a])).multiplyScalar(.634)
    const hair=color(pick([0x241812,0x1c1c1d,0x876345,0x34201a,0xb28252,0x564842,0xa69a8b]))
    const denim=color(pick([0x171b23,0x496179,0x213648,0x4a453e,0x58595c,0x202432]))
    const shoes=pick([ink,white,denim])
    const hat=area==='bank'?(pair<0?null:j?ink:white):random()<.369?pick([ink,white,top,tee]):null
    const shades=random()<.297
    const filming=random()<.461&&s-lastCamera>(area==='bank'?4.34:2.14)&&!marshal
    if(filming)lastCamera=s
    const camera=filming&&extra()<.27
    const phone=filming&&!camera
    const leadHand=extra()<.5?1:-1
    const gesture=extra()
    const cheer=!filming&&!marshal&&gesture<(start>1800?.255:.113)
    const shade=!filming&&gesture>.892
    const pocket=!filming&&gesture>.521&&!shade
    const rest=rails&&!back&&!filming&&!marshal&&gesture>.164&&gesture<.77
    if(seated)slack=chair?-.088+.061*pair:.149+rand(-.176,.161)
    else if(rest){
      stanceYaw=1.487+.163*pair
      slack=.247+.067*pair
    }else if(!back&&!rails&&area!=='bank'){
      slack+=.094+.066*pair
    }
    if(place)stanceYaw=chairRow?1.45+.16*pair:seat?1.48:place.tread?.058+.07*pair:.39+.21*pair
    const yaw=(place?.yaw??heading(s))+side*stanceYaw
    const c=Math.cos(yaw),a=Math.sin(yaw)
    const offset=start===27667?stationGarden(s)-.354:setback+(rails?.distance??.354)-.354
    const x=place?.x??side*(width(s)+offset+(starter?1.28:rest?.354+.57*scale:verge))
    const base=(paved||starter)&&hasFootway(s,side)?.085:ground(s,x)-(area==='bank'&&start!==28001&&start!==28017?.102:.023)
    const [cx,roadY,cz]=place?.pos??point(s,x,base)
    const cy=deck?deck.level-.015:seat?place.seat-.839*scale:seated?roadY-(chair?.511:.787)*scale:roadY
    const stance=seated?0:extra()*.16-.08
    const heel=.08+extra()*.08
    const light=(c,k)=>c.clone().multiplyScalar(k)
    const p=(u,y,d=0)=>{
      u+=stance*smooth(.22,.934,y)
      return [cx+(c*u-a*d)*scale,cy+y*scale,cz+(a*u+c*d)*scale]
    }
    const line=(l,r,t,mat,q=t,k=7)=>{
      bodies.line(p(...l),p(...r),t*scale,mat,q*scale,k)
      if(t>=.016)keep(6*k)
    }
    const box=(pt,l,h,d,mat)=>{
      bodies.box(p(...pt),l*scale,h*scale,d*scale,yaw,mat)
      if(Math.max(l,h,d)>.045)keep(36)
    }
    // Contours [height, depth, half width, half depth, light, lateral].
    const shape=(rows,mat,count=12,tailor=false)=>{
      const start=bodies.vertices.length/3
      let prev
      for(const [y,z,half,fat,shade=1,l=0] of rows){
        const ring=bodies.vertices.length/3
        for(let u=0;u<count;u++){
          const b=u*TAU/count,dx=Math.sin(b),dz=Math.cos(b)
          const wrinkle=tailor?.056*Math.sin(6*b+6*y+s)+.046*Math.cos(4*b-14*y)+.028*Math.sin(3*b+y*27+pose*7):0
          const sideShade=tailor&&y<1.54?1-.338*dx*dx*smooth(.24,.93,y):1
          const col=light(mat,Math.max(.125,shade+wrinkle*2.93)*sideShade)
          bodies.vertex(p(l+dx*half*(1+wrinkle),y,z+dz*fat*(1+wrinkle)),col,u/count,y)
          if(prev!==undefined){
            const i=(u+1)%count
            bodies.index.push(prev+u,prev+i,ring+i,prev+u,ring+i,ring+u)
          }
        }
        prev=ring
      }
      // Connect alternate points on a contour and skip the finest folds.
      // Very small features (pupils, ears and fingertips) fall below a pixel.
      if(rows.every(row=>row[2]<.032&&row[3]<.032))return
      const stride=count>17?3:2
      for(let j=0;j<rows.length-1;){
        const a=start+j*count
        j=Math.min(rows.length-1,j+(rows.length>6?2:1))
        const b=start+j*count
        for(let i=0;i<count;i+=stride){
          const k=i+stride<count?i+stride:0
          distant.push(a+i,a+k,b+k,a+i,b+k,b+i)
        }
      }
    }
    const oval=(u,y,z,dx,dy,dz,mat,n=9)=>shape([[-1,.03],[-.73,.713],[0,1],[.73,.713],[1,.03]].map(([a,r])=>[y+dy*a,z,r*dx,r*dz,.901+.19*a,u]),mat,n)
    const chest=slim?.181:.211
    const turf=(u,d)=>{
      if(place?.surface){
        const [east,,south]=p(u,0,d)
        return (place.surface(east,south)-cy)/scale
      }
      const across=Math.cos(stanceYaw),along=side*Math.sin(stanceYaw)
      const t=s-(along*u+across*d)*scale,v=x+(across*u-along*d)*scale
      if(heights)return (bankPoint(heights,t,v)[1]-cy)/scale
      return (point(t,v,ground(t,v))[1]-cy)/scale
    }
    if(bench){
      const wood=color(0x895532)
      for(const u of [-1.13,.55]){
        for(const d of [-.17,.19]){
          const foot=turf(u,d)-.028
          box([u,foot,d],.087,.81-foot,.087,wood)
        }
        box([u,.754,-.244],.071,.625,.081,wood)
      }
      for(let i=0;i<4;i++){
        box([-.29,.798,-.146+.111*i],1.96,.044,.1,wood)
        box([-.29,.911+.121*i,-.192],1.96,.101,.046,wood)
      }
    }else if(chair){
      const seat=light(tee,.54)
      for(const u of [-.252,.252]){
        line([u,turf(u,.236)-.01,.236],[u,.867,-.173],.016,steel)
        line([u,turf(u,-.22)-.01,-.22],[u,.851,.238],.016,steel)
        line([u,.814,-.149],[u,1.356,-.297],.018,ink)
        line([u,.846,.228],[u,1.064,.228],.014,steel)
        line([u,1.064,.246],[u,1.064,-.196],.026,seat)
      }
      bodies.quad(p(-.26,1.356,-.298),p(.26,1.356,-.298),p(.26,.824,-.151),p(-.26,.824,-.151),seat)
      keep(6)
      box([0,.811,.036],.508,.033,.41,seat)
    }
    const shorts=seated&&!marshal&&layout()<.273
    for(const i of [-1,1]){
      if(seated){
        // Plant each heel on the slope. Two equal leg segments meet at
        // the raised knee, keeping the thighs clear of the bank.
        const u=i*rand(.076,.246)
        let d=chair?rand(.404,.619):rand(.345,.762)
        // Keep the heel on the surface when the seat fixes the hips.
        const lift=seat||chairRow?.106:.086
        let y=turf(u,d)+lift
        while(Math.hypot(.92-y,d)>.897&&d>.327){
          d-=.032
          y=turf(u,d)+lift
        }
        const drop=.92-y,span=Math.hypot(drop,d)
        const bend=Math.sqrt(Math.max(0,.451**2-span*span*.25))/span
        const knee=[i*rand(.096,.227),.92-drop*.5+d*bend,d*.5+drop*bend]
        line([i*.091,.92,0],knee,.117,denim,.084,10)
        const calf=shorts?skin:denim
        oval(...knee,.086,.09,.092,light(calf,.91))
        line(knee,[u,y,d],.081,calf,.056,10)
        if(marshal){
          const calfAt=t=>knee.map((v,k)=>v+([u,y,d][k]-v)*t)
          line(calfAt(.21),calfAt(.44),.078,tee,.073,10)
        }
        line([u,y+.049,d],[u,y,d],.066,shorts?tee:light(denim,.69))
        oval(u,y-.021,d+.026,.063,.069,.1,shoes)
        line([u,y-.038,d-.033],[u,y+.019,d+.163],.057,shoes,.043,9)
        line([u,y-.083,d-.047],[u,y-.024,d+.163],.026,light(shoes,.48))
        continue
      }
      // Stand with feet together across a single stair tread.
      const stride=place?.tread?-.044:rand(-.066,.045)+i*leadHand*heel
      const ankle=i*(place?.tread?.069:rand(.098,.211)),knee=i*rand(.063,.14)
      const cuff=i*.091
      const first=bodies.vertices.length
      box([ankle,.002,stride+.045],.113,.019,.238,light(shoes,.4))
      oval(ankle,.048,stride+.052,.055,.045,.13,shoes)
      shape([[.066,stride,.068,.079,.43,ankle],[.113,stride,.075,.088,.69,ankle],
        [.131,stride,.068,.081,.53,ankle],[.204,stride*.8,.067,.078,.82,ankle],
        [.34,stride*.48,.071,.081,.96,knee],[.46,.061,.073,.077,.79,knee],
        [.489,.069,.084,.09,.87,knee],[.524,.069,.078,.088,.93,knee],
        [.759,0,.098,.108,.79,cuff],[.909,0,.103,.13,.64,cuff],[1,0,.088,.114,.4,cuff]],denim,9,true)
      if(place?.surface){
        // Fit each sole separately. On a ridge one foot can be on the
        // level verge while the other is well down the slope.
        const [x,,z]=p(ankle,0,stride+.045)
        const floor=(u,d)=>place.surface(x+c*u-a*d,z+a*u+c*d)
        const half=.056*scale,length=.118*scale
        const frontLeft=floor(-half,length),frontRight=floor(half,length)
        const backLeft=floor(-half,-length),backRight=floor(half,-length)
        const across=(frontRight+backRight-frontLeft-backLeft)/(4*half),along=(frontRight+frontLeft-backRight-backLeft)/(4*length)
        const base=(frontLeft+frontRight+backLeft+backRight)*.25-cy-.007
        const v=bodies.vertices
        for(let j=first;j<v.length;j+=3){
          const dx=v[j]-x,dz=v[j+2]-z
          const rise=base+across*(dx*c+dz*a)+along*(dz*c-dx*a)
          v[j+1]+=rise*smooth(.88,.128,(v[j+1]-cy)/scale)
        }
      }
    }
    const bulk=chest*w
    shape([[.839,0,bulk*.71,.128,.41],[.874,0,bulk*.95,.144,.67],[.938,slack*.12,bulk*.98,.15,.91],
      [.961,slack*.19,bulk*.944,.134,.778],[1.024,slack*.43,bulk*.93,.152,.94],
      [1.067,slack*.53,bulk*.967,.148,.76,pose*.296],[1.111,slack*.566,bulk*.909,.146,.66,pose*.41],
      [1.149,slack*.62,bulk*(slim?.767:.911),.151,.92,pose*.5],
      [1.181,slack*.72,bulk*(slim?.746:.859),.144,.682,pose*.597],
      [1.305,slack*.85,bulk*.946,.152,.94,pose],
      [1.381,slack,bulk,.143,1.02,pose],[1.475,slack,bulk,.106,.776,pose],
      [1.514,slack,bulk*.763,.096,.726,pose],[1.542,slack,.077,.084,.324,pose]],top,16,true)
    if(marshal){
      // Reflective tape follows the same creases as the over-jacket.
      shape([[.962,slack*.19,bulk*.967,.143],[1.018,slack*.41,bulk*.958,.159]],tee,16,true)
      shape([[1.12,slack*.58,bulk*.952,.158,1,pose*.43],
        [1.172,slack*.697,bulk*(slim?.792:.899),.154,1,pose*.574]],tee,16,true)
      box([pose-.095,1.318,slack+.139],.064,.095,.041,ink)
      line([pose-.11,1.411,slack+.139],[pose-.11,1.511,slack+.116],.007,ink)
    }
    if(jacket){
      for(const i of [-1,1]){
        line([pose+i*.064,1.51,slack+.076],[pose+i*.004,1.344,slack+.156],.011,light(top,.62))
        line([pose+i*.004,1.344,slack+.149],[i*.004,.891,.143],.005,light(top,.58))
      }
      box([pose,1.333,slack+.157],.01,.024,.009,steel)
      box([pose-.091,1.357,slack+.137],.057,.022,.014,tee)
    }else if(random()<.57) {
      for(let k=0;k<4;k++)box([pose,1.312-k*.026,slack+.154],.146-.017*k,.013,.007,tee)
    }

    const fold=!filming&&random()<.42&&!(cheer||shade||seated&&slack>.17)
    const aim=rand(1.375,back?1.856:1.705)
    const style=rng(Math.round(s*23612))
    const beard=!slim&&style()<.521
    const hoodie=jacket&&style()<.564&&!marshal
    if(hoodie){
      oval(pose,1.489,slack-.073,.158,.099,.129,light(top,.8),14)
      for(const i of [-1,1]){
        line([pose+i*.113,1.503,slack+.022],[pose+i*.038,1.487,slack+.092],.039,top,.026)
        line([pose+i*.043,1.503,slack+.094],[pose+i*.024,1.324+i*.023,slack+.153],.004,tee)
      }
    }else{
      shape([[1.506,slack+.006,.116,.097,.78,pose],[1.537,slack+.014,.095,.09,.49,pose],
        [1.546,slack+.015,.093,.09,.72,pose],[1.55,slack+.019,.069,.072,.58,pose]],top,17)
    }
    const armStart=bodies.vertices.length/3
    const ease=style()*.105-.012
    const hip=!fold&&!pocket&&!filming&&style()<.63
    const stripe=style()<(jacket?.47:.318)||marshal
    for(const i of [-1,1]){
      const shoulder=[pose+i*bulk*.86,1.418,slack]
      let elbow=[pose+i*(bulk+rand(.012,.082)),filming?1.238:1.129,slack+(filming?.195:fold?.076:rand(.006,.062))]
      let hand=phone?[pose+i*.074,aim-.019,slack+.363]:camera?[pose+i*.072,1.649,slack+.249]:
        fold?[pose-i*.111,1.168+i*.044,slack+.184]:[pose+i*(bulk+.012),.821,slack+.102]
      if(starter&&i<0){
        elbow=[pose-.427,1.434,slack+.147]
        hand=[pose-.638,1.714,slack+.315]
        section.marshal={grip:p(...hand),s}
      }else if(rest){
        // The hand grips the rail while the head turns. Solve in
        // shoulder axes so each spectator keeps both feet on grade.
        const u=pose+i*(bulk+.048)+stance
        const rail=s-side*u*scale
        const [tx,ty,tz]=grip(rail)
        hand=[((tx-cx)*c+(tz-cz)*a)/scale-stance,(ty-cy+.019)/scale,((tz-cz)*c-(tx-cx)*a)/scale-.009]
        elbow[0]=hand[0]+.061*i
        elbow[1]=hand[1]-.043
        elbow[2]=hand[2]-.239
      }else if(i===leadHand&&(cheer||shade)){
        elbow[0]=pose+i*(cheer?.342:.268)
        elbow[1]=cheer?1.663:1.488
        elbow[2]=slack+.238
        hand=[pose+i*(cheer?.255+.24*style():.087),cheer?1.913:1.724,slack+(cheer?.334+ease:.217)]
      }else if(seated&&!filming&&!fold){
        elbow=[pose+i*bulk,1.151,slack+.147]
        hand=[chair?.25*i:.126*i,chair?1.087:1.084+.065*pair,chair?.19:slack+.374]
      }else if(!fold&&pocket&&(i===leadHand||gesture>.756)){
        elbow[2]=slack-.086
        hand=[pose+i*.152,.897,slack+.112]
      }else if(filming)elbow[1]+=.827*((camera?1.641:aim)-1.563)
      else if(!fold){
        if(hip&&i===-leadHand){
          elbow[0]+=i*.102
          elbow[2]=slack-.112
          hand=[pose+i*(bulk-.021),1.013,slack+.071]
        }else{
          elbow[2]-=ease
          hand[0]-=.048*i
          hand[2]+=ease+.044
          hand[1]+=.071+style()*.084
        }
      }
      const sleeve=shoulder.map((v,k)=>mix(v,elbow[k],.61))
      const wrist=elbow.map((v,k)=>mix(v,hand[k],.846))
      oval(...shoulder,.085,.081,.081,top,10)
      line(shoulder,sleeve,.087,top,.076,10)
      const blend=(l,r,t)=>l.map((v,k)=>mix(v,r[k],t))
      if(stripe){
        line(blend(shoulder,sleeve,.46),blend(shoulder,sleeve,.677),.085,tee,.083,11)
        line(blend(shoulder,sleeve,.732),blend(shoulder,sleeve,.786),.0835,tee,.083,11)
      }
      line(blend(shoulder,sleeve,.86),sleeve,.083,light(top,.69),.079,12)
      line(sleeve,blend(sleeve,elbow,.16),.079,light(top,.63),jacket?.073:.052,12)
      if(jacket){
        line(blend(elbow,wrist,.39),blend(elbow,wrist,.81),.069,top,.061,11)
        line(blend(elbow,wrist,.81),wrist,.06,light(top,.67),.046,11)
        line(blend(sleeve,elbow,.74),elbow,.073,light(top,.77),.076,11)
      }
      line(sleeve,elbow,jacket?.076:.053,jacket?top:skin,jacket?.07:.052,10)
      oval(...elbow,.057,.062,.057,jacket?top:skin)
      line(elbow,wrist,jacket?.063:.052,jacket?top:skin,jacket?.049:.034,10)
      line(wrist,hand,.033,skin,.037)
      if(rest){
        const [u,y,d]=hand
        oval(u,y,d,.046,.024,.043,skin)
        for(let k=-1.5;k<2;k++){
          const x=u+k*.0195
          line([x,y+.006,d+.021],[x,y-.003,d+.048],.012,skin,.011)
          line([x,y-.003,d+.048],[x,y-.053+.006*Math.abs(k),d+.035],.011,light(skin,.81),.009)
        }
      }else oval(...hand,.038,.06,.029,skin)
      if(cheer&&i===leadHand)for(let k=0;k<4;k++){
        const [u,y,d]=hand
        line([u+(k-1.5)*.015,y+.022,d],[u+(k-1.5)*.026,y+.14-.01*Math.abs(k-1.5),d+.024],.011,skin,.008)
      }
      if(phone)for(let k=0;k<4;k++){
        line([hand[0],aim+.017-k*.016,hand[2]+.021],[hand[0]-i*.034,aim+.015-k*.016,hand[2]+.027],.008,skin)
      }
    }
    if(phone){
      box([pose,aim-.044,slack+.373],.164,.088,.015,ink)
      box([pose+.046,aim+.004,slack+.382],.035,.033,.009,light(ink,2))
      line([pose+.052,aim+.019,slack+.385],[pose+.052,aim+.019,slack+.39],.009,ink)
    }
    if(camera){
      box([pose,1.606,slack+.184],.148,.11,.077,ink)
      line([pose,1.661,slack+.227],[pose,1.661,slack+.435],.052,light(ink,1.4),.062,16)
      line([pose,1.661,slack+.393],[pose,1.661,slack+.403],.063,light(tee,1.19),.063,16)
      line([pose,1.661,slack+.43],[pose,1.661,slack+.437],.046,color(0x293955),.046,16)
    }
    const neckStart=bodies.vertices.length/3
    const z=slack+.049
    line([pose,1.485,slack],[pose,1.638,z],.071,light(skin,.72),.065,11)
    if(marshal)for(const i of [-1,1]){
      oval(pose+i*.104,1.654,z,.027,.062,.046,ink)
      line([pose+i*.11,1.684,z],[pose+i*.066,1.802,z],.014,ink)
    }
    const stubble=beard?skin.clone().lerp(hair,.889):light(skin,slim?.862:.636)
    const jaw=slim?.064:.075,chin=slim?.043:.049
    shape([[1.552,z+.053,.016,.022,.36,pose],[1.569,z+.048,chin,.062,.73,pose],
      [1.597,z+.015,jaw,.095,.604,pose],[1.616,z+.009,jaw,.101,.855,pose]],stubble,18)
    shape([[1.604,z+.011,jaw*.993,.097,.443,pose],[1.631,z+.006,.079,.103,.736,pose],
      [1.651,z,.088,.108,.937,pose],[1.668,z-.004,.085,.094,.179,pose],
      [1.687,z-.003,.088,.113,hat?.421:1.01,pose],[1.717,z-.006,.09,.106,hat?.264:.768,pose],
      [1.755,z-.016,.079,.095,1,pose],[1.793,z-.02,.016,.027,.88,pose]],skin,20)
    line([pose,1.683,z+.099],[pose,1.639,z+.126],.0085,skin,.013)
    oval(pose,1.639,z+.117,.018,.009,.014,skin)
    line([pose-.023,1.614,z+.112],[pose+.023,1.614,z+.112],.0051,color(0x582d25))
    for(const i of [-1,1]){
      oval(pose+i*.087,1.645,z-.005,.014,.032,.018,light(skin,.93))
      oval(pose+i*.034,1.668,z+.094,.021,.011,.009,light(skin,.211))
      oval(pose+i*.034,1.668,z+.101,.014,.004,.003,light(white,.219))
      oval(pose+i*.032,1.668,z+.105,.006,.006,.002,ink)
      line([pose+i*.013,1.684,z+.11],[pose+i*.058,1.681,z+.083],.0075,light(hair,.55),.005)
      if(beard){
        line([pose,1.626,z+.109],[pose+i*.028,1.614,z+.104],.005,hair,.006)
        line([pose+i*.073,1.645,z+.018],[pose+i*.066,1.607,z+.031],.014,stubble,.021)
      }
      if(shades){
        oval(pose+i*.04,1.671,z+.099,.036,.022,.016,ink,12)
        line([pose+i*.033,1.683,z+.115],[pose+i*.064,1.684,z+.103],.0029,steel)
        line([pose+i*.07,1.677,z+.097],[pose+i*.096,1.672,z+.004],.005,ink)
      }
    }
    if(shades)line([pose-.016,1.67,z+.111],[pose+.016,1.67,z+.111],.005,ink)
    if(!hat&&slim){
      oval(pose,1.626,z-.084,.104,.179,.073,hair,12)
      for(const i of [-1,1])oval(pose+i*.086,1.63,z-.031,.036,.129,.076,hair)
    }
    const puff=hat?1:rand(.76,1.28)
    shape([[1.677,z-.066,.089,.062,.63,pose],[1.72,z-.016,.096,.117,.83,pose],
      [1.73+.041*puff,z-.023,.096,.113,1,pose],[1.757+.044*puff,z-.012,.057,.071,.98,pose],
      [1.768+.046*puff,z-.018,.004,.003,.876,pose]],hat||hair,14,!hat)
    if(hat){
      oval(pose,1.716,z+.126,.092,.009,.071,hat,14)
      box([pose,1.738,z+.097],.041,.017,.005,white)
    }
    const follow=rand(.752,1.019),lead=s+(area==='crest'?rand(6,12):filming?rand(-2.11,3.4):rand(-1.078,6.242))
    const pivot=p(pose,1.451,slack)
    const aimBias=(style()-.48)*(filming?.125:.34)
    // Keep the eye behind the lens, or tip the head down to see over
    // the wall. Spectators at the back lean past the person in front.
    const pitch=camera?.041:phone?.53*(1.669-aim):style()*.254-.033
    const tilt=camera?0:(style()-.5)*(back?.502:.266)
    const neck=new T.Vector3(...p(pose,1.545,z-.021))
    const headTurn=new T.Euler(c*pitch-a*tilt,0,a*pitch+c*tilt)
    const head=new T.Vector3()
    for(let k=begin;k<bodies.vertices.length/3;k++){
      if(k>=neckStart){
        head.fromArray(bodies.vertices,k*3).sub(neck).applyEuler(headTurn).add(neck)
        head.toArray(bodies.vertices,k*3)
      }
      const h=(bodies.vertices[3*k+1]-cy)/scale
      const shoulders=rest||starter||seated&&!filming?0:camera?1:phone?.836:.29
      const weight=k>=armStart&&k<neckStart?shoulders:
        shoulders*smooth(seated?1.16:.63,1.42,h)+(1-shoulders)*smooth(1.512,1.622,h)
      joints.push(pivot[0],pivot[2],lead,side*weight*follow)
      sight.push(stanceYaw+aimBias,Math.abs(x))
    }
  }
  addObservers(section,bodies,joints,sight,distant,starter)
}

function addObservers(section,bodies,joints,sight,distant,starter=false){
  // Clothing and skin are shaded entirely from the vertex colours.
  bodies.uv.length=0
  const observers=bodies.geometry()
  observers.setAttribute('joint',new T.Float32BufferAttribute(joints,4))
  observers.setAttribute('sight',new T.Float32BufferAttribute(sight,2))
  if(!starter&&distant.length)distanceIndex(observers,[distant])
  section.add(starter?'marshal':'crowd',observers)
}

const jackets=[0x323039,0x27436b,0xd3d4cf,0x962b24,0xb57c38,0x1b2024,0x141619,0x474b44,0x295151].map(color)
const hair=[0x564134,0x2a1f19,0xaf9170,0x878486,0x322e2c].map(color)
const faces=[0xd99978,0xc78b67,0xe5b392,0xa36345,0x7d4b32].map(color)
const denim=[0x303747,0x232026,0x4a5063,0x252931,0x524940].map(color)
const boot=color(0x1d2021)

// The close rows at Braddan and the far side of the pit lane share
// the same seats. Keep the hips planted and follow the bikes from the
// shoulders up. The feet reach the tread below, even on a short row.
export function seatedRows(section,step){
  let bodies=new Batch(),joints=[],sight=[],distant=[]
  function finish(){
    if(!bodies.index.length)return
    addObservers(section,bodies,joints,sight,distant)
    bodies=new Batch()
    joints=[];sight=[];distant=[]
  }
  function sit([x,y,z],angle,s,rand){
    const pick=colors=>colors[rand()*colors.length|0]
    const jacket=pick(jackets),skin=pick(faces),cap=rand()<.36
    const crown=cap?pick(jackets):pick(hair),trousers=pick(denim)
    const size=.81+rand()*.284,breadth=.163+.047*rand()
    const lean=-.025+.232*rand(),tilt=rand()*.16-.08
    const turn=rand()*.51-.076,yaw=angle+turn,c=Math.cos(yaw),k=Math.sin(yaw)
    const p=(u,h,v)=>[x+c*u-k*v,y+h*size,z+k*u+c*v]
    const axis=p(lean+.021,.594,tilt*.62),road=point(s)
    const track=Math.hypot(road[0]-x,road[2]-z),lead=s+rand()*5-.79
    const style=rng((13731*s+321*track)|0)
    // The pit lane always separates the larger stand from the road.
    const detail=track<16
    const bias=Math.PI/2-turn+.17*(rand()-.5),follow=.75+.23*rand()
    const vertex=(pt,col,w=0)=>{
      bodies.vertex(pt,col,0,0)
      joints.push(axis[0],axis[2],lead,-w*follow)
      sight.push(bias,track)
    }
    // Connect the two profiles. At a distance go directly between
    // the principal contours, keeping elbows and knees in silhouette.
    function join(a,b,n,indices){
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        indices.push(a+i,b+i,a+j,a+j,b+i,b+j)
      }
    }
    let last,coarse
    function row(n,far){
      const first=bodies.vertices.length/3
      if(last!==undefined)join(last,first,n,bodies.index)
      if(far&&detail){
        if(coarse!==undefined)join(coarse,first,n,distant)
        coarse=first
      }
      last=first
    }
    const ring=(h,u,d,r,front,back,w,far=true)=>{
      if(!far&&!detail)return
      row(6,far)
      for(let i=0;i<6;i++){
        const t=(i+.5)*Math.PI/3,du=d*Math.cos(t)
        vertex(p(u+du,h-du*.16*w,tilt*h+r*Math.sin(t)),i===0||i===5?front:back,w)
      }
    }
    ring(-.013,.052,.186,.177,trousers,trousers,0)
    const folds=jacket.clone().multiplyScalar(.47)
    ring(.161,.077,.19,breadth*.91,folds,folds,0,false)
    ring(.497,lean,.146,breadth,jacket,jacket,.13)
    ring(.579,lean,.11,.13,jacket,jacket,.16,false)
    ring(.603,lean+.021,.078,.076,skin,crown,.23)
    const beard=style()<.26
    const jaw=beard?skin.clone().multiplyScalar(.4):skin
    ring(.658,lean+.058,.092,.078,jaw,crown,.97,false)
    ring(.744,lean+.049,.124,.098,skin,crown,1)
    ring(.821,lean+.032,cap?.143:.114,.098,crown,crown,1,false)
    ring(.882,lean+.021,.088,.074,crown,crown,1)
    const top=bodies.vertices.length/3
    vertex(p(lean+.023,.909,tilt*.9),crown,1)
    for(let i=0;i<6;i++)bodies.index.push(last+i,top,last+(i+1)%6)
    let shade=crown
    const face=(u,h,v)=>vertex(p(lean+u,h-u*.16,tilt*h+v),shade,1)
    if(cap){
      const a=top+1
      for(const u of [.094,.219])for(const side of [-1,1])
        face(u,.839-u*.106,side*(.117-u*.162))
      bodies.index.push(a,a+1,a+2,a+2,a+1,a+3)
    }
    if(detail){
      // The sockets, nose and cap peak read against the sunlit cheek
      // even when the entire face is only a dozen pixels high.
      const shades=style()<.362,a=bodies.vertices.length/3
      shade=skin
      face(.156,.779,0)
      face(.184,.727,0)
      face(.14,.715,-.02)
      face(.14,.715,.02)
      bodies.index.push(a,a+1,a+2,a,a+3,a+1,a+1,a+3,a+2)
      shade=shades?boot:skin.clone().multiplyScalar(.25)
      for(const side of [-1,1]){
        const n=bodies.vertices.length/3,r=shades?.078:.052
        face(shades?.181:.164,.777,side*.009)
        face(shades?.18:.164,shades?.741:.764,side*.015)
        face(shades?.168:.162,shades?.748:.767,side*r)
        face(shades?.17:.162,.778,side*r)
        bodies.index.push(n,n+1,n+2,n,n+2,n+3)
        if(shades){
          face(.067,.776,side*.104)
          bodies.index.push(n+2,n+3,n+4)
        }
      }
      shade=skin.clone().multiplyScalar(.41)
      const mouth=bodies.vertices.length/3
      face(.152,.698,-.027)
      face(.158,.686,0)
      face(.152,.698,.027)
      bodies.index.push(mouth,mouth+1,mouth+2)
    }
    const short=rand()<.33,lap=rand(),hand=style()>.5?1:-1
    for(const side of [-1,1]){
      // Sweep four-sided profiles around the bent limb. The depth
      // vector turns from vertical at the thigh to forward at the shin.
      const limb=(u,h,v,dx,dy,r,col,w=0,far=true)=>{
        if(!far&&!detail)return
        row(4,far)
        vertex(p(u+dx,h+dy,v),col,w)
        vertex(p(u,h,v-r),col,w)
        vertex(p(u-dx,h-dy,v),col,w)
        vertex(p(u,h,v+r),col,w)
      }
      const spread=side*(.092+.051*rand()),knee=.374+.05*rand()
      const floor=-step/size
      last=coarse=undefined
      limb(.037,.094,side*.082,0,.114,.097,trousers)
      limb(knee-.076,.096,spread,.033,.101,.094,trousers,0,false)
      limb(knee,.061,spread,.085,.087,.091,trousers)
      limb(knee-.021,floor+(detail?.098:.017),spread,.067,.017,.064,trousers)
      limb(knee+.033,floor+.049,spread,.144,.004,.071,boot,0,false)
      limb(knee+.033,floor,spread,.128,0,.069,boot,0,false)
      last=coarse=undefined
      const sleeve=short?skin:jacket
      const gesture=style()
      const elbow=side*(breadth+.012)
      const lift=lap<.126&&side===hand
      if(lift){
        const high=gesture<.54,u=lean+(high?.103:.211),h=high?1.082:.822
        limb(lean,.461,side*(breadth-.046),-.057,.004,.058,jacket,.13)
        limb(lean+.044,.542,elbow,-.082,.026,.082,jacket,.13,false)
        limb(lean+(high?.134:.279),high?.802:.641,side*.197,-.068,.036,.071,sleeve,.11)
        limb(u,h-.056,side*.138,-.051,.012,.05,sleeve,.13,false)
        limb(u,h,side*.103,-.049,.012,.051,skin,.15)
        limb(u+.018,h+(high?.098:.008),side*.047,-.026,.006,.033,skin,.15,false)
      }else{
        limb(lean,.556,side*(breadth-.048),.057,.032,.059,jacket,.13)
        limb(lean+.014,.455,elbow,.092,.012,.082,jacket,.12,false)
        const reach=(lap>.72?.149:.272)+.095*gesture,h=(lap>.72?.355:.193)+.058*gesture
        limb(lean+.021,.268,elbow,.086,-.042,.067,sleeve,.08)
        limb(reach,h,side*.129,.021,-.057,.052,sleeve,0,false)
        limb(reach+.052,h,side*.092,.027,-.052,.045,skin)
        limb(reach+.092,h-.017,side*.054,.012,-.025,.014,skin,0,false)
      }
    }
  }
  return {sit,finish}
}

// Place spectators at walking distances along the barrier. The outside
// of the first roundabout is considerably longer than the course line.
function frontRow(section,batch,heights,start,run,open){
  const places=[]
  const bank=(s,d)=>point(s,-width(s)-d)
  const seed=rng(start*103)
  for(let i=1;i<run.length;i++){
    const [a,d]=run[i-1],[b,e]=run[i]
    const [x,,z]=bank(a,d),[u,,v]=bank(b,e)
    const span=Math.hypot(u-x,v-z)
    const n=Math.round(span/(open?.89:.769))
    for(let j=0;j<n;j++){
      const t=(j+.42+.16*seed())/n
      const s=mix(a,b,t)
      if(s>2094.8&&s<2096||s>2111&&s<2112||s>2121&&s<2122||s>2135.1)continue
      const x=-width(s)-mix(d,e,t)-(open?.61:.681)-seed()*.087
      const h=footwayHeight(s,-1)
      const pos=h===undefined?bankPoint(heights,s,x):point(s,x,h)
      places.push({s,x,pos,marshal:s>2096&&s<2099})
    }
  }
  // Separate short groups so an observer just behind the rider doesn't
  // keep the entire front row visible in a mirror or shadow frustum.
  for(let i=0;i<places.length;i+=14){
    const row=places.slice(i,i+14)
    group(section,batch,{s:row[0].s,side:-1,n:row.length,area:'paving',places:row})
  }
}

const crowds=[
  [4,-1,10],[32,-1,14],[102,-1,17],[168,1,8],[239,1,7],[411,-1,9],[493,1,9],[525,-1,14],
  [552,-1,12],[578,-1,12],[598,-1,16],[730,-1,6],[860,1,7],[1107,-1,13],[1140,1,14],[1208,-1,10],[1258,1,8],
  [1855,1,7],
  [4312,1,15],[6094,-1,10],[7684,1,14],[10647,-1,8],[12352,-1,17],[12390,-1,12],
  [17370,-1,16],[17416,-1,12],[17518,-1,5],[19187,1,9],
  [20414,-1,5],[20487,1,7],[20961,1,12],[20994,1,7],[21836,-1,3],[22774,-1,6],[23014,1,9],[23053,1,11],[23087,1,8],
  [23152,1,9],[23223,-1,14],[23261,-1,8],[23343,-1,6],[23573,-1,10],[23703,-1,6],
  [23856,1,6],[23892,1,6],[24147,-1,5],[24180,-1,10],[24512,1,2],
  [24719,-1,3],[24734,-1,2],[24745,1,2],[24800,-1,7],
  [24974,-1,2],[25328,-1,4],[25595,-1,3],[26045,1,2],[26527,-1,2],[26662,-1,2],[26733,1,2],
  [27549,-1,6],[27553,1,2],[28001,-1,1],[28017,1,9],[28345,1,2],
  [30944,-1,8],[38238,-1,16],[39462,1,7],[41060,-1,11],
  [55555,-1,18],[57904,-1,11],[58988,-1,8],[60095,1,10],[60676,1,14]
]
export function spectators(){
  const field={value:new T.Vector4()}
  const cloth=turn(new T.MeshStandardMaterial({vertexColors:true,roughness:.723,side:T.DoubleSide}),field)
  const depth=turn(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),field)
  return {field,crowd:cloth,crowdDepth:depth}
}

export function audience(section,batch,from,to,heights){
  if(from<2170&&to>2060){
    for(const [side,run,mesh] of quarterbridge){
      const s=run[0][0]
      if(side<0&&s>=from&&s<to&&s<2140)frontRow(section,batch,heights,s,run,mesh==='open')
    }
    if(from<=2067&&to>2067)group(section,batch,{s:2067,side:1,n:3,area:'marshals',setback:1.18})
    if(from<=2081&&to>2081){
      const places=Array.from({length:15},(_,i)=>{
        const s=2081+.901*i,x=-width(s)-2.41-.19*Math.cos(i*2.12)
        return onBank(heights,s,x)
      })
      group(section,batch,{s:2081,side:-1,n:places.length,places})
    }
    if(from<=2138&&to>2138){
      const places=[2138.86,2139.67,2140.46,2141.28,2142.1].map((s,i)=>{
        const x=-width(s)-1.74-.24*Math.sin(3*i)
        return onBank(heights,s,x)
      })
      group(section,batch,{s:2138,side:-1,n:places.length,area:'marshals',places})
    }
  }
  if(from<2750&&to>2220){
    for(const [start,n] of peelGroups)if(start>=from&&start<to){
      const places=Array.from({length:n},(_,i)=>{
        const s=start+.84*i+.065*Math.sin(i*2.13)
        const x=wallEdge(s,1)+1.02+.128*Math.cos(i*2.17)
        return onBank(heights,s,x)
      })
      group(section,batch,{s:start,side:1,n,places})
    }
    if(from<=2564&&to>2564){
      barrier(batch.trim,2562.61,1,2,false,1.81)
      const places=[2564.25,2565.37].map(s=>{
        const x=width(s)+.93
        return onBank(heights,s,x)
      })
      group(section,batch,{s:2564,side:1,n:2,area:'marshals',places})
    }
  }
  // Officials on the outside of each roundabout and at the entry
  // to the churchyard. Keep the front row inside the railings.
  for(const [start,side,n,d,marshal] of [
    [2799,1,4,16.7,true],[2850,-1,2,4.19,true],
    [2862,-1,10,1.53],[2871,-1,14,1.53],[2885,-1,12,1.57],[2897,-1,11,1.58],
    [2925,-1,8,3.27,true],[2935,-1,4,3.17,true],[2941,-1,12,3.21],[2954,-1,12,3.23]
  ]){
    if(start<from||start>=to)continue
    const places=Array.from({length:n},(_,i)=>{
      const s=start+i*(side>0?.53:.83),x=side*(width(s)+d+.11*Math.sin(i*2.17))
      return onBank(heights,s,x)
    })
    group(section,batch,{s:start,side,n,places,area:marshal?'marshals':'bank'})
  }
  // The entries to the car park and the long parapet opposite the
  // hotel form the public viewing area. Marshals guard the open lane.
  if(from<15644&&to>15511){
    for(const [start,n,d,post] of [
      [15511.99,3,1.37,true],[15578,6,2.07],[15585,11,1.96],[15597.1,2,1.59,true],
      [15599.8,11,1.72],[15610.64,8,1.91],[15618.6,9,1.89],[15627,3,1.97,true],
      [15600.24,10,2.87],[15610.28,7,3.04],[15618.97,8,3.01],[15634.3,5,2.15]
    ]){
      if(start<from||start>=to)continue
      const places=Array.from({length:n},(_,i)=>{
        const s=start+.887*i+.061*Math.sin(i*2.1+start)
        const x=width(s)+d+.185*Math.cos(i*2.41+start)
        return onBank(heights,s,x)
      })
      group(section,batch,{s:start,side:1,n,places,area:post?'marshals':'paving'})
    }
  }
  // The garden overlooks the road from behind the low, capped wall.
  // Keep the folding chairs clear of the gate and the house steps.
  if(from<15936&&to>15893){
    for(const [start,n,offset,area] of [
      [15894.1,3,1.26,'marshals'],[15906.8,18,1.59,'chairs'],
      [15908.4,5,2.74,'bank'],[15915.8,6,2.95,'bank'],[15922.1,5,1.21,'bank'],
      [15929.23,4,1.419,'marshals']
    ]){
      if(start<from||start>=to)continue
      const places=Array.from({length:n},(_,i)=>{
        const s=start+.818*i+.051*Math.sin(i*1.82+start)
        const edge=start>15927?width(s)+1.63:wallEdge(s,-1)
        return onBank(heights,s,-edge-offset-.071*Math.sin(i*2.37+start))
      })
      group(section,batch,{s:start,side:-1,n,places,area})
    }
  }
  if(from<=16162&&to>16162){
    // The small marshal platform stands above the pull-in on the climb.
    const s=16162,x=-width(s)-4.49,a=heading(s)
    const level=point(s,x,1.46)[1]
    const p=(u,h,d=0)=>{
      const q=point(s+u,x+d)
      q[1]=level+h
      return q
    }
    const wood=color(0x6c5b46),rim=color(0xa6a19b)
    for(const u of [-1.39,1.39])for(const d of [-.78,.78])
      batch.trim.box(p(u,-1.65,d),.175,1.61,.171,a,wood)
    batch.trim.box(p(0,-.203),1.95,.203,3.14,a,rim,wood)
    const places=[-.42,.47].map(t=>({s:s+t,x:x+.28,pos:p(t,0,.28),marshal:true}))
    group(section,batch,{s,side:-1,n:2,area:'marshals',places})
    batch.trim.box(p(-1.24,0,-.38),.068,1.89,.068,a,wood)
    batch.trim.box(p(-1.302,.636,-.38),.814,1.21,.057,a,color(0xad3824))
    for(const h of [.748,.85,1.37])
      batch.trim.box(p(-1.342,h,-.38),.68,.057,.032,a,rim)
  }
  if(from<24381&&to>24227){
    for(const [start,n,d,area] of [
      [24230,3,5.64,'bank'],[24298,5,5.92,'chairs'],[24305,3,5.48,'bank'],
      [24311,6,5.86,'chairs'],[24319,7,5.89,'chairs'],[24375,2,2.49,'marshals']
    ]){
      if(start<from||start>=to)continue
      const places=Array.from({length:n},(_,i)=>{
        const s=start+i*.864+.047*Math.sin(start+i)
        return onBank(heights,s,-width(s)-d-.082*Math.sin(s*2.23))
      })
      group(section,batch,{s:start,n,side:-1,area,places})
    }
  }
  for(const [s,side,n,area,d] of [
    [16473.8,1,2,'bank',2.41],[16523.7,1,2,'marshals',2.68],[16562.9,-1,1,'chairs',1.32]
  ]){
    if(s<from||s>=to)continue
    const places=Array.from({length:n},(_,j)=>onBank(heights,s+.932*j,side*(width(s)+d+.09*j)))
    group(section,batch,{s,side,n,places,area})
  }
  for(const [s,n] of [[24272,14],[24338,22]]){
    if(s<from||s>=to)continue
    const deck=viewingDeck(batch.trim,heights,s,n)
    group(section,batch,{s,n,side:-1,area:'deck',deck})
  }
  for(const [s,n] of [[27521,6],[27537,5],[27554,9]])if(s>=from&&s<to)barrier(batch.trim,s,-1,n,true)
  if(from<=25852&&to>25852)barrier(batch.trim,25852,-1,4,false)
  if(from<=23783.1&&23783.1<to)barrier(batch.trim,23783.1,-1,3,false)
  if(from<=27649&&to>27649){
    group(section,batch,{s:27649,side:1,n:17,area:'crest',rails:{start:27648.72,count:5,distance:5.6}})
  }
  if(from<=27655&&to>27655){
    group(section,batch,{s:27655,side:-1,n:17,area:'crest',rails:{start:27654.75,count:5,distance:6.38}})
  }
  if(from<=27667&&to>27667)group(section,batch,{s:27667,side:-1,n:13,area:'crest'})
  if(from<=27695&&to>27695)group(section,batch,{s:27695,side:1,n:21,area:'crest'})
  if(from<=28136&&to>28136)group(section,batch,{s:28136,side:-1,n:8,area:'paving'})
  if(from<=28833&&28833<to)group(section,batch,{s:28833,side:-1,n:3,area:'marshals',setback:.93})
  if(from<=29660&&29660<to){
    group(section,batch,{s:29660,side:-1,n:35,area:'garden',rails:{start:29659.4,count:11,distance:4.73}})
  }
  for(const s of [29646,29688]){
    if(from<=s&&s<to)group(section,batch,{s,side:-1,n:4,area:'marshals',setback:s===29646?1.24:3.46})
  }
  if(from<=29891&&29891<to)group(section,batch,{s:29891,side:1,n:3,area:'marshals',setback:1.79})
  if(from<=30365&&30365<to)group(section,batch,{s:30365,side:-1,n:4,area:'marshals',setback:1.24})
  if(from<=30597&&30597<to)
    group(section,batch,{s:30597,side:1,n:7,area:'paving',rails:{start:30596.7,count:2,distance:1.51}})
  if(from<=30604&&30604<to)group(section,batch,{s:30604,side:-1,n:2,area:'marshals',setback:.94})
  if(from<=30764&&30764<to){
    group(section,batch,{s:30764,side:-1,n:8,area:'garden',setback:1.08})
    group(section,batch,{s:30774,side:-1,n:2,area:'marshals',setback:.95})
  }
  if(from<=29773&&29773<to)barrier(batch.trim,29773,1,4,false,1.37)
  if(from<=31037&&31037<to)
    group(section,batch,{s:31037,side:-1,n:23,area:'paving',setback:-.05})
  if(from<=31065&&31065<to){
    group(section,batch,{s:31065,side:-1,n:13,area:'paving',rails:{start:31064.7,count:5,distance:1.54}})
    group(section,batch,{s:31066,side:-1,n:3,area:'marshals',setback:-.55})
    group(section,batch,{s:31057.5,side:1,n:30,area:'paving',rails:{start:31057.2,count:10,distance:1.53}})
  }
  if(from<=31083&&31083<to)group(section,batch,{s:31083,side:1,n:33,area:'garden',setback:.86})
  if(from<=31221&&31221<to)group(section,batch,{s:31221,side:-1,n:4,area:'paving'})
  if(from<=31242&&31242<to)group(section,batch,{s:31242,side:1,n:8,area:'garden',setback:1.37})
  if(from<=31433&&31433<to)group(section,batch,{s:31433,side:-1,n:3,area:'marshals',rails:{start:31433,count:4,distance:1.83}})
  if(from<=31784&&31784<to){
    barrier(batch.trim,31779.6,1,4,true,1.37)
    group(section,batch,{s:31781,side:1,n:2,area:'marshals',setback:-.54})
  }
  if(from<=31801&&31801<to){
    barrier(batch.trim,31795.5,1,4,true,1.61)
    barrier(batch.trim,31796.7,-1,4,true,1.78)
  }
  if(from<=31877&&31877<to)barrier(batch.trim,31872.43,1,4,true,1.56)
  if(from<=31915&&31915<to)barrier(batch.trim,31911.63,1,3,true,1.46)
  if(from<=31930&&31930<to)group(section,batch,{s:31929,side:1,n:5,area:'garden',setback:.92})
  if(from<=31965&&31965<to)group(section,batch,{s:31963.4,side:-1,n:5,area:'marshals',rails:{start:31960.64,count:4,distance:1.63}})
  if(from<=32131.8&&32131.8<to)group(section,batch,{s:32131.8,side:1,n:2,area:'paving',setback:.52})
  if(from<=32533&&32533<to)group(section,batch,{s:32529.7,side:1,n:9,area:'garden',rails:{start:32529.31,count:3,distance:1.78}})
  if(from<=32583&&32583<to)group(section,batch,{s:32583,side:1,n:4,area:'marshals',setback:.48})
  for(const s of [32586,32602]){
    if(s>=from&&s<to){
      group(section,batch,{s,side:1,n:23,area:'garden',rails:{start:s-.31,count:7,distance:3.14}})
      group(section,batch,{s:s+.54,side:1,n:18,area:'garden',setback:5.33})
    }
  }
  if(from<=32851&&32851<to)group(section,batch,{s:32851,side:-1,n:2,area:'marshals',setback:.68})
  if(from<=33160&&33160<to)group(section,batch,{s:33160,side:-1,n:4,area:'marshals',setback:1.14})
  if(from<=33464&&33464<to)group(section,batch,{s:33464,side:-1,n:3,area:'marshals',setback:.91})
  if(from<=33490&&33490<to)group(section,batch,{s:33490,side:1,n:1,area:'bench',setback:1.84})
  if(from<=33494&&33494<to)group(section,batch,{s:33494,side:1,n:2,area:'garden',setback:1.41})
  if(from<=33201&&33201<to)group(section,batch,{s:33201,side:-1,n:1,area:'garden',setback:1.06})
  if(from<=32642&&32642<to){
    group(section,batch,{s:32628,side:1,n:17,area:'paving',setback:.48})
    group(section,batch,{s:32647,side:1,n:7,area:'marshals',rails:{start:32646.74,count:8,distance:2.38}})
    group(section,batch,{s:32654,side:1,n:13,area:'garden',setback:3.38})
  }
  if(from<=32364&&32364<to)group(section,batch,{s:32364,side:-1,n:5,area:'marshals',rails:{start:32362,count:3,distance:1.61}})
  if(from<=32176&&32176<to)group(section,batch,{s:32174,side:-1,n:4,area:'marshals',rails:{start:32173,count:3,distance:1.94}})
  if(from<=32294&&32294<to)group(section,batch,{s:32290,side:1,n:7,area:'garden',setback:.68})
  for(const [s,n] of [[32199,5],[32210,10],[32224,15],[32241,12],[32255,8],[32265,15],[32281,11],
    [32297,14],[32312,12],[32325,15],[32341,11],[34004,1],[34028,1]]){
    if(from<=s&&s<to)group(section,batch,{s,side:-1,n,area:'hillside'})
  }
  if(from<=34270&&34270<to)group(section,batch,{s:34266,side:-1,n:5,area:'marshals',setback:.52})
  if(from<=34367&&34367<to)group(section,batch,{s:34367,side:1,n:1,area:'garden',setback:1.39})
  if(from<=35326&&35326<to){
    const places=[onBank(heights,35326,6.29),{...onBank(heights,35321.1,8.6),marshal:true}]
    group(section,batch,{s:35326,side:1,n:2,area:'garden',places})
  }
  if(from<=35681&&35681<to){
    barrier(batch.trim,35694,-1,3,false,4.22)
    const places=[35676.4,35677.55,35678.6].map(s=>({...onBank(heights,s,-6.29),marshal:true}))
    group(section,batch,{s:35681,side:-1,n:3,area:'chairs',places})
    group(section,batch,{s:35680,side:-1,n:1,area:'marshals',places:[onBank(heights,35680,-6.1)]})
  }
  // A low bank separates the crowd from the fast left through Conker Fields.
  for(const [s,n] of [[35846,9],[35862,19],[35887,11],[35908,16],[35936,19],[35956,14],[35974,8]]){
    if(s<from||s>=to)continue
    const places=Array.from({length:n},(_,i)=>{
      const t=s+i*.903+.075*Math.sin(s+i*4.36)
      return onBank(heights,t,width(t)+2.72+.19*Math.sin(t*1.68)+.51*(i%5===0))
    })
    group(section,batch,{s,side:1,n,area:'garden',places})
  }
  if(from<=36456&&36456<to){
    const places=[onBank(heights,36454.9,6.64),onBank(heights,36456.12,6.51)]
    group(section,batch,{s:36456,side:1,n:2,area:'marshals',places})
  }
  if(from<=36707&&36707<to){
    const places=[[36703.96,-6.13],[36705.6,-5.86],[36707.62,-5.36],[36708.54,-6.55],
      [36709.68,-5.45],[36710.97,-5.46],[36711.36,-6.49]].map(([s,x])=>onBank(heights,s,x))
    group(section,batch,{s:36707,side:-1,n:places.length,area:'marshals',places})
  }
  if(from<=36201&&36201<to){
    const places=[[36195,-6.27],[36196.3,-6.89],[36198.5,-6.39],[36201.4,-6.64],
      [36203.3,-6.18],[36204.4,-6.65]].map(([s,x])=>onBank(heights,s,x))
    group(section,batch,{s:36201,side:-1,n:places.length,area:'marshals',places})
  }
  if(from<=35812&&35812<to){
    barrier(batch.trim,35809.4,-1,3,false,3.92)
    const places=[[35809.3,-6.38],[35810.2,-6.57],[35811.37,-6.7],[35811,-5.83],
      [35812.08,-5.63],[35813.1,-6.21],[35814.4,-5.86]].map(([s,x])=>onBank(heights,s,x))
    group(section,batch,{s:35812,side:-1,n:places.length,area:'marshals',places})
  }
  if(from<=34620&&34620<to){
    group(section,batch,{s:34620,side:-1,n:1,area:'chairs',places:[{...onBank(heights,34619.92,-5.63),marshal:true}]})
    group(section,batch,{s:34621,side:-1,n:1,places:[{...onBank(heights,34620.83,-6.18),marshal:true}]})
  }
  if(from<=35011&&35011<to){
    const places=[onBank(heights,35010.61,-5.65),onBank(heights,35011.16,-6.38)]
    group(section,batch,{s:35011,side:-1,n:2,area:'marshals',places})
  }
  if(from<=34398&&34398<to)group(section,batch,{s:34398,side:1,n:2,area:'garden',setback:2.71})
  if(from<=34006&&34006<to)group(section,batch,{s:34006,side:-1,n:1,area:'garden',setback:2.65})
  for(const [s,n] of [[28267,15],[28731,19]]){
    if(from<=s&&s<to)group(section,batch,{s,side:-1,n,area:'garden',setback:1.15})
  }
  for(const [s,side,n] of crowds){
    if(s<from||s>=to)continue
    const area=s<150||s>2750&&s<2900?'fence':urban(s)||s>24132&&s<24216?'paving':'bank'
    const rails=area==='paving'&&![525,1107,1140].includes(s)?{start:s-.23,count:Math.ceil(n*.68/2.33)}:null
    group(section,batch,{s,side,n,area,rails})
  }
  for(const {to:finish} of sprints){
    const s=finish-1.55
    if(s<from||s>=to)continue
    group(section,batch,{s,side:1,n:1,area:'finish'})
    section.marshal.finish=finish
  }
}
